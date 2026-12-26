// ترجمة النصوص الظاهرة إلى الإنكليزية أثناء التشغيل (عند اختيار English).
// تستبدل النص العربي الموجود في القاموس EN فقط، وتحفظ الأصل لإرجاعه عند العودة للعربية.
import { EN } from "./i18n-en";

const ATTRS = ["placeholder", "title", "aria-label", "alt"];
const ARABIC = /[\u0600-\u06FF]/;
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE"]);

let enabled = false;
let observer: MutationObserver | null = null;
let queued = new Set<Node>();
let scheduled = false;

const textOriginals = new Map<Text, string>();
const attrOriginals = new Map<Element, Map<string, string>>();

// نصوص فيها أرقام أو أسماء متغيّرة
const UNITS = (text: string) =>
  text.replace(/ من /g, " of ").replace(/بايت/g, "bytes").replace(/غير معروف/g, "unknown");

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

const PATTERNS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^أهلاً (.+)، من هون فيك تدير حسابك وتتابع خدماتك بسهولة\.$/, (m) =>
    `${m[1] === "بك" ? "Welcome" : `Welcome ${m[1]}`}, from here you can manage your account and follow your services easily.`],
  [/^([\d,.]+) تصنيف فرعي$/, (m) => `${m[1]} subcategories`],
  [/^(\d+) طلب$/, (m) => `${m[1]} requests`],
  [/^(\d+) نجوم$/, (m) => `${m[1]} stars`],
  [/^(\d+) حركة$/, (m) => `${m[1]} transactions`],
  [/^آخر ظهور منذ (\d+) دقيقة$/, (m) => `Last seen ${m[1]} minutes ago`],
  [/^آخر ظهور منذ (\d+) ساعة$/, (m) => `Last seen ${m[1]} hours ago`],
  [/^آخر ظهور منذ (\d+) يوم$/, (m) => `Last seen ${m[1]} days ago`],
  [/^آخر ظهور بتاريخ (.+)$/, (m) => `Last seen on ${m[1]}`],
  [/^المتابعون \((\d+)\)$/, (m) => `Followers (${m[1]})`],
  [/^أتابع \((\d+)\)$/, (m) => `Following (${m[1]})`],
  [/^يتابع \((\d+)\)$/, (m) => `Following (${m[1]})`],
  [/^([\d,.]+) دولار$/, (m) => `${m[1]} USD`],
  [/^([\d,.]+) ليرة سورية$/, (m) => `${m[1]} SYP`],
  [/^([\d,.]+) نقطة$/, (m) => `${m[1]} points`],
  [/^رصيدك غير كافٍ\. تحتاج إلى ([\d,.]+) نقطة، ورصيدك الحالي ([\d,.]+) نقطة\.$/, (m) =>
    `Your balance isn't enough. You need ${m[1]} points, and your current balance is ${m[2]} points.`],
  [/^تمييز حتى (\d+) إعلان$/, (m) => `Feature up to ${m[1]} ads`],
  [/^لديك طلب شحن قيد المراجعة بالفعل\. رقم الطلب: (.+)$/, (m) =>
    `You already have a top-up request under review. Request number: ${m[1]}`],
  [/^يمكنك إضافة (\d+) صورة فقط\.$/, (m) => `You can only add ${m[1]} more photo(s).`],
  [/^إضافة المناطق المحددة \((\d+)\)$/, (m) => `Add selected areas (${m[1]})`],
  [/^إزالة (.+) من التغطية$/, (m) => `Remove ${EN[m[1]] ?? m[1]} from coverage`],
  [/^تمت إضافة (\d+) مدينة إلى مناطق التغطية بنجاح\.$/, (m) => `${m[1]} cities were added to the coverage areas successfully.`],
  [/^صورة (\d+)$/, (m) => `Image ${m[1]}`],
  [/^(.+?)\s*\|\s*(.+)$/, (m) => {
    const a = EN[m[1].trim()];
    const b = EN[m[2].trim()];
    return a || b ? `${a ?? m[1]} | ${b ?? m[2]}` : "";
  }],
  [/^التطبيق محدّث إلى الإصدار (.+)$/, (m) => `The app is updated to version ${m[1]}`],
  [/^يتوفر الإصدار (.+)، جارٍ تحميله\.\.\.$/, (m) => `Version ${m[1]} is available, downloading...`],
  [/^جارٍ تحميل الإصدار (\S+)\.\.\. (\d+)%(.*)$/, (m) => `Downloading version ${m[1]}... ${m[2]}%${UNITS(m[3])}`],
  [/^اكتمل تحميل الإصدار (.+)، جارٍ تطبيقه\.\.\.$/, (m) => `Version ${m[1]} downloaded, applying...`],
  [/^فشل التحديث أثناء أو بعد التحميل عند (\d+)%$/, (m) => `The update failed during or after download at ${m[1]}%`],
  [/^تعذر جلب معلومات التحديث\. HTTP (\d+)$/, (m) => `Couldn't fetch the update info. HTTP ${m[1]}`],
  [/^شحن رصيد بقيمة ([\d.,]+) دولار$/, (m) => `Balance top-up of $${m[1]}`],
  [/^خصم (\d+) نقطة مقابل طلب حملة تمييز لمدة (\d+) أيام$/, (m) => `Deducted ${m[1]} points for a featuring campaign request for ${m[2]} days`],
  [/^مكافأة أول عملية شحن: (\d+) نقاط هدية$/, (m) => `First top-up bonus: ${m[1]} gift points`],
  [/^(\d+ )?نقطة مقابل زيارة فريدة لإعلان عبر رابط مشاركة$/, (m) => `${m[1] ? m[1] : "1 "}point for a unique visit to an ad through a share link`],
  [/^خصم (\d+) نقطة مقابل تقديم طلب توثيق الحساب$/, (m) => `Deducted ${m[1]} points for submitting an account verification request`],
  [/^استرداد (\d+) نقطة بسبب رفض طلب توثيق الحساب: (.+)$/, (m) => `Refunded ${m[1]} points because the account verification request was rejected: ${m[2]}`],
  [/^إرجاع (\d+) نقطة بسبب رفض طلب حملة التمييز$/, (m) => `Returned ${m[1]} points because the featuring campaign request was rejected`],
  [/^اشتراك متجر: (.+)$/, (m) => `Store subscription: ${m[1]}`],
  [/^شراء اشتراك الباقة: (.+)$/, (m) => `Package subscription purchase: ${EN[m[1]] ?? m[1]}`],
  [/^هل أنت متأكد من (.+)؟$/, (m) => `Are you sure you want to ${lower(EN[m[1]] ?? m[1])}?`],
];

function translateValue(trimmed: string): string | null {
  const key = trimmed.replace(/\s+/g, " ");
  const hit = EN[key];
  if (hit !== undefined) return hit;

  for (const [pattern, build] of PATTERNS) {
    const match = key.match(pattern);

    if (match) {
      const result = build(match);
      if (result) return result;
    }
  }

  return null;
}

function lookup(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || !ARABIC.test(trimmed)) return null;

  const hit = translateValue(trimmed);
  if (hit === null) return null;

  const start = raw.indexOf(trimmed);
  return raw.slice(0, start) + hit + raw.slice(start + trimmed.length);
}

function skipped(el: Element | null) {
  return !el || SKIP_TAGS.has(el.tagName) || !!el.closest('[translate="no"]');
}

// للسمات (placeholder وغيرها) نسمح بعناصر مثل textarea
function skippedForAttributes(el: Element) {
  return el.tagName === "SCRIPT" || el.tagName === "STYLE" || !!el.closest('[translate="no"]');
}

function translateTextNode(node: Text) {
  if (skipped(node.parentElement)) return;

  const value = node.nodeValue ?? "";
  const translated = lookup(value);

  if (translated !== null && translated !== value) {
    textOriginals.set(node, value);
    node.nodeValue = translated;
  }
}

function translateElement(el: Element) {
  if (skippedForAttributes(el)) return;

  for (const attr of ATTRS) {
    const value = el.getAttribute(attr);
    if (!value) continue;

    const translated = lookup(value);
    if (translated === null || translated === value) continue;

    let saved = attrOriginals.get(el);
    if (!saved) {
      saved = new Map();
      attrOriginals.set(el, saved);
    }

    saved.set(attr, value);
    el.setAttribute(attr, translated);
  }
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) {
    translateTextNode(root as Text);
    return;
  }

  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) {
    return;
  }

  if (root.nodeType === Node.ELEMENT_NODE) translateElement(root as Element);

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
  );

  let current = walker.nextNode();

  while (current) {
    if (current.nodeType === Node.TEXT_NODE) {
      translateTextNode(current as Text);
    } else {
      translateElement(current as Element);
    }

    current = walker.nextNode();
  }
}

function flush() {
  scheduled = false;
  if (!enabled) {
    queued.clear();
    return;
  }

  const nodes = queued;
  queued = new Set();

  nodes.forEach((node) => {
    if (node.isConnected) walk(node);
  });
}

function schedule(node: Node) {
  queued.add(node);

  if (!scheduled) {
    scheduled = true;
    window.requestAnimationFrame(flush);
  }
}

function start() {
  if (enabled) return;
  enabled = true;

  walk(document.body);

  observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "childList") {
        record.addedNodes.forEach((node) => schedule(node));
      } else if (record.type === "characterData") {
        schedule(record.target);
      } else if (record.type === "attributes") {
        schedule(record.target);
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRS,
  });
}

function stop() {
  if (!enabled) return;
  enabled = false;

  observer?.disconnect();
  observer = null;
  queued.clear();

  textOriginals.forEach((original, node) => {
    if (node.isConnected) node.nodeValue = original;
  });
  textOriginals.clear();

  attrOriginals.forEach((saved, el) => {
    if (!el.isConnected) return;
    saved.forEach((original, attr) => el.setAttribute(attr, original));
  });
  attrOriginals.clear();
}

export function setTranslatorLanguage(language: "ar" | "en") {
  if (language === "en") start();
  else stop();
}
