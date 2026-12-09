import AsyncStorage from '@react-native-async-storage/async-storage';
import {normalizeHistory,type HistoryEntry} from './historyFormat';
const KEY='syn-check:barcode-history:v1';
const ENABLED='syn-check:barcode-history-enabled:v1';
let queue:Promise<unknown>=Promise.resolve();
function serial<T>(work:()=>Promise<T>):Promise<T>{
 const result=queue.then(work,work);queue=result.then(()=>undefined,()=>undefined);return result;
}
export const historyEnabled=()=>serial(async()=>await AsyncStorage.getItem(ENABLED)==='true');
export const setHistoryEnabled=(enabled:boolean)=>serial(async()=>{
 if(enabled){
  // A previous disable may have revoked consent before deletion failed.
  if(await AsyncStorage.getItem(ENABLED)!=='true')await AsyncStorage.removeItem(KEY);
  await AsyncStorage.setItem(ENABLED,'true');
 }
 else {await AsyncStorage.removeItem(ENABLED);await AsyncStorage.removeItem(KEY);}
});
async function read():Promise<HistoryEntry[]>{
 const raw=await AsyncStorage.getItem(KEY);
 try{return normalizeHistory(raw?JSON.parse(raw):[]);}catch{return [];}
}
export const readHistorySnapshot=()=>serial(async()=>{
 const enabled=await AsyncStorage.getItem(ENABLED)==='true';
 return {enabled,rows:enabled?await read():[]};
});
export const listHistory=()=>serial(async()=>await AsyncStorage.getItem(ENABLED)==='true'?read():[]);
export const rememberBarcode=(entry:HistoryEntry)=>serial(async()=>{
 if(await AsyncStorage.getItem(ENABLED)!=='true')return;
 const next=normalizeHistory([entry,...await read()]);
 await AsyncStorage.setItem(KEY,JSON.stringify(next));
});
export const clearHistory=()=>serial(()=>AsyncStorage.removeItem(KEY));
