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

function lookup(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || !ARABIC.test(trimmed)) return null;

  const hit = EN[trimmed.replace(/\s+/g, " ")];
  if (hit === undefined) return null;

  const start = raw.indexOf(trimmed);
  return raw.slice(0, start) + hit + raw.slice(start + trimmed.length);
}

function skipped(el: Element | null) {
  return !el || SKIP_TAGS.has(el.tagName) || !!el.closest('[translate="no"]');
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
  if (skipped(el)) return;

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
