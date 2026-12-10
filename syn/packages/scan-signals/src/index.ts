export * from './types';
export { buildScan, nameKey, normalizeBatch, type ConfirmableField, type LabelInput, type ScanBuild, type ScanBuildInput } from './build';

export { assessConfirmedCosmetic, type CosmeticScreenContext } from './cosmeticAssessment';

export { enrichCosmeticReference, selectReferenceFormula, assessReferenceFormula } from './referenceFormula';
export { publishedReferences, publishedReference, publishedIdentityMatches, comparePublishedIngredients, publishedBarcodeLinks, publishedReferenceForGtin } from './publishedComparison';
export { referenceDecision, REFERENCE_DECISION_VERSION, type ReferenceDecision, type ReferenceDecisionInput, type DecisionColor, type DecisionNote, type RegulatoryProof } from './referenceDecision';
export { assessPublishedReference } from './publishedAssessment';
