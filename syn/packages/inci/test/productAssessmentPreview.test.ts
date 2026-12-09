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

describe('eye color decision integration', () => {
 const eye = {...base, area: 'eye_lash_brow' as const};
 it.each(['D&C Brown No. 1', 'FD&C Green No. 3', 'D&C Green No. 6', 'D&C Orange No. 4',
  'D&C Red No. 6', 'D&C Red No. 7', 'D&C Violet No. 2', 'FD&C Yellow No. 6'])('retains both outcomes for %s', name => {
  const result = previewProductAssessment({...eye, ingredients: [{name, eyeColor: {colorFunction:true}}]});
  expect(result.us.level).toBe('non_compliant');
  expect(result.eu.level).toBe('unverified');
  expect(result.level).toBe('caution');
 });
 it('uses confirmed ingredient concentration for silver nitrate', () => {
  const result = previewProductAssessment({...eye, ingredients: [{name:'Silver nitrate', concentrationPct:4.1, eyeColor:{colorFunction:true}}]});
  expect(result.us.level).toBe('non_compliant');
  expect(result.eu.level).toBe('non_compliant');
  expect(result.level).toBe('non_compliant');
 });
 it('retains an evidence gap at the concentration ceiling', () => {
  const result = previewProductAssessment({...eye, ingredients: [{name:'Silver nitrate', concentrationPct:4, eyeColor:{colorFunction:true}}]});
  expect(result.us.level).toBe('unverified');
  expect(result.level).toBe('unverified');
 });
});

describe('EU Annex III silver nitrate', () => {
 const eye = {...base, area:'eye_lash_brow' as const};
 it('identifies Annex III by exact CAS and preserves the labeling evidence gap', () => {
  const result = previewProductAssessment({...eye, ingredients:[{name:'7761-88-8', concentrationPct:4}]});
  expect(result.eu.level).toBe('unverified');
  expect(result.evidence.eu).toContainEqual(expect.objectContaining({id:'EU-annex-III-48-0', kind:'gap'}));
 });
 it('does not adjudicate a concentration when the ingredient list is unconfirmed', () => {
  const result = previewProductAssessment({...eye, ingredientsConfirmed:false, ingredients:[{name:'Silver nitrate', concentrationPct:4.1}]});
  expect(result.eu.level).toBe('unverified');
 });
 it('keeps the US-only professional restriction separate', () => {
  const result = previewProductAssessment({...eye, ingredients:[{name:'Silver nitrate', concentrationPct:4, eyeColor:{colorFunction:true, eyebrowOrLashDye:true, professionalOnly:false}}]});
  expect(result.eu.level).toBe('unverified');
  expect(result.us.level).toBe('non_compliant');
  expect(result.level).toBe('caution');
 });
});

describe('EU Annex V MI and MCI label evidence', () => {
 it.each([
  {names:['Methylchloroisothiazolinone', 'Methylisothiazolinone']},
  {names:['Methylchloroisothiazolinone / Methylisothiazolinone']},
  {names:['Methylisothiazolinone / Methylchloroisothiazolinone']},
  {names:['Methylchloroisothiazolinone (and) Methylisothiazolinone']},
  {names:['55965-84-9']},
  {names:['26172-55-4', '2682-20-4']},
 ])('reports a single mixture lead for $names', ({names}) => {
  const result=previewProductAssessment({
   ...base,use:'rinse_off',ingredients:names.map(name=>({name,preservative:true,concentrationPct:0.002})),
  });
  expect(result.eu.level).toBe('unverified');
  expect(result.evidence.eu).toEqual([expect.objectContaining({
   id:'EU-annex-V-mixture-review',kind:'gap',confirmed:false,
  })]);
 });
 it('reports the mixture lead for historical listings with unconfirmed product identity', () => {
  const result=previewProductAssessment({
   ...base,identityConfirmed:false,ingredientsConfirmed:false,
   ingredients:[{name:'Methylchloroisothiazolinone'},{name:'Methylisothiazolinone'}],
  });
  expect(result.evidence.eu).toEqual([expect.objectContaining({id:'EU-annex-V-mixture-review',kind:'gap'})]);
 });
 it('keeps the standalone entry for an exact MI CAS with an unrelated ingredient', () => {
  const result=previewProductAssessment({
   ...base,ingredients:[{name:'2682-20-4',preservative:true},{name:'Methylchloroisothiazolinone extract'}],
  });
  expect(result.eu.level).toBe('caution');
  expect(result.evidence.eu[0]?.reference).toBe('Annex V entry 57');
 });
});

describe('EU Annex II Lilial', () => {
 it.each(['Butylphenyl Methylpropional','Lilial','80-54-6'])('recognizes the confirmed declared identity %s', name => {
  const result=previewProductAssessment({...base,ingredients:[{name,presence:'declared'}]});
  expect(result.eu.level).toBe('non_compliant');
  expect(result.us.level).toBe('unverified');
  expect(result.level).toBe('caution');
 });
 it('keeps an archived label or uncertain presence as an evidence gap', () => {
  const result=previewProductAssessment({...base,identityConfirmed:false,ingredients:[{name:'Lilial',presence:'declared'}]});
  expect(result.eu.level).toBe('unverified');
  expect(result.evidence.eu).toEqual([expect.objectContaining({id:'EU-annex-II-1666-0',kind:'gap'})]);
 });
 it('does not match a substring in a different ingredient name', () => {
  const result=previewProductAssessment({...base,ingredients:[{name:'Lilial substitute',presence:'declared'}]});
  expect(result.evidence.eu).toEqual([]);
 });
});
