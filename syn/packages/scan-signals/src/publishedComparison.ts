import lists from './published-lists.json';
import barcodeLinks from './published-gtin-links.json';
import { canonical, parseIngredientList } from '@syn/inci';
import { nameKey } from './build';

/** Factual comparison against a dated publisher list, never a pack/formula/safety approval. */
export const publishedReferences = lists;
export const publishedBarcodeLinks = barcodeLinks;
export const publishedReferenceForGtin = (gtin14: string) => barcodeLinks.find(row => row.gtin14 === gtin14);
export const publishedReference = (ref?: string | null) => lists.find(row => row.external_ref === ref);
export function publishedIdentityMatches(ref: string, confirmedName?: string) {
  const source = publishedReference(ref);
  if (!source || !confirmedName?.trim()) return false;
  const name = nameKey(confirmedName), brand = nameKey(source.brand);
  return name === nameKey(source.official_name) || name === brand + ' ' + nameKey(source.official_name);
}

export function comparePublishedIngredients(input: { externalRef?: string | null; identityConfirmed: boolean; listConfirmed: boolean; text?: string }) {
  const source = publishedReference(input.externalRef);
  const base = { source, packFormulaConfirmed: false as const, safetyAssessment: false as const, authenticityAssessment: false as const };
  if (!source) return { ...base, state: 'no_source' as const };
  if (!input.identityConfirmed) return { ...base, state: 'identity_review' as const };
  if (!input.listConfirmed || !input.text?.trim()) return { ...base, state: 'list_review' as const };
  let depth = 0;
  for (const ch of input.text) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (depth < 0) break;
  }
  if (depth !== 0 || /(?:\.\.\.|…)/.test(input.text)) return { ...base, state: 'unreadable' as const };
  const read = parseIngredientList(input.text), reference = parseIngredientList(source.raw_text);
  if (!read.items.length || read.mayContain.length || reference.mayContain.length) return { ...base, state: 'unreadable' as const };
  const actual = read.items.map(x => canonical(x)), expected = reference.items.map(x => canonical(x));
  const counts = (values: string[]) => values.reduce((out, value) => out.set(value, (out.get(value) ?? 0) + 1), new Map<string,number>());
  const actualCounts = counts(actual), expectedCounts = counts(expected);
  const added = actual.filter((value, index) => actual.indexOf(value) === index && (actualCounts.get(value) ?? 0) > (expectedCounts.get(value) ?? 0));
  const removed = expected.filter((value, index) => expected.indexOf(value) === index && (expectedCounts.get(value) ?? 0) > (actualCounts.get(value) ?? 0));
  const sameOrder = actual.length === expected.length && actual.every((value, index) => value === expected[index]);
  return { ...base, state: sameOrder ? 'published_match' as const : 'published_difference' as const,
    added, removed, sameOrder, orderOnly: !sameOrder && !added.length && !removed.length,
    readCount: actual.length, referenceCount: expected.length };
}
