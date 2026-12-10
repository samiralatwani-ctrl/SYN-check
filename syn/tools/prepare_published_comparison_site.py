"""Add the tested comparison build to an existing Site without removing prior tools/assets."""
import argparse
import json
import re
import shutil
from pathlib import Path

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--site-root',type=Path,required=True)
parser.add_argument('--web-build',type=Path,required=True)
args=parser.parse_args()
repo=Path(__file__).resolve().parents[1]
site=args.site_root;dist=site/'dist'
assert (site/'.openai/hosting.json').exists() and (dist/'index.html').exists()
scripts=re.findall(r'<script[^>]*src="/_expo/[^\"]+"[^>]*></script>',(args.web_build/'index.html').read_text())
assert len(scripts)==3
for name in ['_expo','assets']:shutil.copytree(args.web_build/name,dist/name,dirs_exist_ok=True)
for p in dist.rglob('*.html'):
    old=p.read_text()
    if '/_expo/' not in old:continue
    updated=re.sub(r'<script[^>]*src="/_expo/[^\"]+"[^>]*></script>','',old)
    p.write_text('\n'.join(line.rstrip() for line in updated.replace('</body>',''.join(scripts)+'\n</body>').splitlines())+'\n')
shell=(dist/'index.html').read_text()
lists=json.loads((repo/'packages/scan-signals/src/published-lists.json').read_text())
links=json.loads((repo/'packages/scan-signals/src/published-gtin-links.json').read_text())
for path in ['label-scan']+['compare/'+r['external_ref'] for r in lists]+['barcode/'+r['gtin14'] for r in links]:
    out=dist/path/'index.html';out.parent.mkdir(parents=True,exist_ok=True);out.write_text(shell)
for row in lists:
    for base in [dist/'verified-products',site/'reference-packages/verified-products']:
        p=base/(row['external_ref'].lower()+'.html');old=p.read_text()
        old=re.sub(r'<p data-published-comparison>.*?</p>','',old)
        # Older local preview markers, if present, are replaced rather than duplicated.
        old=re.sub(r'<p><a href="/compare/[^\"]+/">صوّر المكونات وقارن بالقائمة المنشورة</a></p>','',old)
        p.write_text(old.replace('</article>','<p data-published-comparison><a href="/compare/'+row['external_ref']+'/">صوّر المكونات وقارن بالقائمة المنشورة</a></p></article>'))
banner='<section class="scan-card" data-published-comparison><h2>قارن مكونات الملصق بمرجع الشركة</h2><p>صوّر الاسم والمكونات، راجع النص، ثم شاهد التطابق والفروق مع القائمة المنشورة المتاحة للمنتج.</p><a class="button" href="/label-scan/">التقط أو اختر صورة الملصق للمقارنة</a></section>'
for p in [dist/'reference-packages/index.html',site/'reference-packages/index.html']:
    old=p.read_text();old=re.sub(r'<section class="scan-card"(?: data-published-comparison)?><h2>قارن مكونات الملصق بمرجع الشركة</h2>.*?</section>','',old)
    old,count=re.subn(r'(<main\b[^>]*>)',lambda match:match[1]+banner,old,count=1)
    assert count==1 and old.count('data-published-comparison')==1
    old=re.sub(r'src="/reference-packages/scan\.mjs(?:\?[^\"]*)?"','src="/reference-packages/scan.mjs?comparison=1"',old)
    p.write_text(old)
    shutil.copyfile(repo/'web-reference-retrieval/reference-packages/scan.mjs',p.parent/'scan.mjs')
shutil.copyfile(repo/'packages/scan-signals/src/published-gtin-links.json',dist/'published-gtin-links.json')
assert len(json.loads((dist/'verified-products/index.json').read_text()))==227
for p in dist.rglob('*.html'):
    s=p.read_text()
    if '/_expo/' in s:assert re.findall(r'<script[^>]*src="/_expo/[^\"]+"[^>]*></script>',s)==scripts,str(p)
print(json.dumps(dict(published_list_comparisons=len(lists),manufacturer_gtin_links=len(links),existing_identity_profiles=227,production_database_writes=0)))
