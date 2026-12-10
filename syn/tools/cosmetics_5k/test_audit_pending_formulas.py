import unittest
from audit_pending_formulas import audit


class FormulaAuditTests(unittest.TestCase):
    def row(self, id='a', ref='p', text='Aqua, Glycerin', mapped=2):
        return dict(id=id, external_ref=ref, raw_text=text, mapped_ingredients=mapped)

    def test_same_product_repeated_text_flagged(self):
        self.assertEqual(len(audit([self.row(), self.row('b')])['repeated_text_groups']), 1)

    def test_different_product_not_merged(self):
        self.assertEqual(audit([self.row(), self.row('b', 'q')])['repeated_text_groups'], [])

    def test_ingredient_order_preserved(self):
        self.assertEqual(audit([self.row(), self.row('b', text='Glycerin, Aqua')])['repeated_text_groups'], [])

    def test_empty_lists_not_duplicate_evidence(self):
        self.assertEqual(audit([self.row(text=''), self.row('b', text='')])['repeated_text_groups'], [])

    def test_mapping_missing_held(self):
        self.assertIn('ingredient_mapping_missing', audit([self.row(mapped=0)])['decisions'][0]['reasons'])

    def test_no_automatic_approval_or_write(self):
        report = audit([self.row()])
        self.assertEqual((report['newly_approved'], report['production_writes']), (0, 0))

    def test_exposed_pending_flagged(self):
        row = self.row(); row['exposed_formulas'] = [{'id': 'unexpected'}]
        self.assertIn('formula_rpc_exposure_requires_review', audit([row])['decisions'][0]['reasons'])

    def test_formatting_only_duplicate_flag(self):
        self.assertEqual(len(audit([self.row(), self.row('b', text=' AQUA,  GLYCERIN ')])['repeated_text_groups']), 1)


if __name__ == '__main__':
    unittest.main()
