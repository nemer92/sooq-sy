
const FIREBASE_PROJECT_ID = "sooq-sy-ca531";

function base64UrlEncode(value: string | Uint8Array): string {
  const bytes =
    typeof value === "string" ? new TextEncoder().encode(value) : value;

  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodePrivateKey(pem: string): Uint8Array {
  const base64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");

  const binary = atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function getFirebaseAccessToken(serviceAccount: {
  client_email: string;
  private_key: string;
  token_uri: string;
}) {
  const now = Math.floor(Date.now() / 1000);

  const header = base64UrlEncode(
    JSON.stringify({ alg: "RS256", typ: "JWT" }),
  );

  const claims = base64UrlEncode(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: serviceAccount.token_uri,
      iat: now,
      exp: now + 3600,
    }),
  );

  const unsignedToken = `${header}.${claims}`;

const privateKeyData = decodePrivateKey(serviceAccount.private_key);

const privateKeyBuffer = new ArrayBuffer(privateKeyData.byteLength);
new Uint8Array(privateKeyBuffer).set(privateKeyData);

const privateKey = await crypto.subtle.importKey(
  "pkcs8",
  privateKeyBuffer,
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256",
    },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    privateKey,
    new TextEncoder().encode(unsignedToken),
  );

  const assertion =
    `${unsignedToken}.${base64UrlEncode(new Uint8Array(signature))}`;

  const response = await fetch(serviceAccount.token_uri, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.access_token) {
    throw new Error("Firebase authentication failed.");
  }

  return result.access_token as string;
}

async function getRows(
  table: string,
  filters: Record<string, string>,
  serviceKey: string,
  supabaseUrl: string,
) {
  const params = new URLSearchParams({ select: "*" });

  for (const [key, value] of Object.entries(filters)) {
    params.set(key, value);
  }

  const response = await fetch(
    `${supabaseUrl}/rest/v1/${table}?${params.toString()}`,
    {
      headers: {
        apikey: serviceKey,
      },
    },
  );

  if (!response.ok) {
    console.error("Supabase read failed:", {
      table,
      status: response.status,
    });

    throw new Error(`Could not read ${table} from Supabase.`);
  }

  const rows = await response.json();



  return rows;
}



async function sendToDevice(
  token: string,
  accessToken: string,
  title: string,
  body: string,
  data: Record<string, string>,
  platform = "android",
): Promise<{ sent: boolean; unregister: boolean }> {
  // الويب/آيفون PWA: رسالة data فقط، وعرض الإشعار يتم داخل service worker
  const message = platform === "web"
    ? {
      token,
      data: { ...data, title, body },
      webpush: {
        headers: { Urgency: "high", TTL: "86400" },
      },
    }
    : {
      token,
      notification: { title, body },
      data,
      android: {
        priority: "HIGH",
      },
    };

  const response = await fetch(
    `https://fcm.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/messages:send`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message }),
    },
  );

  const responseText = await response.text();
  let result: any = {};

  try {
    result = responseText ? JSON.parse(responseText) : {};
  } catch {
    result = {};
  }

  if (!response.ok) {
    const unregister =
      result?.error?.message === "NotRegistered" ||
      result?.error?.details?.some(
        (detail: any) => detail?.errorCode === "UNREGISTERED",
      ) === true;

    console.error("FCM delivery failed:", {
      status: response.status,
      unregister,
      errorCode: result?.error?.status ?? null,
    });

    return { sent: false, unregister };
  }

  return { sent: true, unregister: false };
}

async function deletePushToken(
  deviceId: string,
  serviceKey: string,
  supabaseUrl: string,
): Promise<boolean> {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/push_tokens?id=eq.${encodeURIComponent(deviceId)}`,
    {
      method: "DELETE",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Prefer: "return=minimal",
      },
    },
  );

  if (!response.ok) {
    console.error("Invalid push token cleanup failed:", {
      status: response.status,
    });
    return false;
  }

  return true;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
const suppliedSecret = request.headers.get("x-webhook-secret");

const serviceAccountEncoded = Deno.env.get(
  "FIREBASE_SERVICE_ACCOUNT_B64",
);

const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");

if (!secretKeysRaw) {
  throw new Error("Supabase secret keys are missing.");
}

const secretKeys = JSON.parse(secretKeysRaw);
const serviceKey = secretKeys.default;
const supabaseUrl = Deno.env.get("SUPABASE_URL");

if (!serviceAccountEncoded || !serviceKey || !supabaseUrl) {
  throw new Error("Required server configuration is missing.");
}

if (!suppliedSecret) {
  return new Response("Unauthorized", { status: 401 });
}

const verifyResponse = await fetch(
  `${supabaseUrl}/rest/v1/rpc/verify_push_webhook_secret`,
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": serviceKey,
      "Authorization": `Bearer ${serviceKey}`,
    },
    body: JSON.stringify({
      p_supplied_secret: suppliedSecret,
    }),
  },
);

if (!verifyResponse.ok) {
  console.error(
    "Push secret verification failed:",
    verifyResponse.status,
    await verifyResponse.text(),
  );

  throw new Error("Push authentication verification failed.");
}

const secretsMatch = await verifyResponse.json();

if (secretsMatch !== true) {
  return new Response("Unauthorized", { status: 401 });
}
    const serviceAccountJson = new TextDecoder().decode(
      Uint8Array.from(atob(serviceAccountEncoded), (char) =>
        char.charCodeAt(0)
      ),
    );

    const serviceAccount = JSON.parse(serviceAccountJson);

    if (serviceAccount.project_id !== FIREBASE_PROJECT_ID) {
      throw new Error("Firebase project ID mismatch.");
    }

    const event = await request.json();
    const table = event.table;
    const record = event.record;

    if (!record || !["messages", "user_notifications"].includes(table)) {
      return Response.json({ error: "Unsupported event" }, { status: 400 });
    }

    let recipientId: string;
    let title: string;
    let body: string;
    let data: Record<string, string>;

    if (table === "messages") {
      const message = record;

      if (
        !message.conversation_id ||
        !message.sender_id ||
        !message.body
      ) {
        return Response.json({ error: "Invalid message record" }, {
          status: 400,
        });
      }


      const conversations = await getRows(
        "conversations",
        { id: `eq.${message.conversation_id}` },
        serviceKey,
        supabaseUrl,
      );

      const conversation = conversations[0];

      if (!conversation) {
        return Response.json({ error: "Conversation not found" }, {
          status: 404,
        });
      }

      if (message.sender_id === conversation.buyer_id) {
        recipientId = conversation.seller_id;
      } else if (message.sender_id === conversation.seller_id) {
        recipientId = conversation.buyer_id;
      } else {
        return Response.json({ error: "Sender is not a participant" }, {
          status: 403,
        });
      }

      title = "رسالة جديدة";
      body = String(message.body).slice(0, 180);

      data = {
        type: "message",
        conversation_id: String(message.conversation_id),
        message_id: String(message.id),
      };
    } else {
      const userNotification = record;

      if (!userNotification.user_id || !userNotification.notification_id) {
        return Response.json({ error: "Invalid notification record" }, {
          status: 400,
        });
      }

      recipientId = userNotification.user_id;

      const notifications = await getRows(
        "notifications",
        { id: `eq.${userNotification.notification_id}` },
        serviceKey,
        supabaseUrl,
      );

      const notification = notifications[0];

      if (!notification) {
        return Response.json({ error: "Notification not found" }, {
          status: 404,
        });
      }

      title = String(notification.title);
      body = String(notification.body).slice(0, 180);

      data = {
        type: "admin_notification",
        notification_id: String(userNotification.notification_id),
        user_notification_id: String(userNotification.id),
        link: notification.link ? String(notification.link) : "",
      };
    }

    const devices = await getRows(
      "push_tokens",
      { user_id: `eq.${recipientId}` },
      serviceKey,
      supabaseUrl,
    );

    if (!devices.length) {
      return Response.json({
        success: true,
        sent: 0,
        message: "No registered devices for recipient.",
      });
    }

    const accessToken = await getFirebaseAccessToken(serviceAccount);

    const results = await Promise.all(
      devices.map(async (device: { id: string; token: string; platform?: string }) => {
        const result = await sendToDevice(
          device.token,
          accessToken,
          title,
          body,
          data,
          device.platform === "web" ? "web" : "android",
        );

        if (result.unregister) {
          await deletePushToken(device.id, serviceKey, supabaseUrl);
        }

        return result;
      }),
    );

    const sent = results.filter((result) => result.sent).length;

    return Response.json({
      success: true,
      sent,
      failed: results.length - sent,
    });
  } catch (error) {
    console.error("send-push error:", error);

    return Response.json(
      { error: "Push notification processing failed." },
      { status: 500 },
    );
  }
});
