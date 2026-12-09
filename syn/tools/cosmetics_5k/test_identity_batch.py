import copy
import hashlib
import json
import unittest
from check_identity_batch import LEDGER, validate

ROWS = json.loads(LEDGER.read_text())

class IdentityBatchTests(unittest.TestCase):
    def test_actual_batch_passes(self):
        self.assertEqual(validate(ROWS), 16)

    def reject(self, mutate):
        rows = copy.deepcopy(ROWS); mutate(rows)
        with self.assertRaises(ValueError): validate(rows)

    def test_duplicate_id_rejected(self):
        self.reject(lambda rows: rows.append(copy.deepcopy(rows[0])))

    def test_size_only_duplicate_rejected(self):
        def change(rows):
            r=copy.deepcopy(rows[0]);r['external_ref']='TEST_DIFFERENT_SIZE';rows.append(r)
        self.reject(change)

    def test_retailer_cannot_replace_manufacturer(self):
        self.reject(lambda rows: rows[0].update(source_url='https://example.test/shop/product'))

    def test_manufacturer_homepage_insufficient(self):
        self.reject(lambda rows: rows[0].update(source_url='https://www.cerave.com/'))

    def test_no_inferred_barcode(self):
        self.reject(lambda rows: rows[0].update(gtin='04005900573032'))

    def test_no_implied_iraqi_registration(self):
        self.reject(lambda rows: rows[0].update(iraqi_registration='verified'))

    def test_pending_formula_cannot_auto_approve(self):
        def change(rows):
            next(r for r in rows if 'formula_extraction' in r)['formula_extraction']['review_status']='approved'
        self.reject(change)

    def test_unmatched_formula_cannot_map_to_pack(self):
        def change(rows):
            next(r for r in rows if 'formula_extraction' in r)['formula_extraction']['applies_to_imported_variant']=True
        self.reject(change)

    def test_extracted_chemical_text_hashes(self):
        formulas=[r['formula_extraction'] for r in ROWS if 'formula_extraction' in r]
        self.assertEqual(len(formulas),7)
        for f in formulas:self.assertEqual(hashlib.sha256(f['raw_text'].encode()).hexdigest(),f['content_sha256'])

    def test_foundation_serum_light_are_three_identities(self):
        names={r['external_ref']:r['official_name'] for r in ROWS}
        self.assertEqual(len({names[k] for k in ['IQB-0851','IQB-0918','IQB-0923']}),3)
        self.assertIn('Foundation',names['IQB-0851'])

    def test_serum_formulas_not_equal(self):
        formulas={r['external_ref']:r['formula_extraction'] for r in ROWS if 'formula_extraction' in r}
        self.assertEqual(formulas['IQB-0918']['formula_code'],'V4234A')
        self.assertEqual(formulas['IQB-0923']['formula_code'],'V4467A')
        self.assertNotEqual(formulas['IQB-0918']['ingredients'],formulas['IQB-0923']['ingredients'])

if __name__ == '__main__':unittest.main(verbosity=2)
