import { Linking } from 'react-native';
import { comparePublishedIngredients } from '@syn/scan-signals';
import { useI18n } from '../i18n';
import { Card } from './Screen';
import { T } from './T';

export function PublishedComparisonCard(props: { externalRef?: string | null; identityConfirmed: boolean; listConfirmed: boolean; text?: string }) {
  const { lang } = useI18n();
  const r = comparePublishedIngredients(props);
  const copy = {
    ar: { title: 'نتيجة مقارنة المكونات بالمرجع المنشور', no_source: 'لا تتوفر قائمة منشورة مرتبطة بهذا المنتج حالياً.', identity_review: 'راجع هوية المنتج قبل المقارنة.', list_review: 'صوّر ملصق المكونات ثم راجع القائمة كاملة وأكّدها، أو أدخلها في شاشة المقارنة.', unreadable: 'النص ناقص أو يحتاج مراجعة؛ لم نصدر نتيجة تطابق.', published_match: 'تطابق المكونات المدونة وترتيبها مع القائمة المنشورة', published_difference: 'توجد اختلافات عن القائمة المنشورة', added: 'مكونات أُضيفت أو تكررت على العبوة أكثر من المرجع', removed: 'مكونات في المرجع ناقصة أو أقل تكراراً على العبوة', order: 'المكونات نفسها مع اختلاف ترتيبها', source: 'مصدر المقارنة', limit: 'هذه مقارنة للقائمة المكتوبة بما نشرته الشركة وقت الالتقاط. اختلاف السوق أو إصدار التركيبة قد يفسر الفروق؛ النتيجة لا تثبت الأصالة أو السلامة أو التركيز الفعلي.' },
    en: { title: 'Ingredients compared with the published reference', no_source: 'No published list linked to this product yet.', identity_review: 'Review product identity before comparison.', list_review: 'Photograph, review and confirm the complete ingredient list, or enter it on the comparison screen.', unreadable: 'Incomplete or unclear text; no match verdict issued.', published_match: 'Listed ingredients and order match the published list', published_difference: 'Differences from the published list', added: 'Added or more repeated on pack', removed: 'Missing or less repeated on pack', order: 'Same ingredients in a different order', source: 'Comparison source', limit: 'This compares label text with the manufacturer list as captured. Market or formula editions may explain differences. It does not prove authenticity, safety or actual concentration.' },
    tr: { title: 'Yayımlanan listeyle içerik karşılaştırması', no_source: 'Bu ürüne bağlı yayımlanmış liste henüz yok.', identity_review: 'Karşılaştırmadan önce ürün kimliğini kontrol edin.', list_review: 'Tam içerik listesini fotoğraflayıp kontrol ederek onaylayın veya karşılaştırma ekranına girin.', unreadable: 'Eksik veya belirsiz metin; eşleşme sonucu verilmedi.', published_match: 'İçerikler ve sıralama yayımlanan listeyle eşleşiyor', published_difference: 'Yayımlanan listeden farklılıklar var', added: 'Ambalajda ek veya daha fazla tekrarlanan', removed: 'Ambalajda eksik veya daha az tekrarlanan', order: 'Aynı içerikler farklı sırada', source: 'Karşılaştırma kaynağı', limit: 'Etiket metni, üreticinin kaydedilen listesiyle karşılaştırılır. Pazar veya formül sürümü farklılıkları açıklayabilir. Orijinallik, güvenlik veya gerçek konsantrasyonu kanıtlamaz.' },
  }[lang];
  return <Card><T bold>{copy.title}</T><T bold>{copy[r.state]}</T>
    {'added' in r && r.added.length > 0 && <><T bold>{copy.added}</T>{r.added.map(name => <T key={name}>• {name}</T>)}</>}
    {'removed' in r && r.removed.length > 0 && <><T bold>{copy.removed}</T>{r.removed.map(name => <T key={name}>• {name}</T>)}</>}
    {'orderOnly' in r && r.orderOnly && <T>{copy.order}</T>}
    {r.source && <><T accessibilityRole="link" onPress={() => Linking.openURL(r.source!.source_url)}>{copy.source}: {r.source.brand} — {r.source.official_name}</T><T muted>{r.source.source_as_of.slice(0,10)}</T></>}
    <T muted>{copy.limit}</T></Card>;
}
