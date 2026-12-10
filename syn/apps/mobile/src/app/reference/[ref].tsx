import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { publishedReference, type Reference } from '@syn/scan-signals';
import { repo } from '../../data/repo';
import { useI18n } from '../../i18n';
import { retrievedIdentity } from '../../scan/referencePresentation';
import { Button } from '../../ui/Button';
import { Card, Screen } from '../../ui/Screen';
import { T } from '../../ui/T';

/** Reference retrieval is separate from assessment of a physical scanned pack. */
export default function ReferenceDetail() {
  const { ref } = useLocalSearchParams<{ ref: string }>();
  const { lang } = useI18n();
  const [reference, setReference] = useState<Reference | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const copy = {
    ar: { loading: 'جارٍ استرجاع المرجع…', error: 'تعذّر استرجاع المرجع.', retry: 'إعادة المحاولة', missing: 'لا توجد هوية مرجعية موثّقة لهذا المعرّف.', scope: 'نطاق المرجع', category: 'الفئة', variants: 'متغيرات العبوة المسجلة', limited: 'هذه بطاقة مرجعية وليست نتيجة فحص عبوة. لا تتاح مقارنة التركيبة دون مرجع تركيبة معتمد ومتغير مطابق.' },
    en: { loading: 'Retrieving reference…', error: 'Reference retrieval failed.', retry: 'Retry', missing: 'No documented identity for this identifier.', scope: 'Reference scope', category: 'Category', variants: 'Recorded pack variants', limited: 'This is a reference profile, not a pack assessment. Formula comparison requires an approved formula and matching variant.' },
    tr: { loading: 'Referans getiriliyor…', error: 'Referans getirilemedi.', retry: 'Tekrar dene', missing: 'Bu kimlik için belgelenmiş ürün bulunamadı.', scope: 'Referans kapsamı', category: 'Kategori', variants: 'Kayıtlı ambalaj çeşitleri', limited: 'Bu bir referans kartıdır; ambalaj değerlendirmesi değildir. Formül karşılaştırması onaylı formül ve eşleşen çeşit gerektirir.' },
  }[lang];
  useEffect(() => {
    let active = true;
    setState('loading'); setReference(null);
    repo.productReference(ref).then(value => {
      if (active) { setReference(value); setState('ready'); }
    }).catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [ref, attempt]);
  const identity = retrievedIdentity(reference?.product, lang);
  return <Screen><Card>
    {state === 'loading' && <T>{copy.loading}</T>}
    {state === 'error' && <><T>{copy.error}</T><Button title={copy.retry} onPress={() => setAttempt(n => n + 1)} /></>}
    {state === 'ready' && !identity && <T>{copy.missing}</T>}
    {state === 'ready' && identity && <>
      <T bold>{identity.official_name ?? identity.external_ref}</T>
      <T>{identity.brand} · {identity.external_ref}</T>
      <T>{copy.scope}: {identity.status}</T>
      <T>{copy.category}: {identity.category ?? identity.regulatory_class}</T>
      <T>{copy.variants}: {reference?.variants.length ?? 0}</T>
      <T>{identity.explanation}</T><T>{copy.limited}</T>
      {publishedReference(ref) && <Button title={lang === 'ar' ? 'صوّر المكونات وقارن بالمرجع' : lang === 'tr' ? 'İçerikleri fotoğraflayıp karşılaştır' : 'Photograph ingredients and compare'} onPress={() => router.push({ pathname: '/compare/[ref]', params: { ref } })} />}
      {identity.sources.map(source => <T key={source.url} accessibilityRole="link" onPress={() => Linking.openURL(source.url)}>{source.title ?? source.url}</T>)}
    </>}
  </Card></Screen>;
}
