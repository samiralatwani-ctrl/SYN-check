import type {Finding} from './scaf4';
/** Narrow seed: explicitly declared ingredients only; never infer trace contamination. */
const rules=[
 {names:['BITHIONOL'],cas:'97-18-7',eu:'Annex II entry 352',us:'700.11'},
 {names:['METHYLENE CHLORIDE','DICHLOROMETHANE'],cas:'75-09-2',eu:'Annex II; Regulation (EU) 2019/831',us:'700.19'},
] as const;
export function screenDeclaredProhibitions(name:string,confirmed:boolean,jurisdiction:'EU'|'US'):Finding[]{
 const normalized=name.normalize('NFKC').trim().toUpperCase().replace(/\s+/g,' ');
 const rule=rules.find(r=>(r.names as readonly string[]).includes(normalized));
 if(!rule)return [];
 return [{id:jurisdiction+'-declared-'+rule.cas,kind:confirmed?'violation':'gap',confirmed,jurisdiction,effective:true,
 sourceUrl:jurisdiction==='EU'?(rule.cas==='75-09-2'?'https://eur-lex.europa.eu/eli/reg/2019/831/oj':'https://eur-lex.europa.eu/eli/reg/2009/1223/oj'):'https://www.ecfr.gov/current/title-21/section-'+rule.us,
 reference:jurisdiction==='EU'?rule.eu:'21 CFR '+rule.us}];
}
