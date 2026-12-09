import {describe,it,expect} from 'vitest';
import {assessDualReference,type SeriousAlert} from '../src/dualReference';
import type {Evidence,Level} from '../src/scaf4';
function evidence(jurisdiction:'EU'|'US',level:Level):Evidence{
 return {jurisdiction,identityConfirmed:true,ingredientsConfirmed:true,applicableChecksComplete:level!=='unverified',findings:level==='caution'||level==='non_compliant'?[{id:jurisdiction+'-test',kind:level==='caution'?'caution':'violation',confirmed:true,jurisdiction,sourceUrl:'https://example.invalid/fixture',reference:'synthetic fixture',effective:true}]:[]};
}
const levels=['compliant','caution','non_compliant','unverified'] as const;
const expected:Level[][]=[['compliant','caution','caution','unverified'],['caution','caution','caution','caution'],['caution','caution','non_compliant','caution'],['unverified','caution','caution','unverified']];
describe('dual reference matrix',()=>{
 for(const [i,a] of levels.entries())for(const [j,b] of levels.entries())it(a+' / '+b,()=>{
  const r=assessDualReference(evidence('EU',a),evidence('US',b));
  expect(r.level).toBe(expected[i][j]);expect(r.eu.level).toBe(a);expect(r.us.level).toBe(b);expect(r.disagreement).toBe(a!==b);
 });
 const alert:SeriousAlert={id:'fixture',sourceUrl:'https://example.invalid/recall',reference:'synthetic fixture',confirmed:true,applicableToProduct:true,current:true,kind:'recall'};
 it('serious alert remains visible even with green reference assessments',()=>expect(assessDualReference(evidence('EU','compliant'),evidence('US','compliant'),[alert]).doNotUse).toBe(true));
 it.each([{confirmed:false},{current:false},{applicableToProduct:false},{sourceUrl:''},{reference:''}])('unverified alert cannot establish do-not-use %o',patch=>expect(assessDualReference(evidence('EU','compliant'),evidence('US','compliant'),[{...alert,...patch}]).doNotUse).toBe(false));
 it('reject swapped jurisdiction',()=>expect(()=>assessDualReference(evidence('US','compliant'),evidence('EU','compliant'))).toThrow());
 it('does not assert authenticity',()=>expect(assessDualReference(evidence('EU','compliant'),evidence('US','compliant')).authenticity).toBe('not_assessed'));
});
