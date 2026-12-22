import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

const ADMIN_USER_ID = "2040e537-6308-4484-8744-ebaddf4b1587";

export default {
  fetch: withSupabase({ auth: "user" }, async (_req, ctx) => {
    try {
      // السماح لحساب المدير المحدد فقط
      const userId = ctx.userClaims?.id;

      if (!userId || userId !== ADMIN_USER_ID) {
        return Response.json(
          { error: "غير مصرح لك بتنفيذ هذه العملية." },
          { status: 403 }
        );
      }

      // التأكد من أن الحساب ما زال مديراً
      const { data: admin, error: adminError } = await ctx.supabaseAdmin
        .from("admins")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle();

      if (adminError || !admin) {
        return Response.json(
          { error: "تعذر التحقق من صلاحيات المدير." },
          { status: 403 }
        );
      }

      // جلب رقم المدير من الملف الخاص
      const { data: profile, error: profileError } =
        await ctx.supabaseAdmin
          .from("private_profiles")
          .select("phone")
          .eq("user_id", userId)
          .maybeSingle();

      if (profileError || !profile?.phone) {
        return Response.json(
          { error: "لم يتم العثور على رقم الموبايل المرتبط بالحساب." },
          { status: 400 }
        );
      }

      const phone = profile.phone;

      if (!/^09[0-9]{8}$/.test(phone)) {
        return Response.json(
          { error: "رقم الموبايل المحفوظ غير صالح." },
          { status: 400 }
        );
      }

      // إنشاء البريد الداخلي المطابق لكود تسجيل الدخول
      const internalEmail = `phone.${phone}@login.sooq.sy`;

      // تحديث البريد عبر واجهة Supabase الإدارية الرسمية
      const { error: updateError } =
        await ctx.supabaseAdmin.auth.admin.updateUserById(userId, {
          email: internalEmail,
          email_confirm: true,
        });

      if (updateError) {
        console.error("Admin email update failed:", updateError.message);

        return Response.json(
          { error: "تعذر تحديث بيانات تسجيل الدخول." },
          { status: 400 }
        );
      }

      return Response.json({
        success: true,
        message: "تم تحديث طريقة تسجيل دخول المدير بنجاح.",
      });
    } catch (error) {
      console.error("Update admin login error:", error);

      return Response.json(
        { error: "حدث خطأ داخلي أثناء تنفيذ العملية." },
        { status: 500 }
      );
    }
  }),
};
