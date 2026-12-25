// الفترة المجانية والاشتراكات: إشعار للتجار ولوحة تحكم للمشرف (تحديث موضعي + توقيت القاهرة + دعم الوضع الليلي)
(async () => {
  const db = window.garakDb; if (!db) return;

  const cairoTodayKey = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
  const normalizeWaPhone = (raw) => {
    let p = String(raw || "").replace(/\D/g, "");
    if (!p) return "";
    if (p.startsWith("0020")) p = p.slice(2);
    else if (p.startsWith("0") && p.length === 11) p = "2" + p;
    else if (/^1[0125]\d{8}$/.test(p)) p = "20" + p;
    return p;
  };
  const toast = (msg) => {
    if (typeof window.showToast === "function") window.showToast(msg);
  };
  const ar = d => {
    if (!d) return "";
    const parsed = new Date(d + "T12:00:00+02:00");
    return isNaN(parsed.getTime()) ? d : parsed.toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Cairo" });
  };
  const isFreeUntil = (d) => !!d && String(d).slice(0, 10) >= cairoTodayKey();
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };

  try {
    const todayKey = cairoTodayKey();
    if (localStorage.getItem("garak_expire_day") !== todayKey) {
      const { data: canExpire } = await db.rpc("is_admin");
      if (canExpire) {
        await db.rpc("expire_plans");
        localStorage.setItem("garak_expire_day", todayKey);
      }
    }
  } catch (e) {}

  let { data: cfg, error } = await db.from("platform_settings").select("*").single();
  if (error || !cfg) {
    const sSlot = document.getElementById("panel-subs");
    if (sSlot) sSlot.innerHTML = '<p class="text-xs text-zinc-500 text-center py-6 font-bold">لوحة الاشتراكات غير مفعّلة بعد — تأكد من تشغيل ملف subscriptions-setup.sql في Supabase.</p>';
    return;
  }

  let providerNoteEl = null;
  function renderProviderNote(currentCfg) {
    const free = isFreeUntil(currentCfg.free_until);
    const pf = Number(currentCfg.price_featured) || 0;
    const pfLabel = pf > 0 ? `${pf} ج شهرياً` : "تُحدّد لاحقاً من الإدارة";
    const text = free
      ? `كل المزايا مجانية حتى ${ar(currentCfg.free_until)}. بعدها تبقى إضافة نشاطك مجانية، وباقة «مميز» ${pfLabel}.`
      : `إضافة نشاطك مجانية. باقة «مميز» ${pfLabel}.`;
    if (!providerNoteEl) {
      providerNoteEl = el('<p class="rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 p-3 text-xs font-bold"></p>');
      document.getElementById("view-provider")?.prepend(providerNoteEl);
    }
    providerNoteEl.textContent = text;
  }
  renderProviderNote(cfg);

  let panel;
  async function loadSubscriptionsData() {
    if (!panel) return;
    const $ = id => panel.querySelector("#sb-" + id);
    const [cfgRes, l, c, s] = await Promise.all([
      db.from("platform_settings").select("*").single(),
      db.from("listings").select("id,data"),
      db.from("couriers").select("id,name,phone"),
      db.from("subscriptions").select("*").order("ends")
    ]);
    if (cfgRes && cfgRes.data) {
      cfg = cfgRes.data;
      renderProviderNote(cfg);
    }
    $("free").value = cfg.free_until || "";
    $("price").value = $("amount").value = cfg.price_featured ?? 0;

    const prevTarget = $("target").value;
    $("target").innerHTML = "";
    const who = {};
    (l.data || []).forEach(x => {
      const d = x.data || {};
      who["listing:" + x.id] = { name: d.name || x.id, phone: d.whatsapp || d.phone };
    });
    (c.data || []).forEach(x => {
      who["courier:" + x.id] = { name: "مندوب: " + (x.name || x.id), phone: x.phone };
    });
    const entries = Object.entries(who).sort((a, b) => a[1].name.localeCompare(b[1].name, "ar"));
    if (!entries.length) {
      $("target").add(new Option("لا توجد أنشطة أو مندوبين", ""));
    } else {
      entries.forEach(([k, v]) => $("target").add(new Option(v.name, k)));
      if (prevTarget && who[prevTarget]) $("target").value = prevTarget;
    }

    const totalSum = (s.data || []).reduce((n, x) => n + (Number(x.amount) || 0), 0);
    $("total").textContent = "إجمالي المحصّل: " + totalSum.toLocaleString("ar-EG") + " ج";
    $("total-pill").textContent = totalSum.toLocaleString("ar-EG") + " ج";

    const listEl = $("list");
    listEl.innerHTML = "";
    const last = {};
    (s.data || []).forEach(x => last[x.kind + ":" + x.target_id] = x);
    const activeEntries = Object.entries(last);
    if (!activeEntries.length) {
      const empty = el('<li class="sb-empty">لا توجد اشتراكات مسجّلة حتى الآن.</li>');
      listEl.append(empty);
      return;
    }
    const todayMs = new Date(cairoTodayKey() + "T12:00:00+02:00").getTime();
    activeEntries.sort((a, b) => String(a[1].ends).localeCompare(String(b[1].ends)));
    activeEntries.forEach(([k, x]) => {
      const w = who[k] || { name: x.target_id };
      const endsMs = new Date(x.ends + "T12:00:00+02:00").getTime();
      const days = Math.ceil((endsMs - todayMs) / 864e5);
      const li = el('<li class="sb-row"><span></span></li>');
      const statusDot = days < 0 ? "🔴" : days <= 7 ? "🟠" : days <= 14 ? "🟡" : "🟢";
      li.firstChild.textContent = `${statusDot} ${w.name}: ${days < 0 ? "انتهى" : "ينتهي"} ${ar(x.ends)}${days >= 0 ? ` (${days} يوم)` : ""}`;
      const p = normalizeWaPhone(w.phone);
      if (days <= 14 && p) {
        const a = el('<a target="_blank" rel="noopener noreferrer" class="sb-wa-link">تذكير واتساب</a>');
        a.href = `https://wa.me/${p}?text=` + encodeURIComponent(`أهلاً، اشتراك «مميز» في جارك لنشاط ${w.name} ${days < 0 ? "انتهى" : "ينتهي"} ${ar(x.ends)}. للتجديد ${cfg.price_featured} ج شهرياً.`);
        li.append(a);
      }
      listEl.append(li);
    });
  }

  async function admin() {
    const ok = (await db.rpc("is_admin")).data;
    if (!ok) {
      panel?.remove(); panel = null;
      const sSlot = document.getElementById("panel-subs");
      if (sSlot) sSlot.innerHTML = '<p class="text-xs text-zinc-500 text-center py-6 font-bold">هذه اللوحة مخصّصة لحساب المشرف فقط.</p>';
      return;
    }
    if (panel) {
      await loadSubscriptionsData();
      return;
    }
    panel = el(`<div id="garak-subs-card" class="sb-card text-xs">
      <div class="sb-head">
        <div class="sb-head-main">
          <span class="sb-crown" aria-hidden="true">👑</span>
          <div>
            <h3 class="sb-title">الاشتراكات والفترة المجانية</h3>
            <p class="sb-sub">تحكم كامل في السعر والمدة والمنح بتحديث فوري</p>
          </div>
        </div>
        <span id="sb-total-pill" class="sb-pill">0 ج</span>
      </div>

      <div class="sb-grid">
        <label class="sb-label">مجاني حتى<input id="sb-free" type="date" class="sb-input"></label>
        <label class="sb-label">سعر المميز شهرياً (ج)<input id="sb-price" type="number" min="0" class="sb-input"></label>
      </div>
      <button id="sb-save" type="button" class="sb-btn sb-btn-primary">حفظ إعدادات الفترة والسعر</button>

      <div class="sb-section">
        <label class="sb-label">النشاط أو المندوب
          <select id="sb-target" aria-label="النشاط أو المندوب" class="sb-input"></select>
        </label>
        <div class="sb-grid">
          <label class="sb-label">الشهور<input id="sb-months" type="number" min="1" max="24" value="1" class="sb-input sb-center"></label>
          <label class="sb-label">المبلغ (0 = منحة)<input id="sb-amount" type="number" min="0" class="sb-input sb-center"></label>
        </div>
        <label class="sb-label">طريقة الدفع<select id="sb-method" class="sb-input"><option>فودافون كاش</option><option>إنستاباي</option><option>نقدي</option><option>منحة</option></select></label>
        <button id="sb-add" type="button" class="sb-btn sb-btn-success">✓ تفعيل باقة «مميز»</button>
      </div>

      <div class="sb-footer">
        <span id="sb-total"></span>
      </div>
      <ul id="sb-list" class="sb-list"></ul>
    </div>`);

    const subsSlot = document.getElementById("panel-subs");
    if (subsSlot) {
      subsSlot.innerHTML = "";
      panel.classList.add("sb-embedded");
      subsSlot.appendChild(panel);
    } else {
      document.getElementById("view-admin")?.appendChild(panel);
    }

    const $ = id => panel.querySelector("#sb-" + id);
    await loadSubscriptionsData();

    const run = async (btn, successMsg, job) => {
      btn.disabled = true; btn.style.opacity = ".65";
      const { error: jobErr } = await job();
      btn.disabled = false; btn.style.opacity = "1";
      if (jobErr) return toast("تعذّر التنفيذ: " + jobErr.message);
      await loadSubscriptionsData();
      toast(successMsg);
    };

    $("save").onclick = e => {
      const freeUntil = $("free").value;
      const priceVal = Number($("price").value);
      if (!freeUntil || isNaN(priceVal) || priceVal < 0) return toast("تحقق من تاريخ النهاية والسعر");
      run(e.currentTarget, "✓ تم حفظ إعدادات الفترة والسعر بنجاح", () =>
        db.from("platform_settings").update({ free_until: freeUntil, price_featured: priceVal }).eq("id", true)
      );
    };

    $("add").onclick = e => {
      const raw = $("target").value || "";
      if (!raw.includes(":")) return toast("اختر نشاطاً أو مندوباً أولاً");
      const months = Number($("months").value);
      const amount = Number($("amount").value);
      if (isNaN(months) || months < 1 || months > 24 || isNaN(amount) || amount < 0) return toast("تحقق من عدد الشهور والمبلغ");
      const [kind, ...id] = raw.split(":");
      run(e.currentTarget, "✓ تم تفعيل باقة «مميز» وتحديث القائمة", () =>
        db.rpc("admin_subscribe", { p_kind: kind, p_id: id.join(":"), p_months: months, p_amount: amount, p_method: $("method").value })
      );
    };
  }

  let timer;
  db.auth.onAuthStateChange(() => { clearTimeout(timer); timer = setTimeout(admin, 500); });
})();
