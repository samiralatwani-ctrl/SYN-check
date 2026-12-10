import { referenceDecision, comparePublishedIngredients, publishedIdentityMatches, publishedReference, nameKey, assessPublishedReference, assessConfirmedCosmetic, type DecisionNote, type RegulatoryProof } from '@syn/scan-signals';
import type { ScanSession } from './session';

/** Convert evidence to facts once; results, next steps and reports use the same decision. */
export function decisionForSession(s: ScanSession) {
  const variants = s.reference?.variants ?? [];
  const product = s.reference?.product;
  const variant = variants.length === 1 ? variants[0] : undefined;
  const retired = product?.identity_status === 'retired' || variant?.variant_status === 'retired' || variant?.verification_status === 'retired';
  const approved = !retired && (product?.identity_status === 'verified' || variant?.identity_status === 'verified' || variant?.verification_status === 'verified');
  const identityEvidence = s.identifiedBy === 'label_name'
    || (s.identifiedBy === 'barcode' && s.barcode?.checkDigitValid === true && (variant?.identity_barcode_verified === true || !!s.manufacturerBarcodeRef || variant?.verification_status === 'verified'));
  const match = variants.length > 1 ? 'ambiguous' : s.barcode && !s.barcode.checkDigitValid ? 'unreadable'
    : approved && identityEvidence ? 'approved' : !retired && (product || variant) ? 'candidate' : 'not_found';
  const referenceId = product?.external_ref ?? variant?.external_ref ?? s.manufacturerBarcodeRef;
  const notes: DecisionNote[] = [];
  const proofs: RegulatoryProof[] = [];
  const confirmedLot = s.confirmed.batch?.value || s.barcode?.gs1?.fields.batch;
  for (const [index,a] of (s.reference?.alerts ?? []).entries()) {
    if (a.lot_scope !== 'specific' && a.lot_scope !== 'all_batches') { notes.push('unverified_alert'); continue; }
    const reason = s.verdict?.reasons.find(r => !r.ignored && r.signal.outcome === 'mismatch' && r.signal.evidence?.sourceUrl === a.source_url
      && (r.signal.type === 'alert_batch' || r.signal.type === 'alert_product_all_batches'));
    if (reason?.signal.alert?.datesEqual === 'genuine') continue;
    const scopedProof = a.lot_scope === 'all_batches' || reason?.signal.alert?.alertKind === 'banned_batch'
      || reason?.signal.alert?.alertKind === 'fake_batch' || reason?.signal.alert?.datesEqual === 'counterfeit';
    const noticeDate=a.decision_date??a.fetched_at?.slice(0,10);
    const dateKnown=!!noticeDate&&/^\d{4}-\d{2}-\d{2}$/.test(noticeDate)&&noticeDate<=s.createdAt.slice(0,10);
    proofs.push({ id:'notice-'+index, authority:a.authority,sourceUrl:a.source_url,
      referenceId,gtin14:s.barcode?.checkDigitValid ? s.barcode.gtin14 ?? undefined : undefined,
      detail:a.product_text+(a.reason_text_tr?' · '+a.reason_text_tr:''),
      scope:a.lot_scope === 'all_batches' ? 'all_batches':'specific_batch',lot:a.lot_text,
      confirmed:dateKnown && a.status!=='unverified' && !!reason && scopedProof && (identityEvidence || (s.identifiedBy==='barcode'&&s.barcode?.checkDigitValid===true)),active:a.status!=='withdrawn' });
    if (a.lot_scope === 'specific' && !confirmedLot) notes.push('batch_unresolved');
  }
  const expectedName=product?.official_name??variant?.official_name;
  const nameConfirmed = !!referenceId && (publishedIdentityMatches(referenceId,s.confirmed.product_name?.value)
    || (!publishedReference(referenceId)&&!!expectedName&&!!s.confirmed.product_name?.value&&nameKey(expectedName)===nameKey(s.confirmed.product_name.value)));
  const listIdentity = s.confirmed.product_name?.value ? nameConfirmed : match==='approved';
  const comparison = comparePublishedIngredients({externalRef:referenceId,identityConfirmed:listIdentity,listConfirmed:s.labelConfirmed&&!!s.confirmedIngredientText,text:s.confirmedIngredientText});
  if (comparison.state === 'published_difference') notes.push('comparison_difference');
  if (s.confirmed.product_name?.value && referenceId && !nameConfirmed && comparison.source) notes.push('pack_observation');
  if (s.verdict?.reasons.some(r=>!r.ignored&&r.signal.outcome==='mismatch'&&!r.signal.type.startsWith('alert_'))) notes.push('pack_observation');
  const context=s.scientificContext??{area:'unknown' as const,use:'unknown' as const};
  if(referenceId&&match==='approved') {
    const assessment=s.labelConfirmed&&s.confirmedIngredientText
      ? assessConfirmedCosmetic({text:s.confirmedIngredientText,identityConfirmed:listIdentity,context})
      : assessPublishedReference(referenceId,true,context);
    const findings=[...assessment.evidence.eu,...assessment.evidence.us];
    if(findings.some(f=>f.kind==='caution'||f.kind==='gap'))notes.push('regulatory_review_incomplete');
    for(const finding of findings.filter(f=>f.kind==='violation'&&f.confirmed&&f.effective)) {
      proofs.push({id:finding.id,authority:finding.jurisdiction==='EU'?'EU regulatory reference':'US FDA regulatory reference',sourceUrl:finding.sourceUrl,referenceId,scope:'reference',detail:finding.reference,confirmed:true,active:true});
    }
  }
  const ready=variant?.readiness??product?.readiness;
  const validDate=(value:string|null)=>!!value&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value&&value<=s.createdAt.slice(0,10);
  const packageComplete=!!ready&&ready.reference_approved&&ready.identifier_verified&&ready.ingredients_verified&&ready.variant_resolved&&ready.package_views_verified>=2
    && Number.isInteger(ready.package_views_verified)&&/^https:\/\/[^\s/]+/.test(ready.review_source_url??'')&&validDate(ready.reviewed_on);
  return referenceDecision({match,referenceId,gtin14:s.barcode?.checkDigitValid?s.barcode.gtin14??undefined:undefined,
    referenceReady:packageComplete,
    regulatoryReviewComplete:ready?.regulatory_review_complete===true,
    observedLot:confirmedLot,lotConfirmed:!!confirmedLot,notes,proofs});
}
