// Supabase Edge Function (FREE Tier): send-admin-push
// Sends signed Web Push notifications to all subscribed admin devices on new DB INSERTs.
// Deploy: supabase functions deploy send-admin-push --no-verify-jwt
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") || "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") || "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com";
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET") || "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}


function timingSafeEqualStr(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  // بلا سر مضبوط تُرفض كل الطلبات (مقارنة ثابتة الزمن)
  const providedSecret = req.headers.get("x-garak-webhook-secret") || "";
  if (!WEBHOOK_SECRET || !timingSafeEqualStr(providedSecret, WEBHOOK_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !SUPABASE_URL || !SERVICE_KEY) {
    return new Response("Missing VAPID/Supabase env secrets", { status: 500 });
  }

  let body: { table?: string; record?: Record<string, unknown> } = {};
  try { body = await req.json(); } catch { return new Response("Bad JSON", { status: 400 }); }

  const table = body.table || "";
  const rec = body.record || {};

  let title = "جارك — تنبيه إدارة جديد";
  let text = "يوجد تحديث جديد بانتظار المراجعة.";
  if (table === "delivery_orders") {
    title = "📦 طلب توصيل جديد";
    text = `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim() || text;
  } else if (table === "couriers") {
    title = "🛵 مندوب جديد بانتظار الاعتماد";
    text = `${rec.name || "مندوب"} — ${rec.vehicle || ""}`.trim();
  } else if (table === "courier_reviews") {
    title = "⭐ تقييم مندوب جديد";
    text = `${rec.author || "عميل"} (${rec.stars || 5} نجوم): ${rec.text || ""}`.trim();
  } else if (table === "reviews") {
    title = "⭐ تقييم نشاط جديد";
    text = `${rec.author || "عميل"} (${rec.stars || 5} نجوم): ${rec.text || ""}`.trim();
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
  const { data: subs, error } = await supabase.from("push_subscriptions").select("endpoint,p256dh,auth");
  if (error) { console.error("push_subscriptions query failed:", error.message); return new Response("Database error", { status: 500 }); }

  const payload = JSON.stringify({ title, body: text, url: "./", tag: `garak-${table}` });
  let sent = 0;

  await Promise.all((subs || []).map(async (s) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload
      );
      sent++;
    } catch (err: unknown) {
      const status = (err as { statusCode?: number })?.statusCode;
      if (status === 404 || status === 410) {
        await supabase.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      }
    }
  }));

  return new Response(JSON.stringify({ ok: true, sent }), {
    headers: { "Content-Type": "application/json" }
  });
});
