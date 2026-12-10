import { useState } from 'react';
import { Linking } from 'react-native';
import { assessConfirmedCosmetic, assessReferenceFormula, assessPublishedReference, type selectReferenceFormula, type CosmeticScreenContext, type publishedReference } from '@syn/scan-signals';
import { useI18n } from '../i18n';
import { Card } from './Screen';
import { T } from './T';
import { Button } from './Button';
import { usePalette } from './theme';

const words = {
 ar:{title:'تقييم المكونات التنظيمي — تجريبي',overall:'حالة مراجعة المكونات',eu:'المرجعية الأوروبية EU',us:'المرجعية الأمريكية FDA',compliant:'مطابق ضمن نطاق الفحص',caution:'تحذير',non_compliant:'غير مطابق',unverified:'المراجعة غير مكتملة',limited:'التغطية التنظيمية غير مكتملة؛ لا يمثل هذا الفحص شهادة مطابقة أو إثبات أصالة.',area:'منطقة الاستخدام',use:'طريقة الاستخدام',unknown:'غير محددة',eye:'العيون والرموش والحواجب',other:'مناطق أخرى',rinse:'يُشطف بعد الاستخدام',leave:'يبقى على البشرة',missing:'يلزم تأكيد قائمة المكونات الكاملة من العبوة.',optional:'مكونات محتملة (غير مؤكدة):',review:'قيد المراجعة',danger:'لا تستخدم المنتج: تنبيه صحي جسيم مثبت.'},
 en:{title:'Ingredient regulatory screening — preview',overall:'Ingredient review status',eu:'European reference EU',us:'US reference FDA',compliant:'Compliant within checked scope',caution:'Caution',non_compliant:'Non-compliant',unverified:'Review incomplete',limited:'Regulatory coverage is incomplete. This is not certification or proof of authenticity.',area:'Application area',use:'Product use',unknown:'Unknown',eye:'Eyes, lashes and brows',other:'Other areas',rinse:'Rinse-off',leave:'Leave-on',missing:'Confirm the complete ingredient list from the pack.',optional:'Possible ingredients (unconfirmed):',review:'Review required',danger:'Do not use: confirmed serious health alert.'},
 tr:{title:'İçerik mevzuat taraması — önizleme',overall:'İçerik inceleme durumu',eu:'Avrupa referansı AB',us:'ABD referansı FDA',compliant:'İncelenen kapsamda uygun',caution:'Uyarı',non_compliant:'Uygun değil',unverified:'İnceleme eksik',limited:'Mevzuat kapsamı eksiktir. Bu bir uygunluk belgesi veya orijinallik kanıtı değildir.',area:'Uygulama alanı',use:'Kullanım şekli',unknown:'Belirsiz',eye:'Göz, kirpik ve kaş',other:'Diğer alanlar',rinse:'Durulanan',leave:'Durulanmayan',missing:'Ambalajdaki tam içerik listesini onaylayın.',optional:'Olası içerikler (doğrulanmamış):',review:'İnceleme gerekli',danger:'Kullanmayın: doğrulanmış ciddi sağlık uyarısı.'},
};
const symbols={compliant:'✓',caution:'!',non_compliant:'✕',unverified:'?'} as const;
export function CosmeticAssessmentCard({text,identityConfirmed,formula,publishedList,context,onContextChange}:{text?:string;identityConfirmed:boolean;formula?:ReturnType<typeof selectReferenceFormula>;publishedList?:ReturnType<typeof publishedReference>;context?:CosmeticScreenContext;onContextChange?:(context:CosmeticScreenContext)=>void}){
 const {lang}=useI18n(), p=usePalette(), w=words[lang];
 const [localArea,setArea]=useState<CosmeticScreenContext['area']>('unknown');
 const [localUse,setUse]=useState<CosmeticScreenContext['use']>('unknown');
 const area=context?.area??localArea,use=context?.use??localUse;
 const changeArea=(value:CosmeticScreenContext['area'])=>{setArea(value);onContextChange?.({area:value,use});};
 const changeUse=(value:CosmeticScreenContext['use'])=>{setUse(value);onContextChange?.({area,use:value});};
 const r=assessConfirmedCosmetic({text,identityConfirmed,context:{area,use}});
 const reference = !text && identityConfirmed && formula ? assessReferenceFormula(formula,{area,use}) : undefined;
 const published = !text && identityConfirmed && publishedList ? assessPublishedReference(publishedList.external_ref,true,{area,use}) : undefined;
 const shown = reference ?? published ?? r;
 const basis = {ar:'تقييم التركيبة المرجعية المنشورة فقط؛ لم يتم تأكيد تركيبة العبوة الممسوحة.',en:'Published reference formula only; scanned pack formula is not confirmed.',tr:'Yalnızca yayımlanmış referans formül; taranan ambalajın formülü doğrulanmadı.'}[lang];
 const color=(level:typeof r.level)=>level==='compliant'?p.brand:level==='non_compliant'?p.danger:level==='caution'?p.bannerInk:p.muted;
 const findings=[...shown.evidence.eu,...shown.evidence.us];
 return <Card>
   <T bold>{w.title}</T>
   {published&&publishedList&&<><T bold>{lang==='ar'?'مكونات مرجع الشركة — متاحة دون تصوير عبوتك':lang==='tr'?'Üreticinin referans içerikleri':'Manufacturer reference ingredients — no pack photo required'}</T><T>{publishedList.raw_text}</T><T accessibilityRole="link" onPress={()=>Linking.openURL(publishedList.source_url)}>{publishedList.source_as_of.slice(0,10)} · {publishedList.source_url}</T><T muted>{basis}</T></>}
   {reference&&formula&&<><T bold>{basis}</T><T muted>{formula.names.join(', ')}</T><T onPress={()=>{void Linking.openURL(formula.sourceUrl).catch(()=>{});}}>{formula.sourceDate} · {formula.sourceUrl}</T></>}
   <T bold style={{color:color(shown.level),fontSize:18}}>{w.overall}: {symbols[shown.level]} {w[shown.level]}</T>
   <T bold style={{color:color(shown.eu.level)}}>{w.eu}: {symbols[shown.eu.level]} {w[shown.eu.level]}</T>
   <T bold style={{color:color(shown.us.level)}}>{w.us}: {symbols[shown.us.level]} {w[shown.us.level]}</T>
   <T muted>{w.limited}</T>
   {!r.ingredientsConfirmed&&!published&&!reference&&<T>{w.missing}</T>}
   {(r.ingredientsConfirmed||!!reference||!!published)&&<>
     <T bold>{w.area}</T>
     <Button title={w.unknown} variant={area==='unknown'?'primary':'ghost'} onPress={()=>changeArea('unknown')}/>
     <Button title={w.eye} variant={area==='eye_lash_brow'?'primary':'ghost'} onPress={()=>changeArea('eye_lash_brow')}/>
     <Button title={w.other} variant={area==='other'?'primary':'ghost'} onPress={()=>changeArea('other')}/>
     <T bold>{w.use}</T>
     <Button title={w.unknown} variant={use==='unknown'?'primary':'ghost'} onPress={()=>changeUse('unknown')}/>
     <Button title={w.rinse} variant={use==='rinse_off'?'primary':'ghost'} onPress={()=>changeUse('rinse_off')}/>
     <Button title={w.leave} variant={use==='leave_on'?'primary':'ghost'} onPress={()=>changeUse('leave_on')}/>
   </>}
   {r.possibleIngredients.length>0&&<T muted>{w.optional} {r.possibleIngredients.join(', ')}</T>}
   {findings.map(f=><T key={f.id} onPress={f.sourceUrl.startsWith('https://')?()=>{void Linking.openURL(f.sourceUrl).catch(()=>{});}:undefined}>{w.review} — {f.jurisdiction}: {f.reference}</T>)}
   {r.doNotUse&&<T bold style={{color:p.danger}}>{w.danger}</T>}
 </Card>;
}
