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
    window.switchMode = m => document.startViewTransition(() => plain(m));
  }
  addEventListener("keydown", e => {
    if (e.key === "Escape") [...document.querySelectorAll(".modal-backdrop:not(.hidden)")].pop()?.classList.add("hidden");
  });
})();
