import {assessScaf4,type Evidence,type Level} from './scaf4';
/** Independent EU/US screening results; aggregate is an app policy, not a legal certificate. */
export type SeriousAlert={id:string; sourceUrl:string; reference:string; confirmed:boolean; applicableToProduct:boolean; current:boolean; kind:'recall'|'serious_health_risk'};
export function assessDualReference(eu:Evidence,us:Evidence,alerts:readonly SeriousAlert[]=[]){
 if(eu.jurisdiction!=='EU'||us.jurisdiction!=='US')throw new Error('Expected independent EU and US evidence');
 const european=assessScaf4(eu), american=assessScaf4(us);
 const a=european.level,b=american.level;
 const level:Level=a==='non_compliant'&&b==='non_compliant'?'non_compliant':a==='compliant'&&b==='compliant'?'compliant':a==='caution'||b==='caution'||a==='non_compliant'||b==='non_compliant'?'caution':'unverified';
 const seriousAlerts=alerts.filter(x=>x.confirmed===true&&x.applicableToProduct===true&&x.current===true&&!!x.id.trim()&&!!x.reference.trim()&&/^https:\/\//.test(x.sourceUrl));
 return {level,eu:european,us:american,disagreement:a!==b,doNotUse:seriousAlerts.length>0,seriousAlerts,scope:'dual_reference_screening_only' as const,authenticity:'not_assessed' as const};
}
