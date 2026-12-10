"""Run bounded reference-slice restore/import/search checks on disposable PostgreSQL.

Requires pgserver==0.1.4 and psycopg[binary]. No remote connection is accepted.
This is not a complete Supabase/auth/RLS or mobile integration rehearsal.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time


ROOT = Path(__file__).resolve().parents[3]
BATCH = ROOT / 'syn/data/reference-batches/v4-day3'


def main():
    import pgserver
    import psycopg
    parser = argparse.ArgumentParser()
    parser.add_argument('--preimage', type=Path, required=True)
    parser.add_argument('--batch', type=Path, default=BATCH)
    parser.add_argument('--seed-batch', type=Path, action='append', default=[])
    args = parser.parse_args()
    batch = args.batch
    preimage_bytes = args.preimage.read_bytes()
    old = json.loads(preimage_bytes)
    rows = json.loads((batch / 'reviewed-ledger.json').read_text())
    schema = (ROOT / 'syn/supabase/migrations/20261109000100_reference_schema.sql').read_text()
    bins = Path(pgserver.__file__).parent / 'pginstall/bin'
    report = {'scope': 'reference-table projection; not full Supabase/auth/RLS/mobile',
              'preimage_sha256': hashlib.sha256(preimage_bytes).hexdigest(), 'checks': {}}
    with tempfile.TemporaryDirectory(prefix='syn-day3-') as temp:
        data = Path(temp) / 'pg'
        subprocess.run([str(bins / 'initdb'), '-D', str(data), '-A', 'trust',
                        '--encoding=UTF8', '--no-locale'], check=True, stdout=subprocess.DEVNULL)
        with (Path(temp) / 'server.log').open('w') as log:
            proc = subprocess.Popen([str(bins / 'postgres'), '-D', str(data), '-h', '127.0.0.1',
                                     '-p', '55439', '-c', 'unix_socket_directories='], stdout=log, stderr=log)
            try:
                uri = 'host=127.0.0.1 port=55439 dbname=postgres user=' + os.environ.get('USER', 'agent')
                for _ in range(30):
                    try:
                        admin = psycopg.connect(uri, autocommit=True)
                        break
                    except psycopg.OperationalError:
                        time.sleep(.1)
                else:
                    raise RuntimeError((Path(temp) / 'server.log').read_text())
                with admin:
                    admin.execute('create database syn_day3_review')
                    # The import must reject an incorrectly named database before any table access.
                    try:
                        admin.execute((batch / 'stage-isolated.sql').read_text())
                    except psycopg.errors.RaiseException:
                        admin.execute('rollback')
                        report['checks']['wrong_database_rejected'] = True
                    else:
                        raise AssertionError('Wrong database accepted')
                with psycopg.connect(uri.replace('dbname=postgres', 'dbname=syn_day3_review'), autocommit=True) as c:
                    # gen_random_uuid is built into PostgreSQL 16; pgcrypto is unnecessary here.
                    for ext in ['pg_trgm', 'unaccent']:
                        c.execute('create extension ' + ext)
                    c.execute("create type verification_status as enum ('candidate_unverified','verified','retired'); create type evidence_status as enum ('yes','partial','no','not_checked')")
                    # Empty FK parent stubs: not a reconstruction of authentication or import history.
                    for table in ['profiles', 'import_batches']:
                        c.execute('create table ' + table + '(id uuid primary key)')
                    c.execute('create table countries(iso2 char(2) primary key)')
                    for table in ['sources', 'brands', 'products', 'product_variants', 'evidence', 'evidence_sources']:
                        match = re.search(r'create table ' + table + r'\s*\([\s\S]*?\n\);', schema)
                        if not match:
                            raise ValueError('Missing original table DDL: ' + table)
                        c.execute(match.group())
                    with c.cursor() as cursor:
                        cursor.executemany('insert into products(id,external_ref,official_name,brand_raw,verification_status) values(%s,%s,%s,%s,%s)',
                                           [(p['id'], p['external_ref'], p['official_name'], p['brand_raw'], p['verification_status']) for p in old])
                    c.execute("create function fold(t text) returns text language sql immutable parallel safe as $$ select lower(public.unaccent('public.unaccent'::regdictionary,coalesce(t,''))) $$")
                    c.execute((batch / 'search-products-snapshot.sql').read_text())
                    for seed in args.seed_batch:
                        seed_rows=json.loads((seed / 'reviewed-ledger.json').read_text())
                        c.execute("select set_config('syn.reviewed_payload',%s,false)",(json.dumps(seed_rows),))
                        c.execute((seed / 'stage-isolated.sql').read_text())
                    c.execute("select set_config('syn.reviewed_payload',%s,false)",(json.dumps(rows),))
                    baseline = c.execute('select id,external_ref,official_name,brand_raw,verification_status from products order by external_ref').fetchall()
                    evidence_before = c.execute('select count(*) from evidence').fetchone()[0]
                    links_before = c.execute('select count(*) from evidence_sources').fetchone()[0]
                    report['before'] = {'products': len(baseline), 'verified': sum(p[4] == 'verified' for p in baseline)}
                    c.execute((batch / 'stage-isolated.sql').read_text())
                    first = c.execute('select count(*),count(*) filter(where verification_status=\'verified\') from products').fetchone()
                    report['after'] = dict(zip(['products', 'verified'], first))
                    c.execute((batch / 'stage-isolated.sql').read_text())
                    assert first == c.execute('select count(*),count(*) filter(where verification_status=\'verified\') from products').fetchone()
                    assert c.execute('select count(*) from evidence').fetchone()[0] == evidence_before + len(rows)
                    assert c.execute('select count(*) from evidence_sources').fetchone()[0] == links_before + len(rows)
                    report['checks']['replay_without_duplicate_rows_or_evidence'] = True
                    affected = {r['external_ref'] for r in rows}
                    unaffected_baseline = [p for p in baseline if p[1] not in affected]
                    old_ids = [str(p[0]) for p in unaffected_baseline]
                    assert unaffected_baseline == c.execute('select id,external_ref,official_name,brand_raw,verification_status from products where id=any(%s::uuid[]) order by external_ref', (old_ids,)).fetchall()
                    report['checks']['unaffected_preexisting_product_projection_rows_unchanged'] = True
                    results = []
                    for row in rows:
                        result = c.execute('select * from search_products(%s,50)', (row['official_name'],)).fetchall()
                        match = next(r for r in result if r[0] == row['external_ref'])
                        assert match[4] == 'verified' and match[5] is False
                        results.append({'external_ref': match[0], 'search_found': True, 'has_gtin': match[5]})
                    report['retrieval_results'] = results
                    report['checks']['all_new_identity_results_without_barcode_promotion'] = True
                    assert c.execute('select count(*) from product_variants').fetchone()[0] == 0
                    report['checks']['no_new_variants_created'] = True
                    # Rollback in this disposable environment recovers the exact old projection.
                    c.execute('begin')
                    c.execute('delete from products where external_ref=any(%s)', ([r['external_ref'] for r in rows],))
                    assert c.execute('select count(*) from products').fetchone()[0] == first[0] - len(rows)
                    c.execute('rollback')
                    assert c.execute('select count(*) from products').fetchone()[0] == first[0]
                    report['checks']['transaction_rollback_restores_post_import_state'] = True
                    report['postgres_version'] = c.execute('select version()').fetchone()[0]
            finally:
                proc.terminate()
                proc.wait(timeout=10)
    report.update(new_identity_decisions_in_isolated_database=len(rows), production_writes=0,
                  new_verified_gtins=0, new_approved_formulas=0)
    (batch / 'rehearsal-results.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
