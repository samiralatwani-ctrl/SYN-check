import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createContext,runInContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const page=readFileSync(new URL('../product-search/index.html',import.meta.url),'utf8');
const code=page.match(/<script\b[^>]*>([\s\S]*?)<\/script>/)[1];
const identity={status:'verified',name:'Clarins Double Serum Foundation',profile:'/verified-products/iqb-0851.html',scope:'commercial_identity_only',gtin14:null};
const barcode={status:'verified',name:'NIVEA TONIQUE DOUCEUR',profile:'/verified-products/obf-04005900573032.html',scope:'commercial_identity_and_barcode',gtin14:'04005900573032'};
async function search(rows,q){
 const elements={query:{value:q,addEventListener(){}},'product-list':{children:[],replaceChildren(...c){this.children=c}},'search-status':{textContent:''}};
 const context=createContext({document:{getElementById:id=>elements[id],createElement:()=>({children:[],append(x){this.children.push(x)}})},fetch:async()=>({ok:true,json:async()=>rows})});
 runInContext(code,context);await runInContext('search()',context);
 return {names:elements['product-list'].children.map(x=>x.children[0].textContent),status:elements['search-status'].textContent};
}
test('identity-only record is searchable by name',async()=>assert.deepEqual((await search([identity,barcode],'Double Serum Foundation')).names,[identity.name]));
test('documented EAN remains searchable',async()=>assert.deepEqual((await search([identity,barcode],'4005900573032')).names,[barcode.name]));
test('Arabic digits retain barcode normalization',async()=>assert.deepEqual((await search([identity,barcode],'٤٠٠٥٩٠٠٥٧٣٠٣٢')).names,[barcode.name]));
test('identity-only record is never a numeric barcode match',async()=>assert.equal((await search([identity],'00000000000000')).names.length,0));
test('unapproved record excluded',async()=>assert.equal((await search([{...identity,status:'candidate_unverified'}],'Foundation')).names.length,0));
test('unrecognized approval scope excluded',async()=>assert.equal((await search([{...identity,scope:'automatic_guess'}],'Foundation')).names.length,0));
test('unsafe profile link excluded',async()=>assert.equal((await search([{...identity,profile:'javascript:alert(1)'}],'Foundation')).names.length,0));
test('barcode claim without barcode excluded',async()=>assert.equal((await search([{...identity,scope:'commercial_identity_and_barcode'}],'Foundation')).names.length,0));

const registry=JSON.parse(readFileSync(new URL('../verified-products/index-v20.json',import.meta.url)));
test('all 227 unique approved identities are retrievable by name',async()=>{
 assert.equal(registry.length,227);assert.equal(new Set(registry.map(x=>x.external_ref)).size,227);
 for(const row of registry)assert.ok((await search(registry,row.name)).names.includes(row.name),row.external_ref);
});
test('two legacy filler profiles retain separate medical-device scope and no barcode',()=>{
 const fillers=registry.filter(x=>['IQB-0001','IQB-0002'].includes(x.external_ref));
 assert.equal(fillers.length,2);
 for(const row of fillers){assert.equal(row.regulatory_scope,'medical_device');assert.equal(row.gtin14,null);assert.ok(readFileSync(new URL('..'+row.profile,import.meta.url),'utf8').includes('فلر طبي'));}
});
test('the existing 225 entries remain unchanged',()=>{const previous=registry.filter(x=>!['IQB-0001','IQB-0002'].includes(x.external_ref));assert.equal(previous.length,225);assert.equal(createHash('sha256').update(JSON.stringify(previous)).digest('hex'),'dbb44ebee286a9d4f5295be5f4abae87e1ff703af29d3a6b9f7ee7cff5b5adc4')});
