import hashlib
import json
from pathlib import Path
import tempfile
import unittest
import zipfile
from verify_recovery_archive import verify

class RecoveryArchiveTests(unittest.TestCase):
    def package(self, directory, mutate=None):
        raw=b'code\tproduct_name\tbrands\n5901234123457\tTEST_PRODUCT\tTEST_BRAND\n'
        digest=hashlib.sha256(raw).hexdigest()
        members={'obf-full.tsv':raw,
            'obf-full.tsv.manifest.json':json.dumps({'sha256':digest}).encode(),
            'obf-staged/report.json':json.dumps({'input_sha256':digest,'candidate_count':1,'verified_products':0,'production_writes':0}).encode(),
            'candidates-compact.jsonl':(json.dumps({'gtin14':'05901234123457','verification_status':'candidate_unverified'})+'\n').encode()}
        manifest={n:{'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()} for n,b in members.items()}
        members['PACKAGE-SHA256.json']=json.dumps(manifest).encode()
        if mutate:mutate(members)
        path=Path(directory)/'test.zip'
        with zipfile.ZipFile(path,'w') as z:
            for n,b in members.items():z.writestr(n,b)
        return path

    def rejects(self, mutate, **kwargs):
        with tempfile.TemporaryDirectory() as directory:
            path=self.package(directory,mutate)
            with self.assertRaises(ValueError):verify(path,**kwargs)

    def test_valid_archive_restores_candidates_without_approval(self):
        with tempfile.TemporaryDirectory() as directory:
            result=verify(self.package(directory))
            self.assertEqual(result['candidate_records'],1)
            self.assertEqual(result['verified_products'],0)

    def test_changed_source_bytes_rejected(self):
        self.rejects(lambda m:m.update({'obf-full.tsv':b'changed bytes'}))

    def test_missing_raw_export_rejected(self):
        self.rejects(lambda m:m.pop('obf-full.tsv'))

    def test_missing_manifest_rejected(self):
        self.rejects(lambda m:m.pop('PACKAGE-SHA256.json'))

    def test_unsafe_member_path_rejected(self):
        self.rejects(lambda m:m.update({'../outside.txt':b'unsafe'}))

    def test_expanded_size_limit_enforced(self):
        self.rejects(None,max_expanded_bytes=1)

    def test_unchanged_size_but_changed_content_rejected(self):
        def mutate(m):m['obf-full.tsv']=m['obf-full.tsv'].replace(b'TEST_PRODUCT',b'FAKE_PRODUCT')
        self.rejects(mutate)

    def test_missing_staging_report_rejected(self):
        self.rejects(lambda m:m.pop('obf-staged/report.json'))

if __name__ == '__main__':unittest.main(verbosity=2)
