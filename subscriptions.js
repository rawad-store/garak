// الفترة المجانية والاشتراكات: إشعار للتجار ولوحة تحكم للمشرف
(async () => {
  const db = window.garakDb; if (!db) return;
  try {
    const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
    if (localStorage.getItem("garak_expire_day") !== todayKey) {
      await db.rpc("expire_plans");
      localStorage.setItem("garak_expire_day", todayKey);
    }
  } catch (e) {}
  const { data: cfg, error } = await db.from("platform_settings").select("*").single();
  if (error || !cfg) return; // لم يُشغَّل ملف SQL بعد
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
  const ar = d => new Date(d + "T12:00:00").toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" });
  const free = new Date(cfg.free_until + "T23:59:59") >= new Date();
  const note = el('<p class="rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 p-3 text-xs font-bold"></p>');
  note.textContent = free
    ? `كل المزايا مجانية حتى ${ar(cfg.free_until)}. بعدها تبقى إضافة نشاطك مجانية، وباقة «مميز» ${cfg.price_featured} ج شهرياً.`
    : `إضافة نشاطك مجانية. باقة «مميز» ${cfg.price_featured} ج شهرياً.`;
  document.getElementById("view-provider")?.prepend(note);

  let panel;
  async function admin() {
    const ok = (await db.rpc("is_admin")).data;
    if (!ok) { panel?.remove(); panel = null; return; }
    if (panel) return;
    panel = el(`<div class="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3 text-xs">
      <h3 class="font-black text-sm">الاشتراكات والفترة المجانية</h3>
      <div class="grid grid-cols-2 gap-2">
        <label>مجاني حتى<input id="sb-free" type="date" class="w-full border rounded-xl p-2"></label>
        <label>سعر المميز شهرياً<input id="sb-price" type="number" min="0" class="w-full border rounded-xl p-2"></label>
      </div>
      <button id="sb-save" type="button" class="w-full rounded-xl bg-zinc-950 text-white p-2 font-bold">حفظ الإعدادات</button>
      <select id="sb-target" aria-label="النشاط أو المندوب" class="w-full border rounded-xl p-2"></select>
      <div class="grid grid-cols-3 gap-2">
        <label>الشهور<input id="sb-months" type="number" min="1" max="24" value="1" class="w-full border rounded-xl p-2"></label>
        <label>المبلغ (0 = منحة)<input id="sb-amount" type="number" min="0" class="w-full border rounded-xl p-2"></label>
        <label>طريقة الدفع<select id="sb-method" class="w-full border rounded-xl p-2"><option>فودافون كاش</option><option>إنستاباي</option><option>نقدي</option><option>منحة</option></select></label>
      </div>
      <button id="sb-add" type="button" class="w-full rounded-xl bg-emerald-700 text-white p-2 font-bold">تفعيل «مميز»</button>
      <p id="sb-total" class="font-black"></p><ul id="sb-list" class="space-y-1"></ul></div>`);
    document.getElementById("view-admin")?.prepend(panel);
    const $ = id => panel.querySelector("#sb-" + id);
    $("free").value = cfg.free_until; $("price").value = $("amount").value = cfg.price_featured;
    const [l, c, s] = await Promise.all([db.from("listings").select("id,data"), db.from("couriers").select("id,name,phone"), db.from("subscriptions").select("*").order("ends")]);
    const who = {};
    (l.data || []).forEach(x => who["listing:" + x.id] = { name: x.data.name || x.id, phone: x.data.whatsapp || x.data.phone });
    (c.data || []).forEach(x => who["courier:" + x.id] = { name: "مندوب: " + x.name, phone: x.phone });
    Object.entries(who).forEach(([k, v]) => $("target").add(new Option(v.name, k)));
    $("total").textContent = "إجمالي المحصّل: " + (s.data || []).reduce((n, x) => n + Number(x.amount), 0) + " ج";
    const last = {}; (s.data || []).forEach(x => last[x.kind + ":" + x.target_id] = x);
    Object.entries(last).forEach(([k, x]) => {
      const w = who[k] || { name: x.target_id }, days = Math.ceil((new Date(x.ends + "T12:00:00") - Date.now()) / 864e5);
      const li = el('<li class="flex justify-between gap-2 border-t pt-1"><span></span></li>');
      li.firstChild.textContent = `${w.name}: ${days < 0 ? "انتهى" : "ينتهي"} ${ar(x.ends)}`;
      let p = String(w.phone || "").replace(/\D/g, ""); if (p.startsWith("0")) p = "2" + p;
      if (days <= 14 && p) {
        const a = el('<a target="_blank" rel="noopener" class="underline font-bold text-emerald-700">تذكير واتساب</a>');
        a.href = `https://wa.me/${p}?text=` + encodeURIComponent(`أهلاً، اشتراك «مميز» في جارك لنشاط ${w.name} ينتهي ${ar(x.ends)}. للتجديد ${cfg.price_featured} ج شهرياً.`);
        li.append(a);
      }
      $("list").append(li);
    });
    const run = async (btn, job) => {
      btn.disabled = true;
      const { error } = await job(); btn.disabled = false;
      if (error) return typeof showToast === "function" && showToast("تعذّر التنفيذ: " + error.message);
      location.reload();
    };
    $("save").onclick = e => run(e.target, () => db.from("platform_settings").update({ free_until: $("free").value, price_featured: Number($("price").value) }).eq("id", true));
    $("add").onclick = e => {
      const [kind, ...id] = $("target").value.split(":");
      run(e.target, () => db.rpc("admin_subscribe", { p_kind: kind, p_id: id.join(":"), p_months: Number($("months").value), p_amount: Number($("amount").value), p_method: $("method").value }));
    };
  }
  let timer; db.auth.onAuthStateChange(() => { clearTimeout(timer); timer = setTimeout(admin, 500); });
})();
