# All 227 identities retrievable — isolated verification

Date: 2026-12-10 (Baghdad). Base: `9c8efff048e2fe3f66f84ea23b8ce77fc183a762`.

The production audit found 227 verified identities but only 109 with a package variant. For the other 118, `product_reference` returned an empty `variants` array and no product identity. Name search could find a record that the detail RPC could not describe. This change returns a separate optional `product` identity and approved public source metadata, without manufacturing variants, GTIN links, formulas or scientific approval.

## Actual scope and counts

| Metric | Production audit | Isolated result | Net new approved records |
|---|---:|---:|---:|
| Verified identities | 227 | 227 | 0 |
| Searchable names | 227 | 227 | 0 |
| References with identity/variant detail | 109 | 227 | 0 |
| Previously empty variant-less cards repaired | 0 | 118 | 0 |
| Products with a recorded GTIN variant | 100 | 100 | 0 |
| Approved formulas | 0 | 0 | 0 |

All 227 are retrievable in the isolated implementation; none is newly approved for chemical comparison. The two existing Juvéderm filler identities remain in their separate medical-device scope. The web overlay retains the complete existing 225-record catalogue unchanged and adds only those two legacy reference profiles. Their historical evidence is displayed as historical evidence, not a new review or Iraqi registration claim.

## Implementation

- Existing `product_reference(text)` signature, owner/security settings, variants and alerts retained. Its added product object is restricted to verified identities and approved evidence fields. Public output contains source URL/title/date, never private evidence notes or previous-row snapshots.
- Optional identity type keeps older RPC fixtures compatible. Identity display does not change rule-engine input, formula selection, GTIN approval, scoring or alert precedence.
- Search hits open a reference profile with sources, category, failure handling and retry. Result cards can show identity even when no package variant exists.
- `syn/web-reference-retrieval` is a reviewed static-site overlay; it has not been deployed. Its index-v20 URL avoids stale v19 catalogue caching. Existing 225 profile files remain in place.

## Verification

- 447 JavaScript tests passed; one existing live-report test skipped (unchanged). Fourteen new identity presentation/regression cases are included; this is not a claim that the 200-new-test programme is complete.
- 126 importer/integrity tests passed.
- 11 static-search tests passed, including actual search execution for every one of 227 catalogue entries, unchanged-225 checksum and preservation of Arabic-digit barcode handling.
- Mobile and scan-signals TypeScript checks passed. Scoped ESLint with typescript-eslint recommended rules passed. Expo SDK58 web export passed.
- PostgreSQL16.2 rehearsal restored all columns of eight reference tables and 36 existing constraints/indexes, replayed the already published release in isolation, then executed the old/new reference functions. All 227 names resolve, all 227 identity cards have approved sources, 118 empty-card cases recover, and all original variant/alert payloads remain equal. Unknown, candidate and retired identities are blocked from the new verified identity payload. Function ACL/owner/security attributes are unchanged in the rehearsal.
- Formula/image/GTIN-alert helper outputs were replayed from read-only production snapshots. This is not a full Supabase auth/RLS clone or physical iOS/Android test.
- The separate full-migration public-RPC suite is configured in GitHub Actions. Local startup of that suite was blocked by the bundled PostgreSQL runtime lacking pgcrypto; it is not counted as passing locally. CI must pass before release.

## Evidence and reproduction

- `syn/data/reference-batches/retrieval-227/readiness.json`: per-product identity/variant/formula/source matrix, no private notes.
- `postgres-results.json`: isolated results. `rpc-dependencies.json` and `gtin-alerts.json`: read-only helper/context snapshots.
- `product-reference-before.sql` and `function-security-before.json`: pre-change function and security metadata.
- `syn/tools/retrieval/test_reference_retrieval.py --evidence-root <root>`: requires the existing private restored-backup artifacts under `<root>/recovered-data/`; never point at production. The pre-v19 backup is restored and its published 109-record release replayed locally, producing the verified v19 state before testing this change.
- `npm test`; `npm run typecheck -w @syn/mobile -w @syn/scan-signals`; `node --test web-reference-retrieval/test/identity-search.test.mjs`; `python -m unittest discover -s tools/cosmetics_5k -q`; `npm run export:web -w @syn/mobile` (all from `syn`).

## Release and rollback

No production changes, merge or publication occurred for this work. After approval and green CI, apply the additive function migration, then release the client and overlay. Copy overlay search/index/profile files into Site `dist`, and mirror catalogue/profile files into `reference-packages/verified-products`; preserve all other site files. Verify all227 identity/source cards and known/unknown barcode cases after publication. Formula comparison must remain gated.

Rollback is limited to restoring the previous function definition and prior client/site version if authorized; no product/reference data deletion is necessary. A fresh production function/security comparison and post-v19 backup are required immediately before any release.

Sources: [repository](https://github.com/samiralatwani-ctrl/SYN-check), [Expo SDK58](https://docs.expo.dev/versions/v58.0.0/), [PostgreSQL CREATE FUNCTION preservation semantics](https://www.postgresql.org/docs/16/sql-createfunction.html).
