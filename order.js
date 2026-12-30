/* سلة الطلب على واتساب + تنبيه صاحب المحل + زر الرجوع يغلق صفحة النشاط */
(() => {
  const KEY = "garak_cart_v1";
  let carts = {}, shop = null, panel = null;
  try { carts = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(carts)); } catch (_) {} };

  // السعر الرقمي الصريح فقط يدخل السلة؛ «حسب الطلب» و«من 50» تبقى استفساراً
  function priceOf(raw) {
    const s = String(raw ?? "").trim()
      .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
      .replace(/[,٬](?=\d{3}(\D|$))/g, "").replace("٫", ".");
    const m = s.match(/^(\d+(?:\.\d+)?)\s*(?:جنيها?|ج(?:\.?\s?م)?\.?)?$/);
    return m ? Number(m[1]) : null;
  }
  const keyOf = it => `${it.name}|${it.price}`;
  const money = n => `${Math.round(n * 100) / 100} ج.م`;
  const lines = () => (shop.items || [])
    .map(it => ({ it, qty: carts[shop.id]?.[keyOf(it)] || 0, price: priceOf(it.price) }))
    .filter(x => x.qty && x.price !== null);

  function change(it, delta) {
    const c = carts[shop.id] || (carts[shop.id] = {});
    const k = keyOf(it), q = Math.min(99, Math.max(0, (c[k] || 0) + delta));
    if (q) c[k] = q; else delete c[k];
    save(); paintItems(); paintPanel();
  }

  function stepper(it) {
    const qty = carts[shop.id]?.[keyOf(it)] || 0;
    const el = document.createElement("div");
    el.className = "gk-step";
    const btn = (text, label, delta) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = text; b.setAttribute("aria-label", `${label} ${it.name}`);
      b.dataset.d = delta;
      b.onclick = () => {
        const host = el.parentElement;
        change(it, delta);
        (host.querySelector(`.gk-step [data-d="${delta}"]`) || host.querySelector(".gk-step button"))?.focus();
      };
      return b;
    };
    if (!qty) { const a = btn("+ أضف", "أضف", 1); a.className = "gk-add"; el.append(a); return el; }
    const n = document.createElement("b"); n.textContent = qty; n.setAttribute("aria-live", "polite");
    el.append(btn("−", "أنقص", -1), n, btn("+", "زد", 1));
    return el;
  }

  function paintItems() {
    document.querySelectorAll("#det-items .gk-item").forEach(row => {
      const it = (shop.items || [])[row.dataset.i];
      if (!it || priceOf(it.price) === null || !supportsWhatsApp(shop.phone)) return;
      row.querySelector(".det-item-wa, .gk-step")?.replaceWith(stepper(it));
    });
  }

  function message() {
    const rows = lines(), total = rows.reduce((s, x) => s + x.qty * x.price, 0);
    const delivery = panel.querySelector('[name="gk-way"]:checked').value === "توصيل";
    const address = panel.querySelector("#gk-cart-address").value.trim();
    const note = panel.querySelector("#gk-cart-note").value.trim();
    if (window.GKShare && window.GKShare.cart) {
      return window.GKShare.cart(shop, {
        brand: state.settings.brandName,
        rows: rows.map(x => `${x.qty} × ${x.it.name} = ${money(x.qty * x.price)}`),
        total: money(total),
        method: delivery ? "توصيل" : "من المحل",
        address: delivery ? address : "",
        note
      });
    }
    return [
      `مرحباً، أريد أن أطلب من ${shop.name} عبر ${state.settings.brandName || "جارك"}:`,
      ...rows.map(x => `• ${x.qty} × ${x.it.name} = ${money(x.qty * x.price)}`),
      `الإجمالي التقريبي: ${money(total)}`,
      `طريقة الاستلام: ${delivery ? "توصيل" : "من المحل"}`,
      delivery && address ? `العنوان: ${address}` : "",
      note ? `ملاحظة: ${note}` : ""
    ].filter(Boolean).join("\n");
  }

  function paintPanel() {
    const rows = lines(), show = rows.length > 0 && supportsWhatsApp(shop.phone);
    panel.hidden = !show;
    if (!show) { panel.open = false; return; }
    const count = rows.reduce((s, x) => s + x.qty, 0), total = rows.reduce((s, x) => s + x.qty * x.price, 0);
    panel.querySelector("summary").innerHTML = `<span>راجع طلبك (${count})</span><b>${money(total)}</b>`;
    panel.querySelector("ul").innerHTML = rows.map(x => `<li><span>${x.qty} × ${esc(x.it.name)}</span><b>${money(x.qty * x.price)}</b></li>`).join("");
    const delivery = panel.querySelector('[name="gk-way"]:checked').value === "توصيل";
    panel.querySelector("#gk-cart-address").hidden = !delivery;
    panel.querySelector("#gk-cart-send").href = waLink(shop.phone, message());
  }

  function build() {
    panel = document.createElement("details");
    panel.id = "gk-cart"; panel.hidden = true;
    panel.innerHTML = `<summary></summary><div class="gk-cart-body"><ul></ul>
      <fieldset><legend>طريقة الاستلام</legend>
        <label><input type="radio" name="gk-way" value="استلام" checked> من المحل</label>
        <label><input type="radio" name="gk-way" value="توصيل"> توصيل</label></fieldset>
      <input id="gk-cart-address" type="text" placeholder="العنوان بالتفصيل" aria-label="عنوان التوصيل" hidden>
      <input id="gk-cart-note" type="text" placeholder="ملاحظة للمحل (اختياري)" aria-label="ملاحظة للمحل">
      <p>المحل يؤكد السعر والتوفر وإمكانية التوصيل في رده.</p>
      <a id="gk-cart-send" target="_blank" rel="noopener noreferrer">أرسل الطلب على واتساب</a>
      <button type="button" id="gk-cart-clear">إفراغ الطلب</button></div>`;
    document.querySelector("#modal-detail-card .gk-det-primary-bar").before(panel);
    panel.addEventListener("input", e => { e.target.removeAttribute("aria-invalid"); paintPanel(); });
    panel.querySelector("#gk-cart-clear").onclick = () => { delete carts[shop.id]; save(); renderDetailItems(shop); };
    panel.querySelector("#gk-cart-send").onclick = e => {
      const address = panel.querySelector("#gk-cart-address");
      if (!address.hidden && !address.value.trim()) {
        e.preventDefault();
        address.setAttribute("aria-invalid", "true");
        address.focus();
        showToast("اكتب عنوان التوصيل أولاً");
        return;
      }
      shop.clicks = (Number(shop.clicks) || 0) + 1;
      window.GARAK_CLOUD?.bumpMetric?.(shop.id, "click");
      saveState(); renderDetailStats(shop);
    };
  }

  function ownerTip(l) {
    document.getElementById("gk-owner-tip")?.remove();
    const cloud = window.GARAK_CLOUD;
    if (!(cloud?.enabled && cloud.user && l._owner === cloud.user.id)) return;
    // المشرف مسجَّل مالكاً لأنشطة مستوردة كثيرة؛ لا ننبهه إلا في نشاطه الموثّق
    if (cloud.isAdmin && !l.ownerClaimed) return;
    const noItemPhotos = (l.items || []).some(it => !it.image);
    if (shopPhoto(l) && !noItemPhotos) return;
    const tip = document.createElement("button");
    tip.type = "button"; tip.id = "gk-owner-tip";
    tip.textContent = shopPhoto(l) ? "أضف صوراً لأصنافك لتظهر للزبائن في شبكة صور" : "أضف صورة حقيقية لمحلك ليعرفه الزبائن";
    tip.onclick = () => { closeDetailModal(); switchMode("provider"); };
    document.getElementById("det-items").after(tip);
  }

  window.GARAK_ORDER = {
    priceOf,
    render(l) {
      if (!panel) build();
      if (shop?.id !== l.id) {
        panel.open = false;
        panel.querySelector("#gk-cart-note").value = "";
      }
      shop = l;
      paintItems(); paintPanel(); ownerTip(l);
    }
  };

  // رقم موبايل مصري من 11 رقماً، بالأرقام العربية أو الإنجليزية
  const phoneIn = document.getElementById("deliv-cust-phone");
  phoneIn?.addEventListener("input", () => {
    const d = phoneIn.value.replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace(/[\s()-]/g, "");
    const ok = !d || /^(?:\+?20|0)1[0125]\d{8}$/.test(d);
    phoneIn.setCustomValidity(ok ? "" : "اكتب رقم موبايل من 11 رقماً يبدأ بـ 010 أو 011 أو 012 أو 015");
  });

  // زر الرجوع في الجوال يغلق صفحة النشاط بدل مغادرة التطبيق
  const modal = document.getElementById("modal-detail");
  if (modal) {
    let wasOpen = false, opener = null;
    new MutationObserver(() => {
      const open = !modal.classList.contains("hidden");
      if (open === wasOpen) return;
      wasOpen = open;
      if (open) {
        opener = document.activeElement;
        if (!history.state?.gkDetail) history.pushState({ gkDetail: true }, "");
        document.getElementById("btn-close-detail")?.focus({ preventScroll: true });
      } else {
        if (history.state?.gkDetail) history.back();
        opener?.focus?.({ preventScroll: true });
      }
    }).observe(modal, { attributes: true, attributeFilter: ["class"] });
    addEventListener("popstate", () => { if (!modal.classList.contains("hidden") && !history.state?.gkDetail) closeDetailModal(); });
  }
})();
