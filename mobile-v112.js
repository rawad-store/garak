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
  const items = [["gk-prices-fold", "📈", "أسعار اليوم"], ["requests-preview-bar", "📣", "نداء البلد"],
    ["gk-flash-section", "⚡", "عروض خاطفة"], ["gk-found-home-strip", "📍", "لقيناها"]].filter(i => $(i[0]));
  if (!hero || !items.length) return;
  const nav = document.createElement("div");
  nav.id = "gk-tiles";
  nav.innerHTML = items.map(([id, ic, t]) => `<button type="button" aria-controls="${id}" aria-expanded="false"><span aria-hidden="true">${ic}</span>${t}</button>`).join("");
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
    t.type = "button"; t.innerHTML = '<span aria-hidden="true">🤖</span>المساعد';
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
