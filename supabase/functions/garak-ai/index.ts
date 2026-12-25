// Supabase Edge Function (FREE Tier ready): garak-ai (v79)
// Improvements: smart Arabic keyword pre-ranking over up to 250 listings so the AI
// always sees the most relevant businesses even as the directory grows, higher courier/price limits,
// gemini-2.5-flash model, in-memory sliding-window rate limiting, and strict CORS allowlist.
// Optional Secret: GEMINI_API_KEY (from Google AI Studio — free tier).
// Deploy: supabase functions deploy garak-ai
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") || "";
const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash";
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

function normAr(s: string): string {
  return String(s || "")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();
}

function rankListings<T extends { data?: Record<string, unknown> }>(rows: T[], question: string, maxItems = 80): T[] {
  const tokens = normAr(question)
    .split(/[\s,،.؟?!؟/\\-]+/)
    .filter((t) => t.length >= 2 && !["في", "من", "على", "عن", "الي", "إلي", "ايه", "مين", "فين", "بكام", "هل", "عند", "عندكم", "عايز", "محتاج", "ارقام", "رقم"].includes(t));
  if (!tokens.length || rows.length <= maxItems) return rows.slice(0, maxItems);

  const scored = rows.map((row) => {
    const d = row.data || {};
    const hay = normAr([d.name, d.category, d.village, d.area, d.description, d.address].filter(Boolean).join(" "));
    let score = 0;
    for (const tk of tokens) {
      if (hay.includes(tk)) score += normAr(String(d.name || "")).includes(tk) ? 4 : normAr(String(d.category || "")).includes(tk) ? 3 : 1;
    }
    if (d.featured || d.plan === "featured") score += 0.5;
    return { row, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxItems).map((s) => s.row);
}

function corsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";
  const allow = ALLOWED_ORIGINS.has(origin) ? origin : "https://rawad-store.github.io";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
}

Deno.serve(async (req) => {
  const headers = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });

  const clientIp = (req.headers.get("x-forwarded-for") || "anon").split(",")[0].trim();
  if (isRateLimited(clientIp)) {
    return new Response(JSON.stringify({ ok: false, error: "Too many requests — try again later" }), { status: 429, headers });
  }

  let body: { question?: string } = {};
  try { body = await req.json(); } catch { return new Response(JSON.stringify({ error: "Bad JSON" }), { status: 400, headers }); }

  const question = String(body.question || "").trim().slice(0, 300);
  if (!question) return new Response(JSON.stringify({ error: "Question required" }), { status: 400, headers });
  if (!GEMINI_API_KEY) {
    return new Response(JSON.stringify({ ok: false, error: "GEMINI_API_KEY not configured" }), { status: 503, headers });
  }

  const supabase = createClient(SUPABASE_URL, SERVICE_KEY);
  const [lRes, cRes, pRes] = await Promise.all([
    supabase.from("listings").select("id,data").eq("approved", true).limit(250),
    supabase.from("couriers").select("name,vehicle,village,service_area,is_available").eq("approved", true).limit(60),
    supabase.from("daily_prices").select("item,price,unit,village").limit(50),
  ]);

  const relevantListings = rankListings(lRes.data || [], question, 80);
  const listingsSummary = relevantListings.map((r: { id: string; data?: Record<string, unknown> }) => {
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

الأنشطة المعتمدة (الأكثر صلة بالسؤال):
${listingsSummary || "لا توجد أنشطة حالياً"}

مندوبو التوصيل:
${couriersSummary || "لا يوجد مندوبون حالياً"}

الأسعار اليومية:
${pricesSummary || "لا توجد أسعار حالياً"}

سؤال المستخدم: ${question}`;

  try {
    const apiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 280, temperature: 0.3 },
        }),
      }
    );
    if (!apiRes.ok) {
      return new Response(JSON.stringify({ ok: false, error: "AI upstream error" }), { status: 502, headers });
    }
    const json = await apiRes.json();
    const answer = json?.candidates?.[0]?.content?.parts?.[0]?.text || "معلش، مقدرتش أجاوب حالياً. جرّب تكتب سؤالك بشكل أوضح.";
    return new Response(JSON.stringify({ ok: true, answer }), { headers });
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "AI request failed" }), { status: 502, headers });
  }
});
