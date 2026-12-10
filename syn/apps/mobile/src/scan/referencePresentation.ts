import type { ReferenceProduct, ReferenceVariant } from '@syn/scan-signals';

/** Independent identity display; never supplies rule-engine or formula inputs. */
export function retrievedIdentity(product: ReferenceProduct | null | undefined, lang: 'ar' | 'en' | 'tr') {
  if (product?.identity_status !== 'verified') return null;
  return {
    ...product,
    status: { ar: 'هوية المنتج موثّقة', en: 'Product identity documented', tr: 'Ürün kimliği belgelenmiş' }[lang],
    explanation: {
      ar: 'استُرجع مرجع هوية المنتج. توثيق الهوية وحده لا يثبت الباركود أو التركيبة أو أصالة العبوة أو سلامتها.',
      en: 'Product identity reference retrieved. Identity alone does not verify its barcode, formula, pack authenticity or safety.',
      tr: 'Ürün kimlik kaydı getirildi. Kimlik tek başına barkodu, formülü, ambalajın orijinalliğini veya güvenliğini doğrulamaz.',
    }[lang],
    sources: product.sources.filter(s => /^https:\/\//i.test(s.url)),
  };
}

const copy = {
  ar: {
    scoped: 'الهوية والباركود موثّقان',
    scope: 'تم التعرف على هوية المنتج والباركود. هذا لا يثبت أصالة القطعة أو سلامتها؛ فحص العبوة والتركيبة يحتاج أدلة إضافية.',
    pending: 'ارتباط هوية المنتج بالباركود موثّق؛ أدلة فحص العبوة غير مكتملة.',
    known: 'عُثر على سجل لهذا الباركود؛ توثيق ارتباطه بالمنتج غير مكتمل.',
    ambiguous: 'الباركود مرتبط بأكثر من سجل؛ يلزم تحديد المتغير الصحيح قبل اعتماد المطابقة.',
  },
  en: {
    scoped: 'Identity and barcode documented',
    scope: 'Product identity and barcode were identified. This does not establish pack authenticity or safety; pack and formula checks need additional evidence.',
    pending: 'The identity-to-barcode link is documented; pack-check evidence is incomplete.',
    known: 'A record was found for this barcode; its product link is not fully documented.',
    ambiguous: 'This barcode has multiple records; identify the correct variant before confirming a match.',
  },
  tr: {
    scoped: 'Kimlik ve barkod belgelenmiş',
    scope: 'Ürün kimliği ve barkodu belirlendi. Bu, ambalajın orijinalliğini veya güvenliğini kanıtlamaz; ambalaj ve formül kontrolü ek kanıt gerektirir.',
    pending: 'Kimlik-barkod bağlantısı belgelenmiş; ambalaj kontrolü kanıtları eksik.',
    known: 'Bu barkod için kayıt bulundu; ürün bağlantısının belgelenmesi tamamlanmadı.',
    ambiguous: 'Bu barkoda bağlı birden fazla kayıt var; eşleşmeyi onaylamadan önce doğru varyant belirlenmeli.',
  },
};

/** Display independent scopes without changing conservative rules-engine inputs. */
export function referencePresentation(v: ReferenceVariant | null, count: number, validBarcode: boolean, lang: keyof typeof copy) {
  const c = copy[lang];
  if (!v || !validBarcode) return {};
  if (count !== 1) return { lookupExplanation: c.ambiguous };
  if (v.identity_status === 'verified' && v.identity_barcode_verified === true && v.variant_status !== 'retired' && v.verification_status !== 'retired') {
    return { status: c.scoped, explanation: c.scope, lookupExplanation: c.pending };
  }
  return { lookupExplanation: c.known };
}
