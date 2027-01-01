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
  b.innerHTML = '<svg class="gk-ft-pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg><span class="gk-ft-lbl"></span><svg class="gk-ft-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  card.prepend(b);
  let open = false;
  const paint = () => {
    panel.classList.toggle("gk-away", !open);
    b.setAttribute("aria-expanded", open);
    b.classList.toggle("is-open", open);
    const lbl = b.querySelector(".gk-ft-lbl");
    if (lbl) lbl.textContent = `${sel.selectedOptions[0]?.textContent.trim() || "كل القرى"} — ${open ? "إخفاء الفلاتر" : "فلترة وترتيب"}`;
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
  // v226: زر «سجّل كمندوب» الرئيسي بقى أساسي (أصفر) جنب «اطلب توصيل الآن» — ما نخفيش غير الأزرار المكرّرة التانية
  hero.querySelectorAll("button").forEach(b => { if (b.textContent.includes("كمندوب") && b.id !== "btn-deliv-tab-courier") b.classList.add("gk-away"); });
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

/* v126 (v3.5.19): اتشالت لمبات الاختصارات من هنا — بقت في growth.js مع أعداد حقيقية */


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
