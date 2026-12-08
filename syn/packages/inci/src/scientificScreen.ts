/** Scientific screening only, separate from authenticity and national legal compliance. */
export const SCCS_SOURCE = {
  id:'SCCS/1680/25', type:'scientific_opinion', published:'2026-02-10',
  url:'https://health.ec.europa.eu/publications/sccs-prostaglandin-analogues-methylamido-dihydro-noralfaprostal-mdn-isopropyl-cloprostenate-ipcp_en'
} as const;
export const REFERENCE_REGISTRY = [
  {id:'EU-1223-2009',type:'legislation',jurisdiction:'EU',url:'https://eur-lex.europa.eu/eli/reg/2009/1223',status:'pending_rule_ingestion'},
  {id:'EU-2025-1175',type:'ingredient_glossary',jurisdiction:'EU',url:'https://eur-lex.europa.eu/eli/dec_impl/2025/1175/oj',status:'pending_dictionary_ingestion'},
  {id:'COSING',type:'ingredient_information',jurisdiction:'EU',url:'https://single-market-economy.ec.europa.eu/sectors/cosmetics/cosmetic-ingredient-database_en',status:'pending_dictionary_ingestion'},
  {id:'COSQC',type:'national_authority',jurisdiction:'IQ',url:'https://cosqc.gov.iq/',status:'pending_applicable_standard'},
  {id:'FDA-EYE-COLORS',type:'regulatory_reference',jurisdiction:'US',url:'https://www.fda.gov/cosmetics/cosmetic-ingredient-names/color-additives-permitted-use-cosmetics',status:'pending_rule_ingestion'},
  {...SCCS_SOURCE,jurisdiction:'EU',status:'limited_scientific_rules'}
] as const;
const names=['ISOPROPYL CLOPROSTENATE','METHYLAMIDO-DIHYDRO-NORALFAPROSTAL','DECHLORO DIHYDROXY DIFLUORO ETHYLCLOPROSTENOLAMIDE'] as const;
const key=(s:string)=>s.normalize('NFKC').toUpperCase().replace(/[‐‑‒–—]/g,'-').replace(/\s*-\s*/g,'-').replace(/\s+/g,' ').trim();
export type UseArea='eye_lash_brow'|'other'|'unknown';
export function screenEyeIngredients(items:readonly string[],area:UseArea,confirmed:boolean){
  const matched=[...new Set(items.map(key))].filter(x=>names.some(n=>n===x));
  return {findings:matched.map(ingredient=>({ingredient,source:SCCS_SOURCE,kind:'scientific_caution' as const,priority:'high' as const,assessment:!confirmed?'confirm_label':area==='eye_lash_brow'?'sccs_safety_concern':'review_intended_use'})),legalCompliance:'not_assessed' as const,authenticity:'not_assessed' as const,overallSafety:'not_assessed' as const};
}
