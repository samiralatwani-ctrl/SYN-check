import { describe, expect, it } from 'vitest';
import { publishedReferences, publishedReference, publishedIdentityMatches, comparePublishedIngredients, buildScan } from '../src';
import { evaluate } from '@syn/rules-engine';

const source = publishedReferences.find(x => x.external_ref === 'IQB-0112')!;
const input = { externalRef:source.external_ref,identityConfirmed:true,listConfirmed:true,text:source.raw_text };
describe('published-list comparison is available without promoting a chemical formula',()=>{
  it.each(publishedReferences)('$external_ref compares its actual published list', row=>{
    const r=comparePublishedIngredients({...input,externalRef:row.external_ref,text:row.raw_text});
    expect(r.state).toBe('published_match');expect(r.packFormulaConfirmed).toBe(false);
    expect(r.safetyAssessment).toBe(false);expect(r.authenticityAssessment).toBe(false);
  });
  it('all 25 identities have unique evidence',()=>{
    expect(publishedReferences).toHaveLength(25);
    expect(new Set(publishedReferences.map(x=>x.external_ref)).size).toBe(25);
    expect(publishedReferences.every(x=>/^https:\/\//.test(x.source_url)&&/^[a-f0-9]{64}$/.test(x.source_document_sha256))).toBe(true);
  });
  it('shows missing and added ingredients instead of a fabricated safety grade',()=>{
    const r=comparePublishedIngredients({...input,text:'Water (Aqua/Eau), TEST_ADDED'});
    expect(r.state).toBe('published_difference');
    if('added' in r){expect(r.added).toContain('TEST_ADDED');expect(r.removed.length).toBeGreaterThan(0);}
  });
  it('distinguishes order-only change',()=>{
    const r=comparePublishedIngredients({...input,text:source.raw_text.split(', ').reverse().join(', ')});
    expect(r.state).toBe('published_difference');if('orderOnly' in r)expect(r.orderOnly).toBe(true);
  });
  it('does not accept an extra duplicate as a match',()=>{
    const r=comparePublishedIngredients({...input,text:source.raw_text+', GLYCERIN'});
    expect(r.state).toBe('published_difference');if('added' in r)expect(r.added).toContain('GLYCERIN');
  });
  it('keeps documented label aliases equivalent',()=>{
    expect(comparePublishedIngredients({...input,text:source.raw_text.replace('Water (Aqua/Eau)','Aqua')}).state).toBe('published_match');
  });
  it('requires identity confirmation',()=>expect(comparePublishedIngredients({...input,identityConfirmed:false}).state).toBe('identity_review'));
  it('requires a confirmed complete list',()=>expect(comparePublishedIngredients({...input,listConfirmed:false}).state).toBe('list_review'));
  it('does not invent a reference for missing identities',()=>expect(comparePublishedIngredients({...input,externalRef:'UNKNOWN'}).state).toBe('no_source'));
  it.each(['Water (Aqua, Glycerin','Water), Glycerin','Water, …','Water, may contain CI 77891'])('suspends unclear input %s',text=>expect(comparePublishedIngredients({...input,text}).state).toBe('unreadable'));
  it('matches a whole name with optional brand, never a substring',()=>{
    expect(publishedIdentityMatches(source.external_ref,'Aloe Vera Toner')).toBe(true);
    expect(publishedIdentityMatches(source.external_ref,'Mario Badescu Aloe Vera Toner')).toBe(true);
    expect(publishedIdentityMatches(source.external_ref,'Toner')).toBe(false);
    expect(publishedIdentityMatches(source.external_ref,'Different Serum')).toBe(false);
  });
  it('does not alter existing pack-verdict rules or inject a variant',()=>{
    const build=buildScan({reference:{product:null,variants:[],alerts:[]},identifiedBy:null,today:'2026-12-10'});
    expect(evaluate(build.input).verdict).toBe('insufficient');expect(build.variant).toBeNull();
    expect(publishedReference(source.external_ref)?.formula_effective_from).toBeNull();
  });
});
