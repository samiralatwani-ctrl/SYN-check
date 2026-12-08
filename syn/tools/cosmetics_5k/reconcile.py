"""Read-only candidate reconciliation; exact normalized brand/name is a review lead, never identity proof."""
import argparse, json, re, unicodedata
from collections import defaultdict, Counter
from pathlib import Path

def norm(s):
    return ' '.join(re.findall(r'[^\W_]+',unicodedata.normalize('NFKC',str(s or '')).casefold(),flags=re.UNICODE))
def key(brand,name):
    b,n=norm(brand),norm(name)
    return (b,n) if b and n else None
def reconcile(pilot,local):
    index=defaultdict(set)
    for r in local:
        ref=r.get('external_ref')
        if not ref: continue
        for name in (r.get('official_name'),r.get('name_as_listed')):
            k=key(r.get('brand_raw'),name)
            if k: index[k].add(ref)
    results=[];counts=Counter()
    for p in pilot:
        k=key(p.get('brand_as_listed'),p.get('name_as_listed'))
        refs=sorted(index.get(k,set())) if k else []
        status='unique_review_lead' if len(refs)==1 else 'ambiguous_review_lead' if refs else 'no_exact_lead'
        counts[status]+=1
        results.append({'gtin14':p.get('gtin14'),'source_url':p.get('source_url'),'local_refs':refs,'status':status,'identity_verified':False})
    return results,dict(counts)
def main():
    a=argparse.ArgumentParser();a.add_argument('pilot',type=Path);a.add_argument('local',type=Path);a.add_argument('output',type=Path);v=a.parse_args()
    def rows(p):
        with p.open(encoding='utf-8') as f: return [json.loads(x) for x in f if x.strip()]
    r,c=reconcile(rows(v.pilot),rows(v.local))
    with v.output.open('x',encoding='utf-8') as f: json.dump({'counts':c,'results':r,'production_writes':0},f,ensure_ascii=False,indent=2)
if __name__=='__main__':main()
