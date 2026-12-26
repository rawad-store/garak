/* === GARAK v101 — مؤشر الانتقال السريع الذكي القابل للسحب والتحريك + زر الاسترجاع المصغّر ===
   - Drag anywhere on screen (touch & mouse) with smart tap-vs-drag detection
   - Remembers last position in localStorage and clamps cleanly inside viewport
   - Closing (×) minimizes into a sleek edge bubble (one tap brings it right back!)
   - Urgent personal alerts auto-pulse the mini bubble & surface immediately
*/
(function () {
  "use strict";
  const POS_KEY = "garak_qj_pos_v2";
  const MIN_KEY = "garak_qj_min_v1";

  function getPersonalAlert() {
    try {
      const uid = window.GARAK_CLOUD && window.GARAK_CLOUD.user ? window.GARAK_CLOUD.user.id : null;
      const isAdm = !!(window.GARAK_CLOUD && window.GARAK_CLOUD.isAdmin);
      const orders = typeof deliveryOrdersData !== "undefined" && Array.isArray(deliveryOrdersData) ? deliveryOrdersData : [];
      const couriers = typeof couriersData !== "undefined" && Array.isArray(couriersData) ? couriersData : [];
      const myCourierIds = uid ? new Set(couriers.filter(c => c.owner === uid).map(c => c.id)) : new Set();

      if (myCourierIds.size) {
        const assignedNew = orders.filter(o => o.status === "new" && myCourierIds.has(o.courier_id));
        if (assignedNew.length) {
          return {
            id: "personal_courier_new",
            ico: "🛵",
            text: assignedNew.length === 1 ? "طلب توصيل جديد مُسند إليك!" : `${assignedNew.length} طلبات توصيل جديدة لك!`,
            tone: "is-urgent",
            action: () => {
              if (typeof window.switchMode === "function") window.switchMode("delivery");
              if (typeof window.setDeliverySubTab === "function") setTimeout(() => window.setDeliverySubTab("orders"), 140);
            }
          };
        }
      }

      if (uid) {
        const myActive = orders.filter(o => o.owner === uid && (o.status === "accepted" || o.status === "on_the_way"));
        if (myActive.length) {
          const onWay = myActive.some(o => o.status === "on_the_way");
          return {
            id: "personal_order_active",
            ico: "📦",
            text: onWay ? "طلبك في الطريق إليك الآن!" : "تم قبول طلب التوصيل الخاص بك",
            tone: "is-urgent",
            action: () => {
              if (typeof window.switchMode === "function") window.switchMode("delivery");
              if (typeof window.setDeliverySubTab === "function") setTimeout(() => window.setDeliverySubTab("orders"), 140);
            }
          };
        }
      }

      if (isAdm) {
        const waitingOrders = orders.filter(o => o.status === "new");
        if (waitingOrders.length) {
          return {
            id: "admin_orders_new",
            ico: "🔔",
            text: waitingOrders.length === 1 ? "طلب توصيل جديد بانتظارك" : `${waitingOrders.length} طلبات توصيل جديدة`,
            tone: "is-urgent",
            action: () => {
              if (typeof window.switchMode === "function") window.switchMode("delivery");
              if (typeof window.setDeliverySubTab === "function") setTimeout(() => window.setDeliverySubTab("orders"), 140);
            }
          };
        }
      }

      const notifs = (typeof state !== "undefined" && state && Array.isArray(state.notifications))
        ? state.notifications.filter(n => !n.read)
        : [];
      if (notifs.length) {
        const latest = notifs[0];
        const rawTitle = String(latest.title || latest.message || "إشعار جديد لك").trim();
        const short = rawTitle.length > 26 ? rawTitle.slice(0, 26) + "…" : rawTitle;
        return {
          id: "personal_notif_unread",
          ico: "🔔",
          text: notifs.length > 1 ? `${short} (+${notifs.length - 1})` : short,
          tone: "is-urgent",
          action: () => {
            const bell = document.getElementById("btn-open-notifs") || document.getElementById("btn-notif-header");
            if (bell) { bell.click(); return; }
            const t = String(latest.type || "").toLowerCase();
            if (t.includes("order") || t.includes("deliv") || t.includes("cour")) {
              if (typeof window.switchMode === "function") window.switchMode("delivery");
              if (typeof window.setDeliverySubTab === "function") setTimeout(() => window.setDeliverySubTab("orders"), 140);
            } else if (t.includes("req")) {
              if (typeof window.switchMode === "function") window.switchMode("requests");
            } else if (isAdm && typeof window.switchMode === "function") {
              window.switchMode("admin");
            }
          }
        };
      }
    } catch (e) {}
    return null;
  }

  function getFlashCount() {
    try {
      const strip = document.getElementById("garak-flash-deals") || document.getElementById("flash-deals-strip");
      if (!strip) return 0;
      const cards = strip.querySelectorAll("[data-flash-id], .gk-flash-card, .flash-card");
      if (cards.length) return cards.length;
      const m = (strip.textContent || "").match(/\((\d+)\)/);
      return m ? Number(m[1]) || 0 : 0;
    } catch (e) { return 0; }
  }

  function getFoundCount() {
    try {
      const strip = document.getElementById("garak-found-strip") || document.getElementById("found-strip");
      if (!strip) return 0;
      return strip.querySelectorAll("[data-found-id], .gk-found-item").length;
    } catch (e) { return 0; }
  }

  function jumpToEl(selectors, modeFallback) {
    const go = () => {
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (el && el.offsetParent !== null) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.classList.add("gk-qj-pulse");
          setTimeout(() => el.classList.remove("gk-qj-pulse"), 1800);
          return true;
        }
      }
      return false;
    };
    if (go()) return;
    if (modeFallback && typeof window.switchMode === "function") {
      window.switchMode(modeFallback);
      setTimeout(go, 260);
    }
  }

  function getItems() {
    const fc = getFlashCount();
    const fnd = getFoundCount();
    const base = [
      {
        id: "reels",
        ico: "🎬",
        text: "شاهد الآن.. 11 شرح سريع",
        tone: "is-reels",
        action: () => jumpToEl(["#garak-reels-section", ".gk-reels-sec"], "directory")
      },
      {
        id: "flash",
        ico: "⚡",
        text: fc > 0 ? `عرض خاطف الآن (${fc})` : "عروض خاطفة بالمنطقة",
        tone: "is-flash",
        action: () => jumpToEl(["#garak-flash-deals", "#flash-deals-strip", "#flash-section"], "directory")
      },
      {
        id: "found",
        ico: "✅",
        text: fnd > 0 ? `لقيناها (${fnd} متوفر)` : "لقيناها — شارك مع جيرانك",
        tone: "is-found",
        action: () => jumpToEl(["#garak-found-strip", "#found-strip"], "directory")
      },
      {
        id: "requests",
        ico: "📣",
        text: "مين عنده؟ اسأل بلدك",
        tone: "is-req",
        action: () => typeof window.switchMode === "function" && window.switchMode("requests")
      },
      {
        id: "delivery",
        ico: "🛵",
        text: "اطلب توصيل سريع",
        tone: "is-deliv",
        action: () => {
          if (typeof window.switchMode === "function") window.switchMode("delivery");
          if (typeof window.setDeliverySubTab === "function") setTimeout(() => window.setDeliverySubTab("couriers"), 120);
        }
      },
      {
        id: "add",
        ico: "🏪",
        text: "أضف نشاطك مجاناً",
        tone: "is-add",
        action: () => typeof window.switchMode === "function" && window.switchMode("provider")
      }
    ];
    const personal = getPersonalAlert();
    return personal ? [personal, ...base] : base;
  }

  function anyModalOpen() {
    const modals = document.querySelectorAll(".modal-backdrop:not(.hidden), #garak-guide-overlay:not(.hidden), [role='dialog']:not(.hidden)");
    return Array.from(modals).some(m => {
      const st = window.getComputedStyle(m);
      return st.display !== "none" && st.visibility !== "hidden" && Number(st.opacity || 1) > 0;
    });
  }

  function clampPos(el, x, y) {
    const rect = el.getBoundingClientRect();
    const w = rect.width || 180;
    const h = rect.height || 40;
    const pad = 8;
    const maxX = Math.max(pad, window.innerWidth - w - pad);
    const maxY = Math.max(58, window.innerHeight - h - 78);
    return {
      x: Math.min(Math.max(pad, x), maxX),
      y: Math.min(Math.max(58, y), maxY)
    };
  }

  function applyPos(el, x, y, cachedW, cachedH) {
    const w = cachedW || el.offsetWidth || 180;
    const h = cachedH || el.offsetHeight || 40;
    const pad = 8;
    const maxX = Math.max(pad, window.innerWidth - w - pad);
    const maxY = Math.max(58, window.innerHeight - h - 78);
    const cx = Math.min(Math.max(pad, x), maxX);
    const cy = Math.min(Math.max(58, y), maxY);
    el.style.left = "0px";
    el.style.top = "0px";
    el.style.right = "auto";
    el.style.bottom = "auto";
    el.style.transform = `translate3d(${Math.round(cx)}px, ${Math.round(cy)}px, 0)`;
    return { x: cx, y: cy };
  }

  function loadPos() {
    try {
      const raw = localStorage.getItem(POS_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw);
      return (p && typeof p.x === "number" && typeof p.y === "number") ? p : null;
    } catch (e) { return null; }
  }

  function savePos(x, y) {
    try { localStorage.setItem(POS_KEY, JSON.stringify({ x: Math.round(x), y: Math.round(y) })); } catch (e) {}
  }

  function mount() {
    if (document.getElementById("garak-quick-jump")) return;

    const wrap = document.createElement("div");
    wrap.id = "garak-quick-jump";
    wrap.setAttribute("role", "region");
    wrap.setAttribute("aria-label", "انتقال سريع وتنبيهات قابلة للتحريك");
    wrap.innerHTML = `
      <button type="button" id="gk-qj-btn" class="gk-qj-btn is-reels" aria-live="polite" title="اضغط للانتقال أو اسحب لتحريك الشريط">
        <span class="gk-qj-grip" aria-hidden="true">⠿</span>
        <span class="gk-qj-dot" aria-hidden="true"></span>
        <span class="gk-qj-ico" id="gk-qj-ico">🎬</span>
        <span class="gk-qj-txt" id="gk-qj-txt">شاهد الآن.. 11 شرح سريع</span>
      </button>
      <button type="button" id="gk-qj-close" class="gk-qj-close" aria-label="تصغير التنبيه">×</button>
    `;
    document.body.appendChild(wrap);

    // Sleek minimized restore bubble (appears whenever user closes ×)
    const mini = document.createElement("button");
    mini.id = "gk-qj-mini";
    mini.type = "button";
    mini.className = "gk-qj-mini hidden";
    mini.setAttribute("aria-label", "إظهار شريط الانتقال السريع");
    mini.setAttribute("title", "إظهار التنبيهات والانتقال السريع");
    mini.innerHTML = `<span class="gk-qj-mini-ico">⚡</span><span class="gk-qj-mini-dot hidden" id="gk-qj-mini-dot"></span>`;
    document.body.appendChild(mini);

    const btn = wrap.querySelector("#gk-qj-btn");
    const ico = wrap.querySelector("#gk-qj-ico");
    const txt = wrap.querySelector("#gk-qj-txt");
    const close = wrap.querySelector("#gk-qj-close");
    const miniDot = mini.querySelector("#gk-qj-mini-dot");

    let idx = 0;
    let paused = false;
    let isMin = false;
    let lastPersonalId = null;
    try { isMin = sessionStorage.getItem(MIN_KEY) === "1"; } catch (e) {}
    const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function setMinimized(val) {
      isMin = !!val;
      try { sessionStorage.setItem(MIN_KEY, isMin ? "1" : "0"); } catch (e) {}
      wrap.classList.toggle("is-minimized", isMin);
      mini.classList.toggle("hidden", !isMin);
    }

    function showItem(i) {
      const items = getItems();
      idx = ((i % items.length) + items.length) % items.length;
      const it = items[idx];
      btn.className = `gk-qj-btn ${it.tone}`;
      ico.textContent = it.ico;
      txt.textContent = it.text;
      if (!dragging && !isMin) {
        const s = loadPos();
        if (s) {
          requestAnimationFrame(() => applyPos(wrap, s.x, s.y));
        } else {
          requestAnimationFrame(() => {
            const w = wrap.offsetWidth || 190;
            const h = wrap.offsetHeight || 38;
            applyPos(wrap, Math.max(12, window.innerWidth - w - 12), Math.max(64, window.innerHeight - h - 88), w, h);
          });
        }
      }
    }

    // Compute clean default inside bottom-right viewport (never overlapping bottom nav or ↑ button)
    const placeInitial = () => {
      const saved = loadPos();
      const w = wrap.offsetWidth || 190;
      const h = wrap.offsetHeight || 38;
      if (saved) {
        applyPos(wrap, saved.x, saved.y, w, h);
      } else {
        const defX = Math.max(12, window.innerWidth - w - 12);
        const defY = Math.max(64, window.innerHeight - h - 88);
        applyPos(wrap, defX, defY, w, h);
      }
    };
    requestAnimationFrame(placeInitial);

    // Smooth 60fps GPU-accelerated Pointer Drag (zero layout reflow on Android!)
    let dragging = false;
    let moved = false;
    let startX = 0, startY = 0, origX = 0, origY = 0, curX = 0, curY = 0;
    let dragW = 180, dragH = 40, rafId = 0;

    btn.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true;
      moved = false;
      paused = true;
      const rect = wrap.getBoundingClientRect();
      dragW = wrap.offsetWidth || rect.width || 180;
      dragH = wrap.offsetHeight || rect.height || 40;
      startX = e.clientX;
      startY = e.clientY;
      origX = rect.left;
      origY = rect.top;
      curX = origX;
      curY = origY;
      wrap.classList.add("is-dragging");
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    });

    btn.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved && Math.abs(dx) + Math.abs(dy) > 7) moved = true;
      if (moved) {
        e.preventDefault();
        curX = origX + dx;
        curY = origY + dy;
        if (!rafId) {
          rafId = requestAnimationFrame(() => {
            rafId = 0;
            const p = applyPos(wrap, curX, curY, dragW, dragH);
            curX = p.x; curY = p.y;
          });
        }
      }
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      wrap.classList.remove("is-dragging");
      setTimeout(() => { paused = false; }, 1200);
      try { btn.releasePointerCapture(e.pointerId); } catch (_) {}
      if (moved) {
        const p = applyPos(wrap, curX, curY, dragW, dragH);
        savePos(p.x, p.y);
      } else {
        const items = getItems();
        const it = items[idx] || items[0];
        if (it && typeof it.action === "function") it.action();
      }
    };
    btn.addEventListener("pointerup", endDrag);
    btn.addEventListener("pointercancel", endDrag);

    // Close minimizes into sleek edge bubble (one tap brings it back!)
    close.addEventListener("click", (e) => {
      e.stopPropagation();
      setMinimized(true);
    });

    // Restore from mini bubble
    mini.addEventListener("click", () => {
      setMinimized(false);
      showItem(idx);
      const s = loadPos();
      if (s) requestAnimationFrame(() => applyPos(wrap, s.x, s.y));
    });

    // Public helper to reopen from anywhere
    window.showGarakQuickJump = () => {
      setMinimized(false);
      showItem(0);
    };

    // Keep inside viewport on orientation/resize change
    window.addEventListener("resize", () => {
      const s = loadPos();
      if (s && !isMin) applyPos(wrap, s.x, s.y);
    });

    wrap.addEventListener("mouseenter", () => { paused = true; });
    wrap.addEventListener("mouseleave", () => { if (!dragging) paused = false; });

    const syncVisibility = () => {
      if (dragging) return;
      const modalOpen = anyModalOpen();
      wrap.classList.toggle("is-hidden", modalOpen);
      mini.classList.toggle("is-hidden", modalOpen);
      const p = getPersonalAlert();
      const pid = p ? `${p.id}:${p.text}` : null;
      if (miniDot) miniDot.classList.toggle("hidden", !pid);
      if (pid && pid !== lastPersonalId) {
        lastPersonalId = pid;
        showItem(0);
        // Auto-pulse mini bubble when a NEW urgent personal alert arrives
        if (isMin) mini.classList.add("is-urgent-pulse");
      } else if (!pid) {
        lastPersonalId = null;
        mini.classList.remove("is-urgent-pulse");
      }
    };
    setInterval(syncVisibility, 900);
    setMinimized(isMin);
    syncVisibility();

    showItem(0);
    if (!calm) {
      setInterval(() => {
        if (!paused && !isMin && !wrap.classList.contains("is-hidden")) {
          btn.classList.add("is-swap");
          setTimeout(() => {
            showItem(idx + 1);
            btn.classList.remove("is-swap");
          }, 180);
        }
      }, 4200);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(mount, 900));
  } else {
    setTimeout(mount, 900);
  }
})();
