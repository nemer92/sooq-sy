// روابط الصور الموقّعة: مخزّنة مؤقتاً ومجمّعة بطلب واحد، لتقليل استهلاك Supabase (Egress).
//
// 1) الرابط نفسه يُعاد استخدامه حتى 6 أيام، فيعمل كاش المتصفح بدل تنزيل الصورة من جديد.
// 2) كل طلبات التوقيع في اللحظة نفسها تُرسل كطلب واحد (createSignedUrls).
// 3) في القوائم نحمّل نسخة مصغّرة (-thumb.jpg) إن وُجدت، وإلا الصورة الأصلية.
import { supabase } from "./supabase";

const BUCKET = "ad-images";
const TTL_SECONDS = 7 * 24 * 60 * 60;
const REFRESH_BEFORE_MS = 24 * 60 * 60 * 1000;
const MISSING_TTL_MS = 6 * 60 * 60 * 1000;
const STORAGE_KEY = "sooq_signed_urls_v1";
const MAX_ENTRIES = 600;
const CHUNK_SIZE = 100;

type Entry = { url?: string; missing?: boolean; exp: number };

let memory: Record<string, Entry> | null = null;
let persistTimer: number | null = null;

function load(): Record<string, Entry> {
  if (memory) return memory;

  try {
    memory = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, Entry>;
  } catch {
    memory = {};
  }

  const now = Date.now();

  for (const key of Object.keys(memory)) {
    if (!memory[key] || memory[key].exp <= now) delete memory[key];
  }

  return memory;
}

function persist() {
  if (persistTimer) return;

  persistTimer = window.setTimeout(() => {
    persistTimer = null;

    try {
      const cache = load();
      const keys = Object.keys(cache);

      if (keys.length > MAX_ENTRIES) {
        keys
          .sort((a, b) => cache[a].exp - cache[b].exp)
          .slice(0, keys.length - MAX_ENTRIES)
          .forEach((key) => delete cache[key]);
      }

      localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
    } catch {
      // التخزين ممتلئ أو غير متاح
    }
  }, 400);
}

const pending = new Map<string, ((url: string | null) => void)[]>();
let scheduled = false;

async function flush() {
  scheduled = false;

  const batch = new Map(pending);
  pending.clear();

  const paths = [...batch.keys()];

  for (let i = 0; i < paths.length; i += CHUNK_SIZE) {
    const chunk = paths.slice(i, i + CHUNK_SIZE);

    try {
      const { data, error } = await supabase.storage
        .from(BUCKET)
        .createSignedUrls(chunk, TTL_SECONDS);

      if (error || !data) throw error ?? new Error("sign failed");

      const cache = load();
      const now = Date.now();
      const answered = new Set<string>();

      for (const item of data) {
        if (!item.path) continue;
        answered.add(item.path);

        if (item.signedUrl && !item.error) {
          cache[item.path] = { url: item.signedUrl, exp: now + TTL_SECONDS * 1000 };
          batch.get(item.path)?.forEach((resolve) => resolve(item.signedUrl));
        } else {
          cache[item.path] = { missing: true, exp: now + MISSING_TTL_MS };
          batch.get(item.path)?.forEach((resolve) => resolve(null));
        }
      }

      chunk
        .filter((path) => !answered.has(path))
        .forEach((path) => batch.get(path)?.forEach((resolve) => resolve(null)));

      persist();
    } catch {
      chunk.forEach((path) => batch.get(path)?.forEach((resolve) => resolve(null)));
    }
  }
}

function signRaw(path: string): Promise<string | null> {
  if (!path) return Promise.resolve(null);

  const cached = load()[path];

  if (cached && cached.exp - Date.now() > (cached.missing ? 0 : REFRESH_BEFORE_MS)) {
    return Promise.resolve(cached.missing ? null : cached.url ?? null);
  }

  return new Promise((resolve) => {
    const waiting = pending.get(path);

    if (waiting) waiting.push(resolve);
    else pending.set(path, [resolve]);

    if (!scheduled) {
      scheduled = true;
      window.setTimeout(() => void flush(), 0);
    }
  });
}

type SignResult =
  | { data: { signedUrl: string }; error: null }
  | { data: null; error: Error };

const wrap = (url: string | null): SignResult =>
  url
    ? { data: { signedUrl: url }, error: null }
    : { data: null, error: new Error("تعذر إنشاء رابط الصورة.") };

export function thumbPathOf(path: string) {
  return /\.jpg$/i.test(path) ? path.replace(/\.jpg$/i, "-thumb.jpg") : path;
}

/** الصورة الأصلية (للصفحات التي تعرض الصورة كبيرة). */
export async function signAdImage(path: string): Promise<SignResult> {
  return wrap(await signRaw(path));
}

/** نسخة مصغّرة للقوائم والكروت، مع الرجوع للأصل إن لم تتوفر. */
export async function signAdImageThumb(path: string): Promise<SignResult> {
  const thumb = thumbPathOf(path);

  if (thumb !== path) {
    const thumbUrl = await signRaw(thumb);
    if (thumbUrl) return wrap(thumbUrl);
  }

  return wrap(await signRaw(path));
}
