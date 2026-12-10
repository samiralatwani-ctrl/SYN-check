# Working photo/reference/ingredient comparison

Base:31d62820efd1b4b42d62446b1d95cfeb70464ac0. Date:2026-12-10.

Previously the25 manufacturer ingredient lists existed only in an isolated evidence queue. Neither the photo-result screen nor the scanner consumed them. This change connects those actual lists to the existing label extraction and confirmation flow, with a separate, visible comparison result. It does not promote a source list into an approved chemical formula or change pack-verdict rules.

## Implemented behaviour

- A reference profile with a published list opens `compare/[ref]`. The user photographs the ingredient side, reviews OCR, confirms the complete list and product name, then receives a comparison against the dated publisher list.
- Generic `label-scan` also uses exact resolved product identity to select an available list. Uncertain/ambiguous identity does not select a reference automatically.
- The result reports matching text/order, added or missing names, multiplicity differences, and order-only changes. Source/date and limitations are visible. It does not infer concentrations, safety, authenticity or the physical pack's formula edition.
- The actual comparison is shown first. The existing conservative pack/batch verdict is explicitly labelled as a separate result, rather than allowing its insufficient-evidence badge to conceal a successful text comparison.
- Retaking a photo clears previous name/list confirmation. A different confirmed product name blocks comparison against a selected reference. OCR failures retain the selected reference and permit retry.
- Manual entry supports users whose image is unreadable; it requires explicit confirmation, never pre-populates scanned ingredients from the manufacturer's list.
- The existing scanner can recognize3 directly manufacturer-published GTINs for2 products and link to the photo-comparison session. Product/variant IDs, barcode text and checksum were rechecked against fresh first-party product JSON. The current INKEY title includes30ml; its stable product ID and variant/barcode were verified, without guessing a size for the generic variant label.
- Existing100 database-linked products and227 identity records remain untouched. The3 source-declared barcode associations are additional client evidence; they are not claimed as3 new approved database GTIN records or proof of authenticity. Original imported barcode observations are not replaced.

## Validation

-501 JavaScript tests passed; one existing live-report skip unchanged. This includes54 new comparison/session cases, covering actual lists for25 distinct products, changed/missing/repeated ingredients, unknown/retired identity, confirmation invalidation, OCR retry,3 manufacturer barcode lookups and3 complete mocked barcode→photo→confirmation→comparison flows.
- TypeScript, scoped ESLint with recommended typescript-eslint rules and Expo SDK58 web export passed.
-11 existing static catalogue/search tests passed, preserving all227 identities and the original225 cosmetic entries.
- Browser test with real existing server Vision: uploaded a synthetic, explicitly marked TEST label for Aloe Vera Toner; the server extracted the name and complete13-item list; confirmation produced a visible published-list match with its manufacturer source. This was not an OCR mock, a real retail pack or a native-device camera test.
- Browser manual-input test visibly reported TEST_ADDED and the missing reference names.
- Browser barcode test using785364130296 recognized Drying Lotion and its published1oz/plastic variant, then opened the comparison session asking for the ingredient photo. Barcode alone did not claim a list match.
- Preparation is additive: old assets, profiles, scanner tools, alerts and method weights are retained. Explicit static shells support25 comparison routes,3 barcode handoffs and label-scan, alongside all227 existing reference profiles.

## Release boundary

Prepared on an independent branch and managed preview. This feature is not yet published. No production database writes, approval-status changes, new service or subscription. Release requires the user's merge/publication approval and green CI.

`python syn/tools/prepare_published_comparison_site.py --site-root <existing-site-checkout> --web-build <syn/apps/mobile/dist>` prepares the tested additive site changes. Preserve the prior Site version and verify photo match, difference, unknown source and barcode handoff after release. Keep the root shell and all existing pages.

## Evidence

-25 dated ingredient lists and534 published positions: `syn/packages/scan-signals/src/published-lists.json`, derived from the existing reviewed-source capture ledger without inventing formula dates.
-3 fresh GTIN source associations: `published-gtin-links.json`; each has the direct JSON URL, capture hash, product/variant identity and observed date. Sources: https://www.mariobadescu.com/products/drying-lotion.json and https://www.theinkeylist.com/products/hyaluronic-acid-serum.json.
-Logs in this directory; existing rules-engine source unchanged.
-Expo versioned documentation: https://docs.expo.dev/versions/v58.0.0/.
