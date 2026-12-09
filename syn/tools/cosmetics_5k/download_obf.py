"""Download an explicitly supplied official OBF export URL; never writes to Supabase."""
import argparse, hashlib, json, urllib.request, urllib.parse, datetime
from pathlib import Path

def main():
    p=argparse.ArgumentParser()
    p.add_argument("url")
    p.add_argument("output",type=Path)
    p.add_argument("--max-mib",type=int,default=1024)
    a=p.parse_args()
    allowed={"world.openbeautyfacts.org","fr.openbeautyfacts.org","static.openbeautyfacts.org","static.openfoodfacts.org"}
    def check(url):
        u=urllib.parse.urlsplit(url)
        if u.scheme!="https" or u.hostname not in allowed or u.username or u.password:
            raise ValueError("Only official HTTPS export hosts accepted")
    check(a.url)
    class Redirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,req,fp,code,msg,headers,newurl):
            check(newurl)
            return super().redirect_request(req,fp,code,msg,headers,newurl)
    if a.output.exists(): raise FileExistsError(a.output)
    manifest=a.output.with_name(a.output.name+".manifest.json")
    if manifest.exists(): raise FileExistsError(manifest)
    h=hashlib.sha256(); n=0
    opener=urllib.request.build_opener(Redirect())
    req=urllib.request.Request(a.url,headers={"User-Agent":"SYN-Check-Cosmetics-Research/1.0"})
    with opener.open(req,timeout=60) as response:
        check(response.geturl())
        if "text/html" in response.headers.get("Content-Type",""): raise ValueError("Not a data export")
        with a.output.open("xb") as f:
            try:
                while chunk:=response.read(1024*1024):
                    n+=len(chunk)
                    if n>a.max_mib*1024*1024: raise ValueError("Size limit exceeded")
                    h.update(chunk); f.write(chunk)
            except BaseException:
                f.close(); a.output.unlink(); raise
    with manifest.open("x",encoding="utf-8") as f:
        json.dump({"url":a.url,"bytes":n,"sha256":h.hexdigest(),"retrieved_at":datetime.datetime.now(datetime.timezone.utc).isoformat(),"status":"raw_unverified"},f,indent=2)
if __name__=="__main__": main()
