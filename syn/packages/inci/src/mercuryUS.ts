/** Limited US mercury assessment under 21 CFR 700.13(d)(2).
 * Input is verified total Hg mass concentration in the finished cosmetic,
 * not the concentration of an individual mercury compound.
 * No green product verdict may be inferred from this individual check.
 */
export type MercuryEvidence={
 confirmed:boolean;
 concentration?:number;
 unit?:'ppm'|'percent';
 basis?:'total_hg_as_metal'|'compound'|'unknown';
 eyeOnly?:boolean;
 preservative?:boolean;
 safeEffectiveAlternativeAvailable?:boolean;
 unavoidableUnderGMP?:boolean;
 traceResidual?:boolean;
};
export function mercuryPpm(e:MercuryEvidence):number|undefined{
 if(e.basis!=='total_hg_as_metal'||typeof e.concentration!=='number'||!Number.isFinite(e.concentration)||e.concentration<0)return undefined;
 const ppm=e.unit==='ppm'?e.concentration:e.unit==='percent'?e.concentration*10000:NaN;
 return Number.isFinite(ppm)&&ppm<=1000000?ppm:undefined;
}
export function screenMercuryUS(e:MercuryEvidence){
 const ppm=mercuryPpm(e);
 const sourceUrl='https://www.ecfr.gov/current/title-21/section-700.13';
 const reference='21 CFR 700.13(d)(2)';
 const result=(status:'violation'|'gap'|'within_single_rule',reason:string)=>({status,reason,ppm,sourceUrl,reference,overallCompliance:'not_assessed' as const});
 if(e.confirmed!==true||ppm===undefined)return result('gap','verified_total_hg_required');
 if(ppm===0)return result('gap','presence_or_detection_limit_requires_review');
 if(ppm>65)return result('violation','above_maximum_exception');
 const tracePossible=ppm<1&&e.traceResidual!==false&&e.unavoidableUnderGMP!==false;
 const eyePossible=e.eyeOnly!==false&&e.preservative!==false&&e.safeEffectiveAlternativeAvailable!==true;
 const traceSatisfied=tracePossible&&e.traceResidual===true&&e.unavoidableUnderGMP===true;
 const eyeSatisfied=eyePossible&&e.eyeOnly===true&&e.preservative===true&&e.safeEffectiveAlternativeAvailable===false;
 if(traceSatisfied||eyeSatisfied)return result('within_single_rule','documented_exception');
 if(!tracePossible&&!eyePossible)return result('violation','neither_exception_applies');
 return result('gap','exception_conditions_incomplete');
}
