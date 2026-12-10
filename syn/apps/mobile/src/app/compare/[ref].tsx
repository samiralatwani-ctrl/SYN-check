import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { TextInput } from 'react-native';
import { publishedReference, publishedIdentityMatches } from '@syn/scan-signals';
import { useI18n } from '../../i18n';
import { LabelCapture } from '../../ui/LabelCapture';
import { PublishedComparisonCard } from '../../ui/PublishedComparisonCard';
import { Button } from '../../ui/Button';
import { Card, Screen } from '../../ui/Screen';
import { T } from '../../ui/T';
import { usePalette } from '../../ui/theme';

export default function PublishedCompare() {
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const { lang } = useI18n();
  const palette = usePalette();
  const source = publishedReference(ref);
  const [name,setName] = useState('');
  const [text,setText] = useState('');
  const [reviewed,setReviewed] = useState(false);
  const [submitted,setSubmitted] = useState(false);
  const copy = {
    ar: { title:'صورة الملصق ← المرجع ← نتيجة المقارنة', name:'اسم المنتج كما يظهر على عبوتك', text:'قائمة المكونات كاملة كما تظهر على العبوة', confirm:'أؤكد أن الاسم والقائمة الكاملة من عبوتي', undo:'إلغاء التأكيد', compare:'قارن الآن', missing:'لا تتوفر قائمة منشورة لهذا المرجع.', manual:'أو أدخل بيانات الملصق يدوياً', hint:'صوّر جهة المكونات. ستراجع النص المستخرج قبل المقارنة؛ لا تحتاج إلى نسخ قائمة الشركة.' },
    en: { title:'Label photo → reference → comparison', name:'Product name on your pack', text:'Complete ingredient list on your pack', confirm:'Confirm the name and complete list are from my pack', undo:'Undo confirmation', compare:'Compare now', missing:'No published list for this reference.', manual:'Or enter the label manually', hint:'Photograph the ingredient side. Review extracted text before comparison; do not copy the manufacturer list.' },
    tr: { title:'Etiket fotoğrafı → referans → karşılaştırma', name:'Ambalajınızdaki ürün adı', text:'Ambalajdaki tam içerik listesi', confirm:'Ad ve tam listenin ambalajımdan olduğunu onayla', undo:'Onayı kaldır', compare:'Şimdi karşılaştır', missing:'Bu referans için yayımlanmış liste yok.', manual:'Veya etiketi elle girin', hint:'İçerik tarafını fotoğraflayın. Karşılaştırmadan önce okunan metni kontrol edin; üretici listesini kopyalamayın.' },
  }[lang];
  const reset = () => { setReviewed(false); setSubmitted(false); };
  if (!source) return <Screen><Card><T>{copy.missing}</T></Card></Screen>;
  const style = { borderColor:palette.line,borderWidth:1,borderRadius:10,padding:12,color:palette.ink,backgroundColor:palette.bg,fontSize:16 };
  return <Screen><Card><T bold>{copy.title}</T><T>{source.brand} — {source.official_name}</T><T>{copy.hint}</T><LabelCapture referenceRef={ref} /></Card>
    <Card><T bold>{copy.manual}</T><T>{copy.name}</T>
      <TextInput accessibilityLabel={copy.name} value={name} onChangeText={value=>{setName(value);reset();}} style={style} />
      <T>{copy.text}</T><TextInput accessibilityLabel={copy.text} multiline value={text} onChangeText={value=>{setText(value);reset();}} style={{...style,minHeight:130}} />
      <Button title={reviewed?copy.undo:copy.confirm} variant="ghost" disabled={!name.trim()||!text.trim()} onPress={()=>{setReviewed(v=>!v);setSubmitted(false);}} />
      <Button title={copy.compare} disabled={!reviewed} onPress={()=>setSubmitted(true)} />
    </Card>
    {submitted && <PublishedComparisonCard externalRef={ref} identityConfirmed={publishedIdentityMatches(ref,name)} listConfirmed={reviewed} text={text} />}
  </Screen>;
}
