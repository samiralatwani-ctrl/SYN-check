import {describe,it,expect,vi} from 'vitest';
import {enrichCosmeticReference,selectReferenceFormula,assessReferenceFormula} from '../src/referenceFormula';
import type {Reference,ReferenceVariant,LookupResult} from '../src/types';
const v:ReferenceVariant={variant_id:'v1',product_id:'p1',external_ref:'ref1',official_name:'Fixture',brand:'Fixture',market:null,verification_status:'verified',regulatory_class:'cosmetic',category:null,package_text:null,concentration_text:null,gtin_source:null,gtin:'00000000000000',formula_versions:[{id:'f1',valid_from:'2025-01-01',source_url:'https://example.invalid/fixture',source_title:null,source_date:'2025-01-02',ingredients:[{position:2,inci_name:'GLYCERIN',is_active:false},{position:1,inci_name:'AQUA',is_active:false}]}]};
const ref:Reference={variants:[v],alerts:[]};
const lookup:LookupResult={gtin:'00000000000000',variants:[v],alerts:[]};
const today='2026-12-09';
describe('reference formula guardrails',()=>{
 it('sorts by position and never confirms pack',()=>{const f=selectReferenceFormula(ref,today);expect(f?.names).toEqual(['AQUA','GLYCERIN']);expect(f?.packFormulaConfirmed).toBe(false)});
 it('rejects absent reference',()=>expect(selectReferenceFormula(null,today)).toBeUndefined());
 it('rejects ambiguous variants',()=>expect(selectReferenceFormula({...ref,variants:[v,v]},today)).toBeUndefined());
 it('rejects multiple formulas',()=>expect(selectReferenceFormula({ ...ref,variants:[{...v,formula_versions:[v.formula_versions![0],v.formula_versions![0]]}]},today)).toBeUndefined());
 it.each(['2027-01-01','2025-02-30',null])('rejects invalid source date %s',source_date=>expect(selectReferenceFormula({...ref,variants:[{...v,formula_versions:[{...v.formula_versions![0],source_date}]}]},today)).toBeUndefined());
 it('rejects duplicate positions',()=>expect(selectReferenceFormula({...ref,variants:[{...v,formula_versions:[{...v.formula_versions![0],ingredients:[v.formula_versions![0].ingredients[0],v.formula_versions![0].ingredients[0]]}]}]},today)).toBeUndefined());
 it('retains lookup on network failure',async()=>expect(await enrichCosmeticReference(lookup,async()=>{throw Error('fixture')})).toBe(lookup));
 it('rejects mismatched variant',async()=>expect(await enrichCosmeticReference(lookup,async()=>({...ref,variants:[{...v,variant_id:'other'}]}))).toBe(lookup));
 it('does not fetch candidate',async()=>{const fetcher=vi.fn(async()=>ref);await enrichCosmeticReference({...lookup,variants:[{...v,verification_status:'candidate_unverified'}]},fetcher);expect(fetcher).not.toHaveBeenCalled()});
 it('keeps original alerts',async()=>{const result=await enrichCosmeticReference(lookup,async()=>ref);expect(result.alerts).toBe(lookup.alerts);expect(result.variants[0]).toEqual(v)});
});

describe('reference-only assessment',()=>{
 const formula=selectReferenceFormula(ref,today)!;
 const context={area:'eye_lash_brow',use:'leave_on'} as const;
 it('never confirms physical pack or authenticity',()=>{const r=assessReferenceFormula(formula,context);expect(r.packFormulaConfirmed).toBe(false);expect(r.assessmentBasis).toBe('reference_formula_only');expect(r.authenticity).toBe('not_assessed')});
 it('incomplete reference coverage prevents green',()=>expect(assessReferenceFormula(formula,context).level).toBe('unverified'));
 it('reference eye color lead stays a caution',()=>{const r=assessReferenceFormula({...formula,names:['HENNA']},context);expect(r.us.level).toBe('caution');expect(r.eu.level).toBe('unverified');expect(r.level).toBe('caution');expect(r.packFormulaConfirmed).toBe(false)});
 it('scientific concern never becomes legal rejection',()=>{const r=assessReferenceFormula({...formula,names:['ISOPROPYL CLOPROSTENATE']},context);expect(r.level).toBe('caution');expect(r.scientific.legalCompliance).toBe('not_assessed')});
});

it('retains readiness only from exact matching variant enrichment',async()=>{
 const readiness={reference_approved:true,regulatory_review_complete:true,identifier_verified:true,ingredients_verified:true,package_views_verified:2,variant_resolved:true,review_source_url:'https://example.test/review',reviewed_on:'2026-12-01'};
 const matched=await enrichCosmeticReference(lookup,async()=>({...ref,variants:[{...v,readiness}]}));expect(matched.variants[0].readiness).toEqual(readiness);
 const mismatch=await enrichCosmeticReference(lookup,async()=>({...ref,variants:[{...v,variant_id:'other',readiness}]}));expect(mismatch).toBe(lookup);
});
