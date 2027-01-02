(async () => {
  const { url: URL_, key: KEY } = window.GARAK_CONFIG || {};
  if (!URL_ || !KEY || !window.supabase) return;
  // نلتقط الـhash قبل ما supabase-js يستهلكه — عشان نعرف إن الرابط رابط استعادة كلمة مرور
  const _startHash = String(window.location.hash || "");
  const db = window.garakDb = supabase.createClient(URL_, KEY);
  let user = (await db.auth.getSession()).data.session?.user || null;
  let admin = false;
  // role: 'owner' (صلاحيات كاملة) أو 'supervisor' (تسيير اليوم).
  // لو ملف supervisor-role-setup.sql لسه ما اتنفذش، الدالة مش موجودة وبنفترض owner
  // عشان محدش يفقد صلاحية بالغلط قبل تنفيذ الملف.
  let adminRole = null;
  // v246: جلسة رابط مالك (بدون حساب) — { token, listingId }
  let ownerLink = null;
  async function refreshRole() {
    admin = false; adminRole = null;
    if (!user) return;
    try { admin = !!(await db.rpc("is_admin")).data; } catch (e) { admin = false; }
    if (!admin) return;
    try {
      const r = await db.rpc("admin_role");
      adminRole = (r && r.data) ? String(r.data) : "owner";
    } catch (e) { adminRole = "owner"; }
  }
  await refreshRole();
  // v230: الدور كان بيتقرأ مرة واحدة عند فتح الصفحة — لو حصل تسجيل دخول بعد كده
  // (أو المستخدم بدّل حسابه) بنعيد قراءته، وإلا الشيب والصلاحيات يفضلوا على حالهم القديم.
  try {
    db.auth.onAuthStateChange((_evt, session) => {
      const nextUser = (session && session.user) || null;
      if ((nextUser && nextUser.id) === (user && user.id)) return;
      user = nextUser;
      setTimeout(() => { refreshRole().catch(() => {}); }, 0);
    });
  } catch (e) {}

  // ==== إعدادات الموقع المشتركة (app_settings) — v3.5.14 ====
  // اللي بيتشترك بين كل الأجهزة: الهوية والأسعار وبيانات المالك + المجالات والقرى.
  // اللي بيفضل على الجهاز: الوضع الليلي وصوت الإشعارات.
  const SHARED_SETTING_KEYS = ["brandName", "brandSub", "heroTitle", "bannerText", "showBanner", "priceFeatured", "priceVerified", "ownerWhatsApp", "ownerEmail", "theme"];

  function collectSharedSettings() {
    const st = (typeof state !== "undefined" && state) || {};
    const cur = st.settings || {};
    const out = {};
    SHARED_SETTING_KEYS.forEach(k => { if (cur[k] !== undefined) out[k] = cur[k]; });
    return {
      settings: out,
      customCategories: Array.isArray(st.customCategories) ? st.customCategories.slice() : [],
      customVillages: Array.isArray(st.customVillages) ? st.customVillages.slice() : [],
      updatedAt: new Date().toISOString()
    };
  }

  function applySharedSettings(row) {
    if (!row || typeof row !== "object" || typeof state === "undefined") return false;
    let changed = false;
    if (row.settings && typeof row.settings === "object") {
      // السيرفر هو المصدر: اللي بيتحفظ هناك بيوصل لكل الأجهزة زي ما هو
      state.settings = Object.assign({}, state.settings || {}, row.settings);
      changed = true;
    }
    if (Array.isArray(row.customCategories)) { state.customCategories = row.customCategories.slice(); changed = true; }
    if (Array.isArray(row.customVillages)) { state.customVillages = row.customVillages.slice(); changed = true; }
    if (!changed) return false;
    try { if (typeof applySiteSettings === "function") applySiteSettings(); } catch (e) {}
    try { if (typeof populateDropdowns === "function") populateDropdowns(); } catch (e) {}
    // v227: ما نعيدش رسم الدليل لو نفس الإعدادات اللي اتطبقت قبل كده (كانت بتضيف هزة عند أول فتح)
    let _needRender = true;
    try {
      const sig = JSON.stringify([row.settings || null, row.customCategories || null, row.customVillages || null]);
      if (window.__gkSettingsSig === sig) _needRender = false; else window.__gkSettingsSig = sig;
    } catch (e) {}
    if (_needRender) { try { if (typeof renderDirectory === "function") renderDirectory(); } catch (e) {} }
    try {
      if (typeof mode !== "undefined" && mode === "admin" && typeof renderAdminContent === "function") renderAdminContent();
    } catch (e) {}
    return true;
  }

  async function saveSharedSettings(dataOverride) {
    try {
      if (!user || !admin || adminRole === "supervisor") return { ok: false, error: "إعدادات الموقع والأسعار للمالك فقط" };
      const { error } = await db.from("app_settings").upsert({ id: 1, data: dataOverride || collectSharedSettings(), updated_at: new Date().toISOString() });
      if (error) {
        const code = String(error.code || "");
        if (code === "42P01" || code === "PGRST205" || code === "PGRST204")
          return { ok: false, error: "محتاج خطوة في Supabase: نفّذ site-settings-setup.sql" };
        throw error;
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e?.message || "تعذّر حفظ الإعدادات" };
    }
  }

  async function loadSharedSettings() {
    try {
      const { data, error } = await db.from("app_settings").select("data").eq("id", 1).maybeSingle();
      if (error) return; // الجدول لسه مش موجود — التطبيق يكمل محلي زي الأول
      const row = (data && data.data) || {};
      const hasServer = (row.settings && Object.keys(row.settings).length) ||
        (Array.isArray(row.customCategories) && row.customCategories.length) ||
        (Array.isArray(row.customVillages) && row.customVillages.length);
      if (!hasServer) {
        // أول مرة: نرفع اللي على جهاز المشرف قبل أي حاجة عشان شغله ما يضيعش
        if (admin) await saveSharedSettings();
        return;
      }
      // سعر الباقات 100/150 كان افتراضي في الكود من غير ما المشرف يختاره.
      // المشرف قال إن السعر «يُحدَّد لاحقاً»، فبنصفّره مرة واحدة من جهاز المشرف
      // (ومش بنمنع أي سعر يجي بعده — أي رقم يحفظه بيوصل لكل الأجهزة).
      if (admin) {
        const ZERO_KEY = "garak:price-zeroed:v318";
        let done = false;
        try { done = localStorage.getItem(ZERO_KEY) === "1"; } catch (e) {}
        const legacy = Number(row.settings && row.settings.priceFeatured) === 100 &&
                       Number(row.settings && row.settings.priceVerified) === 150;
        if (legacy && !done) {
          // نكتب صف السيرفر كما هو بس بالأسعار صفر — عشان ما نكتبش إعدادات الجهاز فوق إعدادات السيرفر
          const zeroed = Object.assign({}, row, {
            settings: Object.assign({}, row.settings || {}, { priceFeatured: 0, priceVerified: 0 }),
            updatedAt: new Date().toISOString()
          });
          const res = await saveSharedSettings(zeroed);
          if (res && res.ok) { try { localStorage.setItem(ZERO_KEY, "1"); } catch (e) {} }
          applySharedSettings(zeroed);
          return;
        }
      }
      applySharedSettings(row);
    } catch (e) { /* تجاهل — الجدول غير متاح */ }
  }

  // Expose cloud helpers to main app
  // ===== v3.5.30: شيت تسجيل أصحاب الأنشطة — خطوة واحدة في كل شاشة =====
  // الهدف: أي صاحب محل يوصل لآخر المسار من غير ما يتشتت أو يحتاج حد.
  // بيستخدم نفس دوال المصادقة الحالية (signInWithPassword / signUp) — مفيش تغيير في قاعدة البيانات.
  function _escH(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function _ownerHelpHref(shopName) {
    var num = "";
    try {
      var raw = localStorage.getItem("garak_state_v3") || "";
      var st = raw ? (JSON.parse(raw) || {}) : {};
      num = String((st.settings && st.settings.ownerWhatsApp) || "").replace(/\D/g, "");
    } catch (e) { num = ""; }
    if (!num) num = "201126630356";   // نفس الرقم الافتراضي اللي في إعدادات التطبيق
    var txt = "السلام عليكم، أنا صاحب نشاط" + (shopName ? " «" + shopName + "»" : "") + " على تطبيق جارك، ومحتاج مساعدة في التسجيل.";
    return "https://wa.me/" + num + "?text=" + encodeURIComponent(txt);
  }
  function showOwnerAuth(opts) {
    var o = opts || {};
    var shopName = o.shopName || "";
    var listingId = o.listingId || "";
    // الصفحة المربوطة بحساب مالك: مفيش اختيار ومفيش «حساب جديد» — دخول بس بالحساب المربوط بيها.
    // وغير المربوطة: نبدأ على طول بخانة الإيميل (أغلب اللي بيدخل صاحب نشاط جديد) وفيها لينك تبديل.
    var linked = !!o.linked;
    var st = { step: "mail", mode: linked ? "login" : "signup", mail: "", pass: "" };
    var wrap = _pwOverlay(
      '<div style="text-align:center;margin-bottom:10px">' +
        '<div style="width:44px;height:44px;border-radius:14px;background:#0F2342;color:#F6B21B;display:flex;align-items:center;justify-content:center;margin:0 auto 8px;font-size:13px;font-weight:900">جارك</div>' +
        '<h3 style="margin:0;font-size:17px;font-weight:900;color:#0F2342">إدارة صفحة نشاطك</h3>' +
        (shopName ? '<p style="margin:6px 0 0;font-size:12px;font-weight:800;color:#64748b">الصفحة: «' + _escH(shopName) + '»</p>' : '') +
        '<p id="ow-sub" style="margin:7px 0 0;font-size:12.5px;color:#475569;line-height:1.65"></p>' +
      '</div>' +
      '<div id="ow-pane"></div>' +
      '<a id="ow-help" href="' + _ownerHelpHref(shopName) + '" target="_blank" rel="noopener noreferrer" style="display:block;text-align:center;margin-top:12px;font-size:12.5px;font-weight:800;color:#0f766e;text-decoration:underline">مش عارف أسجل؟ كلّمني على واتساب</a>' +
      '<button id="ow-close" type="button" style="width:100%;min-height:36px;margin-top:2px;border:none;background:transparent;color:#94a3b8;font-size:12.5px;font-weight:800;cursor:pointer">إغلاق</button>'
    );
    var sub = wrap.querySelector("#ow-sub");
    var pane = wrap.querySelector("#ow-pane");
    wrap.querySelector("#ow-close").onclick = _pwClose;
    var bigBtn = "width:100%;min-height:48px;border:none;border-radius:14px;background:#F6B21B;color:#0F2342;font-size:15px;font-weight:900;cursor:pointer";
    var altBtn = "width:100%;min-height:46px;margin-top:8px;border:1px solid #0F2342;border-radius:14px;background:#fff;color:#0F2342;font-size:14px;font-weight:900;cursor:pointer";
    var backBtn = "width:100%;min-height:36px;margin-top:4px;border:none;background:transparent;color:#94a3b8;font-size:12.5px;font-weight:800;cursor:pointer";

    function render() {
      var helpEl = wrap.querySelector("#ow-help");
      if (helpEl) helpEl.textContent = st.step === "done"
        ? "مش لاقي الرسالة؟ كلّمني على واتساب"
        : (linked ? "مش فاكر الإيميل؟ كلّمني على واتساب" : "مش عارف أسجل؟ كلّمني على واتساب");
      if (st.step === "mail") {
        sub.textContent = st.mode === "signup"
          ? "اكتب إيميلك — وهنعمل لك حساب على طول."
          : (linked ? "ادخل بالإيميل اللي ربطت بيه الصفحة." : "اكتب الإيميل اللي سجلت بيه.");
        pane.innerHTML =
          '<input id="ow-mail" type="email" inputmode="email" autocomplete="email" placeholder="الإيميل (مثال: name@gmail.com)" style="' + _pwInputStyle + '">' +
          '<button id="ow-next" type="button" style="' + bigBtn + '">التالي</button>' +
          (linked ? '' : '<button id="ow-switch" type="button" style="width:100%;min-height:38px;margin-top:6px;border:none;background:transparent;color:#164A8A;font-size:12.5px;font-weight:800;text-decoration:underline;cursor:pointer">' +
            (st.mode === "signup" ? "عندي حساب بالفعل — ادخل" : "معنديش حساب — اعمل واحد") + '</button>') +
          '<p id="ow-msg" style="margin:2px 0 0;font-size:12px;color:#b91c1c;min-height:16px;text-align:center"></p>';
        var mail = pane.querySelector("#ow-mail");
        mail.value = st.mail || "";
        setTimeout(function () { try { mail.focus(); } catch (e) {} }, 120);
        var next = function () {
          var v = String(mail.value || "").trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { pane.querySelector("#ow-msg").textContent = "اكتب إيميل صحيح"; return; }
          st.mail = v; st.step = "pass"; render();
        };
        pane.querySelector("#ow-next").onclick = next;
        mail.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); next(); } });
        var _sw = pane.querySelector("#ow-switch");
        if (_sw) _sw.onclick = function () { st.mode = st.mode === "signup" ? "login" : "signup"; st.pass = ""; render(); };
        return;
      }
      if (st.step === "pass") {
        sub.textContent = st.mode === "signup"
          ? "اختار كلمة سر — ٦ أحرف أو أكتر."
          : (linked ? "اكتب كلمة السر بتاعت الحساب المربوط بالصفحة." : "اكتب كلمة السر بتاعتك.");
        pane.innerHTML =
          '<input id="ow-pass" type="password" autocomplete="' + (st.mode === "signup" ? "new-password" : "current-password") + '" placeholder="كلمة السر" style="' + _pwInputStyle + '">' +
          '<button id="ow-go" type="button" style="' + bigBtn + '">' + (st.mode === "signup" ? "إنشاء الحساب" : "دخول") + '</button>' +
          (st.mode === "login" ? '<button id="ow-forgot" type="button" style="width:100%;min-height:36px;border:none;background:transparent;color:#164A8A;font-size:12.5px;font-weight:800;text-decoration:underline;cursor:pointer">نسيت كلمة السر؟</button>' : "") +
          '<button id="ow-back" type="button" style="' + backBtn + '">رجوع</button>' +
          '<p id="ow-msg" style="margin:2px 0 0;font-size:12px;color:#b91c1c;min-height:16px;text-align:center"></p>';
        var pass = pane.querySelector("#ow-pass");
        var msg = pane.querySelector("#ow-msg");
        var go = pane.querySelector("#ow-go");
        setTimeout(function () { try { pass.focus(); } catch (e) {} }, 120);
        var forgot = pane.querySelector("#ow-forgot");
        if (forgot) forgot.onclick = function () { showForgotPassword(st.mail); };
        pane.querySelector("#ow-back").onclick = function () { st.step = "mail"; render(); };
        var submit = async function () {
          if (String(pass.value || "").length < 6) { msg.textContent = "كلمة السر ٦ أحرف على الأقل"; return; }
          go.disabled = true; go.textContent = st.mode === "signup" ? "جارٍ إنشاء الحساب…" : "جارٍ الدخول…"; msg.textContent = "";
          try {
            if (st.mode === "login") {
              var r = await db.auth.signInWithPassword({ email: st.mail, password: pass.value });
              if (r.error || !r.data.session) { msg.textContent = "الإيميل أو كلمة السر مش مظبوطين — جرّب تاني"; go.disabled = false; go.textContent = "دخول"; return; }
              if (listingId && !linked) { try { localStorage.setItem("garak_claim_after_login", String(listingId)); } catch (e) {} }
              try { localStorage.setItem("garak_notif_ask_pending_v1", "login"); } catch (e) {}
              location.reload();
              return;
            }
            var redirectUrl = window.location.origin + window.location.pathname;
            var r2 = await db.auth.signUp({ email: st.mail, password: pass.value, options: { emailRedirectTo: redirectUrl } });
            if (r2.error) {
              var em = String(r2.error.message || "");
              msg.textContent = /already|registered|exists/i.test(em) ? "الإيميل ده عليه حساب بالفعل — اختار «عندي حساب»." : "تعذّر إنشاء الحساب: " + (em || "جرّب تاني");
              go.disabled = false; go.textContent = "إنشاء الحساب";
              return;
            }
            if (r2.data && r2.data.session) {
              // تأكيد الإيميل مقفول: الحساب جاهز والجلسة مفتوحة — نكمّل على طول من غير شاشة «افتح إيميلك»
              if (listingId && !linked) { try { localStorage.setItem("garak_claim_after_login", String(listingId)); } catch (e) {} }
              try { localStorage.setItem("garak_notif_ask_pending_v1", "signup"); } catch (e) {}
              location.reload();
              return;
            }
            st.step = "done"; render();
          } catch (e) {
            msg.textContent = "في مشكلة في الاتصال — جرّب تاني"; go.disabled = false; go.textContent = st.mode === "signup" ? "إنشاء الحساب" : "دخول";
          }
        };
        go.onclick = submit;
        pass.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); submit(); } });
        return;
      }
      // done
      sub.textContent = "";
      pane.innerHTML =
        '<div style="text-align:center;padding:2px 0 8px">' +
          '<div style="width:34px;height:34px;border-radius:999px;background:#dcfce7;color:#059669;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:900;margin:0 auto 8px">✓</div>' +
          '<p style="margin:0 0 6px;font-size:15.5px;font-weight:900;color:#065f46">تم إنشاء حسابك</p>' +
          '<p style="margin:0 0 4px;font-size:13px;color:#334155;line-height:1.75">بعتنالك رسالة على <b>' + _escH(st.mail) + '</b>. افتحها واضغط رابط التأكيد، وبعدها اضغط «تم التأكيد — ادخل».</p>' +
          '<p style="margin:0 0 12px;font-size:11.5px;color:#94a3b8;line-height:1.6">مش لاقيها؟ شوف مجلد «الرسائل غير المرغوبة».</p>' +
        '</div>' +
        '<button id="ow-resend" type="button" style="width:100%;min-height:44px;border:1px solid #0F2342;border-radius:13px;background:#fff;color:#0F2342;font-size:13.5px;font-weight:900;cursor:pointer;margin-bottom:8px">ابعت رابط التأكيد تاني</button>' +
        '<button id="ow-tologin" type="button" style="' + bigBtn + '">تم التأكيد — ادخل</button>' +
        '<p id="ow-msg" style="margin:8px 0 0;font-size:12px;color:#0f766e;min-height:16px;text-align:center"></p>';
      var msg3 = pane.querySelector("#ow-msg");
      pane.querySelector("#ow-tologin").onclick = function () { st.mode = "login"; st.step = "mail"; render(); };
      pane.querySelector("#ow-resend").onclick = async function () {
        this.disabled = true; this.textContent = "جارٍ الإرسال…";
        try {
          var rr = await db.auth.resend({ type: "signup", email: st.mail, options: { emailRedirectTo: window.location.origin + window.location.pathname } });
          msg3.textContent = (rr && rr.error) ? "تعذّر الإرسال — جرّب بعد شوية" : "تم إرسال الرابط تاني ✓";
        } catch (e) { msg3.textContent = "تعذّر الإرسال — جرّب بعد شوية"; }
        this.disabled = false; this.textContent = "ابعت رابط التأكيد تاني";
      };
    }
    render();
  }

  window.GARAK_CLOUD = {
    enabled: true,
    db,
    isAdmin: admin,
    get role() { return adminRole || (admin ? "owner" : null); },
    get isOwner() { return !!(admin && (adminRole || "owner") === "owner"); },
    get isSupervisor() { return !!(admin && adminRole === "supervisor"); },
    async refreshRole() { await refreshRole(); return { admin, role: adminRole }; },
    // إدارة المشرفين — الدوال دي بترفض من السيرفر لو اللي بينادي مش مالك
    async listAdmins() {
      try {
        const { data, error } = await db.rpc("owner_list_admins");
        if (error) throw error;
        return { ok: true, rows: Array.isArray(data) ? data : [] };
      } catch (e) {
        return { ok: false, error: e?.message || "تعذّر تحميل قائمة المشرفين" };
      }
    },
    async addSupervisor(email) {
      try {
        const { data, error } = await db.rpc("owner_add_supervisor", { p_email: String(email || "").trim() });
        if (error) throw error;
        const out = (data && typeof data === "object") ? data : { ok: false, error: "رد غير متوقع" };
        return out;
      } catch (e) {
        return { ok: false, error: e?.message || "تعذّر إضافة المشرف" };
      }
    },
    async removeSupervisor(uid) {
      try {
        const { data, error } = await db.rpc("owner_remove_supervisor", { p_uid: uid });
        if (error) throw error;
        return (data && typeof data === "object") ? data : { ok: false, error: "رد غير متوقع" };
      } catch (e) {
        return { ok: false, error: e?.message || "تعذّر حذف المشرف" };
      }
    },
    get user() { return user; },
    // إعادة محاولة حفظ التعديلات اللي فشلت (زرار «حاول تاني» في لوحة النشاط)
    retrySave() {
      try { failedSigs.clear(); retryCount.clear(); } catch (e) {}
      queue = queue.then(push);
      return true;
    },
    // v241: «احتفظ بتعديلي» — يرجّع النسخة المحلية اللي اتعارضت ويرفعها فوق نسخة السيرفر
    keepMine(id) {
      const loc = conflictLocal.get(id);
      const i = state.listings.findIndex((x) => x && x.id === id);
      if (!loc || i < 0) return false;
      const srv = state.listings[i];
      const mine = { ...loc };
      delete mine._conflict; delete mine._conflictName;
      mine._cloud = true;
      mine._owner = srv._owner;
      mine._approved = srv._approved;
      mine.views = srv.views; mine.clicks = srv.clicks; mine.reviews = srv.reviews;
      mine._updatedAt = null;      // يتخطى فحص التعارض مرة واحدة ويرفع نسختي
      mine._pending = true; mine._saveFailed = false; mine._saveErrMsg = ""; mine._saveFailedAt = 0;
      state.listings[i] = mine;
      conflictLocal.delete(id);
      try { failedSigs.delete(id); retryCount.delete(id); } catch (e) {}
      try { if (typeof renderProvider === "function") renderProvider(); } catch (e) {}
      queue = queue.then(push);
      return true;
    },
    openOwnerAuth: showOwnerAuth,
    saveSettings: () => saveSharedSettings(),
    reloadSettings: () => loadSharedSettings(),
    async bumpMetric(id, kind) {
      try { await db.rpc("increment_metric", { p_id: id, p_kind: kind }); } catch (e) {}
    },
    async addReview(listingId, rev) {
      try {
        if (!user) return { ok: false, error: "يجب تسجيل الدخول لإرسال تقييم" };
        const { error } = await db.from("reviews").insert({
          listing_id: listingId,
          author: String(rev.author || "مستخدم").slice(0, 80),
          stars: Math.min(5, Math.max(1, Number(rev.stars) || 5)),
          text: String(rev.text || "").slice(0, 500),
          approved: false
        });
        if (error) throw error;
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e?.message || "تعذّر حفظ التقييم" };
      }
    },
    async moderateReview(id, approve) {
        const q = db.from("reviews");
        const { data, error } = await (approve ? q.update({ approved: true }) : q.delete()).eq("id", id).select("id");
        return !error && data?.length ? { ok: true } : { ok: false, error: error?.message || "للمشرف فقط" };
      },
      async checkIn(listingId, iso) {
      try {
        const l = state.listings.find(x => x.id === listingId);
        if (!l) return { ok: false, error: "النشاط غير موجود" };
        const { data: cur, error: curErr } = await db.from("listings").select("data").eq("id", listingId).maybeSingle();
        if (curErr) throw curErr;
        if (!cur) throw new Error("النشاط غير موجود");
        const { data: hit, error } = await db.from("listings").update({ data: { ...cur.data, lastActiveAt: iso } }).eq("id", listingId).select("id");
        if (!error && !hit?.length) throw new Error("لا تملك صلاحية هذا النشاط");
        if (error) throw error;
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e?.message || "تعذّر تحديث حالة التواجد" };
      }
    },
    async savePrice(rec) {
      try {
        if (!user || !admin || adminRole === "supervisor") return { ok: false, error: "أسعار اليوم للمالك فقط" };
        const { error } = await db.from("daily_prices").upsert({
          id: rec.id, item: rec.item, unit: rec.unit, price: rec.price,
          source_shop: rec.source_shop, village: rec.village,
          updated_at: rec.updated_at, updated_by: user.id
        });
        if (error) throw error;
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e?.message || "تعذّر حفظ السعر في قاعدة البيانات" };
      }
    },
    async addRequest(rec) {
      try {
        if (!user) return { ok: false, error: "سجّل الدخول أولاً لنشر طلب في البلد" };
        const { error } = await db.from("requests").insert({
          id: rec.id, title: rec.title, category: rec.category, village: rec.village,
          phone: rec.phone, note: rec.note || "", author_name: rec.author_name,
          status: "open", created_at: rec.created_at, owner: user.id
        });
        if (error) throw error;
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e?.message || "تعذّر نشر الطلب في قاعدة البيانات" };
      }
    },
    // ==== طلبات ربط النشاط (claim requests) ====
    async requestClaim(listingId) {
      try {
        if (!user) return { ok: false, error: 'سجّل الدخول أولًا' };
        const { error } = await db.from('claim_requests').insert({
          listing_id: listingId, user_id: user.id, email: String(user.email || '').toLowerCase()
        });
        if (error) {
          if (String(error.code) === '23505') return { ok: false, error: 'لديك طلب قيد المراجعة بالفعل لنفس النشاط' };
          if (String(error.code) === '42P01') return { ok: false, error: 'ميزة طلبات الربط غير مفعّلة بعد' };
          throw error;
        }
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e?.message || 'تعذّر إرسال الطلب' };
      }
    },
    async myClaimState(listingId) {
      try {
        if (!user) return { ok: true, state: 'none' };
        const { data, error } = await db.from('claim_requests')
          .select('id,status,created_at').eq('listing_id', listingId).eq('user_id', user.id)
          .order('created_at', { ascending: false }).limit(1);
        if (error) {
          if (String(error.code) === '42P01') return { ok: true, state: 'unsupported' };
          throw error;
        }
        const row = Array.isArray(data) ? data[0] : null;
        return { ok: true, state: row ? row.status : 'none', id: row?.id || null };
      } catch (e) {
        return { ok: false, error: e?.message || 'تعذّر قراءة حالة الطلب' };
      }
    },
    async listClaims() {
      try {
        if (!user || !admin) return { ok: false, error: 'متاح للمشرف فقط' };
        const { data, error } = await db.from('claim_requests')
          .select('id,listing_id,email,status,created_at')
          .eq('status', 'pending').order('created_at', { ascending: true }).limit(200);
        if (error) {
          if (String(error.code) === '42P01') return { ok: true, rows: [], unsupported: true };
          throw error;
        }
        return { ok: true, rows: Array.isArray(data) ? data : [] };
      } catch (e) {
        return { ok: false, error: e?.message || 'تعذّر جلب الطلبات' };
      }
    },
    async approveClaim(id) {
      try {
        if (!user || !admin) return { ok: false, error: 'متاح للمشرف فقط' };
        const { data, error } = await db.rpc('approve_claim_request', { p_id: Number(id) });
        if (error) throw error;
        if (data !== 'OK') return { ok: false, error: String(data || 'تعذّر الاعتماد') };
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e?.message || 'تعذّر اعتماد الطلب' };
      }
    },
    async rejectClaim(id) {
      try {
        if (!user || !admin) return { ok: false, error: 'متاح للمشرف فقط' };
        const { error } = await db.from('claim_requests')
          .update({ status: 'rejected', resolved_at: new Date().toISOString(), resolved_by: user.id })
          .eq('id', Number(id)).eq('status', 'pending');
        if (error) throw error;
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e?.message || 'تعذّر رفض الطلب' };
      }
    },
    async unlinkOwner(listingId) {
      try {
        if (!user || !admin) return { ok: false, error: "متاح للمشرف فقط" };
        const { data, error } = await db.rpc("admin_unlink_listing_owner", { p_listing_id: listingId });
        if (error) {
          if (String(error.code) === "42883" || String(error.code) === "PGRST202")
            return { ok: false, error: "فك الربط محتاج خطوة في Supabase: نفّذ admin-unlink-owner-setup.sql" };
          throw error;
        }
        if (data !== "OK") return { ok: false, error: String(data || "تعذّر فك الربط") };
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e?.message || "تعذّر فك الربط" };
      }
    },
    async listingOwner(listingId) {
      try {
        if (!user || !admin) return { ok: false, error: "متاح للمشرف فقط" };
        const { data, error } = await db.rpc("admin_listing_owner", { p_listing_id: listingId });
        if (error) throw error;
        return { ok: true, owner: String(data || "") };
      } catch (e) {
        return { ok: false, error: e?.message || "تعذّر قراءة المالك" };
      }
    },
    async assignOwner(listingId, email) {
      try {
        if (!user || !admin) return { ok: false, error: "متاح للمشرف فقط" };
        const { data, error } = await db.rpc("assign_listing_owner", { p_listing_id: listingId, p_email: email });
        if (error) throw error;
        if (data !== "OK") return { ok: false, error: String(data || "لم يُعثر على الحساب") };
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e?.message || "تعذّر ربط الملكية" };
      }
    },
    // ===== v246: روابط المالك (التاجر يدير صفحته من غير حساب) =====
    async createOwnerLink(listingId, token) {
      try {
        if (!user || !admin) return { ok: false, error: "متاح للمشرف فقط" };
        const { data, error } = await db.rpc("admin_create_owner_link", { p_listing_id: String(listingId), p_token: String(token) });
        if (error) {
          if (String(error.code) === "42883" || String(error.code) === "PGRST202")
            return { ok: false, error: "محتاج تنفيذ owner-links-setup.sql في Supabase مرة واحدة" };
          throw error;
        }
        return { ok: data === "OK", error: data === "OK" ? "" : String(data || "تعذّر إنشاء الرابط") };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر إنشاء الرابط" }; }
    },
    async revokeOwnerLink(listingId) {
      try {
        if (!user || !admin) return { ok: false, error: "متاح للمشرف فقط" };
        const { data, error } = await db.rpc("admin_revoke_owner_link", { p_listing_id: String(listingId) });
        if (error) throw error;
        return { ok: data === "OK" };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر إلغاء الرابط" }; }
    },
    async restoreOwnerLink(listingId) {
      try {
        if (!user || !admin) return { ok: false, error: "للمشرف فقط" };
        const { data, error } = await db.rpc("admin_restore_owner_link", { p_listing_id: String(listingId) });
        if (error) {
          if (String(error.code) === "42883" || String(error.code) === "PGRST202")
            return { ok: false, error: "استرجاع الرابط محتاج خطوة في Supabase: نفّذ owner-link-restore-setup.sql" };
          throw error;
        }
        return { ok: data === "OK", error: data === "OK" ? "" : "الرابط مش موجود — اعمل رابط جديد" };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر الاسترجاع" }; }
    },
    async openOwnerLink(token) {
      try {
        const { data, error } = await db.rpc("owner_link_open", { p_token: String(token) });
        if (error) {
          if (String(error.code) === "42883" || String(error.code) === "PGRST202")
            return { ok: false, error: "روابط المالك مش مفعّلة على السيرفر بعد" };
          throw error;
        }
        if (!data || data.ok !== true) return { ok: false, error: "الرابط غير صالح أو اتلغى" };
        ownerLink = { token: String(token), listingId: String(data.listing_id) };
        return { ok: true, listing_id: String(data.listing_id), name: data.name || "", village: data.village || "" };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر فتح الرابط" }; }
    },
    get ownerLinkListingId() { return ownerLink ? ownerLink.listingId : ""; },
    closeOwnerLink() { ownerLink = null; return true; },
    async registerCourier(rec) {
      try {
        if (!user) return { ok: false, error: "سجّل الدخول أولاً" };
        const { error } = await db.from("couriers").insert({
          id: rec.id, owner: user.id, name: rec.name, phone: rec.phone,
          vehicle: rec.vehicle, village: rec.village,
          service_area: rec.service_area || "", rate_note: rec.rate_note || "",
          is_available: !!rec.is_available, approved: false, plan: "مجاني"
        });
        if (error) throw error;
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر التسجيل" }; }
    },
    async toggleCourierAvail(id, avail) {
      try {
        const { data, error } = await db.from("couriers").update({ is_available: !!avail, last_active_at: new Date().toISOString() }).eq("id", id).select("id");
        if (error) throw error;
        if (!Array.isArray(data) || !data.length) return { ok: false, error: "غير مسموح" };
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر التحديث" }; }
    },
    async updateCourier(id, patch) {
      try {
        if (!user || !admin) return { ok: false, error: "للمشرف فقط" };
        const { error } = await db.from("couriers").update(patch).eq("id", id);
        if (error) throw error;
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر التحديث" }; }
    },
    async deleteCourier(id) {
      try {
        if (!user || !admin) return { ok: false, error: "للمشرف فقط" };
        const { error } = await db.from("couriers").delete().eq("id", id);
        if (error) throw error;
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر الحذف" }; }
    },
    // v249: رجوع الحذف — إعادة إدخال صف المندوب/الطلب بنفس الـid
    async restoreCourier(rec) {
      try {
        if (!user || !admin) return { ok: false, error: "للمشرف فقط" };
        const row = { ...rec };
        delete row.rating_avg; delete row.rating_count;
        const { error } = await db.from("couriers").insert(row);
        if (error) throw error;
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر الرجوع" }; }
    },
    async restoreDeliveryOrder(rec) {
      try {
        if (!user || !admin) return { ok: false, error: "للمشرف فقط" };
        const { error } = await db.from("delivery_orders").insert(rec);
        if (error) throw error;
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر الرجوع" }; }
    },
    // v249: رجوع تقييم مندوب + رجوع رابط مالك ملغي
    async restoreCourierReview(rec) {
      try {
        if (!user || !admin) return { ok: false, error: "للمشرف فقط" };
        const { error } = await db.from("courier_reviews").insert(rec);
        if (error) throw error;
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر الاسترجاع" }; }
    },
    async addDeliveryOrder(rec) {
      try {
        if (!user) return { ok: false, error: "سجّل الدخول أولاً" };
        const { data, error } = await db.from("delivery_orders").insert({
          id: rec.id, owner: user.id, listing_id: rec.listing_id || null,
          listing_name: rec.listing_name || "",
          courier_id: rec.courier_id || null, customer_name: rec.customer_name,
          customer_phone: rec.customer_phone, pickup_place: rec.pickup_place,
          dropoff_area: rec.dropoff_area, items_text: rec.items_text, status: "new"
        }).select("id").single();
        if (error) throw error;
        let pin = null;
        try {
          const pinRes = await db.rpc("get_my_order_pin", { p_order_id: data?.id || rec.id });
          if (!pinRes.error && pinRes.data) pin = String(pinRes.data);
        } catch (e) {}
        return { ok: true, delivery_pin: pin };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر حفظ الطلب" }; }
    },
    async addCourierReview(rec) {
      try {
        if (!user) return { ok: false, error: "سجّل الدخول أولاً" };
        const { error } = await db.from("courier_reviews").insert({
          id: rec.id, courier_id: rec.courier_id, order_id: rec.order_id || null,
          owner: user.id, author: rec.author, stars: rec.stars,
          text: rec.text || "", approved: false
        });
        if (error) throw error;
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر حفظ التقييم" }; }
    },
    async approveCourierReview(id) {
      try {
        if (!user || !admin) return { ok: false, error: "للمشرف فقط" };
        const { error } = await db.from("courier_reviews").update({ approved: true }).eq("id", id);
        if (error) throw error;
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر الاعتماد" }; }
    },
    async deleteCourierReview(id) {
      try {
        if (!user || !admin) return { ok: false, error: "للمشرف فقط" };
        const { data: hit, error } = await db.from("courier_reviews").delete().eq("id", id).select("id");
        if (error) throw error;
        if (!Array.isArray(hit) || !hit.length) return { ok: false, error: "غير مسموح بالحذف" };
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر الحذف" }; }
    },
    async getOrderPin(id) {
      try {
        if (!user) return { ok: false, error: "سجّل الدخول أولاً" };
        const { data, error } = await db.rpc("get_my_order_pin", { p_order_id: id });
        if (error) throw error;
        return { ok: true, pin: data || null };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر عرض الكود" }; }
    },
    async confirmDeliveryWithPin(id, pin) {
      try {
        const { data, error } = await db.rpc("confirm_delivery_with_pin", { p_order_id: id, p_pin: String(pin || "").trim() });
        if (error) throw error;
        if (!data || !data.ok) return { ok: false, error: data?.error || "كود الاستلام غير صحيح" };
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر تأكيد التسليم" }; }
    },
    async updateOrderStatus(id, status) {
      try {
        // عند التحويل إلى «تم التسليم» من حساب المندوب (غير المشرف)، نتحقق من كود الاستلام السري عبر RPC
        if (status === "delivered" && !admin) {
          const entered = window.prompt("أدخل كود الاستلام السري (4 أرقام) من العميل لتأكيد التسليم:");
          if (entered === null) return { ok: false, error: "تم إلغاء تأكيد التسليم" };
          return await this.confirmDeliveryWithPin(id, entered);
        }
        const { data, error } = await db.from("delivery_orders").update({ status, updated_at: new Date().toISOString() }).eq("id", id).select("id");
        if (error) throw error;
        if (!Array.isArray(data) || !data.length) return { ok: false, error: "غير مسموح بتعديل حالة هذا الطلب" };
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر التحديث" }; }
    },
    async assignOrderCourier(id, courierId) {
      try {
        if (!user || !admin) return { ok: false, error: "للمشرف فقط" };
        const { error } = await db.from("delivery_orders").update({ courier_id: courierId || null, updated_at: new Date().toISOString() }).eq("id", id);
        if (error) throw error;
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر الإسناد" }; }
    },
    async deleteDeliveryOrder(id) {
      try {
        if (!user || !admin) return { ok: false, error: "للمشرف فقط" };
        const { error } = await db.from("delivery_orders").delete().eq("id", id);
        if (error) throw error;
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر حذف الطلب" }; }
    },
    async deleteCancelledOrders() {
      try {
        if (!user || !admin) return { ok: false, error: "للمشرف فقط" };
        const { error } = await db.from("delivery_orders").delete().eq("status", "cancelled");
        if (error) throw error;
        return { ok: true };
      } catch (e) { return { ok: false, error: e?.message || "تعذّر حذف الطلبات الملغاة" }; }
    },
    async closeRequest(id) {
      try {
        const { data: hit, error } = await db.from("requests").update({ status: "closed" }).eq("id", id).select("id");
        if (!error && !hit?.length) throw new Error("متاح لصاحب الطلب أو المشرف فقط");
        if (error) throw error;
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e?.message || "تعذّر إغلاق الطلب (متاح لصاحبه أو المشرف فقط)" };
      }
    }
  };

  // Parallel fast-hydrate for Pulse + Delivery tables (cuts startup wait ~3x-4x)
  try {
    const [prRes, reqRes, cFastRes, crFastRes, oFastRes] = await Promise.all([
      db.from("daily_prices").select("*"),
      db.from("requests").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(50),
      db.from("couriers").select("*").order("created_at", { ascending: false }),
      db.from("courier_reviews").select("id,courier_id,order_id,author,stars,text,created_at,approved").order("created_at", { ascending: false }).limit(100),
      user ? db.from("delivery_orders").select("*").order("created_at", { ascending: false }).limit(60) : Promise.resolve({ data: null })
    ]);
    if (Array.isArray(prRes.data) && prRes.data.length) {
      ensurePulseState();
      for (const r of prRes.data) {
        const idx = state.dailyPrices.findIndex(p => p.id === r.id);
        const rec = { id: r.id, item: r.item, unit: r.unit, price: r.price, source_shop: r.source_shop, village: r.village, updated_at: r.updated_at };
        if (idx >= 0) state.dailyPrices[idx] = rec; else state.dailyPrices.push(rec);
      }
      renderDailyPrices();
    }
    if (Array.isArray(reqRes.data)) {
      ensurePulseState();
      state.requests = reqRes.data;
      if (typeof saveState === "function") localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      updateOpenRequestsBadge();
      if (mode === "requests") renderRequests();
    }
    if (Array.isArray(cFastRes.data)) couriersData = cFastRes.data;
    if (Array.isArray(crFastRes.data)) courierReviewsData = crFastRes.data;
    if (Array.isArray(oFastRes.data)) deliveryOrdersData = oFastRes.data;
    cacheDeliveryLocal();
    if (typeof renderDeliveryView === "function") renderDeliveryView();
    if (typeof updateNotifBadges === "function") updateNotifBadges();
    if (typeof renderLiveTicker === "function") renderLiveTicker();
  } catch (e) {}

  // ==== ملكية اشتراك التنبيهات على الجهاز ====
  // الجهاز الواحد بيبقى له اشتراك واحد. لو دخل عليه حساب تاني، لازم الصف
  // يتنقل للحساب الحالي، وإلا تنبيهات الإدارة تفضل تيجي على جهاز مستخدم عادي.
  function _withTimeout(promise, ms) {
    return Promise.race([
      promise,
      new Promise(resolve => setTimeout(() => resolve(null), ms))
    ]);
  }
  async function _currentPushSub() {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return null;
      // serviceWorker.ready ممكن يفضل معلّق لو التسجيل في حالة غريبة — فبحد أقصى ٣ ثواني
      const reg = await _withTimeout(navigator.serviceWorker.ready, 3000);
      if (!reg || !reg.pushManager) return null;
      const sub = await _withTimeout(reg.pushManager.getSubscription(), 3000);
      return sub ? sub.toJSON() : null;
    } catch (e) { return null; }
  }
  async function claimPushDevice() {
    try {
      if (!user) return false;
      if (!("Notification" in window) || Notification.permission !== "granted") return false;
      const json = await _currentPushSub();
      if (!json || !json.endpoint) return false;
      const { error } = await db.rpc("claim_push_subscription", {
        p_endpoint: json.endpoint,
        p_p256dh: (json.keys && json.keys.p256dh) || "",
        p_auth: (json.keys && json.keys.auth) || ""
      });
      if (!error) return true;
      // لو الدالة لسه مش متعملة: نحاول الطريقة القديمة (بتشتغل لو الجهاز مش مربوط بحساب تاني)
      await db.from("push_subscriptions").upsert({
        endpoint: json.endpoint,
        p256dh: (json.keys && json.keys.p256dh) || "",
        auth: (json.keys && json.keys.auth) || "",
        owner: user.id
      }, { onConflict: "endpoint" });
      return false;
    } catch (e) { return false; }
  }
  async function releasePushDevice() {
    try {
      if (!user) return false;
      const json = await _currentPushSub();
      if (!json || !json.endpoint) return false;
      const rpc = db.rpc("release_push_subscription", { p_endpoint: json.endpoint });
      const res = await _withTimeout(rpc, 2500);
      if (!res) return false; // الشبكة بطيئة: مش هنستنى أكتر من كده
      if (res.error) {
        const del = db.from("push_subscriptions").delete().eq("endpoint", json.endpoint);
        await _withTimeout(del, 2500);
      }
      return true;
    } catch (e) { return false; }
  }
  if (window.GARAK_CLOUD) {
    window.GARAK_CLOUD.claimPushDevice = claimPushDevice;
    window.GARAK_CLOUD.releasePushDevice = releasePushDevice;
  }
  // ==== كلمة المرور: نسيت / تغيير / رابط الاستعادة (v3.5.10) ====
  function _pwClose() {
    const el = document.getElementById("garak-pw-modal");
    if (el) el.remove();
  }
  function _pwOverlay(innerHTML) {
    _pwClose();
    const wrap = document.createElement("div");
    wrap.id = "garak-pw-modal";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.style.cssText = "position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:rgba(8,15,28,.6);padding:16px;direction:rtl";
    wrap.innerHTML = `<div style="width:100%;max-width:420px;background:#fff;border-radius:20px;padding:18px;box-shadow:0 12px 40px rgba(0,0,0,.3);font-family:inherit">${innerHTML}</div>`;
    wrap.addEventListener("click", (ev) => { if (ev.target === wrap) _pwClose(); });
    document.body.appendChild(wrap);
    return wrap;
  }
  const _pwInputStyle = "width:100%;box-sizing:border-box;padding:11px 12px;border:1px solid #cbd5e1;border-radius:12px;font-size:15px;margin-bottom:8px";
  const _pwBtnStyle = "width:100%;min-height:46px;border:none;border-radius:12px;background:#F6B21B;color:#0F2342;font-size:15px;font-weight:900;cursor:pointer";

  function showForgotPassword(prefill) {
    const wrap = _pwOverlay(`
      <h3 style="margin:0 0 6px;font-size:17px;font-weight:900;color:#0F2342">نسيت كلمة المرور؟</h3>
      <p style="margin:0 0 12px;font-size:13px;color:#475569;line-height:1.6">اكتب بريدك الإلكتروني، وهنبعتلك رابط تختار منه كلمة مرور جديدة.</p>
      <input id="pw-mail" type="email" inputmode="email" placeholder="البريد الإلكتروني" style="${_pwInputStyle}" value="${prefill ? String(prefill).replace(/"/g, "&quot;") : ""}">
      <button id="pw-send" type="button" style="${_pwBtnStyle}">ابعت رابط الاستعادة</button>
      <a href="${_ownerHelpHref("")}" target="_blank" rel="noopener noreferrer" style="display:block;text-align:center;margin-top:10px;font-size:12px;font-weight:800;color:#0f766e;text-decoration:underline">الرسالة مجتش؟ كلّمني على واتساب</a>
      <button id="pw-cancel" type="button" style="width:100%;min-height:42px;margin-top:8px;border:none;background:transparent;color:#64748b;font-size:13px;font-weight:800;cursor:pointer">إلغاء</button>
      <p id="pw-msg" style="margin:8px 0 0;font-size:12px;color:#b91c1c;min-height:16px"></p>`);
    const msg = wrap.querySelector("#pw-msg");
    const mail = wrap.querySelector("#pw-mail");
    const btn = wrap.querySelector("#pw-send");
    wrap.querySelector("#pw-cancel").onclick = _pwClose;
    btn.onclick = async () => {
      const email = String(mail.value || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = "اكتب بريداً صحيحاً"; return; }
      btn.disabled = true; btn.textContent = "جارٍ الإرسال…"; msg.textContent = "";
      try {
        const redirectTo = window.location.origin + window.location.pathname;
        const r = await db.auth.resetPasswordForEmail(email, { redirectTo });
        if (r && r.error) {
          msg.textContent = "تعذّر الإرسال: " + (r.error.message || "جرّب بعد شوية");
          btn.disabled = false; btn.textContent = "ابعت رابط الاستعادة";
          return;
        }
        _pwClose();
        showToast("لو البريد ده مسجّل عندنا، هيوصلك رابط لاختيار كلمة مرور جديدة خلال دقايق ✓ — لو مجتش، كلّمنا على واتساب");
      } catch (e) {
        msg.textContent = "تعذّر الإرسال — جرّب تاني";
        btn.disabled = false; btn.textContent = "ابعت رابط الاستعادة";
      }
    };
    setTimeout(() => { try { mail.focus(); } catch (e) {} }, 150);
  }

  function showSetPassword(mode) {
    const isRecovery = mode === "recovery";
    const wrap = _pwOverlay(`
      <h3 style="margin:0 0 6px;font-size:17px;font-weight:900;color:#0F2342">${isRecovery ? "اختر كلمة مرور جديدة" : "تغيير كلمة المرور"}</h3>
      <p style="margin:0 0 12px;font-size:13px;color:#475569;line-height:1.6">${isRecovery ? "خلاص، حسابك مفتوح. اكتب كلمة المرور الجديدة مرتين." : "اكتب كلمة المرور الجديدة مرتين."}</p>
      <input id="pw-new" type="password" autocomplete="new-password" placeholder="كلمة المرور الجديدة (٦ أحرف على الأقل)" style="${_pwInputStyle}">
      <input id="pw-new2" type="password" autocomplete="new-password" placeholder="كرّر كلمة المرور" style="${_pwInputStyle}">
      <button id="pw-save" type="button" style="${_pwBtnStyle}">حفظ كلمة المرور</button>
      ${isRecovery ? "" : `<button id="pw-cancel" type="button" style="width:100%;min-height:42px;margin-top:8px;border:none;background:transparent;color:#64748b;font-size:13px;font-weight:800;cursor:pointer">إلغاء</button>`}
      <p id="pw-msg" style="margin:8px 0 0;font-size:12px;color:#b91c1c;min-height:16px"></p>`);
    const msg = wrap.querySelector("#pw-msg");
    const p1 = wrap.querySelector("#pw-new");
    const p2 = wrap.querySelector("#pw-new2");
    const btn = wrap.querySelector("#pw-save");
    const cancel = wrap.querySelector("#pw-cancel");
    if (cancel) cancel.onclick = _pwClose;
    btn.onclick = async () => {
      const a = String(p1.value || "");
      const b = String(p2.value || "");
      if (a.length < 6) { msg.textContent = "كلمة المرور لازم ٦ أحرف على الأقل"; return; }
      if (a !== b) { msg.textContent = "الكلمتين مش متطابقتين"; return; }
      btn.disabled = true; btn.textContent = "جارٍ الحفظ…"; msg.textContent = "";
      try {
        const r = await db.auth.updateUser({ password: a });
        if (r && r.error) {
          msg.textContent = "تعذّر الحفظ: " + (r.error.message || "جرّب كلمة أقوى");
          btn.disabled = false; btn.textContent = "حفظ كلمة المرور";
          return;
        }
        _pwClose();
        try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) {}
        showToast("تم حفظ كلمة المرور ✓ سجّل دخولك بيها من الآن");
        if (isRecovery) setTimeout(() => location.reload(), 1200);
      } catch (e) {
        msg.textContent = "تعذّر الحفظ — جرّب تاني";
        btn.disabled = false; btn.textContent = "حفظ كلمة المرور";
      }
    };
    setTimeout(() => { try { p1.focus(); } catch (e) {} }, 150);
  }
  window.garakShowForgotPassword = showForgotPassword;
  window.garakShowSetPassword = showSetPassword;

  // الخروج لازم يخلص دايمًا — أي عمل على الشبكة أو الـservice worker بيتقص بـمهلة،
  // ولو signOut نفسه فشل بنمسح الجلسة محليًا عشان ما يعلّقش أبدًا.
  let _signingOut = false;
  async function doCloudSignOut() {
    if (_signingOut) return;
    _signingOut = true;
    try {
      const btn = document.getElementById("cl-out");
      if (btn) { btn.disabled = true; btn.textContent = "جارٍ الخروج…"; }
    } catch (e) {}
    try {
      await _withTimeout(releasePushDevice(), 900);
    } catch (e) {}
    let ok = false;
    try {
      const r = await _withTimeout(db.auth.signOut(), 3000);
      ok = !!(r && !r.error);
    } catch (e) { ok = false; }
    if (!ok) {
      // فشل الخروج من السيرفر (شبكة/مهلة): نمسح جلسة Supabase من الجهاز يدويًا
      try {
        Object.keys(localStorage)
          .filter(k => k.startsWith("sb-") && k.includes("auth-token"))
          .forEach(k => localStorage.removeItem(k));
      } catch (e) {}
    }
    try { localStorage.removeItem("garak_notif_ask_pending_v1"); } catch (e) {}
    location.reload();
  }
  if (window.GARAK_CLOUD) window.GARAK_CLOUD.signOut = doCloudSignOut;
  // أول ما الصفحة تفتح بحساب داخل: نتأكد إن اشتراك الجهاز (لو موجود) باسمه
  setTimeout(() => {
    // نفس مسار الاشتراك الذكي: بيجدّد الاشتراك لو السيرفر شال صف الجهاز (endpoint ميت)
    if (typeof subscribeUserWebPush === "function") {
      Promise.resolve(subscribeUserWebPush({ auto: true })).catch(() => {});
    } else {
      claimPushDevice();
    }
  }, 2500);

  // Hide Admin navigation tabs for non-admins in cloud mode
  if (!admin) {
    document.querySelectorAll('[data-mode="admin"]').forEach(el => el.classList.add("hidden"));
    // Mobile nav uses flexible horizontal scroll strip so hiding Admin keeps balanced tabs
  }

  const clean = l => {
    const { _cloud, _owner, _approved, ownerPinHash, ownerSalt, views, clicks, reviews, _updatedAt, _pending, ...d } = l;
    // v239: أي مفتاح داخلي بيبدأ بـ_ مايتخزنش في السحابة (كان _saveFailed/_saveErrMsg بيتحفظوا مع النشاط)
    for (const k in d) if (k.charAt(0) === "_") delete d[k];
    return d;
  };
  const sig = l => JSON.stringify(admin ? { d: clean(l), _approved: l._approved !== false } : clean(l));
  // مقارنة لا تتأثر بترتيب المفاتيح (jsonb يعيد ترتيبها)
  const stable = v => JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x);
  // دمج ثلاثي: ما غيّرته أنا يبقى، وما غيّره غيري يُؤخذ من الخادم
  function mergeServer(l, cur) {
    const raw = seen.has(l.id) ? JSON.parse(seen.get(l.id)) : {};
    const base = (admin ? raw.d : raw) || {};
    const mine = clean(l), theirs = clean(cur.data || {});
    let conflict = false;
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      if (k === "id") continue;
      const a = stable(mine[k]), b = stable(theirs[k]), o = stable(base[k]);
      if (a === b || (a !== o && b === o)) continue;
      if (a !== o) conflict = true;
      if (k in theirs) l[k] = theirs[k]; else delete l[k];
    }
    if (!admin || (l._approved !== false) === raw._approved) l._approved = !!cur.approved;
    l._owner = cur.owner;
    l._updatedAt = cur.updated_at;
    seen.set(l.id, sig({ ...theirs, id: l.id, _approved: !!cur.approved }));
    return conflict;
  }
  const seen = new Map();
  // v241: تعديلات محلية اتعارضت مع نسخة السيرفر — بنحتفظ بيها لحد ما صاحبها يختار «احتفظ بتعديلي»
  const conflictLocal = new Map();

  // Always mount the login/account bar immediately so it never disappears if a DB query fails
  const googleEnabled = !!(window.GARAK_CONFIG && window.GARAK_CONFIG.googleAuth);
  const box = document.createElement("div");
  box.id = "garak-auth-bar";
  box.style.cssText = "position:relative;z-index:20";
  box.innerHTML = user
    ? `<div id="garak-auth-bar-inner"><span style="display:inline-flex;align-items:center;gap:6px;min-width:0"><span style="width:7px;height:7px;border-radius:999px;background:#10B981;flex-shrink:0"></span><b id="cl-user-email" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></b>${admin ? '<span style="background:#0F2342;color:#F6B21B;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:700;flex-shrink:0">مشرف</span>' : ""}</span><span style="display:inline-flex;gap:6px;flex-shrink:0"><button id="cl-pass-change" type="button" style="color:#164A8A;border:1px solid #CBD5E1;background:#fff;padding:3px 10px;border-radius:8px;font-size:12px;font-weight:700">كلمة المرور</button><button id="cl-out" type="button" style="color:#0F2342;border:1px solid #CBD5E1;background:#fff;padding:3px 10px;border-radius:8px;font-size:12px;font-weight:700">خروج</button></span></div>`
    : `<div id="garak-auth-bar-inner" style="justify-content:center"><button id="cl-in" type="button" style="color:#164A8A;font-weight:700;padding:2px 8px;text-decoration:underline">تسجيل الدخول</button></div>
       <div id="cl-form" hidden style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center">
         <input id="cl-mail" type="email" placeholder="البريد الإلكتروني" style="padding:7px 10px;border:1px solid #ccc;border-radius:8px;max-width:100%">
         <input id="cl-pass" type="password" placeholder="كلمة المرور (6 أحرف على الأقل)" style="padding:7px 10px;border:1px solid #ccc;border-radius:8px;max-width:100%">
         <button id="cl-login" type="button" style="padding:7px 14px;min-height:44px;background:#F6B21B;color:#0F2342;border-radius:8px;font-weight:700">دخول</button>
         <button id="cl-signup" type="button" style="padding:7px 14px;border:1px solid #0F2342;border-radius:8px;font-weight:700">إنشاء حساب جديد</button>
         <button id="cl-forgot" type="button" style="padding:6px 10px;min-height:36px;border:none;background:transparent;color:#164A8A;font-size:12px;font-weight:800;text-decoration:underline">نسيت كلمة المرور؟</button>
         ${googleEnabled ? `<button id="cl-google" type="button" style="padding:7px 14px;background:#fff;color:#0F2342;border:1px solid #CBD5E1;border-radius:8px;font-weight:700;display:inline-flex;align-items:center;gap:6px">
           <span style="display:inline-flex;width:16px;height:16px;border-radius:999px;background:#4285F4;color:#fff;font-size:11px;font-weight:900;align-items:center;justify-content:center">G</span>
           الدخول بحساب Google
         </button>` : ""}
       </div>`;
  if (_startHash.includes("type=recovery")) {
    // رابط استعادة كلمة المرور: نطلب كلمة جديدة على طول
    setTimeout(() => showSetPassword("recovery"), 400);
  } else if (_startHash.includes("error_description") && _startHash.includes("otp_expired")) {
    setTimeout(() => showToast("رابط الاستعادة انتهت صلاحيته — اطلب رابط جديد من «نسيت كلمة المرور؟»"), 600);
  }
  if (location.hash.includes("type=signup") || location.hash.includes("access_token=")) {
    setTimeout(() => showToast("تم تأكيد بريدك الإلكتروني بنجاح! أهلاً بك في جارك 🎉"), 400);
  }
  const bannerWrap = document.getElementById("site-banner-wrap");
  if (bannerWrap) bannerWrap.after(box); else document.querySelector("main").before(box);
  const $ = id => box.querySelector("#" + id);
  if (user) {
    $("cl-user-email").textContent = user.email;
    $("cl-out").onclick = () => { doCloudSignOut(); };
    const _pwBtn = $("cl-pass-change");
    if (_pwBtn) _pwBtn.onclick = () => showSetPassword("change");
  } else {
    $("cl-in").onclick = () => { $("cl-form").hidden = !$("cl-form").hidden; };
    const _forgotBtn = $("cl-forgot");
    if (_forgotBtn) _forgotBtn.onclick = () => showForgotPassword($("cl-mail").value.trim());
    $("cl-login").onclick = async () => {
      const cred = { email: $("cl-mail").value.trim(), password: $("cl-pass").value };
      const r = await db.auth.signInWithPassword(cred);
      if (r.error || !r.data.session) return showToast("تعذّر الدخول: تحقق من البريد وكلمة المرور");
      // نسأله على التنبيهات بعد ما الصفحة تحمّل — مرة واحدة في نفس لحظة الدخول
      try { localStorage.setItem("garak_notif_ask_pending_v1", "login"); } catch (e) {}
      location.reload();
    };
    $("cl-signup").onclick = async () => {
      const cred = { email: $("cl-mail").value.trim(), password: $("cl-pass").value };
      if (!cred.email || cred.password.length < 6) return showToast("أدخل بريداً صحيحاً وكلمة مرور من 6 أحرف على الأقل");
      const redirectUrl = window.location.origin + window.location.pathname;
      const r = await db.auth.signUp({ ...cred, options: { emailRedirectTo: redirectUrl } });
      if (r.error) return showToast("تعذّر إنشاء الحساب: قد يكون البريد مسجلاً مسبقاً");
      if (!r.data.session) return showToast("تم إنشاء الحساب! افحص بريدك الإلكتروني لتأكيد التسجيل ثم سجّل الدخول");
      try { localStorage.setItem("garak_notif_ask_pending_v1", "signup"); } catch (e) {}
      location.reload();
    };
    const _gBtn = $("cl-google");
    if (_gBtn) {
      _gBtn.onclick = async () => {
        const redirectUrl = window.location.origin + window.location.pathname;
        const { error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectUrl } });
        if (error) showToast("الدخول بحساب Google غير مفعّل بعد في لوحة Supabase");
      };
    }
  }

  async function fetchAllRows(table, selectCols, orderCol) {
    const pageSize = 500;
    const maxPages = 10;
    let all = [];
    for (let p = 0; p < maxPages; p++) {
      let q = db.from(table).select(selectCols).range(p * pageSize, (p + 1) * pageSize - 1);
      if (orderCol) q = q.order(orderCol, { ascending: false });
      const { data, error: err } = await q;
      if (err) return { data: all.length ? all : null, error: err };
      if (Array.isArray(data)) all = all.concat(data);
      if (!Array.isArray(data) || data.length < pageSize) break;
    }
    return { data: all, error: null };
  }

  const { data: rows, error } = await fetchAllRows("listings", "id,owner,data,approved,views,clicks,updated_at");
  window.__garakCloudLoading = false;
  if (error) {
    if ((!state.listings || state.listings.length === 0) && typeof window.ensureGarakOfflineSeed === "function") {
      window.ensureGarakOfflineSeed();
    }
    return showToast("تعذّر الاتصال بقاعدة البيانات، تعرض النسخة المحفوظة على جهازك");
  }

  // Load public reviews grouped by listing_id (paginated)
  let reviewsByListing = {};
  try {
    const { data: rRows } = await fetchAllRows("reviews", "id,listing_id,author,stars,text,created_at,approved", "created_at");
    if (Array.isArray(rRows)) {
      rRows.forEach(r => {
        if (!reviewsByListing[r.listing_id]) reviewsByListing[r.listing_id] = [];
        reviewsByListing[r.listing_id].push({ id: r.id, author: r.author, stars: r.stars, text: r.text, approved: r.approved });
      });
    }
  } catch (e) {}

  const ids = new Set(rows.map(r => r.id));
  // تعديل لم يُرفع (انقطاع الشبكة) يبقى ما دامت نسخة الخادم لم تتغير
  const pending = new Map(state.listings.filter(l => l._pending && l._cloud).map(l => [l.id, l]));
  const serverSigs = new Map();
  state.listings = [
    ...rows.map(r => {
      const server = {
      ...r.data,
      views: Number(r.views) || 0,
      clicks: Number(r.clicks) || 0,
      id: r.id,
      reviews: reviewsByListing[r.id] || [],
      _cloud: true,
      _owner: r.owner,
      _approved: !!r.approved,
      _updatedAt: r.updated_at
      };
      // v241: كل صف جاي من السيرفر يتعلّم كمتزامن — قبل كده كان بيتعلّم بس اللي عليه تعديل معلّق،
      // فكان push بيعمل UPDATE لكل الأنشطة (80 كتابة) عند كل فتحة، ويحرّك updated_at من غير داعي.
      serverSigs.set(r.id, sig(server));
      const local = pending.get(r.id);
      if (local && (admin || r.owner === user?.id)) {
        if (Date.parse(local._updatedAt) === Date.parse(r.updated_at)) {
          serverSigs.set(r.id, sig(server));
          return { ...local, views: server.views, clicks: server.clicks, reviews: server.reviews, _owner: r.owner, _approved: admin ? local._approved : server._approved };
        }
        // v241: ما نرميش تعديله — بنحتفظ بالنسخة المحلية ونعرض له زرار «احتفظ بتعديلي»
        conflictLocal.set(r.id, local);
        showToast("تعديلك على «" + ((r.data && r.data.name) || r.id) + "» ما اترفعش وتغيّر النشاط بعده — افتح «إحصائياتي ومنتجاتي» واضغط «احتفظ بتعديلي»");
        return { ...server, _conflict: true, _conflictName: (r.data && r.data.name) || r.id };
      }
      return server;
    }),
    ...state.listings.filter(l => !ids.has(l.id) && !l._cloud)
  ];

  // Snapshot ALL existing items so seed listings (ab1..ab18) are NEVER accidentally uploaded by a regular merchant
  state.listings.forEach(l => {
    if (!(l._cloud || !String(l.id).startsWith("l-"))) return;
    const srv = serverSigs.get(l.id);
    // v223: كنا بنعلّم كل نشاط محلي كأنه متزامن (seen = sig) حتى لو مش موجود على السيرفر،
    // فـpush كان بيتخطاه للأبد ومحصلش أي محاولة رفع. نعلّم بس اللي موجود فعلاً على السيرفر.
    if (srv) seen.set(l.id, srv);
  });

  function makeUuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function dataUrlToBlob(dataUrl) {
    const comma = dataUrl.indexOf(",");
    if (comma === -1) throw new Error("Invalid image data URL");
    const meta = dataUrl.slice(5, comma);
    const mimeMatch = meta.match(/^([^;]+)/);
    const mime = (mimeMatch && mimeMatch[1]) || "image/jpeg";
    const b64 = dataUrl.slice(comma + 1);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  async function upload(src) {
    if (!src || !src.startsWith("data:image/")) return src;
    const blob = dataUrlToBlob(src);
    const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
    const path = `${user.id}/${makeUuid()}.${ext}`;
    const { error } = await db.storage.from("photos").upload(path, blob, { contentType: blob.type });
    if (error) throw error;
    return db.storage.from("photos").getPublicUrl(path).data.publicUrl;
  }

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function ownerIdFor(l) {
    const o = l && l._owner;
    return (typeof o === "string" && UUID_RE.test(o)) ? o : user.id;
  }
  // v229: أول ما النت يرجع، نرفع التعديلات المعلّقة فورًا من غير تدخّل
  try {
    window.addEventListener("online", function () {
      try { failedSigs.clear(); retryCount.clear(); } catch (e) {}
      try { queue = queue.then(push); } catch (e) {}
    });
  } catch (e) {}
  let queue = Promise.resolve();
  const failedSigs = new Map();
  const retryCount = new Map(); // v229: عدّاد محاولات لكل نشاط (في الذاكرة بس، مش بيتخزن)
  // v246: رفع تعديلات صاحب رابط المالك (بدون حساب) — دالة واحدة على السيرفر بتحفظ الحقول المسموحة بس
  async function pushOwnerLink() {
    if (!ownerLink) return;
    const l = state.listings.find(x => x && x.id === ownerLink.listingId);
    if (!l) return;
    const curSig = sig(l);
    if (seen.get(l.id) === curSig) return;
    if (failedSigs.get(l.id) === curSig) return;
    try {
      const { data, error } = await db.rpc("owner_link_save", { p_token: ownerLink.token, p_patch: clean(l) });
      if (error) throw error;
      if (data !== "OK") throw new Error(String(data || "تعذّر الحفظ"));
      l._pending = false;
      l._saveFailed = false; l._saveErrMsg = ""; l._saveFailedAt = 0;
      failedSigs.delete(l.id); retryCount.delete(l.id);
      seen.set(l.id, curSig);
      localSave();
    } catch (e) {
      failedSigs.set(l.id, curSig);
      l._pending = false; l._saveFailed = true; l._saveErrMsg = (e && e.message) ? String(e.message).slice(0, 120) : "تعذّر الحفظ";
      try { localSave(); } catch (e2) {}
      try { if (typeof renderProvider === "function") renderProvider(); } catch (e3) {}
      try { if (typeof showToast === "function") showToast("مقدرناش نحفظ تعديلك — اتأكد إن الرابط لسه شغال وحاول تاني"); } catch (e4) {}
    }
  }
  async function push() {
    if (!user && ownerLink) return pushOwnerLink();
    if (!user) return;
    let dirty = false;
    for (const l of [...state.listings]) {
      const isNewLocal = !l._cloud && String(l.id).startsWith("l-");
      const canPush = admin || isNewLocal || (l._cloud && l._owner === user.id);
      if (!canPush) continue;
      const curSig = sig(l);
      if (seen.get(l.id) === curSig) continue;
      if (failedSigs.get(l.id) === curSig) continue;
      try {
        if (!isNewLocal && l._updatedAt) {
          const { data: cur, error: curErr } = await db.from("listings").select("owner,data,approved,updated_at").eq("id", l.id).maybeSingle();
          if (curErr) throw curErr;
          if (cur && Date.parse(cur.updated_at) !== Date.parse(l._updatedAt)) {
            if (mergeServer(l, cur)) showToast("عُدّل هذا النشاط من جهاز آخر في نفس الحقل؛ أبقينا النسخة الأحدث، أعد تعديلك");
            try { const _c = gkCardFor(l.id); if (_c) gkPatchCard(_c, l); } catch (e) {}
            if (sig(l) === seen.get(l.id)) { l._pending = false; localSave(); continue; }
          }
        }
        l.image = await upload(l.image);
        for (const it of (l.items || [])) {
          if (it.image) it.image = await upload(it.image);
        }
        // الملكية بتتغيّر بس من دوال المشرف (ربط/فك/اعتماد طلب) — مش من الحفظ العادي.
        // قبل كده كان كل حفظ يبعت المالك القديم ويكسر الربط اللي لسه اتعمل.
        const isInsert = isNewLocal && !ids.has(l.id);
        const payload = { id: l.id, data: clean(l) };
        // v221: _owner ممكن يكون علامة نصية زي "owner" (أنشطة صاحب التطبيق) — العمود uuid فكان
        // بيفشل بـ 22P02 عند أول إدخال. بنبعت uuid صالح أو حساب المستخدم الحالي.
        if (isInsert) payload.owner = ownerIdFor(l);
        if (admin) payload.approved = l._approved !== false;
        // مهم: upsert بيخلّي قاعدة البيانات تفحص سياسة «الإضافة» (with check owner = auth.uid())
        // على الصف المقترح، والصف هنا جاي من غير owner — فالـ RLS بيرفضه
        // حتى لو النشاط ملك صاحبه. عشان كده: إضافة = insert، وتعديل نشاط موجود = update مباشر.
        const op = isInsert
          ? db.from("listings").insert(payload)
          : db.from("listings").update(payload).eq("id", l.id);
        const { data: saved, error } = await op.select("updated_at");
        if (error) throw error;
        if (!isInsert && (!saved || !saved.length)) {
          // مفيش صف اتعدّل: يا النشاط مش موجود، يا الحساب مش مالكه
          if (!admin) throw new Error("42501 listing not updated (no rows)");
          const { data: ins, error: insErr } = await db.from("listings")
            .insert({ ...payload, owner: ownerIdFor(l), approved: l._approved !== false })
            .select("updated_at");
          if (insErr) throw insErr;
          if (ins?.[0]) l._updatedAt = ins[0].updated_at;
        }
        if (saved?.[0]) l._updatedAt = saved[0].updated_at;
        l._pending = false;
        if (l._saveFailed || l._saveFailedAt) {
          // ننضف العلم من كل نسخة بنفس المعرّف (ممكن يكون فيه نسخة مكررة في الحالة)
          state.listings.forEach(function (x) {
            if (x && x.id === l.id) { x._saveFailed = false; x._saveErrMsg = ""; x._saveFailedAt = 0; }
          });
          try { if (typeof renderProvider === "function") renderProvider(); } catch (e) {}
        }
        failedSigs.delete(l.id);
        retryCount.delete(l.id);
        l._cloud = true;
        if (isInsert) l._owner = payload.owner;
        if (admin) l._approved = payload.approved;
        else if (isNewLocal) l._approved = false;
        ids.add(l.id);
        seen.set(l.id, sig(l));
        dirty = true; // v224: حفظ واحد بعد الحلقة بدل حفظ لكل نشاط
        if (!admin && isNewLocal) showToast("تم الإرسال بنجاح. يظهر المحل الجديد للجميع بعد موافقة الإدارة");
      } catch (e) {
        failedSigs.set(l.id, curSig);
        // v229: محاولة تلقائية تانية بعد شوية بدل ما التعديل يقعد معلّق لحد ما المستخدم يدوس «حاول تاني»
        try {
          const _tries = (retryCount.get(l.id) || 0) + 1;
          retryCount.set(l.id, _tries);
          if (_tries <= 5) {
            setTimeout(function () {
              try {
                if (typeof navigator !== "undefined" && navigator.onLine === false) return; // نستنى حدث online
                failedSigs.delete(l.id);
                queue = queue.then(push);
              } catch (er) {}
            }, 12000 * _tries);
          }
        } catch (er) {}
        // الحفظ فشل: التعديل يفضل محلي بس، فلازم يبان للمالك إنه مش منشور
        l._saveFailed = true;
        l._saveFailedAt = Date.now();
        l._saveErrMsg = [String((e && (e.code || e.status)) || "").trim(), String((e && (e.message || e.error_description)) || "")].filter(Boolean).join(" · ") || "تعذّر الحفظ";
        l._pending = true;
        try { if (typeof renderProvider === "function") renderProvider(); } catch (er) {}
        console.error("push listing failed:", l.id, e);
        const msg = String((e && (e.message || e.error_description)) || "").toLowerCase();
        if (msg.includes("413") || msg.includes("maximum allowed size") || msg.includes("exceeded")) {
          showToast("الصورة أكبر من الحجم المسموح (500 كيلوبايت)، اختر صورة أصغر");
        } else if (msg.includes("row-level security") || msg.includes("permission") || msg.includes("42501")) {
          showToast("تعذّر حفظ هذا النشاط لعدم توفر صلاحية تعديله");
        } else if (msg.includes("duplicate") || msg.includes("23505")) {
          showToast("هذا النشاط محفوظ بالفعل في القاعدة");
        } else {
          showToast("لم تُحفظ التغييرات في القاعدة، حاول مرة أخرى");
        }
      }
    }
    if (dirty) localSave();
    if (admin) {
      for (const id of [...seen.keys()]) {
        if (!state.listings.some(l => l.id === id) && ids.has(id)) {
          const { error } = await db.from("listings").delete().eq("id", id);
          if (!error) { seen.delete(id); ids.delete(id); }
        }
      }
    }
  }

  const mine = state.listings.filter(l => l._owner === user?.id).map(l => l.id);
    if (user && mine.length && !admin) {
      ownerSession = { phoneNorm: "cloud", phoneRaw: user.email, listingIds: mine, isAdmin: false };
      if (mode === "provider") renderProvider();
    }
    const localSave = saveState;
  saveState = () => {
    state.listings.forEach(l => { if (l._cloud && user && (admin || l._owner === user.id) && seen.has(l.id) && seen.get(l.id) !== sig(l)) l._pending = true; });
    localSave(); queue = queue.then(push);
  };

  // Refresh delivery UI & local cache using parallel-loaded data
  cacheDeliveryLocal();
  if (typeof renderDeliveryView === "function") renderDeliveryView();
  // Silently keep logged-in user's push subscription fresh (for closed-app response notifications)
  if (user && "Notification" in window && Notification.permission === "granted" && typeof subscribeUserWebPush === "function") {
    setTimeout(() => {
      Promise.resolve(subscribeUserWebPush({ auto: true })).then((r) => {
        if (r && !r.ok && r.reason === "resubscribe_failed" && typeof showToast === "function") {
          showToast("تعذّر تجديد اشتراك التنبيهات — افتح مركز التنبيهات واضغط «تحديث الاشتراك»");
        }
      }).catch(() => {});
    }, 1500);
  }
  syncPendingReviewsToNotifs();
  if (typeof updateNotifBadges === "function") updateNotifBadges();
  refreshGlobalCounters();
  // v225: بعد جلب بيانات السيرفر ما نعيدش رسم الدليل كامل — نعدّل الكروت اللي اتغيرت بس.
  try {
    let structural = false;
    state.listings.forEach(function (it) {
      const card = gkCardFor(it.id);
      if (!card) { structural = true; return; }
      if (gkPatchCard(card, it)) structural = true;
    });
    if (structural) scheduleListingsRefresh();
  } catch (e) { try { renderDirectory(); } catch (e2) {} }
  populateDropdowns();
  // أي نشاط اتزامن مع السيرفر: نشيل أي علم فشل قديم (عشان شريط «مش محفوظ» مايفضلش ظاهر غلط)
  try {
    state.listings.forEach(function (x) {
      if (x && !x._pending) { x._saveFailed = false; x._saveErrMsg = ""; x._saveFailedAt = 0; }
    });
  } catch (e) {}
  try { window.dispatchEvent(new Event("garak:listings-ready")); } catch (e) {}
  if (typeof renderLiveTicker === "function") renderLiveTicker();
  if (window.lucide) lucide.createIcons();
  queue = queue.then(push);

  // إعدادات الموقع المشتركة: تحميل أول مرة + متابعة أي تعديل من المشرف
  loadSharedSettings();
  try {
    db.channel("garak-live-settings")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, payload => {
        if (payload && payload.new && payload.new.data) applySharedSettings(payload.new.data);
      })
      .subscribe();
  } catch (e) {}

  // Realtime live updates for ALL tables (reviews, courier_reviews, couriers, delivery_orders, listings)
  try {
    const refreshBadgesNow = () => { if (typeof updateNotifBadges === "function") updateNotifBadges(); };
    const refreshAdminNow = () => {
      if (!admin || typeof mode === "undefined" || mode !== "admin") return;
      if (typeof renderAdminContent === "function") renderAdminContent();
      else {
        if (activeAdminTab === "couriers" && typeof renderAdminCouriers === "function") renderAdminCouriers();
        if (activeAdminTab === "orders" && typeof renderAdminOrders === "function") renderAdminOrders();
      }
    };

    db.channel("garak-live-reviews")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "reviews" }, payload => {
        const rv = payload.new;
        if (!rv) return;
        const shop = state.listings.find(x => x.id === rv.listing_id);
        const shopName = shop ? shop.name : "نشاط";
        if (shop && !shop.reviews.some(x => x.id === rv.id)) {
          shop.reviews.unshift({ id: rv.id, author: rv.author, stars: rv.stars, text: rv.text, approved: !!rv.approved });
        }
        refreshBadgesNow();
        if (admin) {
          pushNotification("engage", `تقييم جديد (${rv.stars} ★) على ${shopName}`, `${rv.author}: ${rv.text}`, { revId: rv.id, listingId: rv.listing_id });
          refreshAdminNow();
          showLiveAlert(
            `تقييم جديد بانتظار موافقتك (${rv.stars} ★)`,
            `${shopName} — ${rv.author}: ${rv.text}`,
            "مراجعة الآن",
            () => {
              switchMode("admin");
              document.querySelector('[data-atab="reviews"]')?.click();
            }
          );
        } else if (rv.approved) {
          renderDirectory();
          if (activeDetailId === rv.listing_id && !document.getElementById("modal-detail")?.classList.contains("hidden")) openDetail(rv.listing_id, true);
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "reviews" }, payload => {
        const rv = payload.new;
        if (!rv) return;
        const shop = state.listings.find(x => x.id === rv.listing_id);
        const shopName = shop ? shop.name : "نشاط";
        if (shop) {
          const ex = (shop.reviews || []).find(x => x.id === rv.id);
          if (ex) { ex.approved = !!rv.approved; ex.text = rv.text; ex.stars = rv.stars; }
          else if (rv.approved) shop.reviews.unshift({ id: rv.id, author: rv.author, stars: rv.stars, text: rv.text, approved: true });
        }
        renderDirectory();
        refreshBadgesNow();
        refreshAdminNow();
        if (typeof renderLiveTicker === "function") renderLiveTicker();
        if (activeDetailId === rv.listing_id && !document.getElementById("modal-detail")?.classList.contains("hidden")) openDetail(rv.listing_id, true);
        if (rv.approved === true) {
          showLiveAlert(
            `تقييم جديد معتمد (${rv.stars} ★)`,
            `${shopName} — ${rv.author}: ${rv.text}`,
            "مشاهدة النشاط",
            () => openDetail(rv.listing_id)
          );
        }
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "reviews" }, payload => {
        const oldId = payload.old?.id;
        if (!oldId) return;
        state.listings.forEach(sh => { if (Array.isArray(sh.reviews)) sh.reviews = sh.reviews.filter(x => x.id !== oldId); });
        renderDirectory();
        refreshBadgesNow();
        refreshAdminNow();
      })
      .subscribe();

    db.channel("garak-live-courier-reviews")
      .on("postgres_changes", { event: "*", schema: "public", table: "courier_reviews" }, payload => {
        const row = payload.new;
        if (payload.eventType === "DELETE" && payload.old?.id) {
          courierReviewsData = courierReviewsData.filter(r => r.id !== payload.old.id);
        } else if (row && row.id) {
          const idx = courierReviewsData.findIndex(r => r.id === row.id);
          if (idx >= 0) courierReviewsData[idx] = { ...courierReviewsData[idx], ...row };
          else courierReviewsData.unshift(row);
          if (payload.eventType === "INSERT" && admin) {
            const c = couriersData.find(x => x.id === row.courier_id);
            const cName = c ? c.name : "مندوب";
            pushNotification("engage", `تقييم مندوب جديد (${row.stars || 5} ★) — ${cName}`, `${row.author || "عميل"}: ${row.text || ""}`, { courierId: row.courier_id });
            showLiveAlert(
              `تقييم مندوب جديد (${row.stars || 5} ★)`,
              `${cName} — ${row.author || "عميل"}: ${row.text || ""}`,
              "مراجعة الآن",
              () => {
                switchMode("admin");
                document.querySelector('[data-atab="reviews"]')?.click();
              }
            );
          }
        }
        renderDeliveryView();
        refreshBadgesNow();
        refreshAdminNow();
      })
      .subscribe();

    db.channel("garak-live-delivery")
      .on("postgres_changes", { event: "*", schema: "public", table: "couriers" }, payload => {
        const row = payload.new;
        if (payload.eventType === "DELETE" && payload.old?.id) {
          couriersData = couriersData.filter(c => c.id !== payload.old.id);
        } else if (row && row.id) {
          const idx = couriersData.findIndex(c => c.id === row.id);
          if (idx >= 0) couriersData[idx] = { ...couriersData[idx], ...row };
          else couriersData.unshift(row);
          if (payload.eventType === "INSERT" && admin && !row.approved) {
            pushNotification("register", `مندوب توصيل جديد بانتظار الاعتماد`, `${row.name} — ${row.vehicle} (${row.village})`, { courierId: row.id });
            showLiveAlert("طلب تسجيل مندوب جديد", `${row.name} • ${row.vehicle} (${row.village})`, "مراجعة الآن", () => {
              switchMode("admin");
              document.querySelector('[data-atab="couriers"]')?.click();
            });
          }
        }
        renderDeliveryView();
        refreshBadgesNow();
        refreshAdminNow();
        if (typeof renderLiveTicker === "function") renderLiveTicker();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "delivery_orders" }, payload => {
        const row = payload.new;
        if (payload.eventType === "DELETE" && payload.old?.id) {
          deliveryOrdersData = deliveryOrdersData.filter(o => o.id !== payload.old.id);
        } else if (row && row.id) {
          const idx = deliveryOrdersData.findIndex(o => o.id === row.id);
          if (idx >= 0) deliveryOrdersData[idx] = { ...deliveryOrdersData[idx], ...row };
          else deliveryOrdersData.unshift(row);
          if (payload.eventType === "INSERT" && (admin || row.owner !== user?.id)) {
            showLiveAlert("طلب توصيل جديد 🛵", `${row.pickup_place} ← ${row.dropoff_area}`, "عرض الطلبات", () => {
              if (admin) {
                switchMode("admin");
                document.querySelector('[data-atab="orders"]')?.click();
              } else {
                switchMode("delivery");
              }
            });
          }
        }
        renderDeliveryView();
        refreshBadgesNow();
        refreshAdminNow();
      })
      .subscribe();

    // طلبات ربط الأنشطة: بث لحظي للمشرف — عشان الطلب يظهر له بدل ما يقعد مستني
    // ما يفتح لوحة الإدارة. (محتاج claim_requests تكون في نشرة supabase_realtime.)
    try {
      if (admin) {
        db.channel("garak-live-claims")
          .on("postgres_changes", { event: "*", schema: "public", table: "claim_requests" }, payload => {
            try {
              window.dispatchEvent(new CustomEvent("garak:claims-changed", { detail: { eventType: payload?.eventType || payload?.event || "" } }));
            } catch (e) {}
          })
          .subscribe();
      }
    } catch (e) {}

    // ===== v225: تحديث في المكان بدل إعادة رسم الدليل =====
    // المشكلة: أي تغيير (حتى عدّاد مشاهدات) كان بيعيد بناء ٨٠ كارت → الشاشة تفرغ وتمتلي = اهتزاز.
    // الحل: نعدّل الكارت نفسه لو موجود؛ إعادة الرسم بتحصل بس لو الكارت مش موجود أو محتاج بنية جديدة.
    let _listingsRefreshTimer = null;
    function refreshListingsNow() {
      try { if (typeof renderDirectory === "function") renderDirectory(); } catch (e) {}
      try { refreshGlobalCounters(); } catch (e) {}
      try { refreshBadgesNow(); } catch (e) {}
      try { refreshAdminNow(); } catch (e) {}
      try { if (typeof renderLiveTicker === "function") renderLiveTicker(); } catch (e) {}
    }
    // إعادة رسم كاملة — للحالات النادرة بس (نشاط جديد، أو ظهور/اختفاء أزرار تواصل)
    function scheduleListingsRefresh() {
      if (_listingsRefreshTimer) clearTimeout(_listingsRefreshTimer);
      _listingsRefreshTimer = setTimeout(() => { _listingsRefreshTimer = null; refreshListingsNow(); }, 700);
    }
    window.gkScheduleListingsRefresh = scheduleListingsRefresh;

    // الحقول اللي لو اتغيّرت يبقى محتوى النشاط اتغيّر فعلاً (مش مجرد عدّاد)
    const GK_MATERIAL_FIELDS = ["name", "category", "village", "address", "hours", "phone", "whatsapp", "items", "offer", "image", "active", "open24h"];
    function gkListingMaterialChange(prev, row) {
      if (!prev) return true;
      const d = (row && row.data) || {};
      for (const k of GK_MATERIAL_FIELDS) {
        if (JSON.stringify(prev[k] === undefined ? null : prev[k]) !== JSON.stringify(d[k] === undefined ? null : d[k])) return true;
      }
      if (!!prev._approved !== !!row.approved) return true;
      if ((prev._owner || null) !== (row.owner || null)) return true;
      return false;
    }
    function gkCardFor(id) {
      try {
        // v227: الحاوية الحقيقية اسمها listings-grid (كانت grid — فمافيش كارت كان بيتلاقى، وكل مزامنة كانت بتعيد رسم الدليل كله)
        const g = document.getElementById("listings-grid") || document.getElementById("grid");
        if (!g || !id) return null;
        const btn = g.querySelector('[data-id="' + String(id).replace(/"/g, "") + '"]');
        return btn && btn.closest ? btn.closest(".gk-shop") : null;
      } catch (e) { return null; }
    }
    function gkValidPhone(p) {
      const d = String(p || "").replace(/\D/g, "");
      if (d.length === 5 && d[0] === "1") return true;
      return d.length >= 7 && d.length <= 15;
    }
    function gkWaPhone(item) { return item && (item.whatsapp || item.phone) ? String(item.whatsapp || item.phone) : ""; }
    // بيرجّع true لو محتاج إعادة رسم (بنية الأزرار اتغيّرت)
    function gkPatchCard(card, item) {
      if (!card || !item) return false;
      try {
        const n = card.querySelector(".gk-shop-name");
        if (n && item.name && n.textContent !== item.name) n.textContent = item.name;
      } catch (e) {}
      try {
        const p = card.querySelector(".gk-shop-head p");
        const meta = [item.category, item.village].filter(Boolean).join(" · ");
        if (p && meta && p.textContent !== meta) p.textContent = meta;
      } catch (e) {}
      try {
        const o = card.querySelector(".gk-offer");
        if (o && item.offer) { const t = "🔥 " + String(item.offer).replace(/^\s*(?:🔥|🏷️|🏷)\s*/u,""); if (o.textContent !== t) o.textContent = t; }
      } catch (e) {}
      try {
        const c = card.querySelector(".card-clicks-count");
        if (c) {
          const num = Number(item.clicks) || 0;
          const html = num > 0 ? '<i data-lucide="message-circle" class="w-3.5 h-3.5"></i> ' + num + ' تواصل مباشر' : "";
          if (c.innerHTML !== html) c.innerHTML = html;
        }
      } catch (e) {}
      // أزرار الاتصال/واتساب: لو الحالة اتغيّرت (رقم ظهر أو اختفى) محتاجين إعادة رسم
      try {
        const wa = card.querySelector(".card-wa-btn");
        const call = card.querySelector(".card-call-btn");
        const nophone = card.querySelector(".gk-nophone-btn");
        const hasCall = gkValidPhone(item.phone);
        const hasWa = gkValidPhone(gkWaPhone(item));
        if (hasCall !== !!call || hasWa !== !!wa) return true;
        if (hasCall && call && item.phone) {
          const href = "tel:" + String(item.phone).replace(/[^0-9+]/g, "");
          if (call.getAttribute("href") !== href) call.setAttribute("href", href);
        }
        if (hasWa && wa) {
          const ph = gkWaPhone(item).replace(/\D/g, "").replace(/^0/, "20");
          if (!wa.getAttribute("href") || wa.getAttribute("href").indexOf(ph) === -1) {
            wa.setAttribute("href", "https://wa.me/" + ph);
          }
        }
        if (!hasCall && !hasWa && !nophone) return true;
      } catch (e) {}
      return false;
    }
    function gkRemoveCard(id) {
      const c = gkCardFor(id);
      if (c && c.parentNode) { c.parentNode.removeChild(c); return true; }
      return false;
    }
    // ===== معالج حدث listings: بيرجّع نوع الإجراء (للاختبار) =====
    function gkHandleListingEvent(payload) {
      let material = true;
      let action = "none";
      if (!payload) return action;
      if (payload.eventType === "DELETE" && payload.old && payload.old.id) {
        const id = payload.old.id;
        state.listings = state.listings.filter(x => x.id !== id);
        seen.delete(id); ids.delete(id);
        gkRemoveCard(id);
        return "remove";
      }
      const row = payload.new;
      if (!row || !row.data) return action;
      material = gkListingMaterialChange(state.listings.find(x => x.id === row.id), row);
      const item = { ...row.data, id: row.id };
      if (typeof row.views === "number") item.views = row.views;
      if (typeof row.clicks === "number") item.clicks = row.clicks;
      if (typeof row.approved === "boolean") item.approved = row.approved;
      Object.assign(item, { _cloud: true, _owner: row.owner, _approved: !!row.approved, _updatedAt: row.updated_at });
      const idx = state.listings.findIndex(x => x.id === item.id);
      const held = state.listings[idx];
      if (held && held._pending && Date.parse(held._updatedAt) === Date.parse(row.updated_at)) {
        held.views = item.views; held.clicks = item.clicks;
        const card0 = gkCardFor(held.id);
        if (card0) { gkPatchCard(card0, held); return "counter"; }
        return "none";
      }
      item._pending = false;
      const isNew = idx < 0;
      if (!isNew) {
        const oldRevs = state.listings[idx].reviews || [];
        state.listings[idx] = { ...state.listings[idx], ...item, reviews: item.reviews || oldRevs };
      } else {
        state.listings.unshift({ ...item, reviews: item.reviews || [] });
      }
      const m = state.listings.find(x => x.id === row.id);
      if (m) { seen.set(m.id, sig(m)); ids.add(m.id); }
      // كارت مش موجود (نشاط جديد أو مفلتر) → إعادة رسم واحدة
      const card = gkCardFor(item.id);
      if (!card) { scheduleListingsRefresh(); return isNew ? "render-new" : "render-missing"; }
      if (!material) { gkPatchCard(card, m || item); return "counter"; }
      const needRender = gkPatchCard(card, m || item);
      if (needRender) { scheduleListingsRefresh(); return "render-structure"; }
      try { refreshGlobalCounters(); } catch (e) {}
      return "patch";
    }
    window.gkHandleListingEvent = gkHandleListingEvent;
    window.gkCardFor = gkCardFor;
    window.gkPatchCard = gkPatchCard;
    window.gkApplyListingsPatch = function () {
      let structural = false;
      try {
        state.listings.forEach(function (it) {
          const card = gkCardFor(it.id);
          if (!card) { structural = true; return; }
          if (gkPatchCard(card, it)) structural = true;
        });
      } catch (e) { structural = true; }
      if (structural) scheduleListingsRefresh();
      return structural;
    };

    db.channel("garak-live-listings")
      .on("postgres_changes", { event: "*", schema: "public", table: "listings" }, payload => {
        // v225: تعديل في المكان — مفيش إعادة رسم للدليل مع كل حدث
        try { gkHandleListingEvent(payload); } catch (e) {}
        if (activeDetailId && payload && payload.new && payload.new.id === activeDetailId && !document.getElementById("modal-detail")?.classList.contains("hidden")) openDetail(activeDetailId, true);
      })
      .subscribe();

    db.channel("garak-live-requests")
      .on("postgres_changes", { event: "*", schema: "public", table: "requests" }, payload => {
        const row = payload.new;
        if (payload.eventType === "DELETE" && payload.old?.id) {
          state.requests = (state.requests || []).filter(r => r.id !== payload.old.id);
        } else if (row && row.id) {
          if (row.status !== "open") {
            state.requests = (state.requests || []).filter(r => r.id !== row.id);
          } else {
            const idx = (state.requests || []).findIndex(r => r.id === row.id);
            if (idx >= 0) state.requests[idx] = { ...state.requests[idx], ...row };
            else state.requests.unshift(row);
          }
        }
        if (typeof saveState === "function") saveState();
        if (typeof renderRequests === "function") renderRequests();
        if (typeof updateOpenRequestsBadge === "function") updateOpenRequestsBadge();
      })
      .subscribe();

    // Auto re-sync whenever app returns to foreground or reconnects (Android may pause idle WebSockets)
    let lastResyncAt = 0;
    const resyncAllLive = async () => {
      const now = Date.now();
      if (now - lastResyncAt < 4000) return;
      lastResyncAt = now;
      try {
        const [cRes, crRes, oRes, reqRes] = await Promise.all([
          db.from("couriers").select("*").order("created_at", { ascending: false }),
          db.from("courier_reviews").select("id,courier_id,order_id,author,stars,text,created_at,approved").order("created_at", { ascending: false }).limit(100),
          user ? db.from("delivery_orders").select("*").order("created_at", { ascending: false }).limit(60) : Promise.resolve({ data: null }),
          db.from("requests").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(50)
        ]);
        if (Array.isArray(cRes.data)) couriersData = cRes.data;
        if (Array.isArray(crRes.data)) courierReviewsData = crRes.data;
        if (Array.isArray(oRes.data)) deliveryOrdersData = oRes.data;
        if (Array.isArray(reqRes.data)) {
          state.requests = reqRes.data;
          if (typeof saveState === "function") saveState();
          if (typeof renderRequests === "function") renderRequests();
          if (typeof updateOpenRequestsBadge === "function") updateOpenRequestsBadge();
        }
        cacheDeliveryLocal();
        renderDeliveryView();
        refreshBadgesNow();
        refreshAdminNow();
      } catch (e) {}
    };
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") resyncAllLive(); });
    window.addEventListener("online", resyncAllLive);
  } catch (e) {}
  // إشارة للموقع إن جلسة السحابة جاهزة — كارت المالك بيتحدّث لوحده من غير ما المستخدم يعمل حاجة
  try { window.dispatchEvent(new CustomEvent("garak:cloud-ready", { detail: { user: window.GARAK_CLOUD && window.GARAK_CLOUD.user } })); } catch (e) {}
})();
