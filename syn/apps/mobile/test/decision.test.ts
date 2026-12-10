import { describe,expect,it } from 'vitest';
import { buildScan,type Reference,type ReferenceProduct,type ReferenceVariant } from '@syn/scan-signals';
import { interpretScan } from '@syn/gs1';
import { evaluate } from '@syn/rules-engine';
import { decisionForSession } from '../src/scan/decision';
import type { ScanSession } from '../src/scan/session';

const product:ReferenceProduct={product_id:'TEST-id',external_ref:'TEST-ref',official_name:'TEST cream',brand:'TEST brand',identity_status:'verified',regulatory_class:'cosmetic',category:'skin',scope:'commercial_identity_only',sources:[],
 readiness:{reference_approved:true,regulatory_review_complete:true,identifier_verified:true,ingredients_verified:true,package_views_verified:2,variant_resolved:true,review_source_url:'https://review.test/package',reviewed_on:'2026-12-01'}};
const variant:ReferenceVariant={variant_id:'TEST-v',product_id:'TEST-id',external_ref:'TEST-ref',official_name:'TEST cream',brand:'TEST brand',market:'FR',verification_status:'verified',identity_status:'verified',identity_barcode_verified:true,variant_status:'verified',regulatory_class:'cosmetic',category:'skin',package_text:null,concentration_text:null,gtin_source:{url:'https://manufacturer.test/product',title:'TEST',last_verified_at:'2026-12-01'}};
function record(reference:Reference={product,variants:[variant],alerts:[]},lot?:string):ScanSession {
 const barcode=lot?interpretScan('datamatrix',`(01)04005900573032(10)${lot}`):interpretScan('ean13','4005900573032');
 const build=buildScan({barcode,reference,identifiedBy:'barcode',today:'2026-12-10'});
 return {id:'TEST-session',createdAt:'2026-12-10T12:00:00Z',demo:false,barcode,label:null,confirmed:lot?{batch:{value:lot}}:{},labelConfirmed:!!lot,reference,identifiedBy:'barcode',nameMatches:0,build,verdict:evaluate(build.input),purchaseChannel:null,reportId:null};
}
describe('one evidence decision across result, next step and report',()=>{
 it('uses green for explicit complete reviewed package, without requesting a photo',()=>expect(decisionForSession(record()).color).toBe('green'));
 it('preserves old pack verdict inputs while independently identifying a prepared reference',()=>{const s=record();const old=JSON.stringify(s.verdict);decisionForSession(s);expect(JSON.stringify(s.verdict)).toBe(old);});
 it('cannot infer complete readiness from a verified identity alone',()=>{const s=record({...record().reference!,product:{...product,readiness:undefined}});const r=decisionForSession(s);expect(r.color).toBe('yellow');expect(r.identityMatched).toBe(true);});
 it.each(['identifier_verified','ingredients_verified','variant_resolved','reference_approved'] as const)('cannot promote missing reference field %s',field=>{
  const s=record({product:{...product,readiness:{...product.readiness!,[field]:false}},variants:[variant],alerts:[]});expect(decisionForSession(s).color).toBe('yellow');
 });
 it('requires two reviewed package views',()=>expect(decisionForSession(record({product:{...product,readiness:{...product.readiness!,package_views_verified:1}},variants:[variant],alerts:[]})).color).toBe('yellow'));
 it('rejects future package review metadata',()=>expect(decisionForSession(record({product:{...product,readiness:{...product.readiness!,reviewed_on:'2027-01-01'}},variants:[variant],alerts:[]})).color).toBe('yellow'));
 it('requires reviewed-source provenance',()=>expect(decisionForSession(record({product:{...product,readiness:{...product.readiness!,review_source_url:''}},variants:[variant],alerts:[]})).color).toBe('yellow'));
 it('retired identity cannot be green',()=>expect(decisionForSession(record({product:{...product,identity_status:'retired'},variants:[variant],alerts:[]})).color).toBe('gray'));
 it('multiple variants remain gray rather than picking the first',()=>expect(decisionForSession(record({product,variants:[variant,{...variant,variant_id:'TEST-other'}],alerts:[]})).color).toBe('gray'));
 it('unknown valid barcode remains gray',()=>expect(decisionForSession(record({variants:[],alerts:[]})).color).toBe('gray'));
 it('invalid barcode remains gray',()=>{const s=record();s.barcode=interpretScan('ean13','4005900573031');expect(decisionForSession(s).color).toBe('gray');});
 it('existing manufacturer identity link is known yellow until package review is complete',()=>{
  const s=record({product:{...product,external_ref:'OBF-00885238268473',official_name:'Drying Lotion',readiness:undefined},variants:[],alerts:[]});s.manufacturerBarcodeRef='OBF-00885238268473';s.comparisonRef=s.manufacturerBarcodeRef;
  const r=decisionForSession(s);expect(r.color).toBe('yellow');expect(r.identityMatched).toBe(true);
 });
 it('a reference-wide published regulator alert overrides an otherwise green match',()=>{
  const r=decisionForSession(record({product,variants:[variant],alerts:[{authority:'TEST regulator',country:'FR',product_text:'TEST cream',lot_text:'all',lot_scope:'all_batches',decision_date:'2026-12-01',source_url:'https://regulator.test/notice'}]}));
  expect(r.color).toBe('red');expect(r.applicableProofs).toHaveLength(1);
 });
 it('a withdrawn notice cannot override a prepared reference',()=>{
  const r=decisionForSession(record({product,variants:[variant],alerts:[{authority:'TEST regulator',country:'FR',product_text:'TEST cream',lot_text:'all',lot_scope:'all_batches',status:'withdrawn',decision_date:'2026-12-01',source_url:'https://regulator.test/notice'}]}));expect(r.color).toBe('green');
 });
 it('unread batch warns without declaring a whole-product recall',()=>{
  const r=decisionForSession(record({product,variants:[variant],alerts:[{authority:'TEST regulator',country:'FR',product_text:'TEST cream',lot_text:'A1',lot_scope:'specific',decision_date:'2026-12-01',source_url:'https://regulator.test/notice'}]}));expect(r.color).toBe('yellow');expect(r.notes).toContain('batch_unresolved');
 });
 it('future-dated notices are review leads, not red proof',()=>{
  const r=decisionForSession(record({product,variants:[variant],alerts:[{authority:'TEST regulator',country:'FR',product_text:'TEST cream',lot_text:'all',lot_scope:'all_batches',decision_date:'2027-01-01',source_url:'https://regulator.test/notice'}]}));expect(r.color).toBe('yellow');
 });
});

it('variant readiness overrides unrelated product readiness',()=>{
 const s=record({product,variants:[{...variant,readiness:{...product.readiness!,ingredients_verified:false}}],alerts:[]});expect(decisionForSession(s).color).toBe('yellow');
});
it.each(['2026-02-30','2026-13-01'])('rejects impossible review date %s',reviewed_on=>{
 expect(decisionForSession(record({product:{...product,readiness:{...product.readiness!,reviewed_on}},variants:[variant],alerts:[]})).color).toBe('yellow');
});
it('a notice for another confirmed lot does not alter a prepared reference',()=>{
 const s=record({product,variants:[variant],alerts:[{authority:'TEST regulator',country:'FR',product_text:'TEST cream',lot_text:'A1',lot_scope:'specific',decision_date:'2026-12-01',source_url:'https://regulator.test/notice'}]},'B2');expect(decisionForSession(s).color).toBe('green');
});
