/** SCAF-4: evidence-gated screening; not certification or an authenticity guarantee. */
export type Jurisdiction='IQ'|'EU'|'US'|'unknown';
export type Finding={id:string; kind:'violation'|'caution'|'gap'; confirmed:boolean; jurisdiction:Jurisdiction; sourceUrl:string; reference:string; effective:boolean};
export type Evidence={jurisdiction:Jurisdiction; identityConfirmed:boolean; ingredientsConfirmed:boolean; applicableChecksComplete:boolean; findings:readonly Finding[]};
export type Level='compliant'|'caution'|'non_compliant'|'unverified';
export function assessScaf4(e:Evidence):{level:Level; reasonIds:string[]; authenticity:'not_assessed'; scope:'screening_only'}{
 const documented=(f:Finding)=>f.confirmed===true&&f.effective===true&&/^https:\/\//.test(f.sourceUrl)&&!!f.reference.trim()&&!!f.id.trim();
 const violations=e.findings.filter(f=>f.kind==='violation'&&documented(f)&&e.identityConfirmed===true&&e.ingredientsConfirmed===true&&e.jurisdiction!=='unknown'&&f.jurisdiction===e.jurisdiction);
 const warnings=e.findings.filter(f=>f.kind==='caution'&&documented(f));
 const gaps=e.findings.filter(f=>f.kind==='gap'||!documented(f)||f.kind==='violation'&&!violations.includes(f));
 const missing=[...(!e.identityConfirmed?['identity_missing']:[]),...(!e.ingredientsConfirmed?['ingredients_missing']:[]),...(!e.applicableChecksComplete?['checks_incomplete']:[]),...(e.jurisdiction==='unknown'?['jurisdiction_unknown']:[])];
 const level:Level=violations.length?'non_compliant':warnings.length?'caution':gaps.length||missing.length?'unverified':'compliant';
 return {level,reasonIds:[...new Set([...violations,...warnings,...gaps].map(f=>f.id).concat(missing))],authenticity:'not_assessed',scope:'screening_only'};
}
