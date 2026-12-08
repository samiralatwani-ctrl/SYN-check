/** Minimal opt-in history format: no photos, OCR, account data or cached verdicts.
 * A restored barcode must be evaluated against current references.
 */
export type HistoryEntry={gtin14:string;scannedAt:string};
export function normalizeHistory(input:unknown):HistoryEntry[]{
 if(!Array.isArray(input))return [];
 const rows:HistoryEntry[]=[];
 for(const x of input){
  if(!x||typeof x!=='object'||typeof x.gtin14!=='string'||!/^\d{14}$/.test(x.gtin14)||typeof x.scannedAt!=='string')continue;
  const date=Date.parse(x.scannedAt);
  if(!Number.isFinite(date)||date<0)continue;
  const digits=x.gtin14.split('').map(Number);
  const sum=digits.slice(0,13).reduce((s,n,i)=>s+n*(i%2===0?3:1),0);
  if((10-sum%10)%10!==digits[13])continue;
  rows.push({gtin14:x.gtin14,scannedAt:new Date(date).toISOString()});
 }
 return rows.sort((a,b)=>b.scannedAt.localeCompare(a.scannedAt)).filter((x,i,a)=>a.findIndex(y=>y.gtin14===x.gtin14)===i).slice(0,50);
}
