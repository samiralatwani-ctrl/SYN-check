# Recovered reference inputs — 10 December 2026

Completed phases: preserve the available regulatory extracts, recover the full product export, measure its quality, and begin the 25-case review pilot. No production writes, rule activation, merge or deployment.

## Preserved inputs

- Full official Open Beauty Facts export retrieved from `https://fr.openbeautyfacts.org/data/fr.openbeautyfacts.org.products.csv`: 174,687,523 bytes. SHA-256 and retrieval time are retained in the package.
- 42,450 normalized candidate GTIN records. These are not deduplicated product identities or approved references. The previous documented pool had 42,248 records; this is a fresh export snapshot, not a claimed exact restoration of the old bytes.
- 40,060 rejected rows retained in the raw export and indexed by line/reason: 2,202 invalid GTINs and 37,858 missing name/brand identities.
- EU glossary recovered artifact: 30,418 nomenclature entries, not 30,418 independently verified chemical substances.
- EU annex tables recovered artifact: 3,021 extracted table rows across Annexes II–VI, not 3,021 automatically activated restrictions.
- US eCFR recovered artifact: 309 sections across 8 parts, snapshot 4 December 2026. These extracts require jurisdiction/date-specific review.

The three regulatory ZIPs contain extracted inventories plus source provenance. They do not contain all original legal HTML/XML source documents. The original-source hashes in their reports cannot be independently recomputed from those extracts alone; ZIP/member integrity and report consistency were checked.

## Actual storage

The full product preservation package is 27,438,778 bytes compressed. The three regulatory archives total 759,484 bytes compressed. Combined durable archive payload is 28,198,262 bytes, about 28.2 decimal MB. Existing storage accepted these files; no paid storage service was created. About 18 GiB was available in the temporary workspace at the initial check; this is not a claim about persistent service quotas.

Large datasets are intentionally outside Git. Saved archive names and hashes are recorded in `preserved-archive-manifest.json`. The product archive contains the complete original export, its retrieval manifest, compact candidate projection, rejection index, a review-only 5,000-record selection, quality report, attribution and per-file SHA-256 manifest. Redundant embedded raw rows were omitted from projections; they can be regenerated from the original export using the repository importer.

## Quality measurements and limits

Of 42,450 candidates, 21,040 have ingredient text, 34,587 have a front-image URL, 19,242 have an ingredient-image URL, and 13,301 have all three fields. Image URL presence is not image availability or label verification.

The existing heuristic selector produced 5,000 review candidates: 1,800 skin, 700 eye/lash/brow and 2,500 other personal-care records. Within this cohort, 4,255 have ingredient text and only 7 carry an Iraq market tag. A market tag is not Iraqi registration. Classification and product-family deduplication remain review tasks.

The 25-case pilot excludes previously approved GTINs and exact normalized name/brand pairs, but this does not prove absence of semantic duplicates. Four direct manufacturer identity witnesses were opened and recorded; all 25 remain pending exact variant/GTIN linkage and formula verification. Eight use short codes that need explicit ownership/product evidence. No automatic approval occurred.

## Verification

- All recovered regulatory ZIPs passed member CRC checks.
- All product package members matched their SHA-256 manifest.
- A restore test streamed the raw TSV directly from the ZIP and independently re-derived 42,450 candidates and the same 40,060 rejection outcomes.
- The recovery verifier validated archive structure, lineage, candidate count and non-approved state.
- 68 importer/integrity unit tests passed locally, including 8 new recovery-archive regression tests.

## Sources and attribution

Open Beauty Facts contributors; database reuse subject to ODbL-1.0. Preserve attribution and applicable share-alike obligations for derived database data. No image files were downloaded or republished. See `https://world.openbeautyfacts.org/data` and `https://opendatacommons.org/licenses/odbl/1-0/`.

Recovered regulatory run records:

- https://github.com/samiralatwani-ctrl/SYN-check/actions/runs/48144672075
- https://github.com/samiralatwani-ctrl/SYN-check/actions/runs/48150659794
- https://github.com/samiralatwani-ctrl/SYN-check/actions/runs/48160079269

The next quality gate is exact identity/variant/market/GTIN reconciliation for the pilot, followed by source-dated formula review. The 5,000 candidate selection must never be reported as completion of the 5,000 approved-reference goal.
