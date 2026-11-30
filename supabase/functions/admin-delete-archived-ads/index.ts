import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const adminClient = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

async function verifyAdmin(request: Request): Promise<string | null> {
  const authorization = request.headers.get("Authorization");

  if (!authorization?.startsWith("Bearer ")) return null;

  const token = authorization.slice(7).trim();

  if (!token || !supabaseUrl || !anonKey) return null;

  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: "GET",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) return null;

  const user = await response.json();

  if (typeof user.id !== "string") return null;

  const { data: admin, error } = await adminClient
    .from("admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !admin) return null;

  const { data: bans, error: bansError } = await adminClient
    .from("user_bans")
    .select("ban_type,banned_until")
    .eq("user_id", user.id)
    .is("lifted_at", null);

  if (bansError) return null;

  const now = Date.now();

  const hasActiveBan = (bans ?? []).some(
    (ban) =>
      ban.ban_type === "permanent" ||
      (ban.banned_until !== null &&
        new Date(ban.banned_until).getTime() > now)
  );

  if (hasActiveBan) return null;

  return user.id;
}

async function deleteArchivedAds() {
  let deletedAdsCount = 0;
  let queuedImagesCount = 0;
  let completed = false;

  const maxBatches = 1000;

  for (let batch = 0; batch < maxBatches; batch++) {
    const { data, error } = await adminClient.rpc(
      "prepare_archived_ads_cleanup"
    );

    if (error) {
      console.error("ARCHIVED_ADS_CLEANUP_RPC_ERROR:", error);
      throw new Error("تعذر تجهيز إحدى دفعات حذف الإعلانات المؤرشفة.");
    }

    const result = Array.isArray(data) ? data[0] : data;

    if (
      !result ||
      typeof result.deleted_ads_count !== "number" ||
      typeof result.queued_images_count !== "number" ||
      result.deleted_ads_count < 0 ||
      result.queued_images_count < 0
    ) {
      throw new Error("استجابة دالة تنظيف الإعلانات غير صالحة.");
    }

    deletedAdsCount += result.deleted_ads_count;
    queuedImagesCount += result.queued_images_count;

    if (result.deleted_ads_count === 0) {
      completed = true;
      break;
    }
  }

  if (!completed) {
    throw new Error("تم بلوغ الحد الأقصى لدفعات التنظيف. يجب إعادة المحاولة.");
  }

  const { count: remainingAdsCount, error: countError } =
    await adminClient
      .from("ads")
      .select("id", { count: "exact", head: true })
      .eq("status", "archived");

  if (countError || remainingAdsCount === null) {
    throw new Error("تم تنفيذ عملية التنظيف، لكن تعذر حساب الإعلانات المتبقية.");
  }

  return {
    success: true,
    deletedAdsCount,
    skippedAdsCount: remainingAdsCount,
    failedAdsCount: 0,
    queuedImagesCount,
    imageCleanupFailedCount: 0,
  };
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse(
      { error: "Server configuration is incomplete." },
      500
    );
  }

  try {
    const adminId = await verifyAdmin(request);

    if (!adminId) {
      return jsonResponse(
        { error: "غير مصرح. يجب تسجيل الدخول بحساب مدير." },
        403
      );
    }

    const result = await deleteArchivedAds();

    return jsonResponse(result);
  } catch (error) {
    console.error("ADMIN_DELETE_ARCHIVED_ADS_ERROR:", error);

    return jsonResponse(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "حدث خطأ داخلي أثناء حذف الإعلانات المؤرشفة.",
      },
      500
    );
  }
});

