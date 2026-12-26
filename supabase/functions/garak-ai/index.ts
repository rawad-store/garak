// Supabase Edge Function (FREE Tier ready): garak-ai (v81)
// Updated Dec 2026: uses gemini-3.5-flash-lite (current recommended replacement
// for deprecated gemini-2.5-flash) with automatic fallback to gemini-2.5-flash-lite.
// Secret required: GEMINI_API_KEY (free tier from Google AI Studio).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") || "";
const PRIMARY_MODEL = (Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite").trim();
const FALLBACK_MODELS = Array.from(new Set([PRIMARY_MODEL, "gemini-3.5-flash-lite", "gemini-2.5-flash-lite"]));
const ALLOWED_ORIGINS = new Set(["https://rawad-store.github.io"]);

// Lightweight per-client sliding-window rate limit (12 requests per 10 minutes)
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 12;
const hits = new Map<string, number[]>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const prev = (hits.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX) {
    hits.set(key, prev);
    return true;
  }
  prev.push(now);
  hits.set(key, prev);
  if (hits.size > 500) {
    for (const [k, v] of hits.entries()) {
      if (!v.some((t) => now - t < RATE_WINDOW_MS)) hits.delete(k);
    }
  }
  return false;
}

// 60-second answer cache for identical questions (saves free-tier Gemini quota)
const CACHE_TTL_MS = 60 * 1000;
const answerCache = new Map<string, { answer: string; model: string; ts: number }>();

function corsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : "https://rawad-store.github.io";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
}

Deno.serve(async (req) => {
  const headers = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "Method not allowed" }), { status: 405, headers });
  }

  const clientIp = (req.headers.get("x-forwarded-for") || "anon").split(",")[0].trim();
  if (isRateLimited(clientIp)) {
    return new Response(JSON.stringify({ ok: false, error: "Too many requests" }), { status: 429, headers });
  }

  let body: { question?: string } = {};
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "Bad JSON" }), { status: 400, headers });
  }

  const question = String(body.question || "").trim().slice(0, 300);
  if (!question) {
    return new Response(JSON.stringify({ ok: false, error: "Question required" }), { status: 400, headers });
  }
  if (!GEMINI_API_KEY) {
    return new Response(JSON.stringify({ ok: false, error: "GEMINI_API_KEY not configured" }), { status: 503, headers });
  }

  const cacheKey = question.toLowerCase();
  const cached = answerCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return new Response(JSON.stringify({ ok: true, model: cached.model, answer: cached.answer, cached: true }), { headers });
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
  const [lRes, cRes, pRes] = await Promise.all([
    supabase.from("listings").select("id,data").eq("approved", true).limit(80),
    supabase.from("couriers").select("name,vehicle,village,service_area,is_available").eq("approved", true).limit(30),
    supabase.from("daily_prices").select("item,price,unit,village").limit(30),
  ]);

  const listingsSummary = (lRes.data || []).map((r: { id: string; data?: Record<string, unknown> }) => {
    const d = r.data || {};
    return `- ${d.name || ""} | ${d.category || ""} | ${d.village || d.area || ""} | هاتف: ${d.phone || d.whatsapp || ""}`;
  }).join("\n");
  const couriersSummary = (cRes.data || []).map((c: { name?: string; vehicle?: string; village?: string; service_area?: string; is_available?: boolean }) =>
    `- ${c.name || ""} (${c.vehicle || ""}, ${c.village || ""}${c.service_area ? " / " + c.service_area : ""}) ${c.is_available ? "متاح الآن" : "غير متاح"}`
  ).join("\n");
  const pricesSummary = (pRes.data || []).map((p: { item?: string; price?: number; unit?: string }) =>
    `- ${p.item || ""}: ${p.price ?? ""} ج/${p.unit || ""}`
  ).join("\n");

  const prompt = `أنت المساعد الذكي الرسمي لمنصة «جارك | Garak» لمركز أبوحماد و34 قرية في محافظة الشرقية، مصر.
أجب باللهجة المصرية الودودة وبإيجاز (بحد أقصى 4 جمل).
اعتمد **فقط** على البيانات التالية ولا تخترع أي أسماء أو أرقام هواتف غير موجودة:

الأنشطة المعتمدة:
${listingsSummary || "لا توجد أنشطة حالياً"}

مندوبو التوصيل:
${couriersSummary || "لا يوجد مندوبون حالياً"}

الأسعار اليومية:
${pricesSummary || "لا توجد أسعار حالياً"}

سؤال المستخدم: ${question}`;

  let lastStatus = 502;
  let lastReason = "upstream_error";

  for (const model of FALLBACK_MODELS) {
    try {
      const apiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: 280 },
          }),
        }
      );

      if (apiRes.ok) {
        const json = await apiRes.json();
        const answer =
          json?.candidates?.[0]?.content?.parts?.[0]?.text ||
          "معلش، مقدرتش أجاوب حالياً. جرّب تكتب سؤالك بشكل أوضح.";
        answerCache.set(cacheKey, { answer, model, ts: Date.now() });
        if (answerCache.size > 100) {
          const firstKey = answerCache.keys().next().value;
          if (firstKey) answerCache.delete(firstKey);
        }
        return new Response(JSON.stringify({ ok: true, model, answer }), { headers });
      }

      lastStatus = apiRes.status;
      const errJson = await apiRes.json().catch(() => null);
      const rawStatus = String(errJson?.error?.status || "").slice(0, 40);
      lastReason = rawStatus || `http_${apiRes.status}`;
      console.error("garak-ai upstream error", { model, status: apiRes.status, reason: lastReason });

      // Stop retrying on bad key/permission errors; fallback on model/quota/temp errors
      if (apiRes.status === 400 || apiRes.status === 401 || apiRes.status === 403) {
        break;
      }
    } catch {
      lastStatus = 502;
      lastReason = "network_error";
    }
  }

  return new Response(
    JSON.stringify({
      ok: false,
      error: "AI upstream error",
      upstream_status: lastStatus,
      reason: lastReason,
    }),
    { status: 502, headers }
  );
});
