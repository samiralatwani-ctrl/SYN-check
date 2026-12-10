# Manufacturer-published ingredient lists — 25-product evidence batch

Observed on 2026-12-10. This batch processes existing verified identities; it adds no identities or production approvals.

| Result | Before this batch | After | Net |
|---|---:|---:|---:|
| New source-list candidates in isolated queue | 0 | 25 | +25 |
| Published ingredient positions in those lists | 0 | 534 | +534 |
| Distinct published strings (not canonical chemicals) | 0 | 222 | +222 |
| New approved formulas in application | 0 | 0 | 0 |
| New scientifically approved ingredients | 0 | 0 | 0 |
| Production writes | 0 | 0 | 0 |

Sources: 23 [Mario Badescu](https://www.mariobadescu.com/) product pages and two [The INKEY List](https://www.theinkeylist.com/) product pages. All 25 direct URLs, exact published ingredient order, capture timestamps, heading witnesses and document SHA256 values are in ledger.json. Mario source anchor is the full-ingredient modal, not marketing/key-ingredient descriptions. INKEY full ingredient paragraphs are repeated identically on the page; the unique complete paragraph was retained. The original supplier spelling remains unchanged, including possible typos. No CAS, concentration, regulatory conclusion or scientific status was guessed.

One additional product, IQB-0275 A.H.A Botanical Body Soap, is retained as held: the automatic parser did not produce an unambiguous ingredient list. It is not counted among 25.

## Boundaries

These are source-published ingredient-list candidates, not approved chemical comparison references. Capture date is not formula effective date. A US storefront is not proof of the scanned pack's market. GTIN linkage, physical-pack formula identity, formula edition/effective date, and scientific review remain unresolved. All approval flags remain false; the existing 227 verified identities, 100 GTIN-linked products and zero approved formulas are unchanged in production.

The 25 product identifiers do not overlap the ten existing product identities with pending formula versions. Nothing is overwritten or re-counted as a new formula approval. The SQLite evidence queue is an isolated ingestion artifact, not a new production schema or a substitute for the existing variant/formula registry.

## Validation

All 25 raw captures were checked byte-for-byte against their recorded document hashes, then archived privately with a successful ZIP CRC check. The ledger contains factual ingredient lists and public provenance only; no full marketing pages or private user data are committed.

Eighteen new tests cover real-batch staging, replay, conflict rollback, parenthetical commas, single-ingredient boundary cases, source host and heading mismatches, order preservation and prevention of GTIN/formula/scientific promotion. The complete importer suite now passes 144 tests (previous126 plus18), without deleting earlier tests.

Run from syn:

```bash
python -m unittest discover -s tools/cosmetics_5k -q
python tools/cosmetics_5k/formula_source_batch.py --ledger data/reference-batches/v4-formula1/ledger.json --output /absolute/path/isolated-evidence.sqlite
```

Next gate: resolve product variant/market/formula-edition context and ingredient identity mappings; review before inserting anything into the application's approved formula registry. No new safety conclusion is supported by this batch alone.
