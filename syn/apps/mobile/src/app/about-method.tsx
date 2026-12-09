import { Linking, View } from 'react-native';
import { useI18n } from '../i18n';
import { Card, Screen } from '../ui/Screen';
import { T } from '../ui/T';
import { usePalette } from '../ui/theme';

const methodUrl = 'https://github.com/samiralatwani-ctrl/SYN-check/blob/main/syn/packages/inci/src/dualReference.ts';
const copy = {
  ar: {
    identify: 'مطابقة العبوة',
    identity: 'يبحث الباركود عن سجل العبوة، وتقارن الصورة شكلها بمرجع متاح. قد تختلف العبوة باختلاف السوق أو الإصدار. إثبات الأصالة أو سلامة المحتوى يحتاج إلى أدلة إضافية.',
    method: 'التقييم وفق SCAF‑4',
    evaluation: 'عند توافر الأدلة، تُعرض نتيجة المرجعية الأوروبية والأمريكية لكلٍّ على حدة، ثم التصنيف الإجمالي وفق القواعد أدناه.',
    levels: [
      ['أخضر · مطابق ضمن الفحص', 'اتفاق المرجعيتين على المطابقة بعد اكتمال الفحوص المنطبقة.'],
      ['أصفر · تنبيه', 'تحذير أو مخالفة في مرجعية واحدة على الأقل، ما لم تتفق المرجعيتان على المخالفة.'],
      ['أحمر · غير مطابق', 'اتفاق المرجعيتين على المخالفة.'],
      ['رمادي · غير متحقّق', 'أدلة غير كافية، مع غياب تحذير أو مخالفة مؤكدة.'],
    ],
    limits: 'حدود النتيجة',
    alerts: 'يظهر تنبيه عدم الاستخدام بصورة مستقلة عند وجود استدعاء أو خطر صحي جسيم مؤكد ونافذ ومنطبق على المنتج.',
    score: 'درجة التركيبة المساعدة تُعرض عند اكتمال بياناتها، وهي مستقلة عن تصنيف SCAF‑4.',
    source: 'قواعد التصنيف في SYN‑Check',
  },
  en: {
    identify: 'Package matching',
    identity: 'A barcode looks up a package record. A photo compares its appearance with an available reference. Packaging can vary by market or edition. Authenticity and the contents require additional evidence.',
    method: 'SCAF‑4 screening',
    evaluation: 'When evidence is available, EU and US screening results are shown individually, followed by the overall classification.',
    levels: [
      ['Green · Compliant within the screening', 'Both references agree on compliance after applicable checks are complete.'],
      ['Yellow · Caution', 'At least one reference flags a warning or violation, unless both find a violation.'],
      ['Red · Non-compliant', 'Both references find a violation.'],
      ['Grey · Unverified', 'Evidence is insufficient and no warning or violation is confirmed.'],
    ],
    limits: 'What the result covers',
    alerts: 'A separate do-not-use alert appears for a confirmed, current and applicable recall or serious health risk.',
    score: 'An auxiliary formula score is shown when its data are complete. It is separate from the SCAF‑4 classification.',
    source: 'SYN‑Check classification rules',
  },
  tr: {
    identify: 'Ambalaj eşleştirme',
    identity: 'Barkod ambalaj kaydını arar. Fotoğraf ambalaj görünümünü mevcut referansla karşılaştırır. Ambalaj pazara veya sürüme göre değişebilir. Orijinallik ve içerik için ek kanıt gerekir.',
    method: 'SCAF‑4 değerlendirmesi',
    evaluation: 'Kanıt bulunduğunda AB ve ABD sonuçları ayrı ayrı, ardından genel sınıflandırma gösterilir.',
    levels: [
      ['Yeşil · İnceleme kapsamında uygun', 'Geçerli kontroller tamamlandığında her iki referans uygunluk gösterir.'],
      ['Sarı · Dikkat', 'En az bir referans uyarı veya ihlal bildirir. Her ikisi de ihlal bildirirse sonuç kırmızıdır.'],
      ['Kırmızı · Uygun değil', 'Her iki referans ihlal bildirir.'],
      ['Gri · Doğrulanmadı', 'Kanıt yetersizdir ve doğrulanmış uyarı veya ihlal yoktur.'],
    ],
    limits: 'Sonucun kapsamı',
    alerts: 'Doğrulanmış, yürürlükte ve ürüne uygulanabilir bir geri çağırma veya ciddi sağlık riski için ayrı bir kullanmayın uyarısı gösterilir.',
    score: 'Yeterli veri bulunduğunda yardımcı formül puanı gösterilir. Bu puan SCAF‑4 sınıflandırmasından ayrıdır.',
    source: 'SYN‑Check sınıflandırma kuralları',
  },
};

export default function AboutMethod() {
  const { lang, t } = useI18n();
  const c = copy[lang];
  const p = usePalette();
  return (
    <Screen>
      <Card><T bold>{c.identify}</T><T>{c.identity}</T></Card>
      <Card>
        <T bold>{c.method}</T>
        <T>{c.evaluation}</T>
        {c.levels.map(([label, description]) => (
          <View key={label} style={{ borderTopWidth: 1, borderTopColor: p.line, paddingTop: 8 }}>
            <T bold>{label}</T><T muted>{description}</T>
          </View>
        ))}
        <T accessibilityRole="link" style={{ color: p.brand }} onPress={() => void Linking.openURL(methodUrl)}>{c.source}</T>
      </Card>
      <Card>
        <T bold>{c.limits}</T>
        <T>{c.alerts}</T>
        <T>{c.score}</T>
        <T muted>{t.about.gs1}</T>
        <T muted>{t.about.neutrality}</T>
      </Card>
    </Screen>
  );
}
