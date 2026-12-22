// رفع ملفات النسخة الاحتياطية (من backup-storage.mjs) إلى مشروع Supabase الجديد.
//
// الاستخدام (PowerShell) بعد استرجاع قاعدة البيانات:
//   $env:SUPABASE_URL="https://<NEW-project-ref>.supabase.co"
//   $env:SUPABASE_SERVICE_ROLE_KEY="<NEW service_role key>"
//   node tools/restore-storage.mjs storage-backup
import { createClient } from "@supabase/supabase-js";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const inDir = process.argv[2] || "storage-backup";

if (!url || !key) {
  console.error("عيّن SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY أولاً.");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

const MIME = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4",
};

async function walk(dir, base = "") {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) files.push(...(await walk(path.join(dir, entry.name), rel)));
    else files.push(rel);
  }
  return files;
}

const buckets = JSON.parse(await readFile(path.join(inDir, "buckets.json"), "utf8"));
let total = 0;
let failed = 0;

for (const bucket of buckets) {
  // ينشئ الـ bucket إن لم يكن موجوداً (يمر بصمت إن كان موجوداً من استرجاع القاعدة)
  const { error: createError } = await supabase.storage.createBucket(bucket.id, {
    public: bucket.public,
    fileSizeLimit: bucket.file_size_limit ?? undefined,
    allowedMimeTypes: bucket.allowed_mime_types ?? undefined,
  });
  if (createError && !/already exists/i.test(createError.message)) {
    console.error(`تعذر إنشاء ${bucket.id}:`, createError.message);
  }

  const bucketDir = path.join(inDir, bucket.id);
  let files = [];
  try {
    files = await walk(bucketDir);
  } catch {
    continue; // bucket فارغ
  }

  console.log(`[${bucket.id}] رفع ${files.length} ملف`);

  for (const file of files) {
    try {
      const body = await readFile(path.join(bucketDir, ...file.split("/")));
      const contentType = MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";
      const { error } = await supabase.storage.from(bucket.id).upload(file, body, {
        upsert: true,
        contentType,
      });
      if (error) throw error;
      total += 1;
    } catch (err) {
      failed += 1;
      console.error(`  فشل: ${bucket.id}/${file}`, err?.message ?? err);
    }
  }
}

console.log(`تم رفع ${total} ملف${failed ? `، وفشل ${failed}` : ""}`);
if (failed) process.exit(2);
