"""Offline EU annex table inventory. Preserves cell text and spans; never activates rules."""
import argparse, hashlib, json, re
from html.parser import HTMLParser
from pathlib import Path
SOURCE='https://eur-lex.europa.eu/eli/reg/2009/1223/2026-05-18/eng'
ANNEXES=('II','III','IV','V','VI')
class Inventory(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.annex=None; self.tables=[]; self.stack=[]; self.text=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='table':
            self.stack.append({'annex':self.annex,'rows':[],'row':None,'cell':None})
        elif self.stack:
            t=self.stack[-1]
            if tag=='tr': t['row']=[]
            elif tag in ('td','th') and t['row'] is not None:
                t['cell']={'tag':tag,'rowspan':a.get('rowspan','1'),'colspan':a.get('colspan','1'),'parts':[]}
            elif tag in ('br','p','div') and t['cell'] is not None: t['cell']['parts'].append(' ')
        elif tag in ('p','h1','h2','h3','h4','div'): self.text=[]
    def handle_data(self,data):
        if self.stack:
            c=self.stack[-1]['cell']
            if c is not None:c['parts'].append(data)
        else:self.text.append(data)
    def handle_endtag(self,tag):
        if self.stack:
            t=self.stack[-1]
            if tag in ('td','th') and t['cell'] is not None:
                c=t['cell']; c['text']=' '.join(''.join(c.pop('parts')).split());t['row'].append(c);t['cell']=None
            elif tag=='tr' and t['row'] is not None:
                t['rows'].append(t['row']);t['row']=None
            elif tag=='table':
                self.stack.pop()
                if not self.stack and t['annex'] in ANNEXES:self.tables.append({'annex':t['annex'],'rows':t['rows']})
        elif tag in ('p','h1','h2','h3','h4','div'):
            s=' '.join(''.join(self.text).split())
            m=re.fullmatch(r'ANNEX\s+(I{1,3}|IV|V|VI|VII|VIII|IX|X)',s,re.I)
            if m:self.annex=m.group(1).upper()
            self.text=[]
def extract(html):
    p=Inventory();p.feed(html);p.close()
    counts={a:sum(len(t['rows']) for t in p.tables if t['annex']==a) for a in ANNEXES}
    if not all(counts.values()):raise ValueError(f'Missing annex table rows: {counts}')
    return p.tables,counts
def main():
    a=argparse.ArgumentParser();a.add_argument('html',type=Path);a.add_argument('output',type=Path);v=a.parse_args()
    raw=v.html.read_bytes(); tables,counts=extract(raw.decode('utf-8-sig'))
    v.output.mkdir(parents=True,exist_ok=False)
    with (v.output/'annex-tables.json').open('x',encoding='utf-8') as f:json.dump(tables,f,ensure_ascii=False)
    report={'source_url':SOURCE,'source_sha256':hashlib.sha256(raw).hexdigest(),'table_rows_by_annex':counts,'status':'raw_review_required','active_rules':0,'production_writes':0}
    (v.output/'report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
if __name__=='__main__':main()
