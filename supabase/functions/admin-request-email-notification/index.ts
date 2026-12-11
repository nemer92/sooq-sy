
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-topup-notification-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;

  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("ar");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const expectedSecret = Deno.env.get(
      "TOPUP_NOTIFICATION_SECRET",
    );
    const suppliedSecret =
      req.headers.get("x-topup-notification-secret") ?? "";

    if (
      !expectedSecret ||
      !safeEqual(suppliedSecret, expectedSecret)
    ) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const recipient = Deno.env.get("TOPUP_NOTIFICATION_EMAIL");

    if (!supabaseUrl || !serviceKey || !resendKey || !recipient) {
      return jsonResponse(
        { error: "Missing server configuration" },
        500,
      );
    }

    const body = await req.json();
    const requestId = body?.request_id;
    const requestType = body?.request_type;

if (
  typeof requestId !== "string" ||
  !requestId ||
  typeof requestType !== "string" ||
  !["verification", "subscription"].includes(requestType)
) {
      return jsonResponse({ error: "Invalid request data" }, 400);
    }

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    let request: Record<string, any> | null = null;
    let planName = "";
    let planPrice = "";

    if (requestType === "verification") {
      const { data, error } = await supabase
        .from("account_verifications")
        .select("id,user_id,status,phone,payment_reference,created_at")
        .eq("id", requestId)
        .maybeSingle();

      if (error || !data) {
        return jsonResponse(
          { error: "Verification request not found" },
          404,
        );
      }

      request = data;
    } else {
      const { data, error } = await supabase
        .from("subscription_points_requests")
        .select("id,user_id,plan_id,phone,points_cost,status,created_at")
        .eq("id", requestId)
        .maybeSingle();

      if (error || !data) {
        return jsonResponse(
          { error: "Subscription request not found" },
          404,
        );
      }

      request = data;

      const { data: plan } = await supabase
        .from("subscription_plans")
        .select("name,price_usd,duration_months")
        .eq("id", data.plan_id)
        .maybeSingle();

      planName = plan?.name ?? "باقة غير محددة";
      planPrice = plan?.price_usd != null
        ? Number(plan.price_usd).toFixed(2)
        : "غير محدد";

      request = {
        ...request,
        duration_months: plan?.duration_months ?? null,
      };
    }

    const [profileResult, phoneResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("display_name")
        .eq("id", request.user_id)
        .maybeSingle(),
      supabase
        .from("private_profiles")
        .select("phone")
        .eq("user_id", request.user_id)
        .maybeSingle(),
    ]);

    const name = profileResult.data?.display_name || "غير محدد";
    const phone =
      request.phone ||
      phoneResult.data?.phone ||
      "غير محدد";

    const isVerification = requestType === "verification";

    const title = isVerification
      ? "طلب توثيق حساب جديد"
      : "طلب اشتراك باقة جديد";

    const details = isVerification
      ? `
        <tr><td style="padding:8px;border:1px solid #ddd">تكلفة الطلب</td><td style="padding:8px;border:1px solid #ddd">200 نقطة</td></tr>
        <tr><td style="padding:8px;border:1px solid #ddd">مرجع الدفع</td><td style="padding:8px;border:1px solid #ddd">${escapeHtml(request.payment_reference || "غير محدد")}</td></tr>
      `
      : `
        <tr><td style="padding:8px;border:1px solid #ddd">الباقة</td><td style="padding:8px;border:1px solid #ddd">${escapeHtml(planName)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #ddd">سعر الباقة</td><td style="padding:8px;border:1px solid #ddd">$${escapeHtml(planPrice)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #ddd">مدة الاشتراك</td><td style="padding:8px;border:1px solid #ddd">${escapeHtml(request.duration_months ?? "غير محدد")} شهر</td></tr>
        <tr><td style="padding:8px;border:1px solid #ddd">النقاط المخصومة</td><td style="padding:8px;border:1px solid #ddd">${escapeHtml(request.points_cost)}</td></tr>
      `;

    const html = `
      <div dir="rtl" style="font-family:Arial,sans-serif;line-height:2;color:#222">
        <h2>${title} - سوق سوريا</h2>
        <p>تم إنشاء طلب جديد ويحتاج إلى مراجعة الإدارة.</p>

        <table style="border-collapse:collapse;width:100%;max-width:600px">
          <tr>
            <td style="padding:8px;border:1px solid #ddd">رقم الطلب</td>
            <td style="padding:8px;border:1px solid #ddd">${escapeHtml(request.id)}</td>
          </tr>
          <tr>
            <td style="padding:8px;border:1px solid #ddd">اسم المستخدم</td>
            <td style="padding:8px;border:1px solid #ddd">${escapeHtml(name)}</td>
          </tr>
          <tr>
            <td style="padding:8px;border:1px solid #ddd">رقم الهاتف</td>
            <td style="padding:8px;border:1px solid #ddd">${escapeHtml(phone)}</td>
          </tr>
          ${details}
          <tr>
            <td style="padding:8px;border:1px solid #ddd">الحالة</td>
            <td style="padding:8px;border:1px solid #ddd">${escapeHtml(request.status)}</td>
          </tr>
          <tr>
            <td style="padding:8px;border:1px solid #ddd">تاريخ الطلب</td>
            <td style="padding:8px;border:1px solid #ddd">${escapeHtml(formatDate(request.created_at))}</td>
          </tr>
        </table>
      </div>
    `;

    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Sooqsy <onboarding@resend.dev>",
        to: [recipient],
        subject: `${title} - ${name}`,
        html,
      }),
    });

    const emailResult = await emailResponse.json();

    if (!emailResponse.ok) {
      console.error("Resend error:", emailResult);
      return jsonResponse(
        { error: "Email provider rejected the request" },
        502,
      );
    }

    return jsonResponse({
      success: true,
      email_id: emailResult.id,
    });
  } catch (error) {
    console.error("Admin request notification error:", error);
    return jsonResponse(
      { error: "Internal server error" },
      500,
    );
  }
});
