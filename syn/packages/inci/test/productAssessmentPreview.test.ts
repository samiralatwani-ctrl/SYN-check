import {describe,it,expect} from 'vitest';
import {previewProductAssessment,type ProductScreenInput} from '../src/productAssessmentPreview';
const base:ProductScreenInput={identityConfirmed:true,ingredientsConfirmed:true,ingredients:[{name:'AQUA'}],use:'leave_on',area:'other'};
describe('product assessment preview integration',()=>{
 it('never green on limited coverage',()=>expect(previewProductAssessment(base).level).toBe('unverified'));
 it('keeps both reference results',()=>{const r=previewProductAssessment(base);expect(r.eu.level).toBe('unverified');expect(r.us.level).toBe('unverified');});
 it('EU MI lead is caution, not final legal rejection',()=>{const r=previewProductAssessment({...base,ingredients:[{name:'Methylisothiazolinone',preservative:true}]});expect(r.level).toBe('caution');expect(r.eu.level).toBe('caution');expect(r.us.level).toBe('unverified');});
 it('missing concentration stays unverified',()=>expect(previewProductAssessment({...base,use:'rinse_off',ingredients:[{name:'Methylisothiazolinone',preservative:true}]}).level).toBe('unverified'));
 it('within one limit never implies product compliance',()=>expect(previewProductAssessment({...base,use:'rinse_off',ingredients:[{name:'Methylisothiazolinone',preservative:true,concentrationPct:0.001}]}).level).toBe('unverified'));
 it.each(['HENNA','GUAIAZULENE','D&C BLUE NO. 4','FD&C BLUE NO. 4'])('routes eye color lead %s to US review',name=>{const r=previewProductAssessment({...base,area:'eye_lash_brow',ingredients:[{name}]});expect(r.us.level).toBe('caution');expect(r.eu.level).toBe('unverified');});
 it('does not apply eye restriction to other area',()=>expect(previewProductAssessment({...base,ingredients:[{name:'HENNA'}]}).us.level).toBe('unverified'));
 it('scientific concern is not legal rejection',()=>{const r=previewProductAssessment({...base,area:'eye_lash_brow',ingredients:[{name:'ISOPROPYL CLOPROSTENATE'}]});expect(r.level).toBe('caution');expect(r.scientific.legalCompliance).toBe('not_assessed');});
 it.each([{identityConfirmed:false},{ingredientsConfirmed:false}])('unconfirmed label cannot establish caution from a lead %o',patch=>expect(previewProductAssessment({...base,...patch,area:'eye_lash_brow',ingredients:[{name:'HENNA'}]}).level).toBe('unverified'));
 it('retains official serious alert separately',()=>{const r=previewProductAssessment(base,[{id:'fixture',sourceUrl:'https://example.invalid/recall',reference:'synthetic test',confirmed:true,applicableToProduct:true,current:true,kind:'recall'}]);expect(r.doNotUse).toBe(true);});
 it('never asserts authenticity',()=>expect(previewProductAssessment(base).authenticity).toBe('not_assessed'));
});
