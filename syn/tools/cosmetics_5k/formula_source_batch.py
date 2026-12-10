"""Validate and stage source-published ingredient lists in an isolated evidence queue.

The queue is not the application's formula registry. No identity, GTIN, formula,
scientific or regulatory approval is inferred. Published spellings are retained.
"""
import argparse
import json
import re
import sqlite3
import unicodedata
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

HOSTS = {'Mario Badescu': 'www.mariobadescu.com', 'The INKEY List': 'www.theinkeylist.com'}


def split_published_list(text):
    result, start, depth = [], 0, 0
    for i, ch in enumerate(text):
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth -= 1
        if depth < 0:
            raise ValueError('Unbalanced parentheses')
        if ch == ',' and depth == 0:
            result.append(text[start:i].strip())
            start = i + 1
    if depth:
        raise ValueError('Unbalanced parentheses')
    result.append(text[start:].strip().removesuffix('.'))
    if any(not x or len(x) > 180 for x in result):
        raise ValueError('Empty or ambiguous ingredient entry')
    return result


def validate(row):
    url = urlsplit(row['source_url'])
    if url.scheme != 'https' or url.hostname != HOSTS.get(row['brand']) or not url.path.startswith('/products/'):
        raise ValueError('Direct approved manufacturer source required')
    if not re.fullmatch('[0-9a-f]{64}', row['source_document_sha256']):
        raise ValueError('Missing document fingerprint')
    if not row['source_heading'] or not row['source_locator'] or not row['source_as_of']:
        raise ValueError('Missing source provenance')
    def name_key(value):
        return re.sub('[^a-z0-9]', '', unicodedata.normalize('NFKD', value).encode('ascii','ignore').decode().lower())
    def product_heading(value):
        value = re.sub(r'\s*\|\s*The INKEY List\s*$', '', value, flags=re.I)
        return re.sub(r'\s*-\s*\d+(?:\.\d+)?\s*(?:ml|g)\s*$', '', value, flags=re.I)
    if not any(name_key(product_heading(h)) == name_key(row['official_name']) for h in row['source_heading']):
        raise ValueError('Source product heading mismatch')
    if datetime.fromisoformat(row['source_as_of']).tzinfo is None:
        raise ValueError('Capture time must include timezone')
    if row['formula_effective_from'] is not None or row['gtin_link_verified'] is not False or row['physical_pack_formula_verified'] is not False:
        raise ValueError('Unsubstantiated formula/variant claim')
    if row['scientific_approval'] is not False or row['production_write'] is not False:
        raise ValueError('Approval is outside source-capture scope')
    if row['review_status'] != 'source_list_captured_pending_variant_and_formula_review':
        raise ValueError('Approval cannot be inferred from capture')
    terms = split_published_list(row['raw_text'])
    if row['ingredients'] != [dict(position=i + 1, published_name=name) for i, name in enumerate(terms)]:
        raise ValueError('Source order or text changed')
    return terms


def stage(rows, connection):
    """Idempotent SQLite queue, never a Supabase/production connection."""
    if not isinstance(connection, sqlite3.Connection):
        raise ValueError('Isolated SQLite connection required')
    refs = [r['external_ref'] for r in rows if 'ingredients' in r]
    if len(refs) != len(set(refs)):
        raise ValueError('Duplicate product identity')
    captured = [r for r in rows if 'ingredients' in r]
    for row in captured:
        validate(row)
    with connection:
        connection.execute('create table if not exists source_formula_candidates(external_ref text primary key, document_sha256 text not null, payload text not null)')
        for row in captured:
            payload = json.dumps(row, sort_keys=True, ensure_ascii=False)
            existing = connection.execute('select payload from source_formula_candidates where external_ref=?', (row['external_ref'],)).fetchone()
            if existing and existing[0] != payload:
                raise ValueError('Conflicting evidence: preserve previous capture for review')
            connection.execute('insert or ignore into source_formula_candidates values(?,?,?)', (row['external_ref'],row['source_document_sha256'],payload))
    return dict(source_lists_staged=len(captured),held_records=len(rows)-len(captured),published_positions=sum(len(r['ingredients']) for r in captured),unique_published_strings=len({i['published_name'] for r in captured for i in r['ingredients']}),formula_approvals_added=0,scientific_approvals_added=0,production_writes=0)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ledger', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    with sqlite3.connect(args.output) as connection:
        print(json.dumps(stage(json.loads(args.ledger.read_text()), connection), indent=2))
