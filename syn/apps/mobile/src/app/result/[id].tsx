import { router, useLocalSearchParams } from 'expo-router';
import { Image, Linking, Pressable, View } from 'react-native';
import { useI18n } from '../../i18n';
import { getSession, setPurchaseChannel, setScientificContext, type PurchaseChannel } from '../../scan/session';
import { useState } from 'react';
import { LabelCapture } from '../../ui/LabelCapture';
import { Button } from '../../ui/Button';
import { ReasonRow } from '../../ui/ReasonRow';
import { Card, Screen } from '../../ui/Screen';
import { T } from '../../ui/T';
import { selectReferenceFormula, publishedIdentityMatches, publishedReference, publishedReferenceForGtin } from '@syn/scan-signals';
import { PublishedComparisonCard } from '../../ui/PublishedComparisonCard';
import { CosmeticAssessmentCard } from '../../ui/CosmeticAssessmentCard';
import { usePalette } from '../../ui/theme';
import { referencePresentation, retrievedIdentity } from '../../scan/referencePresentation';
import { decisionForSession } from '../../scan/decision';
import { ReferenceDecisionCard } from '../../ui/ReferenceDecisionCard';

export default function Result() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang } = useI18n();
  const navigation={ar:{missing:'نتيجة الفحص غير متاحة في الجلسة الحالية.',home:'العودة إلى الفحص',fresh:'بدء فحص جديد',review:'مراجعة بيانات العبوة'},en:{missing:'Scan result is unavailable in this session.',home:'Return to scan',fresh:'Start a new scan',review:'Review pack details'},tr:{missing:'Tarama sonucu bu oturumda bulunamadı.',home:'Taramaya dön',fresh:'Yeni tarama başlat',review:'Ambalaj bilgilerini incele'}}[lang];
  const p = usePalette();
  const rec = getSession(id);
  const [, refresh] = useState(0);
  const [showTechnical,setShowTechnical] = useState(false);
  const [showPackCheck,setShowPackCheck] = useState(false);
  if (!rec?.verdict || !rec.build) return <Screen><Card><T>{navigation.missing}</T><Button title={navigation.home} onPress={()=>router.replace('/')} /></Card></Screen>;
  const v = rec.verdict;
  const decision = rec.decision ?? decisionForSession(rec);
  const variant = rec.build.variant;
  const identity = retrievedIdentity(rec.reference?.product, lang);
  const used = rec.build.used;
  const comparisonRef = rec.comparisonRef ?? rec.reference?.product?.external_ref ?? variant?.external_ref;
  const confirmedName = rec.confirmed.product_name?.value;
  const comparisonIdentity = !!comparisonRef && (confirmedName?.trim() ? publishedIdentityMatches(comparisonRef, confirmedName)
    : rec.identifiedBy === 'barcode' && rec.barcode?.checkDigitValid === true && (variant?.identity_barcode_verified === true || rec.manufacturerBarcodeRef === comparisonRef));
  const hasPublishedList = !!publishedReference(comparisonRef);
  const manufacturerBarcode = rec.manufacturerBarcodeRef && rec.barcode?.gtin14 ? publishedReferenceForGtin(rec.barcode.gtin14) : undefined;
  const manufacturerScope = {
    ar:'ارتباط الباركود بالمنتج منشور مباشرة لدى الشركة. هذا لا يثبت أصالة القطعة أو مطابقة تركيبتها؛ أكمل تصوير الملصق.',
    en:'The barcode-to-product link is published directly by the manufacturer. Pack authenticity and its formula remain unconfirmed; photograph the label.',
    tr:'Barkod-ürün bağlantısı üretici tarafından yayımlanmış. Ambalajın orijinalliği ve formülü doğrulanmadı; etiketi fotoğraflayın.',
  }[lang];
  const scope = referencePresentation(variant, rec.reference?.variants.length ?? 0, rec.identifiedBy === 'barcode' && rec.barcode?.checkDigitValid === true, lang);
  // Not in our reference, but named by a regulator's alert: show the name exactly as the authority published it.
  const alertName = rec.reference?.alerts.find((a) => a.lot_scope === 'all_batches')?.product_text;
  const yourScan = rec.label?.photoUri ? null : rec.label ? t.label.readTitle : t.result.barcodeOnly;
  const banners = v.annotations.filter((a) => a !== 'match_is_not_authenticity' || v.verdict === 'match');

  return (
    <Screen>
      <ReferenceDecisionCard decision={decision} />
      {hasPublishedList && rec.labelConfirmed && !!rec.confirmedIngredientText && <PublishedComparisonCard externalRef={comparisonRef} identityConfirmed={comparisonIdentity}
        listConfirmed={rec.labelConfirmed && !!rec.confirmedIngredientText} text={rec.confirmedIngredientText} />}
      <Card>
        <T bold>{lang==='ar'?'المنتج ومرجعه':lang==='tr'?'Ürün ve referansı':'Product and reference'}</T>
        {showTechnical && <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, aspectRatio: 1, borderRadius: 12, borderWidth: 1, borderColor: p.line, borderStyle: 'dashed',
            alignItems: 'center', justifyContent: 'center', padding: 8 }}>
            <T muted style={{ fontSize: 12 }}>{t.result.refImage}</T>
            <T style={{ fontSize: 13, textAlign: 'center' }}>{t.result.noRefImage}</T>
          </View>
          <View style={{ flex: 1, aspectRatio: 1, borderRadius: 12, borderWidth: 1, borderColor: p.line, overflow: 'hidden',
            alignItems: 'center', justifyContent: 'center', padding: rec.label?.photoUri ? 0 : 8 }}>
            {rec.label?.photoUri
              ? <Image source={{ uri: rec.label.photoUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel={t.result.yourScan} />
              : <><T muted style={{ fontSize: 12 }}>{t.result.yourScan}</T><T style={{ fontSize: 13, textAlign: 'center' }}>{yourScan}</T></>}
          </View>
        </View>}
        <T bold style={{ fontSize: 18 }}>{variant?.official_name ?? identity?.official_name ?? used.productName ?? alertName ?? t.result.unknownProduct}</T>
        <T muted style={{ fontSize: 13 }}>
          {[variant?.brand ?? identity?.brand, scope.status ?? (variant ? t.status[variant.verification_status] : identity?.status), rec.barcode?.gtin14 ?? rec.barcode?.raw].filter(Boolean).join(' · ')}
        </T>
        {showTechnical && scope.explanation && <T style={{ fontSize: 14 }}>{scope.explanation}</T>}
        {showTechnical && !variant && identity && <T style={{ fontSize: 14 }}>{manufacturerBarcode ? manufacturerScope : identity.explanation}</T>}
        {manufacturerBarcode && <T accessibilityRole="link" onPress={()=>Linking.openURL(manufacturerBarcode.source_url)}>{manufacturerBarcode.variant_title} · {manufacturerBarcode.gtin14}</T>}
        {identity?.sources.map(source => <T key={source.url} accessibilityRole="link" style={{ fontSize: 13 }} onPress={() => Linking.openURL(source.url)}>{source.title ?? source.url}</T>)}
        <T muted style={{fontSize:13}}>{lang==='ar'?'مطابقة الهوية لا تثبت أصالة القطعة بمفردها.':lang==='tr'?'Kimlik eşleşmesi tek başına orijinalliği kanıtlamaz.':'Identity matching alone does not prove pack authenticity.'}</T>
        {banners.map((a) => (
          <View key={a} accessibilityRole="alert" style={{ backgroundColor: p.banner, borderRadius: 10, padding: 10 }}>
            <T style={{ color: p.bannerInk, fontSize: 14 }}>{t.annotation[a]}</T>
          </View>
        ))}
      </Card>

      {!hasPublishedList && <PublishedComparisonCard externalRef={comparisonRef} identityConfirmed={comparisonIdentity}
        listConfirmed={rec.labelConfirmed && !!rec.confirmedIngredientText} text={rec.confirmedIngredientText} />}

      {(variant?.regulatory_class === 'cosmetic' || (hasPublishedList && decision.identityMatched)) && (
        <CosmeticAssessmentCard key={rec.id + ':' + (rec.confirmedIngredientText ?? '')}
          context={rec.scientificContext}
          onContextChange={context=>{setScientificContext(rec.id,context);refresh(n=>n+1);}}
          publishedList={decision.identityMatched ? publishedReference(comparisonRef) : undefined}
          formula={selectReferenceFormula(rec.reference,new Date().toISOString().slice(0,10))}
          text={rec.labelConfirmed ? rec.confirmedIngredientText : undefined}
          identityConfirmed={hasPublishedList ? comparisonIdentity || (decision.identityMatched && !rec.confirmedIngredientText) : !rec.demo && rec.reference?.variants.length === 1 && variant?.verification_status === 'verified'
            && v.verdict !== 'mismatch' && v.verdict !== 'suspect'
            && (rec.identifiedBy === 'barcode' ? rec.barcode?.checkDigitValid === true : rec.identifiedBy === 'label_name' && !!rec.confirmed.product_name?.value)} />
      )}

      <Button title={lang==='ar'?'تفاصيل فحص العبوة المتقدم':lang==='tr'?'Ayrıntılı ambalaj kontrolü':'Advanced pack-check details'} variant="ghost" onPress={()=>setShowTechnical(v=>!v)} />
      {showTechnical && <Card>
        <T bold style={{ fontSize: 17 }}>{t.result.reasons}</T>
        {v.reasons.map((r, i) => <ReasonRow key={`${r.signal.type}-${i}`} reason={r} description={r.signal.type === 'barcode_lookup' && r.signal.outcome === 'unavailable' ? (manufacturerBarcode ? manufacturerScope : scope.lookupExplanation) : undefined} />)}
        {v.missing.length > 0 && (
          <View style={{ gap: 4, marginTop: 6 }}>
            <T bold>{t.result.missingTitle}</T>
            {v.missing.map((m) => <T key={m}>• {(t.missing as Record<string, string>)[m] ?? m}</T>)}
          </View>
        )}
      </Card>}

      {rec.label && (used.batch || used.manufacture || used.expiry) && (
        <Card>
          <T bold>{t.label.readTitle}</T>
          {used.productName && <T>{t.label.productName}: {used.productName}</T>}
          {used.batch && <T>{t.label.batch}: <T bold>{used.batch}</T></T>}
          {used.manufacture && <T>{t.label.mfg}: {used.manufacture}</T>}
          {used.expiry && <T>{t.label.exp}: {used.expiry}</T>}
          {rec.identifiedBy !== 'barcode' && rec.nameMatches === 0 && <T muted style={{ fontSize: 13 }}>{t.label.noNameMatch}</T>}
          {rec.nameMatches > 1 && <T muted style={{ fontSize: 13 }}>{t.label.manyNameMatches}</T>}
        </Card>
      )}

      {!rec.label && <Button title={lang==='ar'?'قارن ملصق عبوتك — اختياري':lang==='tr'?'Ambalaj etiketini karşılaştır — isteğe bağlı':'Compare your pack label — optional'} variant="ghost" onPress={()=>setShowPackCheck(v=>!v)} />}
      {!rec.label && showPackCheck && (
        <Card>
          <T bold>{t.label.complete}</T>
          <LabelCapture sessionId={rec.id} />
        </Card>
      )}

      {rec.build.batchAlertsToCheck.length > 0 && (
        <Card accent="#B54708">
          <T bold>{t.result.batchAlerts}</T>
          {rec.build.batchAlertsToCheck.map((a, i) => (
            <T key={i} style={{ fontSize: 14 }} onPress={() => Linking.openURL(a.source_url)}>
              • {a.lot_text} — {a.authority} {a.decision_date ?? ''}
            </T>
          ))}
        </Card>
      )}

      <Card>
        <T bold>{t.channel.question}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(['authorized_agent', 'pharmacy', 'online_store', 'social_media', 'other'] as PurchaseChannel[]).map((c) => {
            const on = rec.purchaseChannel === c;
            return (
              <Pressable key={c} accessibilityRole="radio" accessibilityState={{ checked: on }}
                onPress={() => { setPurchaseChannel(rec.id, on ? null : c); refresh((n) => n + 1); }}
                style={{ borderRadius: 999, borderWidth: 1, borderColor: on ? p.brand : p.line, backgroundColor: on ? p.brand : p.card, paddingHorizontal: 12, paddingVertical: 6 }}>
                <T style={{ fontSize: 13, color: on ? p.brandInk : p.ink }}>{t.channel.options[c]}</T>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {rec.label && <Button title={navigation.review} variant="ghost" onPress={()=>router.push({pathname:'/confirm/[id]',params:{id:rec.id}})} />}
      <Button title={navigation.fresh} variant="ghost" onPress={()=>router.replace('/')} />
      <Button title={t.result.whatNow} onPress={() => router.push({ pathname: '/next-steps/[id]', params: { id: rec.id } })} />
      {(decision.color === 'red' || decision.color === 'yellow') &&
        <Button title={decision.color==='red'?t.report.button:lang==='ar'?'طلب استكمال معلومات المرجع':lang==='tr'?'Referans bilgisi talep et':'Request reference information'} variant="ghost" onPress={() => router.push({ pathname: '/report/[id]', params: { id: rec.id } })} />}
      <T muted style={{ fontSize: 12, textAlign: 'center' }}>{t.result.method}: {decision.policyVersion}{showTechnical?` · ${v.methodVersion} · ${v.methodSha256.slice(0,8)} · ${v.step}`:''}</T>
    </Screen>
  );
}
