# Complete the 100-identity expansion batch

Reviewed 10 December 2026 (Baghdad). This batch adds 36 independently reviewed manufacturer product-family identities to the previously merged 64, completing 100 distinct new identity reviews. The earlier nine-record batch is preserved and is not recounted in that 100.

| Manufacturer | New identity decisions |
|---|---:|
| Anua | 9 |
| Clinique | 3 |
| Mario Badescu | 8 |
| Oway | 1 |
| SKIN1004 | 3 |
| The Body Shop | 3 |
| The INKEY List | 4 |
| The Ordinary | 5 |

Six existing imported products are updated in place in the disposable database; 30 records come from the recovered OBF dataset. Imported GTINs remain unverified provenance, not approved barcode links. Size-only, shade-only and ambiguous names were excluded. Data tagged under an incorrect brand were not used to manufacture a match.

31 manufacturer JSON records and five The Ordinary HTML product pages support these decisions. Five initial Anua Global catalogue aliases returned 404. Those failures remain in source-failures.json and the original collected-evidence.json. Manually selected, separately retrieved Anua US records for the same families provide the successful replacement witnesses; their market is not attributed to the actual scanned pack. Two empty JSON body fields required additional first-party HTML captures with matching product headings, response hashes and direct URLs. The missing descriptions were not treated as evidence by themselves.

Every dossier records capture provenance and an explicit identity-only decision. Manufacturer percentages in a product name do not verify the composition of an individual retail pack. None of these decisions approves a formula, safety assessment, authenticity, regulatory status or Iraqi registration.

## Verification

The disposable PostgreSQL rehearsal restores the existing 1,075-product reference projection and applies the previous nine, then the 64, then this 36-record batch. Identity-verified records move from 191 to 227 in the final step; product rows move from 1,102 to 1,132. All 36 new identities are retrieved through the exact current production search_products function with has_gtin=false. Replay does not duplicate products, evidence or source links; unaffected pre-existing product projections remain unchanged. Wrong-database rejection and transaction rollback checks pass.

The isolated 227 comprise 225 V4 identity references and two legacy records. Production has not been changed by this batch. The 100 expansion reviews are 64 earlier + 36 new, not 100 new in this session.

126 local importer/integrity tests passed: 104 prior + 22 new. Existing tests are retained. The tightened gate verifies the reviewed name against the manufacturer name, retaining concentration decimals, percentage signs and '+' version markers. Trademark symbols and declared size suffixes can be normalized without confusing product generations. Tests cover HTML identity evidence, wrong publishers/headings, missing supplementary evidence, replacement source history, de-duplication against both preceding batches and the production baseline, arithmetic batch counts and retrieval boundaries. This is a subset of repository QA; the 200-additional-test target is not claimed complete.

## Reproduction and limits

Run `python3 -m unittest discover -s syn/tools/cosmetics_5k -p 'test_*.py'`.

Run `python3 syn/tools/cosmetics_5k/rehearse_day3.py --preimage syn/data/reference-batches/v4-day3/product-preimage.json --seed-batch syn/data/reference-batches/v4-day3 --seed-batch syn/data/reference-batches/v4-scale1 --batch syn/data/reference-batches/v4-scale2` with the PostgreSQL dependencies described in the previous batch.

This is a bounded reference projection, not a complete Supabase/auth/RLS/current-production-constraint clone or a mobile/browser test. The development import refuses all database names except syn_day3_review and reads its payload from a parameterized session setting. New records have no inferred regulatory category. Existing products retain their original non-identity fields.

Before production transfer: fresh affected-table backup and restore check, current-schema/constraint rehearsal, app profile/search synchronization, and owner approval. No production write, merge or publication is performed for this batch.

OBF-derived records retain contributor attribution, source URL and ODbL-1.0 license metadata. Official manufacturer evidence supports only its recorded scope.

## Separate manufacturer barcode observations

Five arithmetically valid published barcode observations were captured for three manufacturer product records and their variants. They remain pending association review: no new verified GTIN link is counted. The two OBF records have imported GTINs differing from the published observations; the existing IQB record has no imported GTIN available for comparison (null, not a failed match). This demonstrates why imported GTINs were not silently promoted with identity approval. See manufacturer-barcode-observations.json for raw strings, variant titles/SKUs, hashes and capture times. Physical pack authenticity is not verified.
