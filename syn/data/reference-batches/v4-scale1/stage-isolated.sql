-- Load the reviewed-ledger JSON with parameterized set_config(syn.reviewed_payload) before running.
-- Isolated only. This is not an authorized production import.
BEGIN;
DO $$ BEGIN IF current_database() <> 'syn_day3_review' THEN RAISE EXCEPTION 'Isolated review database required'; END IF; END $$;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
DO $review$
DECLARE r jsonb; pid uuid; sid uuid; current_row products%rowtype;
BEGIN
 FOR r IN SELECT value FROM jsonb_array_elements(current_setting('syn.reviewed_payload')::jsonb) LOOP
  IF r->>'reference_approved_scope' <> 'commercial_identity_only' OR r->>'gtin' IS NOT NULL THEN
   RAISE EXCEPTION 'Unsupported scope';
  END IF;
  SELECT * INTO current_row FROM products WHERE external_ref=r->>'external_ref';
  IF r->'imported' ? 'id' THEN
   IF current_row.id IS NULL OR current_row.id <> (r->'imported'->>'id')::uuid THEN RAISE EXCEPTION 'Preimage product ID mismatch'; END IF;
   IF NOT ((current_row.official_name IS NOT DISTINCT FROM r->'imported'->>'official_name' AND current_row.verification_status::text=r->'imported'->>'verification_status')
       OR (current_row.official_name=r->>'official_name' AND current_row.verification_status='verified'))
      OR current_row.verification_status='retired' THEN RAISE EXCEPTION 'Preimage product state mismatch'; END IF;
   IF current_row.brand_raw IS DISTINCT FROM r->'imported'->>'brand_raw' THEN RAISE EXCEPTION 'Preimage brand mismatch'; END IF;
   pid:=current_row.id;
   UPDATE products SET official_name=r->>'official_name',verification_status='verified' WHERE id=pid;
  ELSE
   IF current_row.id IS NOT NULL AND (current_row.official_name IS DISTINCT FROM r->>'official_name' OR current_row.verification_status<>'verified' OR current_row.brand_raw IS DISTINCT FROM r->>'brand') THEN RAISE EXCEPTION 'Conflicting existing product'; END IF;
   INSERT INTO products(external_ref,official_name,brand_raw,category_raw,verification_status)
    VALUES(r->>'external_ref',r->>'official_name',r->>'brand','البشرة والوجه','verified') ON CONFLICT(external_ref) DO NOTHING;
   SELECT id INTO STRICT pid FROM products WHERE external_ref=r->>'external_ref';
  END IF;
  INSERT INTO sources(url,title,source_type,last_verified_at,sha256)
   VALUES(r->>'source_capture_url',r->>'official_name','الشركة المصنّعة',(r->>'reviewed_on')::date,r->>'capture_sha256') ON CONFLICT(url) DO NOTHING;
  SELECT id INTO STRICT sid FROM sources WHERE url=r->>'source_capture_url';
  INSERT INTO evidence(id,product_id,authority_label,field,status,value_text,partial_note,last_verified_at)
   VALUES((r->>'approval_evidence_id')::uuid,pid,'SYN V4 official catalogue identity review','reference_identity_approved_v4','yes',r->>'official_name',
    jsonb_build_object('scope','commercial_identity_only','limitations',r->>'review_note','previous_product',r->'imported','product_web_url',r->>'source_url','capture_url',r->>'source_capture_url','manufacturer_product_id',r->'product_id')::text,
    (r->>'reviewed_on')::date) ON CONFLICT(id) DO NOTHING;
  INSERT INTO evidence_sources(evidence_id,source_id) VALUES((r->>'approval_evidence_id')::uuid,sid) ON CONFLICT DO NOTHING;
 END LOOP;
END $review$;
COMMIT;
