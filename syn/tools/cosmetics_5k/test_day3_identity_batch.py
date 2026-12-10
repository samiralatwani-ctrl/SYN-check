"""Independent scope, provenance and non-duplication checks for the new dossiers."""
import copy
import json
import unittest
from pathlib import Path
from check_identity_batch import validate

ROOT = Path(__file__).resolve().parents[2] / 'data/reference-batches'


class Day3IdentityTests(unittest.TestCase):
    def setUp(self):
        self.rows = json.loads((ROOT / 'v4-day3/reviewed-ledger.json').read_text())

    def test_all_dossiers_pass_existing_scope_gate(self):
        self.assertEqual(validate(self.rows), 9)

    def test_no_previous_barcode_is_recounted(self):
        previous = json.loads((ROOT / 'v4-day1/approved-ledger.json').read_text())
        self.assertFalse({r['gtin'] for r in previous} & {r['imported']['gtin14'] for r in self.rows})

    def test_new_identities_exclude_previous_ordinary_references(self):
        previous = json.loads((ROOT / 'v4-day2/reviewed-ledger.json').read_text())
        old = {(r['brand'].casefold(), r['official_name'].casefold()) for r in previous}
        self.assertFalse(old & {(r['brand'].casefold(), r['official_name'].casefold()) for r in self.rows})

    def test_imported_barcode_never_promoted(self):
        self.rows[0]['gtin'] = self.rows[0]['imported']['gtin14']
        with self.assertRaises(ValueError):
            validate(self.rows)

    def test_retail_formula_not_approved(self):
        self.rows[0]['formula_status'] = 'approved'
        with self.assertRaises(ValueError):
            validate(self.rows)

    def test_wrong_manufacturer_host_rejected(self):
        self.rows[0]['source_url'] = 'https://www.clinique.com/products/example'
        with self.assertRaises(ValueError):
            validate(self.rows)

    def test_repeated_identity_rejected(self):
        self.rows.append(copy.deepcopy(self.rows[0]))
        with self.assertRaises(ValueError):
            validate(self.rows)

    def test_explicit_application_boundary(self):
        self.assertTrue(all(r['deployment_state'] == 'not_inserted_into_application' for r in self.rows))
