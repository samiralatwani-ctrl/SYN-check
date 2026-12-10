/** User decision policy. Independent of legacy pack scores and scientific rule weights. */
import { checkDigitValid } from '@syn/gs1';
export const REFERENCE_DECISION_VERSION = 'reference-traffic-v1';
export type DecisionColor = 'green' | 'yellow' | 'red' | 'gray';
export type MatchState = 'approved' | 'candidate' | 'ambiguous' | 'not_found' | 'unreadable' | 'unavailable';
export type DecisionNote = 'reference_incomplete' | 'regulatory_review_incomplete' | 'comparison_difference' | 'market_or_edition' | 'batch_unresolved' | 'pack_observation' | 'unverified_alert';
export interface RegulatoryProof {
  id: string;
  authority: string;
  sourceUrl: string;
  referenceId?: string;
  gtin14?: string;
  scope: 'reference' | 'all_batches' | 'specific_batch';
  detail?: string;
  lot?: string;
  confirmed: boolean;
  active: boolean;
}
export interface ReferenceDecisionInput {
  match: MatchState;
  referenceId?: string;
  gtin14?: string;
  referenceReady: boolean;
  regulatoryReviewComplete: boolean;
  observedLot?: string;
  lotConfirmed?: boolean;
  notes?: readonly DecisionNote[];
  proofs?: readonly RegulatoryProof[];
}
export interface ReferenceDecision {
  policyVersion: typeof REFERENCE_DECISION_VERSION;
  color: DecisionColor;
  identityMatched: boolean;
  match: MatchState;
  code: 'candidate_reference' | 'matched_reference' | 'known_with_notes' | 'applicable_alert' | 'not_found' | 'ambiguous' | 'unreadable' | 'unavailable';
  notes: DecisionNote[];
  applicableProofs: RegulatoryProof[];
  authenticityConfirmed: false;
}
const lotKey = (s?: string) => (s ?? '').replace(/\s+/g,'').toUpperCase();
export function referenceDecision(facts: ReferenceDecisionInput): ReferenceDecision {
  const notes = new Set(facts.notes ?? []);
  const applicableProofs: RegulatoryProof[] = [];
  for (const proof of facts.proofs ?? []) {
    const subjectMatches = !!((facts.match==='approved' && proof.referenceId && proof.referenceId === facts.referenceId)
      || (proof.gtin14 && /^\d{14}$/.test(proof.gtin14) && checkDigitValid(proof.gtin14) && proof.gtin14 === facts.gtin14));
    const subjectConflicts = !!(proof.referenceId && facts.referenceId && proof.referenceId !== facts.referenceId);
    if (!subjectMatches || subjectConflicts || !proof.active) continue;
    if (proof.scope === 'specific_batch' && facts.lotConfirmed && facts.observedLot && proof.lot?.trim() && lotKey(proof.lot) !== lotKey(facts.observedLot)) continue;
    if (!proof.confirmed || !/^https:\/\/[^\s/]+/.test(proof.sourceUrl) || !proof.authority.trim()) {
      notes.add('unverified_alert'); continue;
    }
    if (proof.scope === 'specific_batch') {
      if (!facts.observedLot || !facts.lotConfirmed || !proof.lot?.trim()) { notes.add('batch_unresolved'); continue; }
      if (lotKey(proof.lot) !== lotKey(facts.observedLot)) continue;
    }
    applicableProofs.push(proof);
  }
  const base = { policyVersion: REFERENCE_DECISION_VERSION as typeof REFERENCE_DECISION_VERSION, identityMatched: facts.match === 'approved', match: facts.match,
    notes: [...notes], applicableProofs, authenticityConfirmed: false as const };
  // A regulator notice linked to the scanned GTIN can take precedence even without an identity record.
  if (applicableProofs.length) return { ...base, color: 'red', code: 'applicable_alert' };
  if (facts.match === 'ambiguous' || facts.match === 'unreadable' || facts.match === 'unavailable') return { ...base, color: 'gray', code: facts.match };
  if (facts.match === 'not_found') return { ...base, color: 'gray', code: 'not_found' };
  if (!facts.referenceReady || facts.match === 'candidate') notes.add('reference_incomplete');
  if (!facts.regulatoryReviewComplete) notes.add('regulatory_review_incomplete');
  if (notes.size) return { ...base, notes: [...notes], color: 'yellow', code: facts.match==='candidate'?'candidate_reference':'known_with_notes' };
  return { ...base, color: 'green', code: 'matched_reference' };
}
