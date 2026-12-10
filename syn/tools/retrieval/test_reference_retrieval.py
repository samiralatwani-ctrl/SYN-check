import pathlib,json,re,os,tempfile,subprocess,time,hashlib
import pgserver,psycopg
import argparse
a=argparse.ArgumentParser();a.add_argument('--evidence-root',type=pathlib.Path,required=True);args=a.parse_args()
ROOT=args.evidence_root;REPO=pathlib.Path(__file__).resolve().parents[2];FIX=REPO/'data/reference-batches/retrieval-227';backup=json.load(open(ROOT/'recovered-data/SYN-Check-prepublish-full-reference-2026-12-10.json'));ctx=backup['reference_context'];data={**backup['data'],**ctx['data']};columns=backup['column_ddl']+ctx['columns'];constraints=backup['schema']['constraints']+ctx['constraints'];sql=(ROOT/'recovered-data/authorized-production-release.sql').read_text();payload=json.load(open(ROOT/'recovered-data/publish-payload.json'))
bins=pathlib.Path(pgserver.__file__).parent/'pginstall/bin';report={'scope':'all columns and live PK/UNIQUE/CHECK/FK constraints of eight reference tables; external FK parents represented by ID stubs; no auth/RLS clone','restore_checks':{},'production_writes':0}
with tempfile.TemporaryDirectory(prefix='syn-live-restore-') as temp:
 pg=pathlib.Path(temp)/'pg';subprocess.run([str(bins/'initdb'),'-D',str(pg),'-A','trust','--encoding=UTF8','--no-locale'],check=True,stdout=subprocess.DEVNULL)
 with open(pathlib.Path(temp)/'postgres.log','w') as log:
  proc=subprocess.Popen([str(bins/'postgres'),'-D',str(pg),'-h','127.0.0.1','-p','55443','-c','unix_socket_directories='],stdout=log,stderr=log)
  try:
   uri='host=127.0.0.1 port=55443 dbname=postgres user='+os.environ.get('USER','agent')
   for _ in range(30):
    try:c=psycopg.connect(uri,autocommit=True);break
    except psycopg.OperationalError:time.sleep(.1)
   else:raise RuntimeError('Local PostgreSQL not ready')
   with c:
    c.execute('set timezone=\'UTC\'');c.execute('create extension pg_trgm');c.execute('create extension unaccent')
    for name,labels in ctx['enums'].items():c.execute('create type '+name+' as enum ('+','.join("'"+x.replace("'","''")+"'" for x in labels)+')')
    external={}
    for con in constraints:
     m=re.match(r'FOREIGN KEY \(([^)]+)\) REFERENCES ([a-z_]+)\(([^)]+)\)',con['definition'])
     if not m or m[2] in data:continue
     field,parent,key=m.groups();typ=next(x['sql_type'] for x in columns if x['table_name']==con['table'] and x['column_name']==field)
     entry=external.setdefault(parent,{'key':key,'type':typ,'values':set()})
     entry['values'].update(r[field] for r in data[con['table']] if r[field] is not None)
    for name,e in external.items():
     c.execute(f'create table {name}("{e["key"]}" {e["type"]} primary key)')
     for value in e['values']:c.execute(f'insert into {name}("{e["key"]}") values(%s)',(value,))
    for table in data:
     cols=[x for x in columns if x['table_name']==table]
     ddl=[]
     for col in cols:ddl.append('"'+col['column_name']+'" '+col['sql_type']+(' default '+col['default_expr'] if col['default_expr'] else '')+(' not null' if col['not_null'] else ''))
     c.execute('create table '+table+'('+','.join(ddl)+')')
     c.execute('insert into '+table+' select * from jsonb_populate_recordset(null::'+table+',%s::jsonb)',(json.dumps(data[table]),))
    for con in sorted(constraints,key=lambda x:x['definition'].startswith('FOREIGN KEY')):c.execute('alter table '+con['table']+' add constraint '+con['name']+' '+con['definition'])
    c.execute('create unique index product_variants_gtin_market on product_variants(gtin,market) where gtin is not null')
    for table in data:
     restored=c.execute('select coalesce(jsonb_agg(to_jsonb(t)),\'[]\'::jsonb) from '+table+' t').fetchone()[0]
     key=lambda r:json.dumps(r,sort_keys=True,ensure_ascii=False)
     assert sorted(restored,key=key)==sorted(data[table],key=key),table
     report['restore_checks'][table]={'rows':len(restored),'exact_rowset':True}
    c.execute("create function fold(t text) returns text language sql immutable parallel safe as $$ select lower(public.unaccent('public.unaccent'::regdictionary,coalesce(t,''))) $$")
    c.execute((REPO/'data/reference-batches/v4-scale2/search-products-snapshot.sql').read_text())
    report['live_constraints_recreated']=len(constraints)+1
    c.execute(sql)
    report['after']=dict(zip(['products','verified'],c.execute("select count(*),count(*) filter(where verification_status='verified') from products").fetchone()))
    assert report['after']=={'products':1132,'verified':227}
    found=[]
    for row in payload['rows']:
     results=c.execute('select external_ref,has_gtin from search_products(%s,50)',(row['official_name'],)).fetchall()
     result=next(r for r in results if r[0]==row['external_ref']);assert result[1] is False;found.append(result[0])
    report['new_identity_searches_passed']=len(found)
    try:c.execute(sql)
    except psycopg.errors.RaiseException:
     c.execute('rollback');report['repeat_rejected_by_preimage_guard']=True
    else:raise AssertionError('Release replay should reject changed baseline')
    assert c.execute('select count(*) from products').fetchone()[0]==1132
    report['source_counts']=dict(zip(['sources','evidence','evidence_sources'],c.execute('select (select count(*) from sources),(select count(*) from evidence),(select count(*) from evidence_sources)').fetchone()))

    deps=json.load(open(FIX/'rpc-dependencies.json'))
    c.execute("create table category_map(category_raw text primary key,category text,regulatory_class text)")
    c.execute("create table regulatory_alerts(id uuid primary key,authority text,country text,alert_date date,source_id uuid)")
    c.execute("create table alert_items(id uuid primary key,alert_id uuid,product_id uuid,product_name_raw text,batch_as_published text,genuine_dates_raw text,counterfeit_dates_raw text)")
    for item in deps['tables']:
     c.execute('insert into '+item['tab']+' select * from jsonb_populate_recordset(null::'+item['tab']+',%s::jsonb)',(json.dumps(item['rows']),))
    c.execute('create table dependency_variants(id uuid primary key,formula_versions jsonb,reference_images jsonb)')
    # Duplicate variants can occur only in inconsistent snapshots; fail closed.
    for v in deps['variants']:c.execute('insert into dependency_variants values(%s,%s,%s)',(v['id'],json.dumps(v['formula_versions']),json.dumps(v['reference_images'])))
    c.execute('create table dependency_alerts(gtin text primary key,alerts jsonb)')
    for v in json.load(open(FIX/'gtin-alerts.json')):c.execute('insert into dependency_alerts values(%s,%s)',(v['gtin'],json.dumps(v['alerts'])))
    c.execute("create function formula_versions_for(v uuid) returns jsonb language sql stable as $$ select coalesce((select formula_versions from dependency_variants where id=v),'[]'::jsonb) $$")
    c.execute("create function reference_images_for(v uuid) returns jsonb language sql stable as $$ select coalesce((select reference_images from dependency_variants where id=v),'[]'::jsonb) $$")
    c.execute("create function titck_alerts_for_gtin(g text) returns jsonb language sql stable as $$ select coalesce((select alerts from dependency_alerts where gtin=g),'[]'::jsonb) $$")
    c.execute((FIX/'product-reference-before.sql').read_text())
    refs=json.load(open(FIX/'readiness.json'))
    before={r['external_ref']:c.execute('select product_reference(%s)',(r['external_ref'],)).fetchone()[0] for r in refs}
    old_acl=c.execute("select proacl::text,proowner,prosecdef,proconfig from pg_proc where oid='product_reference(text)'::regprocedure").fetchone()
    migration=next((REPO/'supabase/migrations').glob('*_product_reference_identity.sql'))
    c.execute(migration.read_text())
    assert old_acl==c.execute("select proacl::text,proowner,prosecdef,proconfig from pg_proc where oid='product_reference(text)'::regprocedure").fetchone()
    results=[]
    canonical=lambda values: sorted(json.dumps(x,sort_keys=True,ensure_ascii=False) for x in values)
    for r in refs:
     ref=r['external_ref'];out=c.execute('select product_reference(%s)',(ref,)).fetchone()[0];product=out['product']
     assert product['external_ref']==ref and product['official_name']==r['official_name'],ref
     assert product['identity_status']=='verified' and product['sources'],ref
     assert product['scope']=='commercial_identity_only',ref
     assert canonical(out['variants'])==canonical(before[ref]['variants']),ref
     assert canonical(out['alerts'])==canonical(before[ref]['alerts']),ref
     assert len(out['variants'])==r['variants'],ref
     assert ref in [x[0] for x in c.execute('select external_ref from search_products(%s,50)',(r['official_name'],)).fetchall()],ref
     assert not any('previous_product' in s or 'note' in s for s in product['sources']),ref
     results.append(ref)
    assert c.execute("select product_reference('MISSING-TEST')->'product'").fetchone()[0] is None
    candidate=c.execute("select external_ref from products where verification_status='candidate_unverified' limit 1").fetchone()[0]
    assert c.execute("select product_reference(%s)->'product'",(candidate,)).fetchone()[0] is None
    c.execute('begin');c.execute("update products set verification_status='retired' where external_ref=%s",(refs[0]['external_ref'],))
    assert c.execute("select product_reference(%s)->'product'",(refs[0]['external_ref'],)).fetchone()[0] is None
    c.execute('rollback')
    report['retrieval']={'all_products_passed':len(results),'names_searchable':len(results),'missing_variant_cards_recovered':sum(r['variants']==0 for r in refs),'legacy_arrays_unchanged':len(results),'source_metadata_only':True,'function_acl_owner_security_preserved':True,'unknown_candidate_retired_blocked':True,'formula_approvals_added':0,'production_writes':0,'dependency_scope':'formula/image/GTIN-alert helper outputs replayed from read-only production snapshots; function SQL and restored reference tables executed in PostgreSQL 16.2'}
    report['restore_verified']=True;report['release_sql_sha256']=hashlib.sha256(sql.encode()).hexdigest()
  finally:proc.terminate();proc.wait(timeout=10)
(FIX/'postgres-results.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
