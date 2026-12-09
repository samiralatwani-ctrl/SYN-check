"""Select a review-only cosmetics cohort from OBF staging."""
import argparse, json, re, unicodedata
from pathlib import Path
from collections import Counter
from stage import gtin

QUOTAS={'skin':200,'eye_lash_brow':150,'other':150}
EXPANSION_QUOTAS={'skin':1800,'eye_lash_brow':700,'other':2500}
EXCLUDE=r'\b(injection|injectable|filler|botulinum|medicine|drug|medicament|eye drops|collyre|contact lenses|supplement|food|shampoo for pets|veterinary)\b'
EYE=r'\b(eye|eyes|eyelash|eyelashes|lash|lashes|eyebrow|eyebrows|brow|mascara|eyeliner|eyeshadow|kohl|yeux|oeil|cils|sourcils|fard a paupieres)\b'
SKIN=r'\b(face|facial|skin care|skincare|moisturizer|moisturiser|serum|face cream|visage|creme hydratante|soins du visage|nettoyant visage)\b'
OTHER=r'\b(shampoo|shampoing|conditioner|hair|cheveux|lipstick|lip gloss|lip balm|rouge a levres|baume a levres|body lotion|body cream|hand cream|corps|mains|perfume|parfum|deodorant|sunscreen|sun protection|solaire|nail polish|vernis|foundation|fond de teint|makeup|maquillage)\b'
OTHER_SPECIFIC=r'\b(hair|cheveux|shampoo|shampoing|conditioner|lip|lips|levres|lipstick|body|corps|hand|hands|mains|nail|nails|ongles|concealer|foundation|fond de teint|deodorant|perfume|parfum)\b'
HOUSEHOLD=r'\b(wood clean(?:er|ing)|furniture polish|floor clean(?:er|ing)|laundry detergent|dishwashing liquid)\b'
MEDICAL_EXTRA=r'\b(lice|head lice|poux|lause|laeuse|antifungal|antibiotic|ophthalmic|ophthalmologique|medicated|therapeutic)\b'
def norm(s):
    return ''.join(c for c in unicodedata.normalize('NFKD',str(s or '').casefold()) if not unicodedata.combining(c)).replace('-',' ').replace('_',' ')
def classify(p):
    raw=p.get('raw') or {}
    s=norm(' '.join(str(x or '') for x in (p.get('categories_raw'),raw.get('categories_fr'),raw.get('main_category'),p.get('name_as_listed'))))
    if re.search(EXCLUDE,s) or re.search(MEDICAL_EXTRA,s) or re.search(HOUSEHOLD,s): return 'excluded'
    if re.search(EYE,s): return 'eye_lash_brow'
    if re.search(OTHER_SPECIFIC,s): return 'other'
    if re.search(SKIN,s) and re.search(r'\b(face|facial|skin|skincare|visage|peau)\b',s): return 'skin'
    if re.search(OTHER,s): return 'other'
    return 'unclassified'
def https(s): return isinstance(s,str) and s.startswith('https://')
def iraq_tag(p):
    return 'en:iraq' in {x.strip().lower() for x in str(p.get('market_tags') or '').split(',')}
def quality(p):
    return (bool(p.get('ingredients_raw','').strip()) and https(p.get('image_reference')) and https(p.get('ingredients_image_reference')),iraq_tag(p),bool(p.get('ingredients_raw','').strip()),https(p.get('image_reference')),https(p.get('ingredients_image_reference')),p.get('brand_field') in ('brands','brands_fr'))
def select(rows,quotas=QUOTAS):
    groups={k:[] for k in quotas}; counts=Counter(); seen=set()
    for p in rows:
        key=gtin(p.get('original_code'))
        if not key or key!=p.get('gtin14') or key in seen or p.get('verification_status')!='candidate_unverified':
            counts['invalid_or_duplicate']+=1; continue
        seen.add(key)
        k=classify(p); counts[k]+=1
        if k in groups: groups[k].append(p)
    result=[]; by_group={}
    for k,quota in quotas.items():
        ranked=sorted(groups[k],key=lambda p:(tuple(-int(x) for x in quality(p)),p['gtin14']))
        chosen=ranked[:quota]
        by_group[k]={'available':len(ranked),'selected':len(chosen),'target':quota,'shortfall':quota-len(chosen),'complete_reference_links':sum(quality(row)[0] for row in chosen)}
        for p in chosen:
            # Project only source-linked fields; no raw contributor metadata.
            result.append({**{f:p.get(f) for f in ('gtin14','original_code','name_as_listed','brand_as_listed','brand_field','categories_raw','ingredients_raw','image_reference','ingredients_image_reference','market_tags','source_url','source','license')},'pilot_group':k,'verification_status':'candidate_unverified','scope_status':'pending_manual_review'})
    report={'selected':len(result),'groups':by_group,'classification_counts':dict(counts),'ingredients_present':sum(bool(p.get('ingredients_raw')) for p in result),'image_links_present':sum(https(p.get('image_reference')) for p in result),'ingredient_image_links_present':sum(https(p.get('ingredients_image_reference')) for p in result),'iraq_market_tag_present':sum(iraq_tag(p) for p in result),'verified_products':0,'production_writes':0}
    return result,report
def main():
    p=argparse.ArgumentParser();p.add_argument('input',type=Path);p.add_argument('output',type=Path);p.add_argument('--expansion',action='store_true');a=p.parse_args()
    a.output.mkdir(parents=True,exist_ok=False)
    with a.input.open(encoding='utf-8') as f: selected,report=select((json.loads(x) for x in f if x.strip()), EXPANSION_QUOTAS if a.expansion else QUOTAS)
    with (a.output/'pilot.jsonl').open('w',encoding='utf-8') as f:
        for row in selected: f.write(json.dumps(row,ensure_ascii=False)+'\n')
    (a.output/'pilot-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report))
if __name__=='__main__':main()
