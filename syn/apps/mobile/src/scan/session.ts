import { rememberBarcode } from './historyStore';
import { interpretScan, type ScannedCode, type Symbology } from '@syn/gs1';
import type { ExtractionResult } from '@syn/label-extraction';
import { evaluate, type Verdict } from '@syn/rules-engine';
import { buildScan, enrichCosmeticReference, publishedReference, publishedReferenceForGtin, type LabelInput, type Reference, type ScanBuild } from '@syn/scan-signals';
import { repo } from '../data/repo';
import { decisionForSession } from './decision';
import type { ReferenceDecision, CosmeticScreenContext } from '@syn/scan-signals';

/**
 * One check of one pack. It may start from a barcode or a label photo; the other can be added later.
 * Everything stays in memory on the device (history and sync come with accounts later).
 */
export interface ScanSession {
  id: string;
  createdAt: string;
  demo: boolean;
  barcode: ScannedCode | null;
  label: (ExtractionResult & { photoUri?: string }) | null;
  confirmed: LabelInput['confirmed'];
  labelConfirmed: boolean;
  confirmedIngredientText?: string;
  comparisonRef?: string;
  manufacturerBarcodeRef?: string;
  reference: Reference | null;
  identifiedBy: 'barcode' | 'label_name' | null;
  nameMatches: number;            // products matching the label name (0, 1 or more)
  build: ScanBuild | null;
  verdict: Verdict | null;
  decision?: ReferenceDecision;
  scientificContext?: CosmeticScreenContext;
  purchaseChannel: PurchaseChannel | null;
  reportId: string | null;
}

export type PurchaseChannel = 'authorized_agent' | 'pharmacy' | 'online_store' | 'social_media' | 'other';

const sessions = new Map<string, ScanSession>();
export const getSession = (id: string) => sessions.get(id);

const SYMBOLOGY: Record<string, Symbology> = {
  ean13: 'ean13', ean8: 'ean8', upc_a: 'upc_a', upc_e: 'upc_e', qr: 'qr', datamatrix: 'datamatrix',
  'org.gs1.EAN-13': 'ean13', 'org.gs1.EAN-8': 'ean8', 'org.gs1.UPC-E': 'upc_e', 'org.iso.QRCode': 'qr', 'org.iso.DataMatrix': 'datamatrix',
};
export const toSymbology = (t: string): Symbology => SYMBOLOGY[t] ?? 'unknown';

function newSession(): ScanSession {
  const now = new Date();
  const s: ScanSession = {
    id: `${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`, createdAt: now.toISOString(), demo: repo.demo,
    barcode: null, label: null, confirmed: {}, labelConfirmed: false, reference: null, identifiedBy: null, nameMatches: 0, build: null, verdict: null, purchaseChannel: null, reportId: null,
  };
  sessions.set(s.id, s);
  return s;
}

function reevaluate(s: ScanSession) {
  s.build = buildScan({
    barcode: s.barcode, reference: s.reference, identifiedBy: s.identifiedBy, today: new Date().toISOString().slice(0, 10),
    label: s.label && s.labelConfirmed ? { extraction: s.label.extraction, confirmed: s.confirmed, visual: s.label.visual ?? null } : null,
  });
  s.verdict = evaluate({ ...s.build.input, purchaseChannel: s.purchaseChannel ?? undefined });
  s.decision = decisionForSession(s);
}

/** Optional question (§5.6). Social media adds a caution note; the verdict itself does not change (D-011). */
export function setPurchaseChannel(id: string, channel: PurchaseChannel | null) {
  const s = sessions.get(id);
  if (!s?.build) return;
  s.purchaseChannel = channel;
  reevaluate(s);
}
export function setScientificContext(id:string,context:CosmeticScreenContext) {
  const s=sessions.get(id);if(!s)return;s.scientificContext=context;reevaluate(s);
}

export async function startBarcode(symbology: Symbology, data: string): Promise<ScanSession> {
  const s = newSession();
  s.barcode = interpretScan(symbology, data, new Date());
  if (s.barcode.gtin14) {
    const lookup = await repo.lookupGtin(s.barcode.gtin14);
    s.reference = s.demo ? lookup : await enrichCosmeticReference(lookup, (ref) => repo.productReference(ref));
    s.identifiedBy = 'barcode';
    const declared = !s.demo && !lookup.variants.length && s.barcode.checkDigitValid ? publishedReferenceForGtin(s.barcode.gtin14) : undefined;
    if (declared) {
      try {
        const detail = await repo.productReference(declared.external_ref);
        if (detail.product?.identity_status === 'verified' && detail.product.external_ref === declared.external_ref
          && detail.product.official_name === publishedReference(declared.external_ref)?.official_name) {
          s.reference = detail; s.comparisonRef = declared.external_ref; s.manufacturerBarcodeRef = declared.external_ref;
        }
      } catch { /* Optional source enrichment cannot invalidate the original scan. */ }
    }
  }
  reevaluate(s);
  // History is opt-in; failure to store history must not invalidate a completed scan.
  if (!s.demo && s.barcode?.gtin14 && s.barcode.checkDigitValid === true) {
    try { await rememberBarcode({gtin14:s.barcode.gtin14,scannedAt:s.createdAt}); } catch { /* optional local history */ }
  }
  return s;
}

/** Reads the label on the server; the verdict waits until the user confirms what was read. */
export async function addLabel(sessionId: string | null, photo: { base64: string; mediaType: 'image/jpeg' | 'image/png' | 'image/webp'; uri?: string }) {
  const s = (sessionId && sessions.get(sessionId)) || newSession();
  const result = await repo.extractLabel(photo.base64, photo.mediaType);
  s.label = { ...result, photoUri: photo.uri };
  s.labelConfirmed = false;
  s.confirmedIngredientText = undefined;
  s.confirmed = {};
  return s;
}

/** Explicit reference selection is context for text comparison, never proof of the photographed pack. */
export async function startReferenceLabel(externalRef: string) {
  if (!publishedReference(externalRef)) throw new Error('Published list unavailable');
  const reference = await repo.productReference(externalRef);
  if (reference.product?.identity_status !== 'verified' || reference.product.external_ref !== externalRef) throw new Error('Identity reference unavailable');
  const s = newSession();
  s.comparisonRef = externalRef;
  s.reference = reference;
  return s;
}

/** Called from the confirmation screen with the values the user checked (or corrected). */
export async function confirmLabel(sessionId: string, confirmed: LabelInput['confirmed'], ingredientText?: string) {
  const s = sessions.get(sessionId)!;
  s.confirmed = confirmed;
  s.labelConfirmed = true;
  s.confirmedIngredientText = ingredientText?.trim() || undefined;
  if (s.identifiedBy !== 'barcode') {
    const f = s.label!.extraction.fields;
    const name = confirmed.product_name?.value ?? f.product_name.value;
    const matches = name ? await repo.resolveProductName(f.brand_name.value, name) : [];
    s.nameMatches = matches.length;
    // Only an unambiguous exact name match identifies the product; otherwise we do not pick one for the user.
    if (matches.length === 1) {
      s.reference = await repo.productReference(matches[0].external_ref);
      s.identifiedBy = 'label_name';
    } else {
      s.reference = null;
      s.identifiedBy = null;
    }
  }
  reevaluate(s);
  return s;
}
