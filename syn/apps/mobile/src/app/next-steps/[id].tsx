import { useLocalSearchParams } from 'expo-router';
import { useI18n } from '../../i18n';
import { getSession } from '../../scan/session';
import { Card, Screen } from '../../ui/Screen';
import { T } from '../../ui/T';
import { ReferenceDecisionCard } from '../../ui/ReferenceDecisionCard';
import { decisionForSession } from '../../scan/decision';

export default function NextSteps() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t,lang } = useI18n();
  const rec = getSession(id);
  if (!rec?.verdict) return <Screen><T>—</T></Screen>;
  const medical = rec.verdict.annotations.includes('medical_professional_only');
  const decision=rec.decision??decisionForSession(rec);
  const guidance={ar:{green:'اعرض بيانات المرجع ومكوناته. يمكنك مقارنة ملصق العبوة اختيارياً.',yellow:'اقرأ الملاحظة ومصدرها؛ أكمل فقط البيانات المرتبطة بها، مثل التشغيلة عند وجود تنبيه محدد.',red:'اقرأ التنبيه ومصدر الجهة الرقابية ونطاقه، واتبع تعليماتها للمنتج أو التشغيلة المعنية.',gray:'أعد قراءة الرمز أو ابحث بالاسم؛ عند تعدد النتائج حدد المنتج والمتغير الصحيح.'},en:{green:'Review reference information and ingredients. Pack-label comparison is optional.',yellow:'Read each note and source; provide only the information needed to resolve it, such as a batch for a specific-batch notice.',red:'Read the regulator notice, source and scope. Follow its instructions for the affected product or batch.',gray:'Retry the code or search by name. Resolve multiple products or variants.'},tr:{green:'Referans bilgilerini ve içerikleri inceleyin. Etiket karşılaştırması isteğe bağlıdır.',yellow:'Notu ve kaynağını okuyun; yalnızca gerekli bilgiyi tamamlayın.',red:'Yetkili uyarısının kaynağını ve kapsamını okuyup ilgili ürün veya parti için talimatları izleyin.',gray:'Kodu tekrar okuyun veya adla arayın; doğru ürün ve çeşidi seçin.'}}[lang];
  return (
    <Screen>
      <ReferenceDecisionCard decision={decision} />
      <Card>
        <T>{guidance[decision.color]}</T>
        {medical && <T bold>{t.annotation.medical_professional_only}</T>}
      </Card>
    </Screen>
  );
}
