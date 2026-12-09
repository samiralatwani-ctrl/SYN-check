/** Limited reference checks, not a product compliance determination. */
export type Context = {jurisdiction:'EU'|'US'|'IQ'|'unknown'; use:'rinse_off'|'leave_on'|'unknown'; eyeArea?:boolean; confirmed:boolean; preservative?:boolean; concentrationPct?:number};
const MI='METHYLISOTHIAZOLINONE';
const source='https://eur-lex.europa.eu/eli/reg/2017/1224/oj';
const fda='https://www.fda.gov/cosmetics/cosmetic-ingredient-names/color-additives-permitted-use-cosmetics';
const eyeExcluded=new Set(['HENNA','GUAI AZULENE','GUAIAZULENE','FD&C BLUE NO. 4']);
export function regulatoryScreen(ingredient:string,c:Context){
  const name=ingredient.normalize('NFKC').trim().toUpperCase();
  if(c.jurisdiction==='EU'&&name===MI){
    const pct=c.concentrationPct;
    const valid=typeof pct==='number'&&Number.isFinite(pct)&&pct>=0&&pct<=100;
    const result=!c.confirmed?'confirm_label':c.preservative!==true?'verify_function_and_mixture':c.use==='leave_on'?'potential_conflict':c.use!=='rinse_off'?'missing_use':!valid?'missing_concentration':pct>0.0015?'potential_conflict':'within_single_limit';
    return {result,source,reference:'Annex V entry 57',limitPct:0.0015,overallCompliance:'not_assessed',note:'Mixture entry 39 and all other conditions require independent review.'};
  }
  if(c.jurisdiction==='US'&&c.eyeArea===true&&eyeExcluded.has(name)){
    return {result:c.confirmed?'review_color_function_and_eye_restriction':'confirm_label',source:fda,reference:'FDA eye area color additives table',overallCompliance:'not_assessed'};
  }
  return {result:'not_assessed',overallCompliance:'not_assessed'};
}
