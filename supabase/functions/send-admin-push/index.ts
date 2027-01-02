// Supabase Edge Function (FREE Tier): send-admin-push (v156 — batched + deep links + per-device diagnostics)
// v153 = v152 (الدفعات، حذف جماعي، queryFailed، مقارنة سر ثابتة، كاش المشرفين) + لينك لكل إشعار + اسم النشاط + سطر تشخيص لكل جهاز
// v154 = v153 + تشخيص فشل الـdigest لكل جهاز (كود + رد الخدمة + المضيف) + حذف الميت 404/410 بحذر
// v155 = v154 + تمييز «فصل النشاط عن الحساب» عن «طلب ربط مرفوض» في إشعار المالك
// v156 = v155 + صياغة عربية سليمة للأعداد في الملخص اليومي + إضافة «تنزيلات التطبيق النهاردة» من app_installs
// v157 = v156 + بث «عرض يومي جديد» للمشتركين لما صاحب النشاط يغيّر عرضه (بحد أقصى مرتين لكل نشاط كل 24 ساعة)
// Sends signed high-urgency Web Push notifications to:
//   - Admins: full details for every new submission needing attention or review
//   - Owners: status / approval updates on their own submissions
//   - Verified merchants: SAFE static alert (no untrusted user title/phone) on citizen «مين عنده؟» requests
//   - Everyone (broadcast): daily prices, newly approved listings, admin posts, and approved-merchant
//     flash_deals / found_sightings (capped at 2 public broadcasts per merchant per table per 24h via rate_events)
// DB webhooks needed: INSERT/UPDATE on delivery_orders, courier_reviews, reviews, couriers, listings,
//                     requests, flash_deals, daily_prices, claim_requests; INSERT on found_sightings
// Deploy: supabase functions deploy send-admin-push --no-verify-jwt
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") || "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") || "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com";
const WEBHOOK_SECRET = Deno.env.get("WEBHOOK_SECRET") || "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const PUSH_BATCH_SIZE = 30;
const DELETE_CHUNK_SIZE = 25;
const MAX_DAILY_MERCHANT_BROADCASTS = 2;

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
}

// ==== v156: صياغة عربية سليمة للأعداد (مفرد/مثنى/جمع) ====
function arCount(n: number, one: string, two: string, few: string, many: string): string {
  const v = Math.abs(Number(n) || 0);
  if (!v) return "";
  if (v === 1) return one;
  if (v === 2) return two;
  if (v >= 3 && v <= 10) return `${v} ${few}`;
  return `${v} ${many}`;
}

async function timingSafeEqualStr(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ah, bh] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b))
  ]);
  const ab = new Uint8Array(ah);
  const bb = new Uint8Array(bh);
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

// قص عند حد كلمة (مش في نص الكلمة) — لأسماء الأنشطة في الإشعارات
function clip(value: unknown, max = 34): string {
  const t = String(value ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const head = t.slice(0, max - 1);
  const sp = head.lastIndexOf(" ");
  return (sp > max * 0.5 ? head.slice(0, sp) : head) + "…";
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
  if (!WEBHOOK_SECRET || !(await timingSafeEqualStr(providedSecret, WEBHOOK_SECRET))) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !SUPABASE_URL || !SERVICE_KEY) {
    return new Response("Missing VAPID/Supabase env secrets", { status: 500 });
  }

  // ==== v3.5.22: الملخص اليومي — بينشغل من مجدول خارجي (GitHub Actions / pg_cron) ====
  // POST <function-url>?digest=1  + هيدر x-garak-webhook-secret
  const isDigest = (() => { try { return new URL(req.url).searchParams.get("digest") === "1"; } catch { return false; } })();
  if (isDigest) {
    const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
    const todayCairo = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
    const { data: admins } = await supabase.from("admins").select("uid");
    const adminIds = (admins || []).map((a: { uid?: string }) => String(a.uid || "")).filter(Boolean);
    if (!adminIds.length) {
      console.log("digest: no_admins — جدول admins مش راجع أي مشرف");
      return new Response(JSON.stringify({ ok: false, error: "no_admins", hint: "admins table has no rows" }), { status: 502, headers: { "content-type": "application/json" } });
    }

    const dayStartIso = new Date(`${todayCairo}T00:00:00+02:00`).toISOString();
    const [evRes, ordRes, claimRes, courRes, flashRes, reqRes, instRes] = await Promise.all([
      supabase.from("analytics_daily").select("kind,key,n").eq("day", todayCairo).limit(4000),
      supabase.from("delivery_orders").select("status,created_at").limit(1000),
      supabase.from("claim_requests").select("status").limit(500),
      supabase.from("couriers").select("approved").limit(500),
      supabase.from("flash_deals").select("expires_at").limit(200),
      supabase.from("requests").select("status").limit(500),
      supabase.from("app_installs").select("device_id", { count: "exact", head: true }).gte("created_at", dayStartIso)
    ]);
    const todayInstalls = Number(instRes.count || 0);
    const ev = (evRes.data || []) as { kind: string; key: string; n: number }[];
    const sumKind = (k: string) => ev.filter((e) => e.kind === k).reduce((n, e) => n + (Number(e.n) || 0), 0);
    const topNone = ev.filter((e) => e.kind === "search_none").sort((a, b) => b.n - a.n).slice(0, 2).map((e) => e.key);
    const orders = (ordRes.data || []) as { status: string; created_at: string }[];
    const todayOrders = orders.filter((o) => String(o.created_at || "").slice(0, 10) === todayCairo).length;
    const openOrders = orders.filter((o) => ["new", "accepted", "on_the_way"].includes(o.status)).length;
    const pendClaims = ((claimRes.data || []) as { status: string }[]).filter((c) => c.status === "pending").length;
    const pendCour = ((courRes.data || []) as { approved: boolean }[]).filter((c) => !c.approved).length;
    const activeFlash = ((flashRes.data || []) as { expires_at: string }[]).filter((f) => Date.parse(f.expires_at) > Date.now()).length;
    const openReqs = ((reqRes.data || []) as { status: string }[]).filter((r) => r.status !== "closed").length;

    const parts: string[] = [];
    const pVisits = arCount(sumKind("visit"), "زيارة واحدة", "زيارتان", "زيارات", "زيارة");
    if (pVisits) parts.push(pVisits);
    const pSearches = arCount(sumKind("search") + sumKind("search_none"), "عملية بحث واحدة", "عمليتا بحث", "عمليات بحث", "عملية بحث");
    if (pSearches) parts.push(pSearches);
    const pInstalls = arCount(todayInstalls, "تنزيل واحد للتطبيق", "تنزيلان للتطبيق", "تنزيلات للتطبيق", "تنزيل للتطبيق");
    if (pInstalls) parts.push(pInstalls);
    const pOrders = arCount(todayOrders, "طلب توصيل واحد", "طلبا توصيل", "طلبات توصيل", "طلب توصيل");
    if (pOrders) parts.push(pOrders);
    const pOpen = arCount(openOrders, "طلب مفتوح واحد", "طلبان مفتوحان", "طلبات مفتوحة", "طلب مفتوح");
    if (pOpen) parts.push(pOpen);
    const pClaims = arCount(pendClaims, "طلب ربط بانتظارك", "طلبا ربط بانتظارك", "طلبات ربط بانتظارك", "طلب ربط بانتظارك");
    if (pClaims) parts.push(pClaims);
    const pCour = arCount(pendCour, "مندوب بانتظار الاعتماد", "مندوبان بانتظار الاعتماد", "مندوبين بانتظار الاعتماد", "مندوب بانتظار الاعتماد");
    if (pCour) parts.push(pCour);
    const pReqs = arCount(openReqs, "طلب واحد في «مين عنده؟»", "طلبان في «مين عنده؟»", "طلبات في «مين عنده؟»", "طلب في «مين عنده؟»");
    if (pReqs) parts.push(pReqs);
    if (!activeFlash) parts.push("مفيش عرض خاطف شغال");
    const bodyTxt = (parts.length ? parts.join(" • ") : "مفيش حركة مسجّلة النهاردة")
      + (topNone.length ? ` — أكتر بحث بدون نتيجة: ${topNone.join("، ")}` : "");

    const payload = JSON.stringify({
      title: cut("جارك — ملخص النهاردة", 42),
      body: cut(bodyTxt, 180),
      url: "./?go=admin",
      tag: "garak-daily-digest-" + todayCairo
    });

    let subs: { endpoint: string; p256dh: string; auth: string; owner: string }[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("push_subscriptions").select("endpoint,p256dh,auth,owner").in("owner", adminIds).order("endpoint").range(from, from + 999);
      if (error) break;
      subs.push(...((data || []) as typeof subs));
      if (!data || data.length < 1000) break;
    }
    subs = subs.filter((x) => isPushEndpoint(x.endpoint));

    // وضع الفحص: بيرجّع التشخيص من غير ما يبعت أي إشعار (?digest=1&dry=1)
    const isDry = (() => { try { return new URL(req.url).searchParams.get("dry") === "1"; } catch { return false; } })();
    const hostOf = (e: string) => { try { return new URL(e).host; } catch { return "?"; } };
    if (isDry) {
      const diag = {
        ok: true, dry: true, day: todayCairo,
        admins: adminIds.length,
        devices: subs.length,
        deviceHosts: [...new Set(subs.map((x) => hostOf(x.endpoint)))],
        devicesMissingKeys: subs.filter((x) => !x.p256dh || !x.auth).length,
        adminDeviceRows: subs.length,
        body: bodyTxt,
        title: "جارك — ملخص النهاردة"
      };
      console.log("digest dry:", JSON.stringify(diag));
      return new Response(JSON.stringify(diag), { status: 200, headers: { "content-type": "application/json" } });
    }

    let sent = 0, failed = 0, removed = 0;
    let vapidMismatch = 0;
    const deadEndpoints = new Set<string>();
    const mismatchEndpoints = new Set<string>();
    const failReasons: Record<string, number> = {};
    const failSample: string[] = [];
    for (let i = 0; i < subs.length; i += PUSH_BATCH_SIZE) {
      await Promise.all(subs.slice(i, i + PUSH_BATCH_SIZE).map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: "high" });
          sent++;
        } catch (err: unknown) {
          failed++;
          const status = Number((err as { statusCode?: number })?.statusCode || 0);
          const errBody = String((err as { body?: string })?.body || "").replace(/\s+/g, " ").trim().slice(0, 180);
          const errMsg = String((err as { message?: string })?.message || err).replace(/\s+/g, " ").trim().slice(0, 180);
          const reason = status ? String(status) : "no_status";
          failReasons[reason] = (failReasons[reason] || 0) + 1;
          // السطر اللي بيفسّر الفشل: كود الخطأ + مضيف خدمة البوش + رد الخدمة + هل الاشتراك ناقص مفاتيح
          console.error("digest webpush failed:", status || "?", hostOf(s.endpoint), errBody || errMsg, "hasKeys=" + Boolean(s.p256dh && s.auth));
          if (failSample.length < 8) failSample.push(`${hostOf(s.endpoint)}|${reason}|${(errBody || errMsg).slice(0, 90)}`);
          if (status === 404 || status === 410) deadEndpoints.add(s.endpoint);
          else if (status === 403 && /vapid/i.test(errBody + " " + errMsg)) mismatchEndpoints.add(s.endpoint);
        }
      }));
    }

    // تنضيف آمن للاشتراكات الميتة: 404/410 بتتحذف دايمًا.
    // اشتراكات عدم تطابق مفتاح VAPID بتتحذف بشرط إن المشكلة مش شاملة كل الأجهزة —
    // لو كل الأجهزة فشلت بنفس السبب، الأغلب إن مفاتيح الدالة نفسها اتغيرت، وساعتها الحذف هيمسح اشتراكات سليمة.
    const globalVapidMismatch = mismatchEndpoints.size > 0 && sent === 0 && mismatchEndpoints.size >= subs.length;
    const toDelete = [...deadEndpoints];
    if (mismatchEndpoints.size && !globalVapidMismatch) toDelete.push(...mismatchEndpoints);
    vapidMismatch = mismatchEndpoints.size;
    if (globalVapidMismatch) {
      console.error("digest: VAPID key mismatch on ALL", subs.length, "devices — لم يتم حذف أي اشتراك. الأغلب إن VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY اتغيروا في الدالة والتطبيق لسه بيستخدم المفتاح القديم.");
    }
    for (let i = 0; i < toDelete.length; i += DELETE_CHUNK_SIZE) {
      const chunk = toDelete.slice(i, i + DELETE_CHUNK_SIZE);
      const { error: delErr } = await supabase.from("push_subscriptions").delete().in("endpoint", chunk);
      if (delErr) console.error("digest bulk delete failed:", delErr.message);
      else removed += chunk.length;
    }
    // نسجّل إن ملخص السيرفر اتبعت النهاردة — التطبيق بيقرأ العلامة دي ومايبعتش ملخص تاني
    try {
      await supabase.rpc("analytics_bump", { p_entries: [{ k: "digest_sent", y: "server", n: 1 }] });
    } catch (_) { /* الجدول لسه مش متعمل — مش مشكلة */ }

    const result = {
      ok: sent > 0, day: todayCairo, admins: adminIds.length, devices: subs.length,
      sent, failed, removed, vapidMismatch, reasons: failReasons, sample: failSample, body: bodyTxt
    };
    console.log("digest result:", JSON.stringify(result));
    // لو مفيش أي جهاز استلم، نرجّع خطأ صريح عشان الـworkflow يبان أحمر مش أخضر كدّاب
    return new Response(JSON.stringify(result), {
      status: sent > 0 ? 200 : 502, headers: { "content-type": "application/json" }
    });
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

  let cachedAdminIds: string[] | null = null;
  async function getAdminIds(): Promise<string[]> {
    if (cachedAdminIds !== null) return cachedAdminIds;
    const { data } = await supabase.from("admins").select("uid");
    const ids = (data || []).map((a: { uid?: string }) => String(a.uid || "")).filter(Boolean);
    cachedAdminIds = ids;
    return ids;
  }

  // اسم النشاط من معرّفه — عشان الإشعار يقول اسم المحل مش l-1798…
  async function listingLabel(id: string): Promise<string> {
    if (!id) return "";
    try {
      const { data } = await supabase.from("listings").select("data").eq("id", id).maybeSingle();
      const d = ((data as { data?: Record<string, unknown> } | null)?.data || {}) as Record<string, unknown>;
      const name = String(d.name || "").trim();
      const vill = String(d.village || "").trim();
      if (!name) return "";
      const nm = clip(name, 34);
      const v = vill ? clip(vill, 16) : "";
      return v ? `${nm} — ${v}` : nm;
    } catch {
      return "";
    }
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

  // v157: حد أقصى لبث العروض اليومية — لكل نشاط على حدة (مش لكل مالك)
  async function allowOfferBroadcast(listingId: string, publisher: string): Promise<boolean> {
    const rateOwner = publisher || "00000000-0000-0000-0000-000000000000";
    const key = `push_offer_${listingId}`.slice(0, 60);
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    try {
      const { count, error } = await supabase
        .from("rate_events")
        .select("created_at", { count: "exact", head: true })
        .eq("owner", rateOwner)
        .eq("tbl", key)
        .gte("created_at", since);
      if (!error && (count ?? 0) >= MAX_DAILY_MERCHANT_BROADCASTS) return false;
      await supabase.from("rate_events").insert({ owner: rateOwner, tbl: key });
      return true;
    } catch (e) {
      console.error("offer rate limit error:", String(e));
      return true; // مانمنعش البث بسبب عطل في العدّاد
    }
  }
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
    title: "تحديث سعر محلي جديد",
    body: `${cut(rec.item) || "سلعة"}: ${rec.price} ج/${cut(rec.unit, 30)} — ${cut(rec.source_shop || rec.village)}`,
    tag: `garak-bc-price-${recId}-${rec.price}`
  });

  if (eventType === "INSERT") {
    const adminIds = await getAdminIds();
    if (table === "delivery_orders") {
      jobs.push({
        ownerIds: adminIds,
        title: "طلب توصيل جديد",
        body: `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim() || "يوجد طلب توصيل جديد.",
        url: "./?go=orders",
        tag: `garak-adm-ord-${recId}`
      });
      if (rec.courier_id) {
        const { data: c } = await supabase.from("couriers").select("owner").eq("id", rec.courier_id).maybeSingle();
        if (c?.owner && !adminIds.includes(String(c.owner))) {
          jobs.push({
            ownerIds: [String(c.owner)],
            title: "طلب توصيل مُسند إليك",
            body: `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim(),
            url: "./?go=delivery",
            tag: `garak-cour-ord-${recId}`
          });
        }
      }
    } else if (table === "couriers") {
      jobs.push({
        ownerIds: adminIds,
        title: "مندوب جديد بانتظار الاعتماد",
        body: `${rec.name || "مندوب"} — ${rec.vehicle || ""}`.trim(),
        url: "./?go=couriers",
        tag: `garak-adm-cour-${recId}`
      });
    } else if (table === "courier_reviews") {
      jobs.push({
        ownerIds: adminIds,
        title: "تقييم مندوب جديد",
        body: `${rec.author || "عميل"} (${rec.stars || 5} نجوم): ${rec.text || ""}`.trim(),
        url: "./?go=reviews",
        tag: `garak-adm-crev-${recId}`
      });
    } else if (table === "reviews") {
      jobs.push({
        ownerIds: adminIds,
        title: "تقييم نشاط جديد",
        body: `${rec.author || "عميل"} (${rec.stars || 5} نجوم): ${rec.text || ""}`.trim(),
        url: "./?go=reviews",
        tag: `garak-adm-rev-${recId}`
      });
    } else if (table === "listings" && rec.approved === false) {
      const ldata = (rec.data || {}) as Record<string, unknown>;
      jobs.push({
        ownerIds: adminIds,
        title: "نشاط جديد بانتظار المراجعة",
        body: String(ldata.name || "نشاط جديد"),
        url: "./?go=listings",
        tag: `garak-adm-list-${recId}`
      });
    } else if (table === "claim_requests") {
      // طلب ربط نشاط بحساب مالك — بنقول اسم النشاط، مش الإيميل ولا المعرّف الخام
      const label = await listingLabel(String(rec.listing_id || ""));
      jobs.push({
        ownerIds: adminIds,
        title: "طلب ربط نشاط جديد",
        body: label || "نشاط من الدليل — بانتظار مراجعتك",
        url: "./?go=claims",
        tag: `garak-adm-claim-${recId}`
      });
    } else if (table === "requests" || table === "flash_deals" || table === "found_sightings") {
      const publisher = String(rec.owner || "");
      const byAdmin = publisher !== "" && adminIds.includes(publisher);
      const view = {
        requests: {
          pub: "نداء جديد: مين عنده؟",
          review: "راجع: طلب «مين عنده؟» جديد",
          body: join(rec.title, rec.village),
          detail: join(rec.title, rec.village, rec.phone)
        },
        flash_deals: {
          pub: "عرض خاطف جديد الآن",
          review: "راجع: عرض خاطف جديد",
          body: join(rec.title, rec.biz_name, rec.village),
          detail: join(rec.biz_name, rec.title, rec.village, rec.phone)
        },
        found_sightings: {
          pub: "لقيناها الآن في منطقتك",
          review: "راجع: «لقيناها» جديدة",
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
        jobs.push({ ownerIds: [], broadcast: true, exclude: publisher, title: view.pub, body: view.body, url: "./?go=requests", tag: `garak-bc-${table}-${recId}` });
        if (isApprovedMerchant && adminIds.length) {
          const admTitle = table === "flash_deals"
            ? "تم بث عرض خاطف من نشاط معتمد"
            : "تم بث «لقيناها» من نشاط معتمد";
          jobs.push({ ownerIds: adminIds, title: admTitle, body: view.detail, url: "./?go=requests", tag: `garak-adm-${table}-${recId}` });
        }
      } else {
        const admTitle = cappedOut
          ? (table === "flash_deals" ? "عرض خاطف (تجاوز حد البث اليومي)" : "«لقيناها» (تجاوز حد البث اليومي)")
          : view.review;
        jobs.push({ ownerIds: adminIds, title: admTitle, body: view.detail, url: "./?go=requests", tag: `garak-adm-${table}-${recId}` });
        if (table === "requests") {
          // Notify verified local merchants with a SAFE static text (never untrusted user title or phone).
          const merchants = (await getMerchantOwnerIds()).filter(
            (id) => id !== publisher && !adminIds.includes(id)
          );
          if (merchants.length) {
            jobs.push({
              ownerIds: merchants,
              title: "طلب جديد في «مين عنده؟»",
              // القرية أيضاً نص حر (حتى 60 حرفاً) فلا تُرسل قبل المراجعة
              body: "يوجد طلب جديد — اضغط للمشاهدة",
              url: "./?go=requests",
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
          jobs.push({ ownerIds: adminIds, title: "راجع: تم تعديل عرض خاطف", body: join(rec.biz_name, rec.title, rec.village, rec.phone), url: "./?go=requests", tag: `garak-adm-flash-edit-${recId}` });
        }
      }
    } else if (table === "delivery_orders") {
      const owner = rec.owner ? String(rec.owner) : "";
      if (owner && oldRec.status !== rec.status) {
        const statusMap: Record<string, { title: string; body: string }> = {
          accepted: { title: "تم قبول طلب التوصيل", body: `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim() },
          on_the_way: { title: "طلبك في الطريق إليك الآن", body: `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim() },
          delivered: { title: "تم تسليم طلبك بنجاح", body: "يمكنك الآن الدخول وتقييم المندوب." },
          cancelled: { title: "تم إلغاء طلب التوصيل", body: `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim() }
        };
        const info = statusMap[String(rec.status || "")];
        if (info) {
          jobs.push({ ownerIds: [owner], title: info.title, body: info.body, url: "./?go=delivery", tag: `garak-ord-${recId}-${rec.status}` });
        }
      }
      if (rec.courier_id && oldRec.courier_id !== rec.courier_id) {
        const { data: c } = await supabase.from("couriers").select("owner").eq("id", rec.courier_id).maybeSingle();
        const adminIds = await getAdminIds();
        if (c?.owner && !adminIds.includes(String(c.owner))) {
          jobs.push({
            ownerIds: [String(c.owner)],
            title: "تم إسناد طلب توصيل لك",
            body: `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim(),
            url: "./?go=delivery",
            tag: `garak-ord-assign-${recId}-${rec.courier_id}`
          });
        }
      }
      // v3.5.19: المندوب والمشرف يسمعوا تغيّر حالة الطلب كمان (مش العميل بس)
      if (oldRec.status !== rec.status) {
        const route = `${rec.pickup_place || ""} ← ${rec.dropoff_area || ""}`.trim() || "طلب توصيل";
        const st = String(rec.status || "");
        const courierOwner = rec.courier_id
          ? String((await supabase.from("couriers").select("owner").eq("id", rec.courier_id).maybeSingle()).data?.owner || "")
          : "";
        const adminIds = await getAdminIds();
        if (courierOwner && courierOwner !== owner && !adminIds.includes(courierOwner)) {
          const cTitle =
            st === "cancelled" ? "الطلب اتلغى" :
            st === "delivered" ? "تم تسليم الطلب" :
            st === "on_the_way" ? "الطلب في الطريق" :
            st === "accepted" ? "تم قبول الطلب" : `تحديث على الطلب: ${st}`;
          jobs.push({
            ownerIds: [courierOwner],
            title: cTitle,
            body: route,
            url: "./?go=delivery",
            tag: `garak-cour-st-${recId}-${st}`
          });
        }
        // المشرف: بس القبول والإلغاء (عشان مايتزعجش بكل خطوة)
        if ((st === "accepted" || st === "cancelled") && adminIds.length) {
          jobs.push({
            ownerIds: adminIds,
            title: st === "accepted" ? "طلب توصيل اتقبل" : "طلب توصيل اتلغى",
            body: route,
            url: "./?go=delivery",
            tag: `garak-adm-st-${recId}-${st}`
          });
        }
      }
    } else if (table === "couriers") {
      const owner = rec.owner ? String(rec.owner) : "";
      if (owner && oldRec.approved !== true && rec.approved === true) {
        jobs.push({
          ownerIds: [owner],
          title: "تم اعتماد حسابك كمندوب",
          body: `أهلاً بك ${rec.name || ""} — يمكنك الآن استقبال طلبات التوصيل في جارك.`.trim(),
          url: "./?go=delivery",
          tag: `garak-cour-ok-${recId}`
        });
      }
      if (owner && oldRec.id_verified !== true && rec.id_verified === true) {
        jobs.push({
          ownerIds: [owner],
          title: "تم توثيق حسابك بالمعاينة",
          body: "ظهرت شارة التوثيق على بطاقتك كمندوب في جارك.",
          url: "./?go=delivery",
          tag: `garak-cour-ver-${recId}`
        });
      }
    } else if (table === "claim_requests") {
      const owner = rec.user_id ? String(rec.user_id) : "";
      if (owner && oldRec.status !== rec.status) {
        const label = await listingLabel(String(rec.listing_id || ""));
        if (rec.status === "approved") {
          jobs.push({
            ownerIds: [owner],
            title: "تم اعتماد ربط نشاطك",
            body: label ? `${label} بقى تحت حسابك` : "بقى النشاط تحت حسابك — عدّل بياناته من «إدارة نشاطي».",
            url: `./?id=${encodeURIComponent(String(rec.listing_id || ""))}`,
            tag: `garak-claim-ok-${recId}`
          });
        } else if (rec.status === "rejected") {
          // لو الطلب كان معتمد قبل كده، ده مش «رفض طلب» — ده فصل للنشاط عن الحساب
          const wasApproved = String(oldRec.status || "") === "approved";
          jobs.push({
            ownerIds: [owner],
            title: wasApproved ? "تم فصل نشاطك عن الحساب" : "طلب ربط النشاط لم يُعتمد",
            body: wasApproved
              ? (label ? `${label} مبقاش تحت حسابك.` : "النشاط مبقاش تحت حسابك. لو ده مش مقصود كلّم إدارة جارك.")
              : "راجع بيانات النشاط أو تواصل مع إدارة جارك.",
            url: `./?id=${encodeURIComponent(String(rec.listing_id || ""))}`,
            tag: `garak-claim-${wasApproved ? "unlink" : "no"}-${recId}`
          });
        }
      }
    } else if (table === "listings") {
      const owner = rec.owner ? String(rec.owner) : "";
      const ldata = (rec.data || {}) as Record<string, unknown>;
      // v157: عرض يومي جديد/متغيّر من صاحب النشاط → بث حقيقي لكل المشتركين (مش إشعار محلي على جهازه)
      try {
        const oldLdata = (oldRec.data || {}) as Record<string, unknown>;
        const oldOffer = String(oldLdata.offer ?? "").trim();
        const newOffer = String(ldata.offer ?? "").trim();
        if (rec.approved === true && newOffer && newOffer !== oldOffer) {
          const listingId = String(rec.id || "");
          const shopName = String(ldata.name || "نشاط").trim();
          const village = String(ldata.village || "").trim();
          const canBroadcast = await allowOfferBroadcast(listingId, owner);
          const adminIds2 = await getAdminIds();
          if (canBroadcast) {
            jobs.push({
              ownerIds: [],
              broadcast: true,
              exclude: owner,
              title: "عرض جديد في جارك",
              body: join(shopName, village, clip(newOffer, 50)),
              url: `./?id=${encodeURIComponent(listingId)}`,
              tag: `garak-offer-${listingId}-${Date.now()}`
            });
          }
          if (adminIds2.length && !adminIds2.includes(owner)) {
            jobs.push({
              ownerIds: adminIds2,
              title: canBroadcast ? "تم بث عرض جديد من نشاط" : "عرض جديد (تجاوز حد البث اليومي)",
              body: join(shopName, village, clip(newOffer, 60)),
              url: `./?id=${encodeURIComponent(listingId)}`,
              tag: `garak-adm-offer-${listingId}-${Date.now()}`
            });
          }
        }
      } catch (e) {
        console.error("offer broadcast failed:", String(e));
      }
      // صاحب نشاط عدّل بياناته (المالك الموثق تعديلاته بتفضل منشورة): نبلّغ المشرفين
      const editAt = rec.owner_edit_at ? String(rec.owner_edit_at) : "";
      const oldEditAt = oldRec.owner_edit_at ? String(oldRec.owner_edit_at) : "";
      if (rec.approved === true && editAt !== "" && editAt !== oldEditAt) {
        const adminIds = await getAdminIds();
        if (adminIds.length && !adminIds.includes(owner)) {
          jobs.push({
            ownerIds: adminIds,
            title: "تعديل من صاحب نشاط",
            body: join(ldata.name || "نشاط", ldata.village, "اتظبط ونُشر — تقدر توقفه من لوحة الإدارة"),
            url: `./?id=${encodeURIComponent(String(rec.id || ""))}`,
            tag: `garak-list-edit-${recId}-${editAt}`
          });
        }
      }
      if (oldRec.approved !== true && rec.approved === true) {
        if (owner) {
          jobs.push({
            ownerIds: [owner],
            title: "تم اعتماد ونشر نشاطك على جارك",
            body: `${ldata.name || "نشاطك"} ظاهر الآن لجميع أهل البلد.`,
            url: `./?id=${encodeURIComponent(String(rec.id || ""))}`,
            tag: `garak-list-ok-${recId}`
          });
        }
        // مرة واحدة فقط: لا يتكرر بعد إعادة اعتماد تعديل
        if (!oldRec.first_approved_at) jobs.push({
          ownerIds: [],
          broadcast: true,
          exclude: owner || undefined,
          title: "نشاط جديد انضم إلى جارك",
          body: join(ldata.name || "نشاط جديد", ldata.category, ldata.village),
          url: `./?id=${encodeURIComponent(String(rec.id || ""))}`,
          tag: `garak-bc-listing-${recId}`
        });
      }
    } else if (table === "requests") {
      const owner = rec.owner ? String(rec.owner) : "";
      if (owner && oldRec.status !== "closed" && rec.status === "closed") {
        jobs.push({
          ownerIds: [owner],
          title: "تم إغلاق طلبك في «مين عنده؟»",
          body: String(rec.title || ""),
          url: "./?go=requests",
          tag: `garak-req-closed-${recId}`
        });
      }
    } else if (table === "reviews") {
      if (oldRec.approved !== true && rec.approved === true) {
        if (rec.owner) {
          jobs.push({
            ownerIds: [String(rec.owner)],
            title: "تم نشر تقييمك",
            body: `تقييمك (${rec.stars || 5} من 5) أصبح ظاهراً للجميع في جارك.`,
            tag: `garak-rev-ok-${recId}`
          });
        }
        if (rec.listing_id) {
          const { data: l } = await supabase.from("listings").select("owner").eq("id", rec.listing_id).maybeSingle();
          if (l?.owner && String(l.owner) !== String(rec.owner || "")) {
            jobs.push({
              ownerIds: [String(l.owner)],
              title: `تقييم ${rec.stars || 5} نجوم على نشاطك`,
              body: `${rec.author || "عميل"}: ${rec.text || ""}`.trim(),
              url: `./?id=${encodeURIComponent(String(rec.listing_id || ""))}`,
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
            title: "تم نشر تقييمك للمندوب",
            body: `تقييمك (${rec.stars || 5} من 5) أصبح ظاهراً على بطاقة المندوب.`,
            tag: `garak-crev-ok-${recId}`
          });
        }
        if (rec.courier_id) {
          const { data: c } = await supabase.from("couriers").select("owner").eq("id", rec.courier_id).maybeSingle();
          if (c?.owner && String(c.owner) !== String(rec.owner || "")) {
            jobs.push({
              ownerIds: [String(c.owner)],
              title: `تقييم ${rec.stars || 5} نجوم على حسابك`,
              body: `${rec.author || "عميل"}: ${rec.text || ""}`.trim(),
              url: "./?go=delivery",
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
  let queryFailed = 0;
  const expiredEndpoints = new Set<string>();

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
      queryFailed++;
      console.error("push_subscriptions query failed:", job.tag, (err as Error).message);
      continue;
    }
    const payload = JSON.stringify({
      title: cut(job.title, 42),
      body: cut(job.body, 180),
      url: job.url || "./",
      tag: job.tag
    });
    totalSubs += subs.length;
    if (!subs.length) {
      // تشخيص: الإشعار اتبنى بس مفيش أي جهاز مسجّل لصاحبه
      console.log("no subscribers", job.tag, job.ownerIds.join(",") || "broadcast");
    }
    const perDeviceLog = !job.broadcast && subs.length <= 10;

    let jobSent = 0;
    let jobFailed = 0;
    for (let i = 0; i < subs.length; i += PUSH_BATCH_SIZE) {
      const batch = subs.slice(i, i + PUSH_BATCH_SIZE);
      await Promise.all(batch.map(async (s) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
            { TTL: 86400, urgency: "high" }
          );
          sent++;
          jobSent++;
          if (perDeviceLog) {
            let host = "";
            try { host = new URL(s.endpoint).host; } catch (_) { host = "?"; }
            console.log("push ok", job.tag, host, s.owner);
          }
        } catch (err: unknown) {
          const status = (err as { statusCode?: number; message?: string })?.statusCode;
          const msg = (err as { message?: string })?.message || String(err);
          console.error("webpush failed:", status, msg);
          if (status === 404 || status === 410) {
            expiredEndpoints.add(s.endpoint);
          } else {
            failed++;
            jobFailed++;
          }
        }
      }));
    }

    console.log("job done", job.tag, `subs=${subs.length}`, `sent=${jobSent}`, `failed=${jobFailed}`);
  }

  // حذف جماعي للاشتراكات المنتهية بدفعات صغيرة لتفادي طول رابط الاستعلام
  const expiredList = [...expiredEndpoints];
  for (let i = 0; i < expiredList.length; i += DELETE_CHUNK_SIZE) {
    const chunk = expiredList.slice(i, i + DELETE_CHUNK_SIZE);
    const { error: delErr } = await supabase.from("push_subscriptions").delete().in("endpoint", chunk);
    if (delErr) {
      console.error("bulk delete expired subscriptions failed:", delErr.message);
    } else {
      removed += chunk.length;
    }
  }

  return new Response(
    JSON.stringify({ ok: queryFailed === 0, jobs: jobs.length, total: totalSubs, sent, failed, removed, queryFailed }),
    { headers: { "Content-Type": "application/json" } }
  );
});
