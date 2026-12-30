/* === GARAK v102 — تجربة الموبايل الاحترافية (UX Pro Pack) ===
   1. Pull-to-Refresh (اسحب لتحديث البيانات)
   2. Subtle Android Haptic Feedback (navigator.vibrate)
   3. Circular Scroll Progress Ring on #btn-scroll-top
   4. Live Status Dot & Count on Bottom Nav (التوصيل / نبض البلد)
   5. Long-Press Quick Preview Bottom Sheet on Listing Cards
*/
(function () {
  "use strict";
  const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- 1. Subtle Haptic Feedback ---
  function haptic(ms) {
    try {
      if (!calm && navigator && typeof navigator.vibrate === "function") {
        navigator.vibrate(ms || 10);
      }
    } catch (_) {}
  }

  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest && e.target.closest(
      ".mode-btn, .gk-dlv-tab, .gk-dfilt, .cat-btn, #btn-header-reels, #gk-qj-btn, #gk-qj-mini, .gk-cbtn-wa, .gk-cbtn-call, [data-fav], #btn-scroll-top"
    );
    if (t) haptic(t.classList.contains("gk-cbtn-wa") ? 14 : 9);
  }, { passive: true });

  // --- 2. Scroll Progress Ring around #btn-scroll-top ---
  function initScrollRing() {
    const btn = document.getElementById("btn-scroll-top");
    if (!btn || btn.dataset.ringReady === "1") return;
    btn.dataset.ringReady = "1";
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "gk-scroll-ring");
    svg.setAttribute("viewBox", "0 0 44 44");
    svg.setAttribute("aria-hidden", "true");
    const circle = document.createElementNS(NS, "circle");
    circle.setAttribute("cx", "22");
    circle.setAttribute("cy", "22");
    circle.setAttribute("r", "20");
    const C = 2 * Math.PI * 20;
    circle.style.strokeDasharray = `${C}`;
    circle.style.strokeDashoffset = `${C}`;
    svg.appendChild(circle);
    btn.appendChild(svg);

    const update = () => {
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(1, Math.max(0, window.scrollY / max));
      circle.style.strokeDashoffset = `${C * (1 - pct)}`;
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    update();
  }

  // --- 3. Pull-to-Refresh (اسحب لتحديث البيانات) ---
  function initPullToRefresh() {
    if (document.getElementById("gk-ptr")) return;
    const ptr = document.createElement("div");
    ptr.id = "gk-ptr";
    ptr.setAttribute("aria-hidden", "true");
    ptr.innerHTML = `<span class="gk-ptr-ico">↻</span><span class="gk-ptr-txt">اسحب للتحديث</span>`;
    document.body.appendChild(ptr);
    const ico = ptr.querySelector(".gk-ptr-ico");
    const txt = ptr.querySelector(".gk-ptr-txt");

    let startY = 0, pulling = false, dist = 0, refreshing = false;
    const THRESH = 72;

    const modalVisible = () => Array.from(document.querySelectorAll(".modal-backdrop:not(.hidden), #garak-guide-overlay:not(.hidden)"))
      .some(m => window.getComputedStyle(m).display !== "none");

    window.addEventListener("touchstart", (e) => {
      if (refreshing || window.scrollY > 1 || modalVisible()) return;
      if (e.target && e.target.closest && e.target.closest("#garak-quick-jump, #gk-qj-mini, .gk-dlv-filters, .gg-reels-track, .gk-reels-track, input, textarea, select")) return;
      if (e.touches && e.touches.length === 1) {
        startY = e.touches[0].clientY;
        pulling = true;
        dist = 0;
      }
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
      if (!pulling || refreshing) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0 || window.scrollY > 2) {
        pulling = false;
        ptr.classList.remove("is-show", "is-ready");
        ptr.style.transform = "";
        return;
      }
      dist = Math.min(100, dy * 0.55);
      if (dist > 26) {
        ptr.classList.add("is-show");
        ptr.style.transform = `translate(-50%, ${dist - 48}px)`;
        ico.style.transform = `rotate(${dist * 4}deg)`;
        const ready = dist >= THRESH * 0.85;
        ptr.classList.toggle("is-ready", ready);
        txt.textContent = ready ? "اترك الآن للتحديث" : "اسحب للتحديث";
      }
    }, { passive: true });

    const finishPull = () => {
      if (!pulling) return;
      pulling = false;
      if (dist >= THRESH * 0.85 && !refreshing) {
        refreshing = true;
        haptic(16);
        ptr.classList.add("is-loading");
        ptr.style.transform = "translate(-50%, 16px)";
        txt.textContent = "جاري التحديث...";
        try {
          /* v103: no fake online event — silent live refresh only */
          if (typeof renderDirectory === "function") renderDirectory();
          if (typeof renderDeliveryView === "function") renderDeliveryView();
          if (typeof window.syncFlashFromCloud === "function") window.syncFlashFromCloud();
          if (typeof window.syncFoundFromCloud === "function") window.syncFoundFromCloud();
        } catch (_) {}
        setTimeout(() => {
          ptr.classList.remove("is-loading", "is-ready", "is-show");
          ptr.style.transform = "";
          refreshing = false;
          if (typeof showToast === "function") showToast("✓ تم تحديث البيانات الآن");
        }, 850);
      } else {
        ptr.classList.remove("is-show", "is-ready");
        ptr.style.transform = "";
      }
    };
    window.addEventListener("touchend", finishPull, { passive: true });
    window.addEventListener("touchcancel", finishPull, { passive: true });
  }

  // --- 4. Live Status Dot & Badge on Bottom Nav (التوصيل) ---
  function updateBottomNavBadges() {
    try {
      const delivBtns = document.querySelectorAll('.mode-btn[data-mode="delivery"]');
      const couriers = typeof couriersData !== "undefined" && Array.isArray(couriersData) ? couriersData : [];
      const orders = typeof deliveryOrdersData !== "undefined" && Array.isArray(deliveryOrdersData) ? deliveryOrdersData : [];
      const uid = window.GARAK_CLOUD && window.GARAK_CLOUD.user ? window.GARAK_CLOUD.user.id : null;
      const myCourierIds = uid ? new Set(couriers.filter(c => c.owner === uid).map(c => c.id)) : new Set();

      const hasAvail = couriers.some(c => c.approved && c.is_available);
      const urgentCount = orders.filter(o =>
        (myCourierIds.has(o.courier_id) && o.status === "new") ||
        (uid && o.owner === uid && (o.status === "accepted" || o.status === "on_the_way"))
      ).length;

      delivBtns.forEach(btn => {
        btn.style.position = "relative";
        let dot = btn.querySelector(".gk-nav-live");
        if (!dot) {
          dot = document.createElement("span");
          dot.className = "gk-nav-live";
          btn.appendChild(dot);
        }
        if (urgentCount > 0) {
          dot.className = "gk-nav-live is-count";
          dot.textContent = String(urgentCount > 9 ? "9+" : urgentCount);
        } else if (hasAvail) {
          dot.className = "gk-nav-live is-online";
          dot.textContent = "";
        } else {
          dot.className = "gk-nav-live hidden";
          dot.textContent = "";
        }
      });
    } catch (_) {}
  }

  // --- 5. Long-Press Quick Preview Bottom Sheet on Listing Cards ---
  function initQuickPreviewSheet() {
    if (document.getElementById("gk-qsheet")) return;
    const esc = s => String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    const backdrop = document.createElement("div");
    backdrop.id = "gk-qsheet";
    backdrop.className = "gk-qsheet hidden";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.innerHTML = `<div class="gk-qsheet-panel" id="gk-qsheet-panel"><div class="gk-qsheet-bar"></div><div id="gk-qsheet-body"></div></div>`;
    document.body.appendChild(backdrop);

    const body = backdrop.querySelector("#gk-qsheet-body");
    const closeSheet = () => backdrop.classList.add("hidden");
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeSheet(); });

    const openPreview = (id) => {
      if (typeof state === "undefined" || !state || !Array.isArray(state.listings)) return;
      const l = state.listings.find(x => String(x.id) === String(id));
      if (!l) return;
      haptic(18);
      const tel = typeof telLink === "function"
        ? telLink(l.phone)
        : (() => {
            let c = String(l.phone || "").replace(/\D/g, "");
            if (c.startsWith("0020")) c = "+20" + c.slice(4);
            else if (c.startsWith("20") && c.length >= 11) c = "+" + c;
            else if (c.startsWith("0") && c.length >= 9) c = "+20" + c.slice(1);
            return c;
          })();
      const wa = typeof waLink === "function" ? waLink(l.phone, (window.GKShare && window.GKShare.contact)
        ? window.GKShare.contact({ about: `«${l.name}»`, brand: (window.state && state.settings && state.settings.brandName) || "جارك" })
        : `مرحباً، تواصلت معكم عبر منصة جارك بخصوص «${l.name}»`) : "";
      body.innerHTML = `
        <div class="gk-qsheet-head">
          <div>
            <h3 class="gk-qsheet-title">${esc(l.name)}</h3>
            <p class="gk-qsheet-sub">${esc(l.category || "")} • ${esc(l.village || "")}</p>
          </div>
          <button type="button" class="gk-qsheet-x" aria-label="إغلاق">×</button>
        </div>
        ${l.hours ? `<p class="gk-qsheet-meta">🕒 ${esc(l.hours)}</p>` : ""}
        ${l.offer ? `<div class="gk-qsheet-offer">🔥 ${esc(l.offer)}</div>` : ""}
        <div class="gk-qsheet-actions">
          ${wa ? `<a href="${esc(wa)}" target="_blank" rel="noopener noreferrer" class="gk-qs-btn is-wa">واتساب</a>` : ""}
          ${tel.length >= 5 ? `<a href="tel:${esc(tel)}" class="gk-qs-btn is-call">اتصال</a>` : ""}
          <button type="button" class="gk-qs-btn is-det" data-open-det="${esc(l.id)}">التفاصيل ←</button>
        </div>
      `;
      body.querySelector(".gk-qsheet-x").onclick = closeSheet;
      body.querySelector("[data-open-det]").onclick = () => {
        closeSheet();
        if (typeof openDetail === "function") openDetail(l.id);
      };
      backdrop.classList.remove("hidden");
    };

    // Long-press (~480ms) on listing cards
    let lpTimer = null;
    document.addEventListener("pointerdown", (e) => {
      const card = e.target && e.target.closest && e.target.closest("#listings-grid .listing-card[data-id], #listings-grid [data-listing-id]");
      if (!card || e.target.closest("a, button")) return;
      const lid = card.getAttribute("data-id") || card.getAttribute("data-listing-id");
      if (!lid) return;
      lpTimer = setTimeout(() => openPreview(lid), 480);
    }, { passive: true });
    const cancelLp = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
    document.addEventListener("pointerup", cancelLp, { passive: true });
    document.addEventListener("pointermove", cancelLp, { passive: true });
    document.addEventListener("pointercancel", cancelLp, { passive: true });

    // Swipe down on sheet to close
    let sy = 0;
    const panel = backdrop.querySelector("#gk-qsheet-panel");
    panel.addEventListener("touchstart", (e) => { sy = e.touches[0].clientY; }, { passive: true });
    panel.addEventListener("touchend", (e) => {
      if (e.changedTouches[0].clientY - sy > 60) closeSheet();
    }, { passive: true });
  }

  function boot() {
    initScrollRing();
    initPullToRefresh();
    initQuickPreviewSheet();
    updateBottomNavBadges();
    setInterval(updateBottomNavBadges, 3000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(boot, 500));
  } else {
    setTimeout(boot, 500);
  }
})();
