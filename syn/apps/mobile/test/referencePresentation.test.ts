import { describe, expect, it } from 'vitest';
import { buildScan, type ReferenceVariant } from '@syn/scan-signals';
import { interpretScan } from '@syn/gs1';
import { evaluate } from '@syn/rules-engine';
import { referencePresentation } from '../src/scan/referencePresentation';

const variant: ReferenceVariant = {
  variant_id: 'TEST_v', product_id: 'TEST_p', external_ref: 'TEST_scope',
  official_name: 'TEST_toner', brand: 'TEST_', market: 'FR',
  verification_status: 'candidate_unverified', identity_status: 'verified',
  variant_status: 'candidate_unverified', identity_barcode_verified: true,
  regulatory_class: 'cosmetic', category: 'skincare', package_text: null,
  concentration_text: null, gtin_source: null, formula_versions: [],
};
describe('independent reference scope regression', () => {
  it.each(['ar', 'en', 'tr'] as const)('shows scoped identity in %s without claiming pack approval', lang => {
    const result = referencePresentation(variant, 1, true, lang);
    expect(result.status).toBeTruthy();
    expect(result.explanation).toBeTruthy();
    expect(result.lookupExplanation).toBeTruthy();
    expect(variant.verification_status).toBe('candidate_unverified');
  });
  it('barcode-only scoped record remains insufficient under the existing method', () => {
    const build = buildScan({ reference: { variants: [variant], alerts: [] },
      barcode: interpretScan('ean13', '4005900573032'), identifiedBy: 'barcode', today: '2026-12-10' });
    expect(evaluate(build.input).verdict).toBe('insufficient');
    expect(build.input.referenceStatus).toBe('candidate_unverified');
    expect(referencePresentation(build.variant, 1, true, 'ar').status).toBe('الهوية والباركود موثّقان');
  });
  it('unknown barcode keeps the normal unknown-state copy', () => {
    expect(referencePresentation(null, 0, true, 'ar')).toEqual({});
  });
  it('invalid barcode cannot show documented identity', () => {
    expect(referencePresentation(variant, 1, false, 'ar')).toEqual({});
  });
  it('ambiguous barcode cannot show a confirmed identity', () => {
    const r = referencePresentation(variant, 2, true, 'ar');
    expect(r.status).toBeUndefined();
    expect(r.lookupExplanation).toContain('أكثر من سجل');
  });
  it('legacy response without independent scope stays conservative', () => {
    const r = referencePresentation({ ...variant, identity_status: undefined, identity_barcode_verified: undefined }, 1, true, 'ar');
    expect(r.status).toBeUndefined();
    expect(r.lookupExplanation).toContain('عُثر على سجل');
  });
  it('identity evidence alone cannot confirm barcode linkage', () => {
    expect(referencePresentation({ ...variant, identity_barcode_verified: false }, 1, true, 'ar').status).toBeUndefined();
  });
  it('retired variant cannot show documented linkage', () => {
    expect(referencePresentation({ ...variant, variant_status: 'retired' }, 1, true, 'ar').status).toBeUndefined();
  });
  it('retired identity cannot show documented linkage', () => {
    expect(referencePresentation({ ...variant, identity_status: 'retired' }, 1, true, 'ar').status).toBeUndefined();
  });
  it('regulatory all-batch alert retains precedence over scoped identity', () => {
    const build = buildScan({ reference: { variants: [variant], alerts: [{ authority: 'TEST_', country: 'TR',
      product_text: 'TEST_', lot_text: 'all', lot_scope: 'all_batches', decision_date: '2026-12-01', source_url: 'https://example.test' }] },
      barcode: interpretScan('ean13', '4005900573032'), identifiedBy: 'barcode', today: '2026-12-10' });
    expect(evaluate(build.input).verdict).toBe('mismatch');
  });
});
