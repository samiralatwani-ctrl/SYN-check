"""Review-only eCFR section inventory, no rule activation or database writes."""
import argparse, hashlib, json, re
from pathlib import Path
import xml.etree.ElementTree as ET
PARTS=('70','73','74','82','250','700','701','740')
DATE='2026-12-08'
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
    report={'date':DATE,'parts':{},'active_rules':0,'production_writes':0}
    a.output.mkdir(parents=True,exist_ok=False)
    for part in PARTS:
        raw=(a.source/(part+'.xml')).read_bytes()
        sections=extract(raw,part)
        url=f'https://www.ecfr.gov/api/versioner/v1/full/{DATE}/title-21.xml?part={part}'
        (a.output/(part+'.json')).write_text(json.dumps(sections,ensure_ascii=False),encoding='utf-8')
        report['parts'][part]={'sections':len(sections),'sha256':hashlib.sha256(raw).hexdigest(),'source_url':url}
    (a.output/'report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
if __name__=='__main__':main()
