import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

export default {
  fetch: withSupabase({ auth: "user" }, async (_req, ctx) => {
    try {
      const userId = ctx.userClaims?.id;

      if (!userId) {
        return Response.json(
          { error: "يجب تسجيل الدخول أولاً." },
          { status: 401 }
        );
      }

      const body = await _req.json();
      const phone = String(body.phone ?? "").trim();

      if (!/^09[0-9]{8}$/.test(phone)) {
        return Response.json(
          { error: "يرجى إدخال رقم موبايل سوري صحيح." },
          { status: 400 }
        );
      }

      const { data: profile, error: profileError } =
        await ctx.supabaseAdmin
          .from("private_profiles")
          .select("phone")
          .eq("user_id", userId)
          .maybeSingle();

      if (profileError || !profile?.phone) {
        return Response.json(
          { error: "تعذر العثور على رقم الموبايل الحالي." },
          { status: 404 }
        );
      }

      const oldPhone = profile.phone;

      if (oldPhone === phone) {
        return Response.json({
          success: true,
          message: "هذا هو رقم الموبايل الحالي بالفعل.",
        });
      }

      const { data: existingPhone, error: checkError } =
        await ctx.supabaseAdmin
          .from("private_profiles")
          .select("user_id")
          .eq("phone", phone)
          .maybeSingle();

      if (checkError) {
        throw checkError;
      }

      if (existingPhone) {
        return Response.json(
          { error: "رقم الموبايل مستخدم من حساب آخر." },
          { status: 409 }
        );
      }

      const { data: authUser, error: authReadError } =
        await ctx.supabaseAdmin.auth.admin.getUserById(userId);

      if (authReadError || !authUser.user?.email) {
        throw new Error("تعذر قراءة بيانات تسجيل الدخول الحالية.");
      }

      const oldEmail = authUser.user.email;
      const newEmail = `phone.${phone}@login.sooq.sy`;

      const { error: authUpdateError } =
        await ctx.supabaseAdmin.auth.admin.updateUserById(
          userId,
          {
            email: newEmail,
            email_confirm: true,
          }
        );

      if (authUpdateError) {
        throw authUpdateError;
      }

      const { data: updatedProfile, error: phoneUpdateError } =
        await ctx.supabaseAdmin
          .from("private_profiles")
          .update({ phone })
          .eq("user_id", userId)
          .select("user_id")
          .maybeSingle();

      if (phoneUpdateError || !updatedProfile) {
        const { error: rollbackError } =
          await ctx.supabaseAdmin.auth.admin.updateUserById(
            userId,
            { email: oldEmail, email_confirm: true }
          );

        if (rollbackError) {
          console.error("Email rollback failed:", rollbackError.message);
        }

        throw phoneUpdateError || new Error(
          "تعذر تحديث رقم الموبايل في قاعدة البيانات."
        );
      }

      return Response.json({
        success: true,
        message: "تم تغيير رقم الموبايل بنجاح.",
      });

    } catch (error) {
      console.error("Update user phone error:", error);

      return Response.json(
        { error: "حدث خطأ أثناء تحديث رقم الموبايل." },
        { status: 500 }
      );
    }
  }),
};
