/* =====================================================================
   Garak v106 — Interactive Motion, Shared Helpers & Live Price Analytics
   - Shared window.garakEsc() XSS sanitizer
   - Shared window.garakFetchPrices() de-duplicated Promise cache
   - Scroll progress rail + elevated glass header
   - Circular SVG back-to-top button
   - Live Online / Offline status pill
   - Interactive Market Prices Analytics + Bar Comparison + Basket Calculator
   ===================================================================== */
(() => {
  "use strict";

  // 1. Unified XSS Escape Helper
  if (typeof window.garakEsc !== "function") {
    window.garakEsc = function garakEsc(val) {
      return String(val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    };
  }
  const esc = window.garakEsc;

  // 2. Shared De-duplicated prices.json Fetcher (prevents duplicate network calls)
  let _pricesPromise = null;
  let _pricesTs = 0;
  window.garakFetchPrices = function garakFetchPrices(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && _pricesPromise && (now - _pricesTs) < 5 * 60 * 1000) {
      return _pricesPromise;
    }
    _pricesTs = now;
    _pricesPromise = fetch("./prices.json", { cache: "no-store" })
      .then(r => {
        if (!r.ok) throw new Error("prices fetch failed: " + r.status);
        return r.json();
      })
      .then(data => {
        try { localStorage.setItem("garak_prices_cache_v1", JSON.stringify(data)); } catch (_) {}
        return data;
      })
      .catch(err => {
        _pricesPromise = null;
        try {
          const cached = JSON.parse(localStorage.getItem("garak_prices_cache_v1") || "null");
          if (cached && Array.isArray(cached.items) && cached.items.length) return cached;
        } catch (_) {}
        throw err;
      });
    return _pricesPromise;
  };

  // Helper: Safe localStorage write with user-friendly quota notice
  window.garakSafeSetLS = function garakSafeSetLS(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (e) {
      if (typeof window.showToast === "function") {
        window.showToast("مساحة التخزين على الجهاز ممتلئة تقريباً — احذف بعض الصور غير المستخدمة.");
      }
      return false;
    }
  };

  // 3. Scroll Progress Rail + Elevated Header + Circular Back-to-Top
  function mountScrollUI() {
    if (!document.getElementById("gk-scroll-progress")) {
      const rail = document.createElement("div");
      rail.id = "gk-scroll-progress";
      rail.setAttribute("aria-hidden", "true");
      rail.innerHTML = "<span></span>";
      document.body.appendChild(rail);
    }

    const existingTopBtn = document.getElementById("btn-scroll-top");
    const CIRC = 2 * Math.PI * 20;
    let btn = existingTopBtn ? null : document.getElementById("gk-back-top");
    if (!existingTopBtn && !btn) {
      btn = document.createElement("button");
      btn.id = "gk-back-top";
      btn.type = "button";
      btn.setAttribute("aria-label", "العودة لأعلى الصفحة");
      btn.innerHTML = `
        <svg class="gk-ring" viewBox="0 0 46 46" aria-hidden="true">
          <circle class="gk-ring-bg" cx="23" cy="23" r="20"></circle>
          <circle class="gk-ring-fg" cx="23" cy="23" r="20" stroke-dasharray="${CIRC.toFixed(2)}" stroke-dashoffset="${CIRC.toFixed(2)}"></circle>
        </svg>
        <span class="gk-arrow" aria-hidden="true">↑</span>
      `;
      btn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      document.body.appendChild(btn);
    }

    const bar = document.querySelector("#gk-scroll-progress > span");
    const ringFg = btn ? btn.querySelector(".gk-ring-fg") : null;
    const header = document.querySelector("header");
    let ticking = false;

    function update() {
      ticking = false;
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const y = window.scrollY || doc.scrollTop || 0;
      const pct = Math.min(1, Math.max(0, y / max));

      if (bar) bar.style.width = (pct * 100).toFixed(2) + "%";
      if (ringFg) ringFg.style.strokeDashoffset = (CIRC * (1 - pct)).toFixed(2);
      if (btn) btn.classList.toggle("gk-visible", y > 320);
      if (header) header.classList.toggle("gk-scrolled", y > 24);
    }

    window.addEventListener("scroll", () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }

  // 4. Staggered Scroll-Reveal Observer
  function mountRevealObserver() {
    if (typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add("gk-in");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });

    document.querySelectorAll("main section, #gk-prices-fold, .gk-card-reveal").forEach((el, idx) => {
      if (el.getBoundingClientRect().top > window.innerHeight * 0.9) {
        el.classList.add("gk-reveal");
        el.style.transitionDelay = Math.min(idx % 4, 3) * 55 + "ms";
        io.observe(el);
      }
    });
  }

  // 5. Tactile Ripple Feedback on Primary Buttons
  function mountRipples() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.addEventListener("pointerdown", (e) => {
      const btn = e.target.closest("button, .gka-chip, .gka-wa-btn");
      if (!btn || btn.disabled) return;
      if (btn.id === "btn-open-notifs" || btn.id === "btn-header-reels" || btn.closest("#gk-tiles") || btn.querySelector("[id*=\"badge\"], [class*=\"badge\"]")) return;
      const rect = btn.getBoundingClientRect();
      if (rect.width < 28 || rect.height < 20) return;
      btn.classList.add("gk-ripple-host");
      const dot = document.createElement("span");
      const size = Math.max(rect.width, rect.height);
      dot.className = "gk-ripple-dot";
      dot.style.width = dot.style.height = size + "px";
      dot.style.left = (e.clientX - rect.left - size / 2) + "px";
      dot.style.top = (e.clientY - rect.top - size / 2) + "px";
      btn.appendChild(dot);
      setTimeout(() => dot.remove(), 600);
    }, { passive: true });
  }

  // 6. Live Connectivity Status Pill
  function mountNetPill() {
    let pill = document.getElementById("gk-net-pill");
    if (!pill) {
      pill = document.createElement("div");
      pill.id = "gk-net-pill";
      pill.setAttribute("role", "status");
      pill.setAttribute("aria-live", "polite");
      document.body.appendChild(pill);
    }
    let timer = null;
    function show(online) {
      clearTimeout(timer);
      pill.classList.toggle("gk-online", online);
      pill.innerHTML = `<span class="gk-dot"></span><span>${online ? "تمت استعادة الاتصال بالإنترنت ✓" : "أنت تتصفح الآن بدون إنترنت (الوضع المحفوظ)"}</span>`;
      pill.classList.add("gk-show");
      if (online) {
        timer = setTimeout(() => pill.classList.remove("gk-show"), 3200);
      }
    }
    // App already displays its native offline banner — only celebrate coming back online
    window.addEventListener("online", () => show(true));
  }

  // 7. Interactive Market Prices Analytics & Basket Calculator
  const CAT_MAP = {
    chicken: "بروتين", beef: "بروتين", eggs: "بروتين", baladi_egg: "بروتين",
    sugar: "أساسيات", rice: "أساسيات", rice_bulk: "أساسيات", pasta: "أساسيات",
    flour: "أساسيات", fava: "أساسيات", fava_bulk: "أساسيات", lentils: "أساسيات",
    oil: "زيوت وسمن", corn_oil: "زيوت وسمن", ghee: "زيوت وسمن",
    white_cheese: "ألبان وأجبان", romi_cheese: "ألبان وأجبان", milk_bulk: "ألبان وأجبان",
    gas: "غاز ووقود",
  };
  const CATS = ["الكل", "بروتين", "أساسيات", "ألبان وأجبان", "زيوت وسمن", "غاز ووقود"];

  function formatEgp(n) {
    const val = Number(n) || 0;
    return val.toLocaleString("ar-EG", { minimumFractionDigits: val % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " ج";
  }

  function formatDateAr(iso) {
    if (!iso) return "غير محدد";
    try {
      return new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso));
    } catch (_) {
      return String(iso).slice(0, 10);
    }
  }

  function mountPricesAnalytics() {
    const host = document.getElementById("gk-prices-fold");
    if (!host || document.getElementById("gk-analytics-v106")) return;

    const panel = document.createElement("div");
    panel.id = "gk-analytics-v106";
    panel.innerHTML = `<div class="gka-head"><h3 class="gka-title">📊 مؤشر أسعار السوق وحاسبة السلة اليومية</h3><span class="gka-badge">جارٍ تحميل البيانات…</span></div>`;
    host.appendChild(panel);

    window.garakFetchPrices().then(data => {
      const items = Array.isArray(data && data.items) ? data.items.filter(it => Number(it.price) > 0) : [];
      if (!items.length) {
        panel.remove();
        return;
      }

      const basket = {};
      let activeCat = "الكل";
      let sortMode = "desc";

      function getFiltered() {
        const list = activeCat === "الكل"
          ? items.slice()
          : items.filter(it => (CAT_MAP[it.key] || "أساسيات") === activeCat);
        list.sort((a, b) => sortMode === "asc" ? a.price - b.price : b.price - a.price);
        return list;
      }

      function render() {
        const list = getFiltered();
        const prices = list.map(i => Number(i.price));
        const maxPrice = Math.max(1, ...prices);
        const minItem = list.reduce((m, x) => x.price < m.price ? x : m, list[0]);
        const maxItem = list.reduce((m, x) => x.price > m.price ? x : m, list[0]);
        const avg = prices.reduce((s, p) => s + p, 0) / Math.max(1, prices.length);

        let basketCount = 0;
        let basketTotal = 0;
        const basketLines = [];
        items.forEach(it => {
          const q = basket[it.key] || 0;
          if (q > 0) {
            basketCount += q;
            const sub = q * Number(it.price);
            basketTotal += sub;
            basketLines.push(`${it.label} × ${q} = ${sub.toFixed(2)} ج`);
          }
        });

        panel.innerHTML = `
          <div class="gka-head">
            <h3 class="gka-title">📊 مؤشر أسعار السوق وحاسبة السلة</h3>
            <span class="gka-badge">آخر تحديث: ${esc(formatDateAr(data.updated_at))}</span>
          </div>
          <div class="gka-kpis">
            <div class="gka-kpi">
              <div class="gka-kpi-label">عدد السلع</div>
              <div class="gka-kpi-val">${list.length.toLocaleString("ar-EG")}</div>
              <div class="gka-kpi-sub">${esc(activeCat)}</div>
            </div>
            <div class="gka-kpi">
              <div class="gka-kpi-label">متوسط السعر</div>
              <div class="gka-kpi-val">${esc(formatEgp(avg))}</div>
              <div class="gka-kpi-sub">للصنف الواحد</div>
            </div>
            <div class="gka-kpi">
              <div class="gka-kpi-label">أقل سلعة</div>
              <div class="gka-kpi-val">${esc(formatEgp(minItem.price))}</div>
              <div class="gka-kpi-sub">${esc(minItem.label)}</div>
            </div>
            <div class="gka-kpi">
              <div class="gka-kpi-label">أعلى سلعة</div>
              <div class="gka-kpi-val">${esc(formatEgp(maxItem.price))}</div>
              <div class="gka-kpi-sub">${esc(maxItem.label)}</div>
            </div>
          </div>
          <div class="gka-toolbar">
            <div class="gka-chips" role="tablist" aria-label="تصفية السلع">
              ${CATS.map(c => `<button type="button" class="gka-chip${c === activeCat ? " active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}
            </div>
            <select class="gka-sort" aria-label="ترتيب الأسعار">
              <option value="desc"${sortMode === "desc" ? " selected" : ""}>الأعلى سعراً أولاً</option>
              <option value="asc"${sortMode === "asc" ? " selected" : ""}>الأقل سعراً أولاً</option>
            </select>
          </div>
          <div class="gka-bars">
            ${list.map(it => {
              const pct = Math.max(6, Math.round((Number(it.price) / maxPrice) * 100));
              const q = basket[it.key] || 0;
              return `
                <div class="gka-bar-row">
                  <div class="gka-item-wrap">
                    <span class="gka-item-name">${esc(it.label)}</span>
                    <span class="gka-item-unit">${esc(it.unit || "")}</span>
                  </div>
                  <div class="gka-track" aria-hidden="true">
                    <div class="gka-fill" data-w="${pct}%"></div>
                  </div>
                  <div class="gka-price">${esc(formatEgp(it.price))}</div>
                  <div class="gka-qty">
                    <button type="button" class="gka-qbtn" data-act="dec" data-key="${esc(it.key)}" aria-label="إنقاص ${esc(it.label)}">−</button>
                    <span class="gka-qval">${q}</span>
                    <button type="button" class="gka-qbtn" data-act="inc" data-key="${esc(it.key)}" aria-label="إضافة ${esc(it.label)}">+</button>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
          <div class="gka-basket">
            <div>
              <div style="font-size:12px;opacity:.88">التقدير اليومي للسلة (${basketCount.toLocaleString("ar-EG")} عنصر)</div>
              <div class="gka-basket-total">${esc(formatEgp(basketTotal))}</div>
            </div>
            <div class="gka-basket-actions">
              <button type="button" class="gka-wa-btn" data-act="share-wa"${basketCount === 0 ? " disabled style='opacity:.55;cursor:not-allowed'" : ""}>مشاركة واتساب</button>
              ${basketCount > 0 ? `<button type="button" class="gka-clear-btn" data-act="clear-basket">مسح</button>` : ""}
            </div>
          </div>
        `;

        const animateBars = () => {
          panel.querySelectorAll(".gka-fill").forEach(el => {
            el.style.width = el.getAttribute("data-w") || "0%";
          });
        };
        requestAnimationFrame(animateBars);
        if (!host._gkToggleBound) {
          host._gkToggleBound = true;
          host.addEventListener("toggle", () => {
            if (host.open) {
              panel.querySelectorAll(".gka-fill").forEach(el => { el.style.width = "0%"; });
              requestAnimationFrame(() => requestAnimationFrame(animateBars));
            }
          });
        }

        panel.querySelectorAll(".gka-chip").forEach(btn => {
          btn.addEventListener("click", () => {
            activeCat = btn.getAttribute("data-cat") || "الكل";
            render();
          });
        });
        const sel = panel.querySelector(".gka-sort");
        if (sel) {
          sel.addEventListener("change", () => {
            sortMode = sel.value === "asc" ? "asc" : "desc";
            render();
          });
        }
        panel.querySelectorAll(".gka-qbtn").forEach(btn => {
          btn.addEventListener("click", () => {
            const k = btn.getAttribute("data-key");
            const act = btn.getAttribute("data-act");
            if (!k) return;
            const cur = basket[k] || 0;
            basket[k] = act === "inc" ? Math.min(99, cur + 1) : Math.max(0, cur - 1);
            render();
          });
        });
        const clearBtn = panel.querySelector('[data-act="clear-basket"]');
        if (clearBtn) {
          clearBtn.addEventListener("click", () => {
            Object.keys(basket).forEach(k => delete basket[k]);
            render();
          });
        }
        const shareBtn = panel.querySelector('[data-act="share-wa"]');
        if (shareBtn && basketCount > 0) {
          shareBtn.addEventListener("click", () => {
            const msg = (window.GKShare && window.GKShare.basket)
              ? window.GKShare.basket(basketLines, { total: `${basketTotal.toFixed(2)} ج.م`, url: "https://rawad-store.github.io/garak/" })
              : `🛒 قائمة مشتريات من مؤشر أسعار جارك:\n${basketLines.join("\n")}\n\nالإجمالي التقديري: ${basketTotal.toFixed(2)} ج.م\nhttps://rawad-store.github.io/garak/`;
            window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
          });
        }
      }

      render();
    }).catch(() => {
      panel.remove();
    });
  }

  function init() {
    mountScrollUI();
    mountRevealObserver();
    mountRipples();
    mountNetPill();
    mountPricesAnalytics();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
