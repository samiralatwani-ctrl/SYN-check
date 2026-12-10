"""Read-only formula audit. Exact text matches are review flags, not merge authority."""
import hashlib
import re
from collections import defaultdict


def text_key(text):
    return re.sub(r'\s+', ' ', text or '').strip().casefold()


def audit(rows):
    groups = defaultdict(list)
    decisions = []
    for row in rows:
        raw = row.get('raw_text') or ''
        key = text_key(raw)
        if key:
            groups[(row['external_ref'], key)].append(row['id'])
        reasons = []
        if not key:
            reasons.append('missing_ingredient_text')
        if row.get('mapped_ingredients', 0) == 0:
            reasons.append('ingredient_mapping_missing')
        if not row.get('market'):
            reasons.append('retail_market_unconfirmed')
        if not row.get('gtin'):
            reasons.append('retail_gtin_unconfirmed')
        if row.get('exposed_formulas'):
            reasons.append('formula_rpc_exposure_requires_review')
        decisions.append({
            'formula_id': row['id'], 'external_ref': row['external_ref'],
            'source_url': row.get('source_url'),
            'raw_text_sha256': hashlib.sha256(raw.encode()).hexdigest(),
            'mapped_ingredients': row.get('mapped_ingredients', 0),
            'decision': 'hold_for_review', 'reasons': reasons,
            'scientific_approval': False, 'production_write': False,
        })
    duplicates = [dict(external_ref=ref, formula_ids=ids,
                       action='review_variant_provenance_do_not_delete')
                  for (ref, _), ids in groups.items() if len(ids) > 1]
    return dict(formula_records=len(rows),
                product_identities=len({r['external_ref'] for r in rows}),
                missing_mapping=sum(r.get('mapped_ingredients', 0) == 0 for r in rows),
                repeated_text_groups=duplicates, decisions=decisions,
                newly_approved=0, production_writes=0)
