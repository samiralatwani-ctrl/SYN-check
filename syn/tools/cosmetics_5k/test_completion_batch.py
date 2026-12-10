import copy
import json
from pathlib import Path
import unittest
from check_catalogue_batch import identity_name, validate

ROOT=Path(__file__).resolve().parents[2]/'data/reference-batches'


class CompletionBatchTests(unittest.TestCase):
    def setUp(self):
        self.rows=json.loads((ROOT/'v4-scale2/reviewed-ledger.json').read_text())

    def test_new_36_pass_evidence_gate(self):
        self.assertEqual(validate(self.rows),36)

    def test_combined_expansion_is_100_distinct_identities(self):
        previous=json.loads((ROOT/'v4-scale1/reviewed-ledger.json').read_text())
        self.assertEqual(validate(previous+self.rows),100)

    def test_previous_nine_are_not_recounted(self):
        prior=json.loads((ROOT/'v4-day3/reviewed-ledger.json').read_text())
        self.assertFalse({r['external_ref'] for r in prior}&{r['external_ref'] for r in self.rows})

    def test_failed_aliases_have_preserved_successful_replacements(self):
        failures=json.loads((ROOT/'v4-scale2/source-failures.json').read_text())
        byid={r['external_ref']:r for r in self.rows}
        self.assertEqual(len(failures),5)
        for failed in failures:
            reviewed=byid[failed['external_ref']]
            self.assertNotEqual(failed['source_capture_url'],reviewed['source_capture_url'])
            self.assertEqual(reviewed['superseded_source_attempt']['url'],failed['source_capture_url'])
            self.assertEqual(reviewed['http_status'],200)

    def test_preserved_seeds_and_new_increase(self):
        result=json.loads((ROOT/'v4-scale2/rehearsal-results.json').read_text())
        self.assertEqual((result['before']['verified'],result['after']['verified']),(191,227))
        self.assertEqual(result['production_writes'],0)

    def test_six_updates_distinct_from_30_new_rows(self):
        result=json.loads((ROOT/'v4-scale2/rehearsal-results.json').read_text())
        self.assertEqual(sum('id' in r['imported'] for r in self.rows),6)
        self.assertEqual(result['after']['products']-result['before']['products'],30)

    def test_all_new_identities_retrievable_without_gtin_approval(self):
        result=json.loads((ROOT/'v4-scale2/rehearsal-results.json').read_text())
        self.assertEqual({r['external_ref'] for r in result['retrieval_results']},{r['external_ref'] for r in self.rows})
        self.assertTrue(all(r['search_found'] and not r['has_gtin'] for r in result['retrieval_results']))

    def test_no_recount_of_already_verified_production_identities(self):
        old=json.loads((ROOT/'v4-day3/product-preimage.json').read_text())
        self.assertFalse({r['external_ref'] for r in old if r['verification_status']=='verified'}&{r['external_ref'] for r in self.rows})


class ManufacturerEvidenceBoundaryTests(unittest.TestCase):
    def setUp(self):
        rows=json.loads((ROOT/'v4-scale2/reviewed-ledger.json').read_text())
        self.html=next(r for r in rows if r.get('source_capture_method')=='html_product_page')
        self.json=next(r for r in rows if r['brand']=='Anua' and not r['has_description'])

    def test_actual_html_capture_supported(self):
        self.assertEqual(validate([self.html]),1)

    def test_wrong_html_product_heading_rejected(self):
        self.html['source_heading_witness']=['Different product']
        with self.assertRaises(ValueError):validate([self.html])

    def test_html_capture_type_cannot_replace_vendor_gate_for_another_brand(self):
        self.json['source_capture_method']='html_product_page'
        with self.assertRaises(ValueError):validate([self.json])

    def test_html_hash_required(self):
        self.html['capture_sha256']='unverified'
        with self.assertRaises(ValueError):validate([self.html])

    def test_unknown_capture_type_rejected(self):
        self.html['source_capture_method']='ai_guess'
        with self.assertRaises(ValueError):validate([self.html])

    def test_separate_html_completes_empty_json_body(self):
        self.assertEqual(validate([self.json]),1)

    def test_empty_json_body_without_extra_witness_rejected(self):
        del self.json['supplementary_html']
        with self.assertRaises(ValueError):validate([self.json])

    def test_wrong_extra_witness_url_rejected(self):
        self.json['supplementary_html']['resolved_url']='https://example.com/product'
        with self.assertRaises(ValueError):validate([self.json])

    def test_wrong_extra_witness_heading_rejected(self):
        self.json['supplementary_html']['headings']=['Different product']
        with self.assertRaises(ValueError):validate([self.json])

    def test_approved_name_must_match_source_product(self):
        self.json['official_name']='Unrelated moisturizer'
        with self.assertRaises(ValueError):validate([self.json])

    def test_strengths_are_not_normalized_to_same_identity(self):
        self.assertNotEqual(identity_name('Retinol 0.5%'),identity_name('Retinol 5%'))

    def test_plus_version_marker_not_erased(self):
        self.assertNotEqual(identity_name('Moisturizing Lotion+'),identity_name('Moisturizing Lotion'))

    def test_size_suffix_can_be_excluded_from_family_identity(self):
        self.assertEqual(identity_name('Hyaluronic Acid Serum - 30ml'),identity_name('Hyaluronic Acid Serum'))

    def test_trademark_glyph_not_transliterated_into_product_letters(self):
        self.assertEqual(identity_name('Clinique For Men™ Face Wash'),identity_name('Clinique For Men Face Wash'))
