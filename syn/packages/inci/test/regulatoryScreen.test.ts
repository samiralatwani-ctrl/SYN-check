import {describe,it,expect} from 'vitest';
import {regulatoryScreen,type Context} from '../src/regulatoryScreen';
const base:Context={jurisdiction:'EU',use:'rinse_off',confirmed:true,preservative:true};
describe('regulatory screening',()=>{
  it.each([{pct:0.0015,result:'within_single_limit'},{pct:0.001,result:'within_single_limit'},{pct:0.00151,result:'potential_conflict'},{pct:undefined,result:'missing_concentration'},{pct:NaN,result:'missing_concentration'},{pct:-1,result:'missing_concentration'},{pct:101,result:'missing_concentration'}])('checks concentration $pct',({pct,result})=>expect(regulatoryScreen('Methylisothiazolinone',{...base,concentrationPct:pct}).result).toBe(result));
  it('leave on',()=>expect(regulatoryScreen('Methylisothiazolinone',{...base,use:'leave_on'}).result).toBe('potential_conflict'));
  it('unknown use',()=>expect(regulatoryScreen('Methylisothiazolinone',{...base,use:'unknown'}).result).toBe('missing_use'));
  it('unconfirmed',()=>expect(regulatoryScreen('Methylisothiazolinone',{...base,confirmed:false}).result).toBe('confirm_label'));
  it('unknown function',()=>expect(regulatoryScreen('Methylisothiazolinone',{...base,preservative:undefined}).result).toBe('verify_function_and_mixture'));
  it('does not transfer EU rules to Iraq',()=>expect(regulatoryScreen('Methylisothiazolinone',{...base,jurisdiction:'IQ'}).result).toBe('not_assessed'));
  it.each(['HENNA','GUAIAZULENE','FD&C BLUE NO. 4'])('flags eye color review %s',n=>expect(regulatoryScreen(n,{...base,jurisdiction:'US',eyeArea:true}).result).toBe('review_color_function_and_eye_restriction'));
  it('no blanket approval',()=>expect(regulatoryScreen('AQUA',base).overallCompliance).toBe('not_assessed'));
});
