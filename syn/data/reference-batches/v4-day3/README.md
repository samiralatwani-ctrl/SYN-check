# Day 3 — nine newly reviewed manufacturer identity dossiers

Reviewed 10 December 2026 (Baghdad). Nine independent product-family identities have direct manufacturer product-page evidence: five The Ordinary, three Clinique and one Neutrogena. Five direct HTTP captures returned 200 with recorded hashes; four use live web-source reads without invented page hashes.

These are completed identity-evidence reviews in repository files, not application approvals. Imported OBF GTINs are retained as unverified provenance, never installed as verified barcode links. No formula, actual retail market, physical pack authenticity, safety or Iraqi registration is inferred. Source-page US localization is not retail-pack market evidence.

All nine pass the existing identity scope validator. Eight additional regression tests cover old GTIN exclusion, previous identity exclusion, barcode/formula scope leakage, manufacturer host mismatch, duplicate rejection and the application boundary. Total local importer/integrity tests: 84 passed. Read-only reconciliation covered official and imported listing names of all 1,075 production products. A disposable PostgreSQL 16.2 reference projection restored these rows, rehearsed the isolated import twice and queried the exact current production search_products function. Identity-verified rows increased from 118 to 127 locally; production remains 118. All nine were found with has_gtin=false. Existing product projection rows remained unchanged. Wrong-database rejection, idempotent evidence linking and transaction rollback checks passed. This is not a full Supabase/auth/RLS or mobile/browser rehearsal; existing variant/source/evidence data were not cloned. Production insertion and publication remain unexecuted.

Neutrogena Skin Balancing Clay Cleanser was excluded from this current-reference batch because its manufacturer page explicitly says discontinued. This is not a safety conclusion or deletion instruction. https://www.neutrogena.com/products/skincare/neutrogena-skin-balancing-clay-cleanser-for-oily-skin/6811261

The 100-record queue contains translation aliases of existing CeraVe products. Exact-name filtering alone is insufficient; no claim of 100 unique new approved identities is made.

New production-approved products: 0. New identity-approved records in the isolated reference projection: 9. Completed new identity evidence dossiers: 9. Production writes: 0. No merge or deploy.

Reproduce with `python3 syn/tools/cosmetics_5k/rehearse_day3.py --preimage syn/data/reference-batches/v4-day3/product-preimage.json`. This needs pgserver==0.1.4, psycopg[binary] and the official PostgreSQL 16 pg_trgm and unaccent extensions. The production function snapshot is read-only source material and is not a migration. The development import rejects every database name except syn_day3_review.

Before production: fresh affected-table backup, full current-schema/constraint rehearsal, approved scoped import, application profile/search synchronization and owner approval. This branch is not a ready-to-publish application release.
