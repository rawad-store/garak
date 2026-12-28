// Supabase Edge Function (FREE Tier): send-admin-push (v151 — Safe moderated & rate-capped push routing)
// Sends signed high-urgency Web Push notifications to:
//   - Admins: full details for every new submission needing attention or review
//   - Owners: status / approval updates on their own submissions
//   - Verified merchants: SAFE static alert (no untrusted user title/phone) on citizen «مين عنده؟» requests
//   - Everyone (broadcast): daily prices, newly approved listings, admin posts, and approved-merchant
//     flash_deals / found_sightings (capped at 2 public broadcasts per merchant per table per 24h via rate_events)
// DB webhooks needed: INSERT/UPDATE on delivery_orders, courier_reviews, reviews, couriers, listings,
//                     requests, flash_deals, daily_prices; INSERT on found_sightings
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

type PushJob = { ownerIds: string[]; title: string; body: string; tag: string; url?: string; broadcast?: boolean; exclude?: string };

// Known browser push services only: a stored endpoint is user input, never POST to arbitrary hosts.
const PUSH_HOSTS = ["fcm.googleapis.com", "android.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com"];
function isPushEndpoint(endpoint: unknown): boolean {
  try {
    const u = new URL(String(endpoint));
    return u.protocol === "https:" && PUSH_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith("." + h));
  } catch {
    return false;
  }
}

function cut(value: unknown, max = 100): string {
  const t = String(value ?? "").replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1) + "…" : t;
}

function join(...parts: unknown[]): string {
  return parts.map((p) => cut(p)).filter(Boolean).join(" • ");
}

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

  async function getMerchantOwnerIds(): Promise<string[]> {
    const ids = new Set<string>();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase
        .from("listings")
        .select("owner")
        .eq("approved", true)
        .not("owner", "is", null)
        .order("id")
        .range(from, from + 999);
      if (error || !data || !data.length) break;
      for (const row of data as { owner?: string }[]) {
        if (row.owner) ids.add(String(row.owner));
      }
      if (data.length < 1000) break;
    }
    return [...ids];
  }

  const MAX_DAILY_MERCHANT_BROADCASTS = 2;
  async function allowMerchantBroadcast(ownerId: string, tbl: string): Promise<boolean> {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count, error } = await supabase
      .from("rate_events")
      .select("created_at", { count: "exact", head: true })
      .eq("owner", ownerId)
      .eq("tbl", `push_${tbl}`)
      .gte("created_at", since);
    if (error) {
      console.error("rate_events count failed:", error.message);
      return false;
    }
    if ((count ?? 0) >= MAX_DAILY_MERCHANT_BROADCASTS) return false;
    const { error: insErr } = await supabase
      .from("rate_events")
      .insert({ owner: ownerId, tbl: `push_${tbl}` });
    if (insErr) {
      console.error("rate_events insert failed:", insErr.message);
      return false;
    }
    return true;
  }

  const jobs: PushJob[] = [];

  const priceJob = (): PushJob => ({
    ownerIds: [],
    broadcast: true,
    title: "📈 تحديث سعر محلي جديد",
    body: `${cut(rec.item) || "سلعة"}: ${rec.price} ج/${cut(rec.unit, 30)} — ${cut(rec.source_shop || rec.village)}`,
    tag: `garak-bc-price-${recId}-${rec.price}`
  });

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
    } else if (table === "requests" || table === "flash_deals" || table === "found_sightings") {
      const publisher = String(rec.owner || "");
      const byAdmin = publisher !== "" && adminIds.includes(publisher);
      const view = {
        requests: {
          pub: "📣 نداء جديد: مين عنده؟",
          review: "🔎 راجع: طلب «مين عنده؟» جديد",
          body: join(rec.title, rec.village),
          detail: join(rec.title, rec.village, rec.phone)
        },
        flash_deals: {
          pub: "⚡ عرض خاطف جديد الآن!",
          review: "🔎 راجع: عرض خاطف جديد",
          body: join(rec.title, rec.biz_name, rec.village),
          detail: join(rec.biz_name, rec.title, rec.village, rec.phone)
        },
        found_sightings: {
          pub: "✅ لقيناها الآن في منطقتك!",
          review: "🔎 راجع: «لقيناها» جديدة",
          body: join(rec.item, rec.shop, rec.village),
          detail: join(rec.item, rec.shop, rec.village)
        }
      }[table as "requests" | "flash_deals" | "found_sightings"];
      let canBroadcast = byAdmin;
      let isApprovedMerchant = false;
      if (!canBroadcast && table === "flash_deals" && publisher && rec.listing_id) {
        const { data: shop } = await supabase
          .from("listings")
          .select("owner,approved")
          .eq("id", String(rec.listing_id))
          .maybeSingle();
        if (shop && shop.approved === true && String(shop.owner || "") === publisher) {
          canBroadcast = true;
          isApprovedMerchant = true;
        }
      } else if (!canBroadcast && table === "found_sightings" && publisher) {
        const { data: anyShop } = await supabase
          .from("listings")
          .select("id")
          .eq("owner", publisher)
          .eq("approved", true)
          .limit(1);
        if (anyShop && anyShop.length > 0) {
          canBroadcast = true;
          isApprovedMerchant = true;
        }
      }
      let cappedOut = false;
      if (canBroadcast && isApprovedMerchant) {
        const allowed = await allowMerchantBroadcast(publisher, table);
        if (!allowed) {
          canBroadcast = false;
          cappedOut = true;
        }
      }
      if (canBroadcast) {
        jobs.push({ ownerIds: [], broadcast: true, exclude: publisher, title: view.pub, body: view.body, tag: `garak-bc-${table}-${recId}` });
        if (isApprovedMerchant && adminIds.length) {
          const admTitle = table === "flash_deals"
            ? "⚡ تم بث عرض خاطف من نشاط معتمد"
            : "📍 تم بث «لقيناها» من نشاط معتمد";
          jobs.push({ ownerIds: adminIds, title: admTitle, body: view.detail, tag: `garak-adm-${table}-${recId}` });
        }
      } else {
        const admTitle = cappedOut
          ? (table === "flash_deals" ? "⏸️ عرض خاطف (تجاوز حد البث اليومي)" : "⏸️ «لقيناها» (تجاوز حد البث اليومي)")
          : view.review;
        jobs.push({ ownerIds: adminIds, title: admTitle, body: view.detail, tag: `garak-adm-${table}-${recId}` });
        if (table === "requests") {
          // Notify verified local merchants with a SAFE static text (never untrusted user title or phone).
          const merchants = (await getMerchantOwnerIds()).filter(
            (id) => id !== publisher && !adminIds.includes(id)
          );
          if (merchants.length) {
            jobs.push({
              ownerIds: merchants,
              title: "📣 طلب جديد في «مين عنده؟»",
              // القرية أيضاً نص حر (حتى 60 حرفاً) فلا تُرسل قبل المراجعة
              body: "يوجد طلب جديد — اضغط للمشاهدة",
              tag: `garak-merch-req-${recId}`
            });
          }
        }
      }
    } else if (table === "daily_prices") {
      // Only admins can write this table (RLS), so it is safe to broadcast.
      if (rec.price) jobs.push(priceJob());
    }
  } else if (eventType === "UPDATE") {
    if (table === "daily_prices") {
      if (rec.price && String(oldRec.price ?? "") !== String(rec.price)) jobs.push(priceJob());
    } else if (table === "flash_deals") {
      // The publisher may edit a deal after the first review: tell the admins again.
      const changed = ["biz_name", "title", "phone", "village"].some((k) => oldRec[k] !== rec[k]);
      if (changed) {
        const adminIds = await getAdminIds();
        if (!adminIds.includes(String(rec.owner || ""))) {
          jobs.push({ ownerIds: adminIds, title: "✏️ راجع: تم تعديل عرض خاطف", body: join(rec.biz_name, rec.title, rec.village, rec.phone), tag: `garak-adm-flash-edit-${recId}` });
        }
      }
    } else if (table === "delivery_orders") {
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
      if (oldRec.approved !== true && rec.approved === true) {
        if (owner) {
          jobs.push({
            ownerIds: [owner],
            title: "🎉 تم اعتماد ونشر نشاطك على جارك",
            body: `${ldata.name || "نشاطك"} ظاهر الآن لجميع أهل البلد.`,
            tag: `garak-list-ok-${recId}`
          });
        }
        // مرة واحدة فقط: لا يتكرر بعد إعادة اعتماد تعديل
        if (!oldRec.first_approved_at) jobs.push({
          ownerIds: [],
          broadcast: true,
          exclude: owner || undefined,
          title: "🏪 نشاط جديد انضم إلى جارك!",
          body: join(ldata.name || "نشاط جديد", ldata.category, ldata.village),
          tag: `garak-bc-listing-${recId}`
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

  type Sub = { endpoint: string; p256dh: string; auth: string; owner: string };

  async function getSubs(job: PushJob): Promise<Sub[]> {
    const owners = [...new Set(job.ownerIds.filter(Boolean))];
    if (!job.broadcast && !owners.length) return [];
    const all: Sub[] = [];
    for (let from = 0; ; from += 1000) {
      let query = supabase.from("push_subscriptions").select("endpoint,p256dh,auth,owner");
      if (!job.broadcast) query = query.in("owner", owners);
      const { data, error } = await query.order("endpoint").range(from, from + 999);
      if (error) throw new Error(error.message);
      all.push(...((data || []) as Sub[]));
      if (!data || data.length < 1000) break;
    }
    return all.filter((x) => isPushEndpoint(x.endpoint) && !(job.exclude && x.owner === job.exclude));
  }

  for (const job of jobs) {
    let subs: Sub[];
    try {
      subs = await getSubs(job);
    } catch (err) {
      console.error("push_subscriptions query failed:", (err as Error).message);
      return new Response("Database error", { status: 500 });
    }
    const payload = JSON.stringify({
      title: job.title,
      body: job.body,
      url: job.url || "./",
      tag: job.tag
    });
    totalSubs += subs.length;
    await Promise.all(subs.map(async (s) => {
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
