import unittest
from import_eu_glossary import extract
def html(rows):
    return '<table><tr><td>Entry</td><td>Common Ingredient name</td></tr>'+''.join('<tr><td>'+str(n)+'</td><td>'+v+'</td></tr>' for n,v in rows)+'</table>'
class GlossaryTests(unittest.TestCase):
    def test_sequence(self):
        r=extract(html([(1,'AQUA'),(2,'CI 12345')]),2)
        self.assertEqual([x['entry_id'] for x in r],[1,2])
        self.assertEqual(r[0]['legal_permission'],'not_assessed')
    def test_entities(self):
        self.assertEqual(extract(html([(1,'A &amp; B')]),1)[0]['name'],'A & B')
    def test_markup(self):
        self.assertEqual(extract(html([(1,'<p>ALPHA</p> BETA')]),1)[0]['name'],'ALPHA BETA')
    def test_missing(self):
        with self.assertRaises(ValueError):extract(html([(1,'A')]),2)
    def test_gap(self):
        with self.assertRaises(ValueError):extract(html([(1,'A'),(3,'B')]),2)
    def test_duplicate(self):
        with self.assertRaises(ValueError):extract(html([(1,'A'),(1,'B')]),2)
    def test_no_header(self):
        with self.assertRaises(ValueError):extract('<tr><td>1</td><td>A</td></tr>',1)
    def test_blank(self):
        with self.assertRaises(ValueError):extract(html([(1,' ')]),1)
if __name__=='__main__':unittest.main()
