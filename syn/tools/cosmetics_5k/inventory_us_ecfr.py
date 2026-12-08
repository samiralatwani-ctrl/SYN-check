"""Review-only eCFR section inventory, no rule activation or database writes."""
import argparse, hashlib, json, re
from datetime import date
from pathlib import Path
import xml.etree.ElementTree as ET
PARTS=('70','73','74','82','250','700','701','740')
def select_date(meta):
    titles=[t for t in meta['titles'] if t['number']==21 and not t.get('reserved')]
    if len(titles)!=1: raise ValueError('Expected exactly one Title 21')
    if meta.get('meta',{}).get('import_in_progress'): raise ValueError('eCFR update in progress')
    value=titles[0]['up_to_date_as_of']
    if date.fromisoformat(value).isoformat()!=value or date.fromisoformat(value)>date.today(): raise ValueError('Invalid source currency date')
    return value
def extract(raw,part):
    if part not in PARTS: raise ValueError('Unexpected part')
    if b'<!DOCTYPE' in raw.upper() or b'<!ENTITY' in raw.upper(): raise ValueError('Unexpected XML declaration')
    root=ET.fromstring(raw)
    sections=[]
    for node in root.iter():
        if node.attrib.get('TYPE')!='SECTION':continue
        number=node.attrib.get('N','')
        if not re.fullmatch(re.escape(part)+r'\.\d+[a-z]?',number):continue
        text=' '.join(' '.join(node.itertext()).split())
        if not text:raise ValueError('Empty section')
        sections.append({'section':number,'text':text,'xml':ET.tostring(node,encoding='unicode'),'status':'review_required'})
    if not sections or len({s['section'] for s in sections})!=len(sections):raise ValueError('Missing or duplicate sections')
    return sections
def main():
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
    metadata=json.loads((a.source/'titles.json').read_text()); selected=select_date(metadata)
    report={'date':selected,'parts':{},'active_rules':0,'production_writes':0}
    a.output.mkdir(parents=True,exist_ok=False)
    for part in PARTS:
        raw=(a.source/(part+'.xml')).read_bytes()
        sections=extract(raw,part)
        url=f'https://www.ecfr.gov/api/versioner/v1/full/{selected}/title-21.xml?part={part}'
        (a.output/(part+'.json')).write_text(json.dumps(sections,ensure_ascii=False),encoding='utf-8')
        report['parts'][part]={'sections':len(sections),'sha256':hashlib.sha256(raw).hexdigest(),'source_url':url}
    (a.output/'report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
if __name__=='__main__':main()
