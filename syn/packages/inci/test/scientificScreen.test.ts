import {describe,it,expect} from 'vitest';
import {screenEyeIngredients,REFERENCE_REGISTRY} from '../src/scientificScreen';
const names=['Isopropyl Cloprostenate','Methylamido-Dihydro-Noralfaprostal','Dechloro Dihydroxy Difluoro Ethylcloprostenolamide'];
describe('scientific screen',()=>{
  it.each(names)('flags %s for confirmed eye use',name=>{
    const r=screenEyeIngredients([name],'eye_lash_brow',true);
    expect(r.findings[0].assessment).toBe('sccs_safety_concern');
    expect(r.findings[0].source.id).toBe('SCCS/1680/25');
    expect(r.legalCompliance).toBe('not_assessed');
  });
  it.each(names)('requires confirmation for OCR %s',name=>expect(screenEyeIngredients([name],'eye_lash_brow',false).findings[0].assessment).toBe('confirm_label'));
  it.each(['other','unknown'] as const)('does not extrapolate to %s',area=>expect(screenEyeIngredients(names,area,true).findings.every(x=>x.assessment==='review_intended_use')).toBe(true));
  it('normalizes case and dash',()=>expect(screenEyeIngredients([' methylamido – dihydro – noralfaprostal '],'eye_lash_brow',true).findings).toHaveLength(1));
  it('deduplicates',()=>expect(screenEyeIngredients([names[0],names[0]],'eye_lash_brow',true).findings).toHaveLength(1));
  it.each([{items:[]},{items:['Aqua']},{items:['Isopropyl Cloprostenate derivative']}])('does not assert safety for unmatched $items',({items})=>{
    const r=screenEyeIngredients(items,'eye_lash_brow',true);expect(r.findings).toHaveLength(0);expect(r.overallSafety).toBe('not_assessed');
  });
  it('keeps Iraqi rules pending',()=>expect(REFERENCE_REGISTRY.find(x=>x.id==='COSQC')?.status).toBe('pending_applicable_standard'));
});
