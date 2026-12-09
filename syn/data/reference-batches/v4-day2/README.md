# V4 Day 2 — identity review and pending formula capture

Reviewed on 10 December 2026 (Baghdad). This batch contains 16 existing imported products, each reviewed against a direct manufacturer product page. Approval scope is **commercial identity only**. GTIN, pack size/shade, formula generation, scientific safety and Iraqi registration are separate dimensions and remain unapproved in this batch.

The isolated PostgreSQL reference-slice rehearsal restored the current production reference preimage and applied the batch twice. Results were identical on replay.

| Metric | Before | After | Net |
|---|---:|---:|---:|
| Product rows | 1075 | 1075 | 0 |
| Products with verified identity status | 102 | 118 | 16 |
| Day 2 identity decisions | 0 | 16 | 16 |
| GTIN variants | 100 | 100 | 0 |
| Ingredient rows | 115 | 115 | 0 |
| Pending formulas | 4 | 11 | 7 |
| Approved formulas | 0 | 0 | 0 |
| Source records | 280 | 295 | 15 |

These are **isolated environment results**, not a production increase. No production write, merge or publication occurred for this batch. Production remains at 102 products with verified status, including the two legacy records. The 100 previously approved barcode references remain intact.

Seven factual manufacturer ingredient lists were captured with source-page hashes and text hashes. They contain 331 ingredient occurrences and 184 distinct case-folded INCI strings. These lexical counts do not establish 184 unique chemical substances or scientific approval. Formulas are pending and the existing `formula_versions_for` RPC withheld all seven in the isolated check. Formula start dates and exact retail-pack associations were not invented.

Eight manufacturer pages returned HTTP 200 through direct retrieval. Direct CeraVe retrieval returned HTTP 403; no bypass or retry was attempted. Those eight identities use the separately retrieved manufacturer-page text witnesses, with no invented page hash. Preserve the failures in `collected-evidence.json`.

## Identity correction

IQB-0851 was previously named Double Serum, and a prior review hypothesized duplication with IQB-0918. Its actual imported listing says **DOUBLE SERUM FOUNDATION L1C**. The official Foundation page confirms a separate product family. The batch corrects the name to Double Serum Foundation and retains earlier evidence in the audit record. The shade L1C is not approved from a generic product-family page.

Official evidence https://www.clarinsusa.com/en/double-serum-foundation/CS01581782.html

Double Serum skincare (V4234A) and Double Serum Light Texture (V4467A) remain separate. The Foundation formula is not transferred to either serum. Three additional baby-product size listings (IQB-0240, IQB-0244, IQB-0327) are excluded from the new identity count pending exact variant consolidation; no rows were deleted.

## Artifacts and validation

- `reviewed-ledger.json` records each decision, primary source, imported listing, previous product record, scope and remaining gaps.
- `identity-manifest.json` and `collected-evidence.json` preserve the collection inputs and outcomes.
- `corrections.json` explicitly supersedes the previous duplicate hypothesis without deleting its history.
- `stage-isolated.sql` refuses execution outside `syn_day2_review`. It is an isolated review script, **not an authorized production import**.
- `rehearsal-results.json` contains reproducible before/after metrics and limits. The reconstruction covers affected reference tables and selected constraints, not a complete Supabase/auth clone.
- 12 batch-integrity tests passed locally. Eight search-scope tests passed in the Site source. Browser preview found Double Serum Foundation by name and displayed its identity-only scope and primary evidence link.

Run the batch checks from `syn/` with `python3 -m unittest discover -s tools/cosmetics_5k -p test_identity_batch.py -v`.

The prepared, unpublished Site changes add 16 product profiles to the existing 100, allow name search for identity-only records, and restrict the barcode map to explicit barcode-approved records. Production transfer and publication require owner approval.
