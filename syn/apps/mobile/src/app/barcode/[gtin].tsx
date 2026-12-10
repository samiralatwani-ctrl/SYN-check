import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { startBarcode } from '../../scan/session';
import { useI18n } from '../../i18n';
import { Card, Screen } from '../../ui/Screen';
import { T } from '../../ui/T';
import { Button } from '../../ui/Button';

export default function BarcodeResult() {
  const {gtin}=useLocalSearchParams<{gtin:string}>();const {lang}=useI18n();
  const [failed,setFailed]=useState(false);const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let active=true;setFailed(false);
    startBarcode('unknown',gtin).then(s=>{if(active)router.replace({pathname:'/result/[id]',params:{id:s.id}});}).catch(()=>{if(active)setFailed(true);});
    return()=>{active=false;};
  },[gtin,attempt]);
  return <Screen><Card><T>{failed?(lang==='ar'?'تعذر الاسترجاع؛ أعد المحاولة.':'Retrieval failed; retry.'):(lang==='ar'?'جارٍ استرجاع مرجع الباركود…':'Retrieving barcode reference…')}</T>
    {failed&&<Button title={lang==='ar'?'إعادة المحاولة':'Retry'} onPress={()=>setAttempt(n=>n+1)} />}</Card></Screen>;
}
