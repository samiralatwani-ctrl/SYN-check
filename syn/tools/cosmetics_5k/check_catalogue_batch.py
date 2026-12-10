"""Validate reviewed manufacturer JSON evidence without granting other dimensions."""
import re
from urllib.parse import urlsplit, unquote

HOSTS = {'Mario Badescu': 'www.mariobadescu.com', 'OFRA': 'ofracosmetics.com',
         'J.Cat Beauty': 'jcatbeauty.com', 'Clinique': 'www.clinique.com',
         'COSRX': 'www.cosrx.com', 'Beauty of Joseon': 'beautyofjoseon.com',
         'The Body Shop': 'www.thebodyshop.com'}
VENDORS = {'Mario Badescu': {'Mario Badescu'}, 'OFRA': {'OFRA Cosmetics', 'Ofra Cosmetics'},
           'J.Cat Beauty': {'J.Cat Beauty'}, 'Clinique': {'Clinique'},
           'COSRX': {'COSRX Official', 'COSRX official'}, 'Beauty of Joseon': {'Beauty of Joseon'},
           'The Body Shop': {'The Body Shop'}}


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
        if unquote(capture.path) != unquote(source.path) + '.json' or resolved.path != capture.path:
            raise ValueError('Capture is not the direct product record')
        if r['http_status'] != 200 or r['collection_status'] != 'captured':
            raise ValueError('Failed source retrieval')
        if not re.fullmatch('[0-9a-f]{64}', r['capture_sha256']):
            raise ValueError('Missing capture digest')
        if r['product_id'] != r['expected_product_id'] or r['product_id'] <= 0:
            raise ValueError('Manufacturer product ID mismatch')
        if r['manufacturer_vendor'] not in VENDORS.get(r['brand'], set()):
            raise ValueError('Wrong publisher vendor')
        if not r.get('manufacturer_title') or not r.get('has_description'):
            raise ValueError('Insufficient manufacturer product evidence')
        if unquote(source.path).split('/')[-1] != r['manufacturer_handle']:
            raise ValueError('Product handle mismatch')
        if r.get('identity_review') != 'approved_identity_scope' or not r.get('reviewed_on') or not r.get('review_note'):
            raise ValueError('Manual evidence decision required')
        if r['reference_approved_scope'] != 'commercial_identity_only' or r['gtin'] is not None:
            raise ValueError('Unsupported barcode or approval scope')
        if r['formula_status'] != 'pending' or r['retail_market'] is not None or r['iraqi_registration'] != 'not_verified':
            raise ValueError('Unreviewed dimensions promoted')
    return len(ids)
