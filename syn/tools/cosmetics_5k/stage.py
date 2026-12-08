"""Offline OBF TSV candidate staging. No database credentials or production writes."""
import csv, json, hashlib, argparse, gzip, re
from pathlib import Path
from collections import Counter
from datetime import datetime, timezone

def gtin(code):
    if not isinstance(code,str) or not re.fullmatch(r'[0-9]{8}|[0-9]{12}|[0-9]{13}|[0-9]{14}',code) or set(code)=={'0'}: return None
    if sum(int(c)*(3 if i%2 else 1) for i,c in enumerate(reversed(code)))%10: return None
    return code.zfill(14)

BRAND_FIELDS=('brands','brands_fr','brands_tags')
def valid_headers(fields):
    fields=set(fields or [])
    return {'code','product_name'}.issubset(fields) and bool(fields.intersection(BRAND_FIELDS))

def candidate(row):
    code=(row.get('code') or '').strip(); key=gtin(code)
    name=(row.get('product_name') or '').strip(); brand=next((row[k].strip() for k in BRAND_FIELDS if isinstance(row.get(k),str) and row[k].strip()),'')
    if not key: return None,'invalid_gtin'
    if not name or not brand: return None,'missing_identity'
    return {'gtin14':key,'original_code':code,'name_as_listed':name,'brand_as_listed':brand,'categories_raw':row.get('categories_tags') or row.get('categories') or '', 'ingredients_raw':row.get('ingredients_text') or '', 'image_reference':row.get('image_url') or '', 'ingredients_image_reference':row.get('image_ingredients_url') or '', 'market_tags':row.get('countries_tags') or '', 'brand_field':next((k for k in BRAND_FIELDS if isinstance(row.get(k),str) and row[k].strip()),None), 'source_url':f'https://world.openbeautyfacts.org/product/{code}', 'source':'Open Beauty Facts contributors','license':'ODbL-1.0','verification_status':'candidate_unverified','scope_status':'pending_cosmetics_review','raw':row},None

def stage(rows):
    groups={}; rejects=[]; counts=Counter()
    for i,row in enumerate(rows,2):
        p,err=candidate(row)
        if err: rejects.append({'line':i,'reason':err,'raw':row}); counts[err]+=1; continue
        groups.setdefault(p['gtin14'],[]).append(p)
    accepted=[]; conflicts=[]
    for key,items in groups.items():
        if len(items)>1:
            conflicts.append({'gtin14':key,'records':items,'reason':'duplicate_requires_review'}); counts['duplicate_rows']+=len(items)
        else: accepted.append(items[0])
    return accepted,conflicts,rejects,dict(counts)

def detect_delimiter(stream):
    pos=stream.tell()
    header=stream.readline()
    stream.seek(pos)
    for delim in ('\t',',',';'):
        fields=next(csv.reader([header],delimiter=delim),[])
        if valid_headers(fields): return delim
    raise ValueError('Unexpected export headers; expected code, product_name and a supported brand field')

def main():
    p=argparse.ArgumentParser();p.add_argument('input',type=Path);p.add_argument('output',type=Path);p.add_argument('--delimiter',choices=['auto','tab','comma'],default='auto');a=p.parse_args()
    a.output.mkdir(parents=True,exist_ok=False)
    h=hashlib.sha256()
    with a.input.open('rb') as f:
        for chunk in iter(lambda:f.read(1048576),b''): h.update(chunk)
    opener=gzip.open if a.input.suffix=='.gz' else open
    with opener(a.input,'rt',encoding='utf-8-sig',newline='') as f:
        csv.field_size_limit(8*1024*1024)
        delimiter=detect_delimiter(f) if a.delimiter=='auto' else ('\t' if a.delimiter=='tab' else ',')
        reader=csv.DictReader(f,delimiter=delimiter)
        if not valid_headers(reader.fieldnames): raise ValueError('Unexpected export headers')
        accepted,conflicts,rejects,counts=stage(reader)
    for name,rows in [('candidates',accepted),('duplicates',conflicts),('rejected',rejects)]:
        with (a.output/(name+'.jsonl')).open('w',encoding='utf-8') as f:
            for r in rows: f.write(json.dumps(r,ensure_ascii=False)+'\n')
    report={'input_sha256':h.hexdigest(),'processed_at':datetime.now(timezone.utc).isoformat(),'candidate_count':len(accepted),'duplicate_groups':len(conflicts),'rejected_rows':len(rejects),'reason_counts':counts,'verified_products':0,'production_writes':0}
    (a.output/'report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
if __name__=='__main__':main()
