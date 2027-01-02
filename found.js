/* === GARAK v52 — «لقيناها» (Laqeenaha) ===
   Shareable real-time availability sightings across Al-Sowa & Abu Hammad.
   Encodes sighting payload directly into the share URL (?found=1&...) so ANY
   neighbor opening the card from WhatsApp sees it immediately with zero login
   and zero app install — plus freshness warning & one-tap "اسأل تاني".
*/
(function () {
  "use strict";

  const STORE_KEY = "garak_found_sightings_v1";
  const BASE_URL = "https://rawad-store.github.io/garak/";
  const FRESH_MS = 6 * 3600 * 1000;   // <= 6 hours: confirmed fresh
  const STALE_MS = 24 * 3600 * 1000;  // > 24 hours: needs re-confirmation

  function esc(s) {
    return String(s == null ? "" : s)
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

  function notify(msg) {
    try {
      if (typeof showToast === "function") return showToast(msg);
    } catch (_) {}
    alert(msg);
  }

  function getListings() {
    try {
      if (typeof state !== "undefined" && Array.isArray(state.listings)) return state.listings;
      if (window.state && Array.isArray(window.state.listings)) return window.state.listings;
    } catch (_) {}
    return [];
  }

  function loadSightings() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveSightings(arr) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify((arr || []).slice(0, 40)));
    } catch (_) {}
  }

  function timeAgo(ts) {
    const diff = Math.max(0, Date.now() - Number(ts || 0));
    const min = Math.floor(diff / 60000);
    if (min < 1) return "الآن";
    if (min < 60) return `منذ ${min} دقيقة`;
    const hr = Math.floor(min / 60);
    if (hr === 1) return "منذ ساعة";
    if (hr === 2) return "منذ ساعتين";
    if (hr <= 10) return `منذ ${hr} ساعات`;
    if (hr < 24) return `منذ ${hr} ساعة`;
    const days = Math.floor(hr / 24);
    if (days === 1) return "منذ يوم";
    if (days === 2) return "منذ يومين";
    return `منذ ${days} أيام`;
  }

  function getStatusMeta(s) {
    if (s.status === "out") {
      return {
        cls: "is-out",
        badge: "✕ خلص من عنده",
        note: "آخر تحديث أفاد بنفاد الكمية — اسأل تاني للتأكد من أماكن أخرى.",
        needsAskAgain: true
      };
    }
    const age = Date.now() - Number(s.ts || 0);
    if (age > STALE_MS) {
      return {
        cls: "is-stale",
        badge: "⚠ التوفر محتاج تأكيد",
        note: `آخر تأكيد قديم (${timeAgo(s.ts)}) — يفضّل تسأل تاني قبل المشوار.`,
        needsAskAgain: true
      };
    }
    if (age > FRESH_MS) {
      return {
        cls: "is-aging",
        badge: `● متوفر • ${timeAgo(s.ts)}`,
        note: "مرّت عدة ساعات على التأكيد — تواصل سريعاً للتأكد قبل ما تتحرك.",
        needsAskAgain: false
      };
    }
    return {
      cls: "is-fresh",
      badge: age < 60000 ? "✓ متوفر الآن" : `✓ متوفر • ${timeAgo(s.ts)}`,
      note: "تأكيد حديث من مستخدم على جارك.",
      needsAskAgain: false
    };
  }

  function buildShareUrl(s) {
    // رابط قصير لو الكارت محفوظ في السحابة
    if (s.shared && s.id) return `${BASE_URL}?f=${encodeURIComponent(s.id)}`;
    const p = new URLSearchParams();
    p.set("found", "1");
    p.set("item", s.item || "");
    p.set("shop", s.shop || "");
    if (s.village) p.set("vil", s.village);
    if (s.phone) p.set("ph", s.phone);
    p.set("ts", String(s.ts || Date.now()));
    p.set("st", s.status === "out" ? "out" : "ok");
    if (s.listingId) p.set("lid", s.listingId);
    return `${BASE_URL}?${p.toString()}`;
  }

  function buildShareMessage(s) {
    const meta = getStatusMeta(s);
    const url = buildShareUrl(s);
    if (window.GKShare && window.GKShare.found) {
      return window.GKShare.found(s, {
        url,
        statusText: meta.badge,
        note: s.status !== "out" && meta.needsAskAgain ? "التأكيد قديم — افتح الكارت لتأكيد التوفر أو اسأل تاني" : ""
      });
    }
    const lines = [
      s.status === "out" ? `تنبيه من «لقيناها» على جارك: ${s.item}` : `✅ لقيناها! «${s.item}»`,
      `🏪 المكان: ${s.shop}${s.village ? " — " + s.village : ""}`,
      `🕒 الحالة: ${meta.badge}`,
      s.status !== "out" && meta.needsAskAgain ? "⚠️ التأكيد قديم — افتح الكارت لتأكيد التوفر أو اسأل تاني." : "",
      `🔗 افتح الكارت مباشرة (بدون تحميل أو تسجيل):\n${url}`
    ].filter(Boolean);
    return lines.join("\n");
  }

  window.gkFoundSync = () => { try { syncFoundFromCloud(); } catch (e) {} };

  async function syncFoundFromCloud() {
    renderPending().catch(() => {});
    try {
      const cfg = window.GARAK_CONFIG || {};
      if (!cfg.url || !cfg.key) return;
      const url = `${cfg.url.replace(/\/+$/, "")}/rest/v1/found_sightings?select=id,item,shop,village,listing_id,status,created_at&order=created_at.desc&limit=40`;
      const res = await fetch(url, {
        headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` }
      });
      if (!res.ok) return;
      const rows = await res.json();
      if (!Array.isArray(rows) || !rows.length) return;
      const mapped = rows.map(r => ({
        id: String(r.id || ""),
        item: String(r.item || ""),
        shop: String(r.shop || ""),
        village: String(r.village || ""),
        listingId: r.listing_id ? String(r.listing_id) : "",
        phone: "",
        status: r.status === "out" ? "out" : "ok",
        ts: r.created_at ? Date.parse(r.created_at) : Date.now(),
        shared: true
      })).filter(x => x.id && x.item && x.shop);
      // Merge cloud sightings first, keep any unsynced local ones
      const cloudIds = new Set(mapped.map(x => x.id));
      const locals = loadSightings().filter(x => !cloudIds.has(x.id));
      const keys = new Set();
      const merged = [...mapped, ...locals]
        .sort((a, b) => Number(b.ts || 0) - Number(a.ts || 0))
        .filter(x => { const k = x.item + "|" + x.shop; if (keys.has(k)) return false; keys.add(k); return true; })
        .slice(0, 40);
      saveSightings(merged);
      try { renderHomeStrip(); } catch (_) {}
      try { renderFoundList(); } catch (_) {}
    } catch (_) {}
  }

  async function pushFoundToCloud(item) {
    try {
      const c = window.GARAK_CLOUD;
      if (!c || !c.db || !c.user) return false;
      const safeId = String(item.id || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
      if (!safeId) return false;
      const payload = {
        id: safeId,
        owner: c.user.id,
        item: String(item.item || "").slice(0, 120),
        shop: String(item.shop || "").slice(0, 120),
        village: String(item.village || "").slice(0, 80),
        listing_id: item.listingId ? String(item.listingId).slice(0, 80) : null,
        status: item.status === "out" ? "out" : "ok"
      };
      if (payload.item.length < 2 || payload.shop.length < 2) return false;
      // v239: تحديث نفس الصف بدل إضافة صف جديد (كان كل «خلص/تأكيد» بيعمل كارت مكرر ويستهلك سقف البث)
      const { error } = await c.db.from("found_sightings").upsert(payload);
      if (error) return false;
      // لو القاعدة علّقت الكارت للمراجعة نبلّغ صاحبه (ونتجاهل القاعدة القديمة بلا عمود approved)
      const { data } = await c.db.from("found_sightings").select("approved").eq("id", safeId).maybeSingle();
      if (data && data.approved === false) notify("تم الإرسال — الكارت هيظهر للناس بعد مراجعة المشرف.");
      return true;
    } catch (_) {
      return false;
    }
  }

  function upsertSighting(s, localOnly) {
    const arr = loadSightings();
    // v239: الكارت المتشارَك بيحتفظ بمعرّفه في كل الحالات (تأكيد التوفر / خلص) — بدل ما يتولّد صف جديد في القاعدة
    const keep = !!(s.shared && s.id);
    const id = keep ? s.id : `fn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nextItem = {
      id,
      shared: keep,
      item: String(s.item || "").trim(),
      shop: String(s.shop || "").trim(),
      village: String(s.village || "").trim(),
      phone: String(s.phone || "").trim(),
      listingId: String(s.listingId || "").trim(),
      status: s.status === "out" ? "out" : "ok",
      ts: Number(s.ts || Date.now())
    };
    const filtered = arr.filter(x => !(x.id === id || (x.item === nextItem.item && x.shop === nextItem.shop)));
    filtered.unshift(nextItem);
    saveSightings(filtered);
    if (!localOnly) pushFoundToCloud(nextItem).then(ok => {
      if (ok) { markShared(nextItem); return; }
      // الكارت اتعمل محلي بس: لازم نقول للمستخدم بدل ما يفتكر إنه اتنشر
      try { if (typeof notify === "function") notify("الكارت اتعمل على جهازك بس — مش هيتشاف لباقي الناس. جرّب تنشره تاني لما النت يرجع."); } catch (_) {}
    }).catch(() => {
      try { if (typeof notify === "function") notify("الكارت اتعمل على جهازك بس — مش هيتشاف لباقي الناس."); } catch (_) {}
    });
    return nextItem;
  }

  function markShared(item) {
    item.shared = true;
    saveSightings(loadSightings().map(x => (x.id === item.id ? { ...x, shared: true } : x)));
    const a = document.querySelector(`#gk-found-modal-inner a.is-wa[data-fid="${item.id}"]`);
    if (a) a.href = `https://wa.me/?text=${encodeURIComponent(buildShareMessage(item))}`;
    try { renderFoundList(); } catch (_) {}
  }

  async function openSharedById(fid) {
    try {
      const cfg = window.GARAK_CONFIG || {};
      const res = await fetch(`${cfg.url.replace(/\/+$/, "")}/rest/v1/found_sightings?select=id,item,shop,village,listing_id,status,created_at&id=eq.${encodeURIComponent(fid)}`,
        { headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` } });
      const r = res.ok ? (await res.json())[0] : null;
      if (!r) return notify("الكارت غير متاح أو تم حذفه");
      const l = getListings().find(x => x && x.id === r.listing_id);
      const sighting = upsertSighting({
        id: r.id, shared: true, item: r.item, shop: r.shop, village: r.village,
        phone: l ? (l.whatsapp || l.phone || "") : "",
        listingId: r.listing_id || "", status: r.status, ts: Date.parse(r.created_at)
      }, true);
      renderAll();
      openFoundCard(sighting);
    } catch (_) {
      notify("تعذّر فتح الكارت — تأكد من الاتصال بالإنترنت");
    }
  }

  function askAgain(itemText, villageText) {
    try {
      const m = document.getElementById("gk-found-modal");
      if (m) m.hidden = true;
      const d = document.getElementById("modal-detail");
      if (d) d.classList.add("hidden");
      const navBtn = document.querySelector('[data-mode="requests"]');
      if (navBtn) navBtn.click();
    } catch (_) {}
    setTimeout(() => {
      const titleEl = document.getElementById("req-title");
      const vilEl = document.getElementById("req-village");
      const formEl = document.getElementById("req-form");
      if (titleEl) {
        titleEl.value = itemText ? `مين عنده ${itemText} النهارده؟` : "";
        titleEl.focus();
      }
      if (vilEl && villageText) vilEl.value = villageText;
      if (formEl) formEl.scrollIntoView({ behavior: "smooth", block: "center" });
      notify("تم تجهيز السؤال في «مين عنده؟» — اضغط نشر");
    }, 180);
  }

  function jumpToFoundForm(prefill) {
    try {
      const d = document.getElementById("modal-detail");
      if (d) d.classList.add("hidden");
      const navBtn = document.querySelector('[data-mode="requests"]');
      if (navBtn) navBtn.click();
    } catch (_) {}
    setTimeout(() => {
      const det = document.getElementById("gk-found-details");
      if (det) det.open = true;
      const wrap = document.getElementById("gk-found-wrap");
      if (wrap) wrap.scrollIntoView({ behavior: "smooth", block: "start" });
      if (prefill) {
        const shopEl = document.getElementById("gk-found-shop");
        const vilEl = document.getElementById("gk-found-village");
        const phEl = document.getElementById("gk-found-phone");
        const lidEl = document.getElementById("gk-found-listing");
        const itemEl = document.getElementById("gk-found-item");
        if (shopEl && prefill.shop) shopEl.value = prefill.shop;
        if (vilEl && prefill.village) vilEl.value = prefill.village;
        if (phEl && prefill.phone) phEl.value = prefill.phone;
        if (lidEl && prefill.listingId) lidEl.value = prefill.listingId;
        if (itemEl) itemEl.focus();
      }
    }, 200);
  }

  function ensureFoundModal() {
    let modal = document.getElementById("gk-found-modal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "gk-found-modal";
    modal.className = "gk-fn-overlay";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.innerHTML = `<div class="gk-fn-dialog" id="gk-found-modal-inner"></div>`;
    document.body.appendChild(modal);
    modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
    return modal;
  }

  function openFoundCard(s) {
    if (!s || !s.item || !s.shop) return;
    const modal = ensureFoundModal();
    const inner = document.getElementById("gk-found-modal-inner");
    const meta = getStatusMeta(s);
    const shareHref = `https://wa.me/?text=${encodeURIComponent(buildShareMessage(s))}`;
    const hasShopWa = !!cleanDigits(s.phone);
    inner.innerHTML = `
      <div class="gk-fn-head">
        <div class="gk-fn-kicker">📍 كارت «لقيناها» — جارك</div>
        <button type="button" class="gk-fn-close" id="gk-fn-close" aria-label="إغلاق">×</button>
      </div>
      <div class="gk-fn-status ${meta.cls}">${esc(meta.badge)}</div>
      <h3 class="gk-fn-item">${esc(s.item)}</h3>
      <p class="gk-fn-shop">🏪 ${esc(s.shop)}${s.village ? ` <span>• ${esc(s.village)}</span>` : ""}</p>
      <p class="gk-fn-note">${esc(meta.note)}</p>

      <div class="gk-fn-toggle-row">
        <button type="button" class="gk-fn-btn is-ok" id="gk-fn-confirm">✓ متوفر الآن</button>
        <button type="button" class="gk-fn-btn is-out" id="gk-fn-soldout">✕ خلص</button>
      </div>

      <div class="gk-fn-actions">
        ${meta.needsAskAgain ? `<button type="button" class="gk-fn-btn is-ask full" id="gk-fn-ask-again">🔁 اسأل تاني في «مين عنده؟»</button>` : ""}
        <a href="${esc(shareHref)}" target="_blank" rel="noopener noreferrer" class="gk-fn-btn is-wa${hasShopWa ? "" : " full"}" data-fid="${esc(s.id)}">📲 شارك الكارت واتساب</a>
        ${hasShopWa ? `<a href="${esc(waUrl(s.phone, `مرحباً، شفت كارت «لقيناها» على جارك بخصوص: ${s.item} — هل ما زال متوفراً؟`))}" target="_blank" rel="noopener noreferrer" class="gk-fn-btn is-shop">تواصل مع المحل</a>` : ""}
        ${s.listingId ? `<button type="button" class="gk-fn-btn is-soft full" id="gk-fn-open-shop">افتح صفحة المحل على جارك</button>` : ""}
        ${!meta.needsAskAgain ? `<button type="button" class="gk-fn-btn is-soft full" id="gk-fn-ask-again">🔁 اسأل تاني عن بدائل</button>` : ""}
      </div>`;

    /* v237: الإغلاق مفوّض على المودال نفسه — إعادة رسم الكارت كانت بتشيل زرار × من الـ DOM
       قبل ما ينفّذ الضغطة، فالضغطة كانت بتروح للحاوية ومفيش حاجة بتتقفل */
    modal.onclick = e => {
      if (e.target.closest && e.target.closest(".gk-fn-close")) { e.preventDefault(); modal.hidden = true; return; }
      if (e.target === modal) modal.hidden = true;
    };
    document.getElementById("gk-fn-confirm").onclick = () => {
      const updated = upsertSighting({ ...s, status: "ok", ts: Date.now() });
      renderAll();
      openFoundCard(updated);
      notify("✓ تم تأكيد التوفر الآن — شارك الكارت المحدّث!");
    };
    document.getElementById("gk-fn-soldout").onclick = () => {
      const updated = upsertSighting({ ...s, status: "out", ts: Date.now() });
      renderAll();
      openFoundCard(updated);
      notify("تم تحديث الحالة إلى «خلص» لحماية الجيران من مشوار على الفاضي");
    };
    document.getElementById("gk-fn-ask-again").onclick = () => askAgain(s.item, s.village);
    const openShopBtn = document.getElementById("gk-fn-open-shop");
    if (openShopBtn) {
      openShopBtn.onclick = () => {
        modal.hidden = true;
        if (typeof window.openDetail === "function") window.openDetail(s.listingId);
      };
    }
    modal.hidden = false;
  }

  function renderHomeStrip() {
    const mount = document.getElementById("gk-found-home-strip");
    if (!mount) return;
    const list = loadSightings();
    if (!list.length) {
      mount.innerHTML = `
        <div class="gk-fn-strip is-empty">
          <div class="gk-fn-strip-text">
            <strong>📍 لقيناها — وفّر مشوارك ومشوار جارك</strong>
            <span>لقيت سلعة أو خدمة في أبوحماد أو أي قرية؟ سجّلها ككارت يتبعت على واتساب فوراً</span>
          </div>
          <button type="button" id="gk-fn-home-add" class="gk-fn-btn is-ok">+ لقيته هنا</button>
        </div>`;
      const btn = document.getElementById("gk-fn-home-add");
      if (btn) btn.onclick = () => jumpToFoundForm();
      return;
    }

    const latest = list[0];
    const meta = getStatusMeta(latest);
    mount.innerHTML = `
      <div class="gk-fn-strip">
        <button type="button" class="gk-fn-strip-main" id="gk-fn-open-latest">
          <span class="gk-fn-strip-badge ${meta.cls}">${esc(meta.badge)}</span>
          <strong>${esc(latest.item)} — ${esc(latest.shop)}</strong>
        </button>
        <button type="button" id="gk-fn-home-add" class="gk-fn-btn is-soft">+ لقيته هنا</button>
      </div>`;
    document.getElementById("gk-fn-open-latest").onclick = () => openFoundCard(latest);
    document.getElementById("gk-fn-home-add").onclick = () => jumpToFoundForm();
  }

  function renderFoundList() {
    const listEl = document.getElementById("gk-found-list");
    if (!listEl) return;
    const list = loadSightings();
    if (!list.length) {
      listEl.innerHTML = `<p class="gk-muted-note">لسه مفيش كروت «لقيناها» على جهازك — أول ما تسجّل حاجة، هتظهر هنا مع رابط جاهز للمشاركة على واتساب.</p>`;
      return;
    }
    listEl.innerHTML = list.map(s => {
      const meta = getStatusMeta(s);
      const shareHref = `https://wa.me/?text=${encodeURIComponent(buildShareMessage(s))}`;
      return `
        <article class="gk-fn-card">
          <div class="gk-fn-card-top">
            <span class="gk-fn-status-mini ${meta.cls}">${esc(meta.badge)}</span>
            <button type="button" class="gk-btn-mini" data-fn-open="${esc(s.id)}">فتح الكارت</button>
          </div>
          <h4>${esc(s.item)}</h4>
          <p class="gk-fn-card-shop">🏪 ${esc(s.shop)}${s.village ? " • " + esc(s.village) : ""}</p>
          <div class="gk-fn-card-btns">
            <button type="button" class="gk-btn-mini is-wa" data-fn-ok="${esc(s.id)}">✓ متوفر</button>
            <button type="button" class="gk-btn-mini is-del" data-fn-out="${esc(s.id)}">✕ خلص</button>
            <a href="${esc(shareHref)}" target="_blank" rel="noopener noreferrer" class="gk-btn-mini">📲 شارك</a>
            ${meta.needsAskAgain ? `<button type="button" class="gk-btn-mini" data-fn-ask="${esc(s.id)}">🔁 اسأل تاني</button>` : ""}
          </div>
        </article>`;
    }).join("");

    listEl.querySelectorAll("[data-fn-open]").forEach(btn => {
      btn.onclick = () => {
        const s = loadSightings().find(x => x.id === btn.getAttribute("data-fn-open"));
        if (s) openFoundCard(s);
      };
    });
    listEl.querySelectorAll("[data-fn-ok]").forEach(btn => {
      btn.onclick = () => {
        const s = loadSightings().find(x => x.id === btn.getAttribute("data-fn-ok"));
        if (s) {
          upsertSighting({ ...s, status: "ok", ts: Date.now() });
          renderAll();
          notify("✓ تم تأكيد التوفر الآن");
        }
      };
    });
    listEl.querySelectorAll("[data-fn-out]").forEach(btn => {
      btn.onclick = () => {
        const s = loadSightings().find(x => x.id === btn.getAttribute("data-fn-out"));
        if (s) {
          upsertSighting({ ...s, status: "out", ts: Date.now() });
          renderAll();
          notify("تم التحديث إلى «خلص»");
        }
      };
    });
    listEl.querySelectorAll("[data-fn-ask]").forEach(btn => {
      btn.onclick = () => {
        const s = loadSightings().find(x => x.id === btn.getAttribute("data-fn-ask"));
        if (s) askAgain(s.item, s.village);
      };
    });
  }

  async function renderPending() {
    const c = window.GARAK_CLOUD;
    const listEl = document.getElementById("gk-found-list");
    if (!listEl) return;
    /* v249: المشاركة المحذوفة تفضل في نفس القائمة ومعاها زرار «تراجع» — من غير وقت */
    try {
      if (window.gkDelRow) {
        listEl.querySelectorAll("[data-gk-trash]").forEach(x => x.remove());
        const _ph = window.gkDelRow("found", { text: "مشاركة محذوفة", cls: "px-3 py-2 mb-2" });
        if (_ph) { listEl.insertAdjacentHTML("afterbegin", _ph); window.gkBindRestore?.(listEl, () => { renderPending(); }); }
      }
    } catch (e) {}
    let box = document.getElementById("gk-found-pending");
    if (!c?.db || !c.isAdmin) { box?.remove(); return; }
    const { data, error } = await c.db.from("found_sightings").select("id,item,shop,village")
      .eq("approved", false).order("created_at", { ascending: false }).limit(40);
    box = document.getElementById("gk-found-pending");
    if (error || !data?.length) { box?.remove(); return; }
    if (!box) {
      box = document.createElement("div");
      box.id = "gk-found-pending";
      listEl.before(box);
    }
    /* v239: فرز سريع للمشرف — الكارت اللي نفس السلعة ونفس المحل اتنشر قبل كده بيتعلّم «مكرر؟» وبيتزحزح لتحت */
    const _nk = (x) => String(x || "").replace(/\s+/g, " ").trim();
    const _key = (x) => _nk(x.item) + "|" + _nk(x.shop);
    const _existing = new Set((loadSightings() || []).map(_key).filter(k => k !== "|"));
    const _seen = new Set();
    const _rows = data.map(s => {
      const k = _key(s);
      const dup = _existing.has(k) || _seen.has(k);
      _seen.add(k);
      return { s, dup };
    }).sort((a, b) => (a.dup === b.dup ? 0 : (a.dup ? 1 : -1)));
    box.innerHTML = `<p class="gk-muted-note">بانتظار المراجعة (${data.length}${_rows.some(r => r.dup) ? ` · ${_rows.filter(r => r.dup).length} مكرر؟` : ""})</p>` + _rows.map(({ s, dup }) => `
      <article class="gk-fn-card"${dup ? ' style="opacity:.75"' : ''}>
        <h4>${esc(s.item)}${dup ? ' <span style="font-size:10px;font-weight:900;background:#FEF3C7;color:#92400E;border:1px solid #FDE68A;border-radius:999px;padding:1px 7px">مكرر؟</span>' : ''}</h4>
        <p class="gk-fn-card-shop">🏪 ${esc(s.shop)}${s.village ? " • " + esc(s.village) : ""}</p>
        <div class="gk-fn-card-btns">
          <button type="button" class="gk-btn-mini is-wa" data-fn-approve="${esc(s.id)}">اعتماد</button>
          <button type="button" class="gk-btn-mini is-del" data-fn-reject="${esc(s.id)}">حذف</button>
        </div>
      </article>`).join("");
    const act = async (id, approve) => {
      if (!approve) {
        const okDel = window.gkDangerConfirm
          ? await window.gkDangerConfirm({ title: "حذف مشاركة «لقيناها»", body: "المشاركة هتتشال نهائيًا من المنصة.", okText: "حذف المشاركة" })
          : window.confirm("حذف المشاركة نهائيًا؟");
        if (!okDel) return;
      }
      const q = c.db.from("found_sightings");
      let snap = null;
      if (!approve) {
        try { const cur = await c.db.from("found_sightings").select("*").eq("id", id).maybeSingle(); snap = cur && cur.data ? cur.data : null; } catch (e) {}
      }
      const r = await (approve ? q.update({ approved: true }) : q.delete()).eq("id", id).select("id");
      notify(!r.error && r.data?.length ? (approve ? "تم الاعتماد" : "تم الحذف") : "تعذّر تنفيذ الإجراء");
      if (!approve && !r.error && snap && window.gkDel) {
        window.gkDel("found", `تم حذف «${snap.item || "مشاركة"}»`, snap, () => { syncFoundFromCloud(); renderPending(); });
        renderPending();
      }
      renderPending();
      syncFoundFromCloud();
    };
    box.querySelectorAll("[data-fn-approve]").forEach(b => { b.onclick = () => act(b.dataset.fnApprove, true); });
    box.querySelectorAll("[data-fn-reject]").forEach(b => { b.onclick = () => act(b.dataset.fnReject, false); });
  }

  function populateShopSelect() {
    const sel = document.getElementById("gk-found-listing");
    if (!sel) return;
    const list = getListings().filter(l => l && l.name);
    const cur = sel.value;
    sel.innerHTML = `<option value="">— اختر المحل من الدليل (اختياري) —</option>` +
      list.slice(0, 120).map(l => `<option value="${esc(l.id)}">${esc(l.name)}${l.village ? " — " + esc(l.village) : ""}</option>`).join("");
    if (cur) sel.value = cur;
    sel.onchange = () => {
      const l = getListings().find(x => x.id === sel.value);
      if (!l) return;
      const shopEl = document.getElementById("gk-found-shop");
      const vilEl = document.getElementById("gk-found-village");
      const phEl = document.getElementById("gk-found-phone");
      if (shopEl) shopEl.value = l.name || "";
      if (vilEl) vilEl.value = l.village || "";
      if (phEl) phEl.value = l.phone || "";
    };
  }

  function initForm() {
    const form = document.getElementById("gk-found-form");
    if (!form) return;
    populateShopSelect();
    let _lastSubmit = 0;
    form.onsubmit = e => {
      e.preventDefault();
      // v239: قفل ضد الإرسال المكرر (دبل تاب أو شبكة بطيئة) — كان بيطلع كارتين ويستهلك سقف بث المحل
      const _now = Date.now();
      if (_now - _lastSubmit < 4000) { notify("الكارت اتبعت بالفعل — استنى لحظة قبل ما تبعته تاني"); return; }
      _lastSubmit = _now;
      const _btn = form.querySelector('button[type="submit"]');
      if (_btn) { _btn.disabled = true; setTimeout(() => { _btn.disabled = false; }, 3000); }
      const item = (document.getElementById("gk-found-item")?.value || "").trim();
      const shop = (document.getElementById("gk-found-shop")?.value || "").trim();
      const village = (document.getElementById("gk-found-village")?.value || "").trim();
      const phone = (document.getElementById("gk-found-phone")?.value || "").trim();
      const listingId = document.getElementById("gk-found-listing")?.value || "";
      if (!item || !shop) {
        notify("اكتب اسم الحاجة واسم المحل أولاً");
        return;
      }
      const created = upsertSighting({ item, shop, village, phone, listingId, status: "ok", ts: Date.now() });
      form.reset();
      renderAll();
      openFoundCard(created);
      notify("✅ اتعمل كارت «لقيناها» — ابعته الآن على واتساب!");
    };
  }

  /* v235: بقى التطبيق بينادي الدالة دي من openDetail نفسه بدل ما نلفّ الدالة من برّه */
  window.GKFoundEnhance = function (id) {
    const btn = document.getElementById("btn-det-found-here");
    const l = getListings().find(x => x.id === id);
    if (btn && l) {
      btn.onclick = () => jumpToFoundForm({
        shop: l.name || "",
        village: l.village || "",
        phone: l.phone || "",
        listingId: l.id || ""
      });
    }
  };

  function checkDeepLinkFound() {
    try {
      const p = new URLSearchParams(window.location.search);
      const fid = p.get("f");
      if (fid && /^[A-Za-z0-9_-]{1,80}$/.test(fid)) { openSharedById(fid); return; }
      if (p.get("found") !== "1") return;
      const item = (p.get("item") || "").trim();
      const shop = (p.get("shop") || "").trim();
      if (!item || !shop) return;
      const lid = String(p.get("lid") || "").trim();
      const verified = lid && typeof window.getListings === "function"
        ? (window.getListings() || []).find(x => x && x.id === lid)
        : null;
      const sighting = upsertSighting({
        item,
        shop: verified ? (verified.name || shop) : shop,
        village: verified ? (verified.village || verified.area || "") : (p.get("vil") || ""),
        phone: verified ? (verified.whatsapp || verified.phone || "") : "",
        unverifiedShare: !verified,
        listingId: lid,
        status: p.get("st") === "out" ? "out" : "ok",
        ts: Number(p.get("ts") || Date.now())
      }, true); // رابط مشاركة: يُحفظ محلياً فقط ولا يُنشر للجميع
      renderAll();
      setTimeout(() => openFoundCard(sighting), 250);
    } catch (_) {}
  }

  function renderAll() {
    renderHomeStrip();
    renderFoundList();
  }

  function init() {
    initForm();
    renderAll();
    checkDeepLinkFound();

    setTimeout(() => {
        populateShopSelect();
    }, 1800);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.GARAK_FOUND = {
    refresh: renderAll,
    openFoundCard
  };
  // Live Realtime + gentle reconnect/tab-return sync for found_sightings (v91)
  let _foundRtBound = false;
  function bindFoundRealtime() {
    if (_foundRtBound) return;
    const db = window.GARAK_CLOUD?.db;
    if (!db || typeof db.channel !== "function") {
      setTimeout(bindFoundRealtime, 1500);
      return;
    }
    _foundRtBound = true;
    try {
      db.channel("garak-live-found-sightings")
        .on("postgres_changes", { event: "*", schema: "public", table: "found_sightings" }, () => {
          syncFoundFromCloud();
        })
        .subscribe();
    } catch (_) {}
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncFoundFromCloud();
  });
  window.addEventListener("online", () => syncFoundFromCloud());
  setInterval(() => {
    if (document.visibilityState === "visible" && navigator.onLine !== false) syncFoundFromCloud();
  }, 60000);
  setTimeout(bindFoundRealtime, 1200);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(syncFoundFromCloud, 800));
  else setTimeout(syncFoundFromCloud, 800);
})();

/* v56: keep primary WhatsApp/Call bar pinned outside scroll container */
(() => {
  const moveBar = () => {
    const bar = document.querySelector(".gk-det-primary-bar");
    const modal = document.getElementById("modal-detail");
    if (bar && modal && bar.parentElement && bar.parentElement.parentElement === modal.firstElementChild) {
      bar.parentElement.after(bar);
    } else if (bar && bar.parentElement && bar.parentElement.classList.contains("overflow-y-auto")) {
      bar.parentElement.after(bar);
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", moveBar);
  else moveBar();
})();

