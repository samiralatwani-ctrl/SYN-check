import copy
import unittest
from check_catalogue_batch import validate


class ManufacturerCatalogueTests(unittest.TestCase):
    def setUp(self):
        self.row = dict(external_ref='TEST', family_key='clinique:cleanser', brand='Clinique',official_name='Cleanser',
            source_url='https://www.clinique.com/products/cleanser',
            source_capture_url='https://www.clinique.com/products/cleanser.json',
            resolved_capture_url='https://www.clinique.com/products/cleanser.json',
            http_status=200, collection_status='captured', capture_sha256='a'*64,
            product_id=1, expected_product_id=1, manufacturer_vendor='Clinique',
            manufacturer_title='Cleanser', has_description=True, manufacturer_handle='cleanser',
            identity_review='approved_identity_scope', reviewed_on='2026-12-10',
            review_note='Reviewed manufacturer evidence', reference_approved_scope='commercial_identity_only',
            gtin=None, formula_status='pending', retail_market=None, iraqi_registration='not_verified')

    def test_manufacturer_product_evidence(self):
        self.assertEqual(validate([self.row]), 1)

    def test_redirect_outside_manufacturer_rejected(self):
        self.row['resolved_capture_url']='https://example.com/products/cleanser.json'
        with self.assertRaises(ValueError): validate([self.row])

    def test_retailer_vendor_on_official_host_rejected(self):
        self.row['manufacturer_vendor']='Unrelated vendor'
        with self.assertRaises(ValueError): validate([self.row])

    def test_family_recount_through_another_size_rejected(self):
        duplicate=copy.deepcopy(self.row); duplicate['external_ref']='TEST-SIZE-2'
        with self.assertRaises(ValueError): validate([self.row,duplicate])

    def test_unreviewed_suggestion_cannot_be_approved(self):
        self.row['identity_review']='suggested'
        with self.assertRaises(ValueError): validate([self.row])

    def test_catalogue_product_id_mismatch_rejected(self):
        self.row['product_id']=2
        with self.assertRaises(ValueError): validate([self.row])

    def test_no_gtin_promotion_from_import(self):
        self.row['gtin']='00769915190045'
        with self.assertRaises(ValueError): validate([self.row])

    def test_no_formula_promotion_from_identity(self):
        self.row['formula_status']='approved'
        with self.assertRaises(ValueError): validate([self.row])

    def test_source_locale_is_not_retail_market(self):
        self.row['retail_market']='US'
        with self.assertRaises(ValueError): validate([self.row])

    def test_no_iraqi_registration_inference(self):
        self.row['iraqi_registration']='verified'
        with self.assertRaises(ValueError): validate([self.row])

    def test_missing_description_insufficient(self):
        self.row['has_description']=False
        with self.assertRaises(ValueError): validate([self.row])

    def test_different_product_handle_rejected(self):
        self.row['manufacturer_handle']='different-product'
        with self.assertRaises(ValueError): validate([self.row])
