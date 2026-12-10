import { useI18n } from '../i18n';
import { LabelCapture } from '../ui/LabelCapture';
import { Card, Screen } from '../ui/Screen';
import { T } from '../ui/T';

export default function LabelScan() {
  const {lang}=useI18n();
  return <Screen><Card><T bold>{lang==='ar'?'صوّر ملصق المنتج ومكوناته':lang==='tr'?'Ürün etiketini ve içeriklerini fotoğraflayın':'Photograph the product label and ingredients'}</T>
    <T>{lang==='ar'?'اجعل الاسم وقائمة المكونات واضحين. راجع النص المستخرج؛ عند التعرف على المنتج تتصل المقارنة بالقائمة المنشورة المتاحة له.':lang==='tr'?'Adı ve tam içerik listesini net gösterin. Okunan metni kontrol edin; ürün belirlendiğinde mevcut yayımlanmış listeyle karşılaştırılır.':'Show the name and complete ingredient list clearly. Review extracted text; identified products are compared with their available published list.'}</T>
    <LabelCapture /></Card></Screen>;
}
