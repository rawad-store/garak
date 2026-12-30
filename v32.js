/* جارك v3.3 — لمسات تجربة: إشعار تثبيت خفيف بعد دقيقة، عدّاد الأرقام، نبضة المفضلة، سكيلتون، ظل الفلاتر */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var KEY_OFF = "garak_install_off";
  var deferred = null;
  var standalone = false;
  try {
    standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  } catch (e) {}

  /* ---------- 1) تثبيت التطبيق: إشعار خفيف بعد دقيقة من الفتح ---------- */
  var KEY_OFF = "garak_install_off";
  var deferred = null, shown = false, delayDone = false;
  // 60 ثانية بعد الفتح. (gk_install_delay للتجربة السريعة فقط)
  var DELAY_MS = (function () {
    try {
      var m = /[?&]gk_install_delay=(\d+)/.exec(location.search);
      if (m) { var v = parseInt(m[1], 10); if (v >= 1 && v <= 600) return v * 1000; }
    } catch (e) {}
    return 60000;
  })();
  function dismissed() { try { return localStorage.getItem(KEY_OFF) === "1"; } catch (e) { return false; } }
  function isStandalone() {
    try {
      return window.matchMedia("(display-mode: standalone)").matches ||
             window.matchMedia("(display-mode: fullscreen)").matches ||
             navigator.standalone === true;
    } catch (e) { return false; }
  }
  function isIos() {
    var ua = navigator.userAgent || "";
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }
  function killPill() {
    try { localStorage.setItem(KEY_OFF, "1"); } catch (e) {}
    var p = document.getElementById("gk-install-pill");
    if (p) { p.classList.add("is-out"); setTimeout(function () { p.remove(); }, 220); }
  }
  function mountPill() {
    if (isStandalone() || dismissed() || document.getElementById("gk-install-pill")) return;
    var ios = isIos();
    var p = document.createElement("div");
    p.id = "gk-install-pill";
    p.setAttribute("role", "status");
    p.innerHTML =
      '<button type="button" class="gk-ip-main">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>' +
        '<span>' + (ios ? 'ثبّت جارك على شاشتك' : 'ثبّت جارك') + '</span>' +
      '</button>' +
      '<button type="button" class="gk-ip-x" aria-label="إخفاء نهائي">×</button>';
    document.body.appendChild(p);
    p.querySelector(".gk-ip-main").addEventListener("click", async function () {
      if (ios) { showIosHint(); return; }
      if (!deferred) { showIosHint(); return; }
      try {
        deferred.prompt();
        var res = await deferred.userChoice;
        deferred = null;
        if (res && res.outcome === "accepted") killPill();
      } catch (e) {}
    });
    p.querySelector(".gk-ip-x").addEventListener("click", killPill);
    requestAnimationFrame(function () { p.classList.add("is-in"); });
  }
  function showIosHint() {
    var sheet = document.getElementById("gk-ios-hint");
    if (sheet) return;
    sheet = document.createElement("div");
    sheet.id = "gk-ios-hint";
    sheet.innerHTML = '<div class="gk-ih-card"><b>ثبّت جارك على شاشتك</b>' +
      '<p>اضغط زرار المشاركة <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4"/><path d="m8 8 4-4 4 4"/><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/></svg> في سفاري، وبعدها اختار «Add to Home Screen».</p>' +
      '<button type="button" class="gk-ih-ok">تمام</button></div>';
    document.body.appendChild(sheet);
    sheet.addEventListener("click", function (e) { if (e.target === sheet || e.target.closest(".gk-ih-ok")) sheet.remove(); });
  }
  function tryMount() {
    if (shown) return;
    if (isStandalone() || dismissed()) return;
    if (!isIos() && !deferred) return;   // كروم أندرويد: لازم المتصفح يقول إن التثبيت متاح
    shown = true;
    mountPill();
  }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); deferred = e;
    if (delayDone) tryMount();
  });
  window.addEventListener("appinstalled", killPill);

  /* ---------- 2) عدّاد أرقام الهيرو ---------- */
  function countUp(el) {
    if (!el || el.dataset.gkCounted === "1") return;
    var target = parseInt(String(el.textContent).replace(/[^\d]/g, ""), 10);
    if (!target || target < 2) return;
    el.dataset.gkCounted = "1";
    if (reduce) return;
    var start = performance.now(), dur = 900;
    function step(t) {
      var p = Math.min(1, (t - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = String(target);
    }
    el.textContent = "0";
    requestAnimationFrame(step);
  }
  function runCounters() {
    ["hero-stat-listings", "hero-stat-views"].forEach(function (id) {
      countUp(document.getElementById(id));
    });
  }

  /* ---------- 3) سكيلتون أول تحميل ---------- */
  function skeleton() {
    var grid = document.getElementById("listings-grid");
    if (!grid || grid.children.length) return;
    var box = document.createElement("div");
    box.id = "gk-skeleton";
    box.innerHTML = new Array(3).join("") ;
    box.innerHTML = [0, 1, 2].map(function () {
      return '<div class="gk-skel-card"><div class="gk-skel-line w60"></div><div class="gk-skel-line w35"></div><div class="gk-skel-line w90"></div><div class="gk-skel-line w45"></div></div>';
    }).join("");
    grid.appendChild(box);
    var kill = function () { if (box && box.parentNode) box.remove(); };
    setTimeout(kill, 3500);
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () {
        if (grid.querySelector(".listing-card")) { kill(); mo.disconnect(); }
      });
      mo.observe(grid, { childList: true });
    }
  }

  /* ---------- 4) نبضة المفضلة + ظل الفلاتر + تنبيه ---------- */
  document.addEventListener("click", function (e) {
    var fav = e.target.closest && e.target.closest(".btn-fav");
    if (fav) {
      fav.classList.remove("is-pop");
      void fav.offsetWidth;
      fav.classList.add("is-pop");
      setTimeout(function () { fav.classList.remove("is-pop"); }, 420);
    }
    var navBtn = e.target.closest && e.target.closest("#garak-bottom-nav button, body>nav.md\\:hidden .mob-btn, #gk-tiles button");
    if (navBtn) {
      navBtn.classList.remove("is-tap");
      void navBtn.offsetWidth;
      navBtn.classList.add("is-tap");
      setTimeout(function () { navBtn.classList.remove("is-tap"); }, 320);
    }
  }, true);

  function filterShadow() {
    var card = document.getElementById("dir-filter-card");
    if (!card) return;
    var on = window.scrollY > 80;
    card.classList.toggle("is-stuck", on);
  }
  window.addEventListener("scroll", filterShadow, { passive: true });

  function start() {
    skeleton();
    setTimeout(runCounters, 1600);
    setTimeout(runCounters, 4200);
    filterShadow();
    setTimeout(function () { delayDone = true; tryMount(); }, DELAY_MS);
  }
  // السكيلتون فورًا (قبل ما البيانات توصل) — بيشيل نفسه أول ما أول بطاقة تترسم
  skeleton();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(start, 900); });
  else setTimeout(start, 900);
})();
