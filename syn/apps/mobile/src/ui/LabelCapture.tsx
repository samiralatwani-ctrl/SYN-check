import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { repo } from '../data/repo';
import { useI18n } from '../i18n';
import { pickLabelPhoto, takeLabelPhoto, type Photo } from '../scan/photo';
import { addLabel, startReferenceLabel } from '../scan/session';
import { Button } from './Button';
import { T } from './T';
import { usePalette } from './theme';

/** Label photo -> server reading -> confirmation screen. `sessionId` attaches the label to an earlier barcode scan. */
export function LabelCapture({ sessionId, referenceRef }: { sessionId?: string; referenceRef?: string }) {
  const { t } = useI18n();
  const p = usePalette();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (get: () => Promise<Photo | null>) => {
    if (lock.current) return;
    lock.current = true;
    setError(null);
    setBusy(true);
    try {
      const photo = await get();
      if (!photo) return;
      const selected = !sessionId && referenceRef ? await startReferenceLabel(referenceRef) : null;
      const s = await addLabel(sessionId ?? selected?.id ?? null, photo);
      router.push({ pathname: '/confirm/[id]', params: { id: s.id } });
    } catch {
      setError(t.label.error);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 8 }}>
      <T muted style={{ fontSize: 13 }}>{t.label.hint}</T>
      <T muted style={{ fontSize: 13 }}>{t.dir === 'rtl' ? 'لمقارنة المكونات يجب أن تظهر القائمة كاملة واسم المنتج بوضوح.' : 'For ingredient comparison, show the complete list and product name clearly.'}</T>
      {busy ? <Button title={t.label.reading} busy /> : (
        <>
          {Platform.OS !== 'web' && <Button title={t.label.take} onPress={() => run(takeLabelPhoto)} />}
          <Button title={t.label.pick} variant="ghost" onPress={() => run(pickLabelPhoto)} />
          {repo.demo && <Button title={t.label.demo} variant="ghost" onPress={() => run(async () => ({ base64: 'VEVTVF8=', mediaType: 'image/jpeg', uri: '' }))} />}
        </>
      )}
      {error && <View accessibilityRole="alert"><T style={{ color: p.danger }}>{error}</T></View>}
    </View>
  );
}
