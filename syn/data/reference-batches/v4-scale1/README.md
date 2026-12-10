# V4 scale batch 1 — reviewed manufacturer identities

Reviewed 10 December 2026 (Baghdad). This batch advances 64 distinct commercial product-family identity decisions, independently of the previously reviewed nine. It does not approve retail GTIN, formula, physical authenticity, safety, regulatory compliance or Iraqi registration.

| Manufacturer | Newly reviewed identities |
|---|---:|
| Beauty of Joseon | 1 |
| Clinique | 13 |
| J.Cat Beauty | 9 |
| Mario Badescu | 16 |
| OFRA | 4 |
| The Body Shop | 21 |

66 existing-data candidates were examined. 64 pass the identity evidence gate; two are held. COSRX Aloe Soothing Sun Cream returned 404 for the selected direct product record. OFRA Foot Relief Cream identifies its publisher as OFRA Cosmetics Pro, leaving applicability to the imported retail line unresolved. Neither is counted. No access restriction was bypassed or uncertain record promoted to reach the target.

The 64 consist of 46 existing imported records and 18 records selected from the preserved full OBF dataset. Existing records are updated in place in the isolated rehearsal. Repeated sizes and makeup shade-only aliases are not counted separately. Named functional product lines can be separate identities; a new fragrance/shade alone is not approval to count a new product. Only one representative body butter, shower gel, body mist, body yogurt, lip butter, OFRA blush and OFRA highlighter is counted here. Different functional lines such as hemp hand protection and rose hand cream have independent manufacturer identities, with formula differences unapproved.

Each approved dossier records an independently retrieved public manufacturer product JSON URL, capture timestamp, response hash, manufacturer product ID, vendor, handle and title. Review decisions explicitly reconcile the imported listing to that manufacturer family. A catalogue search or fuzzy name suggestion is not sufficient by itself. The source SHA256 belongs to the JSON capture URL, not the human-readable HTML page. This batch does not copy manufacturer marketing descriptions or image binaries.

## Isolated PostgreSQL result

| Metric | Production snapshot | After previous nine locally | After this batch locally |
|---|---:|---:|---:|
| Product rows | 1,075 | 1,084 | 1,102 |
| Identity-verified status | 118 | 127 | 191 |
| New identity decisions this batch | 0 | 0 | 64 |

The local 191 include the two legacy identity records. The V4-scoped total is 189 locally, versus 116 in production. This round contributes 64, not 73: the prior nine are a preserved prerequisite, not recounted progress. The 100-identity expansion target is not complete: this new expansion batch has 64, leaving 36 to review.

The rehearsal restores the 1,075-row production reference projection, applies the merged nine-record batch, applies this batch twice, and runs the exact production search_products function for all 64. All return verified identity and has_gtin=false. Replay adds no duplicate product/evidence/link rows; unaffected pre-existing product projections remain identical. Wrong-database rejection and transaction rollback succeed. No new variants are created.

Limits: this is a bounded PostgreSQL reference projection using selected original table DDL and FK parent stubs. Existing variants, sources, evidence, Supabase authentication, RLS, full production constraints and app/browser screens are not cloned or field-tested. It is not proof of release readiness or a complete production backup.

104 local importer/integrity tests passed, compared with 84 before this work (20 additional tests). This is a subset of repository QA, not the full app test count or proof of the 200-new-test target.

## Reproduction

Run `python3 -m unittest discover -s syn/tools/cosmetics_5k -p 'test_*.py'`.

Run `python3 syn/tools/cosmetics_5k/rehearse_day3.py --preimage syn/data/reference-batches/v4-day3/product-preimage.json --batch syn/data/reference-batches/v4-scale1 --seed-batch syn/data/reference-batches/v4-day3` with pgserver==0.1.4, psycopg[binary] and PostgreSQL 16 pg_trgm/unaccent extensions installed.

The development SQL requires database syn_day3_review and a parameterized session setting syn.reviewed_payload containing reviewed-ledger.json. The rehearsal supplies this setting. Do not run the SQL against production.

A production read at completion still shows 1,075 products, 118 identity-verified records, 100 GTIN variants and zero approved formulas. Production writes: 0. Merge: not performed. Publish: not performed. Before transfer: full current-schema/constraint rehearsal, a fresh affected-table backup and restore check, app search/profile synchronization and owner approval.
