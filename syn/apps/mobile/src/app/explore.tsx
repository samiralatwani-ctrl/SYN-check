import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { repo } from '../data/repo';
import type { ExploreData } from '../data/types';
import { useI18n } from '../i18n';
import { Button } from '../ui/Button';
import { Card, Screen } from '../ui/Screen';
import { T } from '../ui/T';
import { usePalette } from '../ui/theme';

const registryPath = '/product-search/';
const registryUrl = 'https://syn-check-iphone.samiralatwani.chatgpt.site' + registryPath;

function openRegistry() {
  if (Platform.OS === 'web') {
    window.location.assign(registryPath);
    return;
  }
  void Linking.openURL(registryUrl);
}
const copy = {
  ar: {
    scope: 'مستحضرات التجميل والعناية الشخصية',
    search: 'ابحث بالاسم أو الباركود في سجل المنتجات المعتمدة. لكل نتيجة ملفها ومصادرها.',
    open: 'بحث المنتجات الموثّقة',
    archive: 'أرشيف الإنذارات الرقابية',
    archiveNote: 'سجلات مرجعية قد تشمل منتجات من نطاق المشروع السابق. راجع المصدر لمعرفة السوق والتشغيلة وحالة القرار.',
    show: 'عرض الأرشيف', hide: 'إخفاء الأرشيف', empty: 'لا توجد سجلات متاحة.',
  },
  en: {
    scope: 'Cosmetics and personal care',
    search: 'Search the approved register by name or barcode. Each result links to its product file and sources.',
    open: 'Search verified products',
    archive: 'Regulatory alert archive',
    archiveNote: 'Reference records may include products from the earlier project scope. Check the source for market, batch and decision status.',
    show: 'Show archive', hide: 'Hide archive', empty: 'No records available.',
  },
  tr: {
    scope: 'Kozmetik ve kişisel bakım',
    search: 'Onaylı kayıtta ad veya barkodla arayın. Her sonuç ürün dosyasına ve kaynaklarına bağlantı verir.',
    open: 'Doğrulanmış ürünleri ara',
    archive: 'Düzenleyici uyarı arşivi',
    archiveNote: 'Arşiv önceki proje kapsamındaki ürünleri içerebilir. Pazar, parti ve karar durumu için kaynağı kontrol edin.',
    show: 'Arşivi göster', hide: 'Arşivi gizle', empty: 'Kayıt bulunamadı.',
  },
};

export default function Explore() {
  const { t, lang } = useI18n();
  const c = copy[lang];
  const p = usePalette();
  const [alerts, setAlerts] = useState<ExploreData['alerts'] | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [shown, setShown] = useState(15);

  async function toggleArchive() {
    setExpanded(!expanded);
    if (expanded || alerts) return;
    setLoading(true);
    setError(false);
    try {
      setAlerts((await repo.explore()).alerts);
    } catch {
      setError(true);
      setExpanded(false);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Card>
        <T bold style={{ fontSize: 17 }}>{c.scope}</T>
        <T>{c.search}</T>
        <Button title={c.open} onPress={openRegistry} />
      </Card>

      <Card>
        <T bold style={{ fontSize: 17 }}>{c.archive}</T>
        <T muted>{c.archiveNote}</T>
        <Button title={expanded ? c.hide : c.show} variant="ghost" busy={loading}
          accessibilityState={{ expanded }} onPress={() => void toggleArchive()} />
        {error && <T accessibilityRole="alert" style={{ color: p.danger }}>{t.scan.error}</T>}
        {expanded && alerts?.length === 0 && <T muted>{c.empty}</T>}
        {expanded && alerts?.slice(0, shown).map((a, i) => (
          <View key={i} style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: p.line }}>
            <T bold style={{ fontSize: 14 }}>{a.product_text}</T>
            <T muted style={{ fontSize: 13 }}>
              {[a.authority, a.country, a.decision_date,
                a.lot_scope === 'all_batches' ? t.explore.allBatches : a.lot_text && `${t.explore.batch} ${a.lot_text}`,
              ].filter(Boolean).join(' · ')}
            </T>
            {!!a.source_url && <T accessibilityRole="link" style={{ color: p.brand }}
              onPress={() => void Linking.openURL(a.source_url)}>{t.explore.source}</T>}
          </View>
        ))}
        {expanded && !!alerts && shown < alerts.length && <Button title={t.explore.more}
          variant="ghost" onPress={() => setShown(shown + 30)} />}
      </Card>
    </Screen>
  );
}
