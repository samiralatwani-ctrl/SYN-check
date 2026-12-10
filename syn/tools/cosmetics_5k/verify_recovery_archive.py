"""Verify a preserved data archive before using it as a recoverable reference input.

This does not approve product identities, GTIN ownership or scientific claims.
"""
import argparse
import hashlib
import json
from pathlib import PurePosixPath
import zipfile

REQUIRED = {'obf-full.tsv', 'obf-full.tsv.manifest.json', 'candidates-compact.jsonl', 'obf-staged/report.json'}

def verify(path, max_expanded_bytes=2 * 1024**3):
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        if len(set(names)) != len(names):
            raise ValueError('Duplicate archive member names')
        if any(PurePosixPath(n).is_absolute() or '..' in PurePosixPath(n).parts for n in names):
            raise ValueError('Unsafe archive member path')
        if sum(i.file_size for i in archive.infolist()) > max_expanded_bytes:
            raise ValueError('Archive exceeds the configured expanded-size limit')
        if not REQUIRED.issubset(names) or 'PACKAGE-SHA256.json' not in names:
            raise ValueError('Required recovery inputs missing')
        manifest = json.loads(archive.read('PACKAGE-SHA256.json'))
        if not REQUIRED.issubset(manifest):
            raise ValueError('Required inputs missing from checksum manifest')
        for name, metadata in manifest.items():
            if name not in names or archive.getinfo(name).file_size != metadata['bytes']:
                raise ValueError('Member missing or size changed')
            with archive.open(name) as stream:
                if hashlib.file_digest(stream, 'sha256').hexdigest() != metadata['sha256']:
                    raise ValueError('Member checksum mismatch')
        source = json.loads(archive.read('obf-full.tsv.manifest.json'))
        stage = json.loads(archive.read('obf-staged/report.json'))
        if source['sha256'] != manifest['obf-full.tsv']['sha256'] or stage['input_sha256'] != source['sha256']:
            raise ValueError('Source and staging lineage disagree')
        if stage.get('verified_products') != 0 or stage.get('production_writes') != 0:
            raise ValueError('A raw-data recovery report must not claim product approval')
        count, codes = 0, set()
        with archive.open('candidates-compact.jsonl') as stream:
            for line in stream:
                row = json.loads(line)
                if row.get('verification_status') != 'candidate_unverified':
                    raise ValueError('Unexpected candidate approval state')
                if row['gtin14'] in codes:
                    raise ValueError('Duplicate candidate GTIN')
                codes.add(row['gtin14']); count += 1
        if count != stage['candidate_count']:
            raise ValueError('Candidate count differs from staging report')
        return {'candidate_records': count, 'source_sha256': source['sha256'],
                'member_count': len(names), 'verified_products': 0, 'production_writes': 0}

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('archive')
    args = parser.parse_args()
    print(json.dumps(verify(args.archive), indent=2))
