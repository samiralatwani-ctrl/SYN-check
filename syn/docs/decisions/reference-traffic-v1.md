# Reference-first decision architecture

Date: 2026-12-10. Base: 9bb34e68eae4a8725904718d0d165ae6ffc6b7db.

A single versioned decision is used by result, next steps and report. The legacy physical-pack rule engine and weights remain available for audit and are not the primary reference decision.

| Color | Condition |
| --- | --- |
| Green | Exact approved identity, reviewed reference package and completed scientific/EU/US review, with no applicable warning or unresolved note. No new pack photo is required. |
| Yellow | Known identity or preliminary candidate with incomplete evidence, context-dependent caution, unresolved affected lot or comparison difference. A candidate is explicitly not approved. |
| Red | Confirmed active evidence applies to this reference or this exact affected lot; source and scope are required. Differences alone do not establish counterfeit or a regulatory violation. |
| Gray | Unknown, unreadable, ambiguous or unavailable reference. |

A different confirmed lot is excluded before notice evaluation. Withdrawn notices do not override a reference. A valid checksum alone is not documented product identity. Barcode matching retrieves the reference composition, not a measurement of the physical contents.

The optional database migration derives readiness per variant from existing approved evidence, dated approved formula and mapped ingredients, two distinct front/back reference views, documented GTIN and resolved market/size. Evidence fields are `reference_package_approved`, `reference_scientific_review`, `reference_regulatory_review_EU`, and `reference_regulatory_review_US`. It creates no data and promotes no product. The helper has no public execution grant; existing public RPC signature and grants remain unchanged. Legacy clients tolerate the additive readiness property. Missing readiness is incomplete, never inferred from imported counts.

Manufacturer-published lists are shown and assessed immediately for identified products when available. Optional label capture compares the user's list with the published reference. Scientific screening remains bounded by the existing implemented rules and coverage. No scientific weights are changed.

## Validation and deployment boundaries

Local JS regression suite: 556 passing, one pre-existing live-report skip. TypeScript checks passed for mobile and scan-signals. Synthetic readiness/notice tests do not represent newly approved production references. Full PostgreSQL migrations and 23 public RPC integration tests passed CI at b83d6e6c0a6d10ee4e1028c3e5594e6fa1862dd6. The subsequent UI wording and enrichment regression change requires its own CI. Browser QA retrieved the real Drying Lotion manufacturer identity and published ingredients without a pack photo; the reference remained yellow because readiness is incomplete. No production data is modified during preparation.

Revert application behavior by deploying the previous source commit after approval. The readiness migration is additive and can remain unused by previous clients; no rollback deleting evidence or products is required. Before applying to any production database, retain a restorable current backup and obtain approval. No merge or publication is authorized by this development request.

Sources: [GS1 identifiers](https://www.gs1.org/standards/id-keys/gtin), [FDA recalls](https://www.fda.gov/cosmetics/cosmetics-compliance-enforcement/cosmetics-recalls-alerts), [EU cosmetics regulation](https://eur-lex.europa.eu/eli/reg/2009/1223/oj), [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/).
