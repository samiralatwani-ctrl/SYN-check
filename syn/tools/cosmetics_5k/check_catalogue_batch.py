"""Validate reviewed manufacturer JSON evidence without granting other dimensions."""
import re
import unicodedata
from urllib.parse import urlsplit, unquote

HOSTS = {'Mario Badescu': 'www.mariobadescu.com', 'OFRA': 'ofracosmetics.com',
         'J.Cat Beauty': 'jcatbeauty.com', 'Clinique': 'www.clinique.com',
         'COSRX': 'www.cosrx.com', 'Beauty of Joseon': 'beautyofjoseon.com',
         'The Body Shop': 'www.thebodyshop.com', 'The INKEY List': 'www.theinkeylist.com',
         'Anua': 'anua.com', 'SKIN1004': 'www.skin1004.com', 'Oway': 'oway.com',
         'The Ordinary': 'theordinary.com'}
VENDORS = {'Mario Badescu': {'Mario Badescu'}, 'OFRA': {'OFRA Cosmetics', 'Ofra Cosmetics'},
           'J.Cat Beauty': {'J.Cat Beauty'}, 'Clinique': {'Clinique'},
           'COSRX': {'COSRX Official', 'COSRX official'}, 'Beauty of Joseon': {'Beauty of Joseon'},
           'The Body Shop': {'The Body Shop'}, 'The INKEY List': {'The INKEY List USA','INKEY USA','Inkey List','The Inkey List USA'},
           'Anua': {'Anua US','Anua Global'}, 'SKIN1004': {'SKIN1004'}, 'Oway': {'Oway COM'}}


def identity_name(text):
    text=text.replace('™','').replace('®','')
    text=re.sub(r'\s*-\s*\d+(?:\.\d+)?\s*(?:fl\.?\s*oz|oz|ml|g)\s*$','',text,flags=re.I)
    text=unicodedata.normalize('NFKD',text).encode('ascii','ignore').decode().casefold()
    return re.sub('[^a-z0-9+%.]','',text)


def validate(rows):
    ids, families = set(), set()
    for r in rows:
        if r['external_ref'] in ids or r['family_key'] in families:
            raise ValueError('Repeated product or family')
        ids.add(r['external_ref']); families.add(r['family_key'])
        source, capture, resolved = map(urlsplit, [r['source_url'], r['source_capture_url'], r['resolved_capture_url']])
        host = HOSTS.get(r['brand'])
        if any(u.scheme != 'https' or u.hostname != host for u in [source, capture, resolved]):
            raise ValueError('Manufacturer host mismatch')
        kind=r.get('source_capture_method','manufacturer_json')
        if kind not in ('manufacturer_json','html_product_page'):
            raise ValueError('Unsupported capture type')
        if kind=='manufacturer_json' and (unquote(capture.path) != unquote(source.path) + '.json' or resolved.path != capture.path):
            raise ValueError('Capture is not the direct product record')
        if kind=='html_product_page':
            if r['brand']!='The Ordinary' or capture.path!=source.path or resolved.path!=source.path or not source.path.endswith('.html'):
                raise ValueError('Invalid HTML manufacturer capture')
            norm=lambda s:re.sub(r'\s+',' ',s.replace('™','').replace('®','')).strip().casefold()
            if norm(r['official_name']) not in {norm(h) for h in r.get('source_heading_witness',[])}:
                raise ValueError('Product heading does not establish identity')
        if r['http_status'] != 200 or r['collection_status'] != 'captured':
            raise ValueError('Failed source retrieval')
        if not re.fullmatch('[0-9a-f]{64}', r['capture_sha256']):
            raise ValueError('Missing capture digest')
        if kind=='manufacturer_json' and (r['product_id'] != r['expected_product_id'] or r['product_id'] <= 0):
            raise ValueError('Manufacturer product ID mismatch')
        if kind=='manufacturer_json' and r['manufacturer_vendor'] not in VENDORS.get(r['brand'], set()):
            raise ValueError('Wrong publisher vendor')
        if kind=='manufacturer_json' and not r.get('manufacturer_title'):
            raise ValueError('Insufficient manufacturer product evidence')
        if kind=='manufacturer_json' and not r.get('has_description'):
            # Some storefronts put product content in metafields rather than body_html.
            # Require a separately captured, matching first-party product page in that case.
            witness=r.get('supplementary_html',{})
            if (witness.get('http_status')!=200 or witness.get('source_url')!=r['source_url'] or
                witness.get('resolved_url')!=r['source_url'] or not re.fullmatch('[0-9a-f]{64}',witness.get('sha256','')) or
                identity_name(r['manufacturer_title']) not in {identity_name(h) for h in witness.get('headings',[])}):
                raise ValueError('Missing supplementary manufacturer page evidence')
        if kind=='manufacturer_json' and identity_name(r['official_name'])!=identity_name(r['manufacturer_title']):
            raise ValueError('Approved name differs from manufacturer identity')
        if kind=='manufacturer_json' and unquote(source.path).split('/')[-1] != r['manufacturer_handle']:
            raise ValueError('Product handle mismatch')
        if r.get('identity_review') != 'approved_identity_scope' or not r.get('reviewed_on') or not r.get('review_note'):
            raise ValueError('Manual evidence decision required')
        if r['reference_approved_scope'] != 'commercial_identity_only' or r['gtin'] is not None:
            raise ValueError('Unsupported barcode or approval scope')
        if r['formula_status'] != 'pending' or r['retail_market'] is not None or r['iraqi_registration'] != 'not_verified':
            raise ValueError('Unreviewed dimensions promoted')
    return len(ids)
