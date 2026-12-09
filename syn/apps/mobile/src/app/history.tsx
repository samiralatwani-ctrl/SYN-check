import {useRef,useState,useCallback} from 'react';
import {router,useFocusEffect} from 'expo-router';
import {View} from 'react-native';
import {useI18n} from '../i18n';
import {readHistorySnapshot,setHistoryEnabled,clearHistory} from '../scan/historyStore';
import type {HistoryEntry} from '../scan/historyFormat';
import {startBarcode} from '../scan/session';
import {Button} from '../ui/Button';
import {Card,Screen} from '../ui/Screen';
import {T} from '../ui/T';
import {usePalette} from '../ui/theme';
export default function History(){
 const {lang}=useI18n();const p=usePalette();
 const c={ar:{title:'سجل الفحوصات',body:'اختياري: يحفظ الباركود والتاريخ محلياً دون الصور أو الأحكام السابقة. إعادة الفحص تستخدم المراجع المتاحة حالياً.',enable:'تفعيل السجل',disable:'تعطيل السجل ومسحه',clear:'مسح السجل',confirm:'تأكيد المسح',cancel:'إلغاء',empty:'لا توجد فحوصات محفوظة.',off:'السجل غير مفعّل.',retry:'إعادة التقييم',error:'تعذر تنفيذ العملية. أعد المحاولة.',refresh:'تحديث السجل',retryAction:'إعادة محاولة العملية'},en:{title:'Scan history',body:'Optional: stores barcode and date locally, not photos or old verdicts. Rescans use currently available references.',enable:'Enable history',disable:'Disable and clear history',clear:'Clear history',confirm:'Confirm clearing',cancel:'Cancel',empty:'No saved scans.',off:'History is disabled.',retry:'Re-evaluate',error:'Operation failed. Try again.',refresh:'Refresh history',retryAction:'Retry operation'},tr:{title:'Tarama geçmişi',body:'İsteğe bağlı: barkod ve tarih cihazda saklanır; fotoğraflar ve eski sonuçlar saklanmaz.',enable:'Geçmişi etkinleştir',disable:'Geçmişi kapat ve sil',clear:'Geçmişi sil',confirm:'Silmeyi onayla',cancel:'İptal',empty:'Kayıt yok.',off:'Geçmiş kapalı.',retry:'Yeniden değerlendir',error:'İşlem başarısız. Tekrar deneyin.',refresh:'Yenile',retryAction:'İşlemi yeniden dene'}}[lang];
 const [enabled,setEnabled]=useState(false),[rows,setRows]=useState<HistoryEntry[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(false),[confirm,setConfirm]=useState<'clear'|'disable'|null>(null);
 const [checking,setChecking]=useState<string|null>(null);
 const [failedScan,setFailedScan]=useState<string|null>(null);
 const lock=useRef(false);
 const failedAction=useRef<(()=>Promise<void>)|undefined>(undefined);
 const run=useCallback(async(action?:()=>Promise<void>)=>{
  if(lock.current)return;
  lock.current=true;
  setBusy(true);
  setError(false);
  setFailedScan(null);
  try{
   // Revoking consent can succeed even if deleting the entries fails.
   if(action){
    failedAction.current=undefined;
    try{await action();}catch{failedAction.current=action;setError(true);}
   }
   const snapshot=await readHistorySnapshot();
   setEnabled(snapshot.enabled);
   setRows(snapshot.rows);
   if(failedAction.current)setError(true);
  }catch{
   setRows([]);
   setError(true);
  }finally{
   lock.current=false;
   setBusy(false);
  }
 },[]);
 useFocusEffect(useCallback(()=>{void run();},[run]));
 const rescan=async(row:HistoryEntry)=>{
  if(lock.current)return;
  lock.current=true;
  setChecking(row.gtin14);
  setFailedScan(null);
  try{
   const s=await startBarcode('unknown',row.gtin14);
   router.push({pathname:'/result/[id]',params:{id:s.id}});
  }catch{
   setFailedScan(row.gtin14);
  }finally{
   lock.current=false;
   setChecking(null);
  }
 };
 const blocked=busy||checking!==null;

 return <Screen><Card><T bold style={{fontSize:20}}>{c.title}</T><T muted>{c.body}</T><Button title={enabled?c.disable:c.enable} busy={busy} disabled={blocked} onPress={()=>enabled?setConfirm('disable'):void run(()=>setHistoryEnabled(true))}/>{enabled&&<Button title={c.clear} variant="ghost" disabled={blocked||!rows.length} onPress={()=>setConfirm('clear')}/>}
 {confirm&&<View style={{gap:8}}><T>{confirm==='disable'?c.disable:c.clear}?</T><Button title={c.confirm} disabled={blocked} onPress={()=>{const action=confirm;setConfirm(null);void run(()=>action==='disable'?setHistoryEnabled(false):clearHistory());}}/><Button title={c.cancel} variant="ghost" onPress={()=>setConfirm(null)}/></View>}
 {error&&<View accessibilityRole="alert"><T style={{color:p.danger}}>{c.error}</T><Button title={failedAction.current?c.retryAction:c.refresh} variant="ghost" disabled={blocked} onPress={()=>void run(failedAction.current)}/></View>}</Card>
 {!busy&&(!enabled||rows.length===0)&&<Card><T>{enabled?c.empty:c.off}</T></Card>}
 {enabled&&rows.map(row=><Card key={row.gtin14}><T bold style={{fontSize:18}}>{row.gtin14}</T><T muted>{new Date(row.scannedAt).toLocaleString()}</T>{failedScan===row.gtin14&&<View accessibilityRole="alert"><T style={{color:p.danger}}>{c.error}</T></View>}<Button title={c.retry} busy={checking===row.gtin14} disabled={blocked} onPress={()=>void rescan(row)}/></Card>)}</Screen>;
}
