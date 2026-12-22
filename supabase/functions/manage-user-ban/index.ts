import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@^1";

interface ReqPayload {
  action: "ban" | "unban";
  user_id: string;
  ban_type?: "temporary" | "permanent";
  reason?: string;
  duration_hours?: number;
}

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    try {
      if (req.method !== "POST") {
        return Response.json(
          { error: "Method not allowed" },
          { status: 405 }
        );
      }

      // التأكد أن المنفذ مدير
      const { data: isAdmin, error: adminError } =
        await ctx.supabase.rpc("is_admin");

      if (adminError || !isAdmin) {
        return Response.json(
          { error: "غير مصرح لك بتنفيذ هذه العملية." },
          { status: 403 }
        );
      }

      const adminId = ctx.userClaims?.id;

      if (!adminId) {
        return Response.json(
          { error: "تعذر تحديد هوية المدير." },
          { status: 401 }
        );
      }

      const payload: ReqPayload = await req.json();

      const {
        action,
        user_id,
        ban_type,
        reason,
        duration_hours,
      } = payload;

      if (
        !user_id ||
        !["ban", "unban"].includes(action)
      ) {
        return Response.json(
          { error: "البيانات المرسلة غير صحيحة." },
          { status: 400 }
        );
      }

      if (user_id === adminId) {
        return Response.json(
          { error: "لا يمكنك حظر حسابك الحالي." },
          { status: 400 }
        );
      }

      // منع استهداف حساب مدير آخر
      const { data: targetAdmin } = await ctx.supabaseAdmin
        .from("admins")
        .select("user_id")
        .eq("user_id", user_id)
        .maybeSingle();

      if (targetAdmin) {
        return Response.json(
          { error: "لا يمكن حظر حساب إداري." },
          { status: 400 }
        );
      }

      // التأكد من وجود الحساب
      const { data: targetUser, error: userError } =
        await ctx.supabaseAdmin.auth.admin.getUserById(user_id);

      if (userError || !targetUser.user) {
        return Response.json(
          { error: "المستخدم غير موجود." },
          { status: 404 }
        );
      }

      // فك الحظر
      if (action === "unban") {
        const { error: authError } =
          await ctx.supabaseAdmin.auth.admin.updateUserById(
            user_id,
            { ban_duration: "none" }
          );

        if (authError) throw authError;

        const { error: dbError } = await ctx.supabaseAdmin
          .from("user_bans")
          .update({
            lifted_at: new Date().toISOString(),
            lifted_by: adminId,
          })
          .eq("user_id", user_id)
          .is("lifted_at", null);

        if (dbError) throw dbError;

        return Response.json({
          success: true,
          message: "تم فك الحظر بنجاح.",
        });
      }

      // التحقق من بيانات الحظر
      if (
        !["temporary", "permanent"].includes(ban_type ?? "") ||
        !reason?.trim()
      ) {
        return Response.json(
          { error: "حدد نوع الحظر وسبب الحظر." },
          { status: 400 }
        );
      }

      let banDuration: string;
      let bannedUntil: string | null = null;

      if (ban_type === "permanent") {
        banDuration = "876000h";
      } else {
        if (
          !Number.isInteger(duration_hours) ||
          duration_hours! < 1 ||
          duration_hours! > 876000
        ) {
          return Response.json(
            { error: "مدة الحظر غير صحيحة." },
            { status: 400 }
          );
        }

        banDuration = `${duration_hours}h`;

        bannedUntil = new Date(
          Date.now() + duration_hours! * 60 * 60 * 1000
        ).toISOString();
      }

      // تطبيق الحظر على حساب Supabase Auth
      const { error: authError } =
        await ctx.supabaseAdmin.auth.admin.updateUserById(
          user_id,
          { ban_duration: banDuration }
        );

      if (authError) throw authError;

      // تسجيل الحظر في قاعدة البيانات
      const { data: newBan, error: insertError } =
        await ctx.supabaseAdmin
          .from("user_bans")
          .insert({
            user_id,
            ban_type,
            reason: reason.trim(),
            banned_until: bannedUntil,
            banned_by: adminId,
          })
          .select("id")
          .single();

      if (insertError) {
        await ctx.supabaseAdmin.auth.admin.updateUserById(
          user_id,
          { ban_duration: "none" }
        );

        throw insertError;
      }

      // إغلاق سجلات الحظر السابقة غير المرفوعة
      await ctx.supabaseAdmin
        .from("user_bans")
        .update({
          lifted_at: new Date().toISOString(),
          lifted_by: adminId,
        })
        .eq("user_id", user_id)
        .is("lifted_at", null)
        .neq("id", newBan.id);

      return Response.json({
        success: true,
        message: "تم حظر المستخدم بنجاح.",
      });

    } catch (error) {
      console.error("Manage user ban error:", error);

      return Response.json(
        {
          error: error instanceof Error
            ? error.message
            : "حدث خطأ أثناء تنفيذ العملية.",
        },
        { status: 500 }
      );
    }
  }),
};
