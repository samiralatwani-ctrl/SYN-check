import unittest
from select_pilot import classify,select,QUOTAS,EXPANSION_QUOTAS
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
    def test_household_products_with_misleading_cosmetics_categories(self):
        self.assertEqual(classify(p('Murphy Oil Soap Multi-use Wood Cleaning Spray',categories_raw='en:face')), 'excluded')
        self.assertEqual(classify(p('Facial cleansing oil')), 'skin')

    def test_scope(self):
        self.assertEqual(classify(p('Face cream')),'skin')
        self.assertEqual(classify(p('Shampoo')),'other')
        self.assertEqual(classify(p('Unknown item')),'unclassified')
    def test_observed_misclassifications(self):
        for name,category in [('Hair Serum','en:hair-care'),('Lip Balm','en:face,en:lip-balms'),('ALOE','fr:creme-hydratante-pour-mains'),('Shape Tape Ultra Creamy','en:face,en:concealer'),('Crème de Soin Corps','en:body,en:face')]:
            self.assertEqual(classify(p(name,categories_raw=category)),'other')
        self.assertEqual(classify(p('Serum')),'unclassified')
        self.assertEqual(classify(p('Shampoo gegen Läuse')),'excluded')
        self.assertEqual(classify(p('Eye cream',categories_raw='en:face')),'eye_lash_brow')
    def test_market_priority(self):
        from select_pilot import iraq_tag
        rows=[p('Face cream',1,market_tags='en:france'),p('Face cream',2,market_tags='en:france,en:iraq')]
        result,report=select(rows)
        self.assertTrue(iraq_tag(result[0]))
        self.assertEqual(report['iraq_market_tag_present'],1)
    def test_quota(self):
        rows=[p('Mascara',i) for i in range(1,201)]
        result,report=select(rows)
        self.assertEqual(len(result),150);self.assertEqual(report['groups']['skin']['shortfall'],200)
        self.assertEqual(report['verified_products'],0)
        self.assertEqual(report['production_writes'],0)
    def test_expansion_quotas_preserve_verification_status(self):
        self.assertEqual(sum(EXPANSION_QUOTAS.values()),5000)
        self.assertEqual(EXPANSION_QUOTAS['eye_lash_brow'],700)
        rows=[p('Mascara',i) for i in range(1,705)]
        result,report=select(rows,EXPANSION_QUOTAS)
        self.assertEqual(len(result),700)
        self.assertEqual(report['groups']['eye_lash_brow']['complete_reference_links'],0)
        self.assertTrue(all(row['verification_status']=='candidate_unverified' for row in result))

    def test_duplicate_and_ranking(self):
        rows=[p('Face cream',1),p('Face cream',1),p('Face cream',2,ingredients_raw='Aqua',image_reference='https://example.invalid/img')]
        result,report=select(rows)
        self.assertEqual(len(result),2);self.assertEqual(report['classification_counts']['invalid_or_duplicate'],1)
        self.assertEqual(result[0]['gtin14'],rows[2]['gtin14'])
        self.assertEqual(result[0]['scope_status'],'pending_manual_review')
if __name__=='__main__': unittest.main()
