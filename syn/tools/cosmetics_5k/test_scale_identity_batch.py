"""Validate collected evidence and boundaries against prior records and rehearsal."""
import json
from pathlib import Path
import unittest
from check_catalogue_batch import validate

ROOT=Path(__file__).resolve().parents[2]/'data/reference-batches'


class ScaleIdentityBatchTests(unittest.TestCase):
    def setUp(self):
        self.rows=json.loads((ROOT/'v4-scale1/reviewed-ledger.json').read_text())

    def test_actual_captures_pass_scope_gate(self):
        self.assertEqual(validate(self.rows),64)

    def test_prior_nine_not_recounted(self):
        previous=json.loads((ROOT/'v4-day3/reviewed-ledger.json').read_text())
        self.assertFalse({r['external_ref'] for r in previous}&{r['external_ref'] for r in self.rows})

    def test_existing_approved_products_not_recounted(self):
        previous=json.loads((ROOT/'v4-day3/product-preimage.json').read_text())
        approved={r['external_ref'] for r in previous if r['verification_status']=='verified'}
        self.assertFalse(approved & {r['external_ref'] for r in self.rows})

    def test_held_sources_not_promoted(self):
        held=json.loads((ROOT/'v4-scale1/held-ledger.json').read_text())
        self.assertEqual(len(held),2)
        self.assertFalse({r['external_ref'] for r in held}&{r['external_ref'] for r in self.rows})

    def test_missing_or_professional_evidence_held(self):
        held=json.loads((ROOT/'v4-scale1/held-ledger.json').read_text())
        self.assertTrue(any(r.get('manufacturer_vendor')=='OFRA Cosmetics Pro' for r in held))
        self.assertTrue(any(r['collection_status']=='failed' for r in held))

    def test_rehearsal_increase_matches_unique_reviewed_families(self):
        result=json.loads((ROOT/'v4-scale1/rehearsal-results.json').read_text())
        self.assertEqual(result['after']['verified']-result['before']['verified'],len(self.rows))
        self.assertEqual(result['production_writes'],0)

    def test_updates_are_distinct_from_new_product_rows(self):
        result=json.loads((ROOT/'v4-scale1/rehearsal-results.json').read_text())
        new=sum('id' not in r['imported'] for r in self.rows)
        self.assertEqual(result['after']['products']-result['before']['products'],new)

    def test_retrieval_does_not_advertise_imported_barcodes(self):
        result=json.loads((ROOT/'v4-scale1/rehearsal-results.json').read_text())
        self.assertEqual({r['external_ref'] for r in result['retrieval_results']},{r['external_ref'] for r in self.rows})
        self.assertTrue(all(r['search_found'] and not r['has_gtin'] for r in result['retrieval_results']))
