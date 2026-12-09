import unittest
from stage import gtin, candidate, stage, detect_delimiter
from io import StringIO

def valid(body):
    return body+str((-sum(int(c)*(3 if i%2==0 else 1) for i,c in enumerate(reversed(body))))%10)

def row(code,**kw): return {'code':code,'product_name':'Synthetic test only','brands':'Test brand',**kw}
class TestStage(unittest.TestCase):
    def test_delimiter(self):
        for delim in ('\t', ',', ';'):
            stream=StringIO(delim.join(['code','product_name','brands'])+'\n')
            self.assertEqual(detect_delimiter(stream),delim)
            self.assertEqual(stream.tell(),0)
        with self.assertRaises(ValueError):
            detect_delimiter(StringIO('not,a,product\n'))
    def test_observed_export_schema(self):
        for field in ('brands_fr','brands_tags'):
            self.assertEqual(detect_delimiter(StringIO('code\tproduct_name\t'+field+'\n')),'\t')
            p,err=candidate({'code':valid('1234567'),'product_name':'Synthetic',field:'Test brand'})
            self.assertIsNone(err)
            self.assertEqual(p['brand_field'],field)
            self.assertEqual(p['brand_as_listed'],'Test brand')
        with self.assertRaises(ValueError):
            detect_delimiter(StringIO('code\tproduct_name\tbrand_owner\n'))
    def test_blank_alias(self):
        p,err=candidate({'code':valid('1234567'),'product_name':'Synthetic','brands':' ','brands_fr':'Test brand'})
        self.assertIsNone(err)
        self.assertEqual(p['brand_field'],'brands_fr')
    def test_valid(self):
        for n in (7,11,12,13):
            for i in range(25):
                with self.subTest(n=n,i=i):
                    x=valid(str(i+100).zfill(n)); self.assertEqual(gtin(x),x.zfill(14))
    def test_corrupt(self):
        for n in (7,11,12,13):
            for i in range(25):
                with self.subTest(n=n,i=i):
                    x=valid(str(i+100).zfill(n)); self.assertIsNone(gtin(x[:-1]+str((int(x[-1])+1)%10)))
    def test_missing(self):
        self.assertEqual(candidate(row(valid('1234567'),brands=''))[1],'missing_identity')
    def test_duplicate(self):
        x=valid('12345678901'); a,b,c,d=stage([row(x),row('0'+x)]); self.assertEqual(len(a),0);self.assertEqual(len(b),1)
    def test_pending(self):
        a,b,c,d=stage([row(valid('1234567'))]);self.assertEqual(a[0]['verification_status'],'candidate_unverified');self.assertEqual(a[0]['scope_status'],'pending_cosmetics_review')
    def test_bad_values(self):
        for x in ('','abc','00000000','123',None,'１２３４５６７８'): self.assertIsNone(gtin(x))
if __name__=='__main__':unittest.main(verbosity=2)
