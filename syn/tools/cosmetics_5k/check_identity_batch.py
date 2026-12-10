"""Validate independent identity-only references; never infer barcode or formula approval."""
import json
import re
from pathlib import Path
from urllib.parse import urlparse

LEDGER = Path(__file__).resolve().parents[2] / 'data/reference-batches/v4-day2/reviewed-ledger.json'
HOSTS = {'CeraVe': {'www.cerave.com'}, 'Clarins': {'www.clarinsusa.com'}, 'The Ordinary': {'theordinary.com'},
         'Clinique': {'www.clinique.com'}, 'Neutrogena': {'www.neutrogena.com'}}

def validate(rows):
    ids, names = set(), set()
    for r in rows:
        identity = (r['brand'].casefold(), re.sub(r'[^a-z0-9]', '', r['official_name'].casefold()))
        if not identity[1] or r['external_ref'] in ids or identity in names:
            raise ValueError('Missing or duplicated identity')
        ids.add(r['external_ref']); names.add(identity)
        u = urlparse(r['source_url'])
        if u.scheme != 'https' or u.hostname not in HOSTS.get(r['brand'], set()) or u.path == '/':
            raise ValueError('A direct manufacturer product source is required')
        if r['identity_review'] != 'approved_identity_scope' or r['reference_approved_scope'] != 'commercial_identity_only':
            raise ValueError('Unsupported approval scope')
        if r['gtin'] is not None or r['formula_status'] != 'pending' or r['iraqi_registration'] != 'not_verified':
            raise ValueError('Identity approval cannot imply another approval dimension')
        if not r.get('source_heading_witness') or not r.get('reviewed_on'):
            raise ValueError('Missing witness or review date')
        if r['source_capture_method'] == 'direct_http':
            if r.get('http_status') != 200 or not re.fullmatch(r'[0-9a-f]{64}', r.get('page_sha256', '')):
                raise ValueError('Invalid direct capture provenance')
        elif r['source_capture_method'] != 'web_source_read':
            raise ValueError('Unknown provenance')
        f = r.get('formula_extraction')
        if f and (f['review_status'] != 'pending' or f['applies_to_imported_variant'] is not False):
            raise ValueError('Unmatched formula candidate must stay pending')
    return len(ids)

if __name__ == '__main__':
    print(f'Validated {validate(json.loads(LEDGER.read_text()))} independent identity-only records')
