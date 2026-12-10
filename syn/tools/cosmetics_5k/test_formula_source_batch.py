import copy
import json
import sqlite3
import unittest
from pathlib import Path
from formula_source_batch import split_published_list, stage, validate

BATCH=Path(__file__).resolve().parents[2]/'data/reference-batches/v4-formula1/ledger.json'

class FormulaSourceBatch(unittest.TestCase):
    def setUp(self):
        self.rows=json.loads(BATCH.read_text())
        self.row=next(r for r in self.rows if 'ingredients' in r)

    def test_actual_twenty_five_source_lists_stage(self):
        with sqlite3.connect(':memory:') as db:
            result=stage(self.rows,db)
            self.assertEqual(result['source_lists_staged'],25)
            self.assertEqual(result['unique_published_strings'],222)
            self.assertEqual(result['formula_approvals_added'],0)

    def test_replay_is_idempotent(self):
        with sqlite3.connect(':memory:') as db:
            stage(self.rows,db);stage(self.rows,db)
            self.assertEqual(db.execute('select count(*) from source_formula_candidates').fetchone()[0],25)

    def test_conflict_rolls_back_without_erasing_previous_evidence(self):
        with sqlite3.connect(':memory:') as db:
            stage(self.rows,db);changed=copy.deepcopy(self.rows)
            changed[0]['source_document_sha256']='a'*64
            with self.assertRaises(ValueError):stage(changed,db)
            self.assertEqual(json.loads(db.execute('select payload from source_formula_candidates where external_ref=?',(self.row['external_ref'],)).fetchone()[0]),self.row)

    def test_different_product_heading_blocked(self):
        row=copy.deepcopy(self.row);row['source_heading']=['Different serum']
        with self.assertRaises(ValueError):validate(row)

    def test_retailer_cannot_become_manufacturer_source(self):
        row=copy.deepcopy(self.row);row['source_url']='https://retailer.test/products/test'
        with self.assertRaises(ValueError):validate(row)

    def test_plain_http_source_blocked(self):
        row=copy.deepcopy(self.row);row['source_url']=row['source_url'].replace('https:','http:')
        with self.assertRaises(ValueError):validate(row)

    def test_source_fingerprint_required(self):
        row=copy.deepcopy(self.row);row['source_document_sha256']=''
        with self.assertRaises(ValueError):validate(row)

    def test_source_time_is_not_formula_effective_date(self):
        row=copy.deepcopy(self.row);row['formula_effective_from']='2026-12-10'
        with self.assertRaises(ValueError):validate(row)

    def test_gtin_claim_requires_separate_review(self):
        row=copy.deepcopy(self.row);row['gtin_link_verified']=True
        with self.assertRaises(ValueError):validate(row)

    def test_physical_pack_claim_blocked(self):
        row=copy.deepcopy(self.row);row['physical_pack_formula_verified']=True
        with self.assertRaises(ValueError):validate(row)

    def test_scientific_approval_cannot_be_inferred(self):
        row=copy.deepcopy(self.row);row['scientific_approval']=True
        with self.assertRaises(ValueError):validate(row)

    def test_reordered_terms_rejected(self):
        row=copy.deepcopy(self.row);row['ingredients'].reverse()
        with self.assertRaises(ValueError):validate(row)

    def test_commas_in_parenthetical_aliases_preserved(self):
        self.assertEqual(split_published_list('aqua (water, eau), glycerin.'),['aqua (water, eau)','glycerin'])

    def test_unbalanced_parentheses_rejected(self):
        for text in ['Water (Aqua, glycerin','Water), glycerin']:
            with self.subTest(text=text),self.assertRaises(ValueError):split_published_list(text)

    def test_single_ingredient_list_is_valid(self):
        self.assertEqual(split_published_list('Squalane.'),['Squalane'])

    def test_empty_entry_rejected(self):
        with self.assertRaises(ValueError):split_published_list('Water,,Glycerin')

    def test_duplicate_identity_blocked(self):
        with sqlite3.connect(':memory:') as db,self.assertRaises(ValueError):stage([self.row,self.row],db)

    def test_approved_state_cannot_be_inferred(self):
        row=copy.deepcopy(self.row);row['review_status']='approved'
        with self.assertRaises(ValueError):validate(row)

if __name__=='__main__':unittest.main()
