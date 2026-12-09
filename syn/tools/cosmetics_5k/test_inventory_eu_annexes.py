import unittest
from inventory_eu_annexes import extract,ANNEXES
def fixture():
    return ''.join(f'<p>ANNEX {a}</p><table><tr><td rowspan="2">1</td><td>Text &amp; condition</td></tr><tr><td>Second use</td></tr></table>' for a in ANNEXES)
class InventoryTests(unittest.TestCase):
    def test_all_annexes(self):
        t,c=extract(fixture());self.assertEqual(c,{a:2 for a in ANNEXES})
    def test_span(self):
        t,_=extract(fixture());self.assertEqual(t[0]['rows'][0][0]['rowspan'],'2')
    def test_text(self):
        t,_=extract(fixture());self.assertEqual(t[0]['rows'][0][1]['text'],'Text & condition')
    def test_missing(self):
        with self.assertRaises(ValueError):extract('<p>ANNEX II</p><table><tr><td>1</td></tr></table>')
    def test_excludes_later_annex(self):
        t,_=extract(fixture()+'<p>ANNEX VII</p><table><tr><td>Other</td></tr></table>');self.assertEqual(len(t),5)
if __name__=='__main__':unittest.main()
