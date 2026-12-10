/** Shapes returned by the public RPCs in supabase/migrations/20261109000500_public_lookup.sql. */
export interface LookupVariant {
  variant_id: string;
  product_id: string;
  external_ref: string;
  official_name: string | null;
  brand: string | null;
  market: string | null;
  verification_status: 'verified' | 'candidate_unverified' | 'retired';
  /** Independent scope; never used to promote pack/formula verification. */
  identity_status?: 'verified' | 'candidate_unverified' | 'retired';
  variant_status?: 'verified' | 'candidate_unverified' | 'retired';
  identity_barcode_verified?: boolean;
  regulatory_class: 'cosmetic' | 'medical_device' | 'medicine' | 'unknown';
  category: string | null;
  package_text: string | null;
  concentration_text: string | null;
  gtin_source: { url: string; title: string | null; last_verified_at: string | null } | null;
}

export interface LookupAlert {
  status?: 'active' | 'withdrawn' | 'unverified';
  authority: string;
  country: string | null;
  product_text: string;
  lot_text: string;
  lot_scope: 'specific' | 'all_batches' | 'not_on_pack' | 'unspecified';
  decision_date: string | null;
  reason_text_tr?: string | null;
  genuine_dates?: string | null;
  counterfeit_dates?: string | null;
  source_url: string;
  fetched_at?: string | null;
}

export interface LookupResult {
  gtin: string;
  variants: LookupVariant[];
  alerts: LookupAlert[];
}

export interface SearchHit {
  external_ref: string;
  official_name: string | null;
  brand: string | null;
  category_raw: string | null;
  verification_status: 'verified' | 'candidate_unverified' | 'retired';
  has_gtin: boolean;
}

export interface ReferenceRepo {
  readonly demo: boolean;
  lookupGtin(gtin14: string): Promise<LookupResult>;
  searchProducts(query: string): Promise<SearchHit[]>;
}

/** Structured reference values; present only when an official source gives them (never derived by us). */
export interface ReferenceStructured {
  readiness?: ReferenceProduct['readiness'];
  gtin?: string | null;
  size_value?: number | null; size_unit?: string | null;
  concentration_value?: number | null; concentration_unit?: string | null;
  shelf_life_min_months?: number | null; shelf_life_max_months?: number | null;
  batch_regex?: string | null;
  /** Approved official ingredient lists for this variant, newest first. */
  formula_versions?: FormulaVersion[] | null;
  /** Approved reference images with their visual fingerprint (experimental, §5.5). */
  reference_images?: { id: string; view: string | null; acquisition: string; visual_version: string | null; visual_vector: number[]; source_url: string }[] | null;
}

export interface FormulaVersion {
  id: string;
  valid_from: string | null;
  source_url: string;
  source_title: string | null;
  source_date: string | null;
  ingredients: { position: number; inci_name: string; is_active: boolean }[];
}
export type ReferenceVariant = LookupVariant & ReferenceStructured;
/** Product identity can be retrieved without inventing a package variant or formula. */
export interface ReferenceProduct {
  /** Explicit reviewed readiness; absence means incomplete, never inferred from row counts. */
  readiness?: { reference_approved: boolean; regulatory_review_complete: boolean;
    identifier_verified: boolean; ingredients_verified: boolean; package_views_verified: number;
    variant_resolved: boolean; review_source_url: string | null; reviewed_on: string | null };
  product_id: string;
  external_ref: string;
  official_name: string | null;
  brand: string | null;
  identity_status: 'verified' | 'candidate_unverified' | 'retired';
  regulatory_class: string;
  category: string | null;
  scope: 'commercial_identity_only';
  sources: { url: string; title: string | null; last_verified_at: string | null }[];
}
export interface Reference { product?: ReferenceProduct | null; variants: ReferenceVariant[]; alerts: LookupAlert[] }
