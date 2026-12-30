// الفترة المجانية والاشتراكات: إشعار للتجار ولوحة تحكم للمشرف (تصميم SaaS متوازن للهاتف)
(async () => {
  const db = window.garakDb; if (!db) return;
  try {
    const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
    if (localStorage.getItem("garak_expire_day") !== todayKey) {
      const { data: canExpire } = await db.rpc("is_admin");
      if (canExpire) {
        await db.rpc("expire_plans");
        localStorage.setItem("garak_expire_day", todayKey);
      }
    }
  } catch (e) {}
  const { data: cfg, error } = await db.from("platform_settings").select("*").single();
  if (error || !cfg) {
    const sSlot = document.getElementById("panel-subs");
    if (sSlot) sSlot.innerHTML = '<p class="text-xs text-zinc-500 text-center py-6 font-bold">لوحة الاشتراكات غير متاحة حالياً — يرجى المحاولة لاحقاً.</p>';
    return;
  }
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
  const ar = d => new Date(d + "T12:00:00").toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" });
  const free = new Date(cfg.free_until + "T23:59:59") >= new Date();
  const note = el('<p class="rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 p-3 text-xs font-bold"></p>');
  // سعر «مميز» كان متخزّن في مكانين (platform_settings وsettings) وبينهم فرق.
  // بقى المصدر واحد: settings.priceFeatured (المشترك لكل الأجهزة)، وplatform_settings احتياطي.
  const sharedPf = (typeof state !== "undefined" && state && state.settings && state.settings.priceFeatured != null)
    ? Number(state.settings.priceFeatured) : NaN;
  const pf = !isNaN(sharedPf) ? sharedPf : (Number(cfg.price_featured) || 0);
  const pfLabel = pf > 0 ? `${pf} ج شهرياً` : "تُحدّد لاحقاً من الإدارة";
  note.textContent = free
    ? `كل المزايا مجانية حتى ${ar(cfg.free_until)}. بعدها تبقى إضافة نشاطك مجانية، وباقة «مميز» ${pfLabel}.`
    : `إضافة نشاطك مجانية. باقة «مميز» ${pfLabel}.`;
  document.getElementById("view-provider")?.prepend(note);

  let panel;
  async function admin() {
    const ok = (await db.rpc("is_admin")).data;
    if (!ok) {
      panel?.remove(); panel = null;
      const sSlot = document.getElementById("panel-subs");
      if (sSlot) sSlot.innerHTML = '<p class="text-xs text-zinc-500 text-center py-6 font-bold">هذه اللوحة مخصّصة لحساب المشرف فقط.</p>';
      return;
    }
    if (panel) return;
    const inpCss = "width:100%;height:40px;border:1px solid #CBD5E1;border-radius:12px;padding:0 12px;font-size:13px;font-weight:700;background:#F8FAFC;color:#0F2342;box-sizing:border-box";
    const lblCss = "display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:800;color:#475569";
    panel = el(`<div id="garak-subs-card" class="bg-white rounded-3xl border border-zinc-200 shadow-sm text-xs" style="padding:16px;display:flex;flex-direction:column;gap:14px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <div style="display:flex;align-items:center;gap:8px">
          <span style="width:30px;height:30px;border-radius:10px;background:#FFF3D6;color:#92400E;display:inline-flex;align-items:center;justify-content:center"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8l4 4 5-7 5 7 4-4-2 11H5L3 8z"/></svg></span>
          <div>
            <h3 style="font-size:14px;font-weight:900;color:#0F2342;margin:0;line-height:1.3">الاشتراكات والفترة المجانية</h3>
            <p style="font-size:11px;font-weight:600;color:#64748B;margin:0">تحكم كامل في السعر والمدة والمنح</p>
          </div>
        </div>
        <span id="sb-total-pill" style="padding:4px 10px;border-radius:999px;background:#ECFDF5;border:1px solid #A7F3D0;color:#065F46;font-size:11px;font-weight:900;white-space:nowrap">0 ج</span>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <label style="${lblCss}">مجاني حتى<input id="sb-free" type="date" style="${inpCss}"></label>
        <label style="${lblCss}">سعر المميز شهرياً (ج)<input id="sb-price" type="number" min="0" style="${inpCss}"></label>
      </div>
      <button id="sb-save" type="button" style="width:100%;height:42px;border-radius:12px;background:#0F2342;color:#F6B21B;font-weight:900;font-size:13px;cursor:pointer;border:0;box-shadow:0 2px 6px rgba(15,35,66,.15)">حفظ إعدادات الفترة والسعر</button>

      <div style="border-top:1px dashed #CBD5E1;padding-top:12px;display:flex;flex-direction:column;gap:10px">
        <label style="${lblCss}">النشاط أو المندوب
          <select id="sb-target" aria-label="النشاط أو المندوب" style="${inpCss};padding-inline-end:26px"></select>
        </label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label style="${lblCss}">الشهور<input id="sb-months" type="number" min="1" max="24" value="1" style="${inpCss};text-align:center"></label>
          <label style="${lblCss}">المبلغ (0 = منحة)<input id="sb-amount" type="number" min="0" style="${inpCss};text-align:center"></label>
        </div>
        <label style="${lblCss}">طريقة الدفع<select id="sb-method" style="${inpCss};padding-inline:12px 28px"><option>فودافون كاش</option><option>إنستاباي</option><option>نقدي</option><option>منحة</option></select></label>
        <button id="sb-add" type="button" style="width:100%;height:42px;border-radius:12px;background:#047857;color:#FFFFFF;font-weight:900;font-size:13px;cursor:pointer;border:0;box-shadow:0 2px 8px rgba(4,120,87,.22)">✓ تفعيل باقة «مميز»</button>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;font-weight:900;color:#0F2342;border-top:1px solid #F1F5F9;padding-top:8px">
        <span id="sb-total" style="font-size:12px"></span>
      </div>
      <ul id="sb-list" style="display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none"></ul>
    </div>`);
    const subsSlot = document.getElementById("panel-subs");
    if (subsSlot) {
      subsSlot.innerHTML = "";
      panel.classList.remove("rounded-3xl", "border", "border-zinc-200", "shadow-sm");
      panel.style.padding = "0";
      subsSlot.appendChild(panel);
    } else {
      document.getElementById("view-admin")?.appendChild(panel);
    }
    const $ = id => panel.querySelector("#sb-" + id);
    $("free").value = cfg.free_until; $("price").value = $("amount").value = pf;
    const [l, c, s] = await Promise.all([db.from("listings").select("id,data"), db.from("couriers").select("id,name,phone"), db.from("subscriptions").select("*").order("ends")]);
    const who = {};
    (l.data || []).forEach(x => who["listing:" + x.id] = { name: x.data.name || x.id, phone: x.data.whatsapp || x.data.phone });
    (c.data || []).forEach(x => who["courier:" + x.id] = { name: "مندوب: " + x.name, phone: x.phone });
    Object.entries(who).forEach(([k, v]) => $("target").add(new Option(v.name, k)));
    const totalSum = (s.data || []).reduce((n, x) => n + Number(x.amount), 0);
    $("total").textContent = "إجمالي المحصّل: " + totalSum + " ج";
    $("total-pill").textContent = totalSum + " ج";
    const last = {}; (s.data || []).forEach(x => last[x.kind + ":" + x.target_id] = x);
    Object.entries(last).forEach(([k, x]) => {
      const w = who[k] || { name: x.target_id }, days = Math.ceil((new Date(x.ends + "T12:00:00") - Date.now()) / 864e5);
      const li = el('<li style="display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid #F1F5F9;padding-top:6px;font-size:11.5px"><span></span></li>');
      li.firstChild.textContent = `${w.name}: ${days < 0 ? "انتهى" : "ينتهي"} ${ar(x.ends)}`;
      const _am = { "٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9" };
      let p = String(w.phone || "").replace(/[٠-٩]/g, d => _am[d]).replace(/\D/g, "");
      if (p.startsWith("0020")) p = p.slice(3);
      else if (p.startsWith("20") && p.length === 12) p = "0" + p.slice(2);
      p = /^01[0125]\d{8}$/.test(p) ? "2" + p : "";
      if (days <= 14 && p) {
        const a = el('<a target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:800;color:#047857;white-space:nowrap">تذكير واتساب</a>');
        const _priceTxt = pf > 0 ? `${pf} ج.م/شهر` : "يُحدَّد لاحقاً";
        const _ren = (window.GKShare && window.GKShare.renewal)
          ? window.GKShare.renewal({ name: w.name, ends: ar(x.ends), price: _priceTxt })
          : `أهلاً، اشتراك «مميز» في جارك لنشاط ${w.name} ينتهي ${ar(x.ends)}. للتجديد ${pf > 0 ? pf + " ج شهرياً" : "يُحدَّد لاحقاً"}.`;
        a.href = `https://wa.me/${p}?text=` + encodeURIComponent(_ren);
        li.append(a);
      }
      $("list").append(li);
    });
    const run = async (btn, job) => {
      btn.disabled = true; btn.style.opacity = ".65";
      const { error } = await job(); btn.disabled = false; btn.style.opacity = "1";
      if (error) return typeof showToast === "function" && showToast("تعذّر التنفيذ: " + error.message);
      location.reload();
    };
    $("save").onclick = e => {
      const freeUntil = $("free").value;
      const priceVal = Number($("price").value);
      if (!freeUntil || isNaN(priceVal) || priceVal < 0) return typeof showToast === "function" && showToast("تحقق من تاريخ النهاية والسعر");
      run(e.target, async () => {
        const r = await db.from("platform_settings").update({ free_until: freeUntil, price_featured: priceVal }).eq("id", true);
        if (r.error) return r;
        // نحدّث السعر المشترك كمان عشان كل الأجهزة تشوف نفس الرقم
        try {
          if (typeof state !== "undefined" && state) {
            state.settings = { ...(state.settings || {}), priceFeatured: priceVal };
            if (typeof saveState === "function") saveState();
            if (typeof applySiteSettings === "function") applySiteSettings();
            if (window.GARAK_CLOUD?.saveSettings) await window.GARAK_CLOUD.saveSettings();
          }
        } catch (err) {}
        return { error: null };
      });
    };
    $("add").onclick = e => {
      const raw = $("target").value || "";
      if (!raw.includes(":")) return typeof showToast === "function" && showToast("اختر نشاطاً أو مندوباً أولاً");
      const months = Number($("months").value);
      const amount = Number($("amount").value);
      if (isNaN(months) || months < 1 || months > 24 || isNaN(amount) || amount < 0) return typeof showToast === "function" && showToast("تحقق من عدد الشهور والمبلغ");
      const [kind, ...id] = raw.split(":");
      run(e.target, () => db.rpc("admin_subscribe", { p_kind: kind, p_id: id.join(":"), p_months: months, p_amount: amount, p_method: $("method").value }));
    };
  }
  let timer; db.auth.onAuthStateChange(() => { clearTimeout(timer); timer = setTimeout(admin, 500); });
})();
