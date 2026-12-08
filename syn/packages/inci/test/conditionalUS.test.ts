import {describe,it,expect} from 'vitest';
import {screenConditionalUS} from '../src/conditionalUS';
describe('conditional US rules',()=>{
 it.each([true,false,undefined])('vinyl aerosol %s',aerosol=>expect(screenConditionalUS('VINYL CHLORIDE',{confirmed:true,presence:'declared',aerosol})[0].kind).toBe(aerosol===true?'violation':'gap'));
 it.each(['declared','residual','unknown'] as const)('chloroform presence %s',presence=>expect(screenConditionalUS('CHLOROFORM',{confirmed:true,presence})[0].kind).toBe(presence==='declared'?'violation':'gap'));
 it('unconfirmed cannot reject',()=>expect(screenConditionalUS('CHLOROFORM',{confirmed:false,presence:'declared'})[0].kind).toBe('gap'));
 it('no substring matching',()=>expect(screenConditionalUS('VINYL CHLORIDE POLYMER',{confirmed:true,presence:'declared',aerosol:true})).toEqual([]));
});

import {previewProductAssessment,type ProductScreenInput} from '../src/productAssessmentPreview';
const base:ProductScreenInput={identityConfirmed:true,ingredientsConfirmed:true,ingredients:[],area:'other',use:'leave_on'};
describe('conditional US integration',()=>{
 it('declared vinyl aerosol is dual violation after EU rule activation',()=>{const r=previewProductAssessment({...base,aerosol:true,ingredients:[{name:'VINYL CHLORIDE',presence:'declared'}]});expect(r.us.level).toBe('non_compliant');expect(r.eu.level).toBe('non_compliant');expect(r.level).toBe('non_compliant')});
 it.each([false,undefined])('vinyl aerosol %s cannot establish US violation',aerosol=>expect(previewProductAssessment({...base,aerosol,ingredients:[{name:'VINYL CHLORIDE',presence:'declared'}]}).us.level).toBe('unverified'));
 it('missing presence cannot establish violation',()=>expect(previewProductAssessment({...base,aerosol:true,ingredients:[{name:'VINYL CHLORIDE'}]}).level).toBe('unverified'));
 it('declared chloroform violates both references',()=>{const r=previewProductAssessment({...base,ingredients:[{name:'CHLOROFORM',presence:'declared'}]});expect(r.us.level).toBe('non_compliant');expect(r.eu.level).toBe('non_compliant');expect(r.level).toBe('non_compliant')});
 it.each(['residual','unknown'] as const)('chloroform %s remains unverified',presence=>expect(previewProductAssessment({...base,ingredients:[{name:'CHLOROFORM',presence}]}).level).toBe('unverified'));
 it('unconfirmed label cannot establish US violation',()=>expect(previewProductAssessment({...base,ingredientsConfirmed:false,ingredients:[{name:'CHLOROFORM',presence:'declared'}]}).level).toBe('unverified'));
 it('preserves previously implemented dual prohibition',()=>expect(previewProductAssessment({...base,ingredients:[{name:'BITHIONOL'},{name:'CHLOROFORM'}]}).level).toBe('non_compliant'));
 it('US evidence retains legal citation',()=>expect(previewProductAssessment({...base,ingredients:[{name:'CHLOROFORM',presence:'declared'}]}).evidence.us[0].reference).toBe('21 CFR 700.18'));
});

describe('EU Annex II integration',()=>{
 it.each(['VINYL CHLORIDE','VINYL CHLORIDE MONOMER','CHLOROFORM','HEXACHLOROPHENE'])('declared %s violates EU',name=>expect(previewProductAssessment({...base,ingredients:[{name,presence:'declared'}]}).eu.level).toBe('non_compliant'));
 it.each(['VINYL CHLORIDE','CHLOROFORM','HEXACHLOROPHENE'])('residual %s requires Article 17 review',name=>expect(previewProductAssessment({...base,ingredients:[{name,presence:'residual'}]}).eu.level).toBe('unverified'));
 it('EU violation alone yields caution',()=>expect(previewProductAssessment({...base,aerosol:false,ingredients:[{name:'VINYL CHLORIDE',presence:'declared'}]}).level).toBe('caution'));
 it('unconfirmed identity cannot establish EU violation',()=>expect(previewProductAssessment({...base,identityConfirmed:false,ingredients:[{name:'CHLOROFORM',presence:'declared'}]}).eu.level).toBe('unverified'));
 it('unknown presence cannot establish EU violation',()=>expect(previewProductAssessment({...base,ingredients:[{name:'HEXACHLOROPHENE'}]}).eu.level).toBe('unverified'));
 it('EU evidence retains Article 17 reference',()=>expect(previewProductAssessment({...base,ingredients:[{name:'CHLOROFORM',presence:'declared'}]}).evidence.eu.find(f=>f.id.startsWith('EU-annex-II-'))?.reference).toContain('Article 17'));
 it('does not match polymer names',()=>expect(previewProductAssessment({...base,ingredients:[{name:'VINYL CHLORIDE POLYMER',presence:'declared'}]}).eu.level).toBe('unverified'));
});
