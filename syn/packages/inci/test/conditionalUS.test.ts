import {describe,it,expect} from 'vitest';
import {screenConditionalUS} from '../src/conditionalUS';
describe('conditional US rules',()=>{
 it.each([true,false,undefined])('vinyl aerosol %s',aerosol=>expect(screenConditionalUS('VINYL CHLORIDE',{confirmed:true,presence:'declared',aerosol})[0].kind).toBe(aerosol===true?'violation':'gap'));
 it.each(['declared','residual','unknown'] as const)('chloroform presence %s',presence=>expect(screenConditionalUS('CHLOROFORM',{confirmed:true,presence})[0].kind).toBe(presence==='declared'?'violation':'gap'));
 it('unconfirmed cannot reject',()=>expect(screenConditionalUS('CHLOROFORM',{confirmed:false,presence:'declared'})[0].kind).toBe('gap'));
 it('no substring matching',()=>expect(screenConditionalUS('VINYL CHLORIDE POLYMER',{confirmed:true,presence:'declared',aerosol:true})).toEqual([]));
});
