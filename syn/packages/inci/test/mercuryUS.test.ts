import {describe,it,expect} from 'vitest';
import {screenMercuryUS,mercuryPpm,type MercuryEvidence} from '../src/mercuryUS';
const base:MercuryEvidence={confirmed:true,unit:'ppm',basis:'total_hg_as_metal'};
const eye:MercuryEvidence={...base,eyeOnly:true,preservative:true,safeEffectiveAlternativeAvailable:false};
const trace:MercuryEvidence={...base,eyeOnly:false,traceResidual:true,unavoidableUnderGMP:true};
describe('US mercury evidence and regulatory boundaries',()=>{
 it.each([0.1,0.999])('documented trace %s ppm',concentration=>expect(screenMercuryUS({...trace,concentration}).status).toBe('within_single_rule'));
 it.each([1,1.001,65,65.001])('trace exception excludes %s ppm',concentration=>expect(screenMercuryUS({...trace,concentration}).status).toBe('violation'));
 it.each([1,64.999,65])('documented eye exception %s ppm',concentration=>expect(screenMercuryUS({...eye,concentration}).status).toBe('within_single_rule'));
 it.each([65.001,70,100])('exceeds eye limit %s ppm',concentration=>expect(screenMercuryUS({...eye,concentration}).status).toBe('violation'));
 it('eye alternative available',()=>expect(screenMercuryUS({...eye,concentration:65,safeEffectiveAlternativeAvailable:true}).status).toBe('violation'));
 it('eye alternative unknown',()=>expect(screenMercuryUS({...eye,concentration:65,safeEffectiveAlternativeAvailable:undefined}).status).toBe('gap'));
 it('eye-only scope unknown',()=>expect(screenMercuryUS({...eye,concentration:65,eyeOnly:undefined}).status).toBe('gap'));
 it('preservative purpose unknown',()=>expect(screenMercuryUS({...eye,concentration:65,preservative:undefined}).status).toBe('gap'));
 it('unavoidable trace unknown',()=>expect(screenMercuryUS({...trace,concentration:0.5,unavoidableUnderGMP:undefined}).status).toBe('gap'));
 it('avoidable trace fails outside eye',()=>expect(screenMercuryUS({...trace,concentration:0.5,unavoidableUnderGMP:false}).status).toBe('violation'));
 it('does not treat compound mass as Hg',()=>expect(screenMercuryUS({...eye,concentration:100,basis:'compound'}).status).toBe('gap'));
 it('unconfirmed concentration',()=>expect(screenMercuryUS({...eye,concentration:100,confirmed:false}).status).toBe('gap'));
 it.each([undefined,NaN,Infinity,-1,1000001])('invalid concentration %s',concentration=>expect(mercuryPpm({...base,concentration})).toBeUndefined());
 it('converts mass percent to ppm',()=>expect(mercuryPpm({...base,unit:'percent',concentration:0.0065})).toBeCloseTo(65,10));
 it('exact percent boundary',()=>expect(screenMercuryUS({...eye,unit:'percent',concentration:0.0065}).status).toBe('within_single_rule'));
 it('missing units rejected',()=>expect(mercuryPpm({...base,unit:undefined,concentration:65})).toBeUndefined());
 it('zero does not establish absence',()=>expect(screenMercuryUS({...base,concentration:0}).status).toBe('gap'));
 it('single-rule success is not product compliance',()=>expect(screenMercuryUS({...eye,concentration:65}).overallCompliance).toBe('not_assessed'));
});

import {previewProductAssessment,type ProductScreenInput} from '../src/productAssessmentPreview';
const product:ProductScreenInput={identityConfirmed:true,ingredientsConfirmed:true,ingredients:[{name:'AQUA'}],area:'other',use:'leave_on'};
describe('product-level mercury integration',()=>{
 it('verified 70 ppm yields US violation and aggregate caution',()=>{const r=previewProductAssessment({...product,mercury:{...base,concentration:70}});expect(r.us.level).toBe('non_compliant');expect(r.eu.level).toBe('unverified');expect(r.level).toBe('caution')});
 it('does not issue duplicate findings across ingredients',()=>expect(previewProductAssessment({...product,ingredients:[{name:'AQUA'},{name:'GLYCERIN'}],mercury:{...base,concentration:70}}).evidence.us.filter(f=>f.id.startsWith('US-mercury-'))).toHaveLength(1));
 it('unknown product identity gates measurement',()=>expect(previewProductAssessment({...product,identityConfirmed:false,mercury:{...base,concentration:70}}).level).toBe('unverified'));
 it('unknown formula gates measurement',()=>expect(previewProductAssessment({...product,ingredientsConfirmed:false,mercury:{...base,concentration:70}}).level).toBe('unverified'));
 it('unverified measurement cannot establish violation',()=>expect(previewProductAssessment({...product,mercury:{...base,confirmed:false,concentration:70}}).us.level).toBe('unverified'));
 it('compound concentration is not total Hg',()=>expect(previewProductAssessment({...product,mercury:{...base,basis:'compound',concentration:70}}).level).toBe('unverified'));
 it('documented trace exception never yields green',()=>{const r=previewProductAssessment({...product,mercury:{...trace,concentration:0.5}});expect(r.mercury?.status).toBe('within_single_rule');expect(r.level).toBe('unverified')});
 it('missing measurement remains unassessed',()=>expect(previewProductAssessment(product).mercury).toBeUndefined());
 it('preserves dual prohibition',()=>expect(previewProductAssessment({...product,ingredients:[{name:'BITHIONOL'}],mercury:{...base,concentration:70}}).level).toBe('non_compliant'));
 it('records regulatory reference',()=>expect(previewProductAssessment({...product,mercury:{...base,concentration:70}}).evidence.us.find(f=>f.id.startsWith('US-mercury-'))?.reference).toBe('21 CFR 700.13(d)(2)'));
});

describe('SCCS mercury preservative scientific caution',()=>{
 it.each(['THIOMERSAL','THIMEROSAL','PHENYL MERCURIC ACETATE','PHENYLMERCURIC ACETATE','PHENYL MERCURIC BROMIDE','PHENYL MERCURIC BENZOATE','PHENYL MERCURIC BORATE','PHENYL MERCURIC CHLORIDE'])('recognises %s in confirmed eye formula',name=>{
 const r=previewProductAssessment({...product,area:'eye_lash_brow',ingredients:[{name}]});
 const finding=r.evidence.eu.find(f=>f.id.startsWith('EU-scientific-mercury-'));
 expect(finding?.kind).toBe('caution');expect(finding?.reference).toContain('SCCS/1686/25');expect(r.level).toBe('caution');expect(r.us.level).toBe('unverified');
 });
 it('unknown formula yields evidence gap',()=>expect(previewProductAssessment({...product,area:'eye_lash_brow',ingredientsConfirmed:false,ingredients:[{name:'THIMEROSAL'}]}).evidence.eu.find(f=>f.id.startsWith('EU-scientific-mercury-'))?.kind).toBe('gap'));
 it('does not extrapolate eye opinion to other use areas',()=>expect(previewProductAssessment({...product,ingredients:[{name:'THIMEROSAL'}]}).evidence.eu.some(f=>f.id.startsWith('EU-scientific-mercury-'))).toBe(false));
 it('does not match unrelated substrings',()=>expect(previewProductAssessment({...product,area:'eye_lash_brow',ingredients:[{name:'THIMEROSAL DERIVATIVE'}]}).evidence.eu.some(f=>f.id.startsWith('EU-scientific-mercury-'))).toBe(false));
 it('scientific caution and US violation alone never produce dual legal rejection',()=>expect(previewProductAssessment({...product,area:'eye_lash_brow',ingredients:[{name:'THIMEROSAL'}],mercury:{...base,concentration:70}}).level).toBe('caution'));
});
