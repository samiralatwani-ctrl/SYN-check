# V4 Day 1 approved commercial reference batch

This ledger contains 100 individually reviewed commercial product identities and their selected catalogue GTINs, sizes, source links and evidence identifiers. The isolated review revalidated 13 previous identities and added 87 identities. It excludes the two legacy filler records.

Approval scope is commercial identity and catalogue barcode. Formula approval, physical batch authenticity, regulatory assessment and Iraqi registration require their own evidence. There are no approved formula payloads in this batch.

The ledger is a review and transfer artifact. Loading it into Git does not import it into Supabase or expose it in the deployed application. Production data writes and publishing require separate owner approval. Existing evidence UUIDs identify records in the isolated review database.

The local PostgreSQL 17 cold-restore rehearsal resolved 100/100 selected GTINs under the anonymous role, with pending formulas withheld. Six representative browser cases passed. The earlier mobile regression run recorded 437 passing JavaScript cases, one optional live test skipped and successful TypeScript checking on local commit 5a8274e21c0b3c5080a09061282dfc92e5f45a8b.

Run the portable ledger integrity checks with:

```sh
python3 syn/tools/cosmetics_5k/check_approved_batch.py
```

Contributed candidate information is attributed to Open Beauty Facts contributors under ODbL. Primary source links and their individual scope are preserved in each ledger record. See https://github.com/openfoodfacts/openbeautyfacts and https://world.openbeautyfacts.org/data.
