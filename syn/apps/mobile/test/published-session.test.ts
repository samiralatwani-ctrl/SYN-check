import { beforeEach, describe, expect, it, vi } from 'vitest';
import { comparePublishedIngredients, publishedIdentityMatches, publishedReference, publishedBarcodeLinks } from '@syn/scan-signals';

const control=vi.hoisted(()=>({name:'Aloe Vera Toner',fail:false,retired:false}));
vi.mock('../src/data/repo', async()=>{
  const {fixtureRepo}=await import('../src/data/fixtureRepo');
  const {publishedReference,publishedReferences}=await import('@syn/scan-signals');
  return {repo:{...fixtureRepo,demo:false,
    productReference:async(ref:string)=>({product:{product_id:'TEST-id',external_ref:ref,official_name:publishedReference(ref)?.official_name,brand:publishedReference(ref)?.brand,identity_status:control.retired?'retired':'verified',category:'skin',regulatory_class:'cosmetic',scope:'commercial_identity_only',sources:[]},variants:[],alerts:[]}),
    lookupGtin:async()=>({variants:[],alerts:[]}),
    resolveProductName:async()=>[],
    extractLabel:async()=>{
      if(control.fail)throw new Error('TEST temporary OCR failure');
      const result=await fixtureRepo.extractLabel('VEVTVF8=','image/jpeg');
      result.extraction.fields.product_name.value=control.name;
      result.extraction.fields.brand_name.value='Mario Badescu';
      result.extraction.ingredients.raw_text=(publishedReferences.find(row=>row.official_name===control.name)??publishedReference('IQB-0112')!).raw_text;
      return result;
    },
  }};
});
import {addLabel,confirmLabel,getSession,startReferenceLabel,startBarcode} from '../src/scan/session';
const photo={base64:'VEVTVF8=',mediaType:'image/jpeg' as const};
function comparison(id:string){
  const s=getSession(id)!;
  return comparePublishedIngredients({externalRef:s.comparisonRef,identityConfirmed:publishedIdentityMatches(s.comparisonRef!,s.confirmed.product_name?.value),listConfirmed:s.labelConfirmed&&!!s.confirmedIngredientText,text:s.confirmedIngredientText});
}
beforeEach(()=>{control.name='Aloe Vera Toner';control.fail=false;control.retired=false;});
describe('selected reference → label extraction → confirmation → comparison',()=>{
  it('produces an actual comparison for a reference with no package variant',async()=>{
    const s=await startReferenceLabel('IQB-0112');await addLabel(s.id,photo);
    expect(s.reference?.variants).toEqual([]);
    expect(comparison(s.id).state).toBe('identity_review');
    await confirmLabel(s.id,{product_name:{value:'Aloe Vera Toner'}},s.label!.extraction.ingredients.raw_text!);
    expect(comparison(s.id).state).toBe('published_match');
    expect(s.verdict?.verdict).toBe('insufficient'); // pack verdict remains independent
  });
  it('reports added and missing terms after the user confirms a different list',async()=>{
    const s=await startReferenceLabel('IQB-0112');await addLabel(s.id,photo);
    await confirmLabel(s.id,{product_name:{value:'Aloe Vera Toner'}},'Aqua, TEST_DIFFERENT');
    expect(comparison(s.id).state).toBe('published_difference');
  });
  it('cannot compare unconfirmed extracted ingredients',async()=>{
    const s=await startReferenceLabel('IQB-0112');await addLabel(s.id,photo);
    await confirmLabel(s.id,{product_name:{value:'Aloe Vera Toner'}});
    expect(comparison(s.id).state).toBe('list_review');
  });
  it('blocks a wrong product even if its ingredients resemble the source',async()=>{
    const s=await startReferenceLabel('IQB-0112');control.name='Different serum';await addLabel(s.id,photo);
    await confirmLabel(s.id,{product_name:{value:control.name}},publishedReference('IQB-0112')!.raw_text);
    expect(comparison(s.id).state).toBe('identity_review');
  });
  it('retaking a photo invalidates the earlier list confirmation',async()=>{
    const s=await startReferenceLabel('IQB-0112');await addLabel(s.id,photo);
    await confirmLabel(s.id,{product_name:{value:'Aloe Vera Toner'}},s.label!.extraction.ingredients.raw_text!);
    await addLabel(s.id,photo);expect(comparison(s.id).state).toBe('identity_review');
    expect(s.confirmedIngredientText).toBeUndefined();
  });
  it('recovers from an OCR failure in the same selected reference session',async()=>{
    const s=await startReferenceLabel('IQB-0112');control.fail=true;
    await expect(addLabel(s.id,photo)).rejects.toThrow('TEST temporary');
    expect(s.comparisonRef).toBe('IQB-0112');control.fail=false;await addLabel(s.id,photo);
    await confirmLabel(s.id,{product_name:{value:'Aloe Vera Toner'}},s.label!.extraction.ingredients.raw_text!);
    expect(comparison(s.id).state).toBe('published_match');
  });
  it('rejects retired source identities before photo processing',async()=>{
    control.retired=true;await expect(startReferenceLabel('IQB-0112')).rejects.toThrow('Identity reference unavailable');
  });
  it.each(publishedBarcodeLinks)('manufacturer barcode $gtin14 retrieves source without inventing a pack variant',async row=>{
    const s=await startBarcode('unknown',row.gtin14);
    expect(s.comparisonRef).toBe(row.external_ref);expect(s.manufacturerBarcodeRef).toBe(row.external_ref);
    expect(s.reference?.variants).toEqual([]);expect(s.reference?.product?.official_name).toBe(row.official_name);
    expect(s.verdict?.verdict).toBe('insufficient');
  });
  it('does not turn an unknown barcode into a source match',async()=>{
    const s=await startBarcode('unknown','05901234123457');expect(s.manufacturerBarcodeRef).toBeUndefined();
  });
  it('does not use retired identities for manufacturer barcode enrichment',async()=>{
    control.retired=true;const s=await startBarcode('unknown',publishedBarcodeLinks[0].gtin14);expect(s.manufacturerBarcodeRef).toBeUndefined();
  });
  it.each(publishedBarcodeLinks)('barcode $gtin14 → photo → reviewed list → published match',async row=>{
    const s=await startBarcode('unknown',row.gtin14);control.name=row.official_name;
    await addLabel(s.id,photo);
    await confirmLabel(s.id,{product_name:{value:row.official_name}},s.label!.extraction.ingredients.raw_text!);
    expect(comparison(s.id).state).toBe('published_match');
    expect(s.barcode?.gtin14).toBe(row.gtin14);expect(s.reference?.variants).toEqual([]);
  });
});
