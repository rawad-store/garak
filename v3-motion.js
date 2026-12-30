/* جارك v3 — حركة خفيفة: ظهور تدريجي للبطاقات والأقسام + ترقيم البطاقات للتتابع */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function numberCards() {
    var grid = document.getElementById("listings-grid");
    if (!grid) return;
    Array.prototype.forEach.call(grid.children, function (el, i) {
      if (!el.style.getPropertyValue("--i")) el.style.setProperty("--i", String(Math.min(i, 12)));
    });
  }

  function observeSections() {
    if (reduce || !("IntersectionObserver" in window)) return;
    var targets = document.querySelectorAll("main section > div.gk-prices-fold, #requests-preview-bar, #gk-reels-section, .gk-section-head");
    if (!targets.length) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    Array.prototype.forEach.call(targets, function (t) {
      if (!t.classList.contains("is-in")) { t.classList.add("gk-reveal"); io.observe(t); }
    });
  }

  function tick() { numberCards(); }
  document.addEventListener("DOMContentLoaded", function () {
    tick(); observeSections();
    setTimeout(tick, 1300); setTimeout(tick, 4200);
  });
  window.addEventListener("garak:rendered", tick);
})();
