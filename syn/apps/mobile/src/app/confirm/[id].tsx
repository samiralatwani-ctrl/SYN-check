import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, TextInput, View } from 'react-native';
import type { ConfirmableField } from '@syn/scan-signals';
import { MIN_CONFIDENCE } from '@syn/label-extraction';
import { useI18n } from '../../i18n';
import { confirmLabel, getSession } from '../../scan/session';
import { Button } from '../../ui/Button';
import { Card, Screen } from '../../ui/Screen';
import { T } from '../../ui/T';
import { usePalette } from '../../ui/theme';

const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/;

export default function ConfirmLabel() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang } = useI18n();
  const p = usePalette();
  const s = getSession(id);
  const f = s?.label?.extraction.fields;
  const initial = (k: ConfirmableField): string => {
    if (!f) return '';
    if (k === 'product_name') return f.product_name.value ?? '';
    if (k === 'batch') return f.batch.value ?? '';
    const d = k === 'manufacture_date' ? f.manufacture_date : f.expiry_date;
    return d.value?.iso ?? '';
  };
  const keys: ConfirmableField[] = ['product_name', 'batch', 'manufacture_date', 'expiry_date'];
  const [values, setValues] = useState<Record<ConfirmableField, string>>(
    () => Object.fromEntries(keys.map((k) => [k, s?.labelConfirmed ? (s.confirmed[k]?.value ?? '') : initial(k)])) as Record<ConfirmableField, string>);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [submitError, setSubmitError] = useState(false);
  const [ingredientText, setIngredientText] = useState(() => s?.confirmedIngredientText ?? s?.label?.extraction.ingredients.raw_text ?? '');
  const [ingredientsReviewed, setIngredientsReviewed] = useState(() => !!s?.labelConfirmed && !!s.confirmedIngredientText?.trim());
  const copy = {
    ar: { title: 'مراجعة قائمة المكونات', body: 'قارن القائمة كاملة مع العبوة وصححها. إذا كانت ناقصة، لا تؤكدها.', confirm: 'أؤكد مطابقة القائمة الكاملة للعبوة', undo: 'إلغاء تأكيد القائمة', placeholder: 'المكونات كما تظهر على العبوة' },
    en: { title: 'Review ingredients', body: 'Compare the complete list with the pack and correct it. Do not confirm an incomplete list.', confirm: 'Confirm the complete list matches the pack', undo: 'Undo ingredient confirmation', placeholder: 'Ingredients as printed on the pack' },
    tr: { title: 'İçindekileri kontrol edin', body: 'Tam listeyi ambalajla karşılaştırıp düzeltin. Eksik listeyi onaylamayın.', confirm: 'Tam listenin ambalajla eşleştiğini onayla', undo: 'İçindekiler onayını kaldır', placeholder: 'Ambalajdaki içindekiler' },
  }[lang];
  const recovery = {ar:{missing:'جلسة الفحص غير متاحة. ابدأ فحصاً جديداً.',home:'العودة إلى الفحص',error:'تعذر حفظ التأكيد. تعديلاتك ما زالت موجودة؛ أعد المحاولة.',reset:'استعادة النص المستخرج',saving:'جارٍ حفظ التأكيد…'},en:{missing:'Scan session unavailable. Start a new scan.',home:'Return to scan',error:'Confirmation failed. Your edits are retained; try again.',reset:'Restore extracted text',saving:'Saving confirmation…'},tr:{missing:'Tarama oturumu bulunamadı. Yeni tarama başlatın.',home:'Taramaya dön',error:'Onay başarısız. Düzenlemeleriniz korunuyor; tekrar deneyin.',reset:'Okunan metni geri yükle',saving:'Onay kaydediliyor…'}}[lang];
  if (!s || !f) return <Screen><Card><T>{recovery.missing}</T><Button title={recovery.home} onPress={()=>router.replace('/')} /></Card></Screen>;

  const meta: Record<ConfirmableField, { label: string; conf: number; ambiguous?: { index: number; candidates: string[] }[] }> = {
    product_name: { label: t.label.productName, conf: f.product_name.confidence },
    batch: { label: t.label.batch, conf: f.batch.confidence, ambiguous: f.batch.ambiguous_characters },
    manufacture_date: { label: t.label.mfg, conf: f.manufacture_date.confidence },
    expiry_date: { label: t.label.exp, conf: f.expiry_date.confidence },
  };
  const datesValid = (['manufacture_date', 'expiry_date'] as const).every((k) => !values[k] || DATE_RE.test(values[k]));
  const issues = s.label!.extraction.image_quality.issues;

  const submit = async () => {
    if(lock.current || !datesValid)return;
    lock.current=true;
    setBusy(true);
    setSubmitError(false);
    try {
    const confirmed = Object.fromEntries(keys.filter((k) => values[k].trim()).map((k) => [k, { value: values[k].trim() }]));
    await confirmLabel(s.id, confirmed, ingredientsReviewed && ingredientText.trim() ? ingredientText.trim() : undefined);
    router.replace({ pathname: '/result/[id]', params: { id: s.id } });
    } catch { setSubmitError(true); } finally { lock.current=false; setBusy(false); }
  };

  return (
    <Screen>
      <Card>
        <T bold style={{ fontSize: 17 }}>{t.label.confirmTitle}</T>
        <T muted style={{ fontSize: 13 }}>{t.label.confirmBody}</T>
        {s.label?.photoUri ? <Image source={{ uri: s.label.photoUri }} style={{ height: 180, borderRadius: 12 }} resizeMode="contain" accessibilityIgnoresInvertColors /> : null}
        {issues.map((i) => (
          <View key={i} style={{ backgroundColor: p.banner, borderRadius: 8, padding: 8 }}>
            <T style={{ color: p.bannerInk, fontSize: 13 }}>{t.label.issues[i] ?? i}</T>
          </View>
        ))}
      </Card>
      <Card>
        {keys.map((k) => {
          const m = meta[k];
          const read = initial(k);
          const uncertain = !!read && m.conf < MIN_CONFIDENCE;
          return (
            <View key={k} style={{ gap: 4 }}>
              <T bold>{m.label}</T>
              <TextInput editable={!busy} value={values[k]} onChangeText={(v) => setValues({ ...values, [k]: v })} placeholder={t.label.notRead}
                placeholderTextColor={p.muted} autoCapitalize={k === 'batch' ? 'characters' : 'none'} accessibilityLabel={m.label}
                style={{ backgroundColor: p.bg, color: p.ink, borderColor: uncertain ? '#B54708' : p.line, borderWidth: uncertain ? 2 : 1,
                  borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 16, writingDirection: 'ltr', textAlign: 'left' }} />
              {uncertain && <T style={{ color: '#B54708', fontSize: 13 }}>{t.label.lowConfidence}</T>}
              {m.ambiguous?.map((a) => (
                <T key={a.index} style={{ color: '#B54708', fontSize: 13 }}>{t.label.ambiguous}{a.index + 1} — {'\u2066'}{a.candidates.join(' | ')}{'\u2069'}</T>
              ))}
              {(k === 'manufacture_date' || k === 'expiry_date') && values[k] && !DATE_RE.test(values[k]) &&
                <T style={{ color: p.danger, fontSize: 13 }}>{t.label.datesFormat}</T>}
            </View>
          );
        })}
      </Card>
      <Card>
        <T bold>{copy.title}</T>
        <T muted style={{ fontSize: 13 }}>{copy.body}</T>
        <TextInput editable={!busy} multiline value={ingredientText}
          onChangeText={(value) => { setIngredientText(value); setIngredientsReviewed(false); }}
          placeholder={copy.placeholder} accessibilityLabel={copy.title} placeholderTextColor={p.muted}
          style={{ minHeight: 120, backgroundColor: p.bg, color: p.ink, borderColor: p.line, borderWidth: 1, borderRadius: 10, padding: 12, textAlignVertical: 'top' }} />
        <Button title={ingredientsReviewed ? copy.undo : copy.confirm} variant="ghost"
          disabled={busy || !ingredientText.trim()} onPress={() => setIngredientsReviewed((v) => !v)} />
        <Button title={recovery.reset} variant="ghost" disabled={busy || ingredientText===(s.label?.extraction.ingredients.raw_text??'')} onPress={()=>{setIngredientText(s.label?.extraction.ingredients.raw_text??'');setIngredientsReviewed(false);}} />
        <T muted>{ingredientsReviewed ? '✓' : '—'} {copy.confirm}</T>
      </Card>
      {submitError && <View accessibilityRole="alert"><T style={{color:p.danger}}>{recovery.error}</T></View>}
      <Button title={busy?recovery.saving:t.label.confirm} busy={busy} disabled={!datesValid} onPress={submit} />
      <Button title={t.label.retake} disabled={busy} variant="ghost" onPress={() => router.back()} />
    </Screen>
  );
}
