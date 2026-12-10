"""Public lookup RPCs (phase 2). Synthetic TEST_ rows only. Run: pytest supabase/tests -q"""
import os
import subprocess
from pathlib import Path

import psycopg
import pytest

RESET = Path(__file__).with_name('reset_local.sh')
DB_URL = os.environ.get('SYN_TEST_DB_URL', 'postgresql://syn:syn@localhost/syn_test')


@pytest.fixture
def conn():
    subprocess.run([str(RESET)], check=True, env={**os.environ, 'SYN_DB_URL': DB_URL}, capture_output=True)
    with psycopg.connect(DB_URL, autocommit=True) as c:
        with c.cursor() as cur:
            cur.execute("insert into sources (url, title) values ('https://example.test/gtin', 'TEST_ src') returning id")
            sid = cur.fetchone()[0]
            cur.execute("insert into products (external_ref, official_name, verification_status) values "
                        "('TEST_1', 'TEST_ Juvéderm® Thing', 'verified') returning id")
            pid = cur.fetchone()[0]
            cur.execute("insert into product_variants (product_id, gtin, gtin_source_id, verification_status) "
                        "values (%s, '04006381333931', %s, 'verified')", (pid, sid))
            cur.execute("with b as (insert into import_batches (kind, file_name, sha256, row_count) values ('iqb','TEST','TEST',0) returning id) "
                        "insert into listing_sources (product_id, batch_id, seller_name) select %s, id, 'TEST_SELLER' from b", (pid,))
            cur.execute("insert into titck.fetches (list_code, url, sha256, content, row_count, parser_version) values "
                        "('cosmetic_unsafe', 'https://www.titck.gov.tr/dinamikmodul/113', 'x', 'x', 1, 't') returning id")
            fid = cur.fetchone()[0]
            cur.execute("insert into titck.unsafe_cosmetics (row_key, company, product_text, lot_text, decision_date_text, "
                        "lot_scope, gtin_in_text, first_fetch_id, last_fetch_id) values ('k', 'TEST_FIRMA', 'TEST_ ürün', "
                        "'Tüm seriler', '01/10/2026', 'all_batches', '04670220302107', %s, %s)", (fid, fid))
        yield c


def anon(conn, sql, *a):
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute('set local role anon')
            cur.execute(sql, a)
            return cur.fetchall()


def test_lookup_known_gtin(conn):
    (r,), = anon(conn, "select lookup_gtin('04006381333931')")
    assert [v['external_ref'] for v in r['variants']] == ['TEST_1']
    assert r['variants'][0]['gtin_source']['url'] == 'https://example.test/gtin'
    assert 'TEST_SELLER' not in str(r)


def test_verified_identity_retrievable_without_inventing_variant(conn):
    conn.execute("insert into products(external_ref,official_name,brand_raw,verification_status) values ('TEST_NO_VARIANT','TEST identity only','TEST brand','verified')")
    (r,), = anon(conn, "select product_reference('TEST_NO_VARIANT')")
    assert r['product']['official_name'] == 'TEST identity only'
    assert r['product']['brand'] == 'TEST brand'
    assert r['product']['scope'] == 'commercial_identity_only'
    assert r['variants'] == []


def test_identity_reference_exposes_approved_source_metadata_not_private_notes(conn):
    pid = conn.execute("select id from products where external_ref='TEST_1'").fetchone()[0]
    sid = conn.execute("select id from sources where url='https://example.test/gtin'").fetchone()[0]
    eid = conn.execute("insert into evidence(product_id,authority_label,field,status,partial_note) values (%s,'TEST','reference_identity_approved_v4','yes','TEST_PRIVATE_NOTE') returning id", (pid,)).fetchone()[0]
    conn.execute('insert into evidence_sources(evidence_id,source_id) values (%s,%s)', (eid,sid))
    (r,), = anon(conn, "select product_reference('TEST_1')")
    assert r['product']['sources'][0]['url'] == 'https://example.test/gtin'
    assert set(r['product']['sources'][0]) == {'url','title','last_verified_at'}
    assert 'TEST_PRIVATE_NOTE' not in str(r)
    conn.execute("update evidence set status='partial' where id=%s",(eid,))
    (r,), = anon(conn, "select product_reference('TEST_1')")
    assert r['product']['sources'] == []


def test_unknown_candidate_and_retired_identity_not_presented_as_verified(conn):
    (r,), = anon(conn, "select product_reference('TEST_UNKNOWN')")
    assert r['product'] is None
    for status in ['candidate_unverified','retired']:
        conn.execute('update products set verification_status=%s where external_ref=\'TEST_1\'',(status,))
        (r,), = anon(conn, "select product_reference('TEST_1')")
        assert r['product'] is None
        assert len(r['variants']) == 1


def test_lookup_unknown_gtin_is_empty(conn):
    (r,), = anon(conn, "select lookup_gtin('05901234123457')")
    assert r == {'gtin': '05901234123457', 'variants': [], 'alerts': []}


def test_titck_alert_exposes_facts_not_company(conn):
    (r,), = anon(conn, "select lookup_gtin('04670220302107')")
    (a,) = r['alerts']
    assert a['authority'] == 'TİTCK' and a['lot_scope'] == 'all_batches' and a['source_url'].startswith('https://www.titck.gov.tr')
    assert 'TEST_FIRMA' not in str(r)


def test_titck_alerts_hidden_when_publishing_disabled(conn):
    with conn.cursor() as cur:
        cur.execute('update titck.settings set publish_enabled = false')
    (r,), = anon(conn, "select lookup_gtin('04670220302107')")
    assert r['alerts'] == []


def test_search_is_accent_insensitive_and_never_searches_sellers(conn):
    assert anon(conn, "select external_ref from search_products('juvederm')") == [('TEST_1',)]
    assert anon(conn, "select external_ref from search_products('TEST_SELLER')") == []
    assert anon(conn, "select external_ref from search_products('j')") == []


def test_resolve_product_name_exact_only(conn):
    # accent, case, ® and spacing are ignored; partial names are not matched (we never pick a product for the user)
    assert anon(conn, "select external_ref from resolve_product_name('test_ juvederm', 'thing')") == [('TEST_1',)]
    assert anon(conn, "select external_ref from resolve_product_name(null, 'TEST_  Juvéderm Thing')") == [('TEST_1',)]
    assert anon(conn, "select external_ref from resolve_product_name('TEST_', 'Juvederm')") == []
    assert anon(conn, "select external_ref from resolve_product_name('x', '')") == []


def test_product_reference_has_variants_and_no_sellers(conn):
    (r,), = anon(conn, "select product_reference('TEST_1')")
    assert [v['external_ref'] for v in r['variants']] == ['TEST_1'] and r['alerts'] == []
    assert 'TEST_SELLER' not in str(r)


def test_extraction_log_is_private(conn):
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute('set local role anon')
            with pytest.raises(psycopg.errors.InsufficientPrivilege):
                cur.execute('select count(*) from label_extraction_log')


def _user(conn, uid):
    with conn.cursor() as cur:
        cur.execute('insert into auth.users (id) values (%s) on conflict do nothing', (uid,))


def as_user(conn, uid, sql, *a):
    with conn.transaction():
        with conn.cursor() as cur:
            cur.execute('set local role authenticated')
            cur.execute("select set_config('request.jwt.claim.sub', %s, true)", (uid,))
            cur.execute(sql, a)
            return cur.fetchall() if cur.description else None


def test_reports_are_private_to_their_owner(conn):
    a, b = '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b'
    _user(conn, a); _user(conn, b)
    with conn.cursor() as cur:
        cur.execute("insert into method_versions (version, status, rules, rules_sha256) values ('TEST_v', 'rc', '{}', 'TEST_sha')")
    (sid,), = as_user(conn, a, "insert into scans (user_id, verdict, method_version, method_sha256) values (%s, 'mismatch', 'TEST_v', 'TEST_sha') returning id", a)
    as_user(conn, a, "insert into reports (scan_id, user_id, recipients, channel, message_text, seller_info_private) values (%s, %s, '{x@example.test}', 'email', 'TEST_', 'TEST_SELLER')", sid, a)
    assert as_user(conn, a, 'select seller_info_private from reports') == [('TEST_SELLER',)]
    assert as_user(conn, b, 'select count(*) from reports') == [(0,)]          # another user sees nothing
    assert anon(conn, 'select count(*) from reports') == [(0,)]
    with pytest.raises(psycopg.errors.InsufficientPrivilege):                  # cannot file a report as someone else
        as_user(conn, b, "insert into reports (scan_id, user_id, recipients) values (%s, %s, '{}')", sid, a)


def test_explore_and_report_contacts_hide_sellers(conn):
    (e,), = anon(conn, 'select explore()')
    assert set(e) == {'alerts', 'agents', 'verified'} and 'TEST_SELLER' not in str(e) and 'TEST_FIRMA' not in str(e)
    assert [v['external_ref'] for v in e['verified']] == ['TEST_1']
    (c,), = anon(conn, "select report_contacts('TEST_1')")
    assert c['brand'] is None and 'TEST_SELLER' not in str(c)


def test_delete_my_data_removes_only_own_rows(conn):
    a, b = '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1'
    _user(conn, a); _user(conn, b)
    with conn.cursor() as cur:
        cur.execute("insert into method_versions (version, status, rules, rules_sha256) values ('TEST_v', 'rc', '{}', 'TEST_sha')")
    for u in (a, b):
        (sid,), = as_user(conn, u, "insert into scans (user_id, verdict, method_version, method_sha256) values (%s, 'minor', 'TEST_v', 'TEST_sha') returning id", u)
        as_user(conn, u, "insert into reports (scan_id, user_id, recipients) values (%s, %s, '{}')", sid, u)
    (res,), = as_user(conn, a, 'select delete_my_data()')
    assert res == {'reports': 1, 'scans': 1, 'usage_log': 0}
    assert as_user(conn, b, 'select count(*) from scans') == [(1,)]
    with pytest.raises(psycopg.errors.InsufficientPrivilege):
        anon(conn, 'select delete_my_data()')


@pytest.mark.parametrize('case,expected', [
    ('approved', True), ('wrong_gtin', False), ('partial', False),
    ('no_source', False), ('retired_variant', False), ('unverified_identity', False),
])
def test_identity_barcode_scope_is_independent_and_evidence_bound(conn, case, expected):
    with conn.cursor() as cur:
        cur.execute("select p.id,v.id,v.gtin,v.gtin_source_id from products p join product_variants v on v.product_id=p.id where p.external_ref='TEST_1'")
        pid, vid, gtin, sid = cur.fetchone()
        cur.execute("update product_variants set verification_status=%s where id=%s",
                    ('retired' if case == 'retired_variant' else 'candidate_unverified', vid))
        if case == 'unverified_identity':
            cur.execute("update products set verification_status='candidate_unverified' where id=%s", (pid,))
        cur.execute("insert into evidence(product_id,variant_id,authority_label,field,status,value_text) values (%s,%s,'TEST_SCOPE','reference_approved_v4',%s,%s) returning id",
                    (pid, vid, 'partial' if case == 'partial' else 'yes', '00000000000000' if case == 'wrong_gtin' else gtin))
        eid = cur.fetchone()[0]
        if case != 'no_source':
            cur.execute("insert into evidence_sources(evidence_id,source_id) values (%s,%s)", (eid, sid))
    (result,), = anon(conn, "select lookup_gtin('04006381333931')")
    v = result['variants'][0]
    assert v['identity_barcode_verified'] is expected
    assert v['identity_status'] == ('candidate_unverified' if case == 'unverified_identity' else 'verified')
    assert v['variant_status'] == ('retired' if case == 'retired_variant' else 'candidate_unverified')
    # Scope metadata must not promote the existing conservative pack status.
    assert v['verification_status'] != 'verified'


def test_readiness_is_variant_scoped_and_incomplete_by_default(conn):
    (r,), = anon(conn, "select product_reference('TEST_1')")
    ready = r['variants'][0]['readiness']
    assert ready['identifier_verified'] is True
    assert ready['reference_approved'] is False
    assert ready['ingredients_verified'] is False
    assert ready['package_views_verified'] == 0
    assert ready['regulatory_review_complete'] is False
    assert ready['reviewed_on'] is None


def test_readiness_helper_is_not_publicly_executable(conn):
    for role in ['anon', 'authenticated']:
        assert conn.execute("select has_function_privilege(%s,'public.reference_readiness_for(uuid)','execute')", (role,)).fetchone()[0] is False


def test_readiness_requires_reviewed_package_formula_images_and_jurisdictions(conn):
    pid, vid, sid = conn.execute("select product_id,id,gtin_source_id from product_variants limit 1").fetchone()
    conn.execute("update product_variants set market='US',size_value=30,size_unit='ml' where id=%s", (vid,))
    for field in ['reference_package_approved','reference_scientific_review','reference_regulatory_review_EU','reference_regulatory_review_US']:
        eid = conn.execute("insert into evidence(product_id,variant_id,authority_label,field,status,last_verified_at) values (%s,%s,'TEST',%s,'yes',current_date) returning id", (pid,vid,field)).fetchone()[0]
        conn.execute('insert into evidence_sources values (%s,%s)', (eid,sid))
    fid = conn.execute("insert into formula_versions(variant_id,source_id,source_date,valid_from,review_status) values (%s,%s,current_date,current_date,'approved') returning id", (vid,sid)).fetchone()[0]
    iid = conn.execute("insert into ingredients(inci_name) values ('TEST_water') returning id").fetchone()[0]
    conn.execute('insert into variant_ingredients(formula_version_id,ingredient_id,position) values (%s,%s,1)', (fid,iid))
    for view in ['front','back']:
        conn.execute("insert into reference_images(variant_id,storage_path,view,acquisition,source_id,review_status) values (%s,%s,%s,'manufacturer_material',%s,'approved')", (vid,'TEST/'+view,view,sid))
    def ready():
        (r,), = anon(conn, "select product_reference('TEST_1')")
        return r['variants'][0]['readiness']
    assert all(ready()[key] is True for key in ['reference_approved','ingredients_verified','variant_resolved','regulatory_review_complete','identifier_verified'])
    assert ready()['package_views_verified'] == 2
    conn.execute("update formula_versions set review_status='pending' where id=%s", (fid,))
    assert ready()['ingredients_verified'] is False
    conn.execute("update evidence set last_verified_at=current_date+1 where field='reference_regulatory_review_US'")
    assert ready()['regulatory_review_complete'] is False
    conn.execute("update reference_images set storage_path='TEST/same'")
    assert ready()['package_views_verified'] == 1
