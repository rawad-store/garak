/* === GARAK v51 GROWTH ENGINES ===
   1) Flash Deals (العرض الخاطف)
   2) Morning Village Digest (نشرة البلد اليومية)
   3) Village Leaderboard (أكثر القرى نشاطاً)
   4) People's Choice Progress + Printable QR Poster (اختيار أهل القرية + بطاقة QR)
   Zero fake data, zero external frameworks, RTL Arabic, mobile-first.
*/
(function () {
  "use strict";

  const FLASH_KEY = "garak_flash_deals_v1";
  const DIGEST_KEY = "garak_daily_digest_v1";
  const BASE_URL = "https://rawad-store.github.io/garak/";
  const CHOICE_MIN_REVIEWS = 5;
  const CHOICE_MIN_RATING = 4.0;

  let cachedPrices = null;
  let flashTimer = null;

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function cleanDigits(p) {
    return String(p || "").replace(/\D/g, "");
  }

  function waUrl(phone, text) {
    let d = cleanDigits(phone);
    if (!d) return "https://wa.me/?text=" + encodeURIComponent(text || "");
    if (d.startsWith("0020")) d = d.slice(3);
    else if (d.startsWith("20") && d.length === 12) d = "0" + d.slice(2);
    if (!/^01[0125]\d{8}$/.test(d)) return "";
    return `https://wa.me/2${d}?text=${encodeURIComponent(text || "")}`;
  }

  function getListings() {
    try {
      if (typeof state !== "undefined" && Array.isArray(state.listings)) return state.listings;
      if (window.state && Array.isArray(window.state.listings)) return window.state.listings;
      const raw = JSON.parse(localStorage.getItem("garak_state_v3") || "null");
      if (raw && Array.isArray(raw.listings)) return raw.listings;
    } catch (_) {}
    return [];
  }

  function notify(msg) {
    try {
      if (typeof showToast === "function") return showToast(msg);
    } catch (_) {}
    alert(msg);
  }

  function isAdminUser() {
    return !!(window.GARAK_CLOUD && window.GARAK_CLOUD.isAdmin);
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  function formatCountdown(msLeft) {
    const s = Math.max(0, Math.floor(msLeft / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const pad = n => String(n).padStart(2, "0");
    return `${pad(h)}:${pad(m)}:${pad(sec)}`;
  }

  async function syncFlashFromCloud() {
    try {
      const cfg = window.GARAK_CONFIG || {};
      if (!cfg.url || !cfg.key) return;
      const nowIso = encodeURIComponent(new Date().toISOString());
      const url = `${cfg.url.replace(/\/+$/, "")}/rest/v1/flash_deals?select=id,owner,listing_id,biz_name,title,village,phone,expires_at,created_at&expires_at=gt.${nowIso}&order=created_at.desc&limit=30`;
      const res = await fetch(url, {
        headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` }
      });
      if (!res.ok) return;
      const rows = await res.json();
      if (!Array.isArray(rows)) return;
      const mapped = rows.map(r => ({
        id: String(r.id || ""),
        owner: r.owner ? String(r.owner) : "",
        listingId: r.listing_id ? String(r.listing_id) : "",
        bizName: String(r.biz_name || ""),
        title: String(r.title || ""),
        village: String(r.village || ""),
        phone: String(r.phone || ""),
        createdAt: r.created_at ? Date.parse(r.created_at) : Date.now(),
        expiresAt: r.expires_at ? Date.parse(r.expires_at) : Date.now(),
        shared: true
      })).filter(d => d.id && d.bizName && d.title && d.expiresAt > Date.now());
      const cloudIds = new Set(mapped.map(x => x.id));
      const locals = getActiveFlashDeals().filter(x => !x.shared && !cloudIds.has(x.id));
      const merged = [...mapped, ...locals].sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0)).slice(0, 30);
      saveJson(FLASH_KEY, merged);
      renderFlashSection();
      renderProviderFlashList();
    } catch (_) {}
  }

  async function pushFlashToCloud(deal) {
    try {
      const c = window.GARAK_CLOUD;
      if (!c || !c.db || !c.user) return { ok: false, error: "سجّل دخولك بحسابك أولاً لنشر العرض لجميع الجيران" };
      const safeId = String(deal.id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
      const { error } = await c.db.from("flash_deals").insert({
        id: safeId,
        owner: c.user.id,
        listing_id: deal.listingId ? String(deal.listingId).slice(0, 80) : null,
        biz_name: String(deal.bizName || "").slice(0, 120),
        title: String(deal.title || "").slice(0, 200),
        village: String(deal.village || "").slice(0, 80),
        phone: String(deal.phone || "").slice(0, 25),
        expires_at: new Date(deal.expiresAt).toISOString()
      });
      if (error) {
        console.warn("flash_deals insert error:", error.message || error);
        return { ok: false, error: error.message || "تعذر نشر العرض على الخادم" };
      }
      return { ok: true, error: "" };
    } catch (e) {
      console.warn("flash_deals insert exception:", e);
      return { ok: false, error: (e && e.message) || "تعذر الاتصال بالخادم" };
    }
  }

  let editingFlashId = null;

  function canManageFlash(d) {
    if (!d) return false;
    if (!d.shared) return true;
    const c = window.GARAK_CLOUD;
    if (!c || !c.user) return false;
    return !!(c.isAdmin || (d.owner && c.user.id === d.owner));
  }

  async function updateFlashInCloud(deal) {
    try {
      const c = window.GARAK_CLOUD;
      if (!c || !c.db || !c.user) return false;
      const { error } = await c.db.from("flash_deals").update({
        listing_id: deal.listingId ? String(deal.listingId).slice(0, 80) : null,
        biz_name: String(deal.bizName || "").slice(0, 120),
        title: String(deal.title || "").slice(0, 200),
        village: String(deal.village || "").slice(0, 80),
        phone: String(deal.phone || "").slice(0, 25),
        expires_at: new Date(deal.expiresAt).toISOString()
      }).eq("id", deal.id);
      return !error;
    } catch (_) {
      return false;
    }
  }

  async function deleteFlashFromCloud(id) {
    try {
      const c = window.GARAK_CLOUD;
      if (!c || !c.db || !c.user) return;
      await c.db.from("flash_deals").delete().eq("id", id);
    } catch (_) {}
  }

  function getActiveFlashDeals() {
    const now = Date.now();
    const list = loadJson(FLASH_KEY, []);
    const active = (Array.isArray(list) ? list : []).filter(d => d && Number(d.expiresAt) > now);
    if (active.length !== (Array.isArray(list) ? list.length : 0)) {
      saveJson(FLASH_KEY, active);
    }
    return active.sort((a, b) => a.expiresAt - b.expiresAt);
  }

  function jumpToProviderFlash() {
    try {
      const tab = document.querySelector('[data-mode="provider"]');
      if (tab) tab.click();
    } catch (_) {}
    setTimeout(() => {
      const el = document.getElementById("gk-flash-form-wrap");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 180);
  }

  function buildDealShareText(d) {
    const link = d.listingId
      ? `${BASE_URL}?id=${encodeURIComponent(d.listingId)}`
      : BASE_URL;
    if (window.GKShare && window.GKShare.deal) return window.GKShare.deal(d, { url: link });
    return [
      "⚡ عرض خاطف الآن على منصة جارك!",
      `🏪 ${d.bizName}${d.village ? " — " + d.village : ""}`,
      `🔥 ${d.title}`,
      d.phone ? `📞 للتواصل: ${d.phone}` : "",
      `🔗 ${link}`
    ].filter(Boolean).join("\n");
  }

  // ==== v3.5.18: مؤشر «فيه عروض خاطفة شغالة» على الرئيسية ====
  // المشكلة: على الهاتف قسم العروض الخاطفة مخفي لحد ما المستخدم يدوس على اختصار «عروض خاطفة»،
  // فالعرض الخاطف الشغال مكانش يبان منه أي أثر. الحل: شريط واضح فوق الفلاتر + شارة عدد على الاختصار.
  let liveCssDone = false;
  function injectLiveCss() {
    if (liveCssDone || document.getElementById("gk-flash-live-css")) { liveCssDone = true; return; }
    const st = document.createElement("style");
    st.id = "gk-flash-live-css";
    st.textContent = [
      '.gk-flash-live{display:flex;align-items:center;gap:10px;width:100%;max-width:100%;box-sizing:border-box;text-align:right;padding:10px 12px;border-radius:16px;',
      'background:linear-gradient(135deg,#FFF7E0 0%,#FDE68A 100%);border:1px solid #F59E0B;color:#451A03;cursor:pointer;',
      'box-shadow:0 8px 18px -14px rgba(180,83,9,.85);margin:2px 0 6px;font-family:inherit}',
      '.gk-flash-live[hidden]{display:none!important}',
      '.gk-flash-live-ic{flex:0 0 auto;width:34px;height:34px;border-radius:12px;background:#0F2342;color:#FDE68A;display:inline-flex;align-items:center;justify-content:center;position:relative}',
      '.gk-flash-live-ic::after{content:"";position:absolute;inset:-3px;border-radius:15px;border:2px solid rgba(245,158,11,.6);animation:gkFlashPulse 1.8s ease-out infinite}',
      '@keyframes gkFlashPulse{0%{opacity:.85;transform:scale(.92)}70%{opacity:0;transform:scale(1.22)}100%{opacity:0}}',
      '.gk-flash-live-body{display:flex;flex-direction:column;gap:2px;flex:1 1 auto;min-width:0}',
      '.gk-flash-live-body strong{font-size:13px;font-weight:900;color:#78350F;line-height:1.25}',
      '.gk-flash-live-sub{font-size:11px;font-weight:700;color:#92400E}',
      '.gk-flash-live-sub b{font-variant-numeric:tabular-nums;font-weight:900;color:#7C2D12}',
      '.gk-flash-live-go{flex:0 0 auto;padding:7px 12px;border-radius:999px;background:#0F2342;color:#FDE68A;font-size:11px;font-weight:900;white-space:nowrap}',
      'html[data-theme="dark"] .gk-flash-live{background:linear-gradient(135deg,#2B2410 0%,#3B2F0F 100%);border-color:rgba(251,191,36,.5)}',
      'html[data-theme="dark"] .gk-flash-live-body strong{color:#FDE68A}',
      'html[data-theme="dark"] .gk-flash-live-sub{color:#FCD34D}',
      'html[data-theme="dark"] .gk-flash-live-sub b{color:#FEF3C7}',
      'html[data-theme="dark"] .gk-flash-live-go{background:#FBBF24;color:#0F2342}',
      '#gk-tiles button{position:relative}',
      '.gk-flash-local{display:inline-block;margin:5px 0 0;padding:3px 8px;border-radius:8px;background:rgba(0,0,0,.3);border:1px solid rgba(253,230,138,.4);color:#FDE68A;font-size:10.5px;font-weight:800}',
      '.gk-tile-dot{position:absolute;top:-5px;left:-4px;min-width:19px;height:19px;padding:0 5px;border-radius:999px;background:#DC2626;color:#FFF;font-size:10px;font-weight:900;display:inline-flex;align-items:center;justify-content:center;line-height:1;border:2px solid var(--surface,#fff);box-shadow:0 2px 8px rgba(0,0,0,.22);font-variant-numeric:tabular-nums;z-index:2;pointer-events:none}',
      '.gk-tile-dot.is-new{animation:gkTileDotPulse 1.6s ease-out 3}',
      '@keyframes gkTileDotPulse{0%{box-shadow:0 0 0 0 rgba(220,38,38,.55)}70%{box-shadow:0 0 0 7px rgba(220,38,38,0)}100%{box-shadow:0 0 0 0 rgba(220,38,38,0)}}'
    ].join("");
    document.head.appendChild(st);
    liveCssDone = true;
  }

  function openFlashFromStrip() {
    const tile = document.querySelector('#gk-tiles button[aria-controls="gk-flash-section"]');
    if (tile) tile.click();
    setTimeout(() => {
      const sec = document.getElementById("gk-flash-section");
      if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 240);
  }

  function ensureLiveStrip() {
    let el = document.getElementById("gk-flash-live-strip");
    if (el) {
      // لو الاختصارات ظهرت بعد إنشاء الشريط، ننقله تحتها
      const tilesNow = document.getElementById("gk-tiles");
      if (tilesNow && el.previousElementSibling !== tilesNow) tilesNow.after(el);
      return el;
    }
    // المكان: تحت اختصارات الهاتف مباشرة، أو تحت الهيرو على الشاشات الكبيرة — أول حاجة بعد أول شاشة
    const tiles = document.getElementById("gk-tiles");
    const hero = document.querySelector("#view-directory .hero-surface");
    const fallback = document.getElementById("dir-filter-card") ||
                     document.getElementById("deals-section") ||
                     document.getElementById("gk-flash-section");
    el = document.createElement("button");
    el.type = "button";
    el.id = "gk-flash-live-strip";
    el.className = "gk-flash-live";
    el.hidden = true;
    el.innerHTML = '<span class="gk-flash-live-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg></span>' +
      '<span class="gk-flash-live-body"><strong id="gk-flash-live-title">عرض خاطف شغال الآن</strong>' +
      '<span class="gk-flash-live-sub">أقرب عرض يخلص بعد <b id="gk-flash-live-cd">--:--:--</b></span></span>' +
      '<span class="gk-flash-live-go">شوف العروض</span>';
    el.onclick = openFlashFromStrip;
    if (tiles && tiles.parentElement) tiles.after(el);
    else if (hero && hero.parentElement) hero.after(el);
    else if (fallback && fallback.parentElement) fallback.parentElement.insertBefore(el, fallback);
    else (document.getElementById("view-directory") || document.body).prepend(el);
    return el;
  }

  function updateFlashLiveIndicators() {
    const deals = getActiveFlashDeals();
    const n = deals.length;
    injectLiveCss();
    const strip = ensureLiveStrip();
    if (n > 0) {
      strip.hidden = false;
      const title = document.getElementById("gk-flash-live-title");
      if (title) title.textContent = n === 1 ? "عرض خاطف شغال الآن" : `${n} عروض خاطفة شغالة الآن`;
      const cd = document.getElementById("gk-flash-live-cd");
      if (cd) cd.textContent = formatCountdown(deals[0].expiresAt - Date.now());
      strip.setAttribute("aria-label", (n === 1 ? "عرض خاطف شغال الآن" : `${n} عروض خاطفة شغالة الآن`) + " — اضغط لعرضها");
    } else {
      strip.hidden = true;
    }
    return n;
  }

  // ==== v3.5.19: شارات على كل اختصارات الرئيسية ====
  // نفس فكرة شريط العروض الخاطفة، بس على «لقيناها» و«مين عنده؟» و«أسعار اليوم».
  // الاختصارات على الهاتف بتخفي الأقسام لحد ما تتفتح، فالشارة بتقول للمستخدم إن فيه حاجة جوه.
  const BADGE_SEEN_KEY = "garak_badge_seen_v1";
  const FOUND_STORE_KEY = "garak_found_sightings_v1";

  function readBadgeSeen() {
    try { return JSON.parse(localStorage.getItem(BADGE_SEEN_KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function writeBadgeSeen(obj) {
    try { localStorage.setItem(BADGE_SEEN_KEY, JSON.stringify(obj)); } catch (e) {}
  }

  function setTileBadge(tileId, n, color, title) {
    const tile = document.querySelector('#gk-tiles button[aria-controls="' + tileId + '"]');
    if (!tile) return;
    const clsMap = {
      "gk-flash-section": "has-live-flash",
      "requests-preview-bar": "has-live-req",
      "gk-found-home-strip": "has-live-found",
      "gk-prices-fold": "has-live-prices"
    };
    const cls = clsMap[tileId];
    if (cls) tile.classList.toggle(cls, n > 0);
    let dot = tile.querySelector(".gk-tile-dot");
    if (n > 0) {
      if (!dot) { dot = document.createElement("span"); dot.className = "gk-tile-dot"; tile.appendChild(dot); }
      dot.textContent = String(n);
      if (color) dot.style.background = color;
      if (title) { dot.title = title; dot.setAttribute("aria-label", title); }
      tile.setAttribute("data-live-count", String(n));
    } else if (dot) {
      dot.remove();
      tile.removeAttribute("data-live-count");
    }
  }

  function countFoundSightings() {
    try {
      const arr = JSON.parse(localStorage.getItem(FOUND_STORE_KEY) || "[]");
      if (!Array.isArray(arr)) return 0;
      return arr.filter(x => x && x.status !== "out").length;
    } catch (e) { return 0; }
  }

  function countOpenRequests() {
    const b = document.getElementById("open-requests-badge");
    if (!b || b.classList.contains("hidden")) return 0;
    const n = Number(String(b.textContent || "").trim());
    return isNaN(n) ? 0 : n;
  }

  function countManualPrices() {
    try {
      const raw = JSON.parse(localStorage.getItem("garak_state_v3") || "null");
      const arr = raw && Array.isArray(raw.dailyPrices) ? raw.dailyPrices : [];
      return arr.filter(p => p && p.price !== null && p.price !== undefined && p.price !== "" && Number(p.price) > 0).length;
    } catch (e) { return 0; }
  }

  function updateHomeBadges() {
    injectLiveCss();
    const seen = readBadgeSeen();
    const counts = {};
    const specs = [
      ["gk-flash-section", getActiveFlashDeals().length, "#DC2626", "عروض خاطفة شغالة"],
      ["gk-found-home-strip", countFoundSightings(), "#047857", "كروت «لقيناها»"],
      ["requests-preview-bar", countOpenRequests(), "#1D4ED8", "طلبات مفتوحة"],
      ["gk-prices-fold", countManualPrices(), "#B45309", "أسعار مكتوبة يدوياً"]
    ];
    specs.forEach(([id, n, color, label]) => {
      counts[id] = n;
      setTileBadge(id, n, color, n > 0 ? label + ": " + n : "");
      const dot = document.querySelector('#gk-tiles button[aria-controls="' + id + '"] .gk-tile-dot');
      if (dot) dot.classList.toggle("is-new", n > (Number(seen[id]) || 0));
    });
    clearTimeout(updateHomeBadges._t);
    updateHomeBadges._t = setTimeout(() => {
      writeBadgeSeen(Object.assign({}, readBadgeSeen(), counts));
    }, 6000);
  }

  function renderFlashSection() {
    const mount = document.getElementById("gk-flash-section");
    if (!mount) return;
    const deals = getActiveFlashDeals();
    if (!deals.length) {
      mount.innerHTML = `
        <div class="gk-flash-empty">
          <div class="gk-flash-empty-text">
            <strong>⚡ عروض آخر اليوم الخاطفة</strong>
            <span>عندك عرض لفترة محدودة؟ انشره مجاناً ليظهر فوراً لأهل منطقتك</span>
          </div>
          <button type="button" id="gk-btn-go-flash" class="gk-flash-cta">+ أنشئ عرض خاطف</button>
        </div>`;
      const goBtn = document.getElementById("gk-btn-go-flash");
      if (goBtn) goBtn.onclick = jumpToProviderFlash;
      updateFlashLiveIndicators();
      return;
    }

    mount.innerHTML = `
      <div class="gk-flash-head">
        <h3><span>⚡</span><span>عروض خاطفة الآن (${deals.length})</span></h3>
        <button type="button" id="gk-btn-go-flash" class="gk-flash-add-mini">+ أضف عرضاً</button>
      </div>
      <div class="gk-flash-track">
        ${deals.map(d => {
          const left = formatCountdown(d.expiresAt - Date.now());
          const claimMsg = (window.GKShare && window.GKShare.flashClaim)
            ? window.GKShare.flashClaim(d, { brand: (window.state && state.settings && state.settings.brandName) || "جارك", url: d.listingId ? `${BASE_URL}?id=${encodeURIComponent(d.listingId)}` : BASE_URL })
            : `مرحباً، شاهدت العرض الخاطف على جارك: "${d.title}" لدى ${d.bizName}`;
          const shareHref = `https://wa.me/?text=${encodeURIComponent(buildDealShareText(d))}`;
          return `
            <article class="gk-flash-card">
              <div class="gk-flash-card-top">
                <span class="gk-flash-badge">⚡ عرض خاطف</span>
                <span class="gk-flash-timer" data-exp="${Number(d.expiresAt)}">${left}</span>
              </div>
              <h4 class="gk-flash-title">${esc(d.title)}</h4>
              <p class="gk-flash-meta">${esc(d.bizName)}${d.village ? " • " + esc(d.village) : ""}</p>
              ${d.shared ? "" : `<p class="gk-flash-local">على جهازك فقط — الزوار مش شايفينه</p>`}
              <div class="gk-flash-actions">
                ${d.phone ? `<a href="${esc(waUrl(d.phone, claimMsg))}" target="_blank" rel="noopener noreferrer" class="gk-flash-claim">احجز واتساب</a>` : ""}
                <a href="${esc(shareHref)}" target="_blank" rel="noopener noreferrer" class="gk-flash-share">مشاركة</a>
              </div>
            </article>`;
        }).join("")}
      </div>`;
    const goBtn = document.getElementById("gk-btn-go-flash");
    if (goBtn) goBtn.onclick = jumpToProviderFlash;
    updateFlashLiveIndicators();
  }

  function startFlashTick() {
    if (flashTimer) clearInterval(flashTimer);
    flashTimer = setInterval(() => {
      const timers = document.querySelectorAll(".gk-flash-timer[data-exp]");
      const strip = document.getElementById("gk-flash-live-strip");
      const stripLive = !!(strip && !strip.hidden);
      if (!timers.length && !stripLive) return;
      let expiredAny = false;
      const now = Date.now();
      timers.forEach(el => {
        const exp = Number(el.getAttribute("data-exp")) || 0;
        if (exp <= now) expiredAny = true;
        else el.textContent = formatCountdown(exp - now);
      });
      if (expiredAny) {
        renderFlashSection();
        renderProviderFlashList();
      } else if (stripLive) {
        // تحديث العدّاد على الشريط كل ثانية، وإخفاؤه لو آخر عرض خلص
        updateFlashLiveIndicators();
      }
    }, 1000);
  }

  function renderProviderFlashList() {
    const wrap = document.getElementById("gk-flash-my-list");
    if (!wrap) return;
    const deals = getActiveFlashDeals();
    if (!deals.length) {
      wrap.innerHTML = `<p class="gk-muted-note">لا توجد عروض خاطفة نشطة حالياً.</p>`;
      return;
    }
    wrap.innerHTML = deals.map(d => {
      const shareHref = `https://wa.me/?text=${encodeURIComponent(buildDealShareText(d))}`;
      return `
        <div class="gk-flash-my-item">
          <div>
            <strong>${esc(d.title)}</strong>
            <span>${esc(d.bizName)}${d.village ? " • " + esc(d.village) : ""} — متبقي <b class="gk-flash-timer" data-exp="${Number(d.expiresAt)}">${formatCountdown(d.expiresAt - Date.now())}</b></span>
          </div>
          <div class="gk-flash-my-btns">
            <a href="${esc(shareHref)}" target="_blank" rel="noopener noreferrer" class="gk-btn-mini is-wa">واتساب</a>
            ${canManageFlash(d) ? `<button type="button" class="gk-btn-mini is-edit" data-edit-flash="${esc(d.id)}">تعديل</button><button type="button" class="gk-btn-mini is-del" data-del-flash="${esc(d.id)}">حذف</button>` : ""}
          </div>
        </div>`;
    }).join("");
    wrap.querySelectorAll("[data-edit-flash]").forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-edit-flash");
        const d = getActiveFlashDeals().find(x => x.id === id);
        if (!d || !canManageFlash(d)) { notify("غير مصرح لك بتعديل هذا العرض"); return; }
        editingFlashId = d.id;
        const biz = document.getElementById("gk-flash-biz");
        const title = document.getElementById("gk-flash-title");
        const vil = document.getElementById("gk-flash-village");
        const ph = document.getElementById("gk-flash-phone");
        const sel = document.getElementById("gk-flash-listing");
        const hrs = document.getElementById("gk-flash-hours");
        if (biz) biz.value = d.bizName || "";
        if (title) title.value = d.title || "";
        if (vil) vil.value = d.village || "";
        if (ph) ph.value = d.phone || "";
        if (sel && d.listingId) sel.value = d.listingId;
        if (hrs) {
          const leftHrs = Math.max(1, Math.min(48, Math.round((Number(d.expiresAt) - Date.now()) / 3600000)));
          if ([...hrs.options].some(o => Number(o.value) === leftHrs)) hrs.value = String(leftHrs);
        }
        const subBtn = document.querySelector('#gk-flash-form button[type="submit"]');
        if (subBtn) subBtn.textContent = "حفظ التعديل ✓";
        document.getElementById("gk-flash-form-wrap")?.scrollIntoView({ behavior: "smooth", block: "center" });
        title?.focus();
      };
    });
    wrap.querySelectorAll("[data-del-flash]").forEach(btn => {
      btn.onclick = () => {
        const id = btn.getAttribute("data-del-flash");
        const d = getActiveFlashDeals().find(x => x.id === id);
        if (d && !canManageFlash(d)) { notify("غير مصرح لك بحذف هذا العرض"); return; }
        const next = getActiveFlashDeals().filter(x => x.id !== id);
        saveJson(FLASH_KEY, next);
        deleteFlashFromCloud(id);
        if (editingFlashId === id) {
          editingFlashId = null;
          const subBtn = document.querySelector('#gk-flash-form button[type="submit"]');
          if (subBtn) subBtn.textContent = "نشر العرض الخاطف";
        }
        renderFlashSection();
        renderProviderFlashList();
        notify("تم حذف العرض الخاطف");
      };
    });
  }

  function initProviderFlashForm() {
    const sel = document.getElementById("gk-flash-listing");
    const form = document.getElementById("gk-flash-form");
    if (!form) return;

    if (sel) {
      const list = getListings().filter(l => l && l.name);
      sel.innerHTML = `<option value="">— اختر نشاطك (مطلوب للنشر للجميع) —</option>` +
        list.slice(0, 120).map(l => `<option value="${esc(l.id)}">${esc(l.name)}${l.village ? " — " + esc(l.village) : ""}</option>`).join("");
      sel.onchange = () => {
        const l = getListings().find(x => x.id === sel.value);
        if (!l) return;
        const biz = document.getElementById("gk-flash-biz");
        const vil = document.getElementById("gk-flash-village");
        const ph = document.getElementById("gk-flash-phone");
        if (biz) biz.value = l.name || "";
        if (vil) vil.value = l.village || "";
        if (ph) ph.value = l.phone || "";
      };
    }

    form.onsubmit = e => {
      e.preventDefault();
      const bizName = (document.getElementById("gk-flash-biz")?.value || "").trim();
      const title = (document.getElementById("gk-flash-title")?.value || "").trim();
      const village = (document.getElementById("gk-flash-village")?.value || "").trim();
      const phone = (document.getElementById("gk-flash-phone")?.value || "").trim();
      const hours = Number(document.getElementById("gk-flash-hours")?.value || 2);
      const listingId = sel ? sel.value : "";

      if (!bizName || !title) {
        notify("اكتب اسم النشاط ونص العرض أولاً");
        return;
      }

      const curUser = window.GARAK_CLOUD?.user;
      if (curUser && !window.GARAK_CLOUD.isAdmin && !getListings().some(l => l.id === listingId && l._owner === curUser.id && l._approved)) {
        notify("اختر نشاطاً معتمداً تملكه لنشر العرض");
        return;
      }
      const deal = {
        id: editingFlashId || ("fd_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6)),
        owner: curUser ? curUser.id : "",
        listingId,
        bizName,
        title,
        village,
        phone,
        createdAt: Date.now(),
        expiresAt: Date.now() + Math.max(1, hours) * 3600 * 1000
      };
      const wasEditing = !!editingFlashId;
      const existingDeal = wasEditing ? getActiveFlashDeals().find(x => x.id === editingFlashId) : null;
      if (wasEditing && existingDeal) {
        deal.owner = existingDeal.owner || deal.owner;
        deal.shared = existingDeal.shared;
      }
      const deals = getActiveFlashDeals().filter(x => x.id !== deal.id);
      deals.unshift(deal);
      saveJson(FLASH_KEY, deals.slice(0, 30));
      editingFlashId = null;
      form.reset();
      const subBtn = document.querySelector('#gk-flash-form button[type="submit"]');
      if (subBtn) subBtn.textContent = "نشر العرض الخاطف";
      renderFlashSection();
      renderProviderFlashList();
      if (wasEditing) {
        updateFlashInCloud(deal).then(ok => {
          if (ok) {
            notify("✓ تم حفظ تعديل العرض الخاطف لجميع الجيران");
            syncFlashFromCloud();
          } else {
            notify("تم تعديل العرض محلياً — تأكد من تسجيل الدخول وصلاحية التعديل");
          }
        });
      } else {
        pushFlashToCloud(deal).then(res => {
          if (res && res.ok) {
            deal.shared = true;
            notify("⚡ تم نشر العرض الخاطف لجميع الجيران! شاركه الآن على واتساب");
            syncFlashFromCloud();
          } else {
            notify("⚠ العرض اتسجل على جهازك بس — الزوار مش هيشوفوه. " + ((res && res.error) || ""));
          }
        });
      }
    };

    renderProviderFlashList();
  }

  /* === 2) MORNING VILLAGE DIGEST === */
  async function fetchPrices() {
    if (cachedPrices) return cachedPrices;
    try {
      const r = await (typeof window.garakFetchPrices === "function" ? window.garakFetchPrices().then(d => ({ ok: true, json: () => Promise.resolve(d) })) : fetch("./prices.json", { cache: "no-store" }));
      if (!r.ok) return null;
      cachedPrices = await r.json();
      return cachedPrices;
    } catch (_) {
      return null;
    }
  }

  function buildDigestText() {
    const note = loadJson(DIGEST_KEY, {});
    const today = new Date().toLocaleDateString("ar-EG", {
      weekday: "long",
      day: "numeric",
      month: "long"
    });
    const lines = [`☀️ نشرة جارك اليومية — ${today}`, "📍 مركز أبوحماد • 34 قرية"];
    if (note.pharmacy) lines.push(`💊 صيدلية المناوبة: ${note.pharmacy}`);
    if (note.notice) lines.push(`📣 تنبيه اليوم: ${note.notice}`);

    const items = cachedPrices && Array.isArray(cachedPrices.items) ? cachedPrices.items : [];
    const top = items.filter(it => it && it.label && Number(it.price) > 0).slice(0, 5);
    if (top.length) {
      lines.push("💹 أبرز الأسعار المنشورة:");
      top.forEach(it => {
        lines.push(`• ${it.label}: ${Number(it.price).toFixed(2).replace(/\.00$/, "")} ج.م${it.unit ? " / " + it.unit : ""}`);
      });
    }
    const activeCount = getListings().length;
    if (window.GKShare && window.GKShare.digest) {
      return window.GKShare.digest({
        date: today,
        pharmacy: note.pharmacy || "",
        notice: note.notice || "",
        prices: top.map(it => `${it.label}: ${Number(it.price).toFixed(2).replace(/\.00$/, "")} ج.م${it.unit ? " / " + it.unit : ""}`),
        count: activeCount,
        url: BASE_URL
      });
    }
    if (activeCount > 0) lines.push(`🏪 الأنشطة المتاحة الآن: ${activeCount} نشاط`);
    lines.push(`🔗 تصفح الدليل والخدمات مباشرة:\n${BASE_URL}`);
    return lines.join("\n");
  }

  async function renderDigestCard() {
    const mount = document.getElementById("gk-digest-card");
    try { if (window.gkGuardRender) window.gkGuardRender(mount); } catch (e) {}
    if (!mount) return;
    await fetchPrices();
    const note = loadJson(DIGEST_KEY, {});
    const today = new Date().toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "short" });
    const items = cachedPrices && Array.isArray(cachedPrices.items) ? cachedPrices.items.slice(0, 4) : [];

    mount.innerHTML = `
      <div class="gk-digest-top">
        <div>
          <span class="gk-digest-pill">☀️ نشرة البلد • ${esc(today)}</span>
          <h3 class="gk-digest-title">ملخص أبوحماد وكل قراها في 10 ثواني</h3>
        </div>
        ${isAdminUser() ? `<button type="button" id="gk-digest-edit-btn" class="gk-btn-mini">✏️ تعديل</button>` : ""}
      </div>
      ${(note.pharmacy || note.notice) ? `
        <div class="gk-digest-notes">
          ${note.pharmacy ? `<div class="gk-digest-note"><b>💊 المناوبة:</b> ${esc(note.pharmacy)}</div>` : ""}
          ${note.notice ? `<div class="gk-digest-note"><b>📣 تنبيه:</b> ${esc(note.notice)}</div>` : ""}
        </div>` : ""}
      ${items.length ? `
        <div class="gk-digest-prices">
          ${items.map(it => `
            <div class="gk-digest-price-chip">
              <span>${esc(it.label)}</span>
              <strong>${Number(it.price).toFixed(2).replace(/\.00$/, "")} ج</strong>
            </div>`).join("")}
        </div>` : ""}
      <div id="gk-digest-editor" class="gk-digest-editor" hidden>
        <input id="gk-dig-pharmacy" type="text" placeholder="صيدلية المناوبة اليوم (اختياري)" value="${esc(note.pharmacy || "")}">
        <input id="gk-dig-notice" type="text" placeholder="تنبيه خدمي / موعد سوق / قافلة طبية (اختياري)" value="${esc(note.notice || "")}">
        <button type="button" id="gk-dig-save" class="gk-flash-cta">حفظ النشرة</button>
      </div>
      <div class="gk-digest-actions">
        <a id="gk-digest-wa" href="https://wa.me/?text=${encodeURIComponent(buildDigestText())}" target="_blank" rel="noopener noreferrer" class="gk-btn-wa-solid">📲 شارك نشرة اليوم واتساب</a>
        <button type="button" id="gk-digest-copy" class="gk-btn-copy-soft">📋 نسخ للجروبات</button>
      </div>`;

    const copyBtn = document.getElementById("gk-digest-copy");
    if (copyBtn) {
      copyBtn.onclick = async () => {
        const txt = buildDigestText();
        try {
          await navigator.clipboard.writeText(txt);
          notify("تم نسخ نشرة اليوم — الصقها في جروب الواتساب أو فيسبوك");
        } catch (_) {
          notify("افتح زر واتساب للمشاركة السريعة");
        }
      };
    }

    const editBtn = document.getElementById("gk-digest-edit-btn");
    const editor = document.getElementById("gk-digest-editor");
    if (editBtn && editor) {
      editBtn.onclick = () => { editor.hidden = !editor.hidden; };
    }
    const saveBtn = document.getElementById("gk-dig-save");
    if (saveBtn) {
      saveBtn.onclick = () => {
        saveJson(DIGEST_KEY, {
          pharmacy: (document.getElementById("gk-dig-pharmacy")?.value || "").trim(),
          notice: (document.getElementById("gk-dig-notice")?.value || "").trim()
        });
        notify("تم تحديث نشرة اليوم");
        renderDigestCard();
      };
    }
  }

  /* === 3) VILLAGE LEADERBOARD === */
  function renderVillagesBoard() {
    const mount = document.getElementById("gk-villages-board");
    try { if (window.gkGuardRender) window.gkGuardRender(mount); } catch (e) {}
    if (!mount) return;
    const listings = getListings();
    if (!listings.length) {
      mount.innerHTML = "";
      return;
    }
    const counts = {};
    listings.forEach(l => {
      const v = String(l.village || "").trim();
      if (!v) return;
      counts[v] = (counts[v] || 0) + 1;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 3);
    if (!sorted.length) {
      mount.innerHTML = "";
      return;
    }
    const medals = ["🥇", "🥈", "🥉"];
    mount.innerHTML = `
      <div class="gk-vil-head">
        <h3>📊 أكثر القرى نشاطاً على جارك</h3>
        <span>اضغط على القرية للتصفية</span>
      </div>
      <div class="gk-vil-grid">
        ${sorted.map(([name, cnt], idx) => `
          <button type="button" class="gk-vil-chip" data-filter-village="${esc(name)}">
            <span class="gk-vil-medal">${medals[idx] || "🏅"}</span>
            <strong class="gk-vil-name">${esc(name)}</strong>
            <span class="gk-vil-count">${cnt} نشاط</span>
          </button>`).join("")}
      </div>
      <p class="gk-vil-hint">قريتك لسه مش في الصدارة؟ سجّل محلاتها وشارك الرابط عشان تتقدم القائمة!</p>`;

    mount.querySelectorAll("[data-filter-village]").forEach(btn => {
      btn.onclick = () => {
        const vName = btn.getAttribute("data-filter-village");
        const input = document.getElementById("ai-search-input");
        const searchBtn = document.getElementById("btn-ai-search");
        if (input && searchBtn) {
          input.value = vName;
          searchBtn.click();
          const grid = document.getElementById("listings-grid");
          if (grid) grid.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      };
    });
  }

  /* === 4) PEOPLE'S CHOICE + PRINTABLE QR POSTER === */
  function getListingStats(l) {
    const revs = Array.isArray(l.reviews) ? l.reviews : [];
    const count = revs.length;
    const avg = count ? revs.reduce((s, r) => s + (Number(r.rating) || 0), 0) / count : 0;
    return { count, avg };
  }

  function ensureQrModal() {
    let modal = document.getElementById("gk-qr-modal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "gk-qr-modal";
    modal.className = "gk-qr-overlay";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = `
      <div class="gk-qr-dialog">
        <button type="button" class="gk-qr-close no-print" id="gk-qr-close" aria-label="إغلاق">×</button>
        <div class="gk-qr-poster" id="gk-qr-poster">
          <div class="gk-qr-brand">جارك | Garak</div>
          <p class="gk-qr-tagline">امسح الكود لتقييمنا أو التواصل معنا مباشرة</p>
          <div class="gk-qr-img-wrap">
            <img id="gk-qr-img" src="" alt="QR Code" width="220" height="220">
            <div id="gk-qr-fallback" class="gk-qr-fallback" hidden></div>
          </div>
          <h3 id="gk-qr-name" class="gk-qr-biz-name"></h3>
          <p id="gk-qr-meta" class="gk-qr-biz-meta"></p>
          <p id="gk-qr-phone" class="gk-qr-biz-phone" dir="ltr"></p>
          <div class="gk-qr-url" id="gk-qr-url" dir="ltr"></div>
        </div>
        <div class="gk-qr-actions no-print">
          <button type="button" id="gk-qr-print" class="gk-btn-wa-solid">🖨️ طباعة / حفظ PDF</button>
          <a id="gk-qr-share" href="#" target="_blank" rel="noopener noreferrer" class="gk-btn-copy-soft">📲 مشاركة</a>
          <button type="button" id="gk-qr-copy" class="gk-btn-copy-soft">🔗 نسخ الرابط</button>
        </div>
      </div>`;
    document.body.appendChild(modal);

    document.getElementById("gk-qr-close").onclick = e => { e.preventDefault(); modal.hidden = true; };
    modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
    document.getElementById("gk-qr-print").onclick = () => { window.print(); };
    document.getElementById("gk-qr-copy").onclick = e => {
      e.preventDefault();
      const u = document.getElementById("gk-qr-url").textContent || "";
      try { navigator.clipboard.writeText(u); if (typeof showToast === "function") showToast("تم نسخ رابط النشاط ✓"); }
      catch (err) { if (typeof showToast === "function") showToast(u); }
    };
    return modal;
  }

  function openQrPoster(l) {
    if (!l) return;
    const modal = ensureQrModal();
    const deepUrl = `${BASE_URL}?id=${encodeURIComponent(l.id)}`;
    const qrApi = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=10&data=${encodeURIComponent(deepUrl)}`;
    const img = document.getElementById("gk-qr-img");
    const fb = document.getElementById("gk-qr-fallback");
    img.hidden = false;
    fb.hidden = true;
    img.onerror = () => {
      img.hidden = true;
      fb.hidden = false;
      fb.textContent = "افتح الرابط مباشرة من الكاميرا أو واتساب: " + deepUrl;
    };
    img.src = qrApi;

    document.getElementById("gk-qr-name").textContent = l.name || "";
    document.getElementById("gk-qr-meta").textContent = [l.category, l.village].filter(Boolean).join(" • ");
    document.getElementById("gk-qr-phone").textContent = l.phone ? `📞 ${l.phone}` : "";
    document.getElementById("gk-qr-url").textContent = deepUrl;

    const shareMsg = `امسح الكود أو افتح الرابط لتقييمنا أو التواصل معنا مباشرة على منصة جارك:\n${l.name}\n${deepUrl}`;
    document.getElementById("gk-qr-share").href = `https://wa.me/?text=${encodeURIComponent(shareMsg)}`;
    modal.hidden = false;
  }

  function updateDetailEnhancements(id) {
    const l = getListings().find(x => x.id === id);
    if (!l) return;

    const choiceBox = document.getElementById("gk-choice-badge");
    if (choiceBox) {
      const { count, avg } = getListingStats(l);
      const village = l.village || "المنطقة";
      if (count >= CHOICE_MIN_REVIEWS && avg >= CHOICE_MIN_RATING) {
        choiceBox.className = "gk-choice-pill is-won";
        choiceBox.textContent = `🏆 اختيار أهل ${village} (${avg.toFixed(1)} ★ من ${count} تقييمات)`;
      } else {
        const left = Math.max(1, CHOICE_MIN_REVIEWS - count);
        choiceBox.className = "gk-choice-pill is-progress";
        choiceBox.textContent = `🏆 باقي ${left} تقييمات حقيقية لشارة «اختيار أهل ${village}»`;
      }
      choiceBox.hidden = false;
    }

    const qrBtn = document.getElementById("btn-det-qr-card");
    if (qrBtn) {
      qrBtn.onclick = () => openQrPoster(l);
    }
  }

  /* v234: بقى التطبيق بينادي الدالة دي من openDetail نفسه بدل ما نلفّ الدالة من برّه */
  window.GKGrowthEnhance = updateDetailEnhancements;

  function init() {
    renderFlashSection();
    renderDigestCard();
    renderVillagesBoard();
    initProviderFlashForm();
    startFlashTick();
    updateHomeBadges();
    setInterval(updateHomeBadges, 3000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") updateHomeBadges();
    });

    // Refresh leaderboard & listing dropdown once cloud sync finishes
    setTimeout(() => {
      renderVillagesBoard();
      renderDigestCard();
      initProviderFlashForm();
      updateFlashLiveIndicators();
      updateHomeBadges();
    }, 1800);
    setTimeout(() => {
      renderVillagesBoard();
      renderDigestCard();
      updateFlashLiveIndicators();
      updateHomeBadges();
    }, 4500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.GARAK_GROWTH = {
    refresh: () => {
      renderFlashSection();
      renderDigestCard();
      renderVillagesBoard();
      renderProviderFlashList();
    },
    openQrPoster
  };
  setTimeout(syncFlashFromCloud, 900);
  // Live Realtime + gentle reconnect/tab-return sync for flash_deals (v91)
  let _flashRtBound = false;
  function bindFlashRealtime() {
    if (_flashRtBound) return;
    const db = window.GARAK_CLOUD?.db;
    if (!db || typeof db.channel !== "function") {
      setTimeout(bindFlashRealtime, 1500);
      return;
    }
    _flashRtBound = true;
    try {
      db.channel("garak-live-flash-deals")
        .on("postgres_changes", { event: "*", schema: "public", table: "flash_deals" }, () => {
          syncFlashFromCloud();
        })
        .subscribe();
    } catch (_) {}
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncFlashFromCloud();
  });
  window.addEventListener("online", () => syncFlashFromCloud());
  setInterval(() => {
    if (document.visibilityState === "visible" && navigator.onLine !== false) syncFlashFromCloud();
  }, 60000);
  setTimeout(bindFlashRealtime, 1200);
})();
