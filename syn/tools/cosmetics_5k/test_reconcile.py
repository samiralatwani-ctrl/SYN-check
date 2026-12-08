import unittest
from reconcile import reconcile
class ReconcileTests(unittest.TestCase):
    def test_unique(self):
        r,c=reconcile([{'brand_as_listed':'ACME','name_as_listed':'Eye Cream'}],[{'external_ref':'A','brand_raw':'Acme','official_name':'eye cream'}])
        self.assertEqual(c,{'unique_review_lead':1});self.assertFalse(r[0]['identity_verified'])
    def test_ambiguous(self):
        r,c=reconcile([{'brand_as_listed':'A','name_as_listed':'B'}],[{'external_ref':x,'brand_raw':'A','name_as_listed':'B'} for x in ('1','2')])
        self.assertEqual(c,{'ambiguous_review_lead':1})
    def test_missing(self):
        r,c=reconcile([{'name_as_listed':'B'}],[{'external_ref':'1','name_as_listed':'B'}])
        self.assertEqual(c,{'no_exact_lead':1})
    def test_variant_not_collapsed(self):
        r,c=reconcile([{'brand_as_listed':'A','name_as_listed':'Cream 50ml'}],[{'external_ref':'1','brand_raw':'A','official_name':'Cream 100ml'}])
        self.assertEqual(c,{'no_exact_lead':1})
if __name__=='__main__':unittest.main()
