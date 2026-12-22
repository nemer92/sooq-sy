// تنزيل كل ملفات Supabase Storage (كل الـ buckets) إلى مجلد محلي.
//
// الاستخدام (PowerShell):
//   $env:SUPABASE_URL="https://<project-ref>.supabase.co"
//   $env:SUPABASE_SERVICE_ROLE_KEY="<service_role key>"   # من Project Settings > API Keys. سري جداً.
//   node tools/backup-storage.mjs storage-backup
import { createClient } from "@supabase/supabase-js";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const outDir = process.argv[2] || "storage-backup";

if (!url || !key) {
  console.error("عيّن SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY أولاً.");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });

async function listAll(bucket, prefix = "") {
  const files = [];
  let offset = 0;

  for (;;) {
    const { data, error } = await supabase.storage.from(bucket).list(prefix, {
      limit: 100,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw error;
    if (!data || data.length === 0) break;

    for (const item of data) {
      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) {
        files.push(...(await listAll(bucket, fullPath))); // مجلد
      } else {
        files.push(fullPath);
      }
    }

    if (data.length < 100) break;
    offset += 100;
  }

  return files;
}

const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets();
if (bucketsError) throw bucketsError;

await mkdir(outDir, { recursive: true });
await writeFile(
  path.join(outDir, "buckets.json"),
  JSON.stringify(
    buckets.map((b) => ({
      id: b.id,
      public: b.public,
      file_size_limit: b.file_size_limit ?? null,
      allowed_mime_types: b.allowed_mime_types ?? null,
    })),
    null,
    2
  )
);

let total = 0;
let failed = 0;

for (const bucket of buckets) {
  const files = await listAll(bucket.id);
  console.log(`[${bucket.id}] ${files.length} ملف`);

  for (const file of files) {
    const target = path.join(outDir, bucket.id, ...file.split("/"));
    try {
      const { data, error } = await supabase.storage.from(bucket.id).download(file);
      if (error) throw error;
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, Buffer.from(await data.arrayBuffer()));
      total += 1;
    } catch (err) {
      failed += 1;
      console.error(`  فشل: ${bucket.id}/${file}`, err?.message ?? err);
    }
  }
}

console.log(`تم تنزيل ${total} ملف${failed ? `، وفشل ${failed}` : ""} إلى ${outDir}`);
if (failed) process.exit(2);
