# النسخ الاحتياطي الكامل واسترجاع مشروع Sooq.Sy على Supabase جديد

هذا الدليل بيخلّيك تبني مشروع Supabase جديد مطابق للقديم. النسخة الكاملة = **5 أشياء** (قاعدة البيانات + الصور + الدوال + الأسرار + الإعدادات).

| الشيء | وين موجود | كيف تنسخه |
|---|---|---|
| قاعدة البيانات (الجداول + السجلات + الدوال + السياسات) + **حسابات الدخول `auth.users`** + سجلات ملفات Storage | Supabase | الخطوة 1 |
| ملفات الصور (4 buckets: ad-images, site-images, store-images, profile-images) | Supabase Storage | الخطوة 2 |
| كود Edge Functions (13 دالة) | هذا المشروع على GitHub (مجلد `supabase/functions`) | محفوظ أصلاً |
| الأسرار (Secrets) | Supabase + GitHub | الخطوة 3 (احفظ قيمها بنفسك) |
| الإعدادات (Auth، Realtime، Cron، Vault) | Supabase Dashboard | الخطوة 4 |

> **مهم:** تسجيل دخول المستخدمين بيعتمد على إيميل داخلي `phone.09XXXXXXXX@login.sooq.sy` مع كلمة سر. إذا ما انسخت `auth.users` (الخطوة 1 بتنسخها)، كل المستخدمين لازم يسجلوا من جديد.
> ملف الـJSON اللي بينزل من لوحة الإدارة (زر "النسخ الاحتياطي") **نسخة أمان إضافية** للبيانات والهيكل، بس **مو** الطريقة الأساسية للاسترجاع.

## المتطلبات (مرة وحدة، على الكمبيوتر)
1. **Docker Desktop** (لازم يكون شغّال).
2. **PostgreSQL** (عشان `psql`): https://www.postgresql.org/download/windows
3. **Node.js** (موجود عندك). استخدم `npx.cmd` و`npm.cmd` بدل `npx` و`npm` بـPowerShell.
4. رابط الاتصال بالقاعدة القديمة: Supabase Dashboard ثم **Connect** ثم **Session pooler** (نسخة URI، واستبدل `[YOUR-PASSWORD]` بكلمة سر القاعدة). احفظه بمتغير:
   ```powershell
   $OLD_DB_URL = "postgresql://postgres.xxxx:PASSWORD@aws-0-REGION.pooler.supabase.com:5432/postgres"
   ```

## الخطوة 1: نسخ قاعدة البيانات (حسب توثيق Supabase الرسمي)
```powershell
npx.cmd supabase db dump --db-url $OLD_DB_URL -f roles.sql --role-only
npx.cmd supabase db dump --db-url $OLD_DB_URL -f schema.sql
npx.cmd supabase db dump --db-url $OLD_DB_URL -f data.sql --use-copy --data-only
# تعريفات سياسات/تريغرات المخططات المُدارة (auth و storage): فيها on_auth_user_created و on_auth_phone_changed و21 سياسة تخزين
npx.cmd supabase link --project-ref urgvolxoddutleosyezb
npx.cmd supabase db diff --schema auth,storage --linked > auth-storage-changes.sql
```
بتطلع 4 ملفات: `roles.sql` و`schema.sql` و`data.sql` و`auth-storage-changes.sql`. **`data.sql` فيه كلمات سر مشفّرة وبيانات شخصية**، فخزّن الملفات بمكان آمن.

## الخطوة 2: نسخ ملفات الصور (حوالي 30 ميغا)
```powershell
$env:SUPABASE_URL = "https://urgvolxoddutleosyezb.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY = "<service_role من Project Settings > API Keys>"   # سري جداً
node tools/backup-storage.mjs storage-backup
```

## الخطوة 3: الأسرار (Secrets) — لازم تحفظ قيمها
ما بقدر أحد يقرأها من Supabase بعد ما تنحفظ، فاحتفظ بنسخة بمكان آمن (مدير كلمات سر):

**أسرار Edge Functions** (`npx.cmd supabase secrets set NAME=VALUE --project-ref NEW`):
`FIREBASE_SERVICE_ACCOUNT_B64`, `GOOGLE_PLAY_INTEGRITY_SERVICE_ACCOUNT_B64`, `ANDROID_KEY_ATTESTATION_ROOTS`, `RESEND_API_KEY`, `TOPUP_NOTIFICATION_EMAIL`, `TOPUP_NOTIFICATION_SECRET`, `ADS_CLEANUP_SECRET`, `EXCHANGE_RATE_UPDATE_SECRET`, `REFERRAL_RATE_LIMIT_SECRET`

**أسرار Vault بالقاعدة** (بنفس قيم الأسرار المقابلة): `ads_cleanup_secret`, `sooq_exchange_rate_update_secret`, `sooq_push_webhook_secret`, `topup_notification_secret`

**أسرار GitHub** (Settings ثم Secrets and variables ثم Actions): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (بتتغيّر للمشروع الجديد)، و`RELEASE_KEYSTORE_BASE`, `RELEASE_KEYSTORE_PASSWORD`, `RELEASE_KEY_ALIAS`, `RELEASE_KEY_PASSWORD` (توقيع التطبيق، بتبقى متل ما هي).

## الخطوة 4: الإعدادات اللي مو بالـdump (دوّنها)
- **Auth:** Authentication ثم Providers (Email مفعّل، وتأكيد الإيميل **مطفأ** لأن الإيميلات داخلية)، ثم URL Configuration وSMTP وحدود المعدّل.
- **Realtime:** الجداول المفعّلة: `ads`, `messages`, `user_notifications`, `featured_ad_campaigns`, `public_chat_messages`.
- **الإضافات:** `pg_cron`, `pg_net`, `supabase_vault`, `pgcrypto`, `uuid-ossp`.
- **المهام المجدولة (8):** بملف `docs/restore-cron-jobs.sql`.

## الاسترجاع على مشروع جديد
1. أنشئ مشروع Supabase جديد (يفضّل نفس المنطقة)، وفعّل الإضافات أعلاه من Dashboard ثم Database ثم Extensions.
2. خزّن رابط القاعدة الجديدة: `$NEW_DB_URL = "postgresql://postgres.NEWREF:PASSWORD@...:5432/postgres"`
3. إذا كنت تستخدم Vault: انسخ مفتاح التشفير الرئيسي للمشروع الجديد حسب توثيق Supabase (خطوة pgsodium/Vault root key) قبل الاسترجاع.
4. استرجع:
   ```powershell
   psql --single-transaction --variable ON_ERROR_STOP=1 `
     --file roles.sql --file schema.sql `
     --command "SET session_replication_role = replica" `
     --file data.sql --dbname $NEW_DB_URL
   psql --file auth-storage-changes.sql --dbname $NEW_DB_URL
   ```
   إذا ظهر خطأ صلاحيات `supabase_admin`، علّق الأسطر `ALTER ... OWNER TO "supabase_admin"` في `schema.sql` وأعد المحاولة.
5. **غيّر مرجع المشروع القديم** `urgvolxoddutleosyezb` داخل 3 دوال بالقاعدة: `send_push_webhook` و`notify_point_topup_request_email` و`notify_admin_request_email` (نفّذ `CREATE OR REPLACE` بعد تعديل الرابط).
6. أنشئ أسرار Vault ثم شغّل `docs/restore-cron-jobs.sql` (بعد استبدال `NEW_PROJECT_REF`).
7. فعّل Realtime للجداول الخمسة (Database ثم Publications).
8. انشر الدوال وضبط الأسرار:
   ```powershell
   npx.cmd supabase functions deploy --project-ref NEWREF
   npx.cmd supabase secrets set --project-ref NEWREF FIREBASE_SERVICE_ACCOUNT_B64=... (باقي الأسرار)
   ```
9. ارفع الصور:
   ```powershell
   $env:SUPABASE_URL = "https://NEWREF.supabase.co"
   $env:SUPABASE_SERVICE_ROLE_KEY = "<service_role الجديد>"
   node tools/restore-storage.mjs storage-backup
   ```
10. حدّث أسرار GitHub `VITE_SUPABASE_URL` و`VITE_SUPABASE_ANON_KEY` وملف `.env` المحلي، وابنِ ونشر تطبيق الأندرويد من جديد (التطبيق القديم مربوط بالمشروع القديم).
11. جلسات الدخول القديمة بتنتهي (مفتاح JWT جديد)، فالمستخدمين بيسجلوا دخول مرة وحدة بنفس كلمة السر.

## فحص بعد الاسترجاع
- عدد الصفوف بالجداول الرئيسية (`ads`, `profiles`, `user_points`) مطابق للقديم.
- تسجيل دخول بحساب أدمن، ثم فتح لوحة الإدارة.
- ظهور صور الإعلانات، وإرسال إشعار تجريبي، وتشغيل مهمة مجدولة يدوياً.

## بديل أسهل (إذا مشروعك على خطة مدفوعة)
من المشروع القديم: Database ثم Backups ثم **Restore to a new project**. بيستنسخ القاعدة والحسابات بدون أوامر، بس الصور والأسرار والـRealtime والدوال بتحتاج الخطوات 2 و3 و4 وما بعدها.
