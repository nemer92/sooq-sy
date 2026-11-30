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

type AdPayload = {
  category_id: number;
  city_id: number;
  title: string;
  description: string;
  price: number;
  currency: "SYP" | "USD";
  listing_type: "sale" | "donation";
  condition: "new" | "used" | "refurbished";
  is_demo: boolean;
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0;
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

function validatePayload(payload: unknown): AdPayload | null {
  if (!payload || typeof payload !== "object") return null;

  const value = payload as Record<string, unknown>;

  if (
    !isPositiveInteger(value.category_id) ||
    !isPositiveInteger(value.city_id) ||
    typeof value.title !== "string" ||
    typeof value.description !== "string" ||
    typeof value.price !== "number" ||
    !Number.isFinite(value.price) ||
    value.price < 0 ||
    !["SYP", "USD"].includes(String(value.currency)) ||
    !["sale", "donation"].includes(String(value.listing_type)) ||
    !["new", "used", "refurbished"].includes(String(value.condition)) ||
    (value.is_demo !== undefined && typeof value.is_demo !== "boolean")
  ) {
    return null;
  }

  const title = value.title.trim();
  const description = value.description.trim();

  if (title.length < 5 || title.length > 150) return null;
  if (description.length < 10 || description.length > 10000) return null;

  if (value.listing_type === "donation" && value.price !== 0) {
    return null;
  }

  return {
    category_id: value.category_id,
    city_id: value.city_id,
    title,
    description,
    price: value.price,
    currency: value.currency as "SYP" | "USD",
    listing_type: value.listing_type as "sale" | "donation",
    condition: value.condition as "new" | "used" | "refurbished",
    is_demo: value.is_demo === true,
  };
}

async function createTeamAd(
  adminId: string,
  body: Record<string, unknown>,
) {
  const payload = validatePayload(body.payload);
  const imageCount = body.image_count;

  if (!payload) {
    return jsonResponse({ error: "بيانات الإعلان غير صحيحة." }, 400);
  }

  if (
    typeof imageCount !== "number" ||
    !Number.isInteger(imageCount) ||
    imageCount < 1 ||
    imageCount > 3
  ) {
    return jsonResponse({
      error: "يجب اختيار صورة واحدة على الأقل وبحد أقصى 3 صور.",
    }, 400);
  }

  const { data: category, error: categoryError } = await adminClient
    .from("categories")
    .select("id")
    .eq("id", payload.category_id)
    .eq("is_active", true)
    .maybeSingle();

  if (categoryError || !category) {
    return jsonResponse({
      error: "التصنيف المختار غير موجود أو غير متاح.",
    }, 400);
  }

  const { data: city, error: cityError } = await adminClient
    .from("cities")
    .select("id")
    .eq("id", payload.city_id)
    .eq("is_active", true)
    .maybeSingle();

  if (cityError || !city) {
    return jsonResponse({
      error: "المدينة المختارة غير موجودة أو غير متاحة.",
    }, 400);
  }

  const submissionKey = crypto.randomUUID();

  const { data: ad, error: insertError } = await adminClient
    .from("ads")
    .insert({
      ...payload,
      user_id: adminId,
      store_id: null,
      requested_featured: false,
      is_team_ad: true,
      status: "uploading",
      expected_image_count: imageCount,
      submission_key: submissionKey,
      published_at: null,
    })
    .select("id")
    .single();

  if (insertError || !ad) {
    console.error("TEAM_AD_CREATE_ERROR:", insertError);
    return jsonResponse({ error: "تعذر إنشاء مسودة الإعلان." }, 500);
  }

  return jsonResponse({
    success: true,
    ad_id: ad.id,
    submission_key: submissionKey,
  });
}

async function getTeamAd(adminId: string, adId: unknown) {
  if (typeof adId !== "string" || !adId.trim()) {
    return { ad: null, error: "معرّف الإعلان غير صالح." };
  }

  const { data: ad, error } = await adminClient
    .from("ads")
    .select("id,user_id,is_team_ad,status,expected_image_count")
    .eq("id", adId)
    .eq("user_id", adminId)
    .eq("is_team_ad", true)
    .maybeSingle();

  if (error || !ad) {
    return { ad: null, error: "الإعلان غير موجود أو لا تملك صلاحية التعامل معه." };
  }

  return { ad, error: null };
}

async function verifyTeamAdImages(
  adminId: string,
  ad: {
    id: string;
    expected_image_count: number;
  },
) {
  const { data: records, error: recordsError } = await adminClient
    .from("ad_images")
    .select("image_path,sort_order")
    .eq("ad_id", ad.id)
    .order("sort_order", { ascending: true });

  if (recordsError) {
    return { ok: false, error: "تعذر التحقق من سجلات الصور." };
  }

  if (
    !records ||
    records.length !== ad.expected_image_count ||
    records.length < 1 ||
    records.length > 3
  ) {
    return { ok: false, error: "عدد الصور المسجلة لا يطابق العدد المطلوب." };
  }

  const prefix = `${adminId}/${ad.id}/`;
  const paths = records.map((record) => record.image_path);

  if (
    paths.some((path) =>
      typeof path !== "string" ||
      !path.startsWith(prefix) ||
      path.length <= prefix.length
    ) ||
    new Set(paths).size !== paths.length
  ) {
    return { ok: false, error: "مسارات الصور غير صالحة." };
  }

  const { data: objects, error: storageError } =
    await adminClient.storage
      .from("ad-images")
      .list(`${adminId}/${ad.id}`, { limit: 100 });

  if (storageError || !objects) {
    return { ok: false, error: "تعذر التحقق من ملفات الصور في التخزين." };
  }

  const storedPaths = new Set(
    objects.map((object) => `${prefix}${object.name}`),
  );

  if (!paths.every((path) => storedPaths.has(path))) {
    return { ok: false, error: "بعض ملفات الصور غير موجودة في التخزين." };
  }

  return { ok: true, error: null };
}

async function publishTeamAd(
  adminId: string,
  body: Record<string, unknown>,
) {
  const { ad, error } = await getTeamAd(adminId, body.ad_id);

  if (!ad) return jsonResponse({ error }, 404);

  if (ad.status === "approved") {
    return jsonResponse({ success: true, ad_id: ad.id, already_published: true });
  }

  if (ad.status !== "uploading" && ad.status !== "pending") {
    return jsonResponse({
      error: "لا يمكن نشر الإعلان بهذه الحالة.",
    }, 409);
  }

  const imageCheck = await verifyTeamAdImages(adminId, ad);

  if (!imageCheck.ok) {
    return jsonResponse({ error: imageCheck.error }, 400);
  }

  if (ad.status === "uploading") {
    const { error: pendingError } = await adminClient
      .from("ads")
      .update({ status: "pending" })
      .eq("id", ad.id)
      .eq("user_id", adminId)
      .eq("is_team_ad", true)
      .eq("status", "uploading");

    if (pendingError) {
      console.error("TEAM_AD_PENDING_ERROR:", pendingError);
      return jsonResponse({
        error: "تعذر إكمال تجهيز الإعلان. تحقق من الصور وحاول مجدداً.",
      }, 500);
    }
  }

  const { error: publishError } = await adminClient
    .from("ads")
    .update({
      status: "approved",
      published_at: new Date().toISOString(),
    })
    .eq("id", ad.id)
    .eq("user_id", adminId)
    .eq("is_team_ad", true)
    .eq("status", "pending");

  if (publishError) {
    console.error("TEAM_AD_PUBLISH_ERROR:", publishError);
    return jsonResponse({
      error: "تم تجهيز الإعلان لكن تعذر نشره. يمكنك إعادة المحاولة.",
    }, 500);
  }

  return jsonResponse({ success: true, ad_id: ad.id });
}

async function cancelTeamAd(
  adminId: string,
  body: Record<string, unknown>,
) {
  const { ad, error } = await getTeamAd(adminId, body.ad_id);

  if (!ad) return jsonResponse({ error }, 404);

  if (ad.status !== "uploading") {
    return jsonResponse({
      error: "يمكن إلغاء المسودات غير المنشورة فقط.",
    }, 409);
  }

  const folder = `${adminId}/${ad.id}`;

  const { data: objects, error: listError } =
    await adminClient.storage
      .from("ad-images")
      .list(folder, { limit: 100 });

  if (listError) {
    return jsonResponse({
      error: "تعذر قراءة ملفات الصور لتنظيف المسودة.",
    }, 500);
  }

  if (objects && objects.length > 0) {
    const paths = objects.map((object) => `${folder}/${object.name}`);

    const { error: removeError } = await adminClient.storage
      .from("ad-images")
      .remove(paths);

    if (removeError) {
      console.error("TEAM_AD_STORAGE_CLEANUP_ERROR:", removeError);
      return jsonResponse({
        error: "تعذر حذف بعض ملفات الصور. لم يتم حذف المسودة.",
      }, 500);
    }
  }

  const { error: imagesDeleteError } = await adminClient
    .from("ad_images")
    .delete()
    .eq("ad_id", ad.id);

  if (imagesDeleteError) {
    console.error("TEAM_AD_IMAGES_DELETE_ERROR:", imagesDeleteError);
    return jsonResponse({
      error: "تعذر حذف سجلات صور المسودة.",
    }, 500);
  }

  const { error: adDeleteError } = await adminClient
    .from("ads")
    .delete()
    .eq("id", ad.id)
    .eq("user_id", adminId)
    .eq("is_team_ad", true)
    .eq("status", "uploading");

  if (adDeleteError) {
    console.error("TEAM_AD_DELETE_ERROR:", adDeleteError);
    return jsonResponse({
      error: "تعذر حذف مسودة الإعلان.",
    }, 500);
  }

  return jsonResponse({ success: true, ad_id: ad.id });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({
      error: "Server configuration is incomplete.",
    }, 500);
  }

  try {
    const adminId = await verifyAdmin(request);

    if (!adminId) {
      return jsonResponse({
        error: "غير مصرح. يجب تسجيل الدخول بحساب مدير.",
      }, 403);
    }

    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "بيانات الطلب غير صالحة." }, 400);
    }

    switch (body.action) {
      case "create":
        return await createTeamAd(adminId, body);

      case "publish":
        return await publishTeamAd(adminId, body);

      case "cancel":
        return await cancelTeamAd(adminId, body);

      default:
        return jsonResponse({ error: "عملية غير معروفة." }, 400);
    }
  } catch (error) {
    console.error("ADMIN_CREATE_AD_ERROR:", error);
    return jsonResponse({
      error: "حدث خطأ داخلي أثناء معالجة الإعلان.",
    }, 500);
  }
});

