import {describe,it,expect} from 'vitest';
import {screenDeclaredProhibitions} from '../src/declaredProhibitions';
import {previewProductAssessment,type ProductScreenInput} from '../src/productAssessmentPreview';
const base:ProductScreenInput={identityConfirmed:true,ingredientsConfirmed:true,ingredients:[],use:'leave_on',area:'other'};
describe('declared prohibition safeguards',()=>{
 for(const name of ['BITHIONOL','METHYLENE CHLORIDE','DICHLOROMETHANE']){
  it(name+' dual rejection',()=>{const r=previewProductAssessment({...base,ingredients:[{name}]});expect(r.level).toBe('non_compliant');expect(r.eu.level).toBe('non_compliant');expect(r.us.level).toBe('non_compliant')});
  it(name+' unconfirmed list',()=>expect(previewProductAssessment({...base,ingredientsConfirmed:false,ingredients:[{name}]}).level).toBe('unverified'));
  it(name+' unknown identity',()=>expect(previewProductAssessment({...base,identityConfirmed:false,ingredients:[{name}]}).level).toBe('unverified'));
 }
 it('normalizes case and whitespace',()=>expect(screenDeclaredProhibitions('  methylene   chloride  ',true,'US')[0]?.kind).toBe('violation'));
 it.each(['BITHIONOL DERIVATIVE','CHLORIDE','VINYL CHLORIDE','MERCURY','AQUA'])('does not infer unconditional rejection for %s',name=>expect(previewProductAssessment({...base,ingredients:[{name}]}).level).toBe('unverified'));
 it('keeps independent legal references',()=>{const r=previewProductAssessment({...base,ingredients:[{name:'BITHIONOL'}]});expect(r.evidence.eu[0].reference).toContain('352');expect(r.evidence.us[0].reference).toBe('21 CFR 700.11')});
 it('does not dilute violation with benign ingredients',()=>expect(previewProductAssessment({...base,ingredients:[{name:'AQUA'},{name:'BITHIONOL'},{name:'GLYCERIN'}]}).level).toBe('non_compliant'));
});
