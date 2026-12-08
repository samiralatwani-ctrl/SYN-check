import {describe,it,expect} from 'vitest';
import {assessConfirmedCosmetic} from '../src/cosmeticAssessment';
const base={identityConfirmed:true,context:{use:'leave_on',area:'eye_lash_brow'} as const};
describe('confirmed cosmetic bridge',()=>{
 it('missing list fails closed',()=>expect(assessConfirmedCosmetic(base).level).toBe('unverified'));
 it('empty list cannot be confirmed',()=>expect(assessConfirmedCosmetic({...base,text:'  '}).ingredientsConfirmed).toBe(false));
 it.each(['AQUA (','AQUA ]','AQUA ([)]'])('malformed grouping %s',text=>expect(assessConfirmedCosmetic({...base,text}).ingredientsConfirmed).toBe(false));
 it('confirmed list normalizes names',()=>expect(assessConfirmedCosmetic({...base,text:'Aqua, Glycerin'}).ingredientNames).toEqual(['AQUA','GLYCERIN']));
 it('optional shade ingredients are not confirmed present',()=>{const r=assessConfirmedCosmetic({...base,text:'AQUA, may contain HENNA'});expect(r.possibleIngredients).toEqual(['HENNA']);expect(r.us.level).toBe('unverified');});
 it('confirmed eye lead reaches US assessment',()=>{const r=assessConfirmedCosmetic({...base,text:'AQUA, HENNA'});expect(r.us.level).toBe('caution');expect(r.eu.level).toBe('unverified');expect(r.level).toBe('caution');});
 it('unknown identity does not establish a confirmed caution',()=>expect(assessConfirmedCosmetic({...base,identityConfirmed:false,text:'HENNA'}).level).toBe('unverified'));
 it('limited coverage never yields green',()=>expect(assessConfirmedCosmetic({...base,text:'AQUA'}).level).toBe('unverified'));
});
