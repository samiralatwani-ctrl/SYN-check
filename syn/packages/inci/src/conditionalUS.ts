import type {Finding} from './scaf4';
export type ConditionalContext={confirmed:boolean; aerosol?:boolean; presence:'declared'|'residual'|'unknown'};
/** Limited reviewed US rules. A missing condition never establishes a violation or compliance. */
export function screenConditionalUS(name:string,c:ConditionalContext):Finding[]{
 const n=name.normalize('NFKC').trim().toUpperCase().replace(/\s+/g,' ');
 const vinyl=n==='VINYL CHLORIDE', chloroform=n==='CHLOROFORM';
 if(!vinyl&&!chloroform)return [];
 const section=vinyl?'700.14':'700.18';
 const violation=c.confirmed&&c.presence==='declared'&&(!vinyl||c.aerosol===true);
 return [{id:'US-conditional-'+section,kind:violation?'violation':'gap',confirmed:violation,jurisdiction:'US',effective:true,sourceUrl:'https://www.govinfo.gov/content/pkg/CFR-2025-title21-vol7/xhtml/CFR-2025-title21-vol7-part700.html',reference:'21 CFR '+section}];
}
