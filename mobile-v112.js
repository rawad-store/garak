(() => {
  const body = document.getElementById("tbody-listings");
  const bar = document.getElementById("adm-listings-toolbar");
  if (!body || !bar) return;
  const open = new Set();
  const heads = [...document.querySelectorAll("#tbl-listings th")];
  const labels = heads.map(h => h.textContent.replace("↕", "").trim());

  bar.insertAdjacentHTML("beforeend", `<div id="adm-sortbar"><select aria-label="ترتيب حسب">${
    heads.filter(h => h.dataset.key).map(h => `<option value="${h.dataset.key}">ترتيب: ${h.textContent.replace("↕", "")}</option>`).join("")
  }</select><button type="button"></button></div>`);
  const sel = bar.querySelector("#adm-sortbar select"), dir = bar.querySelector("#adm-sortbar button");
  const sync = () => { sel.value = admSort.key; dir.textContent = admSort.dir === "asc" ? "↑ تصاعدي" : "↓ تنازلي"; };
  const sortBy = k => { heads.find(h => h.dataset.key === k).click(); sync(); };
  sel.onchange = () => sortBy(sel.value);
  dir.onclick = () => sortBy(admSort.key);

  function decorate() {
    const rows = [...body.rows];
    const max = i => Math.max(1, ...rows.map(r => Number(r.cells[i].textContent) || 0));
    const m = { 3: max(3), 4: max(4) };
    rows.forEach(r => {
      const id = r.querySelector("[data-id]")?.dataset.id;
      [...r.cells].forEach((c, i) => c.dataset.label = labels[i]);
      for (const i of [3, 4]) r.cells[i].style.setProperty("--p", (Number(r.cells[i].textContent) || 0) / m[i] * 100 + "%");
      const b = document.createElement("button");
      b.type = "button"; b.className = "adm-more"; b.textContent = r.cells[0].textContent;
      r.cells[0].replaceChildren(b);
      const set = v => { r.classList.toggle("open", v); b.setAttribute("aria-expanded", v); };
      set(open.has(id));
      b.onclick = () => { open.has(id) ? open.delete(id) : open.add(id); set(open.has(id)); };
    });
    sync();
  }
  new MutationObserver(decorate).observe(body, { childList: true });
  decorate();
  new MutationObserver(() => { if (chartVillages) renderAdmin(); })
    .observe(document.documentElement, { attributeFilter: ["data-theme"] });
})();

/* v113: الرئيسية على الهاتف — اختصارات بدل الأقسام المتراكمة، وفلاتر قابلة للطي */
(() => {
  if (!matchMedia("(max-width:767px)").matches) return;
  const $ = id => document.getElementById(id);
  const hero = document.querySelector("#view-directory .hero-surface");
  const ICONS = {
    "trending-up": '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
    "megaphone": '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    "zap": '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    "map-pin": '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    "sparkles": '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>'
  };
  const icon = (name) => `<svg class="gk-tile-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
  const items = [["gk-prices-fold", "trending-up", "أسعار اليوم"], ["requests-preview-bar", "megaphone", "مين عنده؟"],
    ["gk-flash-section", "zap", "عروض خاطفة"], ["gk-found-home-strip", "map-pin", "لقيناها"]].filter(i => $(i[0]));
  if (!hero || !items.length) return;
  const nav = document.createElement("div");
  nav.id = "gk-tiles";
  nav.innerHTML = items.map(([id, ic, t]) => `<button type="button" aria-controls="${id}" aria-expanded="false">${icon(ic)}<span class="gk-tile-lbl">${t}</span></button>`).join("");
  hero.after(nav);
  const show = id => items.forEach(([k], i) => {
    const on = k === id;
    $(k).classList.toggle("gk-away", !on);
    nav.children[i].setAttribute("aria-expanded", on);
  });
  let last = nav;
  items.forEach(([id], i) => {
    const el = $(id);
    last.after(el); last = el;
    nav.children[i].onclick = () => {
      const on = el.classList.contains("gk-away");
      show(on ? id : null);
      if (el.tagName === "DETAILS") el.open = on;
    };
  });
  show(null);
  // شريط الأسعار المتحرك يفتح القسم مباشرة
  const fold = $("gk-prices-fold");
  fold?.addEventListener("toggle", () => { if (fold.open) show(fold.id); });

  const card = $("dir-filter-card"), sel = $("dir-village-filter");
  if (!card || !sel) return;
  const panel = card.firstElementChild;
  const b = document.createElement("button");
  b.type = "button"; b.id = "gk-filter-toggle";
  card.prepend(b);
  let open = false;
  const paint = () => {
    panel.classList.toggle("gk-away", !open);
    b.setAttribute("aria-expanded", open);
    b.textContent = `📍 ${sel.selectedOptions[0]?.textContent.trim() || "كل القرى"} — ${open ? "إخفاء الفلاتر ⌃" : "فلترة وترتيب ⌄"}`;
  };
  b.onclick = () => { open = !open; paint(); };
  sel.addEventListener("change", paint);
  new MutationObserver(paint).observe(sel, { childList: true });
  paint();
})();

/* v115: المساعد يصبح اختصاراً خامساً، والأسعار بتبويبين */
(() => {
  if (!matchMedia("(max-width:767px)").matches) return;
  const tiles = document.getElementById("gk-tiles"), ai = document.getElementById("btn-open-ai-concierge-mob");
  if (tiles && ai) {
    const t = document.createElement("button");
    t.type = "button"; t.innerHTML = '<svg class="gk-tile-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"></path></svg><span class="gk-tile-lbl">المساعد</span>';
    t.onclick = () => ai.click();
    tiles.append(t);
    ai.parentElement.classList.add("gk-away"); // زر الفيديو مكرر في رأس الصفحة
  }
  const fold = document.getElementById("gk-prices-fold");
  if (!fold) return;
  const seg = document.createElement("div");
  seg.id = "gk-seg";
  seg.innerHTML = '<button type="button">أسعار اليوم</button><button type="button">المقارنة والسلة</button>';
  fold.querySelector("summary").after(seg);
  const pick = n => {
    fold.dataset.tab = n;
    [...seg.children].forEach((b, i) => b.setAttribute("aria-pressed", i === n));
  };
  [...seg.children].forEach((b, i) => b.onclick = () => pick(i));
  pick(0);
})();

/* v116: في «أضف نشاطك» يأتي الدخول والتسجيل أولاً، ثم العروض والمشاركة */
(() => {
  const v = document.getElementById("view-provider");
  if (!v || !matchMedia("(max-width:767px)").matches) return;
  ["gk-flash-form-wrap", "prov-smart-share"].forEach(id => {
    const e = document.getElementById(id);
    if (e?.parentElement === v) v.append(e);
  });
})();

/* v123: التوصيل على الهاتف — لافتة مختصرة، ثم التبويبات، والإرشادات في الأسفل */
(() => {
  const v = document.getElementById("view-delivery");
  if (!v || !matchMedia("(max-width:767px)").matches) return;
  const tabs = document.getElementById("deliv-subtabs"), safety = v.querySelector(":scope > .gk-dlv-safety");
  const hero = [...v.children].find(e => e.classList.contains("rounded-3xl") && e.querySelector("h2,h1"));
  if (!hero || !tabs) return;
  hero.classList.add("gk-dsign");
  hero.after(tabs);
  if (safety) v.append(safety);
  hero.querySelectorAll("button").forEach(b => { if (b.textContent.includes("كمندوب")) b.classList.add("gk-away"); }); // مكرر في تبويب «سجّل»
})();

/* v124: صورة رمزية بنوع المركبة على بطاقة المندوب */
(() => {
  const g = document.getElementById("couriers-grid");
  if (!g) return;
  const icons = [["توك", "🛺"], ["سيارة", "🚗"], ["تروسكل", "🚚"]];
  const paint = () => g.querySelectorAll(".gk-cour-card").forEach(c => {
    const t = c.querySelector(".gk-cour-meta .gk-cour-chip")?.textContent || "";
    c.querySelector(".gk-cour-head").dataset.ic = (icons.find(i => t.includes(i[0])) || [0, "🏍️"])[1];
  });
  new MutationObserver(paint).observe(g, { childList: true });
  paint();
})();

/* v126: تحديث لمبات الضوء النابضة والعدادات الحية على أزرار #gk-tiles */
(() => {
  const nav = document.getElementById("gk-tiles");
  if (!nav) return;

  function setLamp(btn, cls, count, isDotOnly) {
    if (!btn) return;
    btn.classList.remove("has-live-flash", "has-live-req", "has-live-found", "has-live-prices", "has-live-ai");
    let lamp = btn.querySelector(".gk-tile-lamp");
    if (!count && !isDotOnly) {
      if (lamp) lamp.remove();
      return;
    }
    btn.classList.add(cls);
    if (!lamp) {
      lamp = document.createElement("span");
      lamp.className = "gk-tile-lamp";
      lamp.setAttribute("aria-hidden", "true");
      btn.appendChild(lamp);
    }
    if (isDotOnly) {
      lamp.classList.add("is-dot");
      lamp.textContent = "";
    } else {
      lamp.classList.remove("is-dot");
      lamp.textContent = count > 99 ? "99+" : String(count);
    }
  }

  function countFlash() {
    try {
      const el = document.getElementById("garak-flash-deals") || document.getElementById("flash-deals-strip");
      if (!el) return 0;
      const cards = el.querySelectorAll("[data-flash-id], .gk-flash-card, .flash-card");
      if (cards.length) return cards.length;
      const m = (el.textContent || "").match(/\((\d+)\)/);
      return m ? Number(m[1]) || 0 : 0;
    } catch { return 0; }
  }

  function countFound() {
    try {
      const el = document.getElementById("garak-found-strip") || document.getElementById("found-strip");
      if (!el) return 0;
      const cards = el.querySelectorAll("[data-found-id], .gk-found-item");
      if (cards.length) return cards.length;
      const m = (el.textContent || "").match(/\((\d+)\)/);
      return m ? Number(m[1]) || 0 : 0;
    } catch { return 0; }
  }

  function countOpenReq() {
    try {
      if (typeof state !== "undefined" && state && Array.isArray(state.requests)) {
        return state.requests.filter(r => r && r.status !== "closed").length;
      }
      const b = document.getElementById("open-requests-badge");
      return b ? (Number(b.textContent) || 0) : 0;
    } catch { return 0; }
  }

  function hasLivePrices() {
    try {
      const hasOfficial = typeof officialPrices !== "undefined" && officialPrices && Object.keys(officialPrices).length > 0;
      const hasLocal = typeof state !== "undefined" && state && Array.isArray(state.dailyPrices) && state.dailyPrices.some(p => p && p.price > 0);
      return hasOfficial || hasLocal;
    } catch { return false; }
  }

  function syncLamps() {
    const btns = [...nav.querySelectorAll("button")];
    btns.forEach(btn => {
      const t = (btn.textContent || "").trim();
      if (t.includes("عروض")) {
        setLamp(btn, "has-live-flash", countFlash(), false);
      } else if (t.includes("نداء")) {
        setLamp(btn, "has-live-req", countOpenReq(), false);
      } else if (t.includes("لقيناها")) {
        setLamp(btn, "has-live-found", countFound(), false);
      } else if (t.includes("أسعار")) {
        setLamp(btn, "has-live-prices", hasLivePrices() ? 1 : 0, true);
      } else if (t.includes("المساعد")) {
        setLamp(btn, "has-live-ai", 1, true);
      }
    });
  }

  syncLamps();
  setInterval(syncLamps, 2000);
})();

/* v148: تحديث لمبات التنبيه المضيئة على أزرار التنقل (موبايل + ديسكتوب) */
(function initNavLiveDots() {
  function setDot(mode, color, show) {
    document.querySelectorAll(`button[data-mode="${mode}"]`).forEach(btn => {
      let dot = btn.querySelector(".gk-nav-dot");
      if (show) {
        btn.setAttribute("data-live", color);
        if (!dot) {
          dot = document.createElement("span");
          dot.className = `gk-nav-dot is-${color}`;
          dot.setAttribute("aria-hidden", "true");
          btn.appendChild(dot);
        } else {
          dot.className = `gk-nav-dot is-${color}`;
        }
      } else {
        btn.removeAttribute("data-live");
        if (dot) dot.remove();
      }
    });
  }
  function refreshNavDots() {
    try {
      const openReqs = (typeof state !== "undefined" && Array.isArray(state.requests))
        ? state.requests.filter(r => r && r.status !== "closed").length
        : 0;
      const onlineCours = (typeof couriersData !== "undefined" && Array.isArray(couriersData))
        ? couriersData.filter(c => c && c.approved && c.available).length
        : 0;
      const isAdm = !!(window.GARAK_CLOUD?.isAdmin || (typeof isAdmin === "function" && isAdmin()));
      const pendTotal = (isAdm && typeof getLiveAdminPending === "function")
        ? (getLiveAdminPending().total || 0)
        : 0;
      let activeFlash = 0;
      try {
        const raw = JSON.parse(localStorage.getItem("garak_flash_deals_v1") || "[]");
        if (Array.isArray(raw)) activeFlash = raw.filter(d => d && Number(d.expiresAt) > Date.now()).length;
      } catch (_) {}

      setDot("requests", "amber", openReqs > 0);
      setDot("delivery", "green", onlineCours > 0);
      setDot("admin", "red", pendTotal > 0);
      setDot("directory", "gold", activeFlash > 0);
    } catch (_) {}
  }
  refreshNavDots();
  setInterval(refreshNavDots, 3000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshNavDots(); });
  document.addEventListener("click", () => setTimeout(refreshNavDots, 150), { passive: true });
})();
