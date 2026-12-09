import {isSilverNitrate,screenEyeColorUS,type EyeColorEvidence} from './eyeColorUS';
import {screenMercuryUS,type MercuryEvidence} from './mercuryUS';
import {screenConditionalUS,type ConditionalContext} from './conditionalUS';
import {screenDeclaredProhibitions} from './declaredProhibitions';
import {regulatoryScreen,type Context} from './regulatoryScreen';
import {normalizeName} from './parse';
import {screenEyeIngredients,type UseArea} from './scientificScreen';
import {assessDualReference,type SeriousAlert} from './dualReference';
import type {Evidence,Finding} from './scaf4';
/** Preview adapter. The limited rule inventory cannot establish complete product compliance. */
export type ProductScreenInput={
 identityConfirmed:boolean; ingredientsConfirmed:boolean;
 ingredients:readonly {name:string; concentrationPct?:number; preservative?:boolean; presence?:ConditionalContext['presence']; eyeColor?:Omit<EyeColorEvidence,'confirmed'|'eyeArea'>}[];
 use:Context['use']; area:UseArea; aerosol?:boolean; mercury?:MercuryEvidence;
};
const miNames=new Set(['METHYLISOTHIAZOLINONE','2682-20-4','2-METHYL-2H-ISOTHIAZOL-3-ONE']);
const mciNames=new Set(['METHYLCHLOROISOTHIAZOLINONE','26172-55-4']);
const mixtureNames=new Set([
 'METHYLCHLOROISOTHIAZOLINONE/METHYLISOTHIAZOLINONE',
 'METHYLISOTHIAZOLINONE/METHYLCHLOROISOTHIAZOLINONE',
 'METHYLCHLOROISOTHIAZOLINONE (AND) METHYLISOTHIAZOLINONE',
 '55965-84-9',
]);

const annexIIEntries=new Map([
 ['VINYL CHLORIDE','334'],['VINYL CHLORIDE MONOMER','334'],
 ['CHLOROFORM','366'],['HEXACHLOROPHENE','371'],
 ['BUTYLPHENYL METHYLPROPIONAL','1666'],['LILIAL','1666'],['80-54-6','1666'],
]);

export function previewProductAssessment(p:ProductScreenInput,alerts:readonly SeriousAlert[]=[]){
 const eu:Finding[]=[],us:Finding[]=[];
 const confirmed=p.identityConfirmed===true&&p.ingredientsConfirmed===true;
 const ingredientNames=p.ingredients.map(item=>normalizeName(item.name));
 const mixtureLead=ingredientNames.some(name=>mixtureNames.has(name))||
  (ingredientNames.some(name=>miNames.has(name))&&ingredientNames.some(name=>mciNames.has(name)));
 if(mixtureLead){
  eu.push({
   id:'EU-annex-V-mixture-review',kind:'gap',confirmed:false,jurisdiction:'EU',effective:true,
   sourceUrl:'https://eur-lex.europa.eu/eli/reg/2014/1003/oj',
   reference:'Annex V entries 39 and 57; verify mixture identity, 3:1 ratio, total concentration, rinse-off use and absence of separately added MI',
  });
 }
 for(const [i,item] of p.ingredients.entries()){
  for(const jurisdiction of ['EU','US'] as const){
   const name=item.name.normalize('NFKC').trim().toUpperCase();
   // A co-listing or compound label needs formulation evidence before selecting entry 39 or 57.
   const mi=jurisdiction==='EU'&&miNames.has(ingredientNames[i]);
   const r=mi&&mixtureLead?undefined:regulatoryScreen(mi?'METHYLISOTHIAZOLINONE':name,{jurisdiction,use:p.use,eyeArea:p.area==='eye_lash_brow',confirmed,preservative:item.preservative,concentrationPct:item.concentrationPct});
   const out=jurisdiction==='EU'?eu:us;
   out.push(...screenDeclaredProhibitions(name,confirmed,jurisdiction).map(f=>({...f,id:f.id+'-'+i})));
   if(jurisdiction==='US')out.push(...screenConditionalUS(name,{confirmed,aerosol:p.aerosol,presence:item.presence??'unknown'}).map(f=>({...f,id:f.id+'-'+i})));
   if(jurisdiction==='US'&&item.eyeColor){
    const color=screenEyeColorUS(name,{...item.eyeColor,concentrationPct:item.eyeColor.concentrationPct??item.concentrationPct,confirmed,eyeArea:p.area==='eye_lash_brow'});
    if(color&&color.status!=='within_single_rule')out.push({id:'US-eye-color-'+i+'-'+color.reason,kind:color.status,confirmed:color.status==='violation',jurisdiction:'US',sourceUrl:color.sourceUrl,reference:color.reference,effective:true});
   }
   if(jurisdiction==='EU'&&isSilverNitrate(name)){
    const concentration=item.concentrationPct??item.eyeColor?.concentrationPct;
    const exceedsLimit=concentration!==undefined&&Number.isFinite(concentration)&&concentration>4&&concentration<=100;
    const restrictedUseBreached=item.eyeColor?.eyebrowOrLashDye===false;
    const violation=confirmed&&(exceedsLimit||restrictedUseBreached);
    out.push({
     id:'EU-annex-III-48-'+i,kind:violation?'violation':'gap',confirmed:violation,jurisdiction:'EU',
     sourceUrl:'https://echa.europa.eu/cosmetics-restricted-substances/-/legislationlist/details/EU-COSM_PROD-ANX_III_RESTRIC-100.028.958-VSK-010398',
     reference:'Regulation (EC) No 1223/2009, Annex III entry 48; verify use, concentration and labeling',effective:true,
    });
   }
   // Annex II entries verified against consolidated 2026-05-18 text.
   // Article 17: do not infer intentional addition from residual or unknown evidence.
   if(jurisdiction==='EU'){
    const entry=annexIIEntries.get(ingredientNames[i]);
    if(entry){
     const established=confirmed&&item.presence==='declared';
     out.push({id:'EU-annex-II-'+entry+'-'+i,kind:established?'violation':'gap',confirmed:established,jurisdiction:'EU',sourceUrl:entry==='1666'?'https://eur-lex.europa.eu/eli/reg/2021/1902/oj':'https://eur-lex.europa.eu/eli/reg/2009/1223/2026-05-18/eng',reference:'Annex II entry '+entry+'; Article 17 trace exception',effective:true});
    }
   }
   // Existing screening returns leads, not adjudicated legal violations.
   if(r&&(r.result==='potential_conflict'||r.result==='review_color_function_and_eye_restriction')){
    out.push({id:jurisdiction+'-review-'+i,kind:'caution',confirmed,jurisdiction,sourceUrl:r.source??'',reference:r.reference??'',effective:true});
   }else if(r&&r.result!=='within_single_limit'&&r.result!=='not_assessed'){
    out.push({id:jurisdiction+'-gap-'+i,kind:'gap',confirmed:false,jurisdiction,sourceUrl:r.source??'',reference:r.reference??'',effective:false});
   }
   // Preserve legacy typo as a review lead, never infer a legal violation from it.
   if(jurisdiction==='US'&&p.area==='eye_lash_brow'&&name==='D&C BLUE NO. 4'){
    out.push({id:'US-color-review-'+i,kind:'caution',confirmed,jurisdiction,sourceUrl:'https://www.fda.gov/cosmetics/cosmetic-ingredient-names/color-additives-permitted-use-cosmetics',reference:'FDA color additive table; verify exact identity and intended use',effective:true});
   }
  }
 }
 // Total Hg is a product-level measurement; evaluate once, not per ingredient.
 const mercury=p.mercury?screenMercuryUS({...p.mercury,confirmed:confirmed&&p.mercury.confirmed===true}):undefined;
 if(mercury&&mercury.status!=='within_single_rule')us.push({id:'US-mercury-'+mercury.reason,kind:mercury.status,confirmed:mercury.status==='violation',jurisdiction:'US',sourceUrl:mercury.sourceUrl,reference:mercury.reference,effective:true});
 // SCCS scientific advice is a caution, not a legal prohibition.
 const mercuryPreservativeNames=new Set(['THIOMERSAL','THIMEROSAL','PHENYL MERCURIC ACETATE','PHENYLMERCURIC ACETATE','PHENYL MERCURIC BROMIDE','PHENYL MERCURIC BENZOATE','PHENYL MERCURIC BORATE','PHENYL MERCURIC CHLORIDE']);
 if(p.area==='eye_lash_brow')for(const [i,item] of p.ingredients.entries()){
  if(mercuryPreservativeNames.has(item.name.normalize('NFKC').trim().toUpperCase().replace(/\s+/g,' ')))eu.push({id:'EU-scientific-mercury-'+i,kind:confirmed?'caution':'gap',confirmed,jurisdiction:'EU',sourceUrl:'https://health.ec.europa.eu/publications/sccs-scientific-advice-safety-thiomersal-cas-no-54-64-8-ec-no-200-210-4-and-phenylmercuric-salts_en',reference:'SCCS/1686/25 — scientific advice, not legal prohibition; verify concentration and use',effective:true});
 }
 const scientific=screenEyeIngredients(p.ingredients.map(x=>x.name),p.area,confirmed);
 for(const [i,f] of scientific.findings.entries()){
  eu.push({id:'EU-scientific-'+i,kind:confirmed&&p.area==='eye_lash_brow'?'caution':'gap',confirmed,jurisdiction:'EU',sourceUrl:f.source.url,reference:f.source.id,effective:true});
 }
 const evidence=(jurisdiction:'EU'|'US',findings:Finding[]):Evidence=>({jurisdiction,identityConfirmed:p.identityConfirmed===true,ingredientsConfirmed:p.ingredientsConfirmed===true,applicableChecksComplete:false,findings});
 return {...assessDualReference(evidence('EU',eu),evidence('US',us),alerts),evidence:{eu,us},scientific,mercury,coverage:'limited_preview' as const};
}
