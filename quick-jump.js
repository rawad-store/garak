/* === GARAK v105 — شريط التنبيهات اللحظية فقط (بدون تكرار أو تدوير ثابت) ===
   - Hidden when there is NO new live alert (zero clutter, zero repeated promos)
   - Appears instantly when a genuinely NEW alert arrives:
       1) New delivery order assigned to courier
       2) Customer order status change (accepted / on_the_way)
       3) New waiting delivery order for admin
       4) New unread bell notification (state.notifications)
       5) Brand-new Flash Deal or "لقيناها" sighting added live after page load
   - Tapping the alert opens it AND marks it seen (never repeats)
   - Closing (×) dismisses that exact alert (never repeats until a NEW alert arrives)
   - Full 360° GPU-accelerated drag anywhere on screen + saved position
*/
(function () {
  "use strict";

  const POS_KEY = "garak_qj_pos_v2";
  const SEEN_KEY = "garak_qj_seen_v1";
  const MAX_SEEN = 80;

  let seenSet = loadSeen();
  let baselineCaptured = false;
  let baselineFlashIds = new Set();
  let baselineFoundIds = new Set();
  let baselineFlashCount = 0;
  let baselineFoundCount = 0;
  let manualLiveQueue = [];
  let activeAlertKey = null;

  function loadSeen() {
    try {
      const raw = localStorage.getItem(SEEN_KEY);
      if (!raw) return new Set();
      const arr = JSON.parse(raw);
      return new Set(Array.isArray(arr) ? arr.slice(-MAX_SEEN) : []);
    } catch (e) {
      return new Set();
    }
  }

  function markSeen(key) {
    if (!key) return;
    seenSet.add(String(key));
    if (seenSet.size > MAX_SEEN) {
      const arr = Array.from(seenSet).slice(-MAX_SEEN);
      seenSet = new Set(arr);
    }
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(seenSet)));
    } catch (e) {}
  }

  function isSeen(key) {
    return !key || seenSet.has(String(key));
  }

  function readFlashSnapshot() {
    const ids = new Set();
    let count = 0;
    try {
      const strip = document.getElementById("garak-flash-deals") || document.getElementById("flash-deals-strip");
      if (!strip) return { ids, count };
      const cards = strip.querySelectorAll("[data-flash-id], .gk-flash-card, .flash-card");
      cards.forEach((c) => {
        const fid = c.getAttribute("data-flash-id") || (c.dataset && c.dataset.id) || "";
        if (fid) ids.add(String(fid));
      });
      count = cards.length;
      if (!count) {
        const m = (strip.textContent || "").match(/\((\d+)\)/);
        if (m) count = Number(m[1]) || 0;
      }
    } catch (e) {}
    return { ids, count };
  }

  function readFoundSnapshot() {
    const ids = new Set();
    let count = 0;
    try {
      const strip = document.getElementById("garak-found-strip") || document.getElementById("found-strip");
      if (!strip) return { ids, count };
      const cards = strip.querySelectorAll("[data-found-id], .gk-found-item");
      cards.forEach((c) => {
        const fid = c.getAttribute("data-found-id") || (c.dataset && c.dataset.id) || "";
        if (fid) ids.add(String(fid));
      });
      count = cards.length;
    } catch (e) {}
    return { ids, count };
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

  function getLatestLiveAlert() {
    // 1) Programmatically pushed instant alerts (highest priority)
    while (manualLiveQueue.length) {
      const item = manualLiveQueue[0];
      if (!item || isSeen(item.key)) {
        manualLiveQueue.shift();
        continue;
      }
      return item;
    }

    try {
      const uid = window.GARAK_CLOUD && window.GARAK_CLOUD.user ? window.GARAK_CLOUD.user.id : null;
      const isAdm = !!(window.GARAK_CLOUD && window.GARAK_CLOUD.isAdmin);
      const orders = typeof deliveryOrdersData !== "undefined" && Array.isArray(deliveryOrdersData) ? deliveryOrdersData : [];
      const couriers = typeof couriersData !== "undefined" && Array.isArray(couriersData) ? couriersData : [];
      const myCourierIds = uid ? new Set(couriers.filter(c => c.owner === uid).map(c => c.id)) : new Set();

      // 2) New assigned delivery orders for courier
      if (myCourierIds.size) {
        const assignedNew = orders.filter(o => o.status === "new" && myCourierIds.has(o.courier_id));
        if (assignedNew.length) {
          const ids = assignedNew.map(o => o.id).sort().join(",");
          const key = `courier_new:${ids}`;
          if (!isSeen(key)) {
            return {
              key,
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
      }

      // 3) Customer active order status change
      if (uid) {
        const myActive = orders.filter(o => o.owner === uid && (o.status === "accepted" || o.status === "on_the_way"));
        if (myActive.length) {
          const sig = myActive.map(o => `${o.id}:${o.status}`).sort().join(",");
          const key = `order_active:${sig}`;
          if (!isSeen(key)) {
            const onWay = myActive.some(o => o.status === "on_the_way");
            return {
              key,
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
      }

      // 4) Admin waiting delivery orders
      if (isAdm) {
        const waitingOrders = orders.filter(o => o.status === "new");
        if (waitingOrders.length) {
          const ids = waitingOrders.map(o => o.id).sort().join(",");
          const key = `admin_orders_new:${ids}`;
          if (!isSeen(key)) {
            return {
              key,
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
      }

      // 5) Unread bell notifications (exact ID/timestamp dedup)
      const notifs = (typeof state !== "undefined" && state && Array.isArray(state.notifications))
        ? state.notifications.filter(n => !n.read)
        : [];
      if (notifs.length) {
        const unseen = notifs.find(n => {
          const nid = n.id || n.created_at || n.ts || n.title || n.message || "";
          return !isSeen(`notif:${nid}`);
        });
        if (unseen) {
          const nid = unseen.id || unseen.created_at || unseen.ts || unseen.title || unseen.message || "";
          const key = `notif:${nid}`;
          const rawTitle = String(unseen.title || unseen.message || "إشعار جديد لك").trim();
          const short = rawTitle.length > 28 ? rawTitle.slice(0, 28) + "…" : rawTitle;
          const remaining = notifs.filter(n => {
            const id2 = n.id || n.created_at || n.ts || n.title || n.message || "";
            return !isSeen(`notif:${id2}`);
          }).length;
          return {
            key,
            ico: "🔔",
            text: remaining > 1 ? `${short} (+${remaining - 1})` : short,
            tone: "is-urgent",
            action: () => {
              const bell = document.getElementById("btn-open-notifs") || document.getElementById("btn-notif-header");
              if (bell) { bell.click(); return; }
              const t = String(unseen.type || "").toLowerCase();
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
      }

      // 6) Live-arrived Flash Deal (ONLY new items added after initial page load)
      if (baselineCaptured) {
        const fs = readFlashSnapshot();
        const newFlashIds = Array.from(fs.ids).filter(id => !baselineFlashIds.has(id) && !isSeen(`flash:${id}`));
        if (newFlashIds.length) {
          const newest = newFlashIds[0];
          return {
            key: `flash:${newest}`,
            ico: "⚡",
            text: "عرض خاطف جديد وصل الآن!",
            tone: "is-flash",
            action: () => jumpToEl(["#garak-flash-deals", "#flash-deals-strip", "#flash-section"], "directory")
          };
        }
        if (fs.count > baselineFlashCount && !fs.ids.size) {
          const key = `flash_cnt:${fs.count}`;
          if (!isSeen(key)) {
            return {
              key,
              ico: "⚡",
              text: `عرض خاطف جديد الآن (${fs.count})`,
              tone: "is-flash",
              action: () => jumpToEl(["#garak-flash-deals", "#flash-deals-strip", "#flash-section"], "directory")
            };
          }
        }

        // 7) Live-arrived "لقيناها" sighting (ONLY new items added after initial page load)
        const fnd = readFoundSnapshot();
        const newFoundIds = Array.from(fnd.ids).filter(id => !baselineFoundIds.has(id) && !isSeen(`found:${id}`));
        if (newFoundIds.length) {
          const newest = newFoundIds[0];
          return {
            key: `found:${newest}`,
            ico: "✅",
            text: "بلاغ «لقيناها» جديد الآن!",
            tone: "is-found",
            action: () => jumpToEl(["#garak-found-strip", "#found-strip"], "directory")
          };
        }
        if (fnd.count > baselineFoundCount && !fnd.ids.size) {
          const key = `found_cnt:${fnd.count}`;
          if (!isSeen(key)) {
            return {
              key,
              ico: "✅",
              text: `تحديث جديد في لقيناها (${fnd.count})`,
              tone: "is-found",
              action: () => jumpToEl(["#garak-found-strip", "#found-strip"], "directory")
            };
          }
        }
      }
    } catch (e) {}

    return null;
  }

  function anyModalOpen() {
    const modals = document.querySelectorAll(".modal-backdrop:not(.hidden), #garak-guide-overlay:not(.hidden), [role='dialog']:not(.hidden)");
    return Array.from(modals).some(m => {
      const st = window.getComputedStyle(m);
      return st.display !== "none" && st.visibility !== "hidden" && Number(st.opacity || 1) > 0;
    });
  }

  function applyPos(el, x, y, cachedW, cachedH) {
    const w = cachedW || el.offsetWidth || 200;
    const h = cachedH || el.offsetHeight || 40;
    const pad = 8;
    const maxX = Math.max(pad, window.innerWidth - w - pad);
    const maxY = Math.max(58, window.innerHeight - h - 132);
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

  function buzz() {
    try {
      if (navigator && typeof navigator.vibrate === "function") navigator.vibrate(14);
    } catch (e) {}
  }

  function mount() {
    if (document.getElementById("garak-quick-jump")) return;

    const wrap = document.createElement("div");
    wrap.id = "garak-quick-jump";
    wrap.className = "is-minimized"; // Hidden cleanly until a NEW live alert arrives
    wrap.setAttribute("role", "status");
    wrap.setAttribute("aria-live", "polite");
    wrap.setAttribute("aria-label", "تنبيهات لحظية قابلة للتحريك");
    wrap.innerHTML = `
      <button type="button" id="gk-qj-btn" class="gk-qj-btn is-urgent" title="اضغط لفتح التنبيه أو اسحب لتحريكه">
        <span class="gk-qj-grip" aria-hidden="true">⠿</span>
        <span class="gk-qj-dot" aria-hidden="true"></span>
        <span class="gk-qj-ico" id="gk-qj-ico">🔔</span>
        <span class="gk-qj-txt" id="gk-qj-txt"></span>
      </button>
      <button type="button" id="gk-qj-close" class="gk-qj-close" aria-label="إغلاق التنبيه">×</button>
    `;
    document.body.appendChild(wrap);

    const btn = wrap.querySelector("#gk-qj-btn");
    const ico = wrap.querySelector("#gk-qj-ico");
    const txt = wrap.querySelector("#gk-qj-txt");
    const close = wrap.querySelector("#gk-qj-close");

    let currentAlert = null;
    let dragging = false;
    let moved = false;
    let startX = 0, startY = 0, origX = 0, origY = 0, curX = 0, curY = 0;
    let dragW = 200, dragH = 40, rafId = 0;

    const placeSavedOrDefault = () => {
      const saved = loadPos();
      const w = wrap.offsetWidth || 200;
      const h = wrap.offsetHeight || 40;
      if (saved) {
        applyPos(wrap, saved.x, saved.y, w, h);
      } else {
        const defX = Math.max(12, window.innerWidth - w - 12);
        const defY = Math.max(64, window.innerHeight - h - 136);
        applyPos(wrap, defX, defY, w, h);
      }
    };

    const renderAlert = (al) => {
      if (!al) {
        activeAlertKey = null;
        currentAlert = null;
        wrap.classList.add("is-minimized");
        return;
      }
      const isBrandNew = al.key !== activeAlertKey;
      currentAlert = al;
      activeAlertKey = al.key;
      btn.className = `gk-qj-btn ${al.tone || "is-urgent"}`;
      ico.textContent = al.ico || "🔔";
      txt.textContent = al.text || "تنبيه جديد";
      wrap.classList.remove("is-minimized");
      if (!dragging) requestAnimationFrame(placeSavedOrDefault);
      if (isBrandNew) buzz();
    };

    const dismissCurrent = () => {
      if (currentAlert && currentAlert.key) {
        markSeen(currentAlert.key);
        manualLiveQueue = manualLiveQueue.filter(i => i && i.key !== currentAlert.key);
      }
      renderAlert(getLatestLiveAlert());
    };

    // Smooth 60fps GPU-accelerated 360° Pointer Drag
    btn.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      dragging = true;
      moved = false;
      const rect = wrap.getBoundingClientRect();
      dragW = wrap.offsetWidth || rect.width || 200;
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
      try { btn.releasePointerCapture(e.pointerId); } catch (_) {}
      if (moved) {
        const p = applyPos(wrap, curX, curY, dragW, dragH);
        savePos(p.x, p.y);
      } else if (currentAlert) {
        const actionFn = currentAlert.action;
        markSeen(currentAlert.key);
        manualLiveQueue = manualLiveQueue.filter(i => i && i.key !== currentAlert.key);
        if (typeof actionFn === "function") actionFn();
        renderAlert(getLatestLiveAlert());
      }
    };
    btn.addEventListener("pointerup", endDrag);
    btn.addEventListener("pointercancel", endDrag);

    close.addEventListener("click", (e) => {
      e.stopPropagation();
      dismissCurrent();
    });

    window.addEventListener("resize", () => {
      if (currentAlert && !wrap.classList.contains("is-minimized")) {
        placeSavedOrDefault();
      }
    });

    // Public API for instant live alerts from anywhere in the app
    window.pushGarakLiveAlert = (al) => {
      if (!al || !al.text) return;
      const key = String(al.key || `live:${al.text}:${Date.now()}`);
      if (isSeen(key)) return;
      manualLiveQueue.unshift({
        key,
        ico: al.ico || "🔔",
        text: String(al.text),
        tone: al.tone || "is-urgent",
        action: typeof al.action === "function" ? al.action : null
      });
      renderAlert(getLatestLiveAlert());
    };

    window.showGarakQuickJump = () => {
      const al = getLatestLiveAlert();
      if (al) renderAlert(al);
    };

    // Snapshot existing Flash Deals & "لقيناها" items after initial data render
    // so old items never trigger fake "new" alerts on page reload.
    setTimeout(() => {
      const fs = readFlashSnapshot();
      const fnd = readFoundSnapshot();
      baselineFlashIds = fs.ids;
      baselineFlashCount = fs.count;
      baselineFoundIds = fnd.ids;
      baselineFoundCount = fnd.count;
      baselineCaptured = true;
    }, 3200);

    const syncLiveAlerts = () => {
      if (dragging) return;
      const modalOpen = anyModalOpen();
      wrap.classList.toggle("is-hidden", modalOpen);
      const next = getLatestLiveAlert();
      if (!next) {
        if (activeAlertKey !== null) renderAlert(null);
        return;
      }
      if (next.key !== activeAlertKey || next.text !== (currentAlert && currentAlert.text)) {
        renderAlert(next);
      }
    };

    setInterval(syncLiveAlerts, 900);
    syncLiveAlerts();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(mount, 900));
  } else {
    setTimeout(mount, 900);
  }
})();
