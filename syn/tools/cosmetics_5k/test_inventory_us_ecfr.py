import unittest
from inventory_us_ecfr import extract
def fixture(n='700.11',body='<P>Example provision.</P>'):
    return f'<DIV5 TYPE="PART" N="700"><DIV8 TYPE="SECTION" N="{n}">{body}</DIV8></DIV5>'.encode()
class EcfrTests(unittest.TestCase):
    def test_section(self):
        r=extract(fixture(),'700')
        self.assertEqual(r[0]['section'],'700.11')
        self.assertEqual(r[0]['status'],'review_required')
        self.assertIn('Example provision.',r[0]['text'])
    def test_preserves_markup(self):
        self.assertIn('<P>',extract(fixture(),'700')[0]['xml'])
    def test_wrong_part(self):
        with self.assertRaises(ValueError):extract(fixture(),'701')
    def test_unsupported_part(self):
        with self.assertRaises(ValueError):extract(fixture(),'999')
    def test_empty(self):
        with self.assertRaises(ValueError):extract(fixture(body=''),'700')
    def test_duplicate(self):
        raw=b'<ROOT><DIV8 TYPE="SECTION" N="700.11">A</DIV8><DIV8 TYPE="SECTION" N="700.11">B</DIV8></ROOT>'
        with self.assertRaises(ValueError):extract(raw,'700')
    def test_dtd(self):
        with self.assertRaises(ValueError):extract(b'<!DOCTYPE foo>'+fixture(),'700')
    def test_no_sections(self):
        with self.assertRaises(ValueError):extract(b'<ROOT/>','700')
if __name__=='__main__':unittest.main()
