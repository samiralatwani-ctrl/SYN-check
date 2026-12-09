"""Extract numbered names from EU 2025/1175 HTML, offline; no production writes."""
from html.parser import HTMLParser
from pathlib import Path
import argparse, hashlib, json, re, unicodedata

SOURCE='https://eur-lex.europa.eu/eli/dec_impl/2025/1175/oj/eng'
EXPECTED=30418
class Rows(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows=[];self.row=None;self.cell=None
    def handle_starttag(self,tag,attrs):
        if tag=='tr': self.row=[];self.cell=None
        elif tag in ('td','th') and self.row is not None: self.cell=[]
        elif tag=='br' and self.cell is not None: self.cell.append(' ')
    def handle_data(self,data):
        if self.cell is not None: self.cell.append(data)
    def handle_endtag(self,tag):
        if tag in ('td','th') and self.cell is not None and self.row is not None:
            self.row.append(' '.join(''.join(self.cell).split()));self.cell=None
        elif tag=='tr' and self.row is not None:
            self.rows.append(self.row);self.row=None;self.cell=None
def extract(html,expected=EXPECTED):
    parser=Rows();parser.feed(html);parser.close()
    out=[];started=False
    for row in parser.rows:
        if len(row)!=2: continue
        a,b=row
        if a.casefold()=='entry' and b.casefold()=='common ingredient name':
            started=True;continue
        if not started or not re.fullmatch(r'[0-9]+',a): continue
        n=int(a)
        if n!=len(out)+1 or not b: raise ValueError(f'Unexpected entry sequence at {n}')
        out.append({'entry_id':n,'name':b,'normalized_name':unicodedata.normalize('NFKC',b).upper(),'source_url':SOURCE,'source_version':'EU 2025/1175','applicable_from':'2026-07-30','legal_permission':'not_assessed'})
        if n==expected: break
    if len(out)!=expected: raise ValueError(f'Expected {expected} entries, got {len(out)}')
    return out
def main():
    p=argparse.ArgumentParser();p.add_argument('html',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
    data=a.html.read_bytes();rows=extract(data.decode('utf-8-sig'))
    a.output.mkdir(parents=True,exist_ok=False)
    with (a.output/'glossary.jsonl').open('x',encoding='utf-8') as f:
        for row in rows: f.write(json.dumps(row,ensure_ascii=False)+'\n')
    report={'entries':len(rows),'source_url':SOURCE,'sha256':hashlib.sha256(data).hexdigest(),'normalized_name_collisions':len(rows)-len({r['normalized_name'] for r in rows}),'production_writes':0}
    (a.output/'report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
if __name__=='__main__':main()
