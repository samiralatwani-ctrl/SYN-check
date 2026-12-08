import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { mkdirSync, copyFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const require=createRequire(import.meta.url);
const root=dirname(fileURLToPath(import.meta.url));
const detector=createRequire(require.resolve('barcode-detector/ponyfill'));
const entry=detector.resolve('zxing-wasm/reader');
let dir=dirname(entry), source;
for(let i=0;i<6;i++){
  for(const candidate of [join(dir,'zxing_reader.wasm'),join(dir,'dist','reader','zxing_reader.wasm')]){
    try{const b=readFileSync(candidate);if(b.subarray(0,4).equals(Buffer.from([0,97,115,109]))){source=candidate;break;}}catch{}
  }
  if(source)break;
  dir=dirname(dir);
}
if(!source)throw new Error('Cannot locate pinned ZXing reader WASM');
const publicDir=join(root,'..','public');
mkdirSync(publicDir,{recursive:true});
copyFileSync(source,join(publicDir,'zxing_reader.wasm'));
console.log('Prepared local ZXing reader WASM');
