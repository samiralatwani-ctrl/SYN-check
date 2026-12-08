import unittest
from select_pilot import classify,select,QUOTAS
def p(name,i=1,**kw):
    body=str(i).zfill(12); c=body+str((-sum(int(x)*(3 if j%2==0 else 1) for j,x in enumerate(reversed(body))))%10)
    return dict(original_code=c,gtin14=c.zfill(14),name_as_listed=name,verification_status='candidate_unverified',**kw)
class TestPilot(unittest.TestCase):
    def test_eye(self):
        for name in ('Eye cream','Mascara','Sérum cils','Eyebrow gel','Fard à paupières'):
            self.assertEqual(classify(p(name)),'eye_lash_brow')
    def test_exclude(self):
        for name in ('Eye drops','Injectable face filler','Contact lenses','Food supplement'):
            self.assertEqual(classify(p(name)),'excluded')
    def test_scope(self):
        self.assertEqual(classify(p('Face cream')),'skin')
        self.assertEqual(classify(p('Shampoo')),'other')
        self.assertEqual(classify(p('Unknown item')),'unclassified')
    def test_quota(self):
        rows=[p('Mascara',i) for i in range(1,201)]
        result,report=select(rows)
        self.assertEqual(len(result),150);self.assertEqual(report['groups']['skin']['shortfall'],200)
        self.assertEqual(report['verified_products'],0)
        self.assertEqual(report['production_writes'],0)
    def test_duplicate_and_ranking(self):
        rows=[p('Face cream',1),p('Face cream',1),p('Face cream',2,ingredients_raw='Aqua',image_reference='https://example.invalid/img')]
        result,report=select(rows)
        self.assertEqual(len(result),2);self.assertEqual(report['classification_counts']['invalid_or_duplicate'],1)
        self.assertEqual(result[0]['gtin14'],rows[2]['gtin14'])
        self.assertEqual(result[0]['scope_status'],'pending_manual_review')
if __name__=='__main__': unittest.main()
