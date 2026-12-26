(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.body.insertAdjacentHTML("afterbegin", '<div class="scroll-progress" aria-hidden="true"></div>');
  // Entrance once per card
  const seen = new Set();
  const enter = () => document.querySelectorAll(".listing-card:not([data-m])").forEach((c, i) => {
    c.dataset.m = 1;
    if (seen.has(c.dataset.id)) return;
    seen.add(c.dataset.id); c.style.setProperty("--i", Math.min(i, 8)); c.classList.add("enter");
    c.addEventListener("animationend", () => c.classList.remove("enter"), { once: true });
  });
  new MutationObserver(enter).observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
  enter();
  addEventListener("pointermove", e => {
    const c = e.target.closest?.(".listing-card"); if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--x", e.clientX - r.left + "px"); c.style.setProperty("--y", e.clientY - r.top + "px");
  }, { passive: true });
  // Smooth section changes
  if (document.startViewTransition && !calm) {
    const plain = window.switchMode;
    window.switchMode = m => {
      try {
        const vt = document.startViewTransition(() => plain(m));
        if (vt && vt.ready && vt.ready.catch) vt.ready.catch(() => {});
        if (vt && vt.finished && vt.finished.catch) vt.finished.catch(() => {});
        return vt;
      } catch (e) {
        return plain(m);
      }
    };
  }
  addEventListener("keydown", e => {
    if (e.key === "Escape") [...document.querySelectorAll(".modal-backdrop:not(.hidden)")].pop()?.classList.add("hidden");
  });
})();
// الهاتف: كل قسم يبدأ من أعلاه عند اختياره من الشريط السفلي
document.addEventListener("click", e => { if (e.target.closest?.(".mob-btn")) scrollTo({ top: 0, behavior: "instant" }); });
// سهولة الوصول: أسماء للأزرار والحقول، وتعريف النوافذ لقارئ الشاشة
(() => {
  const acts = { "btn-ai-send": "إرسال", "garak-live-alert-act": "فتح التنبيه" };
  const name = () => {
    document.querySelectorAll("button:not([aria-label]):not([title])").forEach(b => {
      if (b.textContent.trim()) return;
      const label = acts[b.id] || (/close/.test(b.id) ? "إغلاق" : b.querySelector('[data-lucide="send"],.lucide-send') ? "إرسال" : "");
      if (label) b.setAttribute("aria-label", label);
    });
    document.querySelectorAll("input:not([type=hidden]):not([aria-label]),select:not([aria-label]),textarea:not([aria-label])").forEach(f => {
      if (f.labels?.length) return;
      const text = f.previousElementSibling?.matches("label") ? f.previousElementSibling.textContent : f.placeholder || f.options?.[0]?.text;
      if (text) f.setAttribute("aria-label", text.trim());
    });
  };
  name();
  new MutationObserver(name).observe(document.body, { childList: true, subtree: true });
  document.querySelectorAll('[id^="modal-"].fixed').forEach(m => { m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); });
  // صورة تعذّر تحميلها: خلفية هادئة بدل أيقونة الصورة المكسورة
  const broken = img => img.classList.add("img-failed");
  addEventListener("error", e => { if (e.target.tagName === "IMG" && e.target.id !== "det-img") broken(e.target); }, true);
  addEventListener("load", e => { if (e.target.tagName === "IMG") e.target.classList.remove("img-failed"); }, true);
  document.querySelectorAll("img[src]").forEach(i => { if (i.getAttribute("src") && i.id !== "det-img" && i.complete && !i.naturalWidth) broken(i); });
  // لون شريط المتصفح يتبع الوضع
  const meta = document.querySelector('meta[name="theme-color"]');
  const paint = () => meta && (meta.content = document.documentElement.dataset.theme === "dark" ? "#091321" : "#164A8A");
  paint();
  new MutationObserver(paint).observe(document.documentElement, { attributeFilter: ["data-theme"] });
})();
