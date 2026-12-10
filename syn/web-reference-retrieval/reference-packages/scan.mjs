import { describe, rankReferences, decide, indexVersion, maxSide } from './visual.mjs';

import { showFormula, showRecommendations, resetFormula } from './result.mjs';
import { gtinKey, normalizeGtin, readPhotoGtins } from './barcode.mjs';

const field = (id) => document.getElementById(id);
const result = field('scan-output');
const preview = field('preview');
const label = field('result-label');
const title = field('result-title');
const message = field('result-message');
const productData = field('product-data');
const fallback = field('fallback');
const barcodeForm = field('barcode-form');
const inputs = [field('camera'), field('library')];
let indexPromise;
let previewUrl;
let publisherLinksPromise;
async function publisherLink(code) {
  publisherLinksPromise ??= fetch("/published-gtin-links.json").then(r=>{if(!r.ok)throw new Error("source unavailable");return r.json();}).catch(()=>{publisherLinksPromise=undefined;return [];});
  return (await publisherLinksPromise).find(row=>row.gtin14===gtinKey(code) && row.scope==="manufacturer_declared_gtin_to_product");
}
function showPublisherLink(row) {
  result.dataset.state="identity";label.textContent="تعرّف على المنتج من باركود منشور لدى الشركة";title.textContent=row.official_name;title.hidden=false;message.replaceChildren();
  message.append("المتغير المنشور: "+row.variant_title+". صوّر المكونات لمقارنتها بالقائمة المنشورة. ");
  const link=document.createElement("a");link.href="/barcode/"+row.gtin14+"/";link.textContent="أكمل مقارنة مكونات العبوة";message.append(link);fallback.hidden=false;
}

function loadIndex() {
  if (!indexPromise) {
    indexPromise = Promise.all(['visual-index.json', 'scan-catalog.json', '/verified-products/index.json'].map(async (name) => {
      const response = await fetch(new URL(name, import.meta.url));
      if (!response.ok) throw new Error('Reference unavailable');
      return response.json();
    })).then(([index, products, approved]) => {
      if (index.version !== indexVersion) throw new Error('Reference version incompatible');
      return {
        approved: new Map(approved.filter(p => p.status === 'verified' && p.scope === 'commercial_identity_and_barcode' && typeof p.gtin14 === 'string' && /^\d{14}$/.test(p.gtin14)).map(p => [p.gtin14, p])),
        views: index.views.map((view) => ({
          ...view, bytes: Uint8Array.from(atob(view.descriptor), (value) => value.charCodeAt(0)),
        })),
        products: new Map(products.map((product) => [product.registry_id, product])),
        barcodes: new Map(products.flatMap((product) => [product.verified_gtin, product.observed_gtin]
          .filter(Boolean).map((code) => [gtinKey(code), product]))),
      };
    }).catch((error) => {
      indexPromise = undefined;
      throw error;
    });
  }
  return indexPromise;
}

async function openPhoto(file) {
  if (file.size > 24_000_000) throw new Error('file-size');
  previewUrl = URL.createObjectURL(file);
  const photo = new Image();
  await new Promise((resolve, reject) => {
    photo.onload = resolve;
    photo.onerror = () => reject(new Error('file-type'));
    photo.src = previewUrl;
  });
  if (Math.min(photo.naturalWidth, photo.naturalHeight) < 150) throw new Error('resolution');
  preview.src = previewUrl;
  preview.hidden = false;
  return photo;
}

function photoPixels(photo, limit, [left, top, right, bottom] = [0, 0, 1, 1]) {
  const width = photo.naturalWidth * (right - left);
  const height = photo.naturalHeight * (bottom - top);
  const ratio = Math.min(1, limit / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(photo, photo.naturalWidth * left, photo.naturalHeight * top, width, height,
    0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function showMatch(match, product, catalog, barcodeNote = '') {
  const fromBarcode = match.kind === 'barcode';
  label.textContent = fromBarcode ? 'تم العثور على المنتج بالباركود' : 'تشابه بصري مع مرجع SYN';
  result.dataset.state = 'match';
  title.textContent = product.name;
  title.hidden = false;
  message.textContent = (fromBarcode
    ? 'يطابق رقم الباركود سجل هذه العبوة في SYN. صوّر الواجهة لإجراء المقارنة البصرية.'
    : 'قارن SYN الصورة تلقائيًا بالمرجع المخزون ووجد تشابهًا في تصميم العبوة. يحتاج تأكيد النسخة إلى دليل إضافي.') + barcodeNote;
  field('reference-id').textContent = product.registry_id;
  field('variant').textContent = product.target_variant_ar;
  field('market').textContent = product.market_of_reference_ar;
  field('view').textContent = fromBarcode ? 'يمكن فحصها بصورة الواجهة' : 'المرجع المقارن · ' + match.view;
  const referenceScore = field('reference-score');
  referenceScore.hidden = field('reference-score-label').hidden = !Number.isInteger(product.referenceScore);
  referenceScore.textContent = referenceScore.hidden ? '' : product.referenceScore + '/100';
  const gtin = field('gtin');
  gtin.textContent = '';
  if (product.verified_gtin || product.observed_gtin) {
    const code = document.createElement('bdi');
    code.dir = 'ltr';
    code.textContent = product.verified_gtin ?? product.observed_gtin;
    gtin.append(code, product.verified_gtin ? '' : ' · مقروء من العبوة المرجعية');
  } else gtin.textContent = 'قيد التوثيق';
  const evidence = field('reference-evidence');
  evidence.hidden = !product.catalog_photo;
  if (product.catalog_photo) evidence.textContent = product.comparison_note_ar;
  field('key-details').textContent = product.key_details_ar;
  field('comparison-note').textContent = product.comparison_note_ar;
  field('sources').replaceChildren(...product.source_pages.map((url, index) => {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.rel = 'noopener noreferrer';
    anchor.target = '_blank';
    anchor.textContent = index === 0 ? 'صفحة الشركة لهذا المنتج ↗' : 'مرجع رسمي إضافي ↗';
    return anchor;
  }));
  productData.querySelector('details').open = false;
  productData.hidden = false;
  showFormula(product);
  showRecommendations(product, catalog);
  fallback.hidden = false;
}

function showApprovedIdentity(product) {
  result.dataset.state = 'identity';
  label.textContent = 'تم العثور على هوية المنتج بالباركود';
  title.textContent = product.name;
  title.hidden = false;
  message.replaceChildren();
  message.append('العبوة المسجلة: ' + product.size_value + ' ' + product.size_unit + '. تطابق الباركود وحده لا يثبت أصالة القطعة أو سلامتها. ');
  const link = document.createElement('a');
  link.href = product.profile;
  link.textContent = 'ملف المنتج والأدلة';
  message.append(link);
  fallback.hidden = false;
}

function showUnclear(explanation, heading = 'لم نتمكّن من تحديد العبوة') {
  result.dataset.state = 'unclear';
  label.textContent = heading;
  message.textContent = explanation;
  fallback.hidden = false;
}

function start(labelText) {
  inputs.forEach((input) => { input.disabled = true; });
  barcodeForm.querySelector('button').disabled = true;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  preview.hidden = true;
  preview.removeAttribute('src');
  title.hidden = productData.hidden = fallback.hidden = true;
  resetFormula();
  result.dataset.state = 'working';
  result.hidden = false;
  label.textContent = labelText;
  message.textContent = '';
}

function finish() {
  inputs.forEach((input) => { input.disabled = false; input.value = ''; });
  barcodeForm.querySelector('button').disabled = false;
  result.scrollIntoView({ block: 'nearest' });
}

async function scan(file) {
  start('جارٍ فحص صورة العبوة…');
  try {
    const photo = await openPhoto(file);
    const { views, products, barcodes, approved } = await loadIndex();
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    let codes = [];
    let barcodeNote = '';
    try {
      codes = await readPhotoGtins(photoPixels(photo, 1800));
    } catch {
      barcodeNote = ' تعذّر تشغيل قارئ الباركود على هذا الجهاز. يمكنك إدخال الرقم يدويًا.';
    }
    if (codes.length === 1) {
      const identity = approved.get(gtinKey(codes[0]));
      if (identity) { showApprovedIdentity(identity); return; }
      const publisher = await publisherLink(codes[0]);
      if (publisher) { showPublisherLink(publisher); return; }
      const product = barcodes.get(gtinKey(codes[0]));
      if (product) {
        showMatch({ kind: 'barcode' }, product, products.values());
        return;
      }
      barcodeNote = ' الباركود المقروء (' + codes[0] + ') غير مربوط بمرجع في SYN.';
    } else if (codes.length > 1) {
      barcodeNote = ' ظهرت عدة رموز في الصورة. صوّر باركود عبوة واحدة.';
    }
    let match;
    for (const region of [undefined, [0.10, 0.12, 0.90, 0.85]]) {
      const { width, height, data } = photoPixels(photo, maxSide, region);
      match = decide(rankReferences(describe(globalThis.jsfeat, width, height, data), views));
      if (match.kind === 'visual-match') break;
    }
    if (match.kind === 'visual-match') showMatch(match, products.get(match.id), products.values(), barcodeNote);
    else if (codes.length === 1) {
      showUnclear('الباركود ' + codes[0] + ' غير مربوط بسجل مرجعي. يمكنك تصوير ملصق العبوة من الصفحة الرئيسية.',
        'تمت قراءة الباركود، والمنتج غير محدّد');
    } else {
      showUnclear((match.kind === 'ambiguous'
        ? 'وجدنا أكثر من عبوة مشابهة. صوّر الباركود كاملاً أو أدخل الرقم المطبوع تحته.'
        : 'صوّر الباركود كاملاً أو أدخل الرقم المطبوع تحته.') + barcodeNote,
        'لم نتمكّن من تحديد العبوة من الصورة');
    }
  } catch (error) {
    const photoErrors = {
      'file-size': 'الصورة أكبر من 24 ميغابايت. اختر صورة أصغر.',
      'file-type': 'تعذّرت قراءة هذا الملف. التقط صورة جديدة أو اختر صورة JPEG أو PNG.',
      resolution: 'الصورة صغيرة جدًا. التقط صورة أقرب وبجودة أعلى.',
    };
    if (photoErrors[error.message]) showUnclear(photoErrors[error.message]);
    else {
      result.dataset.state = 'unclear';
      label.textContent = 'تعذّر إكمال الفحص الآن';
      message.textContent = 'تعذّر فتح بيانات المقارنة. حاول مرة أخرى أو استخدم فحص الباركود.';
      fallback.hidden = false;
    }
  } finally {
    finish();
  }
}

barcodeForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  start('جارٍ البحث عن الباركود…');
  try {
    const code = normalizeGtin(field('barcode-input').value);
    const key = gtinKey(code);
    if (!key) {
      showUnclear('راجع الرقم المطبوع تحت الباركود وأعد إدخاله.', 'رقم الباركود غير صالح');
      return;
    }
    const { products, barcodes, approved } = await loadIndex();
    const identity = approved.get(key);
    if (identity) { showApprovedIdentity(identity); return; }
    const publisher = await publisherLink(key);
    if (publisher) { showPublisherLink(publisher); return; }
    const product = barcodes.get(key);
    if (product) showMatch({ kind: 'barcode' }, product, products.values());
    else showUnclear('الباركود (' + code + ') غير مربوط بمرجع في SYN. صوّر واجهة العبوة للبحث بصريًا.');
  } catch {
    showUnclear('تعذّر فتح سجل الباركود. حاول مرة أخرى.', 'تعذّر إكمال الفحص الآن');
  } finally {
    finish();
  }
});

for (const input of inputs) {
  input.addEventListener('change', () => {
    if (input.files[0]) void scan(input.files[0]);
  });
}

field('retry-camera').addEventListener('click', () => field('camera').click());
field('retry-barcode').addEventListener('click', () => field('barcode-input').focus());
