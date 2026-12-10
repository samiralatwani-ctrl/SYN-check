import { describe, expect, it } from 'vitest';
import { buildScan, selectReferenceFormula, type ReferenceProduct } from '@syn/scan-signals';
import { evaluate } from '@syn/rules-engine';
import { retrievedIdentity } from '../src/scan/referencePresentation';

const product: ReferenceProduct = {
  product_id: 'TEST-product', external_ref: 'TEST-ref', official_name: 'TEST reference',
  brand: 'TEST brand', identity_status: 'verified', regulatory_class: 'unknown',
  category: 'TEST category', scope: 'commercial_identity_only',
  sources: [{ url: 'https://example.test/product', title: 'TEST evidence', last_verified_at: null }],
};
describe('retrieved identity is independent of pack and formula assessment', () => {
  it.each(['ar', 'en', 'tr'] as const)('presents identity and source in %s without a variant', lang => {
    const result = retrievedIdentity(product, lang);
    expect(result?.official_name).toBe('TEST reference');
    expect(result?.status).toBeTruthy();
    expect(result?.explanation).toBeTruthy();
    expect(result?.sources).toHaveLength(1);
  });
  it.each(['candidate_unverified', 'retired'] as const)('blocks %s identities', identity_status => {
    expect(retrievedIdentity({ ...product, identity_status }, 'ar')).toBeNull();
  });
  it.each([null, undefined])('handles absent product %s in older RPC responses', value => {
    expect(retrievedIdentity(value, 'en')).toBeNull();
  });
  it('does not turn identity into a formula reference', () => {
    expect(selectReferenceFormula({ product, variants: [], alerts: [] }, '2026-12-10')).toBeUndefined();
  });
  it('leaves all conservative rule-engine inputs and verdict unchanged', () => {
    const input = { reference: { product, variants: [], alerts: [] }, identifiedBy: 'label_name' as const, today: '2026-12-10' };
    const actual = buildScan(input);
    const baseline = buildScan({ ...input, reference: { variants: [], alerts: [] } });
    expect(actual).toEqual(baseline);
    expect(evaluate(actual.input)).toEqual(evaluate(baseline.input));
    expect(evaluate(actual.input).verdict).toBe('insufficient');
  });
  it.each(['javascript:alert(1)', 'data:text/html,test', 'http://example.test', 'file:///tmp/test'])('does not expose unsafe source %s', url => {
    const input = { ...product, sources: [{ ...product.sources[0], url }] };
    expect(retrievedIdentity(input, 'en')?.sources).toEqual([]);
    expect(input.sources).toHaveLength(1);
  });
  it('retains the filler category instead of relabelling it a cosmetic', () => {
    expect(retrievedIdentity({ ...product, regulatory_class: 'medical_device', category: 'الفلر' }, 'ar')?.category).toBe('الفلر');
  });
});
