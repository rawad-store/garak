// Supabase Edge Function (FREE Tier): send-admin-push (v72 — Admin + Owner Response Push)
// Sends signed high-urgency Web Push notifications to:
//   - Admins on new DB INSERTs (delivery_orders, couriers, courier_reviews, reviews, listings, requests)
//   - Request/submission OWNERS on DB UPDATEs (order status, courier assigned, approval, verification, review published)
// Deploy: supabase functions deploy send-admin-push --no-verify-jwt
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") || "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") || "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com";
if (VAPID_SUBJECT === "mailto:admin@example.com") console.warn("[send-admin-push] VAPID_SUBJECT is using fallback; set a real mailto: address in Supabase Secrets.");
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

type PushJob = { ownerIds: string[]; title: string; body: string; tag: string; url?: string };

Deno.serve(async (req) => {
  const providedSecret = req.headers.get("x-garak-webhook-secret") || "";
  if (!WEBHOOK_SECRET || !timingSafeEqualStr(providedSecret, WEBHOOK_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !SUPABASE_URL || !SERVICE_KEY) {
    return new Response("Missing VAPID/Supabase env secrets", { status: 500 });
  }

  let body: {
    type?: string;
    table?: string;
    record?: Record<string, unknown>;
    old_record?: Record<string, unknown>;
  } = {};
  try { body = await req.json(); } catch { return new Response("Bad JSON", { status: 400 }); }

  const eventType = String(body.type || "INSERT").toUpperCase();
  const table = String(body.table || "");
  const rec = body.record || {};
  const oldRec = body.old_record || {};
  const recId = rec.id ? String(rec.id) : String(Date.now());

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

  async function getAdminIds(): Promise<string[]> {
    const { data } = await supabase.from("admins").select("uid");
    return (data || []).map((a: { uid?: string }) => String(a.uid || "")).filter(Boolean);
  }

  const jobs: PushJob[] = [];

  if (eventType === "INSERT") {
    const adminIds = await getAdminIds();
    if (table === "delivery_orders") {
      jobs.push({
        ownerIds: adminIds,
        title: "📦 طلب توصيل جديد",
        body: `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim() || "يوجد طلب توصيل جديد.",
        tag: `garak-adm-ord-${recId}`
      });
      if (rec.courier_id) {
        const { data: c } = await supabase.from("couriers").select("owner").eq("id", rec.courier_id).maybeSingle();
        if (c?.owner && !adminIds.includes(String(c.owner))) {
          jobs.push({
            ownerIds: [String(c.owner)],
            title: "🛵 طلب توصيل جديد مُسند إليك",
            body: `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim(),
            tag: `garak-cour-ord-${recId}`
          });
        }
      }
    } else if (table === "couriers") {
      jobs.push({
        ownerIds: adminIds,
        title: "🛵 مندوب جديد بانتظار الاعتماد",
        body: `${rec.name || "مندوب"} — ${rec.vehicle || ""}`.trim(),
        tag: `garak-adm-cour-${recId}`
      });
    } else if (table === "courier_reviews") {
      jobs.push({
        ownerIds: adminIds,
        title: "⭐ تقييم مندوب جديد",
        body: `${rec.author || "عميل"} (${rec.stars || 5} نجوم): ${rec.text || ""}`.trim(),
        tag: `garak-adm-crev-${recId}`
      });
    } else if (table === "reviews") {
      jobs.push({
        ownerIds: adminIds,
        title: "⭐ تقييم نشاط جديد",
        body: `${rec.author || "عميل"} (${rec.stars || 5} نجوم): ${rec.text || ""}`.trim(),
        tag: `garak-adm-rev-${recId}`
      });
    } else if (table === "listings" && rec.approved === false) {
      const ldata = (rec.data || {}) as Record<string, unknown>;
      jobs.push({
        ownerIds: adminIds,
        title: "🏪 نشاط جديد بانتظار المراجعة",
        body: String(ldata.name || "نشاط جديد"),
        tag: `garak-adm-list-${recId}`
      });
    } else if (table === "requests") {
      jobs.push({
        ownerIds: adminIds,
        title: "📣 طلب «مين عنده؟» جديد",
        body: `${rec.title || "طلب جديد"} — ${rec.village || ""}`.trim(),
        tag: `garak-adm-req-${recId}`
      });
    }
  } else if (eventType === "UPDATE") {
    if (table === "delivery_orders") {
      const owner = rec.owner ? String(rec.owner) : "";
      if (owner && oldRec.status !== rec.status) {
        const statusMap: Record<string, { title: string; body: string }> = {
          accepted: { title: "✅ تم قبول طلب التوصيل", body: `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim() },
          on_the_way: { title: "🛵 طلبك في الطريق إليك الآن", body: `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim() },
          delivered: { title: "🎉 تم تسليم طلبك بنجاح", body: "يمكنك الآن الدخول وتقييم المندوب." },
          cancelled: { title: "❌ تم إلغاء طلب التوصيل", body: `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim() }
        };
        const info = statusMap[String(rec.status || "")];
        if (info) {
          jobs.push({ ownerIds: [owner], title: info.title, body: info.body, tag: `garak-ord-${recId}-${rec.status}` });
        }
      }
      if (rec.courier_id && oldRec.courier_id !== rec.courier_id) {
        const { data: c } = await supabase.from("couriers").select("owner").eq("id", rec.courier_id).maybeSingle();
        if (c?.owner) {
          jobs.push({
            ownerIds: [String(c.owner)],
            title: "🛵 تم إسناد طلب توصيل لك",
            body: `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim(),
            tag: `garak-ord-assign-${recId}-${rec.courier_id}`
          });
        }
      }
    } else if (table === "couriers") {
      const owner = rec.owner ? String(rec.owner) : "";
      if (owner && oldRec.approved !== true && rec.approved === true) {
        jobs.push({
          ownerIds: [owner],
          title: "🎉 تم اعتماد حسابك كمندوب",
          body: `أهلاً بك ${rec.name || ""} — يمكنك الآن استقبال طلبات التوصيل في جارك.`.trim(),
          tag: `garak-cour-ok-${recId}`
        });
      }
      if (owner && oldRec.id_verified !== true && rec.id_verified === true) {
        jobs.push({
          ownerIds: [owner],
          title: "🛡️ تم توثيق حسابك بالمعاينة",
          body: "ظهرت شارة التوثيق على بطاقتك كمندوب في جارك.",
          tag: `garak-cour-ver-${recId}`
        });
      }
    } else if (table === "listings") {
      const owner = rec.owner ? String(rec.owner) : "";
      const ldata = (rec.data || {}) as Record<string, unknown>;
      if (owner && oldRec.approved !== true && rec.approved === true) {
        jobs.push({
          ownerIds: [owner],
          title: "🎉 تم اعتماد ونشر نشاطك على جارك",
          body: `${ldata.name || "نشاطك"} ظاهر الآن لجميع أهل البلد.`,
          tag: `garak-list-ok-${recId}`
        });
      }
    } else if (table === "requests") {
      const owner = rec.owner ? String(rec.owner) : "";
      if (owner && oldRec.status !== "closed" && rec.status === "closed") {
        jobs.push({
          ownerIds: [owner],
          title: "✓ تم إغلاق طلبك في «مين عنده؟»",
          body: String(rec.title || ""),
          tag: `garak-req-closed-${recId}`
        });
      }
    } else if (table === "reviews") {
      if (oldRec.approved !== true && rec.approved === true) {
        if (rec.owner) {
          jobs.push({
            ownerIds: [String(rec.owner)],
            title: "✅ تم نشر تقييمك",
            body: `تقييمك (${rec.stars || 5} ★) أصبح ظاهراً للجميع في جارك.`,
            tag: `garak-rev-ok-${recId}`
          });
        }
        if (rec.listing_id) {
          const { data: l } = await supabase.from("listings").select("owner").eq("id", rec.listing_id).maybeSingle();
          if (l?.owner && String(l.owner) !== String(rec.owner || "")) {
            jobs.push({
              ownerIds: [String(l.owner)],
              title: `⭐ تقييم جديد (${rec.stars || 5} ★) على نشاطك`,
              body: `${rec.author || "عميل"}: ${rec.text || ""}`.trim(),
              tag: `garak-shop-rev-${recId}`
            });
          }
        }
      }
    } else if (table === "courier_reviews") {
      if (oldRec.approved !== true && rec.approved === true) {
        if (rec.owner) {
          jobs.push({
            ownerIds: [String(rec.owner)],
            title: "✅ تم نشر تقييمك للمندوب",
            body: `تقييمك (${rec.stars || 5} ★) أصبح ظاهراً على بطاقة المندوب.`,
            tag: `garak-crev-ok-${recId}`
          });
        }
        if (rec.courier_id) {
          const { data: c } = await supabase.from("couriers").select("owner").eq("id", rec.courier_id).maybeSingle();
          if (c?.owner && String(c.owner) !== String(rec.owner || "")) {
            jobs.push({
              ownerIds: [String(c.owner)],
              title: `⭐ تقييم جديد (${rec.stars || 5} ★) على حسابك`,
              body: `${rec.author || "عميل"}: ${rec.text || ""}`.trim(),
              tag: `garak-cour-rev-${recId}`
            });
          }
        }
      }
    }
  }

  let totalSubs = 0;
  let sent = 0;
  let failed = 0;
  let removed = 0;

  for (const job of jobs) {
    const uniqOwners = [...new Set(job.ownerIds.filter(Boolean))];
    if (!uniqOwners.length) continue;
    const { data: subs, error } = await supabase
      .from("push_subscriptions")
      .select("endpoint,p256dh,auth,owner")
      .in("owner", uniqOwners);
    if (error) {
      console.error("push_subscriptions query failed:", error.message);
      return new Response("Database error", { status: 500 });
    }
    const payload = JSON.stringify({
      title: job.title,
      body: job.body,
      url: job.url || "./",
      tag: job.tag
    });
    totalSubs += (subs || []).length;
    await Promise.all((subs || []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 86400, urgency: "high" }
        );
        sent++;
      } catch (err: unknown) {
        const status = (err as { statusCode?: number; message?: string })?.statusCode;
        const msg = (err as { message?: string })?.message || String(err);
        console.error("webpush failed:", status, msg);
        if (status === 404 || status === 410) {
          removed++;
          await supabase.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
        } else {
          failed++;
        }
      }
    }));
  }

  return new Response(
    JSON.stringify({ ok: true, jobs: jobs.length, total: totalSubs, sent, failed, removed }),
    { headers: { "Content-Type": "application/json" } }
  );
});
