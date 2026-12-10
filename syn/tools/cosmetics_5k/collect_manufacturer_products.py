"""Collect public manufacturer product JSON with checkpoints; never approve records.

No retries. A 403 or 429 suspends that host for the remainder of this run.
No images, credentials or user data are sent. Metadata hashes refer to JSON captures.
"""
import argparse
import datetime
import hashlib
import json
from pathlib import Path
import time
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from check_catalogue_batch import HOSTS


def validate_capture_url(row):
    url=urlsplit(row['source_capture_url'])
    if (url.scheme!='https' or url.hostname!=HOSTS.get(row['brand']) or
        not url.path.startswith('/products/') or not url.path.endswith('.json') or url.query):
        raise ValueError('A direct approved manufacturer product JSON URL is required')


class SameHostRedirect(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        old,new=urlsplit(req.full_url),urlsplit(newurl)
        if new.scheme!='https' or new.hostname!=old.hostname:
            raise HTTPError(newurl,403,'Cross-host redirect blocked',headers,fp)
        return super().redirect_request(req,fp,code,msg,headers,newurl)


def collect(batch):
    rows=json.loads((batch/'selection.json').read_text())
    output=batch/'collected-evidence.json'
    out=json.loads(output.read_text()) if output.exists() else []
    completed={r['external_ref'] for r in out}
    blocked=set(); opener=build_opener(SameHostRedirect())
    for original in rows:
        if original['external_ref'] in completed:continue
        row=dict(original)
        host=urlsplit(row['source_capture_url']).hostname
        try:
            validate_capture_url(row)
            if host in blocked:raise ValueError('Host suspended after access/rate response; manual review required')
            with opener.open(Request(row['source_capture_url'],headers={'User-Agent':'SYN-Check reference review'}),timeout=20) as response:
                raw=response.read();status=response.status;resolved=response.url
            product=json.loads(raw)['product']
            if product['id']!=row['expected_product_id']:raise ValueError('Product ID mismatch')
            row.update(http_status=status,resolved_capture_url=resolved,
                capture_sha256=hashlib.sha256(raw).hexdigest(),product_id=product['id'],
                manufacturer_title=product['title'],manufacturer_vendor=product['vendor'],
                manufacturer_handle=product['handle'],has_description=bool(product.get('body_html')),
                manufacturer_product_type=product.get('product_type'),
                manufacturer_variant_count=len(product.get('variants',[])),
                retrieved_at_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),collection_status='captured')
        except Exception as error:
            row.update(collection_status='failed',collection_error=str(error))
            if isinstance(error,HTTPError) and error.code in (403,429):blocked.add(host)
        out.append(row)
        temporary=output.with_suffix('.json.tmp');temporary.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n');temporary.replace(output)
        print(row['external_ref'],row['collection_status'],flush=True)
        time.sleep(.5)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--batch',type=Path,required=True)
    collect(parser.parse_args().batch)
