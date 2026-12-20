-- يضيف عمود admin_note، ويرسل إشعاراً للمستخدم عند رفض طلب الانضمام كمندوب توصيل (مع السبب إن وُجد).
-- تم تطبيقه على قاعدة البيانات مباشرة؛ هذا الملف للتوثيق فقط.
ALTER TABLE public.delivery_applications ADD COLUMN IF NOT EXISTS admin_note text;

-- review_delivery_application(p_application_id uuid, p_approve boolean, p_admin_note text DEFAULT NULL)
--   عند الرفض: INSERT في notifications ثم user_notifications (يشغّل trigger الإشعار push_admin_notification)
