/* === GARAK v98 — مؤشر الانتقال السريع الذكي + التنبيهات الشخصية المباشرة ===
   Prioritizes personal urgent alerts (new delivery orders, active order updates, unread bell alerts)
   and rotates through live actions: شاهد الآن.. / عرض خاطف / لقيناها / مين عنده؟ / توصيل / أضف نشاطك
*/
(function () {
  "use strict";
  const DISMISS_KEY = "garak_qj_dismissed_v1";
  try { if (sessionStorage.getItem(DISMISS_KEY) === "1") return; } catch (e) {}

  function getPersonalAlert() {
    try {
      const uid = window.GARAK_CLOUD && window.GARAK_CLOUD.user ? window.GARAK_CLOUD.user.id : null;
      const isAdm = !!(window.GARAK_CLOUD && window.GARAK_CLOUD.isAdmin);
      const orders = typeof deliveryOrdersData !== "undefined" && Array.isArray(deliveryOrdersData) ? deliveryOrdersData : [];
      const couriers = typeof couriersData !== "undefined" && Array.isArray(couriersData) ? couriersData : [];
      const myCourierIds = uid ? new Set(couriers.filter(c => c.owner === uid).map(c => c.id)) : new Set();

      // 1) New delivery order assigned to me as courier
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

      // 2) Active delivery order for me as customer (accepted / on_the_way)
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

      // 3) Admin: new delivery orders waiting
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

      // 4) Unread bell notification (latest)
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

  function mount() {
    if (document.getElementById("garak-quick-jump")) return;
    const wrap = document.createElement("div");
    wrap.id = "garak-quick-jump";
    wrap.setAttribute("role", "region");
    wrap.setAttribute("aria-label", "انتقال سريع وتنبيهات");
    wrap.innerHTML = `
      <button type="button" id="gk-qj-btn" class="gk-qj-btn is-reels" aria-live="polite">
        <span class="gk-qj-dot" aria-hidden="true"></span>
        <span class="gk-qj-ico" id="gk-qj-ico">🎬</span>
        <span class="gk-qj-txt" id="gk-qj-txt">شاهد الآن.. 11 شرح سريع</span>
      </button>
      <button type="button" id="gk-qj-close" class="gk-qj-close" aria-label="إخفاء التنبيه">×</button>
    `;
    document.body.appendChild(wrap);

    const btn = wrap.querySelector("#gk-qj-btn");
    const ico = wrap.querySelector("#gk-qj-ico");
    const txt = wrap.querySelector("#gk-qj-txt");
    const close = wrap.querySelector("#gk-qj-close");

    let idx = 0;
    let paused = false;
    let lastPersonalId = null;
    const calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function showItem(i) {
      const items = getItems();
      idx = ((i % items.length) + items.length) % items.length;
      const it = items[idx];
      btn.className = `gk-qj-btn ${it.tone}`;
      ico.textContent = it.ico;
      txt.textContent = it.text;
    }

    btn.addEventListener("click", () => {
      const items = getItems();
      const it = items[idx] || items[0];
      if (it && typeof it.action === "function") it.action();
    });

    close.addEventListener("click", (e) => {
      e.stopPropagation();
      wrap.remove();
      try { sessionStorage.setItem(DISMISS_KEY, "1"); } catch (err) {}
    });

    wrap.addEventListener("mouseenter", () => { paused = true; });
    wrap.addEventListener("mouseleave", () => { paused = false; });
    wrap.addEventListener("touchstart", () => { paused = true; }, { passive: true });
    wrap.addEventListener("touchend", () => { setTimeout(() => { paused = false; }, 1500); }, { passive: true });

    const syncVisibility = () => {
      wrap.classList.toggle("is-hidden", anyModalOpen());
      // Surface new personal urgent alert immediately when it arrives!
      const p = getPersonalAlert();
      const pid = p ? `${p.id}:${p.text}` : null;
      if (pid && pid !== lastPersonalId) {
        lastPersonalId = pid;
        showItem(0);
      } else if (!pid) {
        lastPersonalId = null;
      }
    };
    setInterval(syncVisibility, 900);
    syncVisibility();

    showItem(0);
    if (!calm) {
      setInterval(() => {
        if (!paused && !wrap.classList.contains("is-hidden")) {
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
