/* === GARAK v3.5.22 — التحليل الذكي (إدارة) ===
   - يتتبّع: الزيارات، البحث (بنتيجة/بدون نتيجة)، القرية، فتح النشاط، فتح أقسام الإدارة.
   - يخزّن مجمّع يوميًا في جدول analytics_daily عبر دالة analytics_bump (بدون كتابة مباشرة).
   - يعرض لوحة تحليل داخل الإدارة: أرقام اليوم، آخر ٧ أيام، أكثر البحثات، القرى، الأنشطة، وتنبيهات.
   - التنبيهات: شارة عدد على التاب + قائمة مرتبة بالأهمية. الإشعارات الخارجية: دايجست يومي واحد (مش لكل حدث).
*/
(function () {
  "use strict";

  const TABLE = "analytics_daily";
  const Q_KEY = "garak_analytics_q1";
  const SEEN_KEY = "garak_analytics_seen1";
  const DAY = 86400000;
  let flushing = false;
  let lastData = null;

  // ============ 1) التتبّع ============
  function readQ() {
    try { const a = JSON.parse(localStorage.getItem(Q_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function writeQ(a) { try { localStorage.setItem(Q_KEY, JSON.stringify(a.slice(-200))); } catch (e) {} }

  window.GK_TRACK = function (kind, key, n) { return track(kind, key, n); };

  function track(kind, key, n) {
    if (!kind) return;
    try {
      const q = readQ();
      q.push({ k: String(kind).slice(0, 40), y: String(key == null ? "" : key).slice(0, 120), n: Math.max(1, Number(n) || 1) });
      writeQ(q);
    } catch (e) {}
    if (readQ().length >= 8) flush();
  }

  function flush() {
    if (flushing) return;
    const q = readQ();
    if (!q.length) return;
    const db = window.garakDb;
    if (!db || typeof db.rpc !== "function") return;
    const merged = {};
    q.forEach(e => { const id = e.k + "\u0001" + e.y; merged[id] = (merged[id] || 0) + (e.n || 1); });
    const entries = Object.keys(merged).slice(0, 40).map(id => {
      const parts = id.split("\u0001");
      return { k: parts[0], y: parts.slice(1).join("\u0001"), n: Math.min(merged[id], 50) };
    });
    flushing = true;
    Promise.resolve(db.rpc("analytics_bump", { p_entries: entries }))
      .then(res => {
        flushing = false;
        if (!res || res.error) return;              // الجدول لسه مش متعمل: نسيب الطابور ونحاول بعدين
        writeQ(readQ().slice(q.length));
      })
      .catch(() => { flushing = false; });
  }

  const isMobile = () => window.matchMedia && window.matchMedia("(max-width:767px)").matches;
  const todayStr = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });

  function trackOnce(key, kind, val) {
    try {
      const seen = JSON.parse(sessionStorage.getItem(key) || "null");
      if (seen) return;
      sessionStorage.setItem(key, "1");
    } catch (e) {}
    track(kind, val);
  }

  function hookTracking() {
    trackOnce("garak_a_visit", "visit", isMobile() ? "mobile" : "desktop");

    // البحث: بنقيس النتيجة من عدّاد النتائج اللي التطبيق بيرسمه
    const fireSearch = (raw) => {
      const q = String(raw || "").trim();
      if (!q || q.length < 2) return;
      setTimeout(() => {
        let n = null;
        try {
          const t = (document.getElementById("dir-results-count") || {}).textContent || "";
          const m = String(t).match(/(\d+)/);
          if (m) n = Number(m[1]);
        } catch (e) {}
        if (n === 0) track("search_none", q);
        else track("search", q);
      }, 700);
    };
    const inp = document.getElementById("ai-search-input");
    if (inp) inp.addEventListener("keydown", e => { if (e.key === "Enter") fireSearch(inp.value); });
    const sbtn = document.getElementById("btn-ai-search");
    if (sbtn) sbtn.addEventListener("click", () => fireSearch((document.getElementById("ai-search-input") || {}).value));

    // القرية
    const vsel = document.getElementById("dir-village-filter");
    if (vsel) vsel.addEventListener("change", () => { if (vsel.value) track("village", vsel.value); });

    // v234: «فتح نشاط» بقى بينادات من openDetail نفسه — مفيش لفّاف على الدالة

    // أقسام الإدارة
    document.addEventListener("click", e => {
      const t = e.target && e.target.closest ? e.target.closest(".adm-tab-btn") : null;
      if (t && t.dataset && t.dataset.atab) track("admin_tab", t.dataset.atab);
    }, true);

    setInterval(flush, 45000);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  }

  // ============ 2) قراءة البيانات ============
  async function fetchAll() {
    const db = window.garakDb;
    if (!db) return null;
    const since = new Date(Date.now() - 30 * DAY).toLocaleDateString("en-CA");
    const safe = (p) => Promise.resolve(p).catch(() => ({ data: null, error: true }));
    const [ev, orders, claims, reqs, courses, flash, prices, listings] = await Promise.all([
      safe(db.from(TABLE).select("day,kind,key,n").gte("day", since).limit(6000)),
      safe(db.from("delivery_orders").select("id,status,created_at,courier_id").limit(1000)),
      safe(db.from("claim_requests").select("id,status,created_at").limit(600)),
      safe(db.from("requests").select("id,status,created_at").limit(600)),
      safe(db.from("couriers").select("id,approved,available").limit(600)),
      safe(db.from("flash_deals").select("id,expires_at").limit(300)),
      safe(db.from("daily_prices").select("id,price,updated_at").limit(100)),
      safe(db.from("listings").select("id,approved,data").limit(2000))
    ]);
    return {
      eventsOk: !ev.error && Array.isArray(ev.data),
      events: ev.data || [],
      orders: orders.data || [],
      claims: claims.data || [],
      reqs: reqs.data || [],
      couriers: courses.data || [],
      flash: flash.data || [],
      prices: prices.data || [],
      listings: listings.data || []
    };
  }

  function sumEvents(events, day) {
    const out = {};
    events.forEach(e => {
      if (day && e.day !== day) return;
      const k = e.kind + "|" + e.key;
      out[k] = (out[k] || 0) + (Number(e.n) || 0);
    });
    return out;
  }
  function topOf(events, kind, day, limit) {
    const m = {};
    events.forEach(e => {
      if (e.kind !== kind) return;
      if (day && e.day !== day) return;
      m[e.key] = (m[e.key] || 0) + (Number(e.n) || 0);
    });
    return Object.keys(m).map(k => ({ key: k, n: m[k] })).sort((a, b) => b.n - a.n).slice(0, limit || 5);
  }
  function totalOf(events, kind, day) {
    return events.reduce((n, e) => (e.kind === kind && (!day || e.day === day) ? n + (Number(e.n) || 0) : n), 0);
  }
  function daysBack(n) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) out.push(new Date(Date.now() - i * DAY).toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" }));
    return out;
  }
  const fmt = n => Number(n || 0).toLocaleString("en-US");

  // ============ 3) التنبيهات ============
  function buildInsights(d) {
    const out = [];
    const t = todayStr();
    const orders = d.orders || [];
    const newOrders = orders.filter(o => o.status === "new").length;
    const wayOrders = orders.filter(o => o.status === "on_the_way").length;
    const pendClaims = (d.claims || []).filter(c => c.status === "pending").length;
    const openReqs = (d.reqs || []).filter(r => r.status !== "closed").length;
    const oldReqs = (d.reqs || []).filter(r => r.status !== "closed" && Date.now() - Date.parse(r.created_at) > 3 * DAY).length;
    const pendCour = (d.couriers || []).filter(c => !c.approved).length;
    const activeFlash = (d.flash || []).filter(f => Date.parse(f.expires_at) > Date.now()).length;
    const noneSearches = topOf(d.events, "search_none", t, 50);
    const noneTotal = noneSearches.reduce((n, x) => n + x.n, 0);
    const visitsToday = totalOf(d.events, "visit", t);
    const visits7 = daysBack(7).reduce((n, day) => n + totalOf(d.events, "visit", day), 0);
    const avg7 = visits7 / 7;
    const manualPrices = (d.prices || []).filter(p => p.price != null && Number(p.price) > 0);
    const lastPrice = manualPrices.map(p => Date.parse(p.updated_at || 0)).sort((a, b) => b - a)[0] || 0;
    const shops = (d.listings || []).map(l => {
      const dd = l.data || {};
      return { id: l.id, name: dd.name || l.id, village: dd.village || "", views: Number(dd.views) || 0, clicks: Number(dd.clicks) || 0 };
    });
    const hotNoClick = shops.filter(s => s.views >= 10 && s.clicks === 0).sort((a, b) => b.views - a.views)[0];

    if (noneTotal >= 3) out.push({ level: "high", icon: "search", title: `${noneTotal} بحث بدون نتيجة النهاردة`, body: `أكتر اللي الناس بتدوّر عليه ومش لاقياه: ${noneSearches.slice(0, 3).map(x => x.key).join("، ")} — فرصة تضيفه للدليل.`, cta: "أضف نشاطاً", target: { type: "mode", value: "provider" } });
    if (newOrders > 0) out.push({ level: newOrders >= 3 ? "high" : "med", icon: "package", title: `${newOrders} طلب توصيل جديد مستني مندوب`, body: "افتح قسم طلبات التوصيل ووزّعها على المناديب.", cta: "افتح الطلبات", target: { type: "adminTab", value: "orders", scroll: "panel-orders" } });
    if (wayOrders > 0) out.push({ level: "med", icon: "bike", title: `${wayOrders} طلب في الطريق`, body: "تابع التسليم وكود الاستلام.", cta: "تابع الطلبات", target: { type: "adminTab", value: "orders", scroll: "panel-orders" } });
    if (pendClaims > 0) out.push({ level: pendClaims >= 3 ? "high" : "med", icon: "link", title: `${pendClaims} طلب ربط نشاط بانتظار مراجعتك`, body: "صاحب النشاط مستني الموافقة عشان يدير صفحته.", cta: "راجع طلبات الربط", target: { type: "claims" } });
    if (pendCour > 0) out.push({ level: "med", icon: "user", title: `${pendCour} مندوب بانتظار الاعتماد`, body: "راجع بياناته واعتمده عشان يبدأ يستقبل طلبات.", cta: "راجع المناديب", target: { type: "adminTab", value: "couriers", scroll: "panel-couriers" } });
    if (oldReqs > 0) out.push({ level: "med", icon: "megaphone", title: `${oldReqs} طلب في «مين عنده؟» مفتوح من أكتر من ٣ أيام`, body: `إجمالي المفتوح ${openReqs} — قفل اللي خلص عشان القسم يفضل نظيف.`, cta: "افتح «مين عنده؟»", target: { type: "mode", value: "requests", scroll: "requests-list" } });
    if (!lastPrice || Date.now() - lastPrice > 2 * DAY) out.push({ level: "med", icon: "trending-up", title: "أسعار اليوم مش محدَّثة", body: "اكتب أسعار النهاردة عشان تظهر للناس في الشريط.", cta: "افتح الأسعار", target: { type: "prices" } });
    if (activeFlash === 0) out.push({ level: "low", icon: "zap", title: "مفيش عرض خاطف شغال", body: "عرض واحد شغال بيحرّك القسم كله في الرئيسية.", cta: "شوف قسم العروض", target: { type: "flash" } });
    if (hotNoClick) out.push({ level: "low", icon: "store", title: `«${hotNoClick.name}» عليه ${hotNoClick.views} مشاهدة و٠ ضغطة`, body: "الناس بتشوف ومش بتتواصل — راجع الصورة ورقم الواتساب.", cta: "افتح النشاط", target: { type: "listing", value: hotNoClick.id } });
    // المقارنة بمعدل الأيام السابقة: لازم يكون فيه ٣ أيام فيها زيارات على الأقل، وإلا مفيش «معدل» أصلًا
    const prevDays = daysBack(7).slice(0, 6);
    const prevVisits = prevDays.reduce((n, day) => n + totalOf(d.events, "visit", day), 0);
    const activePrevDays = prevDays.filter(day => totalOf(d.events, "visit", day) > 0).length;
    const avgPrev = activePrevDays ? prevVisits / activePrevDays : 0;
    if (activePrevDays >= 3 && avgPrev >= 5 && visitsToday >= Math.ceil(avgPrev * 2)) out.push({ level: "low", icon: "sparkles", title: "زيارات النهاردة ضعف المعدل", body: `${visitsToday} زيارة مقابل متوسط ${Math.round(avgPrev)} في اليوم على آخر ${activePrevDays} أيام.`, cta: "", target: null });
    if (!out.length) out.push({ level: "ok", icon: "check", title: "كله متظبط", body: "مفيش حاجة محتاجة تدخلك دلوقتي." });
    return out;
  }

  // ============ 4) الرسم ============
  const ICO = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    package: '<path d="M12 3 3 7.5v9L12 21l9-4.5v-9L12 3z"/><path d="M3 7.5 12 12l9-4.5"/>',
    bike: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h6l-3-7H8"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    "trending-up": '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
    zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    store: '<path d="M3 9h18l-1.5-5h-15L3 9z"/><path d="M5 9v11h14V9"/>',
    sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/>',
    check: '<path d="m4 12 5 5L20 6"/>'
  };
  const ico = (n, s) => `<svg viewBox="0 0 24 24" width="${s || 16}" height="${s || 16}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n] || ""}</svg>`;
  const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function kpi(label, value, sub, color) {
    return `<div style="flex:1 1 132px;min-width:0;background:#fff;border:1px solid #E4E4E7;border-radius:16px;padding:11px 12px;box-shadow:0 1px 2px rgba(0,0,0,.03)">
      <div style="font-size:11px;font-weight:800;color:#475569">${esc(label)}</div>
      <div style="font-size:23px;font-weight:900;color:${color || "#0F2342"};line-height:1.2;letter-spacing:-.3px;font-variant-numeric:tabular-nums">${esc(value)}</div>
      ${sub ? `<div style="font-size:10.5px;font-weight:700;color:#64748B">${esc(sub)}</div>` : ""}
    </div>`;
  }
  function bars(days, values, label) {
    const max = Math.max(1, ...values);
    return `<div style="display:flex;align-items:flex-end;gap:6px;height:74px;padding-top:6px">
      ${values.map((v, i) => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px">
        <div title="${v}" style="width:100%;height:${Math.max(4, Math.round((v / max) * 56))}px;border-radius:6px;background:${i === values.length - 1 ? "#0F2342" : "#F6B21B"}"></div>
        <span style="font-size:9px;font-weight:800;color:#94A3B8">${esc(days[i].slice(5))}</span>
      </div>`).join("")}
    </div><div style="font-size:10.5px;font-weight:800;color:#64748B;text-align:center">${esc(label)}</div>`;
  }
  function listBox(title, rows, emptyTxt, labelOf) {
    const label = (r) => {
      let t = r.key;
      try { if (typeof labelOf === "function") t = labelOf(r.key) || r.key; } catch (e) { t = r.key; }
      return String(t);
    };
    return `<div style="background:#fff;border:1px solid #E4E4E7;border-radius:16px;padding:12px">
      <div style="font-size:12px;font-weight:900;color:#0F2342;margin-bottom:7px">${esc(title)}</div>
      ${rows.length ? rows.map((r, i) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-top:${i ? "1px solid #F4F4F5" : "0"}">
        <span title="${esc(label(r))}" style="font-size:12px;font-weight:800;color:#0F2342;line-height:1.35;overflow-wrap:anywhere">${esc(label(r))}</span>
        <span style="flex:0 0 auto;font-size:11.5px;font-weight:900;color:#0F2342;background:#FEF3C7;border-radius:999px;padding:1px 9px">${fmt(r.n)}</span>
      </div>`).join("") : `<p style="font-size:11px;color:#94A3B8;font-weight:700;margin:4px 0">${esc(emptyTxt)}</p>`}
    </div>`;
  }

  /* ===== v244/v245: تحليل ذكي بالذكاء الاصطناعي — مايختفيش أبدًا، ويترسم تاني بعد أي إعادة رسم ===== */
  let aiInsight = null, aiBusy = false, aiAt = 0, aiErr = false, aiTried = 0;
  const AI_KEY = "gk-an-ai-cache";
  function aiCacheLoad() {
    try {
      const c = JSON.parse(localStorage.getItem(AI_KEY) || "null");
      if (c && c.at && Date.now() - c.at < 30 * 60000 && c.data) { aiInsight = c.data; aiAt = c.at; }
    } catch (e) {}
  }
  function aiCacheSave() {
    try { localStorage.setItem(AI_KEY, JSON.stringify({ at: aiAt, data: aiInsight })); } catch (e) {}
  }
  function factsOf(d) {
    const t = todayStr();
    const days = daysBack(7);
    const visits = days.map(x => totalOf(d.events, "visit", x));
    const searches = days.map(x => totalOf(d.events, "search", x) + totalOf(d.events, "search_none", x));
    const byV = {}, byC = {};
    (d.listings || []).forEach(l => {
      const v = (l.data && l.data.village) || "", c = (l.data && l.data.category) || "";
      if (v) byV[v] = (byV[v] || 0) + 1;
      if (c) byC[c] = (byC[c] || 0) + 1;
    });
    const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
    const orders = d.orders || [];
    return {
      today: t,
      visits7: visits, searches7: searches,
      visitsToday: visits[6] || 0, visitsYest: visits[5] || 0,
      searchNoneToday: totalOf(d.events, "search_none", t),
      searchNoneTop: topOf(d.events, "search_none", t, 4).map(x => [x.key, x.n]),
      ordersToday: orders.filter(o => String(o.created_at || "").slice(0, 10) === t).length,
      ordersOpen: orders.filter(o => ["new", "accepted", "on_the_way"].includes(o.status)).length,
      pendingListings: (d.listings || []).filter(l => l.approved !== true).length,
      pendingClaims: (d.claims || []).filter(c => c.status === "pending").length,
      pendingReviews: (d.reviews || []).filter(r => r.approved === false).length,
      dealsActive: (d.flash || []).filter(f => Date.parse(f.expires_at) > Date.now()).length,
      topVillages: top(byV, 3), topCats: top(byC, 3),
      villagesCount: Object.keys(byV).length, catsCount: Object.keys(byC).length,
      listingsTotal: (d.listings || []).length
    };
  }
  function aiWatch() {
    const panel = document.getElementById("panel-analytics");
    if (!panel || panel.__aiWatch) return;
    panel.__aiWatch = 1;
    try {
      // v245: أي إعادة رسم للوحة بتعمل #gk-an-ai جديد فاضي — لازم البلوك يترسم تاني مش يفضل فاضي
      new MutationObserver(() => {
        const h = document.getElementById("gk-an-ai");
        if (h && h.firstChild) return;
        if (!aiInsight && !aiErr && !aiBusy) return;
        try { renderAiBlock(aiBusy); } catch (e) {}
      }).observe(panel, { childList: true });
    } catch (e) {}
  }
  function aiHost() {
    let host = document.getElementById("gk-an-ai");
    if (host) return host;
    const panel = document.getElementById("panel-analytics");
    if (!panel) return null;
    host = document.createElement("div");
    host.id = "gk-an-ai";
    host.style.marginBottom = "10px";
    panel.insertBefore(host, panel.firstChild);
    return host;
  }
  async function loadInsights(d, force) {
    if (aiBusy) return;
    // v245: لو التحليل موجود في الكاش، ارسمه فورًا بدل ما تخرج وتسيبه فاضي
    if (!force && aiInsight && Date.now() - aiAt < 30 * 60000) { renderAiBlock(false); return; }
    const cfg = window.GARAK_CONFIG || {};
    if (!cfg.url || !cfg.key) { aiErr = true; renderAiBlock(false); return; }
    aiBusy = true; aiErr = false;
    renderAiBlock(true);
    let ok = false;
    for (let attempt = 0; attempt < 2 && !ok; attempt++) {
      try {
        const res = await fetch(cfg.url.replace(/\/+$/, "") + "/functions/v1/garak-ai", {
          method: "POST",
          headers: { "Content-Type": "application/json", "apikey": cfg.key, "Authorization": "Bearer " + cfg.key },
          body: JSON.stringify({ task: "admin_insights", q: "analytics", facts: factsOf(d) })
        });
        const j = await res.json().catch(() => null);
        if (j && j.ok && j.result) { aiInsight = j.result; aiAt = Date.now(); aiCacheSave(); ok = true; }
      } catch (e) {}
      if (!ok && attempt === 0) await new Promise(r => setTimeout(r, 1400));
    }
    aiBusy = false;
    if (!ok) aiErr = true;
    renderAiBlock(false);
  }
  function renderAiBlock(busy) {
    const host = aiHost();
    if (!host) return;
    if (!aiInsight && !busy && !aiErr) { host.innerHTML = ""; return; }
    if (!aiInsight && busy) {
      host.innerHTML = `<div style="background:linear-gradient(135deg,#0F2342,#164A8A);border-radius:16px;padding:13px;color:#fff;font-size:12px;font-weight:900">🧠 بحلّل أرقامك… ثانية</div>`;
      return;
    }
    if (!aiInsight && aiErr) {
      host.innerHTML = `<div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:16px;padding:12px;color:#92400E;font-size:11.5px;font-weight:900;display:flex;align-items:center;justify-content:space-between;gap:8px">
        <span>🧠 التحليل الذكي مش متاح دلوقتي — الأرقام تحت زي ما هي</span>
        <button type="button" id="gk-an-ai-re" style="background:#0F2342;color:#FFD100;border:0;border-radius:9px;padding:5px 10px;font-size:11px;font-weight:900;font-family:inherit">جرّب تاني</button>
      </div>`;
      const b = document.getElementById("gk-an-ai-re");
      if (b) b.onclick = () => { if (lastData) loadInsights(lastData, true); };
      return;
    }
    const r = aiInsight || {};
    const li = (arr, icon) => (arr || []).map(x => `<div style="display:flex;gap:6px;align-items:flex-start;margin-top:5px"><span>${icon}</span><span style="flex:1">${esc(x)}</span></div>`).join("");
    host.innerHTML = `<div style="background:linear-gradient(135deg,#0F2342,#164A8A);border-radius:16px;padding:13px;color:#fff">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <strong style="font-size:12.5px">🧠 تحليل ذكي</strong>
        <button type="button" id="gk-an-ai-re" style="background:rgba(255,255,255,.15);color:#FFD100;border:0;border-radius:9px;padding:4px 9px;font-size:10.5px;font-weight:900;font-family:inherit">${busy ? "بيحلّل…" : "حلّل تاني"}</button>
      </div>
      ${r.summary ? `<div style="font-size:12px;font-weight:800;line-height:1.7;margin-top:7px;color:#E6EEF8">${esc(r.summary)}</div>` : ""}
      ${(r.bullets || []).length ? `<div style="font-size:11.5px;font-weight:700;margin-top:8px;color:#fff">${li(r.bullets, "•")}</div>` : ""}
      ${(r.actions || []).length ? `<div style="margin-top:9px;padding-top:8px;border-top:1px solid rgba(255,255,255,.15);font-size:11.5px;font-weight:800">${li(r.actions, "✅")}</div>` : ""}
      <div style="margin-top:7px;font-size:9.5px;font-weight:700;color:#9FB3CC">أرقامك بس — بدون أي تقديرات مخترعة</div>
    </div>`;
    const re = document.getElementById("gk-an-ai-re");
    if (re) re.onclick = () => { if (lastData) loadInsights(lastData, true); };
  }

  /* ===== v242: زرارَي «تحديث الآن» و«انسخ ملخص النهاردة» — تفويض + رد فعل واضح ===== */
  let lastDigest = "";
  function anToast(msg) {
    try {
      const el = document.getElementById("toast"), m = document.getElementById("toast-msg");
      if (!el || !m) return;
      m.textContent = msg;
      el.classList.remove("hidden");
      clearTimeout(window.__gkAnToastT);
      window.__gkAnToastT = setTimeout(() => { try { el.classList.add("hidden"); } catch (e) {} }, 2600);
    } catch (e) {}
  }
  function copyText(txt) {
    return new Promise(resolve => {
      const fallback = () => {
        try {
          const ta = document.createElement("textarea");
          ta.value = txt;
          ta.setAttribute("readonly", "");
          ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
          document.body.appendChild(ta);
          ta.select(); ta.setSelectionRange(0, ta.value.length);
          const ok = document.execCommand("copy");
          document.body.removeChild(ta);
          resolve(!!ok);
        } catch (e) { resolve(false); }
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(() => resolve(true)).catch(fallback);
        } else fallback();
      } catch (e) { fallback(); }
    });
  }
  function bindDigestButtons() {
    if (window.__gkAnDigestBound) return;
    window.__gkAnDigestBound = 1;
    document.addEventListener("click", async (e) => {
      const t = e.target;
      if (!t || !t.closest) return;
      const rb = t.closest("#garak-an-refresh");
      if (rb) {
        e.preventDefault();
        if (rb.dataset.busy) return;
        rb.dataset.busy = "1";
        const old = rb.textContent;
        rb.textContent = "بنحدّث…"; rb.disabled = true;
        let ok = false;
        try { ok = await refresh(true); } catch (er) { ok = false; }
        delete rb.dataset.busy;
        rb.disabled = false; rb.textContent = old;
        anToast(ok ? "تم تحديث الأرقام ✓" : "تعذّر التحديث دلوقتي — جرّب تاني");
        return;
      }
      const cb = t.closest("#garak-an-copy");
      if (cb) {
        e.preventDefault();
        const txt = lastDigest || "ملخص جارك — " + todayStr();
        const ok = await copyText(txt);
        if (ok) {
          const old = cb.textContent;
          cb.textContent = "اتنسخ ✓";
          setTimeout(() => { try { cb.textContent = old; } catch (er) {} }, 1800);
          anToast("تم نسخ ملخص النهاردة ✓");
        } else {
          anToast("تعذّر النسخ التلقائي — جرّب من متصفح تاني");
        }
      }
    }, true);
  }

  function renderPanel(d) {
    const mount = document.getElementById("panel-analytics");
    if (!mount) return;
    const t = todayStr();
    const days = daysBack(7);
    const visits = days.map(x => totalOf(d.events, "visit", x));
    const searches = days.map(x => totalOf(d.events, "search", x) + totalOf(d.events, "search_none", x));
    const insights = buildInsights(d);
    const orders = d.orders || [];
    const todayOrders = orders.filter(o => String(o.created_at || "").slice(0, 10) === t).length;
    const activeFlash = (d.flash || []).filter(f => Date.parse(f.expires_at) > Date.now()).length;
    const approved = (d.listings || []).filter(l => l.approved === true).length;
    const pendingListings = (d.listings || []).filter(l => l.approved !== true).length;
    const pendClaims = (d.claims || []).filter(c => c.status === "pending").length;
    const openReqs = (d.reqs || []).filter(r => r.status !== "closed").length;
    const manualPrices = (d.prices || []).filter(p => p.price != null && Number(p.price) > 0).length;
    const urgent = insights.filter(i => i.level === "high").length;
    // خريطة معرّف النشاط → اسمه، عشان اللوحة تعرض أسماء المحلات مش أكواد
    const listingNames = {};
    (d.listings || []).forEach(l => { const dd = l.data || {}; listingNames[String(l.id)] = String(dd.name || "").trim() || String(l.id); });
    const shopNameOf = (key) => listingNames[String(key)] || "نشاط محذوف";

    mount.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px">
        <div style="background:linear-gradient(135deg,#0F2342,#163B6E);border-radius:18px;padding:14px;color:#fff">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <div style="display:flex;align-items:center;gap:8px">
              <span style="width:30px;height:30px;border-radius:10px;background:#FDE68A;color:#78350F;display:inline-flex;align-items:center;justify-content:center">${ico("sparkles", 17)}</span>
              <div>
                <h3 style="font-size:14px;font-weight:900;margin:0">التحليل الذكي</h3>
                <p style="font-size:11px;font-weight:700;color:#CBD5E1;margin:0">كل اللي بيحصل في جارك — وأول بأول</p>
              </div>
            </div>
            <span style="font-size:10.5px;font-weight:900;background:${urgent ? "#DC2626" : "#047857"};padding:3px 9px;border-radius:999px">${urgent ? urgent + " يحتاج تدخلك" : "كله متظبط"}</span>
          </div>
          <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
            ${kpi("زيارات النهاردة", fmt(visits[6]), visits[5] ? `أمس ${fmt(visits[5])} (${visits[6] >= visits[5] ? "▲" : "▼"} ${Math.abs(Math.round(((visits[6] - visits[5]) / Math.max(1, visits[5])) * 100))}%)` : "أول يوم مسجّل")}
            ${kpi("بحث النهاردة", fmt(searches[6]), `${fmt(totalOf(d.events, "search_none", t))} بدون نتيجة`)}
            ${kpi("طلبات توصيل النهاردة", fmt(todayOrders), `مفتوح ${orders.filter(o => ["new", "accepted", "on_the_way"].includes(o.status)).length}`)}
            ${(() => {
              const reqsToday = (d.reqs || []).filter(r => String(r.created_at || "").slice(0, 10) === t).length;
              const srch = searches[6] || 0;
              const pct = srch ? Math.round((reqsToday / srch) * 100) : 0;
              return kpi("احتياجات اتحولت لطلب", srch ? pct + "%" : "—", srch ? `من ${fmt(srch)} بحث • ${fmt(reqsToday)} طلب «مين عنده؟»` : "لسه مفيش بحث متسجل النهاردة", "#7C3AED");
            })()}
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${kpi("الأنشطة المعتمدة", fmt(approved), pendingListings ? `${pendingListings} بانتظار الاعتماد` : "مفيش معلّق")}
          ${kpi("طلبات ربط", fmt(pendClaims), pendClaims ? "بانتظار مراجعتك" : "مفيش معلّق")}
          ${kpi("مين عنده؟", fmt(openReqs), "طلب مفتوح")}
          ${kpi("عروض خاطفة", fmt(activeFlash), "شغالة الآن")}
          ${kpi("أسعار مكتوبة", fmt(manualPrices), "بإيد المشرف")}
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <div style="flex:1 1 240px;background:#fff;border:1px solid #E4E4E7;border-radius:16px;padding:12px">
            <div style="font-size:12px;font-weight:900;color:#0F2342;margin-bottom:4px">الزيارات — آخر ٧ أيام</div>
            ${bars(days, visits, `إجمالي ${fmt(visits.reduce((a, b) => a + b, 0))} زيارة`)}
          </div>
          <div style="flex:1 1 240px;background:#fff;border:1px solid #E4E4E7;border-radius:16px;padding:12px">
            <div style="font-size:12px;font-weight:900;color:#0F2342;margin-bottom:4px">البحث — آخر ٧ أيام</div>
            ${bars(days, searches, `إجمالي ${fmt(searches.reduce((a, b) => a + b, 0))} بحث`)}
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${listBox("أكتر بحث النهاردة", topOf(d.events, "search", t, 5), "لسه مفيش بحث متسجل النهاردة")}
          ${listBox("بحث بدون نتيجة (فرص)", topOf(d.events, "search_none", t, 5), "مفيش — كل اللي الناس بتدوّر عليه موجود")}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${listBox("أكتر القرى", topOf(d.events, "village", null, 5), "لسه مفيش فلترة قرى متسجلة")}
          ${listBox("أكتر الأنشطة فتحًا", topOf(d.events, "shop_view", null, 5), "لسه مفيش فتح أنشطة متسجل", shopNameOf)}
        </div>

        <div style="background:#fff;border:1px solid #E4E4E7;border-radius:16px;padding:12px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">
            <div style="font-size:12px;font-weight:900;color:#0F2342">التنبيهات</div>
            <span style="font-size:10px;font-weight:800;color:#94A3B8">${esc(d.eventsOk ? "بيانات التتبع متاحة" : "التتبع لسه مش متفعّل")}</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px">
            ${insights.map((i, idx) => {
              const clickable = !!i.target;
              const col = i.level === "high" ? "#B91C1C" : i.level === "med" ? "#92400E" : "#334155";
              return `<div role="${clickable ? "button" : "note"}" tabindex="${clickable ? "0" : "-1"}" data-an-idx="${idx}" style="display:flex;gap:9px;align-items:flex-start;border:1px solid ${i.level === "high" ? "#FECACA" : i.level === "med" ? "#FDE68A" : "#E4E4E7"};background:${i.level === "high" ? "#FEF2F2" : i.level === "med" ? "#FFFBEB" : "#F8FAFC"};border-radius:12px;padding:9px 10px;cursor:${clickable ? "pointer" : "default"}">
                <span style="flex:0 0 auto;width:24px;height:24px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;background:#fff;color:${col}">${ico(i.icon, 14)}</span>
                <div style="min-width:0;flex:1 1 auto">
                  <div style="font-size:11.5px;font-weight:900;color:#0F2342">${esc(i.title)}</div>
                  <div style="font-size:10.5px;font-weight:700;color:#64748B;line-height:1.45">${esc(i.body)}</div>
                  ${clickable ? `<span style="display:inline-flex;align-items:center;gap:4px;margin-top:5px;font-size:10.5px;font-weight:900;color:#0F2342;background:#fff;border:1px solid #E4E4E7;border-radius:999px;padding:2px 9px">${esc(i.cta || "افتح")}<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></span>` : ""}
                </div>
              </div>`;
            }).join("")}
          </div>
        </div>

        <div id="gk-an-ai" style="margin-bottom:10px"></div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:10.5px;font-weight:800;color:#94A3B8">
          <span>آخر تحديث: ${new Date().toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" })}</span>
          <div style="display:flex;gap:6px">
            <button type="button" id="garak-an-copy" style="border:1px solid #E4E4E7;background:#fff;border-radius:10px;padding:5px 11px;font-size:11px;font-weight:900;color:#0F2342;cursor:pointer">انسخ ملخص النهاردة</button>
            <button type="button" id="garak-an-refresh" style="border:1px solid #E4E4E7;background:#fff;border-radius:10px;padding:5px 11px;font-size:11px;font-weight:900;color:#0F2342;cursor:pointer">تحديث الآن</button>
          </div>
        </div>
        ${d.eventsOk ? "" : `<p style="font-size:10.5px;font-weight:800;color:#92400E;background:#FFFBEB;border:1px solid #FDE68A;border-radius:12px;padding:9px">التتبّع التفصيلي (زيارات/بحث) محتاج تشغيل <b>analytics-setup.sql</b> مرة واحدة في Supabase. الأرقام التانية (طلبات، ربط، عروض، أسعار) شغالة من بياناتك الحالية.</p>`}
      </div>`;
    /* v242: الأزرار كانت بتتربط وقت الرسم بس، فأي إعادة رسم كانت بتسيبلها من غير مستمع وتبان «ميتة».
       دلوقتي: بنحفظ نص الملخص هنا، والمستمع واحد مفوّض على document — بيفضل شغال مهما اتعاد الرسم. */
    try {
      const _t = todayStr();
      const _lines = [
        "ملخص جارك — " + _t,
        "زيارات: " + fmt(visits[6]) + " (أمس " + fmt(visits[5]) + ")",
        "بحث: " + fmt(searches[6]) + " — بدون نتيجة: " + fmt(totalOf(d.events, "search_none", _t)),
        "طلبات توصيل النهاردة: " + fmt(todayOrders) + " • مفتوح: " + orders.filter(o => ["new", "accepted", "on_the_way"].includes(o.status)).length,
        "طلبات ربط بانتظار المراجعة: " + fmt(pendClaims),
        "أنشطة معتمدة: " + fmt(approved) + " • بانتظار الاعتماد: " + fmt(pendingListings),
        "عروض خاطفة شغالة: " + fmt(activeFlash)
      ];
      const _topNone = topOf(d.events, "search_none", _t, 3);
      if (_topNone.length) _lines.push("أكتر بحث بدون نتيجة: " + _topNone.map(x => x.key + " (" + x.n + ")").join("، "));
      lastDigest = _lines.join("\n");
    } catch (e) {}
    bindDigestButtons();
    try { aiWatch(); } catch (e) {}
    try { loadInsights(d, false); } catch (e) {}
    mount.querySelectorAll("[data-an-idx]").forEach(el => {
      const item = insights[Number(el.dataset.anIdx)];
      if (!item || !item.target) return;
      const fire = () => { track("alert_tap", String(item.title).slice(0, 60)); goTo(item.target); };
      el.addEventListener("click", fire);
      el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fire(); } });
    });
  }

  function updateBadge(insights) {
    const tab = document.querySelector('.adm-tab-btn[data-atab="analytics"]');
    if (!tab) return;
    let b = tab.querySelector(".garak-an-badge");
    const urgent = insights.filter(i => i.level === "high").length;
    if (urgent > 0) {
      if (!b) { b = document.createElement("span"); b.className = "garak-an-badge"; tab.appendChild(b); }
      b.textContent = String(urgent);
      b.style.cssText = "margin-inline-start:5px;min-width:17px;height:17px;padding:0 5px;border-radius:999px;background:#DC2626;color:#fff;font-size:10px;font-weight:900;display:inline-flex;align-items:center;justify-content:center";
    } else if (b) b.remove();
  }

  async function refresh(force) {
    if (!(window.GARAK_CLOUD && window.GARAK_CLOUD.isAdmin)) return false;
    if (!force && lastData && Date.now() - (lastData._at || 0) < 60000) return true;
    const mount = document.getElementById("panel-analytics");
    if (mount && !mount.dataset.loading) {
      mount.dataset.loading = "1";
      if (!lastData) mount.innerHTML = `<p style="font-size:12px;font-weight:800;color:#64748B;text-align:center;padding:22px">بجمع أرقام جارك…</p>`;
    }
    let d = null;
    try { d = await fetchAll(); } catch (e) { d = null; }
    if (mount) delete mount.dataset.loading;
    if (!d) {
      if (mount && !lastData) mount.innerHTML = `<p style="font-size:12px;font-weight:800;color:#92400E;background:#FFFBEB;border:1px solid #FDE68A;border-radius:12px;padding:12px;text-align:center">تعذّر تحميل الأرقام دلوقتي — تأكد من الاتصال واضغط «تحديث الآن».</p>`;
      return false;
    }
    d._at = Date.now();
    lastData = d;
    renderPanel(d);
    updateBadge(buildInsights(d));
    maybeShowDigest(d);
    return true;
  }


  // ============ 4ب) ملخص يومي مرة واحدة (بعد ٨ مساءً) ============
  function maybeShowDigest(d) {
    try {
      if (!(window.GARAK_CLOUD && window.GARAK_CLOUD.isAdmin)) return;
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      const nowCairo = new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
      if (nowCairo.getHours() < 20) return;
      const key = "garak_analytics_digest_" + todayStr();
      if (localStorage.getItem(key) === "1") return;
      const t = todayStr();
      // لو ملخص السيرفر (GitHub Actions) اتبعت النهاردة، ما نبعتهوش تاني من التطبيق
      if ((d.events || []).some(e => e.kind === "digest_sent" && e.day === t)) { localStorage.setItem(key, "1"); return; }
      const visits = totalOf(d.events, "visit", t);
      const searches = totalOf(d.events, "search", t) + totalOf(d.events, "search_none", t);
      const noneTop = topOf(d.events, "search_none", t, 2).map(x => x.key).join("، ");
      const todayOrders = (d.orders || []).filter(o => String(o.created_at || "").slice(0, 10) === t).length;
      const pendClaims = (d.claims || []).filter(c => c.status === "pending").length;
      const newOrders = (d.orders || []).filter(o => o.status === "new").length;
      const parts = [];
      if (visits) parts.push(`${visits} زيارة`);
      if (searches) parts.push(`${searches} بحث`);
      if (todayOrders) parts.push(`${todayOrders} طلب توصيل`);
      if (pendClaims) parts.push(`${pendClaims} طلب ربط بانتظارك`);
      if (newOrders) parts.push(`${newOrders} طلب مستني مندوب`);
      const body = parts.length
        ? parts.join(" • ") + (noneTop ? ` — أكتر بحث بدون نتيجة: ${noneTop}` : "")
        : "مفيش حركة مسجّلة النهاردة — جرّب تنشر عرض خاطف أو سعر جديد يحرّك الناس.";
      const title = "جارك — ملخص النهاردة";
      if ("serviceWorker" in navigator && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(reg => reg.showNotification(title, {
          body, icon: "./icon-192.png", badge: "./badge-96.png", dir: "rtl", lang: "ar", tag: "garak-digest-" + t
        })).catch(() => {});
      } else {
        try { new Notification(title, { body, icon: "./icon-192.png", dir: "rtl" }); } catch (e) {}
      }
      localStorage.setItem(key, "1");
    } catch (e) {}
  }


  // ============ 4ج) التوجيه: كل تنبيه بيودّي لمكانه بالظبط ============
  function clickMode(mode) {
    const btns = Array.from(document.querySelectorAll('[data-mode="' + mode + '"]'));
    const vis = btns.find(b => b.offsetParent !== null) || btns[0];
    if (vis) vis.click();
    return !!vis;
  }
  function scrollToEl(id) {
    const el = document.getElementById(id);
    if (!el) return false;
    try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
    try {
      el.style.transition = "box-shadow .35s ease";
      el.style.boxShadow = "0 0 0 3px rgba(246,178,27,.55)";
      setTimeout(() => { el.style.boxShadow = ""; }, 1600);
    } catch (e) {}
    return true;
  }
  function scrollWhenReady(id, tries) {
    let n = tries == null ? 10 : tries;
    const step = () => {
      const el = document.getElementById(id);
      if (el && el.offsetParent !== null && el.getBoundingClientRect().height > 0) { scrollToEl(id); return; }
      if (n-- > 0) setTimeout(step, 180);
    };
    step();
  }
  function goTo(target) {
    if (!target) return false;
    try {
      if (target.type === "adminTab") {
        const t = document.querySelector('.adm-tab-btn[data-atab="' + target.value + '"]');
        if (!t) return false;
        if (!t.classList.contains("is-active")) t.click();
        setTimeout(() => scrollWhenReady(target.scroll || ("panel-" + target.value)), 260);
        return true;
      }
      if (target.type === "claims") {
        if (!clickMode("admin")) return false;
        setTimeout(() => scrollWhenReady("adm-claims"), 300);
        return true;
      }
      if (target.type === "mode") {
        if (!clickMode(target.value)) return false;
        if (target.scroll) setTimeout(() => scrollWhenReady(target.scroll), 320);
        else setTimeout(() => { try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) {} }, 200);
        return true;
      }
      if (target.type === "prices") {
        if (!clickMode("directory")) return false;
        const fold = document.getElementById("gk-prices-fold");
        if (fold && !fold.open) { try { fold.open = true; } catch (e) {} }
        setTimeout(() => scrollWhenReady("prices-section"), 340);
        return true;
      }
      if (target.type === "flash") {
        if (!clickMode("directory")) return false;
        setTimeout(() => {
          const tile = document.querySelector('#gk-tiles button[aria-controls="gk-flash-section"]');
          if (tile) { tile.click(); setTimeout(() => scrollWhenReady("gk-flash-section"), 320); }
          else scrollWhenReady("gk-flash-section");
        }, 260);
        return true;
      }
      if (target.type === "listing") {
        if (typeof window.openDetail === "function") { window.openDetail(target.value); return true; }
        return false;
      }
    } catch (e) {}
    return false;
  }

  // ============ 5) التاب واللوحة ============
  function buildTab() {
    const strip = document.querySelector(".adm-tabs-strip");
    if (!strip || document.querySelector('.adm-tab-btn[data-atab="analytics"]')) return false;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "adm-tab-btn";
    btn.dataset.atab = "analytics";
    btn.setAttribute("role", "tab");
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO.sparkles}</svg> التحليل الذكي`;
    strip.appendChild(btn);

    const panel = document.createElement("div");
    panel.id = "panel-analytics";
    panel.className = "hidden p-3.5 sm:p-4";
    const anchor = document.getElementById("panel-orders");
    if (anchor && anchor.parentElement) anchor.parentElement.insertBefore(panel, anchor.nextSibling);
    else strip.parentElement.appendChild(panel);

    btn.onclick = () => {
      // v239: نبلّغ التطبيق إن التاب النشط بقى «التحليل الذكي» عشان أي إعادة رسم ما ترجّعش التاب القديم
      try { if (window.GKSetAdminTab) window.GKSetAdminTab("analytics"); } catch (e) {}
      document.querySelectorAll(".adm-tab-btn").forEach(x => x.classList.toggle("is-active", x === btn));
      document.querySelectorAll('[id^="panel-"], #tbl-listings, #adm-listings-toolbar, #adm-table-scroll-hint').forEach(p => p.classList.add("hidden"));
      panel.classList.remove("hidden");
      try { panel.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
      refresh(true);
      try { track("admin_tab", "analytics"); } catch (e) {}
    };
    // لو المستخدم دوس تاب تاني، نخفي لوحتنا
    const obs = new MutationObserver(() => {
      const act = document.querySelector(".adm-tab-btn.is-active");
      if (!act) return;
      if (act.dataset.atab !== "analytics") panel.classList.add("hidden");
    });
    obs.observe(strip, { subtree: true, attributes: true, attributeFilter: ["class"] });
    return true;
  }

  function boot() {
    hookTracking();
    // v242: نربط أزرار اللوحة مرة واحدة من أول التشغيل — مش وقت الرسم بس
    try { bindDigestButtons(); } catch (e) {}
    try { aiCacheLoad(); } catch (e) {}
    if (buildTab()) setTimeout(() => refresh(true), 1200);
    else setTimeout(boot, 1500);
  }

  window.GARAK_ANALYTICS = {
    refresh: () => refresh(true), track, flush,
    /* v250: أي نداء مباشر بيمرّر البيانات بيحفظها في lastData كمان،
       عشان زرار «جرّب تاني» يشتغل بدل ما يفضل متعلّق */
    insights: (d) => {
      const x = (d && typeof d === "object") ? d : (lastData || {});
      if (x && Object.keys(x).length) lastData = x;
      return loadInsights(x, true);
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
