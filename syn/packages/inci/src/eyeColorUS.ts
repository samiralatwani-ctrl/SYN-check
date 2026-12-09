/** Limited FDA eye-area color additive screen. No inference from ingredient presence alone. */
export type EyeColorEvidence={confirmed:boolean;eyeArea?:boolean;colorFunction?:boolean;professionalOnly?:boolean;eyebrowOrLashDye?:boolean;viscousGel?:boolean;viscosityPaSAtNormalConditions?:number;immediateRemoval?:boolean;distributedToConsumers?:boolean;concentrationPct?:number;minimumAge?:number;applicationSeconds?:number;directConsumerSale?:boolean};
const excluded:Record<string,string>={'HENNA':'73.2190','GUAIAZULENE':'73.2180','GUAI AZULENE':'73.2180','D&C BLUE NO. 4':'74.2104','D&C BROWN NO. 1':'74.2151','FD&C GREEN NO. 3':'74.2203','D&C GREEN NO. 6':'74.2206','D&C ORANGE NO. 4':'74.2254','D&C RED NO. 6':'74.2306','D&C RED NO. 7':'74.2307','D&C VIOLET NO. 2':'74.2602','FD&C YELLOW NO. 6':'74.2706'};
export function isSilverNitrate(name:string){
 const n=name.normalize('NFKC').trim().toUpperCase().replace(/\s+/g,' ');
 return n==='SILVER NITRATE'||n==='7761-88-8'||n==='SILVER (I) NITRATE';
}

export function screenEyeColorUS(name:string,e:EyeColorEvidence){
 const n=name.normalize('NFKC').trim().toUpperCase().replace(/\s+/g,' ');
 const silverNitrate=isSilverNitrate(n);
 const section=silverNitrate?'73.2550':Object.prototype.hasOwnProperty.call(excluded,n)?excluded[n]:undefined;
 if(!section)return undefined;
 const result=(status:'violation'|'gap'|'within_single_rule',reason:string)=>({status,reason,reference:'21 CFR '+section,sourceUrl:'https://www.ecfr.gov/current/title-21/section-'+section});
 if(e.confirmed!==true||e.eyeArea!==true||e.colorFunction!==true)return result('gap','identity_use_and_function_required');
 if(!silverNitrate)return result('violation','not_permitted_in_eye_area');
 const concentration=e.concentrationPct;
 const age=e.minimumAge;
 const seconds=e.applicationSeconds;
 const viscosity=e.viscosityPaSAtNormalConditions;
 const exceedsConcentration=concentration!==undefined&&Number.isFinite(concentration)&&concentration>4&&concentration<=100;
 const underMinimumAge=age!==undefined&&Number.isFinite(age)&&age>=0&&age<16;
 const exceedsDuration=seconds!==undefined&&Number.isFinite(seconds)&&seconds>60;
 const outsideViscosityRange=viscosity!==undefined&&Number.isFinite(viscosity)&&viscosity>=0&&(viscosity<120||viscosity>180);
 if(e.professionalOnly===false||e.eyebrowOrLashDye===false||e.directConsumerSale===true||
    e.distributedToConsumers===true||e.immediateRemoval===false||
    exceedsConcentration||underMinimumAge||exceedsDuration||outsideViscosityRange){
  return result('violation','silver_nitrate_use_restriction');
 }
 return result('gap','additional_identity_purity_labeling_and_use_conditions_require_review');
}
