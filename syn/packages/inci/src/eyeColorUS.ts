/** Limited FDA eye-area color additive screen. No inference from ingredient presence alone. */
export type EyeColorEvidence={confirmed:boolean;eyeArea?:boolean;colorFunction?:boolean;professionalOnly?:boolean;eyebrowOrLashDye?:boolean;viscousGel?:boolean;concentrationPct?:number;minimumAge?:number;applicationSeconds?:number;directConsumerSale?:boolean};
const excluded:Record<string,string>={'HENNA':'73.2190','GUAIAZULENE':'73.2180','GUAI AZULENE':'73.2180','D&C BLUE NO. 4':'74.2104','D&C BROWN NO. 1':'74.2151','FD&C GREEN NO. 3':'74.2203','D&C GREEN NO. 6':'74.2206','D&C ORANGE NO. 4':'74.2254','D&C RED NO. 6':'74.2306','D&C RED NO. 7':'74.2307','D&C VIOLET NO. 2':'74.2602','FD&C YELLOW NO. 6':'74.2706'};
export function screenEyeColorUS(name:string,e:EyeColorEvidence){
 const n=name.normalize('NFKC').trim().toUpperCase().replace(/\s+/g,' ');
 const section=n==='SILVER NITRATE'?'73.2550':Object.prototype.hasOwnProperty.call(excluded,n)?excluded[n]:undefined;
 if(!section)return undefined;
 const result=(status:'violation'|'gap'|'within_single_rule',reason:string)=>({status,reason,reference:'21 CFR '+section,sourceUrl:'https://www.ecfr.gov/current/title-21/section-'+section});
 if(e.confirmed!==true||e.eyeArea!==true||e.colorFunction!==true)return result('gap','identity_use_and_function_required');
 if(n!=='SILVER NITRATE')return result('violation','not_permitted_in_eye_area');
 const c=e.concentrationPct,a=e.minimumAge,t=e.applicationSeconds;
 const valid=typeof c==='number'&&Number.isFinite(c)&&c>=0&&c<=100;
 const ageValid=typeof a==='number'&&Number.isFinite(a)&&a>=0;
 const timeValid=typeof t==='number'&&Number.isFinite(t)&&t>0;
 if(e.professionalOnly===false||e.eyebrowOrLashDye===false||e.viscousGel===false||e.directConsumerSale===true||(valid&&c!>4)||(ageValid&&a!<16)||(timeValid&&t!>60))return result('violation','silver_nitrate_use_restriction');
 return result('gap','additional_identity_purity_labeling_and_use_conditions_require_review');
}
