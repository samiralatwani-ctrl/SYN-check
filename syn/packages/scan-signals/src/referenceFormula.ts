import {previewProductAssessment,type ProductScreenInput} from '@syn/inci';
import type {Reference,LookupResult} from './types';
/** Enrich an exact, uniquely verified cosmetic GTIN without changing the original lookup on failure. */
export async function enrichCosmeticReference(lookup:LookupResult,fetchReference:(ref:string)=>Promise<Reference>):Promise<Reference>{
 const v=lookup.variants.length===1?lookup.variants[0]:undefined;
 if(!v||v.verification_status!=='verified'||v.regulatory_class!=='cosmetic'||!v.external_ref)return lookup;
 try{
  const detail=await fetchReference(v.external_ref);
  const d=detail.variants.length===1?detail.variants[0]:undefined;
  if(!d||d.variant_id!==v.variant_id||d.product_id!==v.product_id||d.external_ref!==v.external_ref||d.verification_status!=='verified'||d.regulatory_class!=='cosmetic'||(d.gtin&&d.gtin!==lookup.gtin))return lookup;
  // Retain the original barcode lookup's identity and alert set. Formula data are additive only.
  return {...lookup,variants:[{...v,formula_versions:d.formula_versions,...(d.readiness?{readiness:d.readiness}:{})}]};
 }catch{return lookup;}
}
/** One unambiguous, dated reference formula; never claim the scanned pack has this formula. */
export function selectReferenceFormula(reference:Reference|null,today:string){
 const v=reference?.variants.length===1?reference.variants[0]:undefined;
 if(!v||v.verification_status!=='verified'||v.regulatory_class!=='cosmetic'||v.formula_versions?.length!==1)return undefined;
 const f=v.formula_versions[0];
 const validDate=(s:string|null)=>!!s&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s&&s<=today;
 if(!f.id||!validDate(f.valid_from)||!validDate(f.source_date)||!/^https:\/\/[^\s/]+/.test(f.source_url)||!f.ingredients.length)return undefined;
 const items=[...f.ingredients].sort((a,b)=>a.position-b.position);
 if(items.some(x=>!Number.isInteger(x.position)||x.position<0||!x.inci_name.trim())||new Set(items.map(x=>x.position)).size!==items.length)return undefined;
 return {id:f.id,names:items.map(x=>x.inci_name),sourceUrl:f.source_url,sourceDate:f.source_date,validFrom:f.valid_from,packFormulaConfirmed:false as const};
}

/** Assess only the documented reference formula, not the scanned physical pack. */
export function assessReferenceFormula(formula:NonNullable<ReturnType<typeof selectReferenceFormula>>,context:Pick<ProductScreenInput,'area'|'use'>){
 const assessment=previewProductAssessment({identityConfirmed:true,ingredientsConfirmed:true,ingredients:formula.names.map(name=>({name})),...context});
 return {...assessment,assessmentBasis:'reference_formula_only' as const,packFormulaConfirmed:false as const};
}
