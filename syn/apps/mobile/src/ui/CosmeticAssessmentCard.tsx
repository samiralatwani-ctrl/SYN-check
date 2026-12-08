import { useState } from 'react';
import { Linking } from 'react-native';
import { assessConfirmedCosmetic, type CosmeticScreenContext } from '@syn/scan-signals';
import { useI18n } from '../i18n';
import { Card } from './Screen';
import { T } from './T';
import { Button } from './Button';
import { usePalette } from './theme';

const words = {
 ar:{title:'تقييم المكونات التنظيمي — تجريبي',overall:'SYN-Check — النتيجة المشتركة',eu:'المرجعية الأوروبية EU',us:'المرجعية الأمريكية FDA',compliant:'مطابق ضمن نطاق الفحص',caution:'تحذير',non_compliant:'غير مطابق',unverified:'غير قابل للتحقق',limited:'التغطية التنظيمية غير مكتملة؛ لا يمثل هذا الفحص شهادة مطابقة أو إثبات أصالة.',area:'منطقة الاستخدام',use:'طريقة الاستخدام',unknown:'غير محددة',eye:'العيون والرموش والحواجب',other:'مناطق أخرى',rinse:'يُشطف بعد الاستخدام',leave:'يبقى على البشرة',missing:'يلزم تأكيد قائمة المكونات الكاملة من العبوة.',optional:'مكونات محتملة (غير مؤكدة):',review:'قيد المراجعة',danger:'لا تستخدم المنتج: تنبيه صحي جسيم مثبت.'},
 en:{title:'Ingredient regulatory screening — preview',overall:'SYN-Check — combined result',eu:'European reference EU',us:'US reference FDA',compliant:'Compliant within checked scope',caution:'Caution',non_compliant:'Non-compliant',unverified:'Unverified',limited:'Regulatory coverage is incomplete. This is not certification or proof of authenticity.',area:'Application area',use:'Product use',unknown:'Unknown',eye:'Eyes, lashes and brows',other:'Other areas',rinse:'Rinse-off',leave:'Leave-on',missing:'Confirm the complete ingredient list from the pack.',optional:'Possible ingredients (unconfirmed):',review:'Review required',danger:'Do not use: confirmed serious health alert.'},
 tr:{title:'İçerik mevzuat taraması — önizleme',overall:'SYN-Check — ortak sonuç',eu:'Avrupa referansı AB',us:'ABD referansı FDA',compliant:'İncelenen kapsamda uygun',caution:'Uyarı',non_compliant:'Uygun değil',unverified:'Doğrulanamadı',limited:'Mevzuat kapsamı eksiktir. Bu bir uygunluk belgesi veya orijinallik kanıtı değildir.',area:'Uygulama alanı',use:'Kullanım şekli',unknown:'Belirsiz',eye:'Göz, kirpik ve kaş',other:'Diğer alanlar',rinse:'Durulanan',leave:'Durulanmayan',missing:'Ambalajdaki tam içerik listesini onaylayın.',optional:'Olası içerikler (doğrulanmamış):',review:'İnceleme gerekli',danger:'Kullanmayın: doğrulanmış ciddi sağlık uyarısı.'},
};
const symbols={compliant:'✓',caution:'!',non_compliant:'✕',unverified:'?'} as const;
export function CosmeticAssessmentCard({text,identityConfirmed}:{text?:string;identityConfirmed:boolean}){
 const {lang}=useI18n(), p=usePalette(), w=words[lang];
 const [area,setArea]=useState<CosmeticScreenContext['area']>('unknown');
 const [use,setUse]=useState<CosmeticScreenContext['use']>('unknown');
 const r=assessConfirmedCosmetic({text,identityConfirmed,context:{area,use}});
 const color=(level:typeof r.level)=>level==='compliant'?p.brand:level==='non_compliant'?p.danger:level==='caution'?p.bannerInk:p.muted;
 const findings=[...r.evidence.eu.findings,...r.evidence.us.findings];
 return <Card>
   <T bold>{w.title}</T>
   <T bold style={{color:color(r.level),fontSize:18}}>{w.overall}: {symbols[r.level]} {w[r.level]}</T>
   <T bold style={{color:color(r.eu.level)}}>{w.eu}: {symbols[r.eu.level]} {w[r.eu.level]}</T>
   <T bold style={{color:color(r.us.level)}}>{w.us}: {symbols[r.us.level]} {w[r.us.level]}</T>
   <T muted>{w.limited}</T>
   {!r.ingredientsConfirmed&&<T>{w.missing}</T>}
   {r.ingredientsConfirmed&&<>
     <T bold>{w.area}</T>
     <Button title={w.unknown} variant={area==='unknown'?'primary':'ghost'} onPress={()=>setArea('unknown')}/>
     <Button title={w.eye} variant={area==='eye_lash_brow'?'primary':'ghost'} onPress={()=>setArea('eye_lash_brow')}/>
     <Button title={w.other} variant={area==='other'?'primary':'ghost'} onPress={()=>setArea('other')}/>
     <T bold>{w.use}</T>
     <Button title={w.unknown} variant={use==='unknown'?'primary':'ghost'} onPress={()=>setUse('unknown')}/>
     <Button title={w.rinse} variant={use==='rinse_off'?'primary':'ghost'} onPress={()=>setUse('rinse_off')}/>
     <Button title={w.leave} variant={use==='leave_on'?'primary':'ghost'} onPress={()=>setUse('leave_on')}/>
   </>}
   {r.possibleIngredients.length>0&&<T muted>{w.optional} {r.possibleIngredients.join(', ')}</T>}
   {findings.map(f=><T key={f.id} onPress={f.sourceUrl.startsWith('https://')?()=>{void Linking.openURL(f.sourceUrl).catch(()=>{});}:undefined}>{w.review} — {f.jurisdiction}: {f.reference}</T>)}
   {r.doNotUse&&<T bold style={{color:p.danger}}>{w.danger}</T>}
 </Card>;
}
