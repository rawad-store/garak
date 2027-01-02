const IMAGES = {
      restaurant: "images/dbe08933.webp",
      grocery: "images/c9c926a8.webp",
      bakery: "images/3717eaf2.webp",
      pharmacy: "images/f93942d9.webp",
      craftsmen: "images/5c382521.webp",
      dairy: "images/1ea71d17.webp",
      building: "images/4c682b11.webp",
      bookstore: "images/a5635623.webp"
    };

    // Official Sharqia Governorate Local Units for Abu Hammad (sharkia.gov.eg)
    const ABU_HAMMAD_UNITS = [
      { unit: "وحدة الصوة", villages: ["الصوة", "السناجرة", "صفط الحنة", "العمارة", "الخيس", "عمريط", "عليم", "كشيك"] },
      { unit: "طويحر", villages: ["طويحر", "كفر حافظ", "كفر زيدان منديل", "ميت ردين", "بني جري"] },
      { unit: "العباسة", villages: ["العباسة", "كفر أبو نجم", "السعدية", "منشأة العباسة", "العراقي"] },
      { unit: "النصر بوادي الملاك", villages: ["الحرية", "النصر بوادي الملاك"] },
      { unit: "القطاوية", villages: ["القطاوية"] },
      { unit: "الأسدية", villages: ["الأسدية", "تل مفتاح", "الشيخ جبيل", "بني أيوب"] },
      { unit: "بحطيط", villages: ["بحطيط", "كفر أبومسلم", "كفر عياد"] },
      { unit: "الحلمية", villages: ["الحلمية", "المسيد", "الجعفرية", "شنبارة الطنانات"] },
      { unit: "كفر العزازي", villages: ["كفر العزازي", "عرب الفدان"] }
    ];
    try { window.GARAK_UNITS = UNITS; } catch (e) {};

    const DEFAULT_CATEGORIES = [
      "مكتبات وقرطاسية وطباعة",
      "مطاعم ومأكولات",
      "صيدليات وعيادات",
      "سوبر ماركت وتموين",
      "حرفيون وصيانة",
      "ألبان ومستلزمات زراعية",
      "مخبوزات وحلويات",
      "ملابس جاهزة",
      "مواد بناء وتشطيبات",
      "خدمات حكومية ورسمية"
    ];

    const THEMES = {
      yellow: { brand: "#F6B21B", dark: "#DC9A06", ink: "#10213F", soft: "#FEF3D7", ring: "rgba(246,178,27,0.45)" },
      emerald: { brand: "#10B981", dark: "#059669", ink: "#FFFFFF", soft: "#ECFDF5", ring: "rgba(16,185,129,0.35)" },
      blue: { brand: "#2563EB", dark: "#1D4ED8", ink: "#FFFFFF", soft: "#EFF6FF", ring: "rgba(37,99,235,0.35)" },
      orange: { brand: "#F97316", dark: "#EA580C", ink: "#FFFFFF", soft: "#FFF7ED", ring: "rgba(249,115,22,0.35)" }
    };
    const DEFAULT_SETTINGS = {
      brandName: "جارك",
      brandSub: "جميع قرى مركز أبوحماد • الشرقية",
      heroTitle: "كل محلات وخدمات منطقتك في مكان واحد",
      bannerText: "بيانات حقيقية لمحلات وخدمات مركز أبوحماد وقراه من أدلة عامة رسمية • تواصل واتساب واتصال مباشر بدون عمولة",
      showBanner: true,
      theme: "yellow",
      priceFeatured: 0,
      priceVerified: 0,
      ownerWhatsApp: "201126630356",
      ownerEmail: "tarek500500@gmail.com",
      notifSound: true,
      darkMode: false
    };
    let PLAN_PRICES = { "مجاني": 0, "مميز": 0, "موثق": 0 };
    // سعر الباقة لسه ما اتحددش؟ بنكتب «تُحدّد لاحقاً» بدل ما نعرض صفر
    function planPriceText(v) { const n = Number(v) || 0; return n > 0 ? `${n} ج.م` : "تُحدّد لاحقاً"; }
    const CUSTOM_VAL = "__custom__";
    const STORAGE_KEY = "garak_state_v3";
    try {
      const old = localStorage.getItem("garak_state_v2");
      if (old && !localStorage.getItem(STORAGE_KEY)) {
        const o = JSON.parse(old);
        o.listings = (o.listings || []).filter(l => String(l.id).startsWith("l-"));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(o));
      }
      localStorage.removeItem("garak_state_v2");
    } catch (e) {}

    function esc(s) {
      return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function safeUrl(u, fallback = "images/a5635623.webp") {
      const s = String(u || "").trim();
      if (!s) return fallback;
      if (s.startsWith("images/") || s.startsWith("https://") || s.startsWith("http://") || /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s)) return s;
      return fallback;
    }

    function cleanDigits(p) {
      const arabicMap = { "٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9" };
      return String(p || "").replace(/[٠-٩]/g, d => arabicMap[d]).replace(/\D/g, "");
    }

    function hasValidPhone(phone) {
      const d = cleanDigits(phone);
      if (d.length === 5 && d[0] === "1") return true; // أرقام قصيرة رسمية زي 16789 و19521
      return d.length >= 7 && d.length <= 15;
    }

    // ===== تطبيق أرقام التواصل الموثّقة (data/verified-contacts.js) =====
    function applyVerifiedContacts() {
      try {
        const map = window.GARAK_VERIFIED_CONTACTS;
        if (!map || !Array.isArray(state.listings)) return 0;
        let filled = 0;
        state.listings.forEach(l => {
          const c = map[l.id];
          if (!c || !c.applied || !c.phone) return;
          if (String(l.phone || "").trim()) return;
          l.phone = c.phone;
          l.phoneSource = c.source || "";
          l.phoneLabel = c.label || "";
          filled++;
        });
        return filled;
      } catch (e) { return 0; }
    }

    function isEgyptianMobile(phone) {
      let c = cleanDigits(phone);
      if (c.startsWith("0020")) c = c.slice(3);
      else if (c.startsWith("20") && c.length === 12) c = "0" + c.slice(2);
      return /^01[0125]\d{8}$/.test(c);
    }

    function telLink(phone) {
      let c = cleanDigits(phone);
      if (!c) return "";
      if (c.startsWith("0020")) c = "+20" + c.slice(4);
      else if (c.startsWith("20") && c.length >= 11) c = "+" + c;
      else if (c.startsWith("0") && c.length >= 9) c = "+20" + c.slice(1);
      return c;
    }

    function supportsWhatsApp(phone) {
      return isEgyptianMobile(phone);
    }

    function listingWaPhone(l) {
      if (!l) return "";
      var w = (typeof l.whatsapp === "string" ? l.whatsapp.trim() : "");
      return w || l.phone || "";
    }

    /* v239: رقم التواصل الفعلي = phone وإلا whatsapp (بعض الأنشطة عندها واتساب بس) */
    function contactPhone(l) {
      if (!l) return "";
      const p = String(l.phone || "").trim();
      if (p) return p;
      return String(l.whatsapp || "").trim();
    }

    /* v239: قوائم قسم/قرية الطلب بتتملي مرة واحدة بس في renderRequests — بنضمن إنها مليانة قبل أي اختيار */
    function fillReqSelects() {
      try {
        const cat = document.getElementById("req-category");
        const vil = document.getElementById("req-village");
        if (cat && !cat.options.length) cat.innerHTML = getAllCategories().map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
        if (vil && !vil.options.length) vil.innerHTML = getAllVillages().map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("");
      } catch (e) {}
    }

    /* ===== v239: ذكاء خفيف — مهام JSON قصيرة من garak-ai (بتفشل بصمت وبتتكاش) ===== */
    const _aiTaskCache = new Map();
    async function gkAiTask(task, q, extra) {
      try {
        const cfg = window.GARAK_CONFIG || {};
        const text = String(q || "").trim();
        if (!cfg.url || !cfg.key || !text || !navigator.onLine) return null;
        const key = task + "|" + text.toLowerCase();
        if (_aiTaskCache.has(key)) return _aiTaskCache.get(key);
        const ctrl = new AbortController();
        const tm = setTimeout(() => ctrl.abort(), 7000);
        const res = await fetch(`${String(cfg.url).replace(/\/+$/, "")}/functions/v1/garak-ai`, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
          body: JSON.stringify(Object.assign({ task, q: text.slice(0, 400) }, extra || {})),
          signal: ctrl.signal
        });
        clearTimeout(tm);
        if (!res.ok) return null;
        const d = await res.json().catch(() => null);
        const out = (d && d.ok && d.result) ? d.result : null;
        if (out && _aiTaskCache.size < 60) _aiTaskCache.set(key, out);
        return out;
      } catch (e) { return null; }
    }

    function waLink(phone, text) {
      if (!isEgyptianMobile(phone)) return "";
      let c = cleanDigits(phone);
      if (c.startsWith("0020")) c = c.slice(2);
      else if (c.startsWith("0")) c = "2" + c;
      return `https://wa.me/${c}?text=${encodeURIComponent(text || "")}`;
    }


    function normalizePhone(p) {
      const arabicMap = { "٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9" };
      let clean = String(p || "").replace(/[٠-٩]/g, d => arabicMap[d]).replace(/\D/g, "");
      if (clean.startsWith("0020")) clean = clean.slice(3);
      else if (clean.startsWith("20") && clean.length === 12) clean = clean.slice(1);
      return clean;
    }

    let ownerSession = null;
    let pendingAuthOTPExpires = 0;
    const authAttempts = {};

    /* ===== v248: بوابة تأكيد لكل حذف + زر تراجع ===== */
    // تأكيد إجباري: كتابة كلمة «حذف» + بصمة/قفل الشاشة لو الجهاز بيدعمها (اختياري)
    function gkDangerConfirm(opts) {
      return new Promise(resolve => {
        const o = opts || {};
        const word = String(o.word || "حذف");
        try { const old = document.getElementById("gk-danger"); if (old) old.remove(); } catch (e) {}
        const wrap = document.createElement("div");
        wrap.id = "gk-danger";
        wrap.style.cssText = "position:fixed;inset:0;background:rgba(15,35,66,.6);z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl";
        wrap.innerHTML = `
          <div role="dialog" aria-modal="true" style="background:#fff;border-radius:20px;max-width:380px;width:100%;padding:18px;box-shadow:0 20px 50px rgba(0,0,0,.28);font-family:inherit">
            <div style="display:flex;align-items:center;gap:10px">
              <span style="width:40px;height:40px;border-radius:13px;background:#FEF2F2;color:#B91C1C;display:inline-flex;align-items:center;justify-content:center;font-size:21px;flex:0 0 auto">⚠</span>
              <div style="flex:1;min-width:0">
                <div style="font-size:14.5px;font-weight:900;color:#0F2342">${esc(o.title || "تأكيد الحذف")}</div>
                <div style="font-size:11px;font-weight:800;color:#B91C1C;margin-top:2px">${esc(o.warn || "مش هينفع نرجّعه بعد كده")}</div>
              </div>
            </div>
            ${o.body ? `<div style="font-size:12px;font-weight:700;color:#334155;line-height:1.8;margin-top:10px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:9px 11px">${esc(o.body)}</div>` : ""}
            <div style="margin-top:12px;font-size:11.5px;font-weight:900;color:#0F2342">اكتب كلمة «${esc(word)}» للتأكيد</div>
            <input id="gk-danger-word" type="text" autocomplete="off" style="width:100%;margin-top:6px;border:1.5px solid #CBD5E1;border-radius:12px;padding:10px 12px;font-size:15px;font-weight:900;text-align:center;font-family:inherit;color:#0F2342" placeholder="${esc(word)}">
            <div id="gk-danger-bio-wrap" style="display:none;margin-top:8px">
              <button type="button" id="gk-danger-bio" style="width:100%;border:1px solid #CBD5E1;background:#F8FAFC;border-radius:12px;padding:10px;font-size:12.5px;font-weight:900;color:#0F2342;font-family:inherit">🔒 تأكيد ببصمة / قفل الشاشة</button>
            </div>
            <div style="display:flex;gap:8px;margin-top:12px">
              <button type="button" id="gk-danger-cancel" style="flex:1;border:1px solid #CBD5E1;background:#fff;border-radius:12px;padding:12px;font-size:13px;font-weight:900;color:#0F2342;font-family:inherit">إلغاء</button>
              <button type="button" id="gk-danger-ok" disabled style="flex:1.5;border:0;background:#DC2626;color:#fff;border-radius:12px;padding:12px;font-size:13px;font-weight:900;opacity:.45;font-family:inherit">${esc(o.okText || "حذف نهائي")}</button>
            </div>
          </div>`;
        document.body.appendChild(wrap);
        const inp = wrap.querySelector("#gk-danger-word");
        const ok = wrap.querySelector("#gk-danger-ok");
        let settled = false;
        const done = (v) => { if (settled) return; settled = true; try { wrap.remove(); } catch (e) {} resolve(v); };
        const sync = () => { const on = inp.value.trim() === word; ok.disabled = !on; ok.style.opacity = on ? "1" : ".45"; };
        inp.addEventListener("input", sync);
        wrap.querySelector("#gk-danger-cancel").onclick = () => done(false);
        ok.onclick = () => { if (!ok.disabled) done(true); };
        wrap.addEventListener("click", e => { if (e.target === wrap) done(false); });
        setTimeout(() => { try { inp.focus(); } catch (e) {} }, 60);
        (async () => {
          try {
            if (!window.PublicKeyCredential || !navigator.credentials) return;
            const avail = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
            if (!avail) return;
            wrap.querySelector("#gk-danger-bio-wrap").style.display = "block";
            wrap.querySelector("#gk-danger-bio").onclick = async () => {
              try {
                let idB64 = "";
                try { idB64 = localStorage.getItem("gk_bio_cred") || ""; } catch (e) {}
                if (!idB64) {
                  const raw = "gk-" + Math.random().toString(36).slice(2);
                  const cred = await navigator.credentials.create({ publicKey: {
                    challenge: crypto.getRandomValues(new Uint8Array(32)),
                    rp: { name: "جارك" },
                    user: { id: new TextEncoder().encode(raw), name: "garak-" + raw, displayName: "جارك" },
                    pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
                    authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" },
                    timeout: 60000
                  }});
                  if (!cred) return;
                  idB64 = btoa(String.fromCharCode.apply(null, new Uint8Array(cred.rawId)));
                  try { localStorage.setItem("gk_bio_cred", idB64); } catch (e) {}
                }
                const rawId = Uint8Array.from(atob(idB64), c => c.charCodeAt(0));
                const got = await navigator.credentials.get({ publicKey: {
                  challenge: crypto.getRandomValues(new Uint8Array(32)),
                  allowCredentials: [{ id: rawId, type: "public-key" }],
                  userVerification: "required", timeout: 60000
                }});
                if (got) done(true);
              } catch (e) { showToast("البصمة مش متاحة دلوقتي — اكتب كلمة التأكيد"); }
            };
          } catch (e) {}
        })();
      });
    }
    window.gkDangerConfirm = gkDangerConfirm;

    // ===== v249: الحذف بقى مرحلتين — «محذوف» قابل للرجوع في أي وقت، وبعده «حذف نهائي» =====
    const GK_TRASH_KEY = "garak_trash_v1";
    const GK_RESTORE = {};   // kind -> async(data) => bool
    function gkTrashList() { try { const a = JSON.parse(localStorage.getItem(GK_TRASH_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function gkTrashSave(a) { try { localStorage.setItem(GK_TRASH_KEY, JSON.stringify(a.slice(0, 300))); } catch (e) {} }
    function gkTrashDrop(tid) { gkTrashSave(gkTrashList().filter(x => x.tid !== tid)); }
    function gkTrashAdd(kind, label, data) {
      const e = { tid: "tr" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: kind, label: label, data: (data === undefined ? null : data), ts: Date.now() };
      const a = gkTrashList(); a.unshift(e); gkTrashSave(a);
      return e;
    }
    async function gkTrashRestore(tid) {
      const e = gkTrashList().find(x => x.tid === tid);
      if (!e || typeof GK_RESTORE[e.kind] !== "function") return false;
      let ok = false;
      try { ok = (await GK_RESTORE[e.kind](e.data)) !== false; } catch (err) { ok = false; }
      if (ok) gkTrashDrop(tid);
      return ok;
    }
    // شريط تراجع بعد أي حذف — بيفضل لحد ما يتقفل (مفيش وقت محدد)
    let gkUndoFn = null;
    function gkUndoShow(label, restore) {
      try { const old = document.getElementById("gk-undo-bar"); if (old) old.remove(); } catch (e) {}
      gkUndoFn = restore;
      const bar = document.createElement("div");
      bar.id = "gk-undo-bar";
      bar.style.cssText = "position:fixed;left:12px;right:12px;bottom:86px;z-index:2147482900;background:#0F2342;color:#fff;border-radius:14px;padding:11px 13px;display:flex;align-items:center;gap:10px;box-shadow:0 10px 30px rgba(0,0,0,.3);direction:rtl;font-family:inherit";
      bar.innerHTML = `<span style="flex:1;min-width:0;font-size:12px;font-weight:800;line-height:1.6">${esc(label)}</span>
        <button type="button" id="gk-undo-btn" style="flex:0 0 auto;background:#FFD100;color:#0F2342;border:0;border-radius:10px;padding:8px 14px;font-size:12.5px;font-weight:900;font-family:inherit">تراجع</button>
        <button type="button" id="gk-undo-x" aria-label="إغلاق" style="flex:0 0 auto;background:transparent;color:#94A3B8;border:0;font-size:18px;font-weight:900;padding:0 2px">×</button>`;
      document.body.appendChild(bar);
      const close = () => { try { bar.remove(); } catch (e) {} gkUndoFn = null; };
      bar.querySelector("#gk-undo-x").onclick = close;
      bar.querySelector("#gk-undo-btn").onclick = async () => {
        const fn = gkUndoFn;
        close();
        try { await fn(); showToast("تم الرجوع ✓ — رجع زي ما كان"); } catch (e) { showToast("تعذّر الرجوع — حاول تاني"); }
      };
    }
    window.gkUndoShow = gkUndoShow;
    // سطر «محذوف — استرجاع» في نفس القائمة اللي اتحذف منها (بيفضل للأبد)
    const GK_TRASH_BTN = "background:#FFD100;color:#0F2342;border:0;border-radius:8px;padding:6px 13px;font-size:11.5px;font-weight:900;font-family:inherit;white-space:nowrap";
    const GK_PURGE_BTN = "background:#fff;color:#B91C1C;border:1px solid #FCA5A5;border-radius:8px;padding:5px 10px;font-size:11px;font-weight:900;font-family:inherit;white-space:nowrap";
    function gkDelRow(kind, opts) {
      const o = opts || {};
      const rows = gkTrashList().filter(e => e.kind === kind && (typeof o.match === "function" ? o.match(e) : true));
      if (!rows.length) return "";
      const tag = o.tag === "li" ? "li" : "div";
      const pad = o.cls || "px-3 py-2";
      return rows.map(e => `<${tag} class="${pad} rounded-xl border border-dashed border-zinc-300 bg-zinc-50 text-[11.5px] font-bold text-zinc-500 flex items-center gap-2" data-gk-trash="${esc(e.tid)}">
        <span style="flex:1 1 110px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:normal;line-height:1.45">🗑 ${esc(o.text || "محذوف")}: ${esc(String(e.label || "").replace(/^تم حذف\s*/, ""))}</span>
        <button type="button" data-gk-restore="${esc(e.tid)}" style="${GK_TRASH_BTN}">تراجع</button>
        <button type="button" data-gk-purge="${esc(e.tid)}" style="${GK_PURGE_BTN}">حذف نهائي</button>
      </${tag}>`).join("");
    }
    function gkDelTr(kind, cols) {
      const rows = gkTrashList().filter(e => e.kind === kind);
      if (!rows.length) return "";
      return rows.map(e => `<tr data-gk-trash="${esc(e.tid)}" style="background:#FAFAFA"><td colspan="${Number(cols) || 10}" style="padding:8px 12px;border-top:1px dashed #D4D4D8"><div style="display:flex;align-items:center;gap:8px;font-size:11.5px;font-weight:800;color:#71717A"><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">🗑 محذوف: ${esc(String(e.label || "").replace(/^تم حذف\s*/, ""))}</span><button type="button" data-gk-restore="${esc(e.tid)}" style="${GK_TRASH_BTN}">تراجع</button><button type="button" data-gk-purge="${esc(e.tid)}" style="${GK_PURGE_BTN}">حذف نهائي</button></div></td></tr>`).join("");
    }
    function gkBindRestore(root, after) {
      const rerender = () => { if (typeof after === "function") { try { after(); } catch (e) {} } };
      (root || document).querySelectorAll("[data-gk-restore]").forEach(b => {
        if (b.__gkBound) return;
        b.__gkBound = true;
        b.onclick = async () => {
          b.disabled = true;
          const ok = await gkTrashRestore(b.dataset.gkRestore);
          showToast(ok ? "تم الاسترجاع ✓ — رجع زي ما كان" : "تعذّر الاسترجاع — حاول تاني");
          rerender();
        };
      });
      (root || document).querySelectorAll("[data-gk-purge]").forEach(b => {
        if (b.__gkBound) return;
        b.__gkBound = true;
        b.onclick = async () => {
          const okP = await gkDangerConfirm({ title: "حذف نهائي", body: "هتتشال خلاص ومش هتقدر ترجّعها تاني.", okText: "حذف نهائي" });
          if (!okP) return;
          gkTrashDrop(b.dataset.gkPurge);
          showToast("تم الحذف النهائي");
          rerender();
        };
      });
    }
    // حذف واحد: يتسجل في السلة + شريط تراجع من غير وقت + سطر في نفس المكان
    function gkDel(kind, label, data, after) {
      const e = gkTrashAdd(kind, label, data);
      // نودّي الشاشة لمكان الحذف عشان زرار «تراجع» يبان في وشه
      setTimeout(() => { try { const el = document.querySelector('[data-gk-trash="' + e.tid + '"]'); if (el) el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (err) {} }, 420);
      gkUndoShow(label, async () => {
        const ok = await gkTrashRestore(e.tid);
        if (!ok) throw new Error("restore-failed");
        if (typeof after === "function") { try { after(); } catch (err) {} }
      });
      return e;
    }
    window.gkDel = gkDel;
    window.gkDelRow = gkDelRow;
    window.gkDelTr = gkDelTr;
    window.gkBindRestore = gkBindRestore;
    window.gkTrashList = gkTrashList;
    window.gkTrashRestore = gkTrashRestore;

    // ===== معالجات الاسترجاع لكل نوع حذف (بتشتغل من أي مكان وفي أي وقت) =====
    GK_RESTORE.listing = async d => {
      if (!d || !d.id) return false;
      state.deletedSeedIds = (state.deletedSeedIds || []).filter(x => x !== d.id);
      if (!state.listings.some(x => x.id === d.id)) state.listings.push(d);
      saveState(); populateDropdowns(); renderAdmin(); renderDirectory();
      return true;
    };
    GK_RESTORE.item = async d => {
      if (!d || !d.listingId || !d.item) return false;
      const l = state.listings.find(x => x.id === d.listingId);
      if (!l) return false;
      l.items = l.items || [];
      if (!l.items.some(x => d.item.id && x.id === d.item.id)) l.items.push(d.item);
      saveState(); renderProvider();
      return true;
    };
    GK_RESTORE.review = async d => {
      if (!d || !d.listingId || !d.review) return false;
      const l = state.listings.find(x => x.id === d.listingId);
      if (!l) return false;
      l.reviews = l.reviews || [];
      if (!l.reviews.some(x => d.review.id && x.id === d.review.id)) l.reviews.push(d.review);
      saveState(); renderAdminContent();
      return true;
    };
    GK_RESTORE.category = async d => {
      if (!d) return false;
      state.customCategories = state.customCategories || [];
      if (!state.customCategories.includes(d)) state.customCategories.push(d);
      saveState(); populateDropdowns(); renderAdminContent(); pushSharedSettings();
      return true;
    };
    GK_RESTORE.village = async d => {
      if (!d) return false;
      state.customVillages = state.customVillages || [];
      if (!state.customVillages.includes(d)) state.customVillages.push(d);
      saveState(); populateDropdowns(); renderAdminContent(); pushSharedSettings();
      return true;
    };
    GK_RESTORE.offer = async d => {
      if (!d || !d.listingId) return false;
      const l = state.listings.find(x => x.id === d.listingId);
      if (!l) return false;
      l.offer = d.offer || "";
      saveState(); renderProvider();
      const inp = document.getElementById("prov-deal-input"); if (inp) inp.value = l.offer;
      return true;
    };
    GK_RESTORE.courier = async d => {
      if (!d || !d.id) return false;
      const rr = await window.GARAK_CLOUD?.restoreCourier?.(d);
      if (!rr?.ok) { showToast(rr?.error || "تعذّر الاسترجاع"); return false; }
      if (!couriersData.some(x => x.id === d.id)) couriersData.push(d);
      renderAdminCouriers(); renderDeliveryView();
      return true;
    };
    GK_RESTORE.courierReview = async d => {
      if (!d || !d.id) return false;
      const rr = await window.GARAK_CLOUD?.restoreCourierReview?.(d);
      if (!rr?.ok) { showToast(rr?.error || "تعذّر الاسترجاع"); return false; }
      if (!courierReviewsData.some(x => x.id === d.id)) courierReviewsData.push(d);
      renderAdminContent(); renderDeliveryView();
      return true;
    };
    GK_RESTORE.order = async d => {
      if (!d || !d.id) return false;
      const rr = await window.GARAK_CLOUD?.restoreDeliveryOrder?.(d);
      if (!rr?.ok) { showToast(rr?.error || "تعذّر الاسترجاع"); return false; }
      if (!deliveryOrdersData.some(x => x.id === d.id)) deliveryOrdersData.push(d);
      renderAdminOrders(); renderDeliveryView();
      return true;
    };
    GK_RESTORE.orders = async d => {
      const list = (d && Array.isArray(d.items)) ? d.items : [];
      if (!list.length) return false;
      let any = false;
      for (const o of list) {
        const rr = await window.GARAK_CLOUD?.restoreDeliveryOrder?.(o);
        if (rr?.ok) { any = true; if (!deliveryOrdersData.some(x => x.id === o.id)) deliveryOrdersData.push(o); }
      }
      renderAdminOrders(); renderDeliveryView();
      return any;
    };
    GK_RESTORE.ownerLink = async d => {
      if (!d || !d.listingId) return false;
      const rr = await window.GARAK_CLOUD?.restoreOwnerLink?.(d.listingId);
      if (!rr?.ok) { showToast(rr?.error || "تعذّر استرجاع الرابط"); return false; }
      renderAdmin();
      return true;
    };
    GK_RESTORE.owner = async d => {
      if (!d || !d.listingId || !d.email) return false;
      const rr = await window.GARAK_CLOUD?.assignOwner?.(d.listingId, d.email);
      if (!rr?.ok) return false;
      const l = state.listings.find(x => x.id === d.listingId);
      if (l) l.ownerClaimed = true;
      saveState(); renderAdminContent();
      return true;
    };
    GK_RESTORE.supervisor = async d => {
      if (!d || !d.email) return false;
      const rr = await window.GARAK_CLOUD?.addSupervisor?.(d.email);
      return !!rr?.ok;
    };
    GK_RESTORE.found = async d => {
      if (!d || !d.id) return false;
      const db = window.GARAK_CLOUD?.db;
      if (!db) return false;
      const back = await db.from("found_sightings").insert(d);
      if (back.error) return false;
      try { window.gkFoundSync?.(); } catch (e) {}
      return true;
    };

    function copyText(text, successMsg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
      } else {
        fallbackCopy(text, successMsg);
      }
    }
    function fallbackCopy(text, successMsg) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        showToast(successMsg);
      } catch (e) { showToast("تعذر النسخ التلقائي"); }
    }

    function catImg(cat) {
      if (cat.includes("مكتب") || cat.includes("كتاب") || cat.includes("قرطاس") || cat.includes("طباع")) return IMAGES.bookstore;
      if (cat.includes("صيدل") || cat.includes("عياد")) return IMAGES.pharmacy;
      if (cat.includes("مخبز") || cat.includes("حلو")) return IMAGES.bakery;
      if (cat.includes("حرف") || cat.includes("صيان") || cat.includes("كهرب") || cat.includes("سباك")) return IMAGES.craftsmen;
      if (cat.includes("ألبان") || cat.includes("لبن") || cat.includes("زراع")) return IMAGES.dairy;
      if (cat.includes("بناء") || cat.includes("تشطيب") || cat.includes("دهان")) return IMAGES.building;
      if (cat.includes("سوبر") || cat.includes("تموين")) return IMAGES.grocery;
      return IMAGES.restaurant;
    }

    function avgRating(l) {
      l = { ...l, reviews: (l.reviews || []).filter(r => r.approved !== false) };
      return l.reviews && l.reviews.length ? (l.reviews.reduce((a, r) => a + r.stars, 0) / l.reviews.length) : 0;
    }

    function createInitialState() {
      return {
        settings: { ...DEFAULT_SETTINGS },
        profile: null,
        favorites: [],
        customCategories: [],
        customVillages: [],
        listings: []
      };
    }

    function loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const p = JSON.parse(raw);
          if (p && Array.isArray(p.listings)) {
            if (!Array.isArray(p.notifications)) p.notifications = [];
            // Clean legacy duplicate ab1 entries if previously created by older bug
            const seenAb = new Set();
            p.listings = p.listings.filter(l => {
              if (!l || !l.id) return false;
              if (seenAb.has(l.id)) return false;
              seenAb.add(l.id);
              return true;
            });
            if (!Array.isArray(p.deletedSeedIds)) p.deletedSeedIds = [];
            if (p.settings && typeof p.settings.brandSub === "string" && p.settings.brandSub.includes("قرى الصوة")) {
              p.settings.brandSub = DEFAULT_SETTINGS.brandSub;
            }
            return p;
          }
        }
      } catch (e) {}
      return createInitialState();
    }

    function saveState() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
      catch (e) { showToast("تنبيه: مساحة المتصفح ممتلئة — يُنصح بحذف بعض الصور الكبيرة أو عمل نسخة JSON."); }
    }

    // الإعدادات المشتركة: بنبعتها للسيرفر بعد أي تعديل من المشرف (اسم/أسعار/شريط/هوية/مجالات/قرى)
    function pushSharedSettings(silent) {
      const cloud = window.GARAK_CLOUD;
      if (!cloud?.enabled || !cloud?.isAdmin || typeof cloud.saveSettings !== "function") return;
      Promise.resolve(cloud.saveSettings()).then(r => {
        if (!r?.ok && !silent) showToast("الإعدادات اتحفظت على جهازك بس: " + (r?.error || ""));
      }).catch(() => {});
    }

    function compressImageFile(file, maxWidth, quality, cb) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          const webp = canvas.toDataURL("image/webp", quality);
          cb(webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    }

    let editingItemIdx = null;
    let pendingItemPhoto = null;
    let pendingRegPhoto = null;

    let state = loadState();
    window.__garakCloudLoading = Array.isArray(state.listings) && state.listings.length === 0;
    if (window.__garakCloudLoading) {
      setTimeout(() => {
        if (window.__garakCloudLoading) {
          window.__garakCloudLoading = false;
          if (state.listings.length === 0 && typeof window.ensureGarakOfflineSeed === 'function') window.ensureGarakOfflineSeed();
          else if (typeof renderDirectory === 'function') renderDirectory();
        }
      }, 6000);
    }
    if (!state.settings) state.settings = { ...DEFAULT_SETTINGS };
    if (!Array.isArray(state.notifications)) state.notifications = [];
    let notifFilter = "all";

    function playNotifChime() {
      const s = { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
      if (!s.notifSound) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(660, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(990, ctx.currentTime + 0.14);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(); osc.stop(ctx.currentTime + 0.36);
      } catch (e) {}
    }

    let _pendingClaimsCount = 0;
    let _pendingClaimRows = [];
    function getLiveAdminPending() {
      const isAdm = !!(typeof isAdmin === "function" ? isAdmin() : window.GARAK_CLOUD?.isAdmin);
      if (!isAdm) return { openOrd: 0, pendCour: 0, pendRev: 0, pendList: 0, pendClaims: 0, total: 0 };
      const pendList = (state.listings || []).filter(l => l._cloud && l._approved === false).length;
      const openOrd = (typeof deliveryOrdersData !== "undefined" ? deliveryOrdersData : []).filter(o => o.status === "new" || o.status === "accepted" || o.status === "on_the_way").length;
      const pendCour = (typeof couriersData !== "undefined" ? couriersData : []).filter(c => !c.approved && !c.suspended).length;
      const pendRev = (state.listings || []).reduce((n, l) => n + (l.reviews || []).filter(r => r.approved === false).length, 0)
        + (typeof courierReviewsData !== "undefined" ? courierReviewsData : []).filter(r => !r.approved).length;
      const pendClaims = _pendingClaimsCount;
      return { openOrd, pendCour, pendRev, pendList, pendClaims, total: openOrd + pendCour + pendRev + pendList + pendClaims };
    }

    let _garakLastPendingTotal = null;

    // v3.5.20: نص تنبيه الإدارة بيقول اللي مستني فعلاً بس — من غير أصفار
    function arPendingText(n, forms) {
      if (n === 1) return forms[0];
      if (n === 2) return forms[1];
      if (n <= 10) return `${n} ${forms[2]}`;
      return `${n} ${forms[3]}`;
    }
    function buildPendingBody(pend) {
      const p = pend || {};
      const parts = [];
      if (Number(p.pendList) > 0) parts.push(arPendingText(Number(p.pendList), ["نشاط جديد بانتظار الاعتماد", "نشاطان جديدان بانتظار الاعتماد", "أنشطة جديدة بانتظار الاعتماد", "نشاطاً جديداً بانتظار الاعتماد"]));
      if (Number(p.openOrd) > 0) parts.push(arPendingText(Number(p.openOrd), ["طلب توصيل شغال", "طلبان للتوصيل", "طلبات توصيل شغالة", "طلب توصيل شغال"]));
      if (Number(p.pendCour) > 0) parts.push(arPendingText(Number(p.pendCour), ["مندوب بانتظار الاعتماد", "مندوبان بانتظار الاعتماد", "مندوبون بانتظار الاعتماد", "مندوباً بانتظار الاعتماد"]));
      if (Number(p.pendRev) > 0) parts.push(arPendingText(Number(p.pendRev), ["تقييم بانتظار المراجعة", "تقييمان بانتظار المراجعة", "تقييمات بانتظار المراجعة", "تقييماً بانتظار المراجعة"]));
      if (Number(p.pendClaims) > 0) parts.push(arPendingText(Number(p.pendClaims), ["طلب ربط نشاط بانتظار المراجعة", "طلبان لربط نشاط بانتظار المراجعة", "طلبات ربط نشاط بانتظار المراجعة", "طلب ربط نشاط بانتظار المراجعة"]));
      if (!parts.length) return "مفيش حاجة مستنية مراجعتك دلوقتي.";
      if (parts.length === 1) return `لديك ${parts[0]}.`;
      return `لديك ${parts.slice(0, -1).join("، ")} و${parts[parts.length - 1]}.`;
    }
    try { window.GARAK_PENDING_TEXT = buildPendingBody; } catch (e) {}

    function maybeShowSystemAdminNotif(pend) {
      if (_garakLastPendingTotal === null) { _garakLastPendingTotal = pend.total; return; }
      if (pend.total > _garakLastPendingTotal && "Notification" in window && Notification.permission === "granted") {
        const body = buildPendingBody(pend);
        if ("serviceWorker" in navigator) {
          navigator.serviceWorker.ready.then(reg => reg.showNotification("جارك — مستني مراجعتك", {
            body, icon: "./icon-192.png", badge: "./badge-96.png", dir: "rtl", lang: "ar", tag: "garak-pending"
          })).catch(() => {});
        } else {
          try { new Notification("جارك — مستني مراجعتك", { body, icon: "./icon-192.png", dir: "rtl" }); } catch (e) {}
        }
      }
      _garakLastPendingTotal = pend.total;
    }

    function urlBase64ToUint8Array(base64String) {
      const padding = "=".repeat((4 - base64String.length % 4) % 4);
      const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
      const rawData = atob(base64);
      const output = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; ++i) output[i] = rawData.charCodeAt(i);
      return output;
    }

    // مقارنة مفتاح VAPID المخزّن جوه الاشتراك بمفتاح config.js —
    // لو المفتاح اتغير، الاشتراك القديم بيترفض بـ403 عند الإرسال ومش هينفع نعيد رفعه.
    function _pushKeyMatches(sub, vapidKey) {
      try {
        const raw = sub && sub.options && sub.options.applicationServerKey;
        if (!raw) return true; // المتصفح مش بيوضّح المفتاح: مش هنعتبره عدم تطابق
        const bytes = new Uint8Array(raw);
        let bin = "";
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        const cur = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        return cur === String(vapidKey || "").trim();
      } catch (_) { return true; }
    }

    // opts.force = المستخدم ضغط زر تفعيل/تحديث بنفسه: نلغي الاشتراك القديم ونعمل واحد جديد دايمًا.
    // opts.auto  = مسار الفتح التلقائي: لو صف الجهاز مش موجود في قاعدة البيانات (السيرفر شاله لأنه ميت) نجدّد.
    // في المسار التلقائي بنشارك نفس العملية لو اتنادت مرتين في نفس اللحظة (مش هنعمل اشتراكين).
    let _pushInFlight = null;
    async function subscribeUserWebPush(opts) {
      const _auto = !!(opts && opts.auto), _force = !!(opts && opts.force);
      if (_auto && !_force) {
        if (_pushInFlight) return _pushInFlight;
        _pushInFlight = _subscribeUserWebPush(opts).finally(() => { _pushInFlight = null; });
        return _pushInFlight;
      }
      return _subscribeUserWebPush(opts);
    }
    async function _subscribeUserWebPush(opts) {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return { ok: false, reason: "unsupported" };
      if (!("Notification" in window) || Notification.permission !== "granted") return { ok: false, reason: "no_permission" };
      const vapidKey = String(window.GARAK_CONFIG?.vapidPublicKey || "").trim();
      if (!vapidKey) return { ok: false, reason: "no_vapid" };
      const db = window.garakDb;
      const uid = window.GARAK_CLOUD?.user?.id;
      if (!db || !uid) return { ok: false, reason: "not_logged_in" };
      const force = !!(opts && opts.force);
      const auto = !!(opts && opts.auto);
      try {
        const reg = await navigator.serviceWorker.ready;
        let sub = await reg.pushManager.getSubscription();
        let needFresh = force;
        if (sub && !needFresh && !_pushKeyMatches(sub, vapidKey)) needFresh = true;
        // المسار التلقائي: لو السيرفر حذف صف الجهاز (endpoint رجّع 410) نجدّد بدل ما نرفع الميت تاني.
        // لو الفحص نفسه فشل (شبكة/صلاحيات) منلمسش الاشتراك — مش هنلغي اشتراك سليم بسبب فحص فاشل.
        if (sub && !needFresh && auto) {
          try {
            const probe = await db.from("push_subscriptions").select("endpoint").eq("endpoint", sub.toJSON().endpoint).maybeSingle();
            if (!probe.error && !probe.data) needFresh = true;
          } catch (_) {}
        }
        let cancelled = false;
        if (sub && needFresh) {
          try { cancelled = !!(await sub.unsubscribe()); } catch (_) { cancelled = false; }
          sub = null;
        }
        if (!sub) {
          try {
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(vapidKey)
            });
          } catch (e) {
            // فشل بعد إلغاء اشتراك قديم = الجهاز بقى من غير اشتراك خالص — لازم يظهر للمستخدم
            return { ok: false, reason: "resubscribe_failed", message: e?.message || String(e), cancelled };
          }
        }
        const json = sub.toJSON();
        // بنستخدم الدالة اللي بتنقل ملكية اشتراك الجهاز للحساب الحالي،
        // وإلا جهاز كان مفتوح بحساب المشرف يفضل يستقبل تنبيهات الإدارة.
        const claim = await db.rpc("claim_push_subscription", {
          p_endpoint: json.endpoint,
          p_p256dh: json.keys?.p256dh || "",
          p_auth: json.keys?.auth || ""
        });
        if (!claim.error) return { ok: true };
        const { error } = await db.from("push_subscriptions").upsert({
          endpoint: json.endpoint,
          p256dh: json.keys?.p256dh || "",
          auth: json.keys?.auth || "",
          owner: uid
        }, { onConflict: "endpoint" });
        if (error) return { ok: false, reason: error.message };
        return { ok: true };
      } catch (e) {
        return { ok: false, reason: e?.message || "subscribe_failed" };
      }
    }
    const subscribeAdminWebPush = subscribeUserWebPush;

    // ==== طلب تفعيل التنبيهات وقت التسجيل (v3.5.5) ====
    // الفكرة: الناس مش هتفتكر تدخل تفعّل التنبيهات، فبنطلبها في نفس لحظة التسجيل
    // (لمسة واحدة على «فعّل» وخلاص)، وبنحترم قراره لو قال «مش دلوقتي».
    const NOTIF_ASK_KEY = "garak_notif_ask_snooze_v1";
    const NOTIF_PENDING_KEY = "garak_notif_ask_pending_v1";
    function _notifIsIOS() {
      const ua = navigator.userAgent || "";
      return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    }
    function _notifIsStandalone() {
      try { return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }
      catch (e) { return false; }
    }
    function _notifSnoozed() {
      try { return Number(localStorage.getItem(NOTIF_ASK_KEY) || 0) > Date.now(); } catch (e) { return false; }
    }
    function _snoozeNotifAsk(days) {
      try { localStorage.setItem(NOTIF_ASK_KEY, String(Date.now() + days * 86400000)); } catch (e) {}
    }
    function closeNotifAsk() {
      const el = document.getElementById("garak-notif-ask");
      if (el) el.remove();
    }
    function askEnableNotifications(reason) {
      try {
        if (document.getElementById("owner-success-card")) return false;
        if (document.getElementById("garak-notif-ask")) return false;
        if (_notifSnoozed()) return false;
        const iosTab = _notifIsIOS() && !_notifIsStandalone();
        // على الآيفون في تاب سفاري: نعرض الإرشاد حتى لو المتصفح رافض، لأن الحل هو تثبيت التطبيق
        if (!iosTab) {
          if (!("Notification" in window)) return false;
          const perm = Notification.permission;
          if (perm === "granted") { subscribeUserWebPush({ auto: true }); return false; }
          if (perm === "denied") return false;
        }
        const title = reason === "signup" ? "حسابك جاهز — خطوة أخيرة" : "خلّي جارك يوصّلك";
        const body = iosTab
          ? "على الآيفون التنبيهات بتشتغل بعد ما تضيف جارك للشاشة الرئيسية: زرار المشاركة في سفاري ← «إضافة إلى الشاشة الرئيسية»، وبعدها افتحه من الأيقونة وفعّل التنبيهات."
          : "هنبعتلك تنبيه على موبايلك لما يحصل حاجة تخصك: موافقة على نشاطك، طلب جديد، أو رد على طلبك. المتصفح هيسألك مرة واحدة بس.";
        const wrap = document.createElement("div");
        wrap.id = "garak-notif-ask";
        wrap.setAttribute("role", "dialog");
        wrap.setAttribute("aria-modal", "true");
        wrap.setAttribute("aria-labelledby", "garak-notif-ask-title");
        wrap.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:flex-end;justify-content:center;background:rgba(8,15,28,.55);backdrop-filter:blur(2px);padding:0";
        wrap.innerHTML = `
          <div style="width:100%;max-width:520px;background:#fff;border-radius:22px 22px 0 0;padding:20px 18px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -8px 30px rgba(0,0,0,.25);direction:rtl;font-family:inherit">
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
              <span style="display:inline-flex;width:42px;height:42px;border-radius:14px;background:#FFF7DB;align-items:center;justify-content:center;flex-shrink:0">
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22zm7-6V11a7 7 0 1 0-14 0v5l-1.6 1.6a1 1 0 0 0 .7 1.4h15.8a1 1 0 0 0 .7-1.4L19 16z" fill="#0F2342"/></svg>
              </span>
              <div style="min-width:0">
                <h3 id="garak-notif-ask-title" style="margin:0;font-size:17px;font-weight:900;color:#0F2342">${esc(title)}</h3>
                <p style="margin:2px 0 0;font-size:12px;color:#64748b;font-weight:700">تنبيهات جارك على موبايلك</p>
              </div>
            </div>
            <p style="margin:8px 0 14px;font-size:13.5px;line-height:1.7;color:#334155">${esc(body)}</p>
            <button type="button" id="garak-notif-ask-yes" style="width:100%;min-height:48px;border:none;border-radius:14px;background:#F6B21B;color:#0F2342;font-size:15px;font-weight:900;cursor:pointer">${iosTab ? "تمام، هعمل كده" : "فعّل التنبيهات"}</button>
            <button type="button" id="garak-notif-ask-later" style="width:100%;min-height:44px;margin-top:8px;border:none;background:transparent;color:#64748b;font-size:13px;font-weight:800;cursor:pointer">مش دلوقتي</button>
            <p style="margin:6px 0 0;text-align:center;font-size:11px;color:#94a3b8">تقدر تفعّلها في أي وقت من جرس الإشعارات</p>
          </div>`;
        document.body.appendChild(wrap);
        const yes = wrap.querySelector("#garak-notif-ask-yes");
        const later = wrap.querySelector("#garak-notif-ask-later");
        later.onclick = () => { _snoozeNotifAsk(7); closeNotifAsk(); };
        wrap.addEventListener("click", (ev) => { if (ev.target === wrap) { _snoozeNotifAsk(7); closeNotifAsk(); } });
        yes.onclick = async () => {
          if (iosTab) { _snoozeNotifAsk(3); closeNotifAsk(); return; }
          yes.disabled = true;
          yes.textContent = "جارٍ التفعيل…";
          try {
            const res = await Notification.requestPermission();
            if (res === "granted") {
              const wp = await subscribeUserWebPush({ force: true });
              closeNotifAsk();
              if (wp && wp.ok) showToast("تم ✓ هنبعتلك تنبيه على الموبايل حتى لو التطبيق مقفول");
              else if (wp && wp.reason === "resubscribe_failed") showToast("تعذّر تجديد اشتراك التنبيهات — أعد تحميل الصفحة وجرّب تاني");
              else showToast("تم تفعيل التنبيهات على الجهاز ✓");
            } else {
              _snoozeNotifAsk(30);
              closeNotifAsk();
              showToast("مفيش تنبيهات دلوقتي — تقدر تفعّلها من جرس الإشعارات في أي وقت");
            }
          } catch (e) {
            closeNotifAsk();
            showToast("تعذّر تفعيل التنبيهات — جرّب من جرس الإشعارات");
          }
        };
        return true;
      } catch (e) { return false; }
    }
    window.garakAskNotifications = askEnableNotifications;
    window.garakCloseNotifAsk = closeNotifAsk;
    // لو المستخدم لسه مسجّل دخوله/أنشأ حسابه من شاشة الدخول، بنسأله بعد ما الصفحة تحمّل
    (function () {
      function firePending() {
        try {
          const pend = localStorage.getItem(NOTIF_PENDING_KEY);
          if (!pend) return;
          localStorage.removeItem(NOTIF_PENDING_KEY);
          setTimeout(() => { if (window.garakAskNotifications) window.garakAskNotifications(pend === "login" ? "login" : "signup"); }, 1600);
        } catch (e) {}
      }
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", firePending);
      else firePending();
    })();


    // طلبات ربط الأنشطة: كانت مش داخلة في عدّاد الإدارة ولا في التنبيهات، فطلب الربط
    // كان بيوصل من غير ما حد يعرف. بقت بتتحسب وتتحدّث لايف.
    async function refreshPendingClaims() {
      try {
        const cloud = window.GARAK_CLOUD;
        if (!cloud?.enabled || !cloud?.isAdmin || !cloud?.listClaims) return;
        const res = await cloud.listClaims();
        const rows = (res?.ok && Array.isArray(res.rows)) ? res.rows : [];
        const n = rows.length;
        const grew = n > _pendingClaimsCount;
        _pendingClaimsCount = n;
        _pendingClaimRows = rows;
        updateNotifBadges();
        if (typeof renderAdminClaims === "function") renderAdminClaims();
        const _nm = document.getElementById("modal-notifications");
        if (_nm && !_nm.classList.contains("hidden")) renderNotificationsModal();
        if (grew && typeof showToast === "function") showToast(`طلب ربط نشاط جديد (${n}) — راجعه في لوحة الإدارة`);
      } catch (e) {}
    }
    window.garakRefreshPendingClaims = refreshPendingClaims;
    try {
      window.addEventListener("garak:claims-changed", (ev) => {
        const t = ev?.detail?.eventType || ev?.detail?.type || "";
        if (t === "INSERT" && typeof showToast === "function") showToast("وصل طلب ربط نشاط جديد 🔗");
        refreshPendingClaims();
      });
      window.addEventListener("garak:listings-ready", () => { setTimeout(refreshPendingClaims, 1200); });
      document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshPendingClaims(); });
      setTimeout(refreshPendingClaims, 4000);
    } catch (e) {}

    function updateNotifBadges() {
      const unread = (state.notifications || []).filter(n => !n.read).length;
      const pend = getLiveAdminPending();
      const total = unread + pend.total;
      const hBadge = document.getElementById("notif-badge-header");
      const aBadge = document.getElementById("adm-notif-count");
      if (hBadge) { hBadge.textContent = total; hBadge.classList.toggle("hidden", total === 0); }
      if (aBadge) { aBadge.textContent = total; aBadge.classList.toggle("hidden", total === 0); }
      const s = { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
      const tgt = document.getElementById("notif-owner-target");
      if (tgt) tgt.textContent = s.ownerWhatsApp || "201126630356";
      if (pend.total >= 0 && (window.GARAK_CLOUD?.isAdmin || (typeof isAdmin === "function" && isAdmin()))) {
        maybeShowSystemAdminNotif(pend);
      }
    }

    function pushNotification(type, title, detail, meta) {
      const n = {
        id: `n-${Date.now()}-${Math.floor(Math.random()*999)}`,
        type, title, detail, ...(meta || {}),
        ts: new Date().toISOString(),
        read: false
      };
      state.notifications.unshift(n);
      if (state.notifications.length > 80) state.notifications = state.notifications.slice(0, 80);
      saveState();
      updateNotifBadges();
      playNotifChime();
      // Browser Push Notification if permitted
      try {
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification(`🔔 ${title}`, { body: detail });
        }
      } catch (e) {}
      if (activeAdminTab === "notifs" && mode === "admin") renderAdminContent();
      if (!document.getElementById("modal-notifications").classList.contains("hidden")) renderNotificationsModal();
    }

    function notifActionLabel(n) {
      if (n.revId || (n.type === "engage" && String(n.title || "").includes("تقييم"))) return "مراجعة التقييم ←";
      if (n.courierId) return "مراجعة المندوب ←";
      if (n.orderId) return "عرض الطلب ←";
      if (n.listingId || n.type === "activity") return "فتح النشاط ←";
      return "عرض التفاصيل ←";
    }

    function openNotificationTarget(id) {
      const n = (state.notifications || []).find(x => x.id === id);
      if (!n) return;
      n.read = true;
      saveState();
      updateNotifBadges();
      document.getElementById("modal-notifications")?.classList.add("hidden");

      const isReview = !!(n.revId || (n.type === "engage" && String(n.title || "").includes("تقييم")));
      if (isReview) {
        if (window.GARAK_CLOUD?.enabled && !window.GARAK_CLOUD.isAdmin) {
          if (n.listingId) { openDetail(n.listingId); return; }
          showToast("مراجعة التقييمات متاحة للمشرف فقط");
          return;
        }
        switchMode("admin");
        setTimeout(() => {
          document.querySelector('[data-atab="reviews"]')?.click();
          document.getElementById("panel-reviews")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 80);
        return;
      }

      if (n.courierId) {
        if (!window.GARAK_CLOUD?.enabled || window.GARAK_CLOUD.isAdmin) {
          switchMode("admin");
          setTimeout(() => {
            document.querySelector('[data-atab="couriers"]')?.click();
            document.getElementById("panel-couriers")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 80);
          return;
        }
        switchMode("delivery");
        return;
      }

      if (n.orderId) {
        if (!window.GARAK_CLOUD?.enabled || window.GARAK_CLOUD.isAdmin) {
          switchMode("admin");
          setTimeout(() => {
            document.querySelector('[data-atab="orders"]')?.click();
            document.getElementById("panel-orders")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 80);
          return;
        }
        switchMode("delivery");
        return;
      }

      if (n.listingId && state.listings.some(l => l.id === n.listingId)) {
        openDetail(n.listingId);
        return;
      }

      // Fallback for older saved notifications: match listing name inside notification title
      const titleStr = String(n.title || "").trim();
      if (titleStr && Array.isArray(state.listings)) {
        const matched = [...state.listings]
          .filter(l => l && l.name && String(l.name).trim().length >= 3 && titleStr.includes(String(l.name).trim()))
          .sort((a, b) => String(b.name).length - String(a.name).length)[0];
        if (matched) {
          openDetail(matched.id);
          return;
        }
      }

      if (n.type === "activity" || n.type === "signup") {
        if (!window.GARAK_CLOUD?.enabled || window.GARAK_CLOUD.isAdmin) {
          switchMode("admin");
          const tab = n.type === "signup" ? "notifs" : "listings";
          setTimeout(() => document.querySelector(`[data-atab="${tab}"]`)?.click(), 80);
          return;
        }
      }

      switchMode("directory");
    }

    // v231: حالة فتح/قفل أكورديونات الإدارة تفضل زي ما هي بعد أي إعادة رسم للوحة.
    // كان أي renderAdmin() بيعيد بناء الـ<details> من الأول، فـ«إشعارات سابقة» كانت
    // تتقفل في وش المستخدم أول ما يفتحها (أي تحديث/مزامنة في الخلفية كانت بتقفلها).
    const admFoldState = window.__admFoldState = window.__admFoldState || {};
    if (!window.__admFoldBound) {
      window.__admFoldBound = 1;
      document.addEventListener("click", (e) => {
        const sm = (e.target && e.target.closest) ? e.target.closest(".adm-fold > summary, #adm-charts-details > summary") : null;
        if (!sm) return;
        const d = sm.parentElement;
        const k = (d && d.dataset) ? d.dataset.fold : "";
        if (k) admFoldState[k] = !d.open; // في طور الالتقاط: قبل ما المتصفح يقلب الحالة
      }, true);
    }
    // غلاف منسدل موحّد لكل قوائم الإدارة (نفس شكل أكورديون الطلبات)
    function admFoldHtml(o) {
      const foldKey = String(o.title || "");
      const open = (foldKey in admFoldState) ? !!admFoldState[foldKey] : (o.open !== false);
      const n = Number(o.count) || 0;
      return `<details ${open ? "open" : ""} data-fold="${esc(foldKey)}" class="adm-fold" style="background:#fff;border:1px solid #E4E4E7;border-radius:16px;overflow:hidden;margin-bottom:10px">
        <summary style="cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;font-size:12.5px;font-weight:900;color:#0F2342">
          <span style="display:inline-flex;align-items:center;gap:7px">${o.icon ? admIco(o.icon, 15) : ""}${esc(o.title || "")}</span>
          <span style="display:inline-flex;align-items:center;gap:7px">
            ${o.hint ? `<span style="font-size:10.5px;font-weight:800;color:#64748B">${esc(o.hint)}</span>` : ""}
            <span style="font-size:11px;font-weight:900;color:#0F2342;background:${n > 0 ? "#FEF3C7" : "#F4F4F5"};border-radius:999px;padding:1px 8px;font-variant-numeric:tabular-nums">${n.toLocaleString("en-US")}</span>
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#64748B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
          </span>
        </summary>
        <div style="padding:0 10px 10px">${o.body || ""}</div>
      </details>`;
    }

    function notifCardHtml(n) {
      const s = { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
      const waTarget = String(s.ownerWhatsApp || "201126630356").replace(/\D/g, "");
      const emailTarget = s.ownerEmail || "tarek500500@gmail.com";
      const timeStr = new Date(n.ts).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" });
      const msg = (window.GKShare && window.GKShare.notif)
        ? window.GKShare.notif({ title: n.title, detail: n.detail, time: timeStr }, { brand: s.brandName })
        : `🔔 إشعار من موقع ${s.brandName || "جارك"}\n📌 ${n.title}\n📝 ${n.detail}\n🕒 ${timeStr}`;
      const typeColors = {
        signup: "bg-blue-50 text-blue-800 border-blue-200",
        activity: "bg-amber-50 text-amber-900 border-amber-200",
        engage: "bg-emerald-50 text-emerald-800 border-emerald-200"
      };
      const typeLabels = { signup: "تسجيل مستخدم/نشاط", register: "مندوب/تسجيل", activity: "منتج/عرض", engage: "تقييم/تواصل" };
      const actLabel = notifActionLabel(n);
      return `
        <div role="button" tabindex="0" data-notif-id="${esc(n.id)}" class="notif-card-interactive p-3.5 rounded-2xl border ${n.read ? 'border-zinc-200 bg-white' : 'border-red-200 bg-red-50/40'} space-y-2.5 text-right">
          <div class="flex items-start justify-between gap-2">
            <div class="space-y-1 flex-1 min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-xs font-black px-2 py-0.5 rounded-full border ${typeColors[n.type] || typeColors.activity}">${typeLabels[n.type] || "إشعار"}</span>
                ${!n.read ? '<span class="w-2 h-2 rounded-full bg-red-600 inline-block shrink-0" aria-label="غير مقروء"></span>' : ''}
                <span class="text-xs text-zinc-400 font-bold">${timeStr}</span>
              </div>
              <p class="font-black text-xs sm:text-sm text-zinc-950 leading-snug">${esc(n.title)}</p>
              <p class="text-xs text-zinc-600 leading-relaxed">${esc(n.detail)}</p>
            </div>
          </div>
          <div class="flex items-center justify-between gap-2 flex-wrap pt-1.5 border-t border-zinc-100">
            <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0F2342] text-[#F6B21B] text-xs font-black whitespace-nowrap">${actLabel}</span>
            <div class="flex items-center gap-1.5">
              <a href="https://wa.me/${waTarget}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1 whitespace-nowrap">
                <i data-lucide="message-circle" class="w-3 h-3"></i> واتسابي
              </a>
              <a href="mailto:${encodeURIComponent(emailTarget)}?subject=${encodeURIComponent('إشعار جارك: ' + n.title)}&body=${encodeURIComponent(msg)}" onclick="event.stopPropagation()" class="px-2.5 py-1 rounded-lg border border-zinc-300 bg-white text-zinc-800 text-xs font-black flex items-center gap-1 whitespace-nowrap">
                <i data-lucide="mail" class="w-3 h-3"></i> بريدي
              </a>
            </div>
          </div>
        </div>`;
    }

    function bindNotifCardClicks(container) {
      if (!container) return;
      container.querySelectorAll("[data-notif-id]").forEach(card => {
        const go = () => openNotificationTarget(card.dataset.notifId);
        card.onclick = go;
        card.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
      });
    }

    function renderNotificationsModal() {
      const list = (state.notifications || []).filter(n => notifFilter === "all" || n.type === notifFilter);
      const box = document.getElementById("notif-list");
      const pend = getLiveAdminPending();
      const canNotif = ("Notification" in window);
      const perm = canNotif ? Notification.permission : "unsupported";
      const isAdm = !!(window.GARAK_CLOUD?.isAdmin || (typeof isAdmin === "function" && isAdmin()));
      const liveSummaryHtml = isAdm ? `
        <div class="mb-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs space-y-2">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <strong class="text-amber-950 inline-flex items-center gap-1">${admIco("zap", 13)}تنبيهات الإدارة الحية (${pend.total})</strong>
            ${canNotif && perm !== "granted" ? `<button type="button" id="btn-enable-sys-notif" class="px-2.5 py-1 rounded-lg bg-[#0F2342] text-[#F6B21B] font-black inline-flex items-center gap-1">${admIco("bell", 13)}تفعيل تنبيهات الهاتف</button>` : (perm === "granted" ? `<button type="button" id="btn-sync-webpush" class="text-emerald-700 font-black underline">✓ مفعّلة (تحديث الاشتراك)</button>` : "")}
          </div>
          <div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px;text-align:center;font-weight:900">
            <button type="button" data-notif-jump="listings" class="rounded-xl bg-white border border-amber-200 py-2 px-1 text-zinc-900">أنشطة<br><span class="text-sm text-emerald-700">${pend.pendList || 0}</span></button>
            <button type="button" data-notif-jump="orders" class="rounded-xl bg-white border border-amber-200 py-2 px-1 text-zinc-900">طلبات<br><span class="text-sm text-[#164A8A]">${pend.openOrd}</span></button>
            <button type="button" data-notif-jump="couriers" class="rounded-xl bg-white border border-amber-200 py-2 px-1 text-zinc-900">مندوبون<br><span class="text-sm text-amber-700">${pend.pendCour}</span></button>
            <button type="button" data-notif-jump="reviews" class="rounded-xl bg-white border border-amber-200 py-2 px-1 text-zinc-900">تقييمات<br><span class="text-sm text-red-600">${pend.pendRev}</span></button>
            <button type="button" data-notif-jump="claims" class="rounded-xl bg-white border border-amber-200 py-2 px-1 text-zinc-900">ربط<br><span class="text-sm text-amber-600">${pend.pendClaims || 0}</span></button>
          </div>
        </div>` : "";
      // طلبات ربط الأنشطة كانت بتتحسب في العدّاد من غير ما يبقى لها سطر في القائمة،
      // فكان الجرس بيقول «١» والقائمة فاضية. بقت تظهر ككارت باسم النشاط.
      const claimCardsHtml = (isAdm && notifFilter === "all" && _pendingClaimRows.length)
        ? _pendingClaimRows.map(r => {
            const l = (state.listings || []).find(x => x.id === r.listing_id);
            const nm = l ? l.name : "نشاط من الدليل";
            return `<div role="button" tabindex="0" data-claim-jump="1" class="mb-2 flex items-center gap-2 rounded-xl bg-white border border-amber-300 px-3 py-2 cursor-pointer">
              <span class="flex-none w-6 h-6 rounded-lg bg-amber-50 text-amber-700 inline-flex items-center justify-center">${admIco("link", 13)}</span>
              <div class="min-w-0 flex-1 text-right">
                <div class="text-xs font-black text-zinc-900">طلب ربط: ${esc(nm)}</div>
                <div class="text-[10.5px] font-bold text-amber-700">بانتظار مراجعتك — اضغط لفتح طلبات الربط</div>
              </div>
              <span class="text-[11px] font-black text-zinc-400">‹</span>
            </div>`;
          }).join("")
        : "";
      box.innerHTML = liveSummaryHtml + claimCardsHtml + (list.length
        ? list.map(notifCardHtml).join("")
        : (claimCardsHtml ? "" : `<div class="text-center py-8 text-xs text-zinc-400 font-bold">لا توجد إشعارات أخرى في هذا التصنيف حالياً.</div>`));
      const enBtn = box.querySelector("#btn-enable-sys-notif");
      if (enBtn) {
        enBtn.onclick = async () => {
          const res = await Notification.requestPermission();
          if (res === "granted") {
            const wp = await subscribeAdminWebPush({ force: true });
            if (wp.ok) showToast("تم تفعيل إشعارات الهاتف حتى عند إغلاق الموقع ✓");
            else if (wp.reason === "resubscribe_failed") showToast("تعذّر تجديد اشتراك التنبيهات — أعد تحميل الصفحة وجرّب تاني");
            else if (wp.reason === "no_vapid") showToast("تم تفعيل تنبيهات المتصفح ✓ (أضف vapidPublicKey لتفعيل الدفع والموقع مغلق)");
            else showToast("تم تفعيل تنبيهات المتصفح ✓");
            renderNotificationsModal();
          } else {
            showToast("لم يتم السماح بالتنبيهات من المتصفح");
          }
        };
      }
      const syncBtn = box.querySelector("#btn-sync-webpush");
      if (syncBtn) syncBtn.onclick = async () => { const wp = await subscribeAdminWebPush({ force: true }); showToast(wp.ok ? "تم تحديث اشتراك إشعارات الجهاز ✓" : (wp.reason === "resubscribe_failed" ? "تعذّر تجديد اشتراك التنبيهات — أعد تحميل الصفحة وجرّب تاني" : (wp.reason === "no_vapid" ? "أضف vapidPublicKey في config.js أولاً" : "تعذّر تحديث الاشتراك"))); };
      const goClaims = () => {
        document.getElementById("modal-notifications")?.classList.add("hidden");
        if (typeof switchMode === "function") switchMode("admin");
        setTimeout(() => {
          const host = document.getElementById("adm-claims");
          if (host) { host.scrollIntoView({ behavior: "smooth", block: "center" }); }
        }, 120);
      };
      box.querySelectorAll("[data-claim-jump]").forEach(el => { el.onclick = goClaims; });
      box.querySelectorAll("[data-notif-jump]").forEach(btn => {
        btn.onclick = () => {
          if (btn.dataset.notifJump === "claims") { goClaims(); return; }
          document.getElementById("modal-notifications")?.classList.add("hidden");
          if (typeof switchMode === "function") switchMode("admin");
          document.querySelector(`[data-atab="${btn.dataset.notifJump}"]`)?.click();
        };
      });
      bindNotifCardClicks(box);
      if (window.lucide) lucide.createIcons();
    }

    function applySiteSettings() {
      const s = { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
      PLAN_PRICES = { "مجاني": 0, "مميز": Number(s.priceFeatured) || 0, "موثق": Number(s.priceVerified) || 0 };
      const t = THEMES[s.theme] || THEMES.yellow;
      document.documentElement.style.setProperty("--brand", t.brand);
      document.documentElement.style.setProperty("--brand-dark", t.dark);
      document.documentElement.style.setProperty("--brand-ink", t.ink);
      document.documentElement.style.setProperty("--brand-soft", t.soft);
      document.documentElement.style.setProperty("--brand-ring", t.ring);

      document.getElementById("site-brand-name").textContent = s.brandName;
      document.getElementById("site-brand-sub").textContent = s.brandSub;
      document.getElementById("site-hero-title").textContent = s.heroTitle;
      document.getElementById("site-banner-text").textContent = s.bannerText;
      document.getElementById("site-banner-wrap").classList.toggle("hidden", !s.showBanner);
      if (typeof renderLiveTicker === "function") renderLiveTicker();
      document.getElementById("adm-plan-prices-hint").textContent = `مميز: ${planPriceText(PLAN_PRICES["مميز"])} • موثق: ${planPriceText(PLAN_PRICES["موثق"])}`;
      document.documentElement.setAttribute("data-theme", s.darkMode ? "dark" : "light");
      const _metaTc = document.querySelector('meta[name="theme-color"]');
      if (_metaTc) _metaTc.setAttribute("content", s.darkMode ? "#0B1220" : "#164A8A");
      const ti = document.getElementById("icon-theme");
      if (ti) ti.setAttribute("data-lucide", s.darkMode ? "sun" : "moon");
      updateNotifBadges();
    }

    let mode = "directory";
    let selCategory = "الكل";
    let selVillage = "all";
    let sortMode = "featured";
    // قرية المستخدم (من الاختيار اليدوي أو الـGPS) — بتتخزن محليًا
    let userVillage = (() => { try { return localStorage.getItem("garak_user_village") || ""; } catch (e) { return ""; } })();
    const setUserVillage = v => { userVillage = v || ""; try { v ? localStorage.setItem("garak_user_village", v) : localStorage.removeItem("garak_user_village"); } catch (e) {} };

    // ترتيب القُربى: قرية المستخدم أولًا، بعدها قرى نفس الوحدة، وبعدها الباقي.
    // لو مفيش قرية للمستخدم: الصوة والسناجرة وقرى وحدتها في الأول (أهل البلد).
    const NEAR_FIRST = ["الصوة", "السناجرة"];
    function unitOf(village) {
      const units = window.GARAK_UNITS || (typeof ABU_HAMMAD_UNITS !== "undefined" ? ABU_HAMMAD_UNITS : []);
      const u = units.find(x => (x.villages || []).includes(village));
      return u ? u.unit : "";
    }
    function villageRank(l) {
      const v = l && l.village ? String(l.village) : "";
      if (userVillage) {
        if (v === userVillage) return 0;
        const u = unitOf(userVillage);
        if (u && unitOf(v) === u) return 1;
        return 2;
      }
      if (NEAR_FIRST.includes(v)) return 0;
      const home = unitOf(NEAR_FIRST[0]);
      if (home && unitOf(v) === home) return 1;
      return 2;
    }
    let favsOnly = false;
    let only24hBtn = false;
    let onlyLiveBtn = false;
    let govExpanded = false;

    const DEFAULT_PRICES = [
      { id: "poultry", item: "الفراخ البيضاء", unit: "كيلو", price: null, source_shop: "", village: "الصوة", updated_at: null },
      { id: "eggs", item: "طبق البيض الأبيض", unit: "طبق", price: null, source_shop: "", village: "الصوة", updated_at: null },
      { id: "beef", item: "اللحمة البلدي", unit: "كيلو", price: null, source_shop: "", village: "الصوة", updated_at: null },
      { id: "gas", item: "أنبوبة البوتاجاز", unit: "أنبوبة", price: null, source_shop: "", village: "الصوة", updated_at: null },
      { id: "sugar", item: "السكر الحر", unit: "كيلو", price: null, source_shop: "", village: "الصوة", updated_at: null },
      { id: "oil", item: "زيت الطعام", unit: "زجاجة", price: null, source_shop: "", village: "الصوة", updated_at: null }
    ];

    function timeAgoAr(iso) {
      if (!iso) return "";
      const diff = Math.max(0, Date.now() - new Date(iso).getTime());
      const mins = Math.floor(diff / 60000);
      if (mins < 1) return "الآن";
      if (mins < 60) return `منذ ${mins} د`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return `منذ ${hrs} س`;
      const days = Math.floor(hrs / 24);
      return `منذ ${days} يوم`;
    }

    const GARAK_WEEKDAYS = [
      { key: "sat", label: "السبت" },
      { key: "sun", label: "الأحد" },
      { key: "mon", label: "الاثنين" },
      { key: "tue", label: "الثلاثاء" },
      { key: "wed", label: "الأربعاء" },
      { key: "thu", label: "الخميس" },
      { key: "fri", label: "الجمعة" }
    ];

    function getOpenStatus(l, now = new Date()) {
      const h = l && (l.hours_json || (l.data && l.data.hours_json));
      if (!h || typeof h !== "object") return "unknown";
      if (h.is24h === true) return "open";
      const days = h.days;
      if (!days || typeof days !== "object") return "unknown";
      let parts;
      try {
        parts = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Africa/Cairo", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false
        }).formatToParts(now);
      } catch (e) { return "unknown"; }
      const map = Object.fromEntries(parts.map(p => [p.type, p.value]));
      const dayKey = String(map.weekday || "").toLowerCase().slice(0, 3);
      const prevOrder = { sat: "fri", sun: "sat", mon: "sun", tue: "mon", wed: "tue", thu: "wed", fri: "thu" };
      const curMin = (Number(map.hour) % 24) * 60 + Number(map.minute);
      const toMin = t => {
        const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || "").trim());
        return m ? Number(m[1]) * 60 + Number(m[2]) : null;
      };
      const checkDay = (key, fromPrev) => {
        const d = days[key];
        if (!d || typeof d !== "object") return null;
        if (d.closed === true) return false;
        const slots = Array.isArray(d.slots) ? d.slots : [];
        if (!slots.length) return null;
        for (const s of slots) {
          const a = toMin(s && s.from), b = toMin(s && s.to);
          if (a === null || b === null) continue;
          if (fromPrev) { if (b < a && curMin < b) return true; }
          else {
            if (a === b) return true;
            if (b > a && curMin >= a && curMin < b) return true;
            if (b < a && curMin >= a) return true;
          }
        }
        return false;
      };
      const prev = checkDay(prevOrder[dayKey], true);
      if (prev === true) return "open";
      const cur = checkDay(dayKey, false);
      if (cur === true) return "open";
      if (cur === false) return "closed";
      return "unknown";
    }
    window.getOpenStatus = getOpenStatus;

    function isRecentlyActive(l) {
      if (!l || !l.lastActiveAt) return false;
      return (Date.now() - new Date(l.lastActiveAt).getTime()) <= 12 * 3600 * 1000;
    }
    window.isRecentlyActive = isRecentlyActive;

    function isLiveNow(l) {
      return isRecentlyActive(l);
    }

    function buildHoursEditor(boxId, chk24Id, copyBtnId) {
      const box = document.getElementById(boxId);
      if (!box || box.dataset.init) return;
      box.dataset.init = "1";
      box.innerHTML = GARAK_WEEKDAYS.map(d => `
        <div class="flex items-center justify-between gap-2 text-xs bg-white rounded-xl border border-zinc-200 px-2.5 py-1.5 flex-wrap" data-hday="${d.key}">
          <span class="font-bold text-zinc-800 w-14">${d.label}</span>
          <label class="flex items-center gap-1 text-zinc-600 font-bold cursor-pointer">
            <input type="checkbox" class="hday-closed accent-red-600"> مقفول
          </label>
          <div class="flex items-center gap-1">
            <input type="time" class="hday-from rounded-lg border border-zinc-300 px-1.5 py-1 text-xs" aria-label="من ${d.label}">
            <span>–</span>
            <input type="time" class="hday-to rounded-lg border border-zinc-300 px-1.5 py-1 text-xs" aria-label="إلى ${d.label}">
          </div>
        </div>
      `).join("");
      box.querySelectorAll("[data-hday]").forEach(row => {
        const chk = row.querySelector(".hday-closed");
        const fIn = row.querySelector(".hday-from");
        const tIn = row.querySelector(".hday-to");
        chk.addEventListener("change", () => { fIn.disabled = tIn.disabled = chk.checked; });
      });
      const reg24 = document.getElementById(chk24Id);
      if (reg24) reg24.addEventListener("change", () => {
        box.style.opacity = reg24.checked ? ".45" : "1";
        box.style.pointerEvents = reg24.checked ? "none" : "auto";
      });
      const copyBtn = document.getElementById(copyBtnId);
      if (copyBtn) copyBtn.addEventListener("click", () => {
        const first = box.querySelector('[data-hday="sat"]');
        if (!first) return;
        const cl = first.querySelector(".hday-closed").checked;
        const fr = first.querySelector(".hday-from").value;
        const to = first.querySelector(".hday-to").value;
        box.querySelectorAll("[data-hday]").forEach(r => {
          r.querySelector(".hday-closed").checked = cl;
          r.querySelector(".hday-from").value = fr;
          r.querySelector(".hday-to").value = to;
          r.querySelector(".hday-from").disabled = r.querySelector(".hday-to").disabled = cl;
        });
        if (typeof showToast === "function") showToast("تم نسخ مواعيد السبت لكل الأيام ✓");
      });
    }

    function fillHoursEditor(boxId, chk24Id, hoursJson, fallbackOpen24h) {
      buildHoursEditor(boxId, chk24Id, boxId === "edit-hours-days" ? "btn-edit-copy-hours-all" : "btn-copy-hours-all");
      const box = document.getElementById(boxId);
      const chk24 = document.getElementById(chk24Id);
      const is24 = !!(hoursJson?.is24h === true || (!hoursJson && fallbackOpen24h));
      if (chk24) chk24.checked = is24;
      if (!box) return;
      box.style.opacity = is24 ? ".45" : "1";
      box.style.pointerEvents = is24 ? "none" : "auto";
      const days = (hoursJson && hoursJson.days) || {};
      box.querySelectorAll("[data-hday]").forEach(r => {
        const d = days[r.dataset.hday];
        const chk = r.querySelector(".hday-closed");
        const fIn = r.querySelector(".hday-from");
        const tIn = r.querySelector(".hday-to");
        if (d && d.closed === true) {
          chk.checked = true; fIn.value = ""; tIn.value = ""; fIn.disabled = tIn.disabled = true;
        } else if (d && Array.isArray(d.slots) && d.slots[0]) {
          chk.checked = false; fIn.value = d.slots[0].from || ""; tIn.value = d.slots[0].to || ""; fIn.disabled = tIn.disabled = false;
        } else {
          chk.checked = false; fIn.value = ""; tIn.value = ""; fIn.disabled = tIn.disabled = false;
        }
      });
    }

    function readHoursEditor(boxId, chk24Id) {
      const reg24 = document.getElementById(chk24Id);
      if (reg24 && reg24.checked) return { is24h: true, days: {} };
      const box = document.getElementById(boxId);
      if (!box) return null;
      const days = {};
      let anySet = false;
      box.querySelectorAll("[data-hday]").forEach(r => {
        const k = r.dataset.hday;
        const cl = r.querySelector(".hday-closed").checked;
        const fr = r.querySelector(".hday-from").value;
        const to = r.querySelector(".hday-to").value;
        if (cl) { days[k] = { closed: true, slots: [] }; anySet = true; }
        else if (fr && to) { days[k] = { closed: false, slots: [{ from: fr, to }] }; anySet = true; }
      });
      return anySet ? { is24h: false, days } : null;
    }

    function initRegHoursEditor() {
      const box = document.getElementById("reg-hours-days");
      if (!box || box.dataset.init) return;
      box.dataset.init = "1";
      box.innerHTML = GARAK_WEEKDAYS.map(d => `
        <div class="flex items-center justify-between gap-2 text-xs bg-white rounded-xl border border-zinc-200 px-2.5 py-1.5 flex-wrap" data-hday="${d.key}">
          <span class="font-bold text-zinc-800 w-14">${d.label}</span>
          <label class="flex items-center gap-1 text-zinc-600 font-bold cursor-pointer">
            <input type="checkbox" class="hday-closed accent-red-600"> مقفول
          </label>
          <div class="flex items-center gap-1">
            <input type="time" class="hday-from rounded-lg border border-zinc-300 px-1.5 py-1 text-xs" aria-label="من ${d.label}">
            <span>–</span>
            <input type="time" class="hday-to rounded-lg border border-zinc-300 px-1.5 py-1 text-xs" aria-label="إلى ${d.label}">
          </div>
        </div>
      `).join("");
      box.querySelectorAll("[data-hday]").forEach(row => {
        const chk = row.querySelector(".hday-closed");
        const fIn = row.querySelector(".hday-from");
        const tIn = row.querySelector(".hday-to");
        chk.addEventListener("change", () => { fIn.disabled = tIn.disabled = chk.checked; });
      });
      const reg24 = document.getElementById("reg-24h");
      if (reg24) reg24.addEventListener("change", () => { box.style.opacity = reg24.checked ? ".45" : "1"; box.style.pointerEvents = reg24.checked ? "none" : "auto"; });
      const copyBtn = document.getElementById("btn-copy-hours-all");
      if (copyBtn) copyBtn.addEventListener("click", () => {
        const first = box.querySelector('[data-hday="sat"]');
        if (!first) return;
        const cl = first.querySelector(".hday-closed").checked;
        const fr = first.querySelector(".hday-from").value;
        const to = first.querySelector(".hday-to").value;
        box.querySelectorAll("[data-hday]").forEach(r => {
          r.querySelector(".hday-closed").checked = cl;
          r.querySelector(".hday-from").value = fr;
          r.querySelector(".hday-to").value = to;
          r.querySelector(".hday-from").disabled = r.querySelector(".hday-to").disabled = cl;
        });
        if (typeof showToast === "function") showToast("تم نسخ مواعيد السبت لكل الأيام ✓");
      });
    }

    function readRegHoursJson() {
      const reg24 = document.getElementById("reg-24h");
      if (reg24 && reg24.checked) return { is24h: true, days: {} };
      const box = document.getElementById("reg-hours-days");
      if (!box) return null;
      const days = {};
      let anySet = false;
      box.querySelectorAll("[data-hday]").forEach(r => {
        const k = r.dataset.hday;
        const cl = r.querySelector(".hday-closed").checked;
        const fr = r.querySelector(".hday-from").value;
        const to = r.querySelector(".hday-to").value;
        if (cl) { days[k] = { closed: true, slots: [] }; anySet = true; }
        else if (fr && to) { days[k] = { closed: false, slots: [{ from: fr, to }] }; anySet = true; }
      });
      return anySet ? { is24h: false, days } : null;
    }

    function ensurePulseState() {
      if (!Array.isArray(state.dailyPrices) || state.dailyPrices.length === 0) {
        state.dailyPrices = DEFAULT_PRICES.map(p => ({ ...p }));
      }
      if (!Array.isArray(state.requests)) {
        state.requests = [];
      }
    }
    let aiOnly24h = false;
    let aiOnlyOffers = false;
    let aiKeyword = "";
    let activeDetailId = null;
    let detItemFilter = "";
    let selectedProvId = state.listings[0] ? state.listings[0].id : null;
    // ما لم يختر المستخدم نشاطاً بنفسه، تفتح لوحة التاجر على نشاطه الموثّق
    let provPicked = false;
    function ownShopId(allowed) {
      const uid = window.GARAK_CLOUD?.user?.id;
      return uid ? allowed.find(x => x._owner === uid && x.ownerClaimed)?.id : null;
    }
    window.GARAK_openOwnShop = () => { provPicked = false; };
    // ==== الأدوار: مالك / مشرف ====
    // isOwner=false يعني المشرف شغّال: يشوف ويقبل الطلبات والردود، لكن الأسعار
    // وإضافة/حذف الأنشطة والمندوبين وإعدادات الموقع وإضافة مشرفين للمالك فقط.
    function gkRole() {
      const c = window.GARAK_CLOUD;
      if (!c || !c.isAdmin) return null;
      return c.isSupervisor ? "supervisor" : "owner";
    }
    function gkIsOwner() { return gkRole() === "owner"; }
    function gkIsSupervisor() { return gkRole() === "supervisor"; }

    let activeAdminTab = "orders";
    let admSearch = "";
    let admSort = { key: "views", dir: "desc" };
    let chartVillages = null;
    let chartCats = null;
    let toastTimer = null;
    let aiChatHistory = [];
    const garakMemory = {};

    function showToast(msg) {
      const el = document.getElementById("toast");
      document.getElementById("toast-msg").textContent = msg;
      el.classList.remove("hidden");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
    }

    // ===== v3.5.30: كارت المالك + شيت التسجيل =====
    function ownerHelpHref(l) {
      const st = (state && state.settings) || {};
      const num = String(st.ownerWhatsApp || "201126630356").replace(/\D/g, "");
      const txt = "السلام عليكم، أنا صاحب نشاط «" + ((l && l.name) || "") + "» على تطبيق جارك ومحتاج مساعدة في التسجيل.\n" +
        "https://rawad-store.github.io/garak/?id=" + ((l && l.id) || "");
      return "https://wa.me/" + num + "?text=" + encodeURIComponent(txt);
    }
    // جلسة المالك بقت تفتح كمان لصاحب النشاط اللي مربوط بحسابه في السحابة (قبل كده كانت للأدمن بس)
    function cloudOwnedListings() {
      const uid = window.GARAK_CLOUD && window.GARAK_CLOUD.user && window.GARAK_CLOUD.user.id;
      if (!uid) return [];
      return (state.listings || []).filter(x => x && x._owner === uid && x.ownerClaimed);
    }
    // كارت نجاح واحد واضح بعد التسجيل: مفيش تشتيت — خطوة واحدة بعد كده
    function showOwnerSuccess(item) {
      const old = document.getElementById("owner-success-card");
      if (old) old.remove();
      try { const _n = document.getElementById("garak-notif-ask"); if (_n) _n.remove(); } catch (e) {}
      const card = document.createElement("div");
      card.id = "owner-success-card";
      card.setAttribute("role", "status");
      card.style.cssText = "position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;background:rgba(8,15,28,.55);padding:16px;direction:rtl";
      const pendingApproval = !!(window.GARAK_CLOUD && window.GARAK_CLOUD.enabled && !window.GARAK_CLOUD.isAdmin);
      card.innerHTML =
        '<div style="width:100%;max-width:420px;background:#fff;border-radius:22px;padding:20px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.28)">' +
          '<div style="font-size:40px;line-height:1;margin-bottom:6px">🎉</div>' +
          '<h3 style="margin:0 0 6px;font-size:17px;font-weight:900;color:#0F2342">' + (pendingApproval ? "تم حفظ صفحتك" : "صفحتك جاهزة") + '</h3>' +
          '<p style="margin:0 0 14px;font-size:13px;color:#475569;line-height:1.7">' +
            (pendingApproval
              ? '«' + esc(item.name) + '» محفوظة عندنا وبانتظار موافقة الإدارة قبل ما تظهر للناس — هنبلغك أول ما تنشر. وتقدر تضيف منتجاتك من دلوقتي.'
              : '«' + esc(item.name) + '» بقت على جارك. الخطوة اللي بعدها: أضف أول منتج أو خدمة عشان الناس تلاقيها.') + '</p>' +
          '<button id="os-add" type="button" style="width:100%;min-height:46px;border:none;border-radius:13px;background:#F6B21B;color:#0F2342;font-size:14.5px;font-weight:900;cursor:pointer">أضف أول منتج</button>' +
          '<button id="os-view" type="button" style="width:100%;min-height:44px;margin-top:8px;border:1px solid #0F2342;border-radius:13px;background:#fff;color:#0F2342;font-size:14px;font-weight:900;cursor:pointer">شوف صفحتي</button>' +
          '<button id="os-close" type="button" style="width:100%;min-height:38px;margin-top:6px;border:none;background:transparent;color:#94a3b8;font-size:12.5px;font-weight:800;cursor:pointer">تمام، كمّل بعدين</button>' +
        '</div>';
      document.body.appendChild(card);
      const close = () => {
        try { card.dispatchEvent(new Event("gk-closed")); } catch (e) {}
        card.remove();
      };
      card.addEventListener("click", ev => { if (ev.target === card) close(); });
      card.querySelector("#os-close").onclick = close;
      card.querySelector("#os-view").onclick = () => { close(); openDetail(item.id); };
      card.querySelector("#os-add").onclick = () => {
        close();
        const box = document.getElementById("form-add-item");
        if (box) {
          box.scrollIntoView({ behavior: "smooth", block: "center" });
          setTimeout(() => { const n = document.getElementById("item-name"); if (n) n.focus(); }, 400);
        }
      };

    }
    // لما جلسة السحابة تجهز بعد تحميل الصفحة، نعيد رسم كارت المالك للنشاط المفتوح
    window.addEventListener("garak:cloud-ready", () => {
      try {
        if (!activeDetailId) return;
        const _l = (state.listings || []).find(x => x.id === activeDetailId);
        if (_l) renderOwnerCard(_l);
      } catch (e) {}
    });
    function markProvSteps(current) {
      // v246: في وضع رابط المالك مفيش «سجّل حسابك» — الخطوة ١ بتبقى «دخلت برابط مالك»
      const _linkMode = !!(ownerSession && ownerSession.linkToken);
      document.querySelectorAll(".prov-step").forEach(el => {
        const n = Number(el.getAttribute("data-step") || 0);
        const done = n < current;
        const now = n === current;
        el.style.background = done ? "#ecfdf5" : (now ? "#0F2342" : "#fff");
        el.style.borderColor = done ? "#6ee7b7" : (now ? "#0F2342" : "#e2e8f0");
        const t = el.querySelectorAll("div");
        if (t[0]) t[0].style.color = now ? "#F6B21B" : (done ? "#059669" : "#94a3b8");
        if (t[1]) {
          if (!t[1].dataset.base) t[1].dataset.base = t[1].textContent.replace(/^✓\s*/, "");
          if (_linkMode && n === 1) t[1].dataset.base = "دخلت برابط مالك";
          t[1].style.color = now ? "#F6B21B" : (done ? "#065f46" : "#0F2342");
          t[1].textContent = (done ? "✓ " : "") + t[1].dataset.base;
        }
      });
    }
    function renderOwnerCard(l) {
      const _cb = document.getElementById("det-claim-bar");
      const _st = document.getElementById("det-source-text");
      const claimBtn = document.getElementById("btn-det-claim-owner");
      const _ln = document.getElementById("det-owner-line");
      const _hp = document.getElementById("det-owner-help");
      if (!_cb || !claimBtn) return;
      _cb.classList.remove("hidden");
      if (_hp) _hp.href = ownerHelpHref(l);
      claimBtn.onclick = null;
      claimBtn.dataset.claimWired = "";
      claimBtn.dataset.lid = String(l.id || "");
      claimBtn.dataset.linked = l.ownerClaimed ? "1" : "";
      claimBtn.classList.remove("is-pending");
      claimBtn.disabled = false;
      claimBtn.style.background = "#0F2342";
      claimBtn.style.color = "#F6B21B";
      const cloud = window.GARAK_CLOUD;
      const signed = !!(cloud && cloud.enabled && cloud.user);
      if (l.ownerClaimed) {
        const _uid = (cloud && cloud.user && cloud.user.id) ? cloud.user.id : "";
        // «بتاعتي» = جلسة مالك مفتوحة، أو الحساب المربوط بالصفحة نفسه، أو مشرف
        const isMine = !!(ownerSession || (signed && _uid && l._owner && l._owner === _uid) || (signed && cloud && cloud.isAdmin));
        const canEnter = isMine;
        if (_st) _st.textContent = canEnter ? "✓ صفحتك" : "✓ صفحة مرتبطة بحساب مالك";
        if (_hp) _hp.textContent = "مش فاكر الإيميل؟ كلّمني على واتساب";
        if (_ln) _ln.textContent = canEnter
          ? "الصفحة دي تحت إدارتك — عدّل بياناتها وأضف منتجاتك من لوحة نشاطي."
          : (signed
            ? "إنت داخل بحساب مختلف. الصفحة دي تحت إدارة صاحبها — ادخل بالحساب المربوط بيها."
            : "لو دي صفحتك، ادخل بالحساب اللي ربطتها بيه.");
        claimBtn.textContent = canEnter ? "ادخل لوحة نشاطي" : (signed ? "ادخل بحساب المالك" : "أنا صاحب الصفحة — دخول");
        claimBtn.dataset.claimWired = "1";
        claimBtn.onclick = () => {
          closeDetailModal();
          if (!canEnter) {
            if (cloud && typeof cloud.openOwnerAuth === "function") cloud.openOwnerAuth({ mode: "login", shopName: l.name, listingId: l.id, linked: true });
            else showToast("الدخول يحتاج اتصالاً بالإنترنت");
            return;
          }
          selectedProvId = l.id;
          provPicked = true;
          switchMode("provider");
        };
        return;
      }
      if (_hp) _hp.textContent = "مش عارف أسجل؟ كلّمني على واتساب";
      if (_st) _st.textContent = l.source
        ? ("المصدر: " + l.source + (l.phone ? "" : " (الهاتف بانتظار استكماله)"))
        : "بيانات قابلة للإدارة من المالك";
      if (_ln) _ln.textContent = signed
        ? "الصفحة دي مش مربوطة بحساب. ابعت طلب إدارتها وهنراجعه."
        : "تقدر تدير الصفحة دي بنفسك: تعدّل بياناتها وتضيف منتجاتك وترد على الناس.";
      if (!signed) {
        claimBtn.textContent = "أنا صاحب النشاط — ابدأ";
        claimBtn.dataset.claimWired = "1";
        claimBtn.onclick = () => {
          closeDetailModal();
          if (cloud && typeof cloud.openOwnerAuth === "function") cloud.openOwnerAuth({ mode: "login", shopName: l.name, listingId: l.id });
          else showToast("الدخول يحتاج اتصالاً بالإنترنت");
        };
        return;
      }
      let pendingClaim = false;
      try { pendingClaim = localStorage.getItem("garak_claim_after_login") === l.id; } catch (e) { pendingClaim = false; }
      claimBtn.textContent = pendingClaim ? "كمّل طلب إدارة الصفحة" : "ابعت طلب إدارة الصفحة";
      if (pendingClaim) { claimBtn.style.background = "#F6B21B"; claimBtn.style.color = "#0F2342"; }
      claimBtn.dataset.claimWired = "1";
      claimBtn.onclick = async () => {
        claimBtn.disabled = true;
        claimBtn.textContent = "جارٍ الربط…";
        const res = await cloud.requestClaim(l.id);
        if (!res || !res.ok) {
          showToast((res && res.error) || "تعذّر إرسال الطلب");
          claimBtn.disabled = false;
          claimBtn.textContent = "ابعت طلب إدارة الصفحة";
          return;
        }
        try { localStorage.removeItem("garak_claim_after_login"); } catch (e) {}
        claimBtn.textContent = "طلبك وصلنا — بنراجعه ⏳";
        claimBtn.disabled = true;
        showToast("تم إرسال طلب الربط — بنراجعه ونبلغك ✓");
      };
      if (cloud.myClaimState) {
        cloud.myClaimState(l.id).then((st) => {
          if (!st || !st.ok) return;
          if (st.state === "pending") { claimBtn.textContent = "طلبك وصلنا — بنراجعه ⏳"; claimBtn.disabled = true; }
          else if (st.state === "approved") { claimBtn.textContent = "تم اعتماد ربطك ✓"; claimBtn.disabled = true; }
        }).catch(() => {});
      }
    }
    // v3.5.19: زر «أنت المالك؟» لازم يشتغل دايمًا.
    // أحيانًا المودال بيتعاد بناؤه فيضيع onclick، والزر يبقى ميت للزائر.
    // المستمع ده على مستند الصفحة (capture) فبيشتغل مهما حصل إعادة رسم.
    document.addEventListener("click", (ev) => {
      const btn = ev.target && ev.target.closest ? ev.target.closest("#btn-det-claim-owner") : null;
      if (!btn || btn.disabled) return;
      if (btn.dataset.claimWired || typeof btn.onclick === "function") return;
      ev.preventDefault();
      const _lid = btn.getAttribute("data-lid") || "";
      const _l = (state.listings || []).find(x => x.id === _lid) || null;
      if (window.GARAK_CLOUD && typeof window.GARAK_CLOUD.openOwnerAuth === "function") {
        window.GARAK_CLOUD.openOwnerAuth({ mode: "login", shopName: _l ? _l.name : "", listingId: _lid, linked: btn.getAttribute("data-linked") === "1" });
        return;
      }
      const clForm = document.getElementById("cl-form");
      const clIn = document.getElementById("cl-in");
      if (clForm) { clForm.hidden = false; clForm.scrollIntoView({ behavior: "smooth", block: "center" }); }
      else if (clIn) { clIn.click(); }
      else { showToast("الدخول يحتاج اتصالاً بالإنترنت"); }
    }, true);

    function getAllCategories() {
      return [...new Set([...DEFAULT_CATEGORIES, ...(state.customCategories || []), ...state.listings.map(l => l.category)])].filter(Boolean);
    }

    function getAllVillages() {
      const official = ["مركز أبوحماد", ...ABU_HAMMAD_UNITS.flatMap(u => u.villages)];
      return [...new Set([...official, ...(state.customVillages || []), ...state.listings.map(l => l.village)])].filter(Boolean);
    }

    function populateDropdowns() {
      const cats = getAllCategories();
      const vills = getAllVillages();

      const catOpts = cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("") + `<option value="${CUSTOM_VAL}">➕ مجال آخر (اكتب يدوياً...)</option>`;
      const villOpts = vills.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("") + `<option value="${CUSTOM_VAL}">➕ قرية / بلد أخرى (اكتب يدوياً...)</option>`;

      const regCat = document.getElementById("reg-cat");
      if (regCat) regCat.innerHTML = catOpts;
      ["reg-village", "prof-village"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = villOpts;
      });
      const dirV = document.getElementById("dir-village-filter");
      if (dirV) {
        dirV.innerHTML = `<option value="all">كل القرى والمناطق (${vills.length})</option>` + vills.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("");
        dirV.value = selVillage;
      }
    }

    // ===== v30 Next-Gen Client-Side Arabic AI Search Engine =====
    function normAr(s) {
      return String(s || "")
        .toLowerCase()
        .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
        .replace(/[أإآٱ]/g, "ا")
        .replace(/ة/g, "ه")
        .replace(/ى/g, "ي")
        .replace(/ؤ/g, "و")
        .replace(/ئ/g, "ي")
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
    }
    function stemAr(tok) {
      let t = normAr(tok);
      if (t.length > 4 && (t.startsWith("وال") || t.startsWith("بال") || t.startsWith("كال") || t.startsWith("فال"))) t = t.slice(3);
      else if (t.length > 3 && (t.startsWith("ال") || t.startsWith("لل"))) t = t.slice(2);
      return t;
    }
    function editDist(a, b) {
      if (a === b) return 0;
      const al = a.length, bl = b.length;
      if (Math.abs(al - bl) > 2) return 3;
      const dp = Array.from({ length: bl + 1 }, (_, i) => i);
      for (let i = 1; i <= al; i++) {
        let prev = dp[0]; dp[0] = i;
        for (let j = 1; j <= bl; j++) {
          const cur = dp[j];
          dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
          prev = cur;
        }
      }
      return dp[bl];
    }
    const AI_STOPWORDS = new Set(["في","من","علي","الي","عن","او","مع","هل","عايز","عاوز","محتاج","محتاجه","عايزه","ابي","فين","احسن","افضل","اقرب","قريب","مكان","محل","رقم","بتاع","دلوقتي","النهارده","ممكن","لو","سمحت","ابحث","دور","بكام","سعر","اسعار","كام","عندكم","عندك","مش","ايه","اكون","تلاقي"]);
    /* v232: مرادفات عامية → مصطلحات الدليل (كلها بصيغة normAr: ة→ه، ى→ي) */
    const AI_SYNONYMS = {
      "دكتور":["عياده","عيادات","طبيب","مستشفي","مركز طبي"],
      "طبيب":["دكتور","عياده","عيادات"],
      "عياده":["دكتور","طبيب","مستشفي"],
      "فرن":["مخبز","مخبوزات","حلويات"],
      "مخبز":["فرن","مخبوزات"],
      "سجاير":["بقاله","سوبر ماركت","تموين"],
      "بقاله":["سوبر ماركت","تموين"],
      "سوبرماركت":["سوبر ماركت","بقاله","تموين"],
      "موبايل":["تليفون","صيانه","الكترونيات"],
      "تليفون":["موبايل","صيانه"],
      "سباك":["حرفيون","صيانه","ادوات صحيه"],
      "كهربائي":["حرفيون","صيانه","كهرباء"],
      "نجار":["حرفيون","صيانه","موبيليات"],
      "حداد":["حرفيون","صيانه"],
      "ورق":["مكتبه","قرطاسيه","طباعه"],
      "طباعه":["مكتبه","قرطاسيه"],
      "دوا":["صيدليه","صيدليات","علاج"],
      "علاج":["صيدليه","دوا"],
      "هدوم":["ملابس","ازياء"],
      "ملابس":["هدوم","ازياء"],
      "اكل":["مطعم","مطاعم","مأكولات"],
      "مطعم":["مطاعم","مأكولات","اكل"],
      "عيش":["مخبز","فرن","مخبوزات"],
      "عطاره":["اعشاب","عطاره"],
      "اعشاب":["عطاره"],
      "دواجن":["فراخ","البان","زراعيه"],
      "فراخ":["دواجن"],
      "علف":["اعلاف","زراعيه","البان"]
    };
    function searchTokens(q) {
      return normAr(q).split(" ").map(stemAr).filter(t => t.length >= 2 && !AI_STOPWORDS.has(t));
    }
    function scoreListingForQuery(l, rawQuery) {
      const qn = normAr(rawQuery);
      if (!qn) return 0;
      const nameN = normAr(l.name);
      const catN = normAr(l.category);
      const villN = normAr(l.village);
      const addrN = normAr(l.address);
      const offN = normAr(l.offer || "");
      const itemsN = normAr((l.items || []).map(i => i.name).join(" "));
      const blob = `${nameN} ${catN} ${villN} ${addrN} ${offN} ${itemsN}`;
      const blobWords = blob.split(" ").map(stemAr).filter(Boolean);
      let score = 0;
      if (nameN === qn) score += 140;
      else if (nameN.includes(qn)) score += 90;
      if (itemsN.includes(qn)) score += 55;
      if (offN.includes(qn)) score += 35;
      if (catN.includes(qn)) score += 30;
      if (villN.includes(qn) || addrN.includes(qn)) score += 25;

      const toks = searchTokens(rawQuery);
      let matchedToks = 0;
      for (const t of toks) {
        if (nameN.includes(t)) { score += 45; matchedToks++; }
        else if (itemsN.includes(t)) { score += 30; matchedToks++; }
        else if (offN.includes(t)) { score += 20; matchedToks++; }
        else if (catN.includes(t) || villN.includes(t) || addrN.includes(t)) { score += 18; matchedToks++; }
        else {
          const maxD = t.length >= 5 ? 2 : 1;
          if (t.length >= 3 && blobWords.some(w => Math.abs(w.length - t.length) <= maxD && editDist(t, w) <= maxD)) {
            score += 18; matchedToks++;
          } else {
            const syns = AI_SYNONYMS[t] || [];
            if (syns.some(sy => blob.includes(sy))) { score += 16; matchedToks++; }
          }
        }
      }
      if (score > 0) {
        if (toks.length && matchedToks === toks.length) score += 25;
        if (isLiveNow(l)) score += 30;
        score += (PLAN_PRICES[l.plan] || 0) * 0.05 + avgRating(l) * 2;
      }
      return score;
    }
    function getRecentSearches() {
      try { const a = JSON.parse(localStorage.getItem("garak_recent_searches") || "[]"); return Array.isArray(a) ? a.slice(0, 5) : []; } catch { return []; }
    }
    function saveRecentSearch(q) {
      const t = String(q || "").trim();
      if (t.length < 2) return;
      try {
        const next = [t, ...getRecentSearches().filter(x => normAr(x) !== normAr(t))].slice(0, 5);
        localStorage.setItem("garak_recent_searches", JSON.stringify(next));
      } catch (e) {}
    }

    // Smart Arabic AI Intent Matcher (reused by both Hero Search & Conversational Concierge!)
    function analyzeArabicIntent(query) {
      const q = normAr(query);
      const result = { only24h: false, onlyOffers: false, wantsDelivery: false, category: "الكل", village: "all", keyword: "", reasons: [] };
      if (!q) return result;

      if (q.includes("توصيل") || q.includes("دليفري") || q.includes("مندوب") || q.includes("موتوسيكل") || q.includes("مشوار")) {
        result.wantsDelivery = true; result.reasons.push("خدمة التوصيل السريع");
      }
      if (q.includes("24") || q.includes("ليل") || q.includes("سهران") || q.includes("طواري") || q.includes("مناوب") || q.includes("دلوقتي") || q.includes("شغال")) {
        result.only24h = true; result.reasons.push("المتاحة 24 ساعة");
      }
      if (q.includes("عرض") || q.includes("عروض") || q.includes("خصم") || q.includes("تخفيض") || q.includes("ارخص")) {
        result.onlyOffers = true; result.reasons.push("التي لديها عروض حالية");
      }

      const catHints = [
        { k: ["مكتب", "قرطاسي", "طباع", "تصوير", "ملازم", "كتب", "ورق", "ادوات مدرسي"], cat: "مكتبات وقرطاسية وطباعة" },
        { k: ["صيدل", "دواء", "دوا", "علاج", "عياد", "دكتور", "طبيب", "كشف", "ضغط", "سكر", "صداع", "مسكن", "تحاليل"], cat: "صيدليات وعيادات" },
        { k: ["كهرب", "سباك", "نجار", "صيان", "حرف", "تكييف", "فني", "عطل", "موتور", "غسال", "ثلاج", "دش"], cat: "حرفيون وصيانة" },
        { k: ["مطعم", "شاورما", "مشوي", "اكل", "فراخ", "بيتزا", "عشا", "غدا", "جعان", "ساندوتش", "كريب", "كشري", "فول", "طعمي"], cat: "مطاعم ومأكولات" },
        { k: ["البان", "لبن", "جبن", "زراع", "علف", "فلاح", "زبد", "سمن", "بيض"], cat: "ألبان ومستلزمات زراعية" },
        { k: ["فطير", "بقلاو", "مخبز", "حلو", "عيش", "كيك", "تورت", "فرن"], cat: "مخبوزات وحلويات" },
        { k: ["بناء", "تشطيب", "دهان", "جبس", "اسمنت", "سيراميك", "حديد", "حدايد", "بويات"], cat: "مواد بناء وتشطيبات" },
        { k: ["ملابس", "هدوم", "جاهز", "احذي", "جزم", "شنط", "ترزي"], cat: "ملابس جاهزة" },
        { k: ["سوبر", "ماركت", "تموين", "بقال", "زيت", "مكرون", "ارز"], cat: "سوبر ماركت وتموين" }
      ];
      for (const h of catHints) {
        if (h.k.some(w => q.includes(w))) {
          const allCats = getAllCategories();
          const hitCat = allCats.find(c => normAr(c) === normAr(h.cat) || normAr(c).includes(normAr(h.cat).split(" ")[0]));
          if (hitCat) { result.category = hitCat; result.reasons.push(`مجال: ${hitCat}`); break; }
        }
      }

      const matchedVill = getAllVillages().find(v => q.includes(normAr(v)));
      if (matchedVill) { result.village = matchedVill; result.reasons.push(`في ${matchedVill}`); }

      // Always keep fuzzy keyword when user typed a specific name not fully explained by filters
      if (result.reasons.length === 0 || searchTokens(query).length >= 2) {
        result.keyword = query.trim();
        if (result.reasons.length === 0) result.reasons.push(`بحث ذكي مرن عن "${query.trim()}"`);
      }
      return result;
    }

    function hideSearchSuggest() {
      document.getElementById("ai-search-suggest")?.classList.add("hidden");
    }

    function renderSearchSuggest(raw) {
      const box = document.getElementById("ai-search-suggest");
      if (!box) return;
      const q = String(raw || "").trim();
      if (!q) {
        const recents = getRecentSearches();
        if (!recents.length) { box.classList.add("hidden"); return; }
        box.innerHTML = `<div class="px-2 py-1 text-[11px] font-black text-zinc-500">عمليات بحث سابقة</div>` +
          `<div class="flex flex-wrap gap-1.5 px-2 pb-1.5">` +
          recents.map(r => `<button type="button" data-sug-query="${esc(r)}" class="px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-amber-100 text-zinc-800 text-xs font-bold">↺ ${esc(r)}</button>`).join("") +
          `</div>`;
        box.classList.remove("hidden");
        box.querySelectorAll("[data-sug-query]").forEach(b => b.onclick = () => {
          document.getElementById("ai-search-input").value = b.dataset.sugQuery;
          hideSearchSuggest();
          runAISearch(b.dataset.sugQuery);
        });
        return;
      }
      const intent = analyzeArabicIntent(q);
      const topHits = state.listings
        .filter(l => l.active)
        .map(l => ({ l, s: scoreListingForQuery(l, q) }))
        .filter(x => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 5);
      let html = "";
      if (intent.wantsDelivery) {
        html += `<button type="button" id="sug-go-delivery" class="w-full text-right px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-black flex items-center justify-between"><span>🛵 الانتقال إلى قسم التوصيل والمندوبين</span><span>←</span></button>`;
      }
      if (topHits.length) {
        html += `<div class="px-2 pt-1 text-[11px] font-black text-zinc-500">نتائج فورية (${topHits.length})</div>`;
        html += topHits.map(({ l }) => `
          <button type="button" data-sug-id="${esc(l.id)}" class="w-full text-right px-3 py-2 rounded-xl hover:bg-zinc-100 flex items-center justify-between gap-2 text-xs">
            <span class="min-w-0"><strong class="text-zinc-950 block truncate">${esc(l.name)}</strong><span class="text-zinc-500 font-bold">${esc(l.category)} • ${esc(l.village)}</span></span>
            <span class="shrink-0 text-amber-600 font-black">عرض ←</span>
          </button>`).join("");
      } else {
        html += `<div class="px-3 py-2 text-xs text-zinc-500 font-bold">اضغط «بحث ذكي» للبحث الموسّع أو اسأل أهل البلد في «مين عنده؟».</div>`;
      }
      box.innerHTML = html;
      box.classList.remove("hidden");
      box.querySelector("#sug-go-delivery")?.addEventListener("click", () => { hideSearchSuggest(); switchMode("delivery"); });
      box.querySelectorAll("[data-sug-id]").forEach(b => b.onclick = () => {
        saveRecentSearch(q);
        hideSearchSuggest();
        openDetail(b.dataset.sugId);
      });
    }

    /* v239: البحث الفاضي — اقتراح كلمات بديلة بالذكاء (بتتكاش في الذاكرة لكل كلمة) */
    let _srBusy = "";
    async function gkSearchRescue(q) {
      try {
        const empty = document.getElementById("listings-empty");
        const text = String(q || "").trim();
        if (!empty || text.length < 3 || _srBusy === text) return;
        _srBusy = text;
        const r = await gkAiTask("search_rescue", text, { categories: getAllCategories().slice(0, 30) });
        const terms = (r && Array.isArray(r.terms)) ? r.terms.slice(0, 3) : [];
        if (!terms.length || !empty.isConnected) return;
        const old = document.getElementById("gk-sr");
        if (old) old.remove();
        const el = document.createElement("div");
        el.id = "gk-sr";
        el.className = "mt-3 flex flex-wrap items-center justify-center gap-2";
        el.innerHTML = `<span class="text-xs font-black text-zinc-500">جرّب:</span>` +
          terms.map(t => `<button type="button" class="px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-amber-900 text-xs font-black" data-sr="${esc(t)}">${esc(t)}</button>`).join("");
        el.querySelectorAll("[data-sr]").forEach(b => b.addEventListener("click", () => {
          const inp = document.getElementById("ai-search-input");
          if (inp) inp.value = b.dataset.sr;
          runAISearch(b.dataset.sr);
        }));
        empty.appendChild(el);
      } catch (e) {}
    }

    /* v239: تعبئة قسم/قرية الطلب من نصه — بس لو المستخدم مااختارش بنفسه */
    let _reqAiTimer = null, _reqAiLast = "";
    function gkReqAutofill(text) {
      const t = String(text || "").trim();
      if (t.length < 8) return;
      clearTimeout(_reqAiTimer);
      _reqAiTimer = setTimeout(async () => {
        if (t === _reqAiLast) return;
        _reqAiLast = t;
        const r = await gkAiTask("req_classify", t, { categories: getAllCategories().slice(0, 30), villages: getAllVillages().slice(0, 60) });
        if (!r) return;
        if ((document.getElementById("req-title")?.value || "").trim() !== t) return;
        fillReqSelects();
        const cat = document.getElementById("req-category");
        const vil = document.getElementById("req-village");
        if (r.category && cat && cat.selectedIndex <= 0) cat.value = r.category;
        if (r.village && vil && vil.selectedIndex <= 0) vil.value = r.village;
        try { updateReqMatchHint(); } catch (e) {}
      }, 900);
    }

    function runAISearch(query) {
      hideSearchSuggest();
      const raw = String(query || "").trim();
      const intent = analyzeArabicIntent(raw);
      aiOnly24h = intent.only24h;
      aiOnlyOffers = intent.onlyOffers;
      aiKeyword = intent.keyword;
      selCategory = intent.category;
      selVillage = intent.village;

      if (!raw) {
        document.getElementById("ai-insight-banner").classList.add("hidden");
        renderDirectory();
        return;
      }

      saveRecentSearch(raw);
      document.getElementById("ai-insight-banner").classList.remove("hidden");
      const bannerEl = document.getElementById("ai-insight-text");
      const hasDeliveryHint = /(توصيل|دليفري|ديليفري|يوصل|توصيله|توصيلة)/.test(raw);
      const reasons = hasDeliveryHint ? [...intent.reasons, "ميزة التوصيل"] : intent.reasons;
      bannerEl.textContent = `تحليل جارك الذكي: ${reasons.join(" • ")}`;
      document.getElementById("dir-village-filter").value = selVillage;
      renderDirectory();
      document.getElementById("ai-insight-banner").scrollIntoView({ behavior: "smooth", block: "nearest" });
      setTimeout(() => document.getElementById("ai-insight-banner").scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    }

    // Build Conversational AI Concierge Reply grounded in live state
    const _aiQCache = new Map(); // v240: كاش أسئلة الجلسة — نفس السؤال مايستهلكش نداء تاني

    function openAIConcierge() {
      if (aiChatHistory.length === 0) {
        aiChatHistory.push({
          role: "ai",
          text: `أهلاً بك في مساعد **${state.settings.brandName || "جارك"} الذكي**! اسألني بأي طريقة عن محل، حرفي، صيدلية 24 ساعة، أو عروض اليوم في مركز أبوحماد وجميع قراه.`,
          matches: []
        });
      }
      renderAIChat();
      document.getElementById("modal-ai-concierge").classList.remove("hidden");
      if (window.lucide) lucide.createIcons();
    }

    function renderAIChat() {
      const box = document.getElementById("ai-chat-messages");
      box.innerHTML = aiChatHistory.map(msg => {
        if (msg.role === "user") {
          return `<div class="ai-chat-bubble flex justify-start"><div class="bg-zinc-950 text-[#FFD100] px-3.5 py-2.5 rounded-2xl rounded-tr-sm text-xs font-bold max-w-[85%] shadow-sm">${esc(msg.text)}</div></div>`;
        }
        const cards = (msg.matches || []).map(l => {
          const wa = waLink(listingWaPhone(l), (window.GKShare && window.GKShare.contact)
            ? window.GKShare.contact({ about: l.name, brand: state.settings.brandName })
            : `مرحباً، وصلت لكم عبر مساعد جارك الذكي بخصوص: ${l.name}`);
          return `
          <div class="ai-match-card bg-white border border-zinc-200 rounded-xl p-2.5 flex items-center gap-2.5 cursor-pointer hover:border-amber-400 transition shadow-sm" data-id="${esc(l.id)}">
            <img src="${esc(listingPhoto(l))}" alt="${esc(l.name)}" loading="lazy" decoding="async" class="w-12 h-12 rounded-lg object-cover shrink-0">
            <div class="min-w-0 flex-1">
              <p class="font-black text-xs text-zinc-950 truncate">${esc(l.name.replace(" (تجريبي)", ""))}</p>
              <p class="text-xs font-bold text-zinc-500 truncate">${esc(l.village)} • ${esc(l.hours)}</p>
            </div>
            ${wa ? `<a href="${esc(wa)}" target="_blank" rel="noopener noreferrer" class="ai-match-wa bg-emerald-600 text-white text-xs font-black px-2.5 py-1.5 rounded-lg shrink-0">واتساب</a>` : (hasValidPhone(l.phone) ? `<a href="tel:${esc(telLink(l.phone))}" class="ai-match-wa bg-zinc-950 text-[#FFD100] text-xs font-black px-2.5 py-1.5 rounded-lg shrink-0">اتصال</a>` : "")}
          </div>`;
        }).join("");
        const aiBadge = msg.source === "cloud"
          ? `<div class="text-[10px] font-black text-emerald-700 flex items-center gap-1"><span>✨</span><span>مساعد جارك الذكي (مباشر)</span></div>`
          : (msg.source === "offline"
              ? `<div class="text-[10px] font-black text-amber-700 flex items-center gap-1"><span>⚡</span><span>رد فوري من البيانات المحفوظة (بدون إنترنت)</span></div>`
              : (msg.source === "local"
                  ? `<div class="text-[10px] font-black text-sky-700 flex items-center gap-1"><span>⚡</span><span>رد فوري من دليل جارك</span></div>`
                  : ""));
        const retryBtn = (msg.source === "offline" || msg.source === "local") && msg.retryQuestion && navigator.onLine !== false
          ? `<button type="button" class="ai-retry-cloud mt-1.5 inline-flex items-center gap-1 text-[11px] font-black text-[#164A8A] bg-amber-50 border border-amber-300 rounded-lg px-2.5 py-1 hover:bg-amber-100 transition" data-q="${esc(msg.retryQuestion)}">✨ جرّب صياغة أوسع (مساعد فوري)</button>`
          : "";
        const bodyHtml = msg.pending
          ? `<p class="text-zinc-500 animate-pulse">جاري التفكير والبحث في دليل جارك…</p>`
          : `<p>${esc(msg.text).replace(/\*\*(.*?)\*\*/g, '<strong class="font-black text-zinc-950">$1</strong>').replace(/\n/g, '<br>')}</p>`;
        return `
          <div class="ai-chat-bubble flex justify-end">
            <div class="bg-white border border-zinc-200 px-3.5 py-2.5 rounded-2xl rounded-tl-sm text-xs text-zinc-800 font-semibold max-w-[92%] space-y-2 shadow-sm leading-relaxed">
              ${aiBadge}
              ${bodyHtml}
              ${cards ? `<div class="space-y-1.5 pt-1">${cards}</div>` : ""}
              ${retryBtn}
              ${(msg.chips || []).length ? `<div class="flex flex-wrap gap-1.5">${msg.chips.map(c => `<button type="button" class="ai-chip text-[11px] font-black bg-zinc-100 border border-zinc-200 rounded-full px-2.5 py-1" data-q="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
              ${msg.noMatch && msg.postQ ? `<button type="button" class="ai-post-request inline-flex items-center gap-1 text-[11px] font-black text-white bg-[#0F2342] rounded-lg px-3 py-1.5" data-q="${esc(msg.postQ)}">📣 انشر طلبك في «مين عنده؟»</button>` : ""}
            </div>
          </div>`;
      }).join("");

      box.querySelectorAll(".ai-match-card").forEach(c => c.addEventListener("click", e => {
        if (e.target.closest(".ai-match-wa")) return;
        document.getElementById("modal-ai-concierge").classList.add("hidden");
        openDetail(c.dataset.id);
      }));
      box.querySelectorAll(".ai-retry-cloud").forEach(btn => btn.addEventListener("click", () => {
        const q = btn.getAttribute("data-q") || "";
        if (q) sendAIChat(q, { forceCloud: true });
      }));
      box.querySelectorAll(".ai-chip").forEach(b => b.addEventListener("click", () => sendAIChat(b.getAttribute("data-q"))));
      // v242: «انشر طلبك في مين عنده؟» — يقفل المساعد، يفتح تاب الطلبات، ويعبّي العنوان بالسؤال (والتعبئة التلقائية تشتغل)
      box.querySelectorAll(".ai-post-request").forEach(btn => btn.addEventListener("click", () => {
        const q = btn.getAttribute("data-q") || "";
        document.getElementById("modal-ai-concierge").classList.add("hidden");
        switchMode("requests");
        const inp = document.getElementById("req-title");
        if (inp) {
          inp.value = q;
          inp.dispatchEvent(new Event("input", { bubbles: true }));
          setTimeout(() => { try { inp.focus(); } catch (e) {} }, 420);
        }
      }));
      box.scrollTop = box.scrollHeight;
    }

    function normalizeArAI(s) {
      return String(s || "")
        .toLowerCase()
        .replace(/[\u064B-\u065F\u0670]/g, "")
        .replace(/[أإآ]/g, "ا")
        .replace(/ة/g, "ه")
        .replace(/ى/g, "ي")
        .replace(/ؤ/g, "و")
        .replace(/ئ/g, "ي")
        .replace(/\s+/g, " ")
        .trim();
    }

    // ربط فئات الطلبات بفئات الأنشطة: الطلب بيتطابق مع الأنشطة اللي فعلاً تقدّم الخدمة
    const CATEGORY_KEYWORDS = {
      "حرفيون وصيانة": ["سباك", "سباكة", "كهرب", "كهربائي", "نجار", "نجارة", "نقاش", "دهان", "حداد", "تكييف", "تبريد", "صيانة", "تصليح", "لحام", "المونيوم", "محارة", "بلاط", "سيراميك", "زجاج"],
      "صيدليات وعيادات": ["صيدلي", "صيدلية", "دكتور", "طبيب", "عيادة", "مستشفى", "تحاليل", "معمل", "اسنان", "علاج", "دواء", "روشتة"],
      "مطاعم ومأكولات": ["مطعم", "اكل", "كشري", "فول", "فلافل", "مشويات", "دليفري", "فراخ", "لحمة", "سمك", "سفرة"],
      "مخبوزات وحلويات": ["مخبز", "خبز", "حلويات", "حلواني", "كيك", "فطير", "بسكويت"],
      "سوبر ماركت وتموين": ["سوبر", "ماركت", "بقالة", "تموين", "خضار", "فاكهة", "جزار", "لحوم"],
      "ملابس جاهزة": ["ملابس", "ازياء", "قميص", "بنطلون", "جلابية", "احذية", "طرح"],
      "مكتبات وقرطاسية وطباعة": ["مكتبة", "قرطاسية", "طباعة", "تصوير", "كروت", "كتب", "ورق", "برنتر"],
      "مواد بناء وتشطيبات": ["بناء", "اسمنت", "حديد", "طوب", "رمل", "تشطيب", "دهانات", "مواسير"],
      "ألبان ومستلزمات زراعية": ["لبن", "البان", "جبن", "زراعة", "زراعي", "تقاوي", "سماد", "مبيد"],
      "خدمات حكومية ورسمية": ["شهر عقاري", "سجل", "بريد", "محكمة", "توثيق", "استخراج", "مدرسة", "وحدة صحية", "جمعية"],
      "برمجه وتصميم المواقع": ["برمجة", "موقع", "تصميم", "سوشيال", "تطبيق", "جرافيك"]
    };

    function requestCategoryLabels(req) {
      const txt = normalizeArAI(`${(req && req.category) || ""} ${(req && req.title) || ""} ${(req && req.note) || ""}`);
      const cats = new Set();
      Object.keys(CATEGORY_KEYWORDS).forEach(cat => {
        if (txt.includes(normalizeArAI(cat))) cats.add(cat);
        CATEGORY_KEYWORDS[cat].forEach(k => { if (txt.includes(normalizeArAI(k))) cats.add(cat); });
      });
      if (!cats.size && req && req.category) cats.add(req.category);
      return [...cats];
    }

    function listingsForRequest(req) {
      const cats = requestCategoryLabels(req);
      return (state.listings || []).filter(l => l.active !== false && cats.includes(l.category));
    }

    function listingsForCategoryLabel(label) {
      return (state.listings || []).filter(l => l.active !== false && l.category === label);
    }

    function updateReqMatchHint() {
      const rc = document.getElementById("req-category");
      const hint = document.getElementById("req-match-hint");
      if (!rc || !hint) return;
      const fake = { category: rc.value, title: document.getElementById("req-title") ? document.getElementById("req-title").value : "", note: "" };
      const matches = listingsForRequest(fake);
      if (!rc.value) { hint.innerHTML = ""; hint.classList.add("hidden"); return; }
      hint.classList.remove("hidden");
      if (!matches.length) {
        hint.innerHTML = `<span class="text-zinc-500">مفيش نشاط مسجّل في الدليل للقسم ده لحد الآن — الطلب هيتنشر لأهل البلد يردوا عليه.</span>`;
        return;
      }
      hint.innerHTML = `<span class="text-emerald-700 font-black">✓ ${matches.length} نشاط في الدليل يقدّم الخدمة دي</span>` +
        matches.slice(0, 4).map(m => `<button type="button" class="ms-1 px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold" data-open-match="${esc(m.id)}">${esc(m.name)}</button>`).join("");
    }

    async function loadCachedPricesAI() {
      try {
        if (typeof window.garakFetchPrices === "function") {
          const d = await window.garakFetchPrices();
          if (d && Array.isArray(d.items) && d.items.length) return d;
        }
      } catch (_) {}
      try {
        const ls = JSON.parse(localStorage.getItem("garak_prices_cache_v1") || "null");
        if (ls && Array.isArray(ls.items) && ls.items.length) return ls;
      } catch (_) {}
      return { items: [], updated_at: "" };
    }

    const AI_CHAT_STOPWORDS_V130 = new Set([
      "في","من","علي","عن","ايه","كم","بكام","كام","عايز","عاوز","محتاج","ممكن","فين","هل",
      "اليوم","دلوقتي","النهارده","سعر","اسعار","محل","محلات","رقم","تليفون","هاتف","واتساب",
      "واتس","عنوان","مواعيد","اريد","موجود","عندكم","بتاع","لو","سمحت","يا","اللي","ده","دي","دا",
      "اقرب","احسن","افضل","شغال","فاتح","فاتحه","مفتوح","مفتوحه","تواصل","معاهم","معاه"
    ]);

    function tokenizeArAI(s) {
      return normalizeArAI(s)
        .replace(/[^\u0600-\u06FFa-z0-9\s]/g, " ")
        .split(/\s+/)
        .map(t => t.replace(/^ال/, ""))
        .filter(t => t.length >= 2 && !AI_CHAT_STOPWORDS_V130.has(t) && !AI_CHAT_STOPWORDS_V130.has("ال" + t));
    }

    function scoreListingForAI(l, clean, intent, tokens) {
      if (!l || !l.active) return -1;
      let score = 0;
      const nName = normalizeArAI(l.name || "");
      const nCat = normalizeArAI(l.category || "");
      const nVill = normalizeArAI(l.village || "");
      const nAddr = normalizeArAI(l.address || "");
      const nOffer = normalizeArAI(l.offer || "");
      const itemsText = (l.items || []).map(i => `${i.name || ""} ${i.desc || ""}`).join(" ");
      const nItems = normalizeArAI(itemsText);
      const nAll = `${nName} ${nCat} ${nVill} ${nAddr} ${nOffer} ${nItems}`;
      const nQuery = normalizeArAI(clean);

      if (intent.only24h && l.open24h) score += 35;
      if (intent.onlyOffers && l.offer) score += 35;
      if (intent.category !== "الكل" && l.category === intent.category) score += 30;
      if (intent.village !== "all" && l.village === intent.village) score += 28;

      if (nQuery.length >= 3 && nName.includes(nQuery)) score += 120;
      if (intent.keyword) {
        const nkw = normalizeArAI(intent.keyword);
        if (nName.includes(nkw)) score += 70;
        else if (nItems.includes(nkw)) score += 50;
        else if (nAll.includes(nkw)) score += 30;
      }

      let tokenHits = 0;
      for (const tok of tokens) {
        let hit = false;
        if (nName.includes(tok)) { score += 34; hit = true; }
        else if (nItems.includes(tok)) { score += 28; hit = true; }
        else if (nCat.includes(tok)) { score += 20; hit = true; }
        else if (nVill.includes(tok)) { score += 18; hit = true; }
        else if (nOffer.includes(tok)) { score += 16; hit = true; }
        else if (nAddr.includes(tok)) { score += 10; hit = true; }
        if (hit) tokenHits += 1;
      }
      if (tokens.length > 1 && tokenHits === tokens.length) score += 25;

      // Require at least one semantic match if user gave meaningful tokens or filters
      const hasCriteria = tokens.length > 0 || intent.category !== "الكل" || intent.village !== "all" || intent.only24h || intent.onlyOffers || Boolean(intent.keyword);
      if (hasCriteria && score === 0) return -1;

      // Tie-breakers: plan priority + popularity
      score += Math.min(12, Math.floor((PLAN_PRICES[l.plan] || 0) / 50));
      score += Math.min(8, Math.floor((l.clicks || 0) / 5));
      return score;
    }

    function getLocalFlashDealsAI() {
      const nowMs = Date.now();
      const out = [];
      const seen = new Set();
      try {
        const raw = JSON.parse(localStorage.getItem("garak_flash_deals_v1") || "[]");
        if (Array.isArray(raw)) {
          raw.forEach(d => {
            if (!d || (d.expires_at && Date.parse(d.expires_at) <= nowMs)) return;
            const k = `${d.biz_name || ""}|${d.title || ""}`;
            if (seen.has(k)) return;
            seen.add(k);
            out.push(d);
          });
        }
      } catch (_) {}
      // Also read live flash deals currently rendered on screen if cache is empty/stale
      if (!out.length) {
        try {
          document.querySelectorAll("#gk-flash-list .gk-flash-card, .gk-flash-card").forEach(el => {
            const title = (el.querySelector(".gk-flash-title, h4, strong")?.textContent || "").trim();
            const biz = (el.querySelector(".gk-flash-biz, small, p")?.textContent || "").trim();
            if (title) {
              const k = `${biz}|${title}`;
              if (!seen.has(k)) {
                seen.add(k);
                out.push({ biz_name: biz || "عرض خاطف", title, village: "" });
              }
            }
          });
        } catch (_) {}
      }
      return out;
    }

    function isLocalMetaQuery(nq) {
      if (/^(السلام عليكم|سلام|اهلا|أهلا|مرحبا|صباح الخير|مساء الخير|ازيك|عامل ايه|هاي|hello|hi)$/.test(nq)) return "greeting";
      if (/^(شكرا|شكراً|تسلم|جزاك الله|ممتاز|تمام|يعطيك العافيه)/.test(nq)) return "thanks";
      if (/(كام|كم|عدد)\s*(نشاط|محل|مندوب|عرض|قريه)/.test(nq)) return "stats";
      if (/(ازاي|كيف|فين).*(توصيل|اطلب|مندوب|اسعار|سعر|لقيناها|نداء البلد|اضف|تسجيل)/.test(nq)) return "help";
      return "";
    }

    function buildSmartLocalReply(clean, matches, intent, pricesData, matchedProductNote) {
      const nq = normalizeArAI(clean);
      const tokens = tokenizeArAI(clean);

      // 0. Instant Greeting / Thanks / Stats / Help (0ms, zero cloud quota)
      const meta = isLocalMetaQuery(nq);
      if (meta === "greeting") {
        return "أهلاً بيك في **جارك** 👋\nتقدر تسألني عن أي محل أو صيدلية أو حرفي، أو عن **الأسعار اليومية**، أو تضغط **«🏪 سجّل نشاطي»** / **«📦 أضف منتجاً»** وأنا أبنيه معاك خطوة بخطوة!";
      }
      if (meta === "thanks") {
        return "العفو يا فندم، في خدمتك دايماً 💛 لو محتاج أي نشاط أو سعر أو خدمة تانية ابعتلي في أي وقت.";
      }
      if (meta === "stats") {
        const activeCount = (state.listings || []).filter(l => l.active).length;
        const cList = (typeof couriersData !== "undefined" ? couriersData : []).filter(c => c.approved);
        const dealsCount = getLocalFlashDealsAI().length;
        return `إحصائيات جارك الحالية:\n• **${activeCount}** نشاط وخدمة معتمدة\n• **${cList.length}** مندوب توصيل مسجل\n• **${dealsCount}** عرض خاطف نشط حالياً`;
      }
      if (meta === "help") {
        return "تقدر توصل لكل حاجة بسرعة:\n• **التوصيل:** من تبويب **«التوصيل»** بالأسفل لطلب مندوب بكود استلام سري.\n• **الأسعار اليومية:** من أيقونة **«أسعار اليوم»** أو اكتبلي مثلاً «سعر البيض».\n• **إضافة نشاط أو منتج:** اضغط **«🏪 سجّل نشاطي»** أو **«📦 أضف منتجاً»** هنا مباشرةً!";
      }

      // 1. Prices intent (works 100% offline using cached prices.json!)
      const PRICE_SYNONYMS = {
        "بيض": ["eggs", "baladi_egg"],
        "فراخ": ["chicken", "poultry"], "دواجن": ["chicken", "poultry"], "دجاج": ["chicken", "poultry"],
        "لحم": ["beef"], "لحمه": ["beef"],
        "سكر": ["sugar"],
        "زيت": ["oil", "corn_oil"], "ذره": ["corn_oil"], "عباد": ["oil"],
        "ارز": ["rice", "rice_bulk"], "رز": ["rice", "rice_bulk"],
        "مكرون": ["pasta"],
        "دقيق": ["flour"],
        "فول": ["fava", "fava_bulk"],
        "عدس": ["lentils"],
        "جبن": ["white_cheese", "romi_cheese"], "رومي": ["romi_cheese"],
        "لبن": ["milk_bulk"], "حليب": ["milk_bulk"],
        "سمن": ["ghee"], "مسلي": ["ghee"],
        "انبوب": ["gas"], "بوتاجاز": ["gas"], "غاز": ["gas"]
      };
      const isPriceAsk = /(سعر|اسعار|بكام|كم سعر|غالي|رخيص)/.test(nq);
      const matchedPriceKeys = new Set();
      Object.entries(PRICE_SYNONYMS).forEach(([kw, keys]) => {
        if (nq.includes(kw)) keys.forEach(k => matchedPriceKeys.add(k));
      });
      const priceItems = Array.isArray(pricesData?.items) ? pricesData.items : [];
      if (priceItems.length && (isPriceAsk || matchedPriceKeys.size > 0)) {
        let hitItems = matchedPriceKeys.size > 0
          ? priceItems.filter(it => matchedPriceKeys.has(it.key))
          : priceItems.filter(it => {
              const nl = normalizeArAI(it.label);
              return tokens.some(t => nl.includes(t));
            });
        if (!hitItems.length && isPriceAsk) hitItems = priceItems.slice(0, 6);
        if (hitItems.length) {
          const dt = pricesData.updated_at ? String(pricesData.updated_at).slice(0, 10) : "";
          const lines = hitItems.map(it => `• **${it.label}**: ${it.price} ج / ${it.unit}`);
          return `آخر الأسعار المنشورة${dt ? ` (بتاريخ ${dt})` : ""}:\n${lines.join("\n")}`;
        }
      }

      // 2. Offers / Flash deals intent (reads cache + live DOM + active listing offers)
      if (/(عرض|عروض|خصم|خصومات|تخفيض)/.test(nq)) {
        const deals = getLocalFlashDealsAI();
        const listOffers = (state.listings || []).filter(l => l.active && l.offer);
        if (deals.length || listOffers.length) {
          const lines = [];
          deals.slice(0, 4).forEach(d => lines.push(`🔥 **${d.biz_name || "عرض خاطف"}**${d.village ? ` (${d.village})` : ""}: ${d.title || ""}`));
          listOffers.slice(0, 4).forEach(l => lines.push(`🏷️ **${l.name}**${l.village ? ` (${l.village})` : ""}: ${l.offer}`));
          return `دي أبرز العروض المتاحة حالياً:\n${lines.join("\n")}\nاضغط على بطاقة النشاط أو قسم **«العروض الخاطفة»** للتواصل المباشر.`;
        }
        return "لا توجد عروض خاطفة مسجلة حالياً في البيانات المحلية. تقدر تتابع قسم **«العروض الخاطفة»** في الصفحة الرئيسية أو تضغط بالأسفل للبحث المباشر.";
      }

      // 3. Delivery / Couriers intent (privacy-safe: directs to Delivery tab instead of raw phones)
      if (/(توصيل|دليفري|مندوب|موتوسيكل|توكتوك)/.test(nq)) {
        const list = (typeof couriersData !== "undefined" ? couriersData : []).filter(c => c.approved);
        if (list.length) {
          const avail = list.filter(c => c.is_available);
          const pick = (avail.length ? avail : list).slice(0, 4);
          const lines = pick.map(c => `🛵 **${c.name}** (${c.vehicle || "مندوب"} — ${c.village || "أبوحماد"}) ${c.is_available ? "• متاح الآن" : ""}`);
          return `متاح حالياً **${avail.length || list.length}** مندوبين توصيل في الدليل:\n${lines.join("\n")}\nافتح تبويب **«التوصيل»** بالأسفل للتواصل الآمن أو إرسال طلب مباشر.`;
        }
      }

      // 4. Register / Add product fallback hint
      if (/(عايز|عاوز|ازاي|كيف|اريد|ممكن|حابب).*(اسجل|اضيف)|(سجل|سجّل|اضف|أضف)\s+(محل|نشاط|خدم|منتج)/.test(nq)) {
        return "تقدر تضغط زر **«🏪 سجّل نشاطي»** أو **«📦 أضف منتجاً»** فوق شريط الكتابة وهساعدك خطوة بخطوة في أقل من دقيقة!";
      }

      // 5. Matches from smart scored directory search (with product hint when relevant)
      if (matches.length > 0) {
        if (matchedProductNote) return matchedProductNote;
        const why = intent.reasons && intent.reasons.length ? ` (${intent.reasons.join(" • ")})` : "";
        return `لقيت لك أفضل **${matches.length} ${matches.length === 1 ? "خيار" : "خيارات"}** مطابقة${why}. اضغط على أي بطاقة للتفاصيل أو زر **واتساب** للتواصل المباشر:`;
      }
      return "ملقتش نتيجة مطابقة تماماً في البيانات المحفوظة حالياً. جرّب كلمة بحث أبسط أو اسأل عن **الأسعار اليومية** (مثل: سعر البيض، الفراخ، اللحمة، الأنبوبة) أو تصفّح الدليل.";
    }

    let _aiChatInFlight = false;
    async function sendAIChat(text, opts = {}) {
      const clean = (text || "").trim().slice(0, 300);
      if (!clean || _aiChatInFlight) return;
      _aiChatInFlight = true;
      aiChatHistory.push({ role: "user", text: clean });

      const nq = normalizeArAI(clean);
      const tokens = tokenizeArAI(clean);
      const intent = analyzeArabicIntent(clean);
      const metaKind = isLocalMetaQuery(nq);
      const isPriceQuery = /سعر|اسعار|أسعار|بكام|كام\s*سعر/.test(clean);

      // Smart scored multi-token search across names, products, categories, villages, offers & addresses
      const scored = (state.listings || [])
        .map(l => ({ l, s: scoreListingForAI(l, clean, intent, tokens) }))
        .filter(x => x.s > 0)
        .sort((a, b) => b.s - a.s);

      let matches = scored.slice(0, 3).map(x => x.l);
      let matchedProductNote = "";

      // Surface matched product/item directly when user searched for a product
      if (matches.length && tokens.length) {
        const top = matches[0];
        const hitItem = (top.items || []).find(it => {
          const ni = normalizeArAI(`${it.name || ""} ${it.desc || ""}`);
          return tokens.some(t => ni.includes(t));
        });
        if (hitItem && !normalizeArAI(top.name).includes(tokens[0])) {
          const priceTxt = hitItem.price ? ` (${String(hitItem.price).trim()}${/^\d+(\.\d+)?$/.test(String(hitItem.price).trim()) ? " ج.م" : ""})` : "";
          matchedProductNote = `لقيت **${hitItem.name}**${priceTxt} متوفر عند **${top.name.replace(" (تجريبي)", "")}**! اضغط على البطاقة للتفاصيل أو زر **واتساب**:`;
        }
      }

      let relaxedNote = "";
      const rankFn = (a, b) => (PLAN_PRICES[b.plan] || 0) - (PLAN_PRICES[a.plan] || 0) || (b.clicks || 0) - (a.clicks || 0);
      if (!matches.length && !metaKind && !isPriceQuery && (intent.only24h || intent.onlyOffers || intent.keyword) && intent.category !== "الكل") {
        matches = state.listings.filter(l => {
          if (!l.active) return false;
          if (l.category !== intent.category) return false;
          if (intent.village !== "all" && l.village !== intent.village) return false;
          return true;
        }).sort(rankFn).slice(0, 3);
        if (matches.length) {
          relaxedNote = intent.only24h
            ? "مافيش نشاط مسجّل كـ 24 ساعة حالياً، لكن دي أقرب الاختيارات المتاحة في نفس القسم:"
            : (intent.onlyOffers
                ? "مافيش عروض حالية مسجّلة في القسم ده، لكن دي أبرز الاختيارات المتاحة:"
                : "دي أقرب الاختيارات المتاحة في نفس القسم:");
        }
      }

      const cfg = window.GARAK_CONFIG || {};
      const isOnline = navigator.onLine !== false;
      const canUseCloudAI = Boolean(cfg.url && cfg.key && isOnline);
      const forceCloud = Boolean(opts && opts.forceCloud);

      const pricesData = await loadCachedPricesAI();
      const fallbackReply = relaxedNote ? `${relaxedNote}` : buildSmartLocalReply(clean, matches, intent, pricesData, matchedProductNote);
      /* v240: المحلي بيرد فورًا، والسحابة بتشتغل تلقائيًا لو المحلي ما لقاش حاجة.
         ردود الطوارئ (final) ما تتبعتش للسحابة خالص. */
      const localR = (!forceCloud && window.GarakBrain)
        ? window.GarakBrain.answer(clean, {
            listings: state.listings, villages: getAllVillages(), isOpen: isLiveNow,
            couriers: typeof couriersData !== "undefined" ? couriersData : [],
            deals: getLocalFlashDealsAI(), prices: pricesData, categories: getAllCategories()
          }, garakMemory)
        : null;
      const localFinal = !!(localR && localR.final);
      const localMatches = localR ? (localR.matches || []) : matches;
      /* v240: السحابة بتشتغل كمان لو السؤال محتاج رأي/مقارنة — الحاجات اللي المحرك المحلي مش بيعملها */
      const _nq = (window.GarakBrain && window.GarakBrain.norm) ? window.GarakBrain.norm(clean) : String(clean).toLowerCase();
      const adviceAsk = /افضل|احسن|ارخص|اقرب|تنصح|مقارن|ليه|ازاي|هل |مين افضل|ايه رايك/.test(_nq);
      const shouldAutoCloud = canUseCloudAI && !localFinal && (forceCloud || adviceAsk || (localMatches.length === 0 && !isPriceQuery && !metaKind));

      // Show instant local reply immediately (0ms!) — never block the user behind a 14s spinner
      const pendingMsg = {
        role: "ai",
        text: forceCloud ? "" : (localR ? localR.text : fallbackReply),
        pending: forceCloud || (shouldAutoCloud && !localR),
        source: forceCloud ? "" : (isOnline ? "local" : "offline"),
        retryQuestion: (!forceCloud && isOnline && !metaKind) ? clean : "",
        matches: metaKind ? [] : (localR ? localR.matches : matches),
        chips: (localR && localR.chips) || []
      };
      aiChatHistory.push(pendingMsg);
      renderAIChat();
      if (window.lucide) lucide.createIcons();

      if (canUseCloudAI && shouldAutoCloud) {
        pendingMsg.pending = true;
        renderAIChat();
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 9000);
        let cloudErrorNote = "";
        try {
          /* v240: بنبعت أفضل 15 مرشح من المحرك المحلي بدل كل الأنشطة، ومعاهم آخر دورين من المحادثة */
          let candidates = [];
          try {
            if (window.GarakBrain && window.GarakBrain.rank) {
              const rr = window.GarakBrain.rank(clean, {
                listings: state.listings, villages: getAllVillages(), isOpen: isLiveNow, categories: getAllCategories()
              }, 15);
              // v242: مفيش «مرشحين بدلاء» من نفس القرية/القسم — لو مفيش مطابقة حقيقية بنقولها بصراحة
              let pool = rr.found;
              candidates = pool.map(l => ({ id: l.id, name: l.name, category: l.category, village: l.village, offer: l.offer || "", hours: l.hours || "" }));
            }
          } catch (e) {}
          const hist = [];
          for (let i = 0; i < aiChatHistory.length - 1; i++) {
            const a = aiChatHistory[i], b = aiChatHistory[i + 1];
            if (a.role === "user" && b.role === "ai" && b.text && !b.pending) hist.push({ q: String(a.text).slice(0, 160), a: String(b.text).slice(0, 240) });
          }
          const history = hist.slice(-2);
          const ck = "q:" + clean.toLowerCase();
          let data = _aiQCache.get(ck) || null;
          if (!data) {
            const res = await fetch(`${cfg.url.replace(/\/+$/, "")}/functions/v1/garak-ai`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "apikey": cfg.key,
                "Authorization": `Bearer ${cfg.key}`
              },
              body: JSON.stringify({ question: clean, candidates, history, noMatch: candidates.length === 0 }),
              signal: ctrl.signal
            });
            if (res.ok) {
              data = await res.json().catch(() => null);
              if (data && data.ok) { try { if (_aiQCache.size < 40) _aiQCache.set(ck, data); } catch (e) {} }
            } else if (res.status === 429) {
              cloudErrorNote = "المساعد مشغول دلوقتي — دي أقرب نتائج من دليل جارك، جرّب تاني بعد شوية.";
            } else {
              cloudErrorNote = `تعذّر الاتصال بالذكاء الاصطناعي مؤقتاً (${res.status}).`;
            }
          }
          if (data && data.ok && typeof data.answer === "string" && data.answer.trim()) {
            pendingMsg.text = data.answer.trim().slice(0, 1200);
            pendingMsg.source = "cloud";
            pendingMsg.retryQuestion = "";
            if (Array.isArray(data.ids) && data.ids.length) {
              const found = data.ids.map(id => (state.listings || []).find(l => l.id === id)).filter(Boolean).slice(0, 3);
              if (found.length) pendingMsg.matches = found;
            }
            if (Array.isArray(data.chips) && data.chips.length) pendingMsg.chips = data.chips.map(String).slice(0, 3);
          } else if (!cloudErrorNote) {
            cloudErrorNote = "تعذّر توليد رد من الذكاء الاصطناعي حالياً.";
          }
        } catch {
          cloudErrorNote = navigator.onLine === false
            ? "لا يوجد اتصال بالإنترنت حالياً."
            : "انتهت مهلة انتظار الذكاء الاصطناعي، جرّب مرة أخرى.";
        } finally {
          clearTimeout(timer);
        }
        // Never leave an empty white bubble if cloud call fails or returns non-OK
        if (!pendingMsg.text) {
          pendingMsg.text = cloudErrorNote
            ? `${cloudErrorNote}\n\n${fallbackReply}`
            : fallbackReply;
          pendingMsg.source = navigator.onLine === false ? "offline" : "local";
          pendingMsg.retryQuestion = clean;
        }
      } else if (forceCloud) {
        pendingMsg.text = fallbackReply;
        pendingMsg.source = navigator.onLine === false ? "offline" : "local";
        pendingMsg.retryQuestion = clean;
      }

      // v242: مفيش نتيجة مطابقة → زرار «انشر طلبك في مين عنده؟» بدل ما نسيب المستخدم تايه
      pendingMsg.noMatch = !((pendingMsg.matches || []).length);
      if (pendingMsg.noMatch && /(محتاج|عاوز|عايز|مطلوب|فين|مين|دور|ابحث|عندك|ممكن)/.test(clean)) pendingMsg.postQ = clean;
      pendingMsg.pending = false;
      _aiChatInFlight = false;
      renderAIChat();
      if (window.lucide) lucide.createIcons();
    }

    window.addEventListener("online", () => {
      if (aiChatHistory.length && !document.getElementById("modal-ai-concierge")?.classList.contains("hidden")) {
        renderAIChat();
      }
    });

    function switchMode(m) {
      try { document.body.classList.toggle("is-provider", m === "provider"); } catch (e) {}
      const hideAdmin = !!(window.GARAK_CLOUD?.enabled && !window.GARAK_CLOUD.isAdmin);
      if (hideAdmin && m === "admin") m = "directory";
      mode = m;
      document.querySelectorAll(".mode-btn").forEach(b => {
        const isHid = hideAdmin && b.dataset.mode === "admin";
        b.className = (b.dataset.mode === m
          ? "mode-btn px-3.5 py-1.5 rounded-xl text-sm font-bold flex items-center gap-1.5 transition bg-zinc-950 text-[#FFD100] shadow-sm"
          : "mode-btn px-3.5 py-1.5 rounded-xl text-sm font-bold flex items-center gap-1.5 transition text-zinc-600 hover:text-zinc-950") + (isHid ? " hidden" : "");
      });
      document.querySelectorAll(".mob-btn").forEach(b => {
        const isHid = hideAdmin && b.dataset.mode === "admin";
        b.className = (b.dataset.mode === m
          ? "mob-btn flex items-center justify-center gap-1.5 text-xs font-black text-zinc-950 bg-amber-50/80 border-b-2 border-zinc-950"
          : "mob-btn flex items-center justify-center gap-1.5 text-xs font-bold text-zinc-500") + (isHid ? " hidden" : "");
      });

      document.getElementById("view-directory").classList.toggle("hidden", m !== "directory");
      const reqView = document.getElementById("view-requests");
      if (reqView) reqView.classList.toggle("hidden", m !== "requests");
      document.getElementById("view-provider").classList.toggle("hidden", m !== "provider");
      document.getElementById("view-admin").classList.toggle("hidden", m !== "admin");
      document.getElementById("view-delivery")?.classList.toggle("hidden", m !== "delivery");

      populateDropdowns();
      if (m === "directory") renderDirectory();
      if (m === "requests") renderRequests();
      if (m === "delivery") renderDeliveryView();
      if (m === "provider") renderProvider();
      if (m === "admin") {
        if (window.GARAK_CLOUD?.enabled && !window.GARAK_CLOUD.isAdmin) {
          showToast("لوحة الإدارة متاحة لحساب المشرف فقط");
          return switchMode("directory");
        }
        renderAdmin();
      }
      if (window.lucide) lucide.createIcons();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    // ===== واجهة المحل: الهوية البصرية لكل قسم =====
    // صور المخزون الافتراضية ليست صور المحل الحقيقي، فنعرض بدلها «يافطة» بلون القسم وأيقونته.
    const STOCK_IMAGE_RE = new RegExp("(?:^|/)(?:" + Object.values(IMAGES).map(p => p.split("/").pop().replace(".", "\\.")).join("|") + ")$");
    const CATEGORY_LOOKS = [
      [/مكتب|قرطاس|طباع|مطبعة/, "book-open", "#5A4BA8"],
      [/صيدل|عياد|طبي|مستشف|دكتور/, "pill", "#0E7C66"],
      [/مطاعم|مأكول/, "utensils", "#B4432C"],
      [/سوبر|تموين|بقال/, "shopping-basket", "#1F6FB2"],
      [/حرف|صيانة/, "wrench", "#4B5E7A"],
      [/ألبان|زراع/, "sprout", "#4F7A28"],
      [/مخبوز|حلوي/, "croissant", "#A8641A"],
      [/ملابس/, "shirt", "#8A3D73"],
      [/بناء|تشطيب/, "hammer", "#8C5A3C"],
      [/حكوم/, "landmark", "#3D4F66"]
    ];
    function categoryLook(category) {
      const hit = CATEGORY_LOOKS.find(([re]) => re.test(category || ""));
      return hit ? { icon: hit[1], color: hit[2] } : { icon: "store", color: "#164A8A" };
    }
    function shopPhoto(l) {
      const src = safeUrl(l.image, "");
      return src && !STOCK_IMAGE_RE.test(src) ? src : "";
    }
    // شرائح الفئات: تُستخدم بدل الصور العامة (stock) اللي مش صورة النشاط نفسه
    const CAT_TILES = [
      [/مكتب|قرطاس|طباع/, "images/cat/books.jpg"],
      [/صيدل|عياد|طبي|مستشف|دكتور/, "images/cat/pharmacy.jpg"],
      [/مطاعم|مأكول|كشري|مشوي|بحري/, "images/cat/food.jpg"],
      [/سوبر|تموين|بقال/, "images/cat/market.jpg"],
      [/حرف|صيانة|ورش/, "images/cat/crafts.jpg"],
      [/مخبوز|حلويات|كافيه/, "images/cat/bakery.jpg"],
      [/ملابس|أزياء/, "images/cat/clothes.jpg"],
      [/حكوم|رسمي|بريد|مدرس|وحدة/, "images/cat/gov.jpg"],
      [/ألبان|البان|زراع|أعلاف|بذور/, "images/cat/dairy.jpg"]
    ];
    function catTile(category) {
      const hit = CAT_TILES.find(([re]) => re.test(category || ""));
      return hit ? hit[1] : "images/cat/other.jpg";
    }
    function listingPhoto(l) {
      return shopPhoto(l) || catTile(l && l.category);
    }

    const PAGE_SIZE = 12;
    let dirLimit = PAGE_SIZE, dirFilterKey = "";
    // تُخفى البطاقات الزائدة ولا تُحذف، فيبقى عدّاد النتائج والسكربتات الأخرى صحيحة
    function paginateDirectory(grid) {
      const cards = [...grid.querySelectorAll(".gk-shop")];
      cards.forEach((c, i) => c.hidden = i >= dirLimit);
      let more = document.getElementById("gk-load-more");
      if (!more) {
        more = document.createElement("button");
        more.type = "button"; more.id = "gk-load-more";
        grid.after(more);
      }
      const rest = cards.length - dirLimit;
      more.hidden = rest <= 0;
      more.textContent = `عرض المزيد (${rest} متبقٍ)`;
      more.onclick = () => { const first = dirLimit; dirLimit += PAGE_SIZE; paginateDirectory(grid); cards[first]?.querySelector(".gk-shop-name")?.focus({ preventScroll: true }); };
    }

    /* v235: حارس الرسم — بدل ما سكربت منفصل يلفّ Element.prototype.innerHTML كله (طبقة عالمية)،
       بنلفّ العناصر اللي بتتعاد رسمها كتير بس، وبنفس السلوك: لو المحتوى الجديد نفسه، مانلمسش الـ DOM. */
    function gkGuardRender(el) {
      if (!el || el.__gkGuarded) return el;
      try {
        const d = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");
        if (!d || !d.set) return el;
        el.__gkGuarded = 1;
        Object.defineProperty(el, "innerHTML", {
          configurable: true,
          get: function () { return d.get.call(this); },
          set: function (v) {
            const s = String(v);
            try { if (d.get.call(this) === s) return; } catch (e) {}
            const r = d.set.call(this, s);
            try {
              if (this.id === "listings-grid") {
                const self = this;
                self.classList.remove("gk-swap"); void self.offsetWidth; self.classList.add("gk-swap");
                setTimeout(function () { try { self.classList.remove("gk-swap"); } catch (e) {} }, 260);
              }
            } catch (e) {}
            return r;
          }
        });
      } catch (e) {}
      return el;
    }
    window.gkGuardRender = gkGuardRender;

    function renderDirectory() {
      try { applyVerifiedContacts(); } catch (e) {}
      /* v235: تسليح حارس الرسم على العناصر المتكررة (كان باتش عالمي في index.html) */
      try { ["listings-grid", "dir-category-pills", "deals-row", "gov-grid"].forEach(function (id) { gkGuardRender(document.getElementById(id)); }); } catch (e) {}
      // v227: لو مفيش أي تغيير في البيانات أو الفلاتر، منعيدش بناء الدليل كله (كان ده سبب هزة التنقل)
      try {
        const _grid = document.getElementById("listings-grid");
        const _sig = [
          mode, aiKeyword, selVillage, selCategory, dirLimit,
          onlyLiveBtn, only24hBtn, favsOnly, aiOnly24h, aiOnlyOffers,
          (window.GARAK_CLOUD && ((window.GARAK_CLOUD.currentUser && window.GARAK_CLOUD.currentUser.id) || (window.GARAK_CLOUD.user && window.GARAK_CLOUD.user.id))) || "",
          JSON.stringify(state.listings || []), JSON.stringify(state.favorites || []),
          JSON.stringify(state.settings || {}), JSON.stringify(state.customCategories || []),
          JSON.stringify(state.customVillages || [])
        ].join("|");
        if (_grid && _grid.childElementCount > 0 && window.__gkDirSig === _sig) return;
        window.__gkDirSig = _sig;
      } catch (e) {}
      const isSearchingNow = !!(
        (aiKeyword && aiKeyword.trim()) ||
        (document.getElementById("ai-search-input")?.value || "").trim() ||
        selVillage !== "all" ||
        selCategory !== "الكل" ||
        onlyLiveBtn || only24hBtn || favsOnly || aiOnly24h || aiOnlyOffers
      );
      document.body.classList.toggle("is-searching", isSearchingNow);

      // Category Pills
      const pills = document.getElementById("dir-category-pills");
      const allCats = ["الكل", ...getAllCategories()];
      pills.innerHTML = allCats.map(c => `
        <button data-cat="${esc(c)}" class="cat-btn shrink-0 px-3.5 py-2 rounded-full text-xs font-bold border transition whitespace-nowrap ${
          selCategory === c ? "bg-zinc-950 text-[#FFD100] border-zinc-950 shadow-sm" : "bg-zinc-50 text-zinc-700 border-zinc-200 hover:border-amber-400 hover:bg-white"
        }">${esc(c)}</button>
      `).join("");
      pills.querySelectorAll(".cat-btn").forEach(b => b.addEventListener("click", () => { selCategory = b.dataset.cat; renderDirectory(); }));

      // Daily Deals Strip
      const deals = state.listings.filter(l => l.active && l.offer);
      document.getElementById("deals-section").classList.toggle("hidden", deals.length === 0);
      document.getElementById("deals-row").innerHTML = deals.map(l => `
        <div class="deal-card shrink-0 w-72 sm:w-80 bg-white rounded-2xl p-3 border border-orange-200/90 shadow-sm cursor-pointer card-lift flex gap-3 items-center" data-id="${esc(l.id)}">
          <div class="w-16 h-16 rounded-xl overflow-hidden shrink-0 card-img-zoom">
            <img src="${esc(listingPhoto(l))}" alt="${esc(l.name)}" loading="lazy" decoding="async" class="w-full h-full object-cover">
          </div>
          <div class="min-w-0 flex-1 space-y-0.5">
            <div class="flex items-center gap-1.5">
              <span class="inline-block text-xs font-black bg-orange-100 text-orange-800 px-2 py-0.5 rounded-full">${esc(l.village)}</span>
              ${l.open24h ? '<span class="text-xs font-black text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full">24س</span>' : ''}
            </div>
            <p class="font-black text-xs text-zinc-950 truncate">${esc(l.name.replace(" (تجريبي)", ""))}</p>
            <p class="text-xs font-semibold text-orange-700 truncate">🔥 ${esc(String(l.offer||"").replace(/^\s*(?:🔥|🏷️|🏷)\s*/u,""))}</p>
          </div>
        </div>
      `).join("");
      document.querySelectorAll(".deal-card").forEach(c => c.addEventListener("click", () => openDetail(c.dataset.id)));

      ensurePulseState();
      renderDailyPrices();
      updateOpenRequestsBadge();

      // Filter Listings
      const filtered = state.listings.filter(l => {
        if (!l.active) return false;
        if (favsOnly && !state.favorites.includes(l.id)) return false;
        if (selVillage !== "all" && l.village !== selVillage) return false;
        if (selCategory !== "الكل" && l.category !== selCategory) return false;
        if (onlyLiveBtn && !(getOpenStatus(l) === "open" || l.open24h)) return false;
        if ((aiOnly24h || only24hBtn) && !l.open24h) return false;
        if (aiOnlyOffers && !l.offer) return false;
        if (aiKeyword && scoreListingForQuery(l, aiKeyword) <= 0) return false;
        return true;
      }).sort((a, b) => {
        // ترتيب القُربى: محلات قريتك الأول (يُلغى عند البحث بكلمة مفتاحية)
        if (!aiKeyword && selVillage === "all") {
          const vDiff = villageRank(a) - villageRank(b);
          if (vDiff !== 0) return vDiff;
        }
        // When searching by keyword, rank by smart AI relevance score first!
        if (aiKeyword && sortMode === "featured") {
          const sDiff = scoreListingForQuery(b, aiKeyword) - scoreListingForQuery(a, aiKeyword);
          if (sDiff !== 0) return sDiff;
        }
        // Live check-in within 12h ALWAYS jumps to the top!
        const liveDiff = (isLiveNow(b) ? 1 : 0) - (isLiveNow(a) ? 1 : 0);
        if (liveDiff !== 0) return liveDiff;
        if (sortMode === "rating") return avgRating(b) - avgRating(a) || b.views - a.views;
        if (sortMode === "clicks") return b.clicks - a.clicks;
        if (sortMode === "newest") {
          const score = id => {
            const s = String(id || "");
            if (s.startsWith("l-")) return Number(s.slice(2)) || 0;
            if (s.startsWith("ab")) return Number(s.slice(2)) || 0;
            return 0;
          };
          return score(b.id) - score(a.id);
        }
        return (PLAN_PRICES[b.plan] || 0) - (PLAN_PRICES[a.plan] || 0) || b.views - a.views;
      });

      document.getElementById("favs-count").textContent = state.favorites.length;
      document.getElementById("dir-results-count").textContent = `${filtered.length} نشاط متاح`;
      document.getElementById("btn-toggle-24h").classList.toggle("bg-emerald-50", only24hBtn);
      const liveBtn = document.getElementById("btn-toggle-live");
      const hasKnownHours = (state.listings || []).some(l => l.active && (l.open24h || getOpenStatus(l) !== "unknown"));
      if (liveBtn) {
        liveBtn.classList.toggle("hidden", !hasKnownHours);
        if (!hasKnownHours && onlyLiveBtn) onlyLiveBtn = false;
        liveBtn.classList.toggle("bg-emerald-600", onlyLiveBtn);
        liveBtn.classList.toggle("text-white", onlyLiveBtn);
        liveBtn.classList.toggle("border-emerald-600", onlyLiveBtn);
        liveBtn.classList.toggle("bg-emerald-50/70", !onlyLiveBtn);
        liveBtn.classList.toggle("text-emerald-800", !onlyLiveBtn);
      }
      document.getElementById("btn-toggle-24h").classList.toggle("border-emerald-400", only24hBtn);
      document.getElementById("btn-toggle-24h").classList.toggle("text-emerald-900", only24hBtn);

      const hList = document.getElementById("hero-stat-listings");
      const hViews = document.getElementById("hero-stat-views");
      if (hList) hList.textContent = state.listings.filter(x => x.active).length.toLocaleString("en-US");
      if (hViews) {
        const total = state.listings.reduce((a, x) => a + (Number(x.views) || 0), 0);
        hViews.textContent = total.toLocaleString("en-US");
        hViews.parentElement.style.visibility = total ? "" : "hidden";
      }

      const grid = document.getElementById("listings-grid");
      const filterKey = [aiKeyword, selVillage, selCategory, sortMode, onlyLiveBtn, only24hBtn, favsOnly, aiOnly24h, aiOnlyOffers].join("|");
      if (filterKey !== dirFilterKey) { dirFilterKey = filterKey; dirLimit = PAGE_SIZE; }
      const oldMore = document.getElementById("gk-load-more");
      if (oldMore) oldMore.hidden = true;
      const empty = document.getElementById("listings-empty");
      if (filtered.length === 0) {
        if (window.__garakCloudLoading && state.listings.length === 0) {
          document.getElementById("dir-results-count").textContent = "جاري تحميل الأنشطة...";
          grid.innerHTML = Array.from({ length: 6 }).map(() => `
            <div class="gk-skel-card" aria-hidden="true">
              <div class="gk-skel-box gk-skel-img"></div>
              <div class="gk-skel-body">
                <div class="gk-skel-box gk-skel-line w-70"></div>
                <div class="gk-skel-box gk-skel-line w-45"></div>
                <div class="gk-skel-row">
                  <div class="gk-skel-box gk-skel-btn"></div>
                  <div class="gk-skel-box gk-skel-btn"></div>
                </div>
              </div>
            </div>`).join("");
          empty.classList.add("hidden");
          return;
        }
        const rawQ = (document.getElementById("ai-search-input")?.value || aiKeyword || "").trim();
        const relaxed = rawQ
          ? state.listings.filter(l => l.active).map(l => ({ l, s: scoreListingForQuery(l, rawQ) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 4)
          : [];
        const gw = document.getElementById("gov-accordion-wrap");
        if (gw) gw.classList.add("hidden");
        if (relaxed.length) {
          grid.innerHTML = `<div class="col-span-full rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-bold text-amber-950 flex flex-wrap items-center justify-between gap-2">
            <span>لم نجد تطابقاً حرفياً بكل الفلاتر، هذه أقرب النتائج الذكية لبحثك «${esc(rawQ)}»:</span>
            <span class="flex flex-wrap items-center gap-1.5">
              <button type="button" id="btn-ask-ai-from-search" class="px-3 py-1.5 rounded-xl bg-[#FFD100] text-[#0F2342] font-black">✨ اسأل المساعد</button>
              <button type="button" id="btn-ask-balad-from-search" class="px-3 py-1.5 rounded-xl bg-[#0F2342] text-[#F6B21B] font-black">انشر طلبك في «مين عنده؟»</button>
            </span>
          </div>` + relaxed.map(({ l }) => `
            <div class="listing-card bg-white rounded-2xl border border-zinc-200 p-3.5 flex items-center justify-between gap-2 cursor-pointer" data-rel-id="${esc(l.id)}">
              <div class="min-w-0"><p class="font-black text-sm text-zinc-950 truncate">${esc(l.name)}</p><p class="text-xs text-zinc-500 font-bold truncate">${esc(l.category)} • ${esc(l.village)}</p></div>
              <span class="shrink-0 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-950 text-xs font-black">عرض ←</span>
            </div>`).join("");
          grid.querySelectorAll("[data-rel-id]").forEach(c => c.onclick = () => openDetail(c.dataset.relId));
          grid.querySelector("#btn-ask-ai-from-search")?.addEventListener("click", () => {
            try {
              openAIConcierge();
              const inp = document.getElementById("ai-chat-input");
              if (inp) inp.value = rawQ;
              sendAIChat(rawQ);
            } catch (e) {}
          });
          grid.querySelector("#btn-ask-balad-from-search")?.addEventListener("click", () => {
            switchMode("requests");
            const inp = document.getElementById("req-title");
            if (inp) { inp.value = rawQ; inp.focus(); }
          });
          empty.classList.add("hidden");
        } else {
          grid.innerHTML = "";
          empty.classList.remove("hidden");
          gkSearchRescue(rawQ);
        }
        return;
      }
      empty.classList.add("hidden");

      const separateGov = (selCategory === "الكل" && !aiKeyword && !favsOnly && !only24hBtn && !onlyLiveBtn);
      const govItems = separateGov ? filtered.filter(l => l.category === "خدمات حكومية ورسمية") : [];
      const mainItems = separateGov ? filtered.filter(l => l.category !== "خدمات حكومية ورسمية") : filtered;
      const govWrap = document.getElementById("gov-accordion-wrap");
      const govGrid = document.getElementById("gov-grid");
      const govLabel = document.getElementById("gov-count-label");
      if (govWrap && govGrid) {
        govWrap.classList.toggle("hidden", govItems.length === 0);
        if (govLabel) govLabel.textContent = `${govItems.length} جهة حكومية وتعليمية وبريدية موثّقة • اضغط للعرض`;
        govGrid.innerHTML = govItems.map(l => `
          <div class="bg-zinc-50 rounded-2xl border border-zinc-200 p-3 flex items-center justify-between gap-2 cursor-pointer hover:border-amber-400 transition gov-item-card" data-id="${esc(l.id)}">
            <div class="min-w-0">
              <p class="font-black text-xs text-zinc-900 truncate">${esc(l.name)}</p>
              <p class="text-xs text-zinc-500 truncate">${esc(l.village)} • ${esc(l.address)}</p>
            </div>
            ${hasValidPhone(l.phone) ? `<a href="tel:${esc(telLink(l.phone))}" class="shrink-0 px-2.5 py-1.5 rounded-lg bg-[#0F2342] text-[#F6B21B] text-xs font-black" onclick="event.stopPropagation()">اتصال</a>` : ''}
          </div>
        `).join("");
        govGrid.querySelectorAll(".gov-item-card").forEach(c => c.addEventListener("click", () => openDetail(c.dataset.id)));
      }
      grid.innerHTML = mainItems.map(l => {
        const isFav = state.favorites.includes(l.id);
        const avg = avgRating(l);
        const canCall = hasValidPhone(contactPhone(l));
        const canWa = supportsWhatsApp(listingWaPhone(l));
        const waHref = canWa ? waLink(listingWaPhone(l), (window.GKShare && window.GKShare.contact)
          ? window.GKShare.contact({ about: l.name, brand: state.settings.brandName })
          : `مرحباً، وصلت لكم عبر منصة ${state.settings.brandName || "جارك"} بخصوص: ${l.name}`) : "";
        const photo = shopPhoto(l);
        const look = categoryLook(l.category);
        const items = l.items || [];
        const clicks = Number(l.clicks) || 0;
        const fav = `<button type="button" class="btn-fav gk-shop-fav" data-id="${esc(l.id)}" aria-label="حفظ في المفضلة" aria-pressed="${isFav}"><i data-lucide="heart" class="${isFav ? 'is-on' : ''}"></i></button>`;
        const facts = [
          (() => {
            const st = getOpenStatus(l);
            if (l.hours_json?.is24h === true || l.open24h) return '<span class="gk-chip is-open">مفتوح 24 ساعة</span>';
            if (st === "open") return '<span class="gk-chip is-open">مفتوح الآن</span>';
            if (st === "closed") return '<span class="gk-chip is-closed" style="background:#fee2e2;color:#991b1b">مغلق الآن</span>';
            if (isRecentlyActive(l)) return '<span class="gk-chip is-open">متاح الآن</span>';
            return '';
          })(),
          l.verified ? '<span class="gk-chip is-verified">موثق ✓</span>' : '',
          avg ? `<span class="gk-chip is-rating">★ ${avg.toFixed(1)}</span>` : '',
          clicks >= 60 ? '<span class="gk-chip is-hot">الأكثر طلباً</span>' : ''
        ].join("");
        return `
          <article class="listing-card gk-shop ${l.plan !== 'مجاني' ? 'is-featured' : ''}" data-id="${esc(l.id)}" style="--cat:${look.color}">
            ${photo ? `<div class="card-media gk-shop-cover"><img src="${esc(photo)}" alt="${esc(l.name)}" loading="lazy" decoding="async">${fav}</div>` : ''}
            <div class="gk-shop-body">
              <div class="gk-shop-head">
                ${photo ? '' : `<span class="gk-sign" aria-hidden="true"><i data-lucide="${look.icon}"></i></span>`}
                <div class="gk-shop-title">
                  <h3><button type="button" class="gk-shop-name">${esc(l.name)}</button></h3>
                  <p>${esc(l.category)} · ${esc(l.village)}</p>
                </div>
                ${photo ? '' : fav}
              </div>
              ${facts ? `<div class="gk-chips">${facts}</div>` : ''}
              ${!l.open24h && l.hours ? `<p class="gk-shop-hours"><i data-lucide="clock"></i><span>${esc(l.hours)}</span></p>` : ''}
              ${l.offer ? `<p class="gk-offer">🔥 ${esc(String(l.offer||"").replace(/^\s*(?:🔥|🏷️|🏷)\s*/u,""))}</p>` : ''}
              ${items.length ? `<ul class="gk-shop-menu">${items.slice(0, 2).map(it => `<li><span>${esc(it.name)}</span><b>${esc(fmtItemPrice(it.price))}</b></li>`).join("")}${items.length > 2 ? `<li class="is-more">و${items.length - 2} أصناف أخرى</li>` : ''}</ul>` : ''}
              <div class="gk-shop-foot">
                <span class="card-clicks-count">${clicks > 0 ? `<i data-lucide="message-circle" class="w-3.5 h-3.5"></i> ${clicks} تواصل مباشر` : ''}</span>
                <div class="gk-shop-actions">
                  ${canWa ? `<a href="${esc(waHref)}" target="_blank" rel="noopener noreferrer" class="card-wa-btn" data-id="${esc(l.id)}"><i data-lucide="message-circle"></i> واتساب</a>` : ""}
                  ${canCall ? `<a href="tel:${esc(telLink(contactPhone(l)))}" class="card-call-btn" data-id="${esc(l.id)}" aria-label="اتصال مباشر"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg><span>اتصال</span></a>` : `<button type="button" class="gk-nophone gk-nophone-btn" data-nophone-id="${esc(l.id)}" title="الرقم مش متاح — اطلبه من أهل البلد"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="2" y1="2" x2="22" y2="22"/></svg><span>اطلب الرقم</span></button>`}
                  <button type="button" class="gk-shop-more">التفاصيل</button>
                </div>
              </div>
            </div>
          </article>
        `;
      }).join("");

      grid.querySelectorAll(".btn-fav").forEach(b => b.addEventListener("click", e => {
        e.stopPropagation();
        const id = b.dataset.id;
        const i = state.favorites.indexOf(id);
        if (i === -1) { state.favorites.push(id); showToast("تم الحفظ في المفضلة"); }
        else { state.favorites.splice(i, 1); showToast("تمت الإزالة من المفضلة"); }
        saveState(); renderDirectory();
      }));
      grid.querySelectorAll(".card-wa-btn, .card-call-btn").forEach(a => a.addEventListener("click", e => {
        e.stopPropagation();
        const l = state.listings.find(x => x.id === a.dataset.id);
        if (l) {
          l.clicks = (Number(l.clicks) || 0) + 1;
          const cnt = a.closest(".listing-card")?.querySelector(".card-clicks-count");
          if (cnt) cnt.innerHTML = `<i data-lucide="message-circle" class="w-3.5 h-3.5"></i> ${Number(l.clicks) || 0} تواصل مباشر`; if (window.lucide) lucide.createIcons();
          if (window.GARAK_CLOUD?.bumpMetric) window.GARAK_CLOUD.bumpMetric(l.id, "click");
          pushNotification("engage", `نقرة تواصل جديدة على ${l.name}`, `قناة: ${a.classList.contains("card-wa-btn") ? "واتساب" : "اتصال"} • إجمالي التواصل: ${l.clicks}`, { listingId: l.id });
          saveState();
        }
      }));
      grid.querySelectorAll(".listing-card").forEach(c => c.addEventListener("click", () => openDetail(c.dataset.id)));
      paginateDirectory(grid);
      if (window.lucide) lucide.createIcons();
    }

    // ===== مشاركة النشاط بصورة (v3.5.15) =====
    // واتساب على موبايل مستخدم عادي مبنيبنيش كارت معاينة للينك المشاركة المباشر،
    // فبنبعت صورة النشاط كملف مع نفس النص عبر Web Share (المشاركة الأصلية للنظام).
    // الصورة بتتحضّر وقت فتح النشاط عشان الضغط على الزرار يفضل «لمسة مستخدم» حقيقية.
    const _shareFileCache = new Map();
    function listingShareImageCandidates(l) {
      const id = String(l?.id || "");
      const out = [];
      if (id && Array.isArray(window.GARAK_SHARE_PAGES) && window.GARAK_SHARE_PAGES.indexOf(id) !== -1) {
        out.push(`images/share/${encodeURIComponent(id)}.jpg`);
      }
      if (l?.image) out.push(l.image);
      return out;
    }
    async function prefetchShareFile(l) {
      const id = String(l?.id || "");
      if (!id) return null;
      if (_shareFileCache.has(id)) return _shareFileCache.get(id);
      for (const url of listingShareImageCandidates(l)) {
        try {
          const res = await fetch(url, { cache: "force-cache" });
          if (!res || !res.ok) continue;
          const blob = await res.blob();
          if (!blob || !blob.size) continue;
          if (blob.size > 25 * 1024 * 1024) continue;
          // بعض السيرفرات بترجّع webp/png بنوع application/octet-stream، فبنستنتج النوع من امتداد الرابط
          let type = /^image\//.test(blob.type || "") ? blob.type : "";
          if (!type) {
            const m = /\.(jpe?g|png|webp|gif)(\?|#|$)/i.exec(String(url));
            if (m) type = "image/" + (m[1].toLowerCase() === "jpg" ? "jpeg" : m[1].toLowerCase());
          }
          if (!type) continue;
          const ext = type.split("/")[1].replace("jpeg", "jpg");
          const file = new File([blob], `garak-${id}.${ext}`, { type });
          _shareFileCache.set(id, file);
          return file;
        } catch (e) { /* جرّب اللي بعده */ }
      }
      _shareFileCache.set(id, null);
      return null;
    }
    function canShareFiles(files) {
      try { return !!(files && files.length && navigator.canShare && navigator.canShare({ files })); } catch (e) { return false; }
    }

    function buildShareMessage(l) {
      const rawBase = (window.location.origin && window.location.origin !== "null")
        ? window.location.origin + window.location.pathname
        : "https://rawad-store.github.io/garak/";
      const baseUrl = rawBase.replace(/index\.html?$/i, "").replace(/\/?$/, "/");
      const hasSharePage = Array.isArray(window.GARAK_SHARE_PAGES) && window.GARAK_SHARE_PAGES.indexOf(l.id) !== -1;
      const pageUrl = hasSharePage
        ? `${baseUrl}places/${encodeURIComponent(l.id || "")}.html`
        : `${baseUrl}?id=${encodeURIComponent(l.id || "")}`;
      const brand = state.settings.brandName || "جارك";
      if (window.GKShare && window.GKShare.listing) return window.GKShare.listing(l, { url: pageUrl, brand });
      const vill = (l.village || "").trim();
      let addr = (l.address || "").trim();
      if (vill && addr && addr.includes(vill)) addr = addr.replace(vill, "").replace(/^[\s—-]+/, "");
      const locLine = [vill, addr].filter(Boolean).join(" — ");
      const items = (l.items || []).filter(it => it && it.name).slice(0, 4);
      const lines = [
        `🎉 ${l.name || "نشاط"} بقى على ${brand}`,
        "دليل أبوحماد وقراها — الأنشطة والتليفونات والعروض في مكان واحد",
        "━━━━━━━━━━━━━━━",
        `🏪 ${l.name || "نشاط"}${l.category ? ` — ${l.category}` : ""}`
      ];
      if (locLine) lines.push(`📍 ${locLine}`);
      if (l.hours) lines.push(`⏰ المواعيد: ${l.hours}`);
      if (l.offer) lines.push(`🔥 عرض حالي: ${l.offer}`);
      if (items.length) {
        lines.push("\u200B", "أبرز اللي تقدّمه:");
        items.forEach(it => lines.push(`• ${it.name}${it.price ? ` — ${it.price}` : ""}`));
      }
      lines.push("━━━━━━━━━━━━━━━");
      if (l.phone) lines.push(`📞 ${l.phone}`);
      lines.push(l.phone ? "💬 كلّمهم واتساب — بدون عمولة" : `💬 شوف التفاصيل وكلّمهم من ${brand}`);
      lines.push(`🔗 ${pageUrl}`);
      return lines.join("\n");
    }

    function fmtItemPrice(raw) {
      const s = String(raw ?? "").trim();
      if (!s) return "حسب الطلب";
      // Auto-append ج.م when merchant entered only digits/decimals (e.g., 250 -> 250 ج.م)
      if (/^\d+(?:[.,]\d+)?$/.test(s)) return `${s} ج.م`;
      return s;
    }

    function renderDetailItems(l) {
      const q = detItemFilter.trim().toLowerCase();
      const all = l.items || [];
      const items = all.filter(it => !q || `${it.name} ${it.desc || ""} ${it.price}`.toLowerCase().includes(q));
      const withPhotos = all.filter(it => it.image).length;
      const asGrid = withPhotos >= 2 && withPhotos * 2 >= all.length;
      const box = document.getElementById("det-items");
      box.className = asGrid ? "gk-menu is-grid" : "gk-menu";
      /* v239: لو كل أصناف النشاط من غير سعر، الزر «اسأل» بيتكرر على كل صنف وبيبقى شكلهم عطل.
         بنعرض زر واحد فوق القائمة، والأصناف نفسها تفضل ب«حسب الطلب». */
      const _priceless = items.filter(it => !String(it.price ?? "").trim()).length;
      const _askOnce = items.length >= 3 && _priceless === items.length && supportsWhatsApp(listingWaPhone(l));
      const _askTop = _askOnce
        ? `<div class="gk-muted" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;margin-bottom:6px;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px">
             <span style="font-size:11.5px;font-weight:900;color:#065F46">أسعار الأصناف دي حسب الطلب</span>
             <a href="${esc(waLink(listingWaPhone(l), (window.GKShare && window.GKShare.itemAsk) ? window.GKShare.itemAsk(l, { name: items[0].name, price: "حسب الطلب" }, { brand: state.settings.brandName }) : `مرحباً، أستفسر عبر ${state.settings.brandName || "جارك"} عن أسعار أصناف ${l.name}`))}" target="_blank" rel="noopener noreferrer" class="det-item-wa" style="padding:6px 12px;border-radius:10px;background:#059669;color:#fff;font-size:11.5px;font-weight:900">اسأل عن الأسعار</a>
           </div>`
        : "";
      box.innerHTML = _askTop + (items.length
        ? items.map(it => {
            const pTxt = fmtItemPrice(it.price);
            const media = it.image
              ? `<button type="button" class="gk-item-media" aria-label="تكبير صورة ${esc(it.name)}"><img src="${esc(safeUrl(it.image))}" alt="${esc(it.name)}" loading="lazy" decoding="async" data-zoom-src="${esc(safeUrl(it.image))}" class="gk-item-zoom"></button>`
              : ((asGrid || withPhotos > 0) ? `<span class="gk-item-media is-empty" aria-hidden="true"><i data-lucide="${categoryLook(l.category).icon}"></i></span>` : "");
            return `
          <article class="gk-item" data-i="${all.indexOf(it)}">
            ${media}
            <div class="gk-item-text">
              <h5>${esc(it.name)}</h5>
              ${it.desc ? `<p>${esc(it.desc)}</p>` : ''}
            </div>
            <div class="gk-item-buy">
              <b class="gk-item-price">${esc(pTxt)}</b>
              ${(!_askOnce && supportsWhatsApp(listingWaPhone(l))) ? `<a href="${esc(waLink(listingWaPhone(l), (window.GKShare && window.GKShare.itemAsk) ? window.GKShare.itemAsk(l, { name: it.name, price: pTxt }, { brand: state.settings.brandName }) : `مرحباً، أستفسر عبر ${state.settings.brandName || "جارك"} عن: ${it.name} (${pTxt}) لدى ${l.name}`))}" target="_blank" rel="noopener noreferrer" class="det-item-wa" aria-label="اسأل عن ${esc(it.name)} على واتساب"><i data-lucide="message-circle"></i> اسأل</a>` : ""}
            </div>
          </article>`;
          }).join("")
        : `<p class="gk-muted">${all.length ? "لا توجد أصناف بهذا الاسم. تواصل مع المحل للاستفسار." : "لم يضف صاحب النشاط أصنافه بعد. تواصل معه للاستفسار."}</p>`);
      box.querySelectorAll(".det-item-wa").forEach(x => x.addEventListener("click", () => {
        l.clicks = (Number(l.clicks) || 0) + 1;
        if (window.GARAK_CLOUD?.bumpMetric) window.GARAK_CLOUD.bumpMetric(l.id, "click");
        saveState();
        renderDetailStats(l);
        renderDirectory();
      }));
      box.querySelectorAll(".gk-item-zoom").forEach(img => img.parentElement.addEventListener("click", () => {
        const zm = document.getElementById("modal-img-zoom");
        const zi = document.getElementById("zoom-img-target");
        if (zm && zi) { zi.src = img.dataset.zoomSrc || img.src; zi.alt = img.alt; zm.classList.remove("hidden"); }
      }));
      window.GARAK_ORDER?.render(l);
      if (window.lucide) lucide.createIcons();
    }

    function renderDetailStats(l) {
      const views = Number(l.views) || 0, clicks = Number(l.clicks) || 0;
      document.getElementById("det-stat-views").textContent = views;
      document.getElementById("det-stat-clicks").textContent = clicks;
      document.getElementById("det-stat-views").parentElement.hidden = !views;
      document.getElementById("det-stat-clicks").parentElement.hidden = !clicks;
    }

    const _lastViewBumpAt = {};
    function closeDetailModal() {
      document.getElementById("modal-detail")?.classList.add("hidden");
      activeDetailId = null;
    }

    function openDetail(id, isRefresh = false) {
      const l = state.listings.find(x => x.id === id);
      if (!l) return;
      const _wasSameOpen = activeDetailId === id && !document.getElementById("modal-detail")?.classList.contains("hidden");
      activeDetailId = id;
      if (!isRefresh) detItemFilter = "";
      const _now = Date.now();
      const _shouldCountView = !isRefresh && !_wasSameOpen && (_now - (_lastViewBumpAt[l.id] || 0) > 5000);
      if (_shouldCountView) {
        _lastViewBumpAt[l.id] = _now;
        l.views = (Number(l.views) || 0) + 1;
        if (window.GARAK_CLOUD?.bumpMetric) window.GARAK_CLOUD.bumpMetric(l.id, "view");
        refreshGlobalCounters();
        saveState();
      }

      const detImgEl = document.getElementById("det-img");
      const photo = shopPhoto(l);
      const look = categoryLook(l.category);
      const hero = document.getElementById("det-hero");
      hero.classList.toggle("has-photo", !!photo);
      hero.style.setProperty("--cat", look.color);
      document.getElementById("det-sign").innerHTML = `<i data-lucide="${look.icon}"></i>`;
      detImgEl.classList.remove("img-failed");
      detImgEl.onerror = function() { this.onerror = null; hero.classList.remove("has-photo"); };
      if (photo) { detImgEl.src = photo; detImgEl.alt = l.name; }
      else { detImgEl.removeAttribute("src"); detImgEl.alt = ""; }
      document.getElementById("det-name").textContent = l.name;
      document.getElementById("det-village").textContent = l.village;
      document.getElementById("det-verified").classList.toggle("hidden", !l.verified);
      document.getElementById("det-24h").classList.toggle("hidden", !l.open24h);
      document.getElementById("det-meta").textContent = l.category;
      document.getElementById("det-address").textContent = l.address || l.village;
      const fixedCoords = (window.GARAK_PLACE_COORDS || {})[l.id];
      document.getElementById("det-map").href = Array.isArray(fixedCoords)
        ? `https://www.google.com/maps?q=${fixedCoords[0]},${fixedCoords[1]}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([l.name, l.address || l.village].filter(Boolean).join("، "))}`;
      // v239: لو المواعيد مش مسجلة بنقولها صريحة بدل ما السطر يختفي ويبان النشاط ناقص
      const _hrs = String(l.hours || "").trim();
      document.getElementById("det-hours").textContent = _hrs || "مش مسجلة — اسألهم";
      document.getElementById("det-hours-row").hidden = !_hrs && !!l.open24h;

      renderDetailStats(l);
      const rating = avgRating(l);
      const ratingEl = document.getElementById("det-stat-rating");
      ratingEl.textContent = rating ? `★ ${rating.toFixed(1)}` : "";
      ratingEl.hidden = !rating;

      const offerBox = document.getElementById("det-offer-box");
      offerBox.classList.toggle("hidden", !l.offer);
      offerBox.textContent = l.offer ? `🔥 عرض حالي: ${l.offer}` : "";

      renderOwnerCard(l);

      const wa = document.getElementById("det-wa-btn");
      const call = document.getElementById("det-call-btn");
      const canWaDet = supportsWhatsApp(listingWaPhone(l));
      const canCallDet = hasValidPhone(contactPhone(l));
      wa.classList.toggle("hidden", !canWaDet);
      call.classList.toggle("hidden", !canCallDet);
      try {
        let noPh = document.getElementById("det-nophone-note");
        if (!canWaDet && !canCallDet) {
          if (!noPh) {
            noPh = document.createElement("div");
            noPh.id = "det-nophone-note";
            noPh.className = "rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold p-3 flex items-center justify-between gap-2";
            const host = wa.parentElement || call.parentElement;
            if (host) host.parentElement.insertBefore(noPh, host);
          }
          noPh.innerHTML = `<span>الرقم مش متاح للنشاط ده لحد الآن.</span><button type="button" class="px-2.5 py-1.5 rounded-lg bg-[#0F2342] text-[#F6B21B] font-black" data-nophone-id="${esc(l.id)}">اطلب الرقم من أهل البلد</button>`;
          noPh.classList.remove("hidden");
        } else if (noPh) {
          noPh.classList.add("hidden");
        }
      } catch (e) {}
      wa.href = canWaDet ? waLink(listingWaPhone(l), (window.GKShare && window.GKShare.contact)
        ? window.GKShare.contact({ about: l.name, brand: state.settings.brandName || "جارك" })
        : `مرحباً، وصلت لكم عبر منصة ${state.settings.brandName || "جارك"} بخصوص: ${l.name}`) : "#";
      call.href = canCallDet ? `tel:${telLink(contactPhone(l))}` : "#";
      wa.onclick = () => { l.clicks = (Number(l.clicks) || 0) + 1; if (window.GARAK_CLOUD?.bumpMetric) window.GARAK_CLOUD.bumpMetric(l.id, "click"); saveState(); document.getElementById("det-stat-clicks").textContent = l.clicks; };
      call.onclick = () => { l.clicks = (Number(l.clicks) || 0) + 1; if (window.GARAK_CLOUD?.bumpMetric) window.GARAK_CLOUD.bumpMetric(l.id, "click"); saveState(); document.getElementById("det-stat-clicks").textContent = l.clicks; };

      const shareMsg = buildShareMessage(l);
      // بنجهّز صورة المشاركة بدري (وقت فتح النشاط) عشان زرار المشاركة يفتح شيت النظام فورًا
      prefetchShareFile(l);
      document.getElementById("det-wa-share-btn").href = `https://wa.me/?text=${encodeURIComponent(shareMsg)}`;
      document.getElementById("btn-share-detail").onclick = async () => {
        const file = _shareFileCache.get(String(l.id)) || null;
        const files = file ? [file] : null;
        const withFile = canShareFiles(files);
        if (navigator.share) {
          try {
            if (withFile) await navigator.share({ files, text: shareMsg, title: l.name || "جارك" });
            else await navigator.share({ title: l.name || "جارك", text: shareMsg });
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
            // لو المشاركة بالصورة اترفضت لأي سبب، نرجع للنص بدل ما نقفل
            if (withFile) {
              try { await navigator.share({ title: l.name || "جارك", text: shareMsg }); return; }
              catch (e2) { if (e2 && e2.name === "AbortError") return; }
            }
          } finally {
            const tb = document.getElementById("det-topbar");
            if (tb) tb.style.display = "flex";
          }
        }
        copyText(shareMsg, "تم نسخ بطاقة النشاط للمشاركة ✓");
      };
      const _detDelivBtn = document.getElementById("det-delivery-btn");
      if (_detDelivBtn) {
        _detDelivBtn.onclick = () => {
          closeDetailModal();
          const lidEl = document.getElementById("deliv-listing-id");
          const pickEl = document.getElementById("deliv-pickup");
          if (lidEl) lidEl.value = l.id || "";
          if (pickEl) pickEl.value = l.name || "";
          switchMode("delivery");
          setTimeout(() => document.getElementById("form-delivery-order")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
        };
      }

      const itemSearch = document.getElementById("det-item-search");
      itemSearch.value = "";
      itemSearch.classList.toggle("hidden", (l.items || []).length < 3);
      renderDetailItems(l);

      const shownReviews = (Array.isArray(l.reviews) ? l.reviews : []).filter(r => r.approved !== false);
      document.getElementById("det-reviews").innerHTML = shownReviews.length
        ? shownReviews.map(r => `<div class="bg-white border border-zinc-200 rounded-xl p-2.5 text-xs"><div class="flex justify-between font-bold"><span>${esc(r.author)}</span><span class="text-amber-500">${"★".repeat(r.stars)}</span></div><p class="text-zinc-600 mt-0.5">${esc(r.text)}</p></div>`).join("")
        : `<p class="text-xs text-zinc-400">كن أول من يقيّم هذا النشاط!</p>`;

      // Live Check-in button inside detail modal (shown ONLY to owner or admin!)
      const statsBar = document.getElementById("det-stats-bar");
      if (statsBar) {
        const oldCheck = document.getElementById("live-checkin-wrap");
        if (oldCheck) oldCheck.remove();
        const isLive = isRecentlyActive(l);
        const canCheckIn = !!(window.GARAK_CLOUD?.enabled && (window.GARAK_CLOUD.isAdmin || (window.GARAK_CLOUD.user && l._owner === window.GARAK_CLOUD.user.id)));
        if (canCheckIn || isLive) {
          const wrap = document.createElement("div");
          wrap.id = "live-checkin-wrap";
          wrap.className = "rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2";
          wrap.innerHTML = `
            <div class="text-xs ${isLive ? 'text-emerald-800 font-bold' : 'text-zinc-700 font-semibold'}">
              ${isLive ? `🟢 مؤكد إنه مفتوح ومتاح (${esc(timeAgoAr(l.lastActiveAt))})` : 'صاحب النشاط؟ أكّد إنك فاتح الآن لتظهر أول واحد!'}
            </div>
            ${canCheckIn ? `<button id="btn-live-checkin" type="button" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm transition whitespace-nowrap">✓ أنا متاح الآن</button>` : ''}
          `;
          statsBar.after(wrap);
          const checkBtn = wrap.querySelector("#btn-live-checkin");
          if (checkBtn) {
            checkBtn.onclick = async () => {
              const iso = new Date().toISOString();
              if (window.GARAK_CLOUD?.enabled && window.GARAK_CLOUD?.checkIn) {
                const res = await window.GARAK_CLOUD.checkIn(l.id, iso);
                if (!res?.ok) {
                  showToast("تعذّر التحديث: " + (res?.error || "تأكد من تسجيل الدخول بحساب المالك"));
                  return;
                }
              }
              l.lastActiveAt = iso;
              saveState();
              showToast("تم تأكيد تواجدك! نشاطك الآن في أول الصفحة 🎉");
              renderDirectory();
              openDetail(l.id, true);
            };
          }
        }
      }
      document.getElementById("modal-detail").classList.remove("hidden");
      if (window.lucide) lucide.createIcons();
      // التمرير يُصفَّر بعد الإظهار، لأن العنصر المخفي يحتفظ بموضعه السابق
      if (!isRefresh && !_wasSameOpen) document.getElementById("det-scroll").scrollTop = 0;

      /* v234: تحسينات صفحة النشاط (شارة «اختيار أهل البلد» + ربط زر بطاقة QR) في مكانها الأصلي
         بدل ما ملف تاني يلفّ الدالة من برّه — اللفّ كان بيسبق تحميل الدالة فما كانش بيربط الزر */
      try { if (window.GKGrowthEnhance) window.GKGrowthEnhance(id); } catch (e) {}
      try { if (window.GKFoundEnhance) window.GKFoundEnhance(id); } catch (e) {}
      /* v234: قياس «فتح نشاط» — كان كمان بلفّاف على الدالة، ونقلناه هنا */
      try { if (window.GK_TRACK) window.GK_TRACK("shop_view", String(l.name || id).slice(0, 80)); } catch (e) {}
      /* v234: لو نسخة السيرفر أحدث من المحفوظة على الجهاز، بنجيبها ونعيد الرسم (بدل اللفّاف القديم) */
      if (!isRefresh && window.GARAK_CLOUD && window.GARAK_CLOUD.enabled && window.garakDb) {
        try {
          window.garakDb.from("listings").select("data,updated_at").eq("id", id).maybeSingle().then(function (res) {
            var row = res && res.data;
            if (!row || !row.data || l._pending || l._saveFailed) return;
            var newer = !l._updatedAt || (row.updated_at && Date.parse(row.updated_at) > Date.parse(l._updatedAt));
            if (!newer) return;
            Object.assign(l, row.data);
            l._updatedAt = row.updated_at;
            try { renderDirectory(); } catch (e) {}
            openDetail(id, true);
          }).catch(function () {});
        } catch (e) {}
      }
    }

    function renderProvider() {
      setTimeout(() => { try { gkSaveBanner(); } catch (e) {} }, 0);
      const gate = document.getElementById("prov-auth-gate");
      const ws = document.getElementById("prov-authed-workspace");
      if (!ownerSession && window.GARAK_CLOUD?.isAdmin) {
        ownerSession = {
          isAdmin: true,
          listingIds: (state.listings || []).map(x => x.id),
          phoneRaw: window.GARAK_CLOUD.user?.email || "مشرف"
        };
      }
      if (!ownerSession && window.GARAK_CLOUD?.user) {
        const _mine = cloudOwnedListings();
        if (_mine.length) {
          ownerSession = {
            isAdmin: false,
            phoneNorm: "cloud",
            phoneRaw: window.GARAK_CLOUD.user.email || "",
            listingIds: _mine.map(x => x.id)
          };
        }
      }
      if (!ownerSession) {
        const loginBtn = document.getElementById("btn-owner-cloud-login");
        const sub = document.getElementById("prov-gate-sub");
        const helpTxt = document.getElementById("prov-gate-help");
        const signedInUser = window.GARAK_CLOUD?.user?.email;
        if (sub) sub.textContent = signedInUser
          ? `مسجّل بحساب ${signedInUser} — بس لسه مفيش نشاط مربوط بيه.`
          : "ادخل بحسابك في خطوتين، وبعدها تربط صفحة نشاطك بضغطة واحدة.";
        if (helpTxt) helpTxt.textContent = signedInUser
          ? "افتح صفحة نشاطك من الدليل واضغط «اربط الصفحة بحسابي» — ولو نشاطك مش موجود، اضغط «سجّل نشاطاً جديداً»."
          : "لو نشاطك موجود في الدليل بالفعل، اربطه بحسابك. ولو مش موجود، سجّله من تاب «سجّل نشاطاً جديداً».";
        if (loginBtn) {
          loginBtn.textContent = signedInUser ? "اربط صفحة نشاطي" : "ادخل أو اعمل حساب";
          loginBtn.onclick = () => {
            if (signedInUser) {
              switchMode("directory");
              showToast("افتح صفحة نشاطك واضغط «اربط الصفحة بحسابي»");
              return;
            }
            if (window.GARAK_CLOUD && typeof window.GARAK_CLOUD.openOwnerAuth === "function") {
              window.GARAK_CLOUD.openOwnerAuth({ mode: "login" });
            } else {
              showToast("الدخول يحتاج اتصالاً بالإنترنت");
            }
          };
        }
        gate.classList.remove("hidden");
        ws.classList.add("hidden");
        markProvSteps(signedInUser ? 2 : 1);
        if (window.lucide) lucide.createIcons();
        return;
      }
      gate.classList.add("hidden");
      ws.classList.remove("hidden");
      // v246: وضع رابط المالك — رفع الصور محتاج حساب، فبنخفيه ونقول له بصراحة
      try {
        const _lk = !!(ownerSession && ownerSession.linkToken);
        const _cv = document.getElementById("prov-cover-input");
        const _ip = document.getElementById("item-photo-input");
        if (_cv) { _cv.disabled = _lk; const lb = _cv.closest("label"); if (lb) lb.style.display = _lk ? "none" : ""; }
        if (_ip) { _ip.disabled = _lk; const lb2 = _ip.closest("label"); if (lb2) lb2.style.display = _lk ? "none" : ""; }
        const _lo = document.getElementById("btn-owner-logout");
        if (_lo) _lo.textContent = _lk ? "خروج من وضع المالك" : "تسجيل الخروج";
        let _note = document.getElementById("gk-link-note");
        if (_lk && !_note) {
          _note = document.createElement("div");
          _note.id = "gk-link-note";
          _note.style.cssText = "background:#FFFBEB;border:1px solid #FDE68A;border-radius:14px;padding:10px 12px;font-size:11.5px;font-weight:800;color:#92400E;line-height:1.7";
          _note.textContent = "إنت داخل برابط مالك: بتعدّل بيانات نشاطك ومنتجاتك وعروضك وتقدر تحفظ عادي. تغيير الصور بيتعمل من إدارة جارك — ابعتلهم الصورة على واتساب.";
          const _sb = document.getElementById("prov-session-bar");
          if (_sb && _sb.parentElement) _sb.parentElement.insertBefore(_note, _sb.nextSibling);
        } else if (!_lk && _note) { _note.remove(); }
      } catch (e) {}

      {
        const _sel = state.listings.find(x => x.id === selectedProvId);
        // v229: علامة «أضف منتجاتك» تتحسب من اللي اتأكد على السيرفر، مش من نسخة محلية معلّقة
        // (كانت بتتعلم ✓ والمنتجات لسه ما اترفعتش، فالشكل بيعلّق غلط)
        const _cloudOn = !!(window.GARAK_CLOUD && window.GARAK_CLOUD.enabled);
        const _hasItems = !!(_sel && Array.isArray(_sel.items) && _sel.items.length);
        const _synced = !_cloudOn || !!(_sel && _sel._cloud && !_sel._pending && !_sel._saveFailed);
        markProvSteps(_hasItems && _synced ? 4 : 3);
      }

      const allowed = ownerSession.isAdmin
        ? state.listings
        : state.listings.filter(x => ownerSession.listingIds.includes(x.id));
      document.getElementById("prov-session-label").textContent = ownerSession.isAdmin
        ? "وضع الإدارة الكاملة — يمكنك التحكم في جميع الصفحات"
        : `مالك موثّق (${ownerSession.phoneRaw}) — تحكّم حصري في صفحتك فقط`;

      const sel = document.getElementById("prov-listing-select");
      const own = !provPicked && ownShopId(allowed);
      if (own) selectedProvId = own;
      if (!selectedProvId || !allowed.some(l => l.id === selectedProvId)) selectedProvId = allowed[0] ? allowed[0].id : null;
      sel.innerHTML = allowed.map(l => `<option value="${l.id}" ${l.id === selectedProvId ? "selected" : ""}>${esc(l.name)} (${esc(l.village)})</option>`).join("");
      sel.parentElement.classList.toggle("hidden", allowed.length <= 1 && !ownerSession.isAdmin);
      const l = allowed.find(x => x.id === selectedProvId);
      // v229: المالك الجديد اللي لسه مفيش نشاط مربوط بحسابه — حالة فاضية واضحة بدل شاشة فاضية
      try {
        const _oldE = document.getElementById("prov-empty-own");
        if (l) { if (_oldE) _oldE.remove(); }
        else if (!ownerSession.isAdmin) {
          const _ws = document.getElementById("prov-authed-workspace");
          if (_ws) {
            if (!_oldE) {
              const e = document.createElement("div");
              e.id = "prov-empty-own";
              e.style.cssText = "background:#fff;border:1.5px dashed #cbd5e1;border-radius:18px;padding:22px 16px;text-align:center;margin:0 auto 12px;max-width:560px";
              e.innerHTML = '<div style="font-size:26px;line-height:1">🏪</div>' +
                '<p style="font-weight:900;color:#0F2342;margin-top:8px;font-size:14px">لسه مفيش نشاط مربوط بحسابك</p>' +
                '<p style="font-size:12px;color:#64748b;font-weight:700;margin-top:4px;line-height:1.7">سجّل نشاطك مرة واحدة، وبعدها إحصائياتك ومنتجاتك هتظهر هنا — لوحدك، من غير أنشطة حد تاني.</p>' +
                '<button type="button" id="prov-empty-add" style="margin-top:12px;background:#F6B21B;color:#0F2342;border:0;border-radius:12px;padding:9px 16px;font-weight:900;font-size:12.5px;font-family:inherit">+ سجّل نشاطًا جديدًا</button>';
              _ws.insertBefore(e, _ws.firstChild);
              const b = document.getElementById("prov-empty-add");
              if (b) b.onclick = function () {
                const t = document.getElementById("prov-tab-register");
                if (t) t.click();
                else { try { if (typeof switchMode === "function") switchMode("add"); } catch (er) {} }
              };
            }
          }
        }
      } catch (er) {}
      if (!l) return;
      const target = document.getElementById("item-target");
      if (target) target.textContent = `سيُحفظ هذا الصنف في: ${l.name} (${l.village})`;

      document.getElementById("prov-plan-badge").textContent = `باقة: ${l.plan}${l.verified ? " • موثق ✓" : ""}`;
      document.getElementById("prov-kpi-views").textContent = l.views;
      document.getElementById("prov-kpi-clicks").textContent = l.clicks;
      document.getElementById("prov-kpi-ctr").textContent = l.views ? `${Math.round((l.clicks / l.views) * 100)}%` : "0%";
      document.getElementById("prov-kpi-items").textContent = (Array.isArray(l.items) ? l.items.length : 0);
      document.getElementById("prov-deal-input").value = l.offer || "";
      try {
        const _pdi = document.getElementById("prov-deal-input");
        if (_pdi && _pdi.parentElement) {
          _pdi.parentElement.querySelectorAll("[data-gk-trash]").forEach(x => x.remove());
          _pdi.insertAdjacentHTML("afterend", gkDelRow("offer", { text: "العرض اتحذف", cls: "mt-2 px-3 py-2", match: e => e.data && e.data.listingId === l.id }));
          gkBindRestore(_pdi.parentElement, () => renderProvider());
        }
      } catch (e) {}
      document.getElementById("prov-cover-preview").src = listingPhoto(l);
      document.getElementById("edit-biz-phone").value = l.phone || "";
      document.getElementById("edit-biz-hours").value = l.hours || "";
      document.getElementById("edit-biz-address").value = l.address || "";
      fillHoursEditor("edit-hours-days", "edit-biz-24h", l.hours_json, l.open24h);

      document.getElementById("prov-items-list").innerHTML = (l.items || []).map((it, idx) => {
        const pTxt = fmtItemPrice(it.price);
        return `
        <li class="gk-prov-item-card">
          ${it.image ? `<img src="${esc(safeUrl(it.image))}" alt="${esc(it.name)}" loading="lazy" class="w-14 h-14 rounded-xl object-cover border border-zinc-200 shrink-0">` : `<div class="w-14 h-14 rounded-xl bg-zinc-100 flex items-center justify-center text-zinc-400 shrink-0 text-xs font-bold">★</div>`}
          <div class="flex-1 min-w-0 space-y-0.5">
            <p class="font-black text-xs sm:text-sm text-zinc-950 truncate">${esc(it.name)}</p>
            ${it.desc ? `<p class="text-[11px] text-zinc-500 truncate">${esc(it.desc)}</p>` : ''}
            <span class="gk-prod-price-pill">${esc(pTxt)}</span>
          </div>
          <div class="flex flex-col gap-1.5 shrink-0">
            <button type="button" class="btn-edit-item px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-black hover:bg-amber-100 active:scale-95 transition" data-idx="${idx}">تعديل</button>
            <button type="button" class="btn-del-item px-3 py-1 rounded-lg bg-red-50 border border-red-200 text-red-600 text-[11px] font-black hover:bg-red-100 active:scale-95 transition" data-idx="${idx}" title="حذف">حذف</button>
          </div>
        </li>`;
      }).join("");
      try {
        const _pil = document.getElementById("prov-items-list");
        if (_pil) {
          _pil.querySelectorAll("[data-gk-trash]").forEach(x => x.remove());
          _pil.insertAdjacentHTML("afterbegin", gkDelRow("item", { tag: "li", text: "محذوف", match: e => e.data && e.data.listingId === l.id }));
          gkBindRestore(_pil, () => renderProvider());
        }
      } catch (e) {}

      document.querySelectorAll(".btn-edit-item").forEach(b => b.addEventListener("click", () => {
        const idx = Number(b.dataset.idx);
        const it = l.items[idx]; if (!it) return;
        editingItemIdx = idx;
        pendingItemPhoto = it.image || null;
        document.getElementById("item-name").value = it.name || "";
        document.getElementById("item-price").value = it.price || "";
        document.getElementById("item-desc").value = it.desc || "";
        document.getElementById("item-form-title").textContent = `تعديل: ${it.name}`;
        document.getElementById("btn-submit-item").textContent = "حفظ التعديلات ✓";
        document.getElementById("btn-cancel-item-edit").classList.remove("hidden");
        updateItemPhotoPreview(pendingItemPhoto);
        document.getElementById("item-name").focus();
      }));

      document.querySelectorAll(".btn-del-item").forEach(b => b.addEventListener("click", async () => {
        const idx = Number(b.dataset.idx);
        const gone = l.items[idx];
        const okDel = await gkDangerConfirm({
          title: "حذف منتج",
          body: `«${gone ? gone.name : "المنتج"}» هيتشال من صفحتك.`,
          okText: "حذف المنتج"
        });
        if (!okDel) return;
        const snapshot = gone ? JSON.parse(JSON.stringify(gone)) : null;
        l.items.splice(idx, 1);
        if (editingItemIdx === idx) resetItemForm();
        saveState(); renderProvider();
        gkDel("item", `تم حذف «${snapshot ? snapshot.name : "المنتج"}»`, snapshot ? { listingId: l.id, item: snapshot } : null, () => renderProvider());
        renderProvider();
      }));
      if (window.lucide) lucide.createIcons();
    }

    // ================= تحليلات الأداء: رسوم تفاعلية ببيانات حقيقية =================
    // البيانات كلها من state.listings (المشاهدات/النقرات الفعلية) + المندوبين + الطلبات.
    // كل صف قابل للضغط: يفتح تفاصيل القرية/المجال وأرقامه ونسبة التحويل وأزرار انتقال.
    let admChartMetric = "views";     // views | clicks | count
    let admChartCatMetric = "count";  // count | views | clicks
    let admChartOpen = null;          // "v:<قرية>" أو "c:<مجال>"
    let admChartsAll = false;         // عرض كل القرى بدل أعلى 8
    let liveChartRows = null;         // آخر قراءة من السيرفر (views/clicks الحقيقية)
    let liveChartBusy = false;

    // القراءة الحقيقية: مشاهدات ونقرات كل نشاط من جدول listings على السيرفر.
    async function refreshLiveChartsFromServer() {
      const db = window.GARAK_CLOUD?.db;
      if (!db || liveChartBusy) return false;
      liveChartBusy = true;
      try {
        const { data, error } = await db.from("listings").select("id,approved,data,views,clicks").limit(2000);
        // رد فاضي (RLS/شبكة) مش معناه إن الأرقام صفر — سيبنا على بيانات التطبيق الحالية
        if (error || !Array.isArray(data) || !data.length) return false;
        liveChartRows = data.map(r => {
          const d = (r.data && typeof r.data === "object") ? r.data : {};
          return Object.assign({}, d, {
            id: r.id,
            name: d.name || "نشاط",
            village: d.village || "غير محدد",
            category: d.category || "غير محدد",
            views: Number(r.views ?? d.views ?? 0) || 0,
            clicks: Number(r.clicks ?? d.clicks ?? 0) || 0
          });
        });
        return true;
      } catch (e) { return false; }
      finally { liveChartBusy = false; }
    }

    function liveChartsData() {
      const listings = (Array.isArray(liveChartRows) && liveChartRows.length)
        ? liveChartRows
        : (Array.isArray(state.listings) ? state.listings : []);
      const couriers = (typeof couriersData !== "undefined" && Array.isArray(couriersData)) ? couriersData : [];
      const orders = (typeof deliveryOrdersData !== "undefined" && Array.isArray(deliveryOrdersData)) ? deliveryOrdersData : [];
      const mk = () => ({ count: 0, views: 0, clicks: 0, items: [], couriers: 0, orders: 0 });
      const vills = new Map(), cats = new Map();
      listings.forEach(l => {
        const v = String(l.village || "غير محدد").trim() || "غير محدد";
        const c = String(l.category || "غير محدد").trim() || "غير محدد";
        const views = Number(l.views) || 0, clicks = Number(l.clicks) || 0;
        if (!vills.has(v)) vills.set(v, mk());
        if (!cats.has(c)) cats.set(c, mk());
        [vills.get(v), cats.get(c)].forEach(g => { g.count++; g.views += views; g.clicks += clicks; });
        vills.get(v).items.push(l);
        cats.get(c).items.push(l);
      });
      couriers.forEach(cr => { const v = String(cr.village || "").trim(); if (v && vills.has(v)) vills.get(v).couriers++; });
      orders.forEach(o => { const v = String(o.village || "").trim(); if (v && vills.has(v)) vills.get(v).orders++; });
      const toRows = m => [...m].map(([k, g]) => ({ key: k, ...g, conv: g.views > 0 ? Math.round((g.clicks / g.views) * 1000) / 10 : 0 }));
      return {
        villages: toRows(vills).sort((a, b) => b[admChartMetric] - a[admChartMetric]),
        cats: toRows(cats).sort((a, b) => b[admChartCatMetric] - a[admChartCatMetric]),
        totals: {
          listings: listings.length,
          views: listings.reduce((a, l) => a + (Number(l.views) || 0), 0),
          clicks: listings.reduce((a, l) => a + (Number(l.clicks) || 0), 0),
          villages: vills.size, cats: cats.size
        }
      };
    }

    function fmtNum(n) { return Number(n || 0).toLocaleString("en-US"); }

    function liveChartSection(kind, rows, metric, title, sub) {
      const isV = kind === "v";
      const max = Math.max(1, ...rows.map(r => Number(r[metric]) || 0));
      const metricBtn = (val, label) => `<button type="button" data-chart-metric="${kind}:${val}" class="adm-chart-metric ${metric === val ? "is-on" : ""}" aria-pressed="${metric === val ? "true" : "false"}">${label}</button>`;
      const LIMIT = 8;
      const shown = (isV && !admChartsAll && rows.length > LIMIT) ? rows.slice(0, LIMIT) : rows;
      const hiddenN = rows.length - shown.length;
      const rowsHtml = shown.length ? shown.map(r => {
        const val = Number(r[metric]) || 0;
        const pct = Math.max(2, Math.round((val / max) * 100));
        const open = admChartOpen === `${kind}:${r.key}`;
        const bar = isV
          ? `<span class="adm-chart-bar-stack"><span class="adm-chart-bar-v" style="width:${r.views ? Math.max(2, Math.round((r.views / Math.max(1, max)) * 100)) : 0}%"></span><span class="adm-chart-bar-c" style="width:${r.clicks ? Math.max(2, Math.round((r.clicks / Math.max(1, max)) * 100)) : 0}%"></span></span>`
          : `<span class="adm-chart-bar-stack"><span class="adm-chart-bar-v" style="width:${val ? pct : 0}%"></span></span>`;
        const detail = open ? `
          <div class="adm-chart-detail">
            <div class="adm-chart-stats">
              <span><b>${fmtNum(r.count)}</b> نشاط</span>
              <span><b>${fmtNum(r.views)}</b> مشاهدة</span>
              <span><b>${fmtNum(r.clicks)}</b> نقرة</span>
              <span class="${r.conv >= 10 ? "is-good" : (r.views > 50 && r.conv < 3 ? "is-warn" : "")}"><b>${r.conv}%</b> تحويل</span>
              ${isV ? `<span><b>${fmtNum(r.couriers)}</b> مندوب</span><span><b>${fmtNum(r.orders)}</b> طلب توصيل</span>` : ""}
            </div>
            ${r.items.length ? `<p class="adm-chart-top">أعلى نشاط: <b>${esc([...r.items].sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0))[0]?.name || "—")}</b> · ${r.items.slice(0, 3).map(x => esc(x.name)).join(" · ")}${r.items.length > 3 ? " …" : ""}</p>` : ""}
            <div class="adm-chart-actions">
              ${isV ? `<button type="button" class="adm-chart-act" data-chart-open-village="${esc(r.key)}">افتح أنشطة ${esc(r.key)}</button>` : ""}
              <button type="button" class="adm-chart-act is-ghost" data-chart-filter="${isV ? "village" : "category"}:${esc(r.key)}">اعرض في الجدول</button>
            </div>
          </div>` : "";
        return `<div class="adm-chart-row ${open ? "is-open" : ""}">
          <button type="button" class="adm-chart-head" data-chart-toggle="${kind}:${esc(r.key)}" aria-expanded="${open ? "true" : "false"}">
            <span class="adm-chart-name">${esc(r.key)}</span>
            <span class="adm-chart-val">${fmtNum(val)}${metric === "count" ? "" : ""}</span>
            <span class="adm-chart-chev">${open ? "⌃" : "⌄"}</span>
          </button>
          <div class="adm-chart-track">${bar}</div>
          ${detail}
        </div>`;
      }).join("") : `<p class="text-xs text-zinc-400 text-center py-4 font-bold">مفيش بيانات لسه — أول ما تبدأ أنشطة تظهر هنا.</p>`;

      return `<div class="adm-chart-card">
        <div class="adm-chart-topbar">
          <div>
            <h4 class="adm-chart-title">${title}</h4>
            <p class="adm-chart-sub">${sub}</p>
          </div>
          <div class="adm-chart-metrics">
            ${isV ? metricBtn("views", "مشاهدات") + metricBtn("clicks", "نقرات") + metricBtn("count", "أنشطة") + metricBtn("conv", "نسبة التحويل") : metricBtn("count", "أنشطة") + metricBtn("views", "مشاهدات") + metricBtn("clicks", "نقرات")}
          </div>
        </div>
        <div class="adm-chart-legend">${isV ? `<span><i class="is-v"></i> مشاهدات</span><span><i class="is-c"></i> نقرات تواصل</span>` : `<span><i class="is-v"></i> عدد الأنشطة</span>`}</div>
        <div class="adm-chart-rows">${rowsHtml}</div>
        ${(isV && rows.length > LIMIT) ? `<button type="button" class="adm-chart-more" data-chart-all="${admChartsAll ? "0" : "1"}">${admChartsAll ? "اعرض أعلى 8 فقط ⌃" : `عرض كل القرى (${rows.length}) ⌄`}</button>` : ""}
      </div>`;
    }

    function renderLiveCharts() {
      const box = document.getElementById("adm-live-charts");
      if (!box) return;
      const d = liveChartsData();
      const conv = d.totals.views > 0 ? Math.round((d.totals.clicks / d.totals.views) * 1000) / 10 : 0;
      const bestV = d.villages.slice().sort((a, b) => b.views - a.views)[0];
      const weakV = d.villages.slice().sort((a, b) => (a.views + a.clicks) - (b.views + b.clicks))[0];
      box.innerHTML = `
        <div class="adm-chart-summary">
          <span class="adm-chart-chip"><b>${fmtNum(d.totals.listings)}</b> نشاط</span>
          <span class="adm-chart-chip is-good"><b id="adm-installs-count">—</b> تنزيل التطبيق</span>
          <span class="adm-chart-chip"><b>${fmtNum(d.totals.views)}</b> مشاهدة</span>
          <span class="adm-chart-chip"><b>${fmtNum(d.totals.clicks)}</b> نقرة</span>
          <span class="adm-chart-chip is-${conv >= 10 ? "good" : (conv > 0 && conv < 3 ? "warn" : "muted")}">تحويل <b>${conv}%</b></span>
          ${bestV && bestV.views > 0 ? `<span class="adm-chart-chip">أقوى قرية: <b>${esc(bestV.key)}</b></span>` : ""}
          ${weakV && d.villages.length > 1 && weakV.views + weakV.clicks === 0 ? `<span class="adm-chart-chip is-warn">قرية محتاجة دفعة: <b>${esc(weakV.key)}</b></span>` : ""}
          <button type="button" class="adm-chart-chip adm-chart-refresh" data-chart-refresh="1">${liveChartRows ? "تحديث الأرقام ↻" : "تحميل الأرقام من السيرفر ↻"}</button>
        </div>
        ${liveChartSection("v", d.villages, admChartMetric, "التفاعل حسب القرية", "اضغط أي قرية تفتح أرقامها ونسبة التحويل")}
        ${liveChartSection("c", d.cats, admChartCatMetric, "توزيع الأنشطة حسب المجال", "اضغط أي مجال تشوف أنشطته وتوصل للجدول")}
        <p class="text-[10.5px] font-bold text-zinc-400 text-center">أرقام حقيقية من مشاهدات ونقرات الأنشطة المسجّلة — تتحدث مع كل تحديث للصفحة.</p>`;
      bindLiveCharts(box);
      try { gkFillInstalls(); } catch (e) {}
      if (!liveChartRows && !liveChartBusy) {
        refreshLiveChartsFromServer().then(ok => { if (ok) renderLiveCharts(); });
      }
    }

    function bindLiveCharts(box) {
      box.querySelectorAll("[data-chart-toggle]").forEach(b => b.onclick = () => {
        const key = b.dataset.chartToggle;
        admChartOpen = admChartOpen === key ? null : key;
        renderLiveCharts();
      });
      box.querySelectorAll("[data-chart-refresh]").forEach(b => b.onclick = async () => {
        b.disabled = true; b.textContent = "جارٍ التحديث...";
        const ok = await refreshLiveChartsFromServer();
        renderLiveCharts();
        showToast(ok ? "تم تحديث الأرقام من السيرفر ✓" : "تعذّر التحديث — بتعرض آخر بيانات متاحة");
      });
      box.querySelectorAll("[data-chart-all]").forEach(b => b.onclick = () => {
        admChartsAll = b.dataset.chartAll === "1";
        renderLiveCharts();
      });
      box.querySelectorAll("[data-chart-metric]").forEach(b => b.onclick = () => {
        const [kind, val] = String(b.dataset.chartMetric).split(":");
        if (kind === "v") admChartMetric = val; else admChartCatMetric = val;
        admChartOpen = null;
        renderLiveCharts();
      });
      box.querySelectorAll("[data-chart-open-village]").forEach(b => b.onclick = () => {
        const v = b.dataset.chartOpenVillage;
        if (typeof window.GARAK_SET_VILLAGE === "function") window.GARAK_SET_VILLAGE(v);
        switchMode("directory");
      });
      box.querySelectorAll("[data-chart-filter]").forEach(b => b.onclick = () => {
        const [kind, val] = String(b.dataset.chartFilter).split(":");
        if (kind === "village") {
          if (typeof window.GARAK_SET_VILLAGE === "function") window.GARAK_SET_VILLAGE(val);
          switchMode("directory");
          return;
        }
        activeAdminTab = "listings";
        const inp = document.getElementById("adm-search");
        if (inp) { inp.value = val; admSearch = val; }
        renderAdminContent();
        showToast(`الجدول مفلتر على مجال: ${val}`);
      });
    }

    function renderAdmin() {
      const mrr = state.listings.reduce((a, l) => a + (PLAN_PRICES[l.plan] || 0), 0);
      const views = state.listings.reduce((a, l) => a + (Number(l.views) || 0), 0);
      const clicks = state.listings.reduce((a, l) => a + (Number(l.clicks) || 0), 0);
      const coveredUnits = ABU_HAMMAD_UNITS.filter(u => state.listings.some(l => u.villages.includes(l.village))).length;

      document.getElementById("adm-kpi-mrr").textContent = `${mrr.toLocaleString("en-US")} ج.م`;
      document.getElementById("adm-kpi-listings").textContent = state.listings.length;
      document.getElementById("adm-kpi-views").textContent = views.toLocaleString("en-US");
      document.getElementById("adm-kpi-clicks").textContent = clicks.toLocaleString("en-US");
      document.getElementById("adm-kpi-coverage").textContent = `${coveredUnits} من ${ABU_HAMMAD_UNITS.length}`;

      // أعلى 8 ثم «أخرى» حتى تبقى الأسماء مقروءة على الهاتف
      const group = (key, val) => {
        const m = new Map();
        state.listings.forEach(l => { const k = l[key] || "غير محدد"; const c = m.get(k) || [0, 0]; val(l).forEach((v, i) => c[i] += v); m.set(k, c); });
        const all = [...m].sort((a, b) => (b[1][0] + b[1][1]) - (a[1][0] + a[1][1]));
        if (all.length > 9) { const rest = all.splice(8); all.push(["أخرى", rest.reduce((t, [, c]) => [t[0] + c[0], t[1] + c[1]], [0, 0])]); }
        return all;
      };
      const vills = group("village", l => [Number(l.views) || 0, Number(l.clicks) || 0]);
      const cats = group("category", () => [1, 0]);
      renderLiveCharts();

      renderAdminContent();
      renderAdminClaims();
      // v239: «تحليلات الأداء والرسوم البيانية» ترجع مفتوحة زي ما المستخدم سابها (كانت بتتقفل في وشّه)
      try {
        const cd = document.getElementById("adm-charts-details");
        const st = window.__admFoldState || {};
        if (cd && ("charts" in st)) cd.open = !!st.charts;
      } catch (e) {}
    }

    function updateAdmBadges() {
      const setB = (id, n) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = n;
        el.classList.toggle("hidden", n <= 0);
      };
      const openOrd = (typeof deliveryOrdersData !== "undefined" ? deliveryOrdersData : []).filter(o => o.status === "new" || o.status === "accepted" || o.status === "on_the_way").length;
      const pendCour = (typeof couriersData !== "undefined" ? couriersData : []).filter(c => !c.approved && !c.suspended).length;
      const pendRev = (state.listings || []).reduce((n, l) => n + (l.reviews || []).filter(r => r.approved === false).length, 0)
        + (typeof courierReviewsData !== "undefined" ? courierReviewsData : []).filter(r => !r.approved).length;
      setB("adm-orders-count", openOrd);
      setB("adm-couriers-count", pendCour);
      setB("adm-reviews-count", pendRev);
      if (typeof updateNotifBadges === "function") updateNotifBadges();
    }


    /* ===== قوائم الإدارة المنسدلة (v3.4.8) ===== */
    const ADM_ACC_KEY = "garak:adm-acc:v1";
    const ADM_ACC_ICONS = {
      link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.1 0l2.4-2.4a5 5 0 0 0-7.1-7.1L11 4.9"/><path d="M14 11a5 5 0 0 0-7.1 0L4.5 13.4a5 5 0 0 0 7.1 7.1L13 19.1"/></svg>',
      courier: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="18" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.4 18h7.2M3 6h6.4l3.2 9"/></svg>',
      shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l1.6-5h14.8L21 9"/><path d="M4.5 9v10.5h15V9"/><path d="M9.5 19.5V14h5v5.5"/></svg>',
      star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9z"/></svg>',
      trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/><path d="M10 11v5M14 11v5"/></svg>',
      zap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z"/></svg>',
      crown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8l4 4 5-7 5 7 4-4-2 11H5L3 8z"/></svg>',
      bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/></svg>'
    };
    const ADM_ACC_CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
    function admIco(name, size = 14) {
      const s = ADM_ACC_ICONS[name] || ADM_ACC_ICONS.link;
      return s.replace("<svg ", `<svg width="${size}" height="${size}" style="flex:0 0 auto" `);
    }
    function admAccState() { try { return JSON.parse(localStorage.getItem(ADM_ACC_KEY) || "{}") || {}; } catch { return {}; } }
    function admAccSave(key, open) { const s = admAccState(); s[key] = !!open; try { localStorage.setItem(ADM_ACC_KEY, JSON.stringify(s)); } catch (e) {} }
    function admAccIsOpen(key, count, defOpen) { const s = admAccState(); if (typeof s[key] === "boolean") return s[key]; return typeof defOpen === "boolean" ? defOpen : Number(count) > 0; }
    function admAccHtml(o) {
      const key = String(o.key || "");
      const n = Number(o.count) || 0;
      const open = admAccIsOpen(key, n, o.open);
      const tone = n > 0 ? (o.tone || "amber") : "muted";
      return `<section class="adm-acc ${open ? "is-open" : ""}" data-acc="${esc(key)}">
        <button type="button" class="adm-acc-head" aria-expanded="${open ? "true" : "false"}" aria-controls="acc-body-${esc(key)}">
          <span class="adm-acc-ico">${admIco(o.icon, 16)}</span>
          <span class="adm-acc-title">${esc(o.title || "")}</span>
          <span class="adm-acc-badge adm-acc-badge-${tone}">${n.toLocaleString("en-US")}</span>
          ${o.hint ? `<span class="adm-acc-hint">${esc(o.hint)}</span>` : ""}
          <span class="adm-acc-chev">${ADM_ACC_CHEV}</span>
        </button>
        <div class="adm-acc-body" id="acc-body-${esc(key)}"><div class="adm-acc-inner">${o.body || ""}</div></div>
      </section>`;
    }
    function bindAdmAcc(root) {
      (root || document).querySelectorAll(".adm-acc").forEach(card => {
        if (card.dataset.accBound === "1") return;
        card.dataset.accBound = "1";
        const head = card.querySelector(".adm-acc-head");
        if (!head) return;
        head.addEventListener("click", () => {
          const open = !card.classList.contains("is-open");
          card.classList.toggle("is-open", open);
          head.setAttribute("aria-expanded", open ? "true" : "false");
          admAccSave(card.dataset.acc, open);
        });
      });
    }

    async function renderAdminClaims() {
      const host = document.getElementById("adm-claims");
      if (!host) return;
      const cloud = window.GARAK_CLOUD;
      if (!cloud?.enabled || !cloud?.isAdmin || !cloud?.listClaims) { host.classList.add("hidden"); return; }
      const res = await cloud.listClaims();
      if (!res?.ok || !Array.isArray(res.rows) || !res.rows.length) {
        host.classList.add("hidden");
        host.innerHTML = "";
        return;
      }
      host.classList.remove("hidden");
      host.innerHTML = admAccHtml({
        key: "claims",
        icon: "link",
        title: "طلبات ربط الأنشطة",
        count: res.rows.length,
        tone: "amber",
        hint: "اعتماد الطلب يربط النشاط بالحساب فورًا",
        body: `<div class="space-y-2">
            ${res.rows.map(r => {
              const l = state.listings.find(x => x.id === r.listing_id);
              const name = l ? l.name : r.listing_id;
              const when = String(r.created_at || "").replace("T", " ").slice(0, 16);
              return `<div class="flex flex-wrap items-center gap-2 rounded-xl bg-white border border-amber-200 px-3 py-2">
                <span class="font-black text-xs text-zinc-900">${esc(name)}</span>
                <span class="text-[11px] font-bold text-zinc-600" dir="ltr">${esc(r.email || "")}</span>
                <span class="text-[11px] text-zinc-500">${esc(when)}</span>
                <span class="flex-1"></span>
                <button class="btn-claim-approve px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-black" data-id="${esc(r.id)}" data-listing="${esc(r.listing_id)}">اعتماد</button>
                <button class="btn-claim-reject px-2.5 py-1 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-black" data-id="${esc(r.id)}">رفض</button>
              </div>`;
            }).join("")}
          </div>`
      });
      bindAdmAcc(host);
      host.querySelectorAll(".btn-claim-approve").forEach(b => b.addEventListener("click", async () => {
        b.disabled = true; b.textContent = "…";
        const r = await cloud.approveClaim(b.dataset.id);
        if (!r?.ok) { showToast("تعذّر الاعتماد: " + (r?.error || "")); b.disabled = false; b.textContent = "اعتماد"; return; }
        const l = state.listings.find(x => x.id === b.dataset.listing);
        if (l) { l.ownerClaimed = true; saveState(); }
        showToast("تم اعتماد الربط ✓");
        renderAdminClaims();
      }));
      host.querySelectorAll(".btn-claim-reject").forEach(b => b.addEventListener("click", async () => {
        b.disabled = true; b.textContent = "…";
        const r = await cloud.rejectClaim(b.dataset.id);
        if (!r?.ok) { showToast("تعذّر الرفض: " + (r?.error || "")); b.disabled = false; b.textContent = "رفض"; return; }
        showToast("تم رفض الطلب");
        renderAdminClaims();
      }));
    }

    function renderAdminContent() {
      const q = admSearch.trim().toLowerCase();
      let list = state.listings.filter(l => !q || `${l.name} ${l.category} ${l.village} ${l.plan}`.toLowerCase().includes(q));
      list = [...list].sort((a, b) => {
        const ap = a._cloud && a._approved === false ? 0 : 1;
        const bp = b._cloud && b._approved === false ? 0 : 1;
        if (ap !== bp) return ap - bp;
        const av = a[admSort.key] ?? ""; const bv = b[admSort.key] ?? "";
        if (admSort.key === "views" || admSort.key === "clicks") return (admSort.dir === "asc" ? 1 : -1) * ((Number(av) || 0) - (Number(bv) || 0));
        if (typeof av === "number") return admSort.dir === "asc" ? av - bv : bv - av;
        return admSort.dir === "asc" ? String(av).localeCompare(String(bv), "ar") : String(bv).localeCompare(String(av), "ar");
      });

      const _lstOwner = gkIsOwner();
      document.getElementById("tbody-listings").innerHTML = list.map(l => `
        <tr class="${l._cloud && l._approved === false ? 'bg-amber-50/80 ring-1 ring-inset ring-amber-300' : 'hover:bg-amber-50/40'}">
          <td class="px-4 py-3 font-bold text-zinc-950">${esc(l.name)}</td>
          <td class="px-4 py-3"><span class="inline-block bg-amber-50 text-amber-900 px-2 py-0.5 rounded-lg font-bold">${esc(l.category)}</span></td>
          <td class="px-4 py-3"><span class="inline-block bg-zinc-100 text-zinc-800 px-2.5 py-0.5 rounded-full font-bold">${esc(l.village)}</span></td>
          <td class="px-4 py-3 font-black">${esc(Number(l.views) || 0)}</td>
          <td class="px-4 py-3 font-black text-emerald-700">${esc(Number(l.clicks) || 0)}</td>
          <td class="px-4 py-3">${_lstOwner ? `<select class="sel-plan rounded-lg border border-zinc-300 px-2 py-1 font-bold bg-white" data-id="${l.id}">
              ${Object.keys(PLAN_PRICES).map(p => `<option value="${p}" ${l.plan === p ? "selected" : ""}>${p}${p === "مجاني" ? "" : ` (${planPriceText(PLAN_PRICES[p])})`}</option>`).join("")}
            </select>` : `<span class="inline-block bg-zinc-100 text-zinc-800 px-2 py-0.5 rounded-lg font-bold">${esc(l.plan || "مجاني")}</span>`}</td>
          <td class="px-4 py-3">${_lstOwner ? `<button class="btn-verify px-2.5 py-1 rounded-lg border text-xs font-bold ${l.verified ? 'bg-blue-50 border-blue-200 text-blue-700' : 'border-zinc-300 text-zinc-500'}" data-id="${l.id}">${l.verified ? "موثق ✓" : "توثيق"}</button>` : (l.verified ? `<span class="text-xs font-bold text-blue-700">موثق ✓</span>` : `<span class="text-xs font-bold text-zinc-400">—</span>`)}</td>
          <td class="px-4 py-3">${_lstOwner ? (l.ownerClaimed ? `<button class="btn-reset-claim px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold whitespace-nowrap" data-id="${esc(l.id)}" title="اضغط لفك القفل وإعادة ضبط الملكية">مُرتبط ✓ (فك)</button>` : `<button class="btn-assign-owner px-2 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold whitespace-nowrap" data-id="${esc(l.id)}" data-name="${esc(l.name)}">ربط بمالك</button>`) : `<span class="text-xs font-bold ${l.ownerClaimed ? 'text-emerald-700' : 'text-zinc-400'}">${l.ownerClaimed ? 'مُرتبط ✓' : '—'}</span>`}${_lstOwner ? `<div class="flex items-center gap-1 mt-1"><button class="btn-owner-link px-2 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-black whitespace-nowrap" data-id="${esc(l.id)}" data-name="${esc(l.name)}" data-phone="${esc(l.phone || '')}" title="رابط يدير بيه التاجر صفحته من غير حساب">🔗 رابط المالك</button><button class="btn-owner-revoke px-2 py-1 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-[11px] font-black whitespace-nowrap" data-id="${esc(l.id)}" title="إلغاء رابط المالك">إلغاء الرابط</button></div>${gkDelRow("ownerLink", { cls: "mt-1 px-2 py-1", text: "رابط ملغي", match: e => e.data && e.data.listingId === l.id })}` : ``}</td>
          <td class="px-4 py-3">${!_lstOwner ? `<span class="text-xs font-bold ${l._approved === false ? "text-amber-800" : (l.active ? "text-emerald-700" : "text-red-700")}">${l._approved === false ? "بانتظار المالك" : (l.active ? "منشور" : "موقوف")}</span>` : `${
            l._cloud && l._approved === false
              ? `<button class="btn-approve px-2.5 py-1 rounded-lg border text-xs font-bold bg-amber-50 border-amber-300 text-amber-900" data-id="${esc(l.id)}">⏳ بانتظار الموافقة</button>`
              : !l._cloud && window.GARAK_CLOUD?.enabled
                ? `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold bg-amber-50 border-amber-200 text-amber-900" title="محفوظ على جهازك فقط — أعد المحاولة عند توفر الإنترنت">⚠ محلي فقط</span>`
                : `<button class="btn-active px-2.5 py-1 rounded-lg border text-xs font-bold ${l.active ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-red-50 border-red-200 text-red-700'}" data-id="${esc(l.id)}">${l.active ? "✓ منشور ونشط" : "موقوف"}</button>`
          }`}</td>
          <td class="px-4 py-3 flex items-center gap-1.5">
            ${_lstOwner ? `<button class="btn-adm-edit-biz px-2 py-1 rounded-lg bg-zinc-950 text-[#FFD100] text-xs font-bold" data-id="${l.id}">إدارة</button>
            <button class="btn-adm-del-biz px-2 py-1 rounded-lg bg-red-600 text-white border border-red-700 text-[11px] font-black whitespace-nowrap" data-id="${l.id}" title="حذف النشاط نهائيًا">🗑 حذف</button>` : `<span class="text-xs font-bold text-zinc-400">قراءة فقط</span>`}
          </td>
        </tr>
      `).join("");

      try {
        const _tbL = document.getElementById("tbody-listings");
        if (_tbL) { _tbL.insertAdjacentHTML("afterbegin", gkDelTr("listing", 10)); gkBindRestore(_tbL, () => renderAdmin()); }
      } catch (e) {}

      document.getElementById("tfoot-listings").innerHTML = `<tr><td colspan="3" class="px-4 py-3">الإجمالي (${list.length} نشاط)</td><td class="px-4 py-3">${list.reduce((a, l) => a + (Number(l.views) || 0), 0)}</td><td class="px-4 py-3 text-emerald-800">${list.reduce((a, l) => a + (Number(l.clicks) || 0), 0)}</td><td colspan="5" class="px-4 py-3 text-amber-800">MRR: ${(() => { const m = list.reduce((a, l) => a + (PLAN_PRICES[l.plan] || 0), 0); return m > 0 ? `${m} ج.م/شهر` : "تُحدّد لاحقاً"; })()}</td></tr>`;

      document.querySelectorAll(".sel-plan").forEach(s => s.addEventListener("change", () => {
        const l = state.listings.find(x => x.id === s.dataset.id); if (l) { l.plan = s.value; saveState(); renderAdmin(); showToast(`تم تحديث باقة ${l.name}`); }
      }));
      document.querySelectorAll(".btn-verify").forEach(b => b.addEventListener("click", () => {
        const l = state.listings.find(x => x.id === b.dataset.id); if (l) { l.verified = !l.verified; saveState(); renderAdmin(); }
      }));
      document.querySelectorAll(".btn-approve").forEach(b => b.addEventListener("click", () => {
        const l = state.listings.find(x => x.id === b.dataset.id);
        if (l) { l._approved = true; l.active = true; saveState(); renderAdmin(); if (typeof updateNotifBadges === "function") updateNotifBadges(); showToast(`تمت الموافقة على نشر ${l.name} ✓`); }
      }));
      document.querySelectorAll(".btn-active").forEach(b => b.addEventListener("click", () => {
        const l = state.listings.find(x => x.id === b.dataset.id); if (l) { l.active = !l.active; saveState(); renderAdmin(); }
      }));
      document.querySelectorAll(".btn-assign-owner").forEach(b => b.addEventListener("click", async () => {
        const email = prompt(`أدخل البريد الإلكتروني المسجل لصاحب «${b.dataset.name}»:`);
        if (!email || !email.trim()) return;
        const cleanEmail = email.trim().toLowerCase();
        if (!window.GARAK_CLOUD?.enabled || !window.GARAK_CLOUD?.assignOwner) {
          showToast("ربط الملكية متاح في الوضع السحابي للمشرف فقط");
          return;
        }
        const res = await window.GARAK_CLOUD.assignOwner(b.dataset.id, cleanEmail);
        if (!res?.ok) {
          showToast("تعذّر ربط الملكية: " + (res?.error || "يرجى المحاولة لاحقاً أو التواصل مع الإدارة"));
          return;
        }
        const l = state.listings.find(x => x.id === b.dataset.id);
        if (l) l.ownerClaimed = true;
        saveState();
        renderAdminContent();
        showToast(`تم ربط «${b.dataset.name}» بحساب ${cleanEmail} بنجاح ✓`);
      }));
      document.querySelectorAll(".btn-reset-claim").forEach(b => b.addEventListener("click", async () => {
        const l = state.listings.find(x => x.id === b.dataset.id);
        if (!l) return;
        const cloud = window.GARAK_CLOUD;
        if (!cloud?.enabled || !cloud?.unlinkOwner) {
          showToast("فك الربط محتاج اتصال بالسحابة — ما اتعملش أي تغيير");
          return;
        }
        let who = "";
        try {
          const st = await cloud.listingOwner?.(l.id);
          if (st?.ok && st.owner) who = `\nالمالك الحالي: ${st.owner}`;
        } catch (e) {}
        const _okUnlink = await gkDangerConfirm({ title: "فك ربط النشاط عن مالكه", body: `«${l.name}»${who ? " — " + who : ""}\nهيتشال الربط من السيرفر، وأي طلب ربط معتمد لنفس النشاط بيترجّع.`, okText: "فك الربط" });
        if (!_okUnlink) return;
        b.disabled = true;
        const res = await cloud.unlinkOwner(l.id);
        b.disabled = false;
        if (!res?.ok) return showToast("تعذّر فك الربط: " + (res?.error || "حاول تاني"));
        l.ownerClaimed = false;
        l.ownerPinHash = null;
        l.ownerSalt = null;
        l._owner = null;
        saveState();
        renderAdminContent();
        if (typeof renderAdminClaims === "function") renderAdminClaims();
        showToast(`تم فك ربط «${l.name}» من السيرفر ✓ — يمكن ربطه بمالك جديد`);
        try { const _mail = String(who || "").replace(/^[\s\S]*?:\s*/, "").trim(); if (_mail) gkDel("owner", `تم فك ربط «${l.name}» عن مالكه`, { listingId: l.id, email: _mail }, () => renderAdminContent()); } catch (e) {}
      }));
      // v246: رابط المالك — إنشاء/تجديد + إلغاء + دعوة واتساب
      function gkOwnerToken() {
        try {
          const a = new Uint8Array(24);
          (window.crypto || window.msCrypto).getRandomValues(a);
          return Array.from(a).map(x => x.toString(16).padStart(2, "0")).join("");
        } catch (e) { return String(Date.now()) + Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2); }
      }
      function gkOwnerLinkUrl(tok) {
        const base = (location.origin && location.origin !== "null")
          ? location.origin + location.pathname.replace(/index\.html?$/i, "")
          : "https://rawad-store.github.io/garak/";
        return base.replace(/\/?$/, "/") + "?own=" + encodeURIComponent(tok);
      }
      document.querySelectorAll(".btn-owner-link").forEach(b => b.addEventListener("click", async () => {
        if (!window.GARAK_CLOUD?.createOwnerLink) return showToast("روابط المالك محتاجة الاتصال بالسحابة");
        b.disabled = true; const old = b.textContent; b.textContent = "بنعمل الرابط…";
        const tok = gkOwnerToken();
        const res = await window.GARAK_CLOUD.createOwnerLink(b.dataset.id, tok);
        b.disabled = false; b.textContent = old;
        if (!res?.ok) return showToast("تعذّر إنشاء الرابط: " + (res?.error || "حاول تاني"));
        const url = gkOwnerLinkUrl(tok);
        try { await copyText(url, ""); } catch (e) {}
        showToast("تم نسخ رابط المالك ✓");
        try { prompt("رابط المالك — انسخه وابعته لصاحب «" + b.dataset.name + "»:", url); } catch (e) {}
        const phone = String(b.dataset.phone || "").replace(/\D/g, "");
        if (phone.length >= 8 && confirm("تبعتله الدعوة على واتساب كمان؟")) {
          const msg = "مساء الخير 🌿\nصفحة نشاطك «" + b.dataset.name + "» جاهزة على جارك — دليل خدمات مركز أبوحماد.\n"
            + "من الرابط ده تدير صفحتك بنفسك من غير أي تسجيل:\n" + url + "\n\n"
            + "تقدر تغيّر بياناتك، تضيف منتجاتك، وتنشر عروضك. وأي مساعدة أنا معاك.";
          try { window.open("https://wa.me/?text=" + encodeURIComponent(msg), "_blank"); } catch (e) {}
        }
      }));
      document.querySelectorAll(".btn-owner-revoke").forEach(b => b.addEventListener("click", async () => {
        const _okRevoke = await gkDangerConfirm({ title: "إلغاء رابط المالك", body: "أي حد معاه الرابط هيفقد الوصول للصفحة فورًا. تقدر ترجّعه من نفس المكان في أي وقت.", okText: "إلغاء الرابط" });
        if (!_okRevoke) return;
        const res = await window.GARAK_CLOUD?.revokeOwnerLink?.(b.dataset.id);
        showToast(res?.ok ? "تم إلغاء الرابط ✓" : ("تعذّر الإلغاء: " + (res?.error || "حاول تاني")));
        if (res?.ok) { gkDel("ownerLink", `تم إلغاء رابط «${b.dataset.name || b.dataset.id}»`, { listingId: b.dataset.id, name: b.dataset.name || "" }, () => renderAdmin()); renderAdmin(); }
      }));
      document.querySelectorAll(".btn-adm-edit-biz").forEach(b => b.addEventListener("click", () => {
        ownerSession = { phoneNorm: "admin", phoneRaw: "الإدارة", listingIds: [], isAdmin: true };
        selectedProvId = b.dataset.id; provPicked = true;
        switchMode("provider");
        document.getElementById("prov-tab-manage").click();
      }));
      document.querySelectorAll(".btn-adm-del-biz").forEach(b => b.addEventListener("click", async () => {
        const delId = b.dataset.id;
        const victim = state.listings.find(x => x.id === delId);
        const okDel = await gkDangerConfirm({
          title: "حذف النشاط نهائيًا",
          body: `«${victim ? victim.name : delId}» هيتشال من الدليل ومن السيرفر. تقدر ترجّعه من زرار «تراجع» اللي بيفضل مكانه في أي وقت.`,
          okText: "حذف النشاط"
        });
        if (!okDel) return;
        const snapshot = victim ? JSON.parse(JSON.stringify(victim)) : null;
        const seedIdx = (state.deletedSeedIds || []).length;
        if (!Array.isArray(state.deletedSeedIds)) state.deletedSeedIds = [];
        if (String(delId).startsWith("ab") && !state.deletedSeedIds.includes(delId)) {
          state.deletedSeedIds.push(delId);
        }
        state.listings = state.listings.filter(x => x.id !== delId);
        saveState(); populateDropdowns(); renderAdmin();
        gkDel("listing", `تم حذف «${snapshot ? snapshot.name : delId}»`, snapshot, () => { renderAdmin(); renderDirectory(); });
        renderAdmin();
      }));

      // Official 9 Local Units Expansion Panel (clickable to filter!)
      // Notifications Log inside Admin Dashboard
      const pNotifs = document.getElementById("panel-notifs");
      if (pNotifs) {
        const allN = (state.notifications || []);
        const freshN = allN.filter(n => !n.read);
        const oldN = allN.filter(n => n.read);
        pNotifs.innerHTML = allN.length
          ? admFoldHtml({ icon: "bell", title: "إشعارات جديدة", count: freshN.length, open: freshN.length > 0, body: freshN.length ? freshN.map(notifCardHtml).join("") : `<p class="text-xs text-zinc-400 text-center py-3">لا يوجد جديد.</p>` })
            + admFoldHtml({ icon: "bell", title: "إشعارات سابقة", count: oldN.length, open: false, body: oldN.length ? oldN.map(notifCardHtml).join("") : `<p class="text-xs text-zinc-400 text-center py-3">لا يوجد سابق.</p>` })
          : `<p class="text-xs text-zinc-400 text-center py-6">لا توجد إشعارات مسجلة بعد.</p>`;
        bindNotifCardClicks(pNotifs);
      }

      const unitsGrid = ABU_HAMMAD_UNITS.map((u, idx) => {
        const count = state.listings.filter(l => u.villages.includes(l.village)).length;
        return `
          <div class="unit-card p-4 rounded-2xl border ${count > 0 ? 'border-emerald-300 bg-emerald-50/40' : 'border-zinc-200 bg-zinc-50/60'} space-y-2 cursor-pointer hover:border-amber-400 transition" data-idx="${idx}">
            <div class="flex items-center justify-between">
              <h4 class="font-black text-sm text-zinc-950">وحدة ${esc(u.unit)}</h4>
              <span class="text-xs font-black px-2 py-0.5 rounded-full ${count > 0 ? 'bg-emerald-600 text-white' : 'bg-zinc-200 text-zinc-600'}">${count > 0 ? `${count} نشاط` : "فرصة توسع"}</span>
            </div>
            <p class="text-xs text-zinc-600 leading-relaxed">القرى: ${u.villages.map(esc).join(" • ")}</p>
          </div>
        `;
      }).join("");
      const unitsTotal = ABU_HAMMAD_UNITS.reduce((a, u) => a + state.listings.filter(l => u.villages.includes(l.village)).length, 0);
      document.getElementById("panel-units").innerHTML = admFoldHtml({ icon: "shop", title: "وحدات القرى", count: ABU_HAMMAD_UNITS.length, hint: `${unitsTotal} نشاط موزّع`, open: true, body: `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">${unitsGrid}</div>` });
      document.querySelectorAll(".unit-card").forEach(card => card.addEventListener("click", () => {
        const u = ABU_HAMMAD_UNITS[Number(card.dataset.idx)];
        if (u && u.villages[0]) {
          selVillage = u.villages[0];
          switchMode("directory");
          showToast(`تم الانتقال لقرى وحدة ${u.unit}`);
        }
      }));

      const allRevs = state.listings.flatMap(l => (Array.isArray(l.reviews) ? l.reviews : []).map((r, rIdx) => ({ shopId: l.id, shop: l.name, rIdx, ...r })));
      const pendingShopRevs = allRevs.filter(r => r.approved === false).length;
      const allCrevsList = (typeof courierReviewsData !== "undefined" ? courierReviewsData : []);
      const pendingCrevsList = allCrevsList.filter(r => !r.approved);
      const approvedCrevsList = allCrevsList.filter(r => r.approved);
      const shopRevsHtml = allRevs.length
        ? allRevs.map(r => `<div class="p-3 rounded-xl border ${r.approved === false ? "border-amber-300 bg-amber-50" : "border-zinc-200 bg-zinc-50"} text-xs flex justify-between items-center gap-2"><div class="min-w-0"><strong>${esc(r.shop)}</strong> — ${esc(r.author)} <span class="text-amber-600">${"★".repeat(Number(r.stars) || 0)}</span><p class="text-zinc-600 mt-0.5">${esc(r.text)}</p></div><div class="flex gap-2 shrink-0">${r.approved === false ? `<button class="btn-ok-rev px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black" data-sid="${esc(r.shopId)}" data-ridx="${r.rIdx}">اعتماد</button>` : ""}<button class="btn-del-rev px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 font-black" data-sid="${esc(r.shopId)}" data-ridx="${r.rIdx}">حذف</button></div></div>`).join("")
        : `<p class="text-xs text-zinc-400 text-center py-4">لا توجد تقييمات أنشطة بعد.</p>`;
      const courierRevsHtml = allCrevsList.length
        ? [...pendingCrevsList, ...approvedCrevsList].map(r => {
            const cour = (typeof couriersData !== "undefined" ? couriersData : []).find(x => x.id === r.courier_id);
            const isPend = !r.approved;
            return `<div class="p-3 rounded-xl border ${isPend ? "border-amber-300 bg-amber-50" : "border-zinc-200 bg-zinc-50"} text-xs flex justify-between items-center gap-2"><div class="min-w-0"><strong class="inline-flex items-center gap-1">${admIco("courier", 12)}${esc(cour?.name || "مندوب")}</strong> — ${esc(r.author)} <span class="text-amber-600">${"★".repeat(Number(r.stars) || 0)}</span>${r.text ? `<p class="text-zinc-600 mt-0.5">${esc(r.text)}</p>` : ""}</div><div class="flex gap-2 shrink-0">${isPend ? `<button type="button" data-panel-crev-ok="${esc(r.id)}" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-black">اعتماد</button>` : ""}<button type="button" data-panel-crev-del="${esc(r.id)}" class="px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 font-black">حذف</button></div></div>`;
          }).join("")
        : `<p class="text-xs text-zinc-400 text-center py-4">لا توجد تقييمات مندوبين بعد.</p>`;
      const revPanel = document.getElementById("panel-reviews");
      revPanel.innerHTML = gkDelRow("review", { text: "تقييم نشاط محذوف", cls: "px-3 py-2 mb-2" }) + gkDelRow("courierReview", { text: "تقييم مندوب محذوف", cls: "px-3 py-2 mb-2" }) + admAccHtml({
        key: "rev-couriers",
        icon: "courier",
        title: "تقييمات المندوبين بانتظار المراجعة",
        count: pendingCrevsList.length,
        tone: "amber",
        body: `<div class="space-y-2">${courierRevsHtml}</div>`
      }) + admAccHtml({
        key: "rev-shops",
        icon: "shop",
        title: "تقييمات الأنشطة والمحلات",
        count: pendingShopRevs,
        tone: "red",
        hint: allRevs.length ? `الإجمالي ${allRevs.length}` : "",
        body: `<div class="space-y-2">${shopRevsHtml}</div>`
      });
      bindAdmAcc(revPanel);
      revPanel.querySelectorAll("[data-panel-crev-ok]").forEach(b => b.onclick = async () => {
        const res = await window.GARAK_CLOUD?.approveCourierReview?.(b.dataset.panelCrevOk);
        if (!res?.ok) return showToast("تعذّر الاعتماد: " + (res?.error || ""));
        const r = courierReviewsData.find(x => x.id === b.dataset.panelCrevOk);
        if (r) r.approved = true;
        renderAdminContent(); renderDeliveryView(); showToast("تم اعتماد تقييم المندوب ✓");
      });
      revPanel.querySelectorAll("[data-panel-crev-del]").forEach(b => b.onclick = async () => {
        const _okCrev = await gkDangerConfirm({ title: "حذف تقييم مندوب", body: "التقييم هيتشال نهائيًا.", okText: "حذف التقييم" });
        if (!_okCrev) return;
        const _crevSnap = JSON.parse(JSON.stringify(courierReviewsData.find(x => x.id === b.dataset.panelCrevDel) || null));
        const res = await window.GARAK_CLOUD?.deleteCourierReview?.(b.dataset.panelCrevDel);
        if (!res?.ok) return showToast("تعذّر الحذف: " + (res?.error || ""));
        courierReviewsData = courierReviewsData.filter(x => x.id !== b.dataset.panelCrevDel);
        renderAdminContent(); renderDeliveryView(); showToast("تم حذف التقييم");
        if (_crevSnap) { gkDel("courierReview", `تم حذف تقييم مندوب «${_crevSnap.author || ""}»`, _crevSnap, () => renderAdminContent()); renderAdminContent(); }
      });
      const moderate = async (b, approve) => {
        const l = state.listings.find(x => x.id === b.dataset.sid);
        const r = l?.reviews[Number(b.dataset.ridx)];
        if (!r) return;
        if (!approve) {
          const okDel = await gkDangerConfirm({ title: "حذف تقييم", body: `«${String(r.text || "").slice(0, 60)}» هيتشال نهائيًا.`, okText: "حذف التقييم" });
          if (!okDel) return;
        }
        if (r.id && window.GARAK_CLOUD) {
          const res = await window.GARAK_CLOUD.moderateReview(r.id, approve);
          if (!res.ok) return showToast("لم يتم التنفيذ: " + res.error);
        }
        if (approve) r.approved = true;
        else {
          const snap = JSON.parse(JSON.stringify(r));
          const at = Number(b.dataset.ridx);
          l.reviews.splice(at, 1);
          saveState(); renderAdminContent();
          gkDel("review", `تم حذف تقييم «${String(snap.text || "").slice(0, 24)}»`, { listingId: l.id, review: snap }, () => renderAdminContent());
          renderAdminContent();
          return;
        }
        saveState(); renderAdminContent(); showToast("تم اعتماد التقييم");
      };
      document.querySelectorAll(".btn-ok-rev").forEach(b => b.addEventListener("click", () => moderate(b, true)));
      document.querySelectorAll(".btn-del-rev").forEach(b => b.addEventListener("click", () => moderate(b, false)));

      const s = { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
      document.getElementById("set-brand-name").value = s.brandName;
      document.getElementById("set-brand-sub").value = s.brandSub;
      document.getElementById("set-hero-title").value = s.heroTitle;
      document.getElementById("set-banner-text").value = s.bannerText;
      document.getElementById("set-banner-show").checked = Boolean(s.showBanner);
      document.getElementById("set-price-featured").value = Number(s.priceFeatured) > 0 ? s.priceFeatured : "";
      document.getElementById("set-price-verified").value = Number(s.priceVerified) > 0 ? s.priceVerified : "";
      document.getElementById("set-owner-wa").value = s.ownerWhatsApp || "201126630356";
      document.getElementById("set-owner-email").value = s.ownerEmail || "tarek500500@gmail.com";
      document.getElementById("set-notif-sound").checked = s.notifSound !== false;

      document.getElementById("cms-custom-cats").innerHTML = (state.customCategories || []).length
        ? state.customCategories.map((c, i) => `<span class="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full font-bold">${esc(c)} <button class="btn-rm-cat text-red-600" data-i="${i}">×</button></span>`).join("")
        : `<span class="text-zinc-400">لا توجد مجالات مخصصة بعد.</span>`;
      try { const _cc = document.getElementById("cms-custom-cats"); if (_cc) { _cc.insertAdjacentHTML("beforeend", gkDelRow("category", { text: "مجال محذوف", cls: "px-2 py-1" })); gkBindRestore(_cc, () => renderAdminContent()); } } catch (e) {}
      document.querySelectorAll(".btn-rm-cat").forEach(b => b.addEventListener("click", async () => {
        const i = Number(b.dataset.i), gone = state.customCategories[i];
        const okDel = await gkDangerConfirm({ title: "حذف مجال", body: `«${gone || ""}» هيتشال من قائمة المجالات.`, okText: "حذف المجال" });
        if (!okDel) return;
        state.customCategories.splice(i, 1); saveState(); populateDropdowns(); renderAdminContent(); pushSharedSettings();
        gkDel("category", `تم حذف مجال «${gone || ""}»`, gone, () => renderAdminContent());
        renderAdminContent();
      }));

      document.getElementById("cms-custom-vills").innerHTML = (state.customVillages || []).length
        ? state.customVillages.map((v, i) => `<span class="inline-flex items-center gap-1 bg-zinc-100 border border-zinc-200 px-2 py-0.5 rounded-full font-bold">${esc(v)} <button class="btn-rm-vill text-red-600" data-i="${i}">×</button></span>`).join("")
        : `<span class="text-zinc-400">لا توجد قرى مخصصة بعد.</span>`;
      try { const _cv = document.getElementById("cms-custom-vills"); if (_cv) { _cv.insertAdjacentHTML("beforeend", gkDelRow("village", { text: "قرية محذوفة", cls: "px-2 py-1" })); gkBindRestore(_cv, () => renderAdminContent()); } } catch (e) {}
      document.querySelectorAll(".btn-rm-vill").forEach(b => b.addEventListener("click", async () => {
        const i = Number(b.dataset.i), gone = state.customVillages[i];
        const okDel = await gkDangerConfirm({ title: "حذف قرية", body: `«${gone || ""}» هتتشال من قائمة القرى.`, okText: "حذف القرية" });
        if (!okDel) return;
        state.customVillages.splice(i, 1); saveState(); populateDropdowns(); renderAdminContent(); pushSharedSettings();
        gkDel("village", `تم حذف قرية «${gone || ""}»`, gone, () => renderAdminContent());
        renderAdminContent();
      }));

      if (typeof updateAdmBadges === "function") updateAdmBadges();

      // المشرف: يختفي عنه الإعدادات والاشتراكات والمشرفون (صلاحيات المالك)
      const _ownerMode = gkIsOwner();
      const OWNER_TABS = ["settings", "subs", "supervisors"];
      document.querySelectorAll(".adm-tab-btn").forEach(x => {
        const ownerOnly = OWNER_TABS.includes(x.dataset.atab);
        x.classList.toggle("hidden", ownerOnly && !_ownerMode);
      });
      if (!_ownerMode && OWNER_TABS.includes(activeAdminTab)) activeAdminTab = "orders";
      const chip = document.getElementById("adm-role-chip");
      if (chip) {
        chip.classList.remove("hidden");
        const paintRole = (own) => {
          chip.textContent = own ? "المالك — صلاحيات كاملة" : "مشرف — تسيير الطلبات والردود";
          chip.style.cssText = own
            ? "display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font-size:10.5px;font-weight:900;background:#0F2342;color:#FFD100;margin-inline-start:auto;white-space:nowrap"
            : "display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font-size:10.5px;font-weight:900;background:#FEF3C7;color:#78350F;margin-inline-start:auto;white-space:nowrap";
          document.querySelectorAll(".adm-tab-btn").forEach(x => {
            const ownerOnly = OWNER_TABS.includes(x.dataset.atab);
            x.classList.toggle("hidden", ownerOnly && !own);
          });
        };
        paintRole(_ownerMode);
        // v230: الدور كان بيتقرأ من السيرفر مرة واحدة عند فتح الصفحة، فأي تغيير في الجدول
        // (أو تسجيل دخول بعد الفتح) ما كانش بيوصل للشيب. هنا بنعيد القراءة كل مرة تفتح الإدارة.
        try { window.GARAK_CLOUD?.refreshRole?.().then(() => paintRole(gkIsOwner())).catch(() => {}); } catch (e) {}
      }
      document.querySelectorAll(".adm-tab-btn").forEach(x => x.classList.toggle("is-active", x.dataset.atab === activeAdminTab));
      document.getElementById("adm-listings-toolbar")?.classList.toggle("hidden", activeAdminTab !== "listings");
      document.getElementById("adm-table-scroll-hint")?.classList.toggle("hidden", activeAdminTab !== "listings");
      document.getElementById("tbl-listings").classList.toggle("hidden", activeAdminTab !== "listings");
      document.getElementById("panel-notifs").classList.toggle("hidden", activeAdminTab !== "notifs");
      document.getElementById("panel-subs")?.classList.toggle("hidden", activeAdminTab !== "subs");
      document.getElementById("panel-units").classList.toggle("hidden", activeAdminTab !== "units");
      document.getElementById("panel-reviews").classList.toggle("hidden", activeAdminTab !== "reviews");
      document.getElementById("panel-couriers")?.classList.toggle("hidden", activeAdminTab !== "couriers");
      document.getElementById("panel-orders")?.classList.toggle("hidden", activeAdminTab !== "orders");
      document.getElementById("panel-trash")?.classList.toggle("hidden", activeAdminTab !== "trash");
      if (activeAdminTab === "trash") renderAdminTrash();
      if (activeAdminTab === "couriers") renderAdminCouriers();
      if (activeAdminTab === "orders") renderAdminOrders();
      document.getElementById("panel-settings").classList.toggle("hidden", activeAdminTab !== "settings");
      document.getElementById("panel-supervisors")?.classList.toggle("hidden", activeAdminTab !== "supervisors");
      if (activeAdminTab === "supervisors") renderAdminSupervisors();
    }

    // ==== تبويب المشرفين (للمالك فقط) ====
    async function renderAdminSupervisors() {
      const box = document.getElementById("panel-supervisors");
      if (!box) return;
      if (!gkIsOwner()) {
        box.innerHTML = `<p class="text-xs text-zinc-500 text-center py-6 font-bold">الصفحة دي للمالك فقط.</p>`;
        return;
      }
      box.innerHTML = `
        <div class="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5">
          <div>
            <h4 class="font-black text-sm text-zinc-950">إضافة مشرف</h4>
            <p class="text-xs text-zinc-500 font-bold leading-relaxed mt-0.5">المشرف يقدر يقبل ويرفض الطلبات، يتابع التوصيل، ويرد على العملاء وتقييماتهم. الأسعار والأنشطة والمندوبون والإعدادات وإضافة المشرفين تفضل لك.</p>
          </div>
          <div class="flex flex-col sm:flex-row gap-2">
            <input id="sup-email" type="email" dir="ltr" placeholder="بريد المشرف الإلكتروني" class="flex-1 rounded-xl border border-zinc-300 px-3 py-2 text-xs font-bold" aria-label="بريد المشرف">
            <button id="btn-add-sup" type="button" class="px-4 py-2 rounded-xl bg-zinc-950 text-[#FFD100] text-xs font-black whitespace-nowrap">إضافة مشرف</button>
          </div>
          <p class="text-[11px] font-bold text-zinc-500">لازم المشرف يكون عمل حساب في التطبيق بنفس البريد الأول.</p>
        </div>
        <div id="sup-list" class="mt-3 space-y-2"><p class="text-xs text-zinc-400 text-center py-4 font-bold">جارٍ التحميل...</p></div>`;

      const listBox = box.querySelector("#sup-list");
      const paint = async () => {
        const res = await window.GARAK_CLOUD?.listAdmins?.();
        if (!res || !res.ok) {
          listBox.innerHTML = `<p class="text-xs text-red-600 text-center py-4 font-bold">${esc(res?.error || "تعذّر التحميل")}</p>`;
          return;
        }
        const rows = res.rows || [];
        listBox.innerHTML = rows.length
          ? rows.map(r => {
              const isOwnerRow = String(r.role) === "owner";
              return `<div class="flex items-center justify-between gap-2 bg-white border border-zinc-200 rounded-xl px-3 py-2.5">
                <div class="min-w-0">
                  <p class="text-xs font-black text-zinc-950 truncate" dir="ltr" style="text-align:right">${esc(r.email || "—")}</p>
                  <p class="text-[11px] font-bold ${isOwnerRow ? "text-zinc-700" : "text-amber-700"}">${isOwnerRow ? "مالك — صلاحيات كاملة" : "مشرف — تسيير الطلبات والردود"}</p>
                </div>
                ${isOwnerRow ? `<span class="text-[10px] font-black px-2 py-1 rounded-full bg-zinc-950 text-[#FFD100]">مالك</span>`
                  : `<button type="button" data-del-sup="${esc(r.uid)}" data-sup-email="${esc(r.email || "")}" class="text-[11px] font-black px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200">إزالة</button>`}
              </div>`;
            }).join("")
          : `<p class="text-xs text-zinc-400 text-center py-4 font-bold">مفيش مشرفين مضافين بعد.</p>`;
        try { listBox.insertAdjacentHTML("afterbegin", gkDelRow("supervisor", { text: "مشرف مُزال", cls: "px-3 py-2 mb-2" })); gkBindRestore(listBox, () => paint()); } catch (e) {}
        listBox.querySelectorAll("[data-del-sup]").forEach(b => b.onclick = async () => {
          const _okSup = await gkDangerConfirm({ title: "إزالة مشرف", body: "هيفقد الدخول للوحة الإدارة فورًا.", okText: "إزالة المشرف" });
          if (!_okSup) return;
          const _supMail = String(b.dataset.supEmail || "");
          const r = await window.GARAK_CLOUD?.removeSupervisor?.(b.dataset.delSup);
          showToast(r?.ok ? "تمت إزالة المشرف" : ("تعذّر: " + (r?.error || "")));
          if (r?.ok) { if (_supMail) gkDel("supervisor", `تمت إزالة مشرف «${_supMail}»`, { email: _supMail }, () => paint()); paint(); }
        });
      };
      await paint();

      box.querySelector("#btn-add-sup").onclick = async () => {
        const inp = box.querySelector("#sup-email");
        const email = String(inp.value || "").trim();
        if (!email) return showToast("اكتب بريد المشرف");
        const btn = box.querySelector("#btn-add-sup");
        btn.disabled = true; btn.textContent = "جارٍ الإضافة...";
        const r = await window.GARAK_CLOUD?.addSupervisor?.(email);
        btn.disabled = false; btn.textContent = "إضافة مشرف";
        showToast(r?.ok ? "تمت إضافة المشرف ✓" : ("تعذّر: " + (r?.error || "")));
        if (r?.ok) { inp.value = ""; paint(); }
      };
    }

    // Core Navigation & Directory Events
    document.getElementById("brand-home-btn").addEventListener("click", () => switchMode("directory"));
    document.querySelectorAll(".mode-btn, .mob-btn").forEach(b => b.addEventListener("click", () => switchMode(b.dataset.mode)));
    document.getElementById("btn-ai-search").addEventListener("click", () => runAISearch(document.getElementById("ai-search-input").value));
    document.getElementById("ai-search-input").addEventListener("keydown", e => { if (e.key === "Enter") runAISearch(e.target.value); else if (e.key === "Escape") hideSearchSuggest(); });
    let _sugTimer;
    document.getElementById("ai-search-input").addEventListener("input", e => {
      clearTimeout(_sugTimer);
      _sugTimer = setTimeout(() => renderSearchSuggest(e.target.value), 120);
    });
    document.getElementById("ai-search-input").addEventListener("focus", e => renderSearchSuggest(e.target.value));
    document.addEventListener("click", e => {
      if (!e.target.closest("#ai-search-input") && !e.target.closest("#ai-search-suggest") && !e.target.closest("#btn-ai-search")) hideSearchSuggest();
    });
    document.querySelectorAll(".ai-chip").forEach(c => c.addEventListener("click", () => { document.getElementById("ai-search-input").value = c.dataset.prompt; runAISearch(c.dataset.prompt); }));
    document.getElementById("btn-clear-ai").addEventListener("click", () => { document.getElementById("ai-search-input").value = ""; runAISearch(""); });
    document.getElementById("btn-reset-dir-filters").addEventListener("click", () => { selVillage = "all"; selCategory = "الكل"; favsOnly = false; only24hBtn = false; sortMode = "featured"; document.getElementById("dir-sort-select").value = "featured"; document.getElementById("ai-search-input").value = ""; runAISearch(""); });
    document.getElementById("btn-empty-add-biz").addEventListener("click", () => { switchMode("provider"); document.getElementById("prov-tab-register").click(); });
    // v246: صفر نتائج = احتياج حقيقي — نحوّله لطلب «مين عنده؟» بضغطة
    document.getElementById("btn-empty-ask-neighbors")?.addEventListener("click", () => {
      const q = (document.getElementById("ai-search-input")?.value || "").trim();
      switchMode("requests");
      const inp = document.getElementById("req-title");
      if (inp) { if (q) inp.value = q; try { inp.focus({ preventScroll: true }); } catch (e) {} }
      showToast("اكتب طلبك وابعته — أهل البلد والتجار هيشوفوه");
    });
    document.getElementById("btn-cta-register-now").addEventListener("click", () => { switchMode("provider"); document.getElementById("prov-tab-register").click(); });
    document.getElementById("btn-cta-ask-ai").addEventListener("click", openAIConcierge);
    document.getElementById("dir-village-filter").addEventListener("change", e => { selVillage = e.target.value; renderDirectory(); });
    document.getElementById("dir-sort-select").addEventListener("change", e => { sortMode = e.target.value; renderDirectory(); });
    document.getElementById("dir-village-filter").addEventListener("change", e => {
      if (e.target.value && e.target.value !== "all") {
        setUserVillage(e.target.value);
        try { window.dispatchEvent(new Event("garak:village")); } catch (err) {}
      }
    });
    document.getElementById("btn-toggle-24h").addEventListener("click", () => { only24hBtn = !only24hBtn; renderDirectory(); });
    document.getElementById("btn-toggle-favs-only").addEventListener("click", () => { favsOnly = !favsOnly; document.getElementById("btn-toggle-favs-only").classList.toggle("bg-rose-50", favsOnly); renderDirectory(); });
    document.getElementById("btn-share-platform").addEventListener("click", async () => {
      const shareUrl = window.location.origin + window.location.pathname;
      const brand = state.settings.brandName || "جارك";
      const text = (window.GKShare && window.GKShare.app)
        ? window.GKShare.app({ url: shareUrl, brand })
        : [
            `✨ *${brand} | Garak* — دليل جميع قرى مركز أبوحماد • الشرقية`,
            ``,
            `🔎 دوّر على أي محل أو صنايعي`,
            `💬 كلّمهم واتساب مباشرة *بدون عمولة*`,
            `🛵 واطلب التوصيل لحد بابك`,
            ``,
            `🏪 عندك محل أو صنعة؟ ضيفه *مجاناً*`,
            ``,
            `👇 افتح من هنا:`,
            shareUrl
          ].join("\n");
      if (navigator.share) {
        try {
          await navigator.share({ title: `${brand} | Garak — كل خدمات منطقتك`, text });
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
      copyText(text, "تم نسخ رسالة الدعوة مع الرابط ✓");
    });

    // Voice Search (Web Speech API, graceful fallback)
    document.getElementById("btn-voice-search").addEventListener("click", () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { showToast("البحث الصوتي غير مدعوم في هذا المتصفح — اكتب طلبك مباشرة"); return; }
      const btn = document.getElementById("btn-voice-search");
      try {
        const rec = new SR();
        rec.lang = "ar-EG";
        rec.interimResults = false;
        btn.classList.add("voice-active");
        showToast("تكلّم الآن... مثال: صيدلية 24 ساعة");
        rec.onresult = ev => {
          const spoken = ev.results[0][0].transcript;
          document.getElementById("ai-search-input").value = spoken;
          runAISearch(spoken);
        };
        rec.onerror = () => showToast("لم ألتقط الصوت — جرّب الكتابة");
        rec.onend = () => btn.classList.remove("voice-active");
        rec.start();
      } catch (e) { btn.classList.remove("voice-active"); showToast("تعذر تشغيل الميكروفون"); }
    });

    // AI Concierge Modal Events
    document.getElementById("btn-open-ai-concierge-desk").addEventListener("click", openAIConcierge);
    document.getElementById("btn-open-ai-concierge-mob").addEventListener("click", openAIConcierge);
    document.getElementById("btn-close-ai-concierge").addEventListener("click", () => document.getElementById("modal-ai-concierge").classList.add("hidden"));
    document.getElementById("gk-ai-fab")?.addEventListener("click", () => { try { openAIConcierge(); } catch (e) {} });
    document.getElementById("form-ai-chat").addEventListener("submit", e => {
      e.preventDefault();
      const inp = document.getElementById("ai-chat-input");
      sendAIChat(inp.value);
      inp.value = "";
    });
    document.querySelectorAll(".ai-chat-quick").forEach(b => b.addEventListener("click", () => sendAIChat(b.dataset.q)));

    // Detail Modal Events
    document.getElementById("btn-close-detail").addEventListener("click", closeDetailModal);
    document.addEventListener("keydown", e => {
      if (e.key !== "Escape") return;
      // الصورة المكبّرة فوق نافذة التفاصيل، فتُغلق أولاً
      const zoom = document.getElementById("modal-img-zoom");
      if (zoom && !zoom.classList.contains("hidden")) { e.stopImmediatePropagation(); zoom.classList.add("hidden"); return; }
      if (!document.getElementById("modal-detail")?.classList.contains("hidden")) closeDetailModal();
    });
    document.getElementById("modal-detail")?.addEventListener("click", e => { if (e.target.id === "modal-detail") closeDetailModal(); });
    document.getElementById("det-item-search").addEventListener("input", e => {
      detItemFilter = e.target.value;
      const l = state.listings.find(x => x.id === activeDetailId);
      if (l) renderDetailItems(l);
    });
    let _liveAlertTimer = null;
    function showLiveAlert(title, body, btnLabel, onAction) {
      const el = document.getElementById("garak-live-alert");
      if (!el) return;
      document.getElementById("garak-live-alert-title").textContent = title || "";
      document.getElementById("garak-live-alert-body").textContent = body || "";
      const act = document.getElementById("garak-live-alert-act");
      const cls = document.getElementById("garak-live-alert-close");
      if (btnLabel && typeof onAction === "function") {
        act.textContent = btnLabel;
        act.style.display = "inline-flex";
        act.onclick = () => { el.classList.remove("show"); clearTimeout(_liveAlertTimer); onAction(); };
      } else {
        act.style.display = "none";
      }
      cls.onclick = () => { el.classList.remove("show"); clearTimeout(_liveAlertTimer); };
      el.classList.add("show");
      playNotifChime();
      clearTimeout(_liveAlertTimer);
      _liveAlertTimer = setTimeout(() => el.classList.remove("show"), 8000);
    }

    function syncPendingReviewsToNotifs() {
      if (!window.GARAK_CLOUD?.isAdmin) return;
      const seenIds = new Set((state.notifications || []).map(n => n.revId).filter(Boolean));
      let added = 0;
      for (const l of (state.listings || [])) {
        for (const r of (l.reviews || [])) {
          if (r.approved === false && r.id && !seenIds.has(r.id)) {
            state.notifications.unshift({
              id: `rev-${r.id}`,
              revId: r.id,
              listingId: l.id,
              type: "engage",
              title: `تقييم بانتظار الموافقة (${r.stars} ★) على ${l.name}`,
              detail: `${r.author}: ${r.text}`,
              ts: new Date().toISOString(),
              read: false
            });
            seenIds.add(r.id);
            added++;
          }
        }
      }
      if (added > 0) {
        if (state.notifications.length > 80) state.notifications = state.notifications.slice(0, 80);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        updateNotifBadges();
      }
    }
    let _chartJsPromise = null;
    function ensureChartJs() {
      if (window.Chart) return Promise.resolve();
      if (_chartJsPromise) return _chartJsPromise;
      _chartJsPromise = new Promise((resolve, reject) => {
        const sc = document.createElement("script");
        sc.src = "vendor/chart.js";
        sc.async = true;
        sc.onload = () => resolve();
        sc.onerror = () => reject(new Error("chart.js failed to load"));
        document.head.appendChild(sc);
      });
      return _chartJsPromise;
    }

    function refreshGlobalCounters() {
      const totalViews = (state.listings || []).reduce((a, x) => a + (Number(x.views) || 0), 0);
      const totalClicks = (state.listings || []).reduce((a, x) => a + (Number(x.clicks) || 0), 0);
      const hViews = document.getElementById("hero-stat-views");
      if (hViews) hViews.textContent = totalViews.toLocaleString("en-US");
      const aViews = document.getElementById("adm-kpi-views");
      if (aViews) aViews.textContent = totalViews.toLocaleString("en-US");
      const aClicks = document.getElementById("adm-kpi-clicks");
      if (aClicks) aClicks.textContent = totalClicks.toLocaleString("en-US");
    }
    function openCloudLoginForm(msg) {
      closeDetailModal();
      document.getElementById("modal-profile")?.classList.add("hidden");
      const clForm = document.getElementById("cl-form");
      if (clForm) {
        clForm.hidden = false;
        clForm.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => document.getElementById("cl-mail")?.focus(), 250);
      } else {
        document.getElementById("cl-in")?.click();
      }
      if (msg) showToast(msg);
    }
    document.getElementById("form-add-review").addEventListener("submit", async e => {
      e.preventDefault();
      const l = state.listings.find(x => x.id === activeDetailId); if (!l) return;
      const rAuthor = state.profile ? state.profile.name : (window.GARAK_CLOUD?.user?.email?.split("@")[0] || "مستخدم");
      const rStars = Number(document.getElementById("rev-stars").value);
      const rText = document.getElementById("rev-comment").value.trim();
      const rev = { author: rAuthor, stars: rStars, text: rText };
      if (window.GARAK_CLOUD?.enabled) {
        if (!window.GARAK_CLOUD.user) {
          openCloudLoginForm("سجّل دخولك أولاً لإرسال تقييمك");
          return;
        }
        const res = await window.GARAK_CLOUD.addReview(l.id, rev);
        if (!res?.ok) {
          showToast("تعذّر حفظ التقييم: " + (res?.error || "حاول مرة أخرى"));
          return;
        }
        e.target.reset();
        showLiveAlert(
          "تم استلام تقييمك بنجاح",
          `تقييمك (${rStars} ★) على «${l.name}» وصل للإدارة وسيظهر للجميع فور اعتماده.`,
          "حسناً",
          () => {}
        );
        return;
      }
      l.reviews.unshift(rev);
      pushNotification("engage", `تقييم جديد (${rStars} ★) على ${l.name}`, `بواسطة ${rAuthor}: ${rText}`, { listingId: l.id });
      saveState(); e.target.reset(); openDetail(l.id, true);
    });

    // Provider Events
    document.getElementById("btn-copy-ai-promo").addEventListener("click", () => {
      const l = state.listings.find(x => x.id === selectedProvId);
      if (!l) return;
      const promo = `🔥 لأهالي *${l.village}* والقرى المجاورة!\n\n✨ *${l.name}* متاح الآن على منصة *${state.settings.brandName || "جارك"}*\n${l.offer ? `🎁 العرض الحالي: ${l.offer}\n` : ""}📍 العنوان: ${l.address}\n⏰ المواعيد: ${l.hours}\n${l.items.slice(0, 3).map(i => `• ${i.name} — ${i.price}`).join("\n")}\n\n📲 تواصل واتساب أو اتصال مباشرة: ${l.phone}`;
      copyText(promo, "تم نسخ إعلان ذكي جاهز للنشر في جروبات القرية ✓");
    });

    document.getElementById("prov-tab-manage").addEventListener("click", () => {
      document.getElementById("prov-tab-manage").className = "px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-[#FFD100] text-[#0F2342] whitespace-nowrap transition";
      document.getElementById("prov-tab-register").className = "px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black text-white hover:bg-white/10 whitespace-nowrap transition";
      document.getElementById("prov-panel-manage").classList.remove("hidden");
      document.getElementById("prov-panel-register").classList.add("hidden");
      renderProvider();
    });
    document.getElementById("prov-tab-register").addEventListener("click", () => {
      document.getElementById("prov-tab-register").className = "px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-[#FFD100] text-[#0F2342] whitespace-nowrap transition";
      document.getElementById("prov-tab-manage").className = "px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black text-white hover:bg-white/10 whitespace-nowrap transition";
      document.getElementById("prov-panel-register").classList.remove("hidden");
      document.getElementById("prov-panel-manage").classList.add("hidden");
    });
    document.getElementById("prov-listing-select").addEventListener("change", e => { selectedProvId = e.target.value; provPicked = true; renderProvider(); });

    // الخطوات التلاتة («سجّل حسابك / اربط صفحتك / أضف منتجاتك») بقت قابلة للضغط:
    // الخطوة ٣ تفتح إضافة منتج على طول، و٢ توديه لاختيار النشاط، و١ تفتح الدخول.
    function provStepAddProduct() {
      const cloud = window.GARAK_CLOUD;
      if (!cloud || !cloud.enabled || !cloud.user) {
        if (cloud && typeof cloud.openOwnerAuth === "function") cloud.openOwnerAuth({ listingId: selectedProvId || "", linked: true });
        else showToast("سجّل الدخول الأول عشان تضيف منتجاتك");
        return;
      }
      const l = (state.listings || []).find(x => x.id === selectedProvId) || null;
      if (!l) {
        showToast("اختار نشاطك الأول من القائمة");
        const sel = document.getElementById("prov-listing-select");
        if (sel) { sel.scrollIntoView({ behavior: "smooth", block: "center" }); try { sel.focus({ preventScroll: true }); } catch (e) {} }
        return;
      }
      try { switchMode("provider"); } catch (e) {}
      const man = document.getElementById("prov-tab-manage");
      if (man) { try { man.click(); } catch (e) {} }
      setTimeout(() => {
        const form = document.getElementById("form-add-item");
        if (!form) return;
        form.scrollIntoView({ behavior: "smooth", block: "center" });
        const nm = document.getElementById("item-name");
        if (nm) { try { nm.focus({ preventScroll: true }); } catch (e) {} }
        const card = form.closest("div");
        if (card) {
          const old = card.style.boxShadow;
          card.style.boxShadow = "0 0 0 3px #F6B21B";
          setTimeout(() => { card.style.boxShadow = old; }, 1600);
        }
        showToast("اكتب اسم المنتج وسعره واضغط «إضافة لصفحتي»");
      }, 520);
    }
    function wireProvSteps() {
      document.querySelectorAll(".prov-step").forEach(el => {
        el.style.cursor = "pointer";
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        el.setAttribute("title", "اضغط للانتقال للخطوة");
      });
    }
    wireProvSteps();
    document.addEventListener("click", (ev) => {
      const el = ev.target && ev.target.closest ? ev.target.closest(".prov-step") : null;
      if (!el) return;
      const n = Number(el.getAttribute("data-step") || 0);
      if (n === 3) { ev.preventDefault(); provStepAddProduct(); return; }
      if (n === 2) {
        ev.preventDefault();
        const cloud = window.GARAK_CLOUD;
        if (!cloud || !cloud.enabled || !cloud.user) {
          if (cloud && typeof cloud.openOwnerAuth === "function") cloud.openOwnerAuth({ listingId: selectedProvId || "", linked: true });
          return;
        }
        const sel = document.getElementById("prov-listing-select");
        if (sel) { sel.scrollIntoView({ behavior: "smooth", block: "center" }); showToast("اختار النشاط اللي عايز تديره من القائمة"); }
        else showToast("افتح صفحة نشاطك من الدليل واضغط «أنا صاحب الصفحة»");
        return;
      }
      if (n === 1) {
        const cloud = window.GARAK_CLOUD;
        if (!cloud || !cloud.user) {
          ev.preventDefault();
          if (cloud && typeof cloud.openOwnerAuth === "function") cloud.openOwnerAuth({ listingId: selectedProvId || "", linked: true });
        } else showToast("حسابك جاهز ✓");
      }
    }, true);
    document.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      const el = document.activeElement;
      if (el && el.classList && el.classList.contains("prov-step")) { ev.preventDefault(); el.click(); }
    }, true);

    function updateItemPhotoPreview(dataUrl) {
      const wrap = document.getElementById("item-photo-preview-wrap");
      const clr = document.getElementById("btn-clear-item-photo");
      if (dataUrl) {
        wrap.innerHTML = `<img src="${dataUrl}" alt="" class="w-full h-full object-cover">`;
        clr.classList.remove("hidden");
      } else {
        wrap.innerHTML = `<i data-lucide="image-plus" class="w-5 h-5 text-zinc-400"></i>`;
        clr.classList.add("hidden");
        if (window.lucide) lucide.createIcons();
      }
    }

    function resetItemForm() {
      editingItemIdx = null;
      pendingItemPhoto = null;
      document.getElementById("form-add-item").reset();
      document.getElementById("item-form-title").textContent = "إضافة منتج أو خدمة أو عرض";
      document.getElementById("btn-submit-item").textContent = "إضافة لصفحتي";
      document.getElementById("btn-cancel-item-edit").classList.add("hidden");
      updateItemPhotoPreview(null);
    }

    document.getElementById("btn-cancel-item-edit").addEventListener("click", resetItemForm);
    document.getElementById("btn-clear-item-photo").addEventListener("click", () => { pendingItemPhoto = null; updateItemPhotoPreview(null); });

    document.getElementById("item-photo-input").addEventListener("change", e => {
      const f = e.target.files[0]; if (!f) return;
      compressImageFile(f, 520, 0.76, dataUrl => { pendingItemPhoto = dataUrl; updateItemPhotoPreview(dataUrl); showToast("تم تجهيز الصورة وضغطها ✓"); });
      e.target.value = "";
    });

    document.getElementById("prov-cover-input").addEventListener("change", e => {
      const f = e.target.files[0]; if (!f) return;
      const l = state.listings.find(x => x.id === selectedProvId); if (!l) return;
      compressImageFile(f, 720, 0.78, dataUrl => {
        l.image = dataUrl; saveState();
        document.getElementById("prov-cover-preview").src = dataUrl;
        showToast("تم تحديث صورة الغلاف بنجاح ✓");
      });
      e.target.value = "";
    });

    document.getElementById("reg-photo-input").addEventListener("change", e => {
      const f = e.target.files[0]; if (!f) return;
      compressImageFile(f, 720, 0.78, dataUrl => {
        pendingRegPhoto = dataUrl;
        document.getElementById("reg-photo-preview-wrap").innerHTML = `<img src="${dataUrl}" alt="" class="w-full h-full object-cover">`;
        showToast("تم تجهيز صورة النشاط ✓");
      });
      e.target.value = "";
    });

    document.getElementById("form-edit-biz").addEventListener("submit", e => {
      e.preventDefault();
      const l = state.listings.find(x => x.id === selectedProvId); if (!l) return;
      l.phone = document.getElementById("edit-biz-phone").value.trim();
      l.hours = document.getElementById("edit-biz-hours").value.trim();
      l.address = document.getElementById("edit-biz-address").value.trim();
      l.hours_json = readHoursEditor("edit-hours-days", "edit-biz-24h");
      l.open24h = !!(l.hours_json && l.hours_json.is24h === true);
      saveState(); renderProvider(); showToast("تم حفظ تحديثات النشاط ✓");
    });

    document.getElementById("form-add-item").addEventListener("submit", e => {
      e.preventDefault();
      const l = state.listings.find(x => x.id === selectedProvId); if (!l) return;
      const _wasFirstItem = !l.items || l.items.length === 0;
      const itemObj = {
        name: document.getElementById("item-name").value.trim(),
        price: document.getElementById("item-price").value.trim(),
        desc: document.getElementById("item-desc").value.trim(),
        image: pendingItemPhoto || null
      };
      if (editingItemIdx !== null && l.items[editingItemIdx]) {
        l.items[editingItemIdx] = itemObj;
        pushNotification("activity", `تعديل منتج لدى ${l.name}`, `تم تحديث: ${itemObj.name} (${itemObj.price})`, { listingId: l.id });
        showToast("تم حفظ تعديلات المنتج بنجاح ✓");
      } else {
        l.items.push(itemObj);
        pushNotification("activity", `إضافة منتج جديد لدى ${l.name}`, `الصنف: ${itemObj.name} — السعر: ${itemObj.price}`, { listingId: l.id });
        showToast("تمت إضافة المنتج بنجاح ✓");
      }
      resetItemForm(); saveState(); renderProvider();
      if (_wasFirstItem && !editingItemIdx && typeof askEnableNotifications === "function") {
        setTimeout(() => askEnableNotifications("listing"), 700);
      }
    });

    document.getElementById("form-update-deal").addEventListener("submit", async e => {
      e.preventDefault();
      const l = state.listings.find(x => x.id === selectedProvId); if (!l) return;
      const nextOffer = document.getElementById("prov-deal-input").value.trim();
      const prevOffer = String(l.offer || "");
      if (!nextOffer && prevOffer) {
        const okDel = await gkDangerConfirm({ title: "حذف العرض اليومي", body: `عرض «${prevOffer.slice(0, 60)}» هيتشال من صفحتك.`, okText: "حذف العرض" });
        if (!okDel) { document.getElementById("prov-deal-input").value = prevOffer; return; }
        l.offer = "";
        saveState(); renderProvider();
        gkDel("offer", "تم حذف العرض اليومي", { listingId: l.id, offer: prevOffer }, () => renderProvider());
        renderProvider();
        return;
      }
      l.offer = nextOffer;
      if (l.offer) pushNotification("activity", `عرض يومي جديد لدى ${l.name}`, l.offer, { listingId: l.id });
      saveState(); showToast("تم تحديث العرض اليومي ونشره!");
    });

    function bindCustom(selId, inpId) {
      const s = document.getElementById(selId); const i = document.getElementById(inpId);
      s.addEventListener("change", () => { const show = s.value === CUSTOM_VAL; i.classList.toggle("hidden", !show); i.required = show; if (show) i.focus(); });
    }
    bindCustom("reg-cat", "reg-cat-custom");
    bindCustom("reg-village", "reg-village-custom");
    bindCustom("prof-village", "prof-village-custom");

    document.getElementById("form-reg-listing").addEventListener("submit", e => {
      e.preventDefault();
      let cat = document.getElementById("reg-cat").value;
      if (cat === CUSTOM_VAL) { cat = document.getElementById("reg-cat-custom").value.trim() || "خدمات متنوعة"; if (!state.customCategories.includes(cat)) { state.customCategories.push(cat); pushSharedSettings(true); } }
      let vill = document.getElementById("reg-village").value;
      if (vill === CUSTOM_VAL) { vill = document.getElementById("reg-village-custom").value.trim() || "الصوة"; if (!state.customVillages.includes(vill)) { state.customVillages.push(vill); pushSharedSettings(true); } }
      const item = {
        id: `l-${Date.now()}`, name: document.getElementById("reg-name").value.trim(), category: cat, village: vill,
        address: document.getElementById("reg-address").value.trim(), phone: document.getElementById("reg-phone").value.trim(),
        hours: document.getElementById("reg-hours").value.trim() || "يومياً", open24h: document.getElementById("reg-24h").checked, hours_json: readRegHoursJson(),
        verified: false, plan: "مجاني", active: true, views: 1, clicks: 0,
        offer: document.getElementById("reg-offer").value.trim(), image: pendingRegPhoto || catImg(cat), items: [], reviews: []
      };
      item.ownerClaimed = true; item.source = "تسجيل مباشر من المالك";
      state.listings.unshift(item); selectedProvId = item.id; provPicked = true; pendingRegPhoto = null;
      const pNorm = normalizePhone(item.phone);
      if (ownerSession && !ownerSession.isAdmin && ownerSession.phoneNorm === pNorm) {
        ownerSession.listingIds.push(item.id);
      } else {
        ownerSession = { phoneNorm: pNorm, phoneRaw: item.phone, listingIds: [item.id], isAdmin: false };
      }
      document.getElementById("reg-photo-preview-wrap").innerHTML = `<i data-lucide="image-plus" class="w-5 h-5 text-zinc-400"></i>`;
      saveState(); e.target.reset();
      document.getElementById("reg-cat-custom").classList.add("hidden"); document.getElementById("reg-village-custom").classList.add("hidden");
      pushNotification("signup", `تسجيل نشاط جديد: ${item.name}`, `المجال: ${item.category} • القرية: ${item.village} • الهاتف: ${item.phone}`, { listingId: item.id });
      populateDropdowns(); document.getElementById("prov-tab-manage").click();
      showOwnerSuccess(item);
    });

    // Admin Events
    document.querySelectorAll(".adm-tab-btn").forEach(b => b.addEventListener("click", () => {
      activeAdminTab = b.dataset.atab;
      document.querySelectorAll(".adm-tab-btn").forEach(x => {
        x.classList.toggle("is-active", x.dataset.atab === activeAdminTab);
      });
      b.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      renderAdminContent();
    }));
    // v239: تاب «التحليل الذكي» بيتضاف من analytics.js بعد التحميل، فمش بياخد المعالج اللي فوق.
    // من غير الدالة دي كان أي renderAdminContent بيرجّع is-active للتاب القديم ويقفل لوحة التحليل،
    // فالصفحة كانت «ترجع تاني» لتاب طلبات التوصيل في وش المستخدم.
    window.GKSetAdminTab = function (t) {
      if (!t) return;
      activeAdminTab = String(t);
    };
    document.getElementById("adm-charts-details")?.addEventListener("toggle", ev => {
      // v239: نحفظ حالة الفتح عشان ما ترجعش مقفولة بعد أي إعادة رسم
      try { window.__admFoldState = window.__admFoldState || {}; window.__admFoldState.charts = !!ev.target.open; } catch (e) {}
      if (ev.target.open) {
        setTimeout(() => { chartVillages?.resize?.(); chartCats?.resize?.(); }, 80);
      }
    });
    if (window.innerWidth >= 1024) {
      const cd = document.getElementById("adm-charts-details");
      if (cd) cd.open = true;
    }
    document.getElementById("adm-search").addEventListener("input", e => { admSearch = e.target.value; renderAdminContent(); });
    document.querySelectorAll(".adm-sort").forEach(th => th.addEventListener("click", () => {
      const k = th.dataset.key;
      admSort = admSort.key === k ? { key: k, dir: admSort.dir === "asc" ? "desc" : "asc" } : { key: k, dir: "desc" };
      renderAdminContent();
    }));
    document.getElementById("btn-export-csv").addEventListener("click", () => {
      const lines = [["الاسم", "المجال", "القرية", "الهاتف", "الباقة", "مشاهدات", "نقرات"].join(",")];
      state.listings.forEach(l => lines.push([l.name, l.category, l.village, l.phone, l.plan, l.views, l.clicks].map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")));
      const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "garak_directory.csv"; a.click(); URL.revokeObjectURL(url);
      showToast("تم تصدير قاعدة البيانات CSV");
    });
    document.getElementById("btn-backup-json").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "garak_backup.json"; a.click(); URL.revokeObjectURL(url);
      showToast("تم حفظ نسخة احتياطية JSON");
    });
    document.getElementById("input-restore-json").addEventListener("change", e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader(); r.onload = ev => {
        try { const p = JSON.parse(ev.target.result); if (p && Array.isArray(p.listings)) { state = p; saveState(); populateDropdowns(); renderAdmin(); showToast("تمت الاستعادة بنجاح!"); } }
        catch { showToast("ملف JSON غير صالح"); }
      }; r.readAsText(f); e.target.value = "";
    });

    // Profile Events
    const openProf = () => {
      if (state.profile) {
        document.getElementById("prof-name").value = state.profile.name || "";
        document.getElementById("prof-phone").value = state.profile.phone || "";
      }
      document.getElementById("prof-village-custom").classList.add("hidden");
      document.getElementById("modal-profile").classList.remove("hidden");
      const _pLoginBtn = document.getElementById("btn-profile-cloud-login");
      if (_pLoginBtn) {
        _pLoginBtn.parentElement.classList.toggle("hidden", !!(window.GARAK_CLOUD?.user));
        _pLoginBtn.onclick = () => openCloudLoginForm("أدخل بريدك الإلكتروني وكلمة المرور لتسجيل الدخول");
      }
    };
    document.getElementById("btn-open-profile-desk").addEventListener("click", openProf);
    document.getElementById("btn-open-profile-mob").addEventListener("click", openProf);
    document.getElementById("btn-close-profile").addEventListener("click", () => document.getElementById("modal-profile").classList.add("hidden"));
    document.getElementById("form-profile").addEventListener("submit", e => {
      e.preventDefault();
      let v = document.getElementById("prof-village").value;
      if (v === CUSTOM_VAL) { v = document.getElementById("prof-village-custom").value.trim() || "الصوة"; if (!state.customVillages.includes(v)) { state.customVillages.push(v); pushSharedSettings(true); } }
      state.profile = { name: document.getElementById("prof-name").value.trim(), phone: document.getElementById("prof-phone").value.trim(), village: v };
      document.getElementById("profile-label-desk").textContent = `أهلاً، ${state.profile.name.split(" ")[0]}`;
      pushNotification("signup", `تسجيل مستخدم جديد: ${state.profile.name}`, `الهاتف: ${state.profile.phone} • القرية: ${state.profile.village}`);
      if (typeof askEnableNotifications === "function") setTimeout(() => askEnableNotifications("signup"), 500);
      saveState(); populateDropdowns(); document.getElementById("modal-profile").classList.add("hidden"); showToast("تم حفظ بياناتك وإبلاغ الإدارة ✓");
    });

    // Master CMS Events
    document.querySelectorAll(".theme-btn").forEach(b => b.addEventListener("click", () => {
      state.settings.theme = b.dataset.theme;
      saveState(); applySiteSettings(); pushSharedSettings();
      showToast("تم تغيير لون هوية الموقع فوراً ✓");
    }));

    document.getElementById("form-site-settings").addEventListener("submit", e => {
      e.preventDefault();
      state.settings = {
        ...state.settings,
        brandName: document.getElementById("set-brand-name").value.trim() || DEFAULT_SETTINGS.brandName,
        brandSub: document.getElementById("set-brand-sub").value.trim() || DEFAULT_SETTINGS.brandSub,
        heroTitle: document.getElementById("set-hero-title").value.trim() || DEFAULT_SETTINGS.heroTitle,
        bannerText: document.getElementById("set-banner-text").value.trim(),
        showBanner: document.getElementById("set-banner-show").checked,
        priceFeatured: Number(document.getElementById("set-price-featured").value) || 0,
        priceVerified: Number(document.getElementById("set-price-verified").value) || 0,
        ownerWhatsApp: document.getElementById("set-owner-wa").value.trim() || "201126630356",
        ownerEmail: document.getElementById("set-owner-email").value.trim() || "tarek500500@gmail.com",
        notifSound: document.getElementById("set-notif-sound").checked
      };
      saveState(); applySiteSettings(); renderAdmin(); pushSharedSettings();
      showToast("تم حفظ وتطبيق إعدادات الموقع بنجاح ✓");
    });

    document.getElementById("btn-open-reset-cms").addEventListener("click", () => document.getElementById("modal-reset-cms").classList.remove("hidden"));
    document.getElementById("btn-cancel-reset-cms").addEventListener("click", () => document.getElementById("modal-reset-cms").classList.add("hidden"));
    document.getElementById("btn-confirm-reset-cms").addEventListener("click", () => {
      state = createInitialState();
      selectedProvId = state.listings[0] ? state.listings[0].id : null;
      saveState(); applySiteSettings(); populateDropdowns();
      document.getElementById("modal-reset-cms").classList.add("hidden");
      renderAdmin();
      showToast("تمت إعادة ضبط الموقع والبيانات الافتراضية");
    });

    // Dark Mode Toggle
    document.getElementById("btn-toggle-theme").addEventListener("click", () => {
      state.settings.darkMode = !state.settings.darkMode;
      saveState(); applySiteSettings(); if (window.lucide) lucide.createIcons();
      showToast(state.settings.darkMode ? "تم تفعيل الوضع الليلي 🌙" : "تم تفعيل الوضع النهاري ☀️");
    });

    // Notification Center Events
    document.getElementById("btn-open-notifs").addEventListener("click", () => {
      renderNotificationsModal();
      document.getElementById("modal-notifications").classList.remove("hidden");
      // نحدّث طلبات الربط لحظة فتح المركز عشان متبقاش ناقصة لو المركز اتفتح قبل التحديث الدوري
      if (typeof window.garakRefreshPendingClaims === "function") window.garakRefreshPendingClaims();
      if (window.lucide) lucide.createIcons();
    });
    document.getElementById("btn-close-notifs").addEventListener("click", () => document.getElementById("modal-notifications").classList.add("hidden"));
    document.querySelectorAll(".nf-btn").forEach(b => b.addEventListener("click", () => {
      notifFilter = b.dataset.nf;
      document.querySelectorAll(".nf-btn").forEach(x => {
        x.className = x.dataset.nf === notifFilter
          ? "nf-btn px-2.5 py-1 rounded-full text-xs font-black bg-zinc-950 text-[#FFD100]"
          : "nf-btn px-2.5 py-1 rounded-full text-xs font-bold bg-white border border-zinc-200 text-zinc-700";
      });
      renderNotificationsModal();
    }));
    document.getElementById("btn-mark-all-read").addEventListener("click", () => {
      (state.notifications || []).forEach(n => n.read = true);
      saveState(); updateNotifBadges(); renderNotificationsModal();
      showToast("تم تعليم جميع الإشعارات كمقروءة ✓");
    });
    document.getElementById("btn-clear-notifs").addEventListener("click", () => {
      state.notifications = [];
      saveState(); updateNotifBadges(); renderNotificationsModal();
      showToast("تم مسح سجل الإشعارات");
    });
    document.getElementById("btn-enable-browser-notif").addEventListener("click", async () => {
      if (!("Notification" in window)) { showToast("هذا المتصفح لا يدعم إشعارات الهاتف"); return; }
      const p = await Notification.requestPermission();
      if (p === "granted") {
        const wp = await subscribeUserWebPush({ force: true });
        if (wp.ok) showToast("تم تفعيل إشعارات الهاتف بنجاح (حتى والتطبيق مغلق) 🔔");
        else if (wp.reason === "resubscribe_failed") showToast("تعذّر تجديد اشتراك التنبيهات — أعد تحميل الصفحة وجرّب تاني");
        else if (wp.reason === "not_logged_in") showToast("سجّل الدخول أولاً لتصلك إشعارات طلباتك على الهاتف");
        else showToast("تم تفعيل إشعارات المتصفح بنجاح 🔔");
      } else {
        showToast("لم يُسمح بإشعارات المتصفح — التنبيهات الداخلية مفعّلة");
      }
    });
    const runTestNotif = () => {
      pushNotification("signup", "إشعار تجريبي: تسجيل مستخدم جديد", "الاسم: عميل تجريبي • الهاتف: 01000000000 • القرية: الصوة");
      showToast("وصل إشعار تجريبي الآن إلى الجرس! 🔔");
    };
    document.getElementById("btn-test-notif-modal").addEventListener("click", runTestNotif);
    document.getElementById("btn-test-notif-cms").addEventListener("click", runTestNotif);


    document.getElementById("btn-owner-logout").addEventListener("click", () => {
      try { if (window.GARAK_CLOUD?.closeOwnerLink) window.GARAK_CLOUD.closeOwnerLink(); } catch (e) {}
      ownerSession = null;
      
      renderProvider();
      showToast("تم تسجيل الخروج بنجاح");
    });

    document.getElementById("btn-owner-cloud-login").addEventListener("click", () => {
      const f = document.getElementById("cl-form");
      if (!f) return showToast(window.GARAK_CLOUD?.user ? "لا يوجد نشاط مرتبط بحسابك بعد" : "الدخول يحتاج اتصالاً بالإنترنت");
      f.hidden = false; f.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    // === GARAK LIVE PULSE v4 LOGIC ===
    let officialPrices = {};
    let priceBoardIdx = 0;
    let priceBoardTimer = null;
    let priceBoardPaused = false;
    let priceBoardViewAll = false;
    const PRICE_ROTATE_MS = 4800;

    function buildPriceEntries() {
      ensurePulseState();
      const keyMap = { poultry: "chicken" };
      const localByKey = {};
      (state.dailyPrices || []).forEach(p => {
        localByKey[keyMap[p.id] || p.id] = p;
      });
      const seen = new Set();
      const entries = [];
      // 1) Official auto-fetched prices ALWAYS come first and are the primary source
      Object.values(officialPrices).forEach(o => {
        if (!o || o.price === null || o.price === undefined || o.price === "") return;
        const k = o.key || "";
        if (!k || seen.has(k)) return;
        seen.add(k);
        const local = localByKey[k] || null;
        entries.push({ key: k, label: o.label || (local && local.item) || k, official: o, local });
      });
      // 2) Any local items without an official auto-fetched entry
      (state.dailyPrices || []).forEach(p => {
        const k = keyMap[p.id] || p.id;
        if (seen.has(k)) return;
        seen.add(k);
        entries.push({ key: k, label: p.item || k, official: null, local: p });
      });
      return entries;
    }

    function stopPriceBoardTimer() {
      if (priceBoardTimer) { clearInterval(priceBoardTimer); priceBoardTimer = null; }
    }

    function startPriceBoardTimer() {
      stopPriceBoardTimer();
      const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (priceBoardViewAll || priceBoardPaused || reduced) return;
      const entries = buildPriceEntries();
      if (entries.length <= 1) return;
      priceBoardTimer = setInterval(() => {
        if (document.hidden || priceBoardPaused || priceBoardViewAll) return;
        const cur = buildPriceEntries();
        if (cur.length <= 1) return;
        priceBoardIdx = (priceBoardIdx + 1) % cur.length;
        renderPriceBoardSpotlight(cur, true);
      }, PRICE_ROTATE_MS);
    }

    function formatPriceWhen(d, t) {
      if (!d) return "";
      try {
        return new Date(d).toLocaleString("ar-EG", {
          timeZone: "Africa/Cairo",
          day: "numeric",
          month: "long",
          ...(t ? { hour: "numeric", minute: "2-digit" } : {})
        });
      } catch (e) { return ""; }
    }

    function renderPriceBoardSpotlight(entries, animate) {
      const row = document.getElementById("daily-prices-row");
      if (!row || !entries.length) return;
      if (priceBoardIdx >= entries.length) priceBoardIdx = 0;
      if (priceBoardIdx < 0) priceBoardIdx = entries.length - 1;
      const item = entries[priceBoardIdx];
      const o = item.official;
      const l = item.local;
      const hasLocal = l && l.price !== null && l.price !== undefined && l.price !== "";
      const ageHours = d => (Date.now() - new Date(d).getTime()) / 36e5;
      const linkHtml = o && /^https:\/\//.test(o.source_url || "")
        ? `<a href="${esc(o.source_url)}" target="_blank" rel="noopener noreferrer" data-src class="pb-source-link">${esc(o.source)}</a>`
        : (o && o.source ? `<span>${esc(o.source)}</span>` : "");

      let badgeHtml = "";
      let mainPriceHtml = "";
      let metaHtml = "";

      if (o) {
        badgeHtml = `<span class="pb-badge pb-badge-auto"><span class="pb-live-dot"></span>تحديث تلقائي</span>`;
        mainPriceHtml = `<div class="pb-price-line"><span class="pb-price-val">${esc(String(o.price))}</span><span class="pb-price-unit">ج / ${esc(o.unit || "")}</span></div>`;
        const hrs = o.published_at ? ageHours(o.published_at) : null;
        const freshPill = hrs === null ? ""
          : hrs <= 36 ? `<span class="pb-fresh is-today">محدّث اليوم</span>`
          : hrs <= 72 ? `<span class="pb-fresh is-recent">منذ ${Math.max(1, Math.round(hrs / 24))} يوم</span>`
          : `<span class="pb-fresh is-old">منذ ${Math.round(hrs / 24)} يوم</span>`;
        const stale = hrs !== null && hrs > 72 && item.key !== "gas";
        metaHtml = `<div class="pb-meta-line">${linkHtml}${o.published_at ? `<span>• نُشر ${esc(formatPriceWhen(o.published_at, o.has_time))}</span>` : ""}${freshPill}</div>` +
          (stale ? `<p class="pb-stale">تنبيه: يُفضّل التأكد من السعر الحالي مع التاجر</p>` : "");
      } else if (hasLocal) {
        badgeHtml = `<span class="pb-badge pb-badge-local">سعر التاجر</span>`;
        mainPriceHtml = `<div class="pb-price-line"><span class="pb-price-val">${esc(String(l.price))}</span><span class="pb-price-unit">ج / ${esc(l.unit || "")}</span></div>`;
        metaHtml = `<div class="pb-meta-line"><span>${esc(l.source_shop || l.village || "")}</span>${l.updated_at ? `<span>• ${esc(formatPriceWhen(l.updated_at, true))}</span>` : ""}</div>`;
      } else {
        badgeHtml = `<span class="pb-badge pb-badge-wait">بانتظار السعر</span>`;
        mainPriceHtml = `<p class="pb-wait-text">لم يُنشر سعر رسمي لهذه السلعة بعد</p>`;
      }

      const dotsHtml = entries.length > 1
        ? entries.map((_, i) => `<button type="button" class="pb-dot ${i === priceBoardIdx ? "is-active" : ""}" data-pb-dot="${i}" aria-label="عرض السلعة ${i + 1} من ${entries.length}"></button>`).join("")
        : "";

      row.className = "pb-wrap";
      row.innerHTML = `
        <div class="pb-card ${priceBoardPaused ? "is-paused" : ""}" data-price-id="${esc(l ? l.id : item.key)}">
          ${entries.length > 1 ? `<div class="pb-progress-track"><div class="pb-progress-bar" style="animation-duration:${PRICE_ROTATE_MS}ms"></div></div>` : ""}
          <div class="pb-slide ${animate ? "pb-slide-right" : ""}">
            <div class="pb-card-top">
              <p class="pb-item-name">${esc(item.label)}</p>
              ${badgeHtml}
            </div>
            ${mainPriceHtml}
            ${metaHtml}
          </div>
          ${entries.length > 1 ? `
          <div class="pb-controls">
            <div class="pb-nav-group">
              <button type="button" class="pb-nav-btn" data-pb-prev aria-label="السلعة السابقة">›</button>
              <button type="button" class="pb-nav-btn" data-pb-next aria-label="السلعة التالية">‹</button>
              <span class="pb-counter">${priceBoardIdx + 1} / ${entries.length}</span>
            </div>
            <div class="pb-dots">${dotsHtml}</div>
            <button type="button" class="pb-pause-btn" data-pb-toggle aria-label="${priceBoardPaused ? "تشغيل التبديل التلقائي" : "إيقاف التبديل التلقائي"}">${priceBoardPaused ? "تشغيل" : "إيقاف"}</button>
          </div>` : ""}
        </div>`;

      const card = row.querySelector(".pb-card");
      row.querySelectorAll("[data-src]").forEach(x => x.addEventListener("click", e => e.stopPropagation()));
      row.querySelector("[data-pb-prev]")?.addEventListener("click", e => {
        e.stopPropagation();
        const cur = buildPriceEntries();
        priceBoardIdx = (priceBoardIdx - 1 + cur.length) % cur.length;
        renderPriceBoardSpotlight(cur, true);
        startPriceBoardTimer();
      });
      row.querySelector("[data-pb-next]")?.addEventListener("click", e => {
        e.stopPropagation();
        const cur = buildPriceEntries();
        priceBoardIdx = (priceBoardIdx + 1) % cur.length;
        renderPriceBoardSpotlight(cur, true);
        startPriceBoardTimer();
      });
      row.querySelectorAll("[data-pb-dot]").forEach(btn => {
        btn.addEventListener("click", e => {
          e.stopPropagation();
          const cur = buildPriceEntries();
          priceBoardIdx = Number(btn.dataset.pbDot) || 0;
          renderPriceBoardSpotlight(cur, true);
          startPriceBoardTimer();
        });
      });
      row.querySelector("[data-pb-toggle]")?.addEventListener("click", e => {
        e.stopPropagation();
        priceBoardPaused = !priceBoardPaused;
        renderPriceBoardSpotlight(buildPriceEntries(), false);
        startPriceBoardTimer();
      });
      if (card) {
        let touchX = null;
        card.addEventListener("touchstart", e => {
          touchX = e.touches && e.touches[0] ? e.touches[0].clientX : null;
          card.classList.add("is-paused");
          stopPriceBoardTimer();
        }, { passive: true });
        card.addEventListener("touchend", e => {
          const endX = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : null;
          if (touchX !== null && endX !== null && Math.abs(endX - touchX) > 40) {
            const cur = buildPriceEntries();
            // In RTL, swipe left moves to next? Keep intuitive directional step
            priceBoardIdx = endX < touchX ? (priceBoardIdx + 1) % cur.length : (priceBoardIdx - 1 + cur.length) % cur.length;
            renderPriceBoardSpotlight(cur, true);
          } else if (!priceBoardPaused) {
            card.classList.remove("is-paused");
          }
          touchX = null;
          startPriceBoardTimer();
        }, { passive: true });
        card.addEventListener("mouseenter", () => { if (!priceBoardPaused) { card.classList.add("is-paused"); stopPriceBoardTimer(); } });
        card.addEventListener("mouseleave", () => { if (!priceBoardPaused) { card.classList.remove("is-paused"); startPriceBoardTimer(); } });
        card.addEventListener("click", () => {
          const id = card.dataset.priceId;
          if (id) openPriceModal(id);
        });
      }
    }

    function renderDailyPrices() {
      const row = document.getElementById("daily-prices-row");
      if (!row) return;
      const modeBtn = document.getElementById("btn-prices-mode");
      if (modeBtn) modeBtn.innerHTML = `<span>${priceBoardViewAll ? "لوحة متحركة" : "عرض الكل"}</span>`;
      const entries = buildPriceEntries();
      if (!entries.length) {
        stopPriceBoardTimer();
        row.innerHTML = `<p class="text-xs text-zinc-500">لا توجد أسعار متاحة حالياً.</p>`;
        return;
      }
      if (!priceBoardViewAll) {
        renderPriceBoardSpotlight(entries, false);
        startPriceBoardTimer();
        return;
      }
      stopPriceBoardTimer();
      row.className = "flex gap-2.5 overflow-x-auto no-scrollbar pb-1";
      row.innerHTML = entries.map(item => {
        const o = item.official;
        const l = item.local;
        const hasLocal = l && l.price !== null && l.price !== undefined && l.price !== "";
        const link = o && /^https:\/\//.test(o.source_url || "") ? `<a href="${esc(o.source_url)}" target="_blank" rel="noopener noreferrer" data-src class="underline font-bold">${esc(o.source)}</a>` : "";
        const localSnippet = hasLocal
          ? `<div class="mt-1.5 pt-1.5 border-t border-amber-200/80 bg-amber-50/70 rounded-lg px-2 py-1">
               <span class="pb-badge pb-badge-local">سعر التاجر المحلي</span>
               <p class="font-black text-xs text-zinc-900 mt-0.5">${esc(String(l.price))} ج/${esc(l.unit || "")}</p>
               <p class="text-[10.5px] text-zinc-600 truncate">${esc(l.source_shop || l.village || "")}</p>
             </div>`
          : "";
        const body = o
          ? `<div class="flex items-center justify-between gap-1"><span class="pb-badge pb-badge-auto"><span class="pb-live-dot"></span>تحديث تلقائي</span></div>
             <p class="font-black text-base text-emerald-700">${esc(String(o.price))} <span class="text-xs">ج/${esc(o.unit || "")}</span></p>
             <p class="text-[11px] text-zinc-600">${link}</p>
             <p class="text-[11px] text-zinc-500">نُشر ${esc(formatPriceWhen(o.published_at, o.has_time))}</p>${localSnippet}`
          : hasLocal
          ? `<div class="flex items-center justify-between gap-1"><span class="pb-badge pb-badge-local">سعر التاجر المحلي</span></div>
             <p class="font-black text-base text-emerald-700">${esc(String(l.price))} <span class="text-xs">ج/${esc(l.unit || "")}</span></p>
             <p class="text-[11px] text-zinc-600 truncate">${esc(l.source_shop || l.village || "")}</p>
             <p class="text-[11px] text-zinc-500">${esc(formatPriceWhen(l.updated_at, true))}</p>`
          : `<p class="text-xs font-bold text-amber-700">بانتظار السعر</p>`;
        return `
          <div class="price-tile shrink-0 rounded-2xl border ${o ? 'border-emerald-200 bg-emerald-50/40' : 'border-zinc-200 bg-zinc-50'} p-3 space-y-1 cursor-pointer hover:border-amber-400 transition" data-price-id="${esc(l ? l.id : item.key)}">
            <p class="font-black text-xs text-zinc-900 truncate">${esc(item.label)}</p>${body}
          </div>`;
      }).join("");
      row.querySelectorAll("[data-src]").forEach(x => x.addEventListener("click", e => e.stopPropagation()));
      row.querySelectorAll("[data-price-id]").forEach(el => {
        el.onclick = () => openPriceModal(el.dataset.priceId);
      });
    }

    document.getElementById("btn-prices-mode")?.addEventListener("click", () => {
      priceBoardViewAll = !priceBoardViewAll;
      renderDailyPrices();
    });

    function openPriceModal(preselectId) {
      const modal = document.getElementById("modal-price");
      if (!modal) return;
      const pv = document.getElementById("pr-village");
      if (pv && !pv.options.length) {
        pv.innerHTML = getAllVillages().map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("");
      }
      if (preselectId) {
        const sel = document.getElementById("pr-item");
        for (const opt of sel.options) {
          if (opt.value.startsWith(preselectId + "|")) { sel.value = opt.value; break; }
        }
      }
      const prSel = document.getElementById("pr-item");
      const prWrap = document.getElementById("pr-custom-wrap");
      if (prSel && prWrap && !prSel.dataset.customBound) {
        prSel.dataset.customBound = "1";
        prSel.addEventListener("change", () => {
          prWrap.classList.toggle("hidden", !prSel.value.startsWith("__custom__"));
        });
      }
      if (prSel && prWrap) prWrap.classList.toggle("hidden", !prSel.value.startsWith("__custom__"));
      modal.classList.remove("hidden");
    }

    function updateOpenRequestsBadge() {
      ensurePulseState();
      const openCount = state.requests.filter(r => r.status !== "closed").length;
      const badge = document.getElementById("open-requests-badge");
      if (badge) {
        badge.textContent = openCount;
        badge.classList.toggle("hidden", openCount === 0);
      }
    }

    function renderRequests() {
      try { gkGuardRender(document.getElementById("requests-list")); } catch (e) {}
      ensurePulseState();
      const rc = document.getElementById("req-category");
      const rv = document.getElementById("req-village");
      if (rc && !rc.options.length) rc.innerHTML = getAllCategories().map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
      if (rv && !rv.options.length) rv.innerHTML = getAllVillages().map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("");
      try { updateReqMatchHint(); } catch (e) {}

      const openReqs = state.requests.filter(r => r.status !== "closed").sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
      document.getElementById("requests-list-count").textContent = `${openReqs.length} طلب مفتوح`;
      document.getElementById("requests-empty").classList.toggle("hidden", openReqs.length > 0);
      const list = document.getElementById("requests-list");
      list.innerHTML = openReqs.map(r => {
        const cleanPh = cleanDigits(r.phone);
        const waMsg = `أهلاً يا ${r.author_name || ''}، شفت طلبك على منصة جارك بخصوص: "${r.title}" — أنا جاهز أساعدك.`;
        const waHref = supportsWhatsApp(r.phone) ? waLink(r.phone, waMsg) : "";
        return `
          <div class="bg-white rounded-2xl border border-zinc-200 p-4 shadow-sm space-y-2.5 flex flex-col justify-between">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2 text-xs font-black">
                <span class="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full">${esc(r.village)} • ${esc(r.category)}</span>
                <span class="text-zinc-400">${esc(timeAgoAr(r.created_at))}</span>
              </div>
              <p class="font-black text-sm text-zinc-950 leading-snug">${esc(r.title)}</p>
              ${r.note ? `<p class="text-xs text-zinc-600">${esc(r.note)}</p>` : ''}
              <p class="text-xs text-zinc-500">الطالب: <b>${esc(r.author_name || "من أهل البلد")}</b></p>
               ${(() => { const ms = listingsForRequest(r); return ms.length ? `<div class="flex flex-wrap items-center gap-1.5"><span class="text-[11px] font-black text-emerald-700">✓ ${ms.length} نشاط يقدّم الخدمة</span>${ms.slice(0, 3).map(m => `<button type="button" class="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800" data-open-match="${esc(m.id)}">${esc(m.name)}</button>`).join("")}</div>` : ""; })()}
            </div>
            <div class="flex flex-wrap gap-2 pt-2 border-t border-zinc-100">
              ${waHref ? `<a href="${esc(waHref)}" target="_blank" rel="noopener noreferrer" class="flex-1 text-center px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition">رد على واتساب</a>` : ''}
              ${cleanPh ? `<a href="tel:${esc(telLink(cleanPh))}" class="px-3 py-2 rounded-xl bg-[#0F2342] text-[#F6B21B] text-xs font-black">اتصال</a>` : ''}
              ${(window.GARAK_CLOUD?.isAdmin || (window.GARAK_CLOUD?.user?.id && r.owner === window.GARAK_CLOUD.user.id)) ? `<button type="button" data-close-req="${esc(r.id)}" class="px-2.5 py-2 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-xs font-bold text-zinc-600">تم ✓</button>` : ''}
            </div>
          </div>
        `;
      }).join("");
      list.querySelectorAll("[data-close-req]").forEach(btn => {
        btn.onclick = async () => {
          const id = btn.dataset.closeReq;
          if (!window.confirm("هل تم تنفيذ هذا الطلب وتريد إغلاقه؟")) return;
          if (window.GARAK_CLOUD?.enabled && window.GARAK_CLOUD?.closeRequest) {
            const res = await window.GARAK_CLOUD.closeRequest(id);
            if (!res?.ok) {
              showToast("تعذّر إغلاق الطلب: " + (res?.error || "متاح لصاحب الطلب أو المشرف فقط"));
              return;
            }
          }
          const r = state.requests.find(x => x.id === id);
          if (r) r.status = "closed";
          saveState();
          renderRequests();
          updateOpenRequestsBadge();
          showToast("تم إغلاق الطلب كمنفّذ");
        };
      });
      if (window.lucide) lucide.createIcons();
    }


    // ================= DELIVERY & COURIERS ENGINE (v19) =================
    let couriersData = (() => { try { const r = JSON.parse(localStorage.getItem("garak_couriers_cache_v1") || "[]"); return Array.isArray(r) ? r : []; } catch (_) { return []; } })();
    let courierReviewsData = (() => { try { const r = JSON.parse(localStorage.getItem("garak_crevs_cache_v1") || "[]"); return Array.isArray(r) ? r : []; } catch (_) { return []; } })();
    function cacheDeliveryLocal() {
      try {
        localStorage.setItem("garak_couriers_cache_v1", JSON.stringify(couriersData || []));
        localStorage.setItem("garak_crevs_cache_v1", JSON.stringify(courierReviewsData || []));
      } catch (_) {}
    }
    let deliveryOrdersData = [];
    const ORDER_STATUS_AR = {
      new: { label: "طلب جديد", cls: "bg-blue-50 text-blue-800 border-blue-200" },
      accepted: { label: "تم القبول", cls: "bg-amber-50 text-amber-900 border-amber-200" },
      on_the_way: { label: "في الطريق", cls: "bg-purple-50 text-purple-800 border-purple-200" },
      delivered: { label: "تم التسليم ✓", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
      cancelled: { label: "ملغي", cls: "bg-red-50 text-red-700 border-red-200" }
    };

    function renderDeliveryView() {
      try { gkGuardRender(document.getElementById("my-delivery-orders-list")); } catch (e) {}
      const grid = document.getElementById("couriers-grid");
      const badge = document.getElementById("couriers-online-badge");
      const sel = document.getElementById("deliv-courier-select");
      if (!grid) return;

      const approved = [...(couriersData || [])]
        .filter(c => c.approved)
        .sort((a, b) => (Number(!!b.is_available) - Number(!!a.is_available)) || (Number(!!b.id_verified) - Number(!!a.id_verified)) || (Number(b.plan === "مميز") - Number(a.plan === "مميز")) || (Number(b.rating_avg || 0) - Number(a.rating_avg || 0)));
      const availCount = approved.filter(c => c.is_available).length;
      if (badge) badge.textContent = `${availCount} متاح الآن`;

      if (sel) {
        const curVal = sel.value;
        sel.innerHTML = `<option value="">أقرب مندوب متاح (تنسيق عبر الإدارة)</option>` +
          approved.map(c => {
            const done = Number(c.completed_orders) || 0;
            const rAvg = Number(c.rating_avg) || 0;
            const rCnt = Number(c.rating_count) || 0;
            const vBadge = (c.id_verified && done >= 10 && rAvg >= 4.5) ? "🛡️ موثوق" : (c.id_verified ? "✓ موثّق" : "جديد");
            const parts = [c.vehicle, c.village, vBadge];
            if (rCnt > 0 || rAvg > 0) parts.push(`★ ${rAvg.toFixed(1)}`);
            if (done > 0) parts.push(`${done} طلب`);
            parts.push(c.is_available ? "متاح الآن" : "غير متاح");
            return `<option value="${esc(c.id)}">${esc(c.name)} — ${parts.map(p => esc(p)).join(" • ")}</option>`;
          }).join("");
        if (curVal) sel.value = curVal;
        const renderCourPreview = () => {
          const prev = document.getElementById("deliv-courier-preview");
          if (!prev) return;
          const c = approved.find(x => x.id === sel.value);
          if (!c) { prev.classList.add("hidden"); prev.innerHTML = ""; return; }
          const done = Number(c.completed_orders) || 0;
          const rAvg = Number(c.rating_avg) || 0;
          const rCnt = Number(c.rating_count) || 0;
          const trust = (c.id_verified && done >= 10 && rAvg >= 4.5)
            ? '<span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-black">🛡️ موثوق</span>'
            : (c.id_verified
              ? '<span class="px-2 py-0.5 rounded-full bg-blue-600 text-white font-black">✓ موثّق</span>'
              : '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-black">⚠ جديد — عاين الطلب</span>');
          prev.classList.remove("hidden");
          prev.innerHTML = `<div class="flex items-center justify-between gap-2 flex-wrap"><strong class="text-zinc-950">${esc(c.name)} • ${esc(c.vehicle)}</strong>${trust}</div>
            <div class="flex items-center gap-2 flex-wrap text-zinc-700 font-bold">
              <span>📍 ${esc(c.village || "")}</span>
              ${rCnt > 0 ? `<span class="text-amber-600">★ ${rAvg.toFixed(1)} (${rCnt})</span>` : '<span class="text-zinc-500">لا توجد تقييمات بعد</span>'}
              ${done > 0 ? `<span class="text-emerald-700">✓ ${done} طلب منجز</span>` : ''}
              ${c.rate_note ? `<span>💰 ${esc(c.rate_note)}</span>` : ''}
            </div>`;
        };
        sel.onchange = renderCourPreview;
        renderCourPreview();
      }

      const myUid = window.GARAK_CLOUD?.user?.id || null;
      const isAdm = !!window.GARAK_CLOUD?.isAdmin;

      const _df = window._delivCourFilter || "all";
      const visibleCouriers = approved.filter(c => {
        if (_df === "avail") return !!c.is_available;
        if (_df === "verified") return !!c.id_verified;
        if (_df !== "all") return String(c.vehicle || "").trim() === _df;
        return true;
      });
      if (!visibleCouriers.length) {
        grid.innerHTML = `<div class="col-span-full bg-white border border-dashed border-zinc-300 rounded-2xl p-6 text-center space-y-2">
          <p class="font-black text-sm text-zinc-800">لا يوجد مندوبون معتمدون بعد</p>
          <p class="text-xs text-zinc-500">يمكنك إرسال طلب التوصيل في النموذج بالأسفل وسيتم التنسيق عبر الإدارة، أو سجّل كمندوب لتكون الأول!</p>
        </div>`;
      } else {
        grid.innerHTML = visibleCouriers.map(c => {
          const canToggle = isAdm || (myUid && c.owner === myUid);
          const wa = waLink(c.phone, (window.GKShare && window.GKShare.courierRequest)
            ? window.GKShare.courierRequest(c, { brand: state.settings.brandName })
            : `مرحباً ${c.name}، أريد طلب توصيل عبر منصة جارك`);
          const adminWa = state.settings?.ownerWhatsApp || "201126630356";
          const reportWa = waLink(adminWa, (window.GKShare && window.GKShare.courierReport)
            ? window.GKShare.courierReport(c)
            : `⚠️ بلاغ/ملاحظة عن مندوب توصيل في جارك:\nالاسم: ${c.name}\nالمعرّف: ${c.id}\nالسبب: `);
          const done = Number(c.completed_orders) || 0;
          const rAvg = Number(c.rating_avg) || 0;
          const rCnt = Number(c.rating_count) || 0;
          const trustBadge = (c.id_verified && done >= 10 && rAvg >= 4.5)
            ? '<span class="gk-cour-trust is-gold">🛡️ موثوق</span>'
            : c.id_verified
              ? '<span class="gk-cour-trust is-blue">✓ موثّق بالمعاينة</span>'
              : '<span class="gk-cour-trust is-amber">⚠ جديد — عاين الطلب</span>';
          return `<details class="gk-cour-card ${c.plan === 'مميز' ? 'is-featured' : ''}" style="padding:0;overflow:hidden">
            <summary class="gk-cour-head" style="list-style:none;cursor:pointer;-webkit-tap-highlight-color:transparent">
              <div class="gk-cour-id">
                <h4 class="gk-cour-name">${esc(c.name)}</h4>
                <div class="gk-cour-badges">
                  ${c.plan === 'مميز' ? '<span class="gk-cour-trust is-star">⭐ مميز</span>' : ''}
                  ${trustBadge}
                  ${rCnt > 0 ? `<span class="gk-cour-trust is-rating">★ ${rAvg.toFixed(1)}</span>` : ''}
                </div>
              </div>
              <span class="gk-cour-status ${c.is_available ? 'is-on' : 'is-off'}">${c.is_available ? '<span class="gk-live-dot"></span> متاح الآن' : 'غير متاح'}</span>
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#64748B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:0 0 auto"><path d="m6 9 6 6 6-6"/></svg>
            </summary>
            <div class="gk-cour-body" style="display:flex;flex-direction:column;gap:9px">
            <div class="gk-cour-meta">
              <span class="gk-cour-chip">🛵 ${esc(c.vehicle)} • ${esc(c.village)}</span>
              ${c.service_area ? `<span class="gk-cour-chip">📍 ${esc(c.service_area)}</span>` : ''}
              ${c.rate_note ? `<span class="gk-cour-chip is-rate">💰 ${esc(c.rate_note)}</span>` : ''}
              ${rCnt > 0 ? `<span class="gk-cour-chip is-rating">★ ${rAvg.toFixed(1)} (${rCnt})</span>` : ''}
              ${done > 0 ? `<span class="gk-cour-chip is-done">✓ ${done === 1 ? 'توصيلة واحدة منجزة' : (done === 2 ? 'توصيلتان منجزتان' : (done <= 10 ? done + ' توصيلات منجزة' : done + ' توصيلة منجزة'))}</span>` : ''}
            </div>
            ${(() => {
              const cRevs = (typeof courierReviewsData !== "undefined" ? courierReviewsData : []).filter(r => r.courier_id === c.id && r.approved);
              if (!cRevs.length) return '';
              return `<details class="mt-1 rounded-xl border border-amber-200/80 bg-amber-50/60 px-2.5 py-1.5 text-xs">
                <summary class="cursor-pointer font-black text-amber-950 select-none">💬 آراء العملاء (${cRevs.length})</summary>
                <div class="mt-1.5 space-y-1.5">${cRevs.slice(0, 5).map(r => `<div class="rounded-lg bg-white/90 border border-amber-100 px-2.5 py-1.5"><div class="flex items-center justify-between gap-2"><strong class="text-zinc-900">${esc(r.author || "عميل")}</strong><span class="text-amber-500">${"★".repeat(Number(r.stars) || 0)}</span></div>${r.text ? `<p class="text-zinc-600 mt-0.5 leading-relaxed">${esc(r.text)}</p>` : ''}</div>`).join("")}</div>
              </details>`;
            })()}
            <div class="gk-cour-actions-primary">
              ${wa ? `<a href="${esc(wa)}" target="_blank" rel="noopener noreferrer" class="gk-cbtn gk-cbtn-wa">واتساب</a>` : ''}
              <a href="tel:${esc(telLink(c.phone))}" class="gk-cbtn gk-cbtn-call">اتصال</a>
            </div>
            <div class="gk-cour-actions-secondary">
              <button type="button" data-pick-courier="${esc(c.id)}" class="gk-cbtn gk-cbtn-sub">اطلب منه</button>
              <button type="button" data-rate-courier="${esc(c.id)}" data-rate-name="${esc(c.name)}" class="gk-cbtn gk-cbtn-rate">⭐ قيّم</button>
              ${reportWa ? `<a href="${esc(reportWa)}" target="_blank" rel="noopener noreferrer" class="gk-cbtn gk-cbtn-rep">⚠ إبلاغ</a>` : ''}
            </div>
            ${canToggle ? `<div class="gk-cour-owner"><button type="button" data-toggle-avail="${esc(c.id)}" data-cur="${c.is_available ? '1' : '0'}" class="gk-cbtn gk-cbtn-toggle ${c.is_available ? 'is-busy' : 'is-free'}">${c.is_available ? 'تغيير إلى غير متاح' : '✓ أنا متاح الآن للتوصيل'}</button></div>` : ''}
            </div>
          </details>`;
        }).join("");

        grid.querySelectorAll("[data-pick-courier]").forEach(btn => {
          btn.onclick = () => {
            if (sel) sel.value = btn.dataset.pickCourier;
            if (typeof window.setDeliverySubTab === "function") window.setDeliverySubTab("order");
          };
        });
        grid.querySelectorAll("[data-rate-courier]").forEach(btn => {
          btn.onclick = () => {
            const c = window.GARAK_CLOUD;
            const o = (Array.isArray(deliveryOrdersData) ? deliveryOrdersData : []).find(x =>
              x.courier_id === btn.dataset.rateCourier
              && x.status === "delivered"
              && x.owner === c?.user?.id
              && !(Array.isArray(courierReviewsData) ? courierReviewsData : []).some(r => r.order_id === x.id)
            );
            if (c?.enabled && c.user && !c.isAdmin && !o) {
              return showToast("التقييم متاح بعد طلب تم تسليمه مع هذا المندوب");
            }
            openCourierReviewModal(btn.dataset.rateCourier, btn.dataset.rateName, o?.id || "");
          };
        });
        grid.querySelectorAll("[data-toggle-avail]").forEach(btn => {
          btn.onclick = async () => {
            const nextVal = btn.dataset.cur !== "1";
            const res = await window.GARAK_CLOUD?.toggleCourierAvail?.(btn.dataset.toggleAvail, nextVal);
            if (!res?.ok) { showToast("تعذّر تحديث الحالة: " + (res?.error || "")); return; }
            const c = couriersData.find(x => x.id === btn.dataset.toggleAvail);
            if (c) c.is_available = nextVal;
            renderDeliveryView();
            if (typeof renderLiveTicker === "function") renderLiveTicker();
            showToast(nextVal ? "أصبحت متاحاً الآن للتوصيل 🟢" : "تم تحديث حالتك إلى غير متاح");
          };
        });
      }

      // My Delivery Orders
      const myWrap = document.getElementById("my-delivery-orders-wrap");
      const myList = document.getElementById("my-delivery-orders-list");
      if (myWrap && myList) {
        const myUid = window.GARAK_CLOUD?.user?.id || "";
        const _isAdmOrd = !!window.GARAK_CLOUD?.isAdmin;
        // v229: «طلباتي» تعرض طلبات المستخدم نفسه بس (كعميل أو كمندوب مسند له) — الأدمن بيشوف الكل
        const _myOrders = _isAdmOrd ? deliveryOrdersData : deliveryOrdersData.filter(o =>
          (myUid && o.owner === myUid) ||
          (o.courier_id && (couriersData || []).some(c => c.id === o.courier_id && c.owner === myUid))
        );
        if (_myOrders.length) {
          myWrap.classList.remove("hidden");
          myList.innerHTML = _myOrders.map(o => {
            const st = ORDER_STATUS_AR[o.status] || ORDER_STATUS_AR.new;
            const assigned = o.courier_id ? (couriersData || []).find(c => c.id === o.courier_id) : null;
            const isAssignedCourier = !!(assigned && myUid && assigned.owner === myUid);
            const isOrderOwner = !!(myUid && o.owner === myUid);
            const isClosed = ["delivered", "cancelled"].includes(o.status);
            const pinActive = isOrderOwner && o.delivery_pin && !isClosed;
            const adminWa = state.settings?.ownerWhatsApp || "201126630356";
            const repOrd = waLink(adminWa, (window.GKShare && window.GKShare.orderReport)
              ? window.GKShare.orderReport(o)
              : `⚠️ بلاغ عن طلب توصيل:\nمن: ${o.pickup_place} إلى: ${o.dropoff_area}\nرقم الطلب: ${o.id}\nالمشكلة: `);
            const custWa = o.customer_phone ? waLink(o.customer_phone, (window.GKShare && window.GKShare.orderGreeting)
              ? window.GKShare.orderGreeting(o, { brand: state.settings.brandName })
              : `أهلاً ${o.customer_name || ""}، أنا مندوب جارك بخصوص طلب التوصيل من ${o.pickup_place} إلى ${o.dropoff_area}`) : "";

            const courierPanelHtml = (isAssignedCourier && !isClosed) ? `
              <div class="rounded-2xl bg-zinc-50/90 border border-zinc-200 p-3 space-y-2.5" style="border-inline-start:3px solid #047857;">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span class="font-black text-zinc-900">🛵 لوحة المندوب — طلب مُسند إليك</span>
                  ${custWa ? `<a href="${esc(custWa)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-black">واتساب العميل</a>` : ''}
                </div>
                <p class="text-zinc-700 font-bold">العميل: ${esc(o.customer_name || "")} • <span dir="ltr">${esc(o.customer_phone || "")}</span></p>
                <div class="flex items-center gap-2 flex-wrap">
                  ${o.status === "new" ? `<button type="button" data-cour-step="${esc(o.id)}" data-cour-next="accepted" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-black">✓ قبول الطلب</button>` : ''}
                  ${o.status === "accepted" ? `<button type="button" data-cour-step="${esc(o.id)}" data-cour-next="on_the_way" class="px-3 py-1.5 rounded-xl bg-[#0F2342] text-white font-black">🛵 في الطريق الآن</button>` : ''}
                </div>
                ${(o.status === "accepted" || o.status === "on_the_way") ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding-top:10px;border-top:1px solid #E4E4E7;width:100%;box-sizing:border-box;">
                  <input type="text" inputmode="numeric" maxlength="4" placeholder="0000" data-pin-input="${esc(o.id)}" aria-label="كود الاستلام السري من العميل" dir="ltr" style="flex:0 0 108px;width:108px;max-width:100%;height:42px;box-sizing:border-box;border-radius:12px;border:1.5px solid #A1A1AA;background:#ffffff;color:#0f2342;padding:0 10px;text-align:center;font-weight:900;font-size:16px;letter-spacing:0.22em;">
                  <button type="button" data-pin-confirm="${esc(o.id)}" style="flex:1 1 150px;min-width:0;height:42px;border-radius:12px;border:0;background:#047857;color:#ffffff;font-weight:900;font-size:12.5px;padding:0 12px;cursor:pointer;white-space:nowrap;box-shadow:0 2px 6px rgba(4,120,87,.22);">✓ تأكيد التسليم بالكود</button>
                </div>` : `<p class="text-[11px] font-bold text-emerald-800/80">اقبل الطلب الأول، وبعدها يظهر كود التسليم.</p>`}
              </div>` : '';

            return `<div class="bg-white rounded-2xl border ${isAssignedCourier ? 'border-emerald-300' : 'border-zinc-200'} p-3.5 text-xs space-y-2">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <strong class="text-zinc-950">${esc(o.pickup_place)} ← ${esc(o.dropoff_area)}</strong>
                <span class="px-2 py-0.5 rounded-full border font-black ${st.cls}">${st.label}</span>
              </div>
              <p class="text-zinc-600">${esc(o.items_text)}</p>
              ${courierPanelHtml}
              ${pinActive ? `<div class="flex items-center justify-between gap-2 rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5"><span class="font-bold text-blue-900">🔐 كود الاستلام السري (أعطه للمندوب عند استلام الطلب فقط):</span><span class="font-black text-base text-blue-950 tracking-widest" dir="ltr">${esc(o.delivery_pin)}</span></div>` : ((isOrderOwner && !isClosed) ? `<button type="button" data-show-pin="${esc(o.id)}" class="w-full text-center rounded-xl bg-blue-50 border border-blue-200 text-blue-900 font-black py-1.5 px-3 text-xs">🔐 إظهار كود الاستلام السري الخاص بك</button>` : '')}
              <div class="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-zinc-100">
                <span class="text-zinc-400 font-bold">${new Date(o.created_at).toLocaleString("ar-EG", { dateStyle: "short", timeStyle: "short" })} • الدفع عند الاستلام</span>
                <div class="flex items-center gap-1.5">
                  ${(assigned && isOrderOwner && o.status === "delivered") ? `<button type="button" data-ord-rate="${esc(assigned.id)}" data-ord-rate-name="${esc(assigned.name)}" data-ord-id="${esc(o.id)}" class="px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-black">⭐ قيّم المندوب</button>` : ''}
                  ${repOrd ? `<a href="${esc(repOrd)}" target="_blank" rel="noopener noreferrer" class="px-2 py-1 rounded-lg bg-red-50 border border-red-200 text-red-700 font-black">⚠ إبلاغ</a>` : ''}
                </div>
              </div>
            </div>`;
          }).join("");
          myList.querySelectorAll("[data-ord-rate]").forEach(btn => {
            btn.onclick = () => openCourierReviewModal(btn.dataset.ordRate, btn.dataset.ordRateName, btn.dataset.ordId);
          });
          myList.querySelectorAll("[data-cour-step]").forEach(btn => {
            btn.onclick = async () => {
              const oid = btn.dataset.courStep;
              const nextSt = btn.dataset.courNext;
              btn.disabled = true;
              const res = await window.GARAK_CLOUD?.updateOrderStatus?.(oid, nextSt);
              btn.disabled = false;
              if (!res?.ok) { showToast("تعذّر تحديث الحالة: " + (res?.error || "")); return; }
              const ord = deliveryOrdersData.find(x => x.id === oid);
              if (ord) ord.status = nextSt;
              renderDeliveryView();
              if (typeof renderAdminOrders === "function") renderAdminOrders();
              showToast(nextSt === "accepted" ? "تم قبول الطلب ✓" : "تم تحديث الحالة: في الطريق 🛵");
            };
          });
          myList.querySelectorAll("[data-pin-confirm]").forEach(btn => {
            btn.onclick = async () => {
              const oid = btn.dataset.pinConfirm;
              const inp = myList.querySelector(`[data-pin-input="${CSS.escape(oid)}"]`);
              const pin = (inp?.value || "").replace(/\D/g, "").trim();
              if (pin.length !== 4) { showToast("أدخل كود الاستلام المكوّن من 4 أرقام من العميل"); inp?.focus(); return; }
              btn.disabled = true;
              btn.textContent = "جاري التحقق...";
              const res = await window.GARAK_CLOUD?.confirmDeliveryWithPin?.(oid, pin);
              if (!res?.ok) {
                btn.disabled = false;
                btn.textContent = "✓ تأكيد التسليم بالكود";
                showToast(res?.error || "كود الاستلام غير صحيح");
                return;
              }
              const ord = deliveryOrdersData.find(x => x.id === oid);
              if (ord) ord.status = "delivered";
              renderDeliveryView();
              if (typeof renderAdminOrders === "function") renderAdminOrders();
              showToast("تم تأكيد التسليم بنجاح بالكود السري ✓🎉");
            };
          });
        } else {
          myWrap.classList.add("hidden");
        }
      }
      if (window.lucide) lucide.createIcons();
    }

    function renderAdminCouriers() {
      const box = document.getElementById("panel-couriers");
      if (!box) return;
      if (typeof updateAdmBadges === "function") updateAdmBadges();
      if (!couriersData.length) {
        box.innerHTML = `<p class="text-xs text-zinc-400 text-center py-6">لا يوجد مندوبون مسجلون بعد.</p>`;
        return;
      }
      // المندوب الموقوف له عمود suspended؛ لو العمود لسه مش موجود في القاعدة نرجع للسلوك القديم
      const HAS_SUSP = couriersData.some(c => Object.prototype.hasOwnProperty.call(c, "suspended"));
      const isSusp = (c) => HAS_SUSP && c.suspended === true;
      const pendList = couriersData.filter(c => !c.approved && !isSusp(c));
      const apprList = couriersData.filter(c => c.approved && !isSusp(c));
      const suspList = couriersData.filter(c => isSusp(c));
      const availNow = apprList.filter(c => c.is_available).length;

      const courCard = (c, state) => {
        const badge = state === "pending"
          ? '<span class="px-2 py-0.5 rounded-full text-xs font-black" style="background:#fde68a;color:#451a03">بانتظار الموافقة</span>'
          : state === "approved"
            ? '<span class="px-2 py-0.5 rounded-full text-xs font-black" style="background:#d1fae5;color:#065f46">معتمد</span>'
            : '<span class="px-2 py-0.5 rounded-full text-xs font-black" style="background:#fee2e2;color:#991b1b">موقوف مؤقتاً</span>';
        const _own = gkIsOwner();
        const mainBtn = !_own ? "" : state === "approved"
          ? `<button type="button" data-adm-cour-suspend="${esc(c.id)}" class="adm-cour-btn adm-cour-btn-suspend">إيقاف مؤقت</button>`
          : `<button type="button" data-adm-cour-approve="${esc(c.id)}" class="adm-cour-btn adm-cour-btn-approve">✓ ${state === "suspended" ? "إعادة الاعتماد" : "اعتماد"}</button>`;
        return `
        <div class="adm-cour-card ${state === "pending" ? "is-pending" : ""} text-xs">
          <div class="flex flex-col gap-1">
            <div class="flex items-center gap-1.5 flex-wrap">
              <strong class="text-zinc-950 text-sm">${esc(c.name)}</strong>
              <span class="text-zinc-500 font-bold">(${esc(c.vehicle)} • ${esc(c.village)})</span>
              ${badge}
              ${c.is_available && state !== "suspended" ? '<span class="px-2 py-0.5 rounded-full font-black" style="background:#d1fae5;color:#065f46">متاح الآن</span>' : ''}
              ${c.id_verified ? '<span class="px-2 py-0.5 rounded-full font-black" style="background:#dbeafe;color:#1e3a8a">✓ موثّق</span>' : ''}
              ${c.plan === 'مميز' ? `<span class="px-2 py-0.5 rounded-full font-black inline-flex items-center gap-1" style="background:#fef3c7;color:#78350f">${admIco("star", 11)} مميز</span>` : ''}
              ${Number(c.rating_count) > 0 ? `<span class="font-black text-amber-600">★ ${Number(c.rating_avg).toFixed(1)} (${c.rating_count})</span>` : ''}
            </div>
            <p class="text-zinc-600 font-bold" dir="ltr" style="text-align:right">${esc(String(c.phone||"").replace(/[^\d+]/g,""))} ${c.service_area ? '• ' + esc(c.service_area) : ''}</p>
          </div>
          <div class="adm-cour-actions">
            ${mainBtn}
            ${_own ? `<button type="button" data-adm-cour-verify="${esc(c.id)}" data-cur="${c.id_verified ? '1' : '0'}" class="adm-cour-btn adm-cour-btn-verify ${c.id_verified ? 'is-on' : ''}">${c.id_verified ? 'إلغاء التوثيق' : 'توثيق بالمعاينة ✓'}</button>
            <button type="button" data-adm-cour-plan="${esc(c.id)}" data-cur="${esc(c.plan)}" class="adm-cour-btn adm-cour-btn-plan">${c.plan === 'مميز' ? 'تحويل لمجاني' : `ترقية لمميز ${admIco("star", 11)}`}</button>
            <button type="button" data-adm-cour-del="${esc(c.id)}" class="adm-cour-btn adm-cour-btn-del">${admIco("trash", 13)} حذف</button>` : `<span class="text-[11px] font-bold text-zinc-500">اعتماد وتعديل المندوبين عند المالك</span>`}
          </div>
        </div>`;
      };
      const bodyOf = (list, state, emptyTxt) => list.length
        ? `<div class="space-y-2">${list.map(c => courCard(c, state)).join("")}</div>`
        : `<p class="text-xs text-zinc-400 text-center py-3">${emptyTxt}</p>`;

      const pendingCrevs = (courierReviewsData || []).filter(r => !r.approved);
      const crevsHtml = pendingCrevs.length ? `
        <button type="button" id="btn-jump-pending-crevs" class="w-full mb-2.5 p-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-xs font-black flex items-center justify-between gap-2">
          <span class="inline-flex items-center gap-1">${admIco("star", 13)}يوجد (${pendingCrevs.length}) تقييم مندوب بانتظار المراجعة</span>
          <span class="underline">فتح التقييمات ←</span>
        </button>` : "";

      box.innerHTML = crevsHtml
        + admAccHtml({ key: "cour-pending", icon: "courier", title: "بانتظار الموافقة", count: pendList.length, tone: "amber", open: true, body: bodyOf(pendList, "pending", "لا يوجد مندوبون بانتظار الموافقة.") })
        + admAccHtml({ key: "cour-approved", icon: "courier", title: "مندوبون معتمدون", count: apprList.length, tone: "muted", open: false, hint: `متاح الآن ${availNow}`, body: bodyOf(apprList, "approved", "لا يوجد مندوبون معتمدون بعد.") })
        + admAccHtml({ key: "cour-suspended", icon: "courier", title: "موقوفون مؤقتاً", count: suspList.length, tone: "red", open: false, body: bodyOf(suspList, "suspended", "لا يوجد مندوبون موقوفون.") });
      box.innerHTML = gkDelRow("courier", { text: "مندوب محذوف", cls: "px-3 py-2 mb-2" }) + box.innerHTML;
      bindAdmAcc(box);
      gkBindRestore(box, () => renderAdminCouriers());

      document.getElementById("btn-jump-pending-crevs")?.addEventListener("click", () => {
        document.querySelector('.adm-tab-btn[data-atab="reviews"]')?.click();
      });

      box.querySelectorAll("[data-adm-cour-approve]").forEach(b => b.onclick = async () => {
        const patch = HAS_SUSP ? { approved: true, suspended: false } : { approved: true };
        const res = await window.GARAK_CLOUD?.updateCourier?.(b.dataset.admCourApprove, patch);
        if (!res?.ok) return showToast("تعذّر الاعتماد: " + (res?.error || ""));
        const c = couriersData.find(x => x.id === b.dataset.admCourApprove);
        if (c) { c.approved = true; if (HAS_SUSP) c.suspended = false; }
        renderAdminCouriers(); renderDeliveryView(); showToast("تم اعتماد المندوب بنجاح ✓");
      });
      box.querySelectorAll("[data-adm-cour-suspend]").forEach(b => b.onclick = async () => {
        const patch = HAS_SUSP ? { approved: false, suspended: true, is_available: false } : { approved: false, is_available: false };
        const res = await window.GARAK_CLOUD?.updateCourier?.(b.dataset.admCourSuspend, patch);
        if (!res?.ok) return showToast("تعذّر الإيقاف: " + (res?.error || ""));
        const c = couriersData.find(x => x.id === b.dataset.admCourSuspend);
        if (c) { c.approved = false; c.is_available = false; if (HAS_SUSP) c.suspended = true; }
        renderAdminCouriers(); renderDeliveryView(); showToast("تم إيقاف المندوب مؤقتاً وحجب بيانات العملاء عنه ✓");
      });
      box.querySelectorAll("[data-adm-cour-verify]").forEach(b => b.onclick = async () => {
        const nextVal = b.dataset.cur !== "1";
        const res = await window.GARAK_CLOUD?.updateCourier?.(b.dataset.admCourVerify, { id_verified: nextVal });
        if (!res?.ok) return showToast("تعذّر التحديث: " + (res?.error || "يرجى المحاولة لاحقاً"));
        const c = couriersData.find(x => x.id === b.dataset.admCourVerify);
        if (c) c.id_verified = nextVal;
        renderAdminCouriers(); renderDeliveryView(); showToast(nextVal ? "تم توثيق المندوب بالمعاينة ✓" : "تم إلغاء شارة التوثيق");
      });
      box.querySelectorAll("[data-adm-cour-plan]").forEach(b => b.onclick = async () => {
        const nextPlan = b.dataset.cur === "مميز" ? "مجاني" : "مميز";
        const res = await window.GARAK_CLOUD?.updateCourier?.(b.dataset.admCourPlan, { plan: nextPlan });
        if (!res?.ok) return showToast("تعذّر تحديث الباقة: " + (res?.error || ""));
        const c = couriersData.find(x => x.id === b.dataset.admCourPlan);
        if (c) c.plan = nextPlan;
        renderAdminCouriers(); renderDeliveryView(); showToast(`تم تغيير باقة المندوب إلى ${nextPlan}`);
      });
      box.querySelectorAll("[data-adm-cour-del]").forEach(b => b.onclick = async () => {
        const target = couriersData.find(x => x.id === b.dataset.admCourDel);
        const _okCour = await gkDangerConfirm({ title: "حذف مندوب", body: `«${target?.name || ""}» هيتشال نهائيًا.`, okText: "حذف المندوب" });
        if (!_okCour) return;
        const snap = target ? JSON.parse(JSON.stringify(target)) : null;
        const res = await window.GARAK_CLOUD?.deleteCourier?.(b.dataset.admCourDel);
        if (!res?.ok) return showToast("تعذّر الحذف: " + (res?.error || ""));
        couriersData = couriersData.filter(x => x.id !== b.dataset.admCourDel);
        renderAdminCouriers(); renderDeliveryView(); if (typeof updateNotifBadges === "function") updateNotifBadges();
        gkDel("courier", `تم حذف المندوب «${snap ? snap.name : ""}»`, snap, () => { renderAdminCouriers(); renderDeliveryView(); });
        renderAdminCouriers();
      });
    }

    // ===== v249: قسم «المحذوفات» — كل حاجة اتحذفت بتفضل هنا وترجع في أي وقت =====
    var GK_KIND_AR = { listing: "نشاط", item: "منتج", offer: "عرض يومي", review: "تقييم نشاط", courierReview: "تقييم مندوب", category: "مجال", village: "قرية", courier: "مندوب", order: "طلب توصيل", orders: "طلبات ملغاة", ownerLink: "رابط مالك", owner: "ربط مالك", supervisor: "مشرف", found: "مشاركة لقيناها" };
    function renderAdminTrash() {
      const box = document.getElementById("panel-trash");
      if (!box) return;
      const rows = gkTrashList();
      const badge = document.getElementById("adm-trash-count");
      if (badge) { badge.textContent = String(rows.length); badge.classList.toggle("hidden", !rows.length); }
      if (!rows.length) {
        box.innerHTML = `<p class="text-xs text-zinc-400 text-center py-6 font-bold">مفيش حاجة محذوفة. أي حذف بيظهر هنا وتقدر ترجّعه في أي وقت.</p>`;
        return;
      }
      const fmt = (t) => { try { const d = new Date(t); return d.toLocaleDateString("ar-EG", { day: "2-digit", month: "2-digit" }) + " • " + d.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; } };
      box.innerHTML = `<p class="text-[11px] font-bold text-zinc-500 mb-1">كل اللي اتحذف بيتخزن هنا على الجهاز ده — «تراجع» بيرجّعه زي ما كان، و«حذف نهائي» بيشيله خلاص.</p>`
        + rows.map(e => `<div class="p-3 rounded-xl border border-zinc-200 bg-white text-xs flex items-center justify-between gap-2 flex-wrap" data-gk-trash="${esc(e.tid)}">
            <div class="min-w-0" style="flex:1 1 160px">
              <p class="font-black text-zinc-900 truncate">${esc(String(e.label || "").replace(/^تم حذف\s*/, ""))}</p>
              <p class="text-[10.5px] font-bold text-zinc-500">${esc(GK_KIND_AR[e.kind] || e.kind)} • ${esc(fmt(e.ts))}</p>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button type="button" data-gk-restore="${esc(e.tid)}" style="${GK_TRASH_BTN}">تراجع</button>
              <button type="button" data-gk-purge="${esc(e.tid)}" style="${GK_PURGE_BTN}">حذف نهائي</button>
            </div>
          </div>`).join("");
      gkBindRestore(box, () => renderAdminTrash());
    }
    window.renderAdminTrash = renderAdminTrash;

    function renderAdminOrders() {
      const box = document.getElementById("panel-orders");
      if (!box) return;
      if (typeof updateAdmBadges === "function") updateAdmBadges();
      const _ordPh = gkDelRow("order", { text: "طلب محذوف", cls: "px-3 py-2 mb-2" }) + gkDelRow("orders", { text: "طلبات محذوفة", cls: "px-3 py-2 mb-2" });
      if (!deliveryOrdersData.length) {
        box.innerHTML = _ordPh + `<p class="text-xs text-zinc-400 text-center py-6">لا توجد طلبات توصيل بعد.</p>`;
        gkBindRestore(box, () => renderAdminOrders());
        return;
      }
      const byStatus = (...st) => deliveryOrdersData.filter(o => st.includes(o.status));
      const cancelledCount = byStatus("cancelled").length;
      const approvedCouriers = (couriersData || []).filter(c => c.approved);

      const orderCard = (o) => {
        const st = ORDER_STATUS_AR[o.status] || ORDER_STATUS_AR.new;
        const assigned = (couriersData || []).find(c => c.id === o.courier_id);
        return `<div class="p-3.5 rounded-2xl border border-zinc-200 bg-white text-xs space-y-2.5 shadow-sm">
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0">
              <strong class="text-zinc-950 block">${esc(o.pickup_place)} ← ${esc(o.dropoff_area)}</strong>
              <p class="text-zinc-600 mt-0.5">${esc(o.customer_name)} • <span dir="ltr">${esc(o.customer_phone)}</span></p>
              <p class="text-zinc-800 mt-0.5 font-semibold">${esc(o.items_text)}</p>
              <p class="text-zinc-500 mt-0.5 font-bold">المندوب: ${assigned ? esc(assigned.name) + ' (' + esc(assigned.vehicle) + ')' : 'لم يُسند بعد'}</p>
            </div>
            <span class="px-2 py-0.5 rounded-full border font-black shrink-0 ${st.cls}">${st.label}</span>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100">
            <select data-ord-status="${esc(o.id)}" class="w-full rounded-xl border border-zinc-300 px-2.5 py-1.5 text-xs font-bold bg-zinc-50">
              ${Object.entries(ORDER_STATUS_AR).map(([k, v]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${v.label}</option>`).join("")}
            </select>
            <select data-ord-courier="${esc(o.id)}" class="w-full rounded-xl border border-zinc-300 px-2.5 py-1.5 text-xs font-bold bg-white">
              <option value="">إسناد لمندوب...</option>
              ${approvedCouriers.map(c => `<option value="${esc(c.id)}" ${o.courier_id === c.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.vehicle)})</option>`).join("")}
            </select>
          </div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <a href="${esc(waLink(o.customer_phone, (window.GKShare && window.GKShare.orderCustomer) ? window.GKShare.orderCustomer(o, { brand: state.settings.brandName, courierName: assigned ? assigned.name : "" }) : 'مرحباً بخصوص طلب التوصيل الخاص بك من جارك'))}" target="_blank" rel="noopener noreferrer" class="flex-1 text-center px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white font-black whitespace-nowrap">واتساب العميل</a>
            ${assigned ? `<a href="${esc(waLink(assigned.phone, (window.GKShare && window.GKShare.orderCourier) ? window.GKShare.orderCourier(o, { brand: state.settings.brandName }) : `🛵 طلب توصيل جديد:
من: ${o.pickup_place}
إلى: ${o.dropoff_area}
الطلب: ${o.items_text}
العميل: ${o.customer_name} (${o.customer_phone})`))}" target="_blank" rel="noopener noreferrer" class="flex-1 text-center px-2.5 py-1.5 rounded-xl bg-[#0F2342] text-[#F6B21B] font-black whitespace-nowrap">واتساب المندوب</a>` : ''}
            <button type="button" data-ord-del="${esc(o.id)}" class="px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-black whitespace-nowrap inline-flex items-center gap-1">${admIco("trash", 12)} حذف</button>
          </div>
        </div>`;
      };
      const bodyOf = (list, emptyTxt) => list.length
        ? `<div class="space-y-2.5">${list.map(orderCard).join("")}</div>`
        : `<p class="text-xs text-zinc-400 text-center py-3">${emptyTxt}</p>`;

      const cancelTools = cancelledCount ? `<button type="button" id="btn-del-cancelled-orders" class="w-full mb-2 px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-[11px] font-black inline-flex items-center justify-center gap-1">${admIco("trash", 12)} حذف كل الملغي (${cancelledCount})</button>` : "";

      // v3.5.21: العنوان لازم يوصف الحقيقة — مش «بانتظار مندوب» ومندوب مسند بالفعل
      const acceptedList = byStatus("accepted");
      const acceptedNoCourier = acceptedList.filter(o => !o.courier_id).length;
      const acceptedTitle = !acceptedList.length
        ? "تم القبول"
        : acceptedNoCourier === 0
          ? "تم القبول — مندوب مسند"
          : acceptedNoCourier === acceptedList.length
            ? "تم القبول — بانتظار مندوب"
            : `تم القبول — ${acceptedNoCourier} بانتظار مندوب`;
      box.innerHTML = admAccHtml({ key: "ord-new", icon: "zap", title: "طلبات جديدة", count: byStatus("new").length, tone: "amber", open: true, body: bodyOf(byStatus("new"), "لا توجد طلبات جديدة.") })
        + admAccHtml({ key: "ord-accepted", icon: "courier", title: acceptedTitle, count: acceptedList.length, tone: "amber", open: false, body: bodyOf(acceptedList, "لا توجد طلبات مقبولة.") })
        + admAccHtml({ key: "ord-way", icon: "courier", title: "في الطريق", count: byStatus("on_the_way").length, tone: "amber", open: false, body: bodyOf(byStatus("on_the_way"), "لا توجد طلبات في الطريق.") })
        + admAccHtml({ key: "ord-done", icon: "star", title: "تم التسليم", count: byStatus("delivered").length, tone: "muted", open: false, body: bodyOf(byStatus("delivered"), "لا توجد طلبات مسلّمة.") })
        + admAccHtml({ key: "ord-cancel", icon: "trash", title: "ملغي", count: cancelledCount, tone: "red", open: false, body: cancelTools + bodyOf(byStatus("cancelled"), "لا توجد طلبات ملغاة.") });
      box.innerHTML = gkDelRow("order", { text: "طلب محذوف", cls: "px-3 py-2 mb-2" }) + gkDelRow("orders", { text: "طلبات محذوفة", cls: "px-3 py-2 mb-2" }) + box.innerHTML;
      bindAdmAcc(box);
      gkBindRestore(box, () => renderAdminOrders());

      document.getElementById("btn-del-cancelled-orders")?.addEventListener("click", async () => {
        const _okCancelled = await gkDangerConfirm({ title: "حذف الطلبات الملغاة", body: `${cancelledCount} طلب ملغي هيتشالوا نهائيًا.`, okText: "حذف الكل" });
        if (!_okCancelled) return;
        const cancelledSnap = deliveryOrdersData.filter(o => o.status === "cancelled").map(o => JSON.parse(JSON.stringify(o)));
        const res = await window.GARAK_CLOUD?.deleteCancelledOrders?.();
        if (!res?.ok) return showToast("تعذّر الحذف: " + (res?.error || ""));
        deliveryOrdersData = deliveryOrdersData.filter(o => o.status !== "cancelled");
        renderAdminOrders(); renderDeliveryView(); if (typeof updateNotifBadges === "function") updateNotifBadges();
        gkDel("orders", `تم حذف ${cancelledCount} طلب ملغي`, { items: cancelledSnap }, () => { renderAdminOrders(); renderDeliveryView(); });
        renderAdminOrders();
      });
      box.querySelectorAll("[data-ord-del]").forEach(btn => btn.onclick = async () => {
        const oid = btn.dataset.ordDel;
        const _okOrder = await gkDangerConfirm({ title: "حذف طلب توصيل", body: "الطلب هيتشال نهائيًا من السجل.", okText: "حذف الطلب" });
        if (!_okOrder) return;
        const snapO = deliveryOrdersData.find(o => o.id === oid);
        const snapOCopy = snapO ? JSON.parse(JSON.stringify(snapO)) : null;
        const res = await window.GARAK_CLOUD?.deleteDeliveryOrder?.(oid);
        if (!res?.ok) return showToast("تعذّر الحذف: " + (res?.error || ""));
        deliveryOrdersData = deliveryOrdersData.filter(o => o.id !== oid);
        renderAdminOrders(); renderDeliveryView(); if (typeof updateNotifBadges === "function") updateNotifBadges();
        gkDel("order", `تم حذف طلب «${snapOCopy ? (snapOCopy.customer_name || snapOCopy.id) : ""}»`, snapOCopy, () => { renderAdminOrders(); renderDeliveryView(); });
        renderAdminOrders();
      });
      box.querySelectorAll("[data-ord-status]").forEach(sel => sel.onchange = async () => {
        const res = await window.GARAK_CLOUD?.updateOrderStatus?.(sel.dataset.ordStatus, sel.value);
        if (!res?.ok) return showToast("تعذّر تحديث الحالة: " + (res?.error || ""));
        const o = deliveryOrdersData.find(x => x.id === sel.dataset.ordStatus);
        if (o) o.status = sel.value;
        renderAdminOrders(); renderDeliveryView(); showToast("تم تحديث حالة الطلب ✓");
      });
      box.querySelectorAll("[data-ord-courier]").forEach(sel => sel.onchange = async () => {
        const cid = sel.value || null;
        const res = await window.GARAK_CLOUD?.assignOrderCourier?.(sel.dataset.ordCourier, cid);
        if (!res?.ok) return showToast("تعذّر إسناد المندوب: " + (res?.error || ""));
        const o = deliveryOrdersData.find(x => x.id === sel.dataset.ordCourier);
        if (o) o.courier_id = cid;
        renderAdminOrders(); renderDeliveryView(); showToast(cid ? "تم إسناد الطلب للمندوب ✓" : "تم إلغاء إسناد المندوب");
      });
    }

    function openCourierReviewModal(courierId, courierName, orderId) {
      if (window.GARAK_CLOUD?.enabled && !window.GARAK_CLOUD.user) {
        openCloudLoginForm("سجّل دخولك أولاً لتقييم مندوب التوصيل");
        return;
      }
      document.getElementById("crev-courier-id").value = courierId || "";
      document.getElementById("crev-order-id").value = orderId || "";
      document.getElementById("crev-courier-name").textContent = courierName || "";
      document.getElementById("modal-courier-review")?.classList.remove("hidden");
    }
    document.getElementById("btn-close-crev")?.addEventListener("click", () => document.getElementById("modal-courier-review")?.classList.add("hidden"));
    document.getElementById("modal-courier-review")?.addEventListener("click", e => {
      if (e.target.id === "modal-courier-review") e.target.classList.add("hidden");
    });
    document.getElementById("form-courier-review")?.addEventListener("submit", async e => {
      e.preventDefault();
      const rec = {
        id: "crev-" + Date.now(),
        courier_id: document.getElementById("crev-courier-id").value,
        order_id: document.getElementById("crev-order-id").value || null,
        author: document.getElementById("crev-author").value.trim(),
        stars: Number(document.getElementById("crev-stars").value) || 5,
        text: document.getElementById("crev-text").value.trim(),
        approved: false,
        created_at: new Date().toISOString()
      };
      const res = await window.GARAK_CLOUD?.addCourierReview?.(rec);
      if (!res?.ok) return showToast("تعذّر إرسال التقييم: " + (res?.error || "يرجى المحاولة لاحقاً"));
      courierReviewsData.unshift(rec);
      e.target.reset();
      document.getElementById("modal-courier-review")?.classList.add("hidden");
      showLiveAlert("شكراً لتقييمك!", "تم استلام تقييمك للمندوب وسيُعرض بعد مراجعة الإدارة ✓", "حسناً", () => {});
    });

    document.getElementById("btn-deliv-tab-order")?.addEventListener("click", () => {
      document.getElementById("form-delivery-order")?.classList.remove("hidden");
      document.getElementById("form-register-courier")?.classList.add("hidden");
      document.getElementById("form-delivery-order")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    document.getElementById("btn-deliv-tab-courier")?.addEventListener("click", () => {
      document.getElementById("form-register-courier")?.classList.remove("hidden");
      document.getElementById("form-delivery-order")?.classList.add("hidden");
      document.getElementById("form-register-courier")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    document.getElementById("form-delivery-order")?.addEventListener("submit", async e => {
      e.preventDefault();
      if (window.GARAK_CLOUD?.enabled && !window.GARAK_CLOUD.user) {
        openCloudLoginForm("سجّل دخولك أولاً لإرسال طلب توصيل محفوظ");
        return;
      }
      const courierId = document.getElementById("deliv-courier-select").value || null;
      const listingId = document.getElementById("deliv-listing-id").value || null;
      const linkedListing = listingId ? (state.listings || []).find(l => l.id === listingId) : null;
      const rec = {
        id: "ord-" + Date.now(),
        listing_id: listingId,
        listing_name: linkedListing ? String(linkedListing.name || "").slice(0, 120) : "",
        pickup_place: document.getElementById("deliv-pickup").value.trim(),
        dropoff_area: document.getElementById("deliv-dropoff").value.trim(),
        customer_name: document.getElementById("deliv-cust-name").value.trim(),
        customer_phone: document.getElementById("deliv-cust-phone").value.trim(),
        items_text: document.getElementById("deliv-items").value.trim(),
        courier_id: courierId,
        status: "new",
        created_at: new Date().toISOString()
      };
      if (!isEgyptianMobile(rec.customer_phone)) {
        showToast("رقم تليفون العميل مش صح — اكتب موبايل مصري ١١ رقم يبدأ بـ 010 أو 011 أو 012 أو 015");
        const ph = document.getElementById("deliv-cust-phone");
        if (ph) { ph.focus(); ph.classList.add("ring-2", "ring-red-400"); setTimeout(() => ph.classList.remove("ring-2", "ring-red-400"), 2500); }
        return;
      }
      if (window.GARAK_CLOUD?.addDeliveryOrder) {
        const res = await window.GARAK_CLOUD.addDeliveryOrder(rec);
        if (!res?.ok) { showToast("تعذّر حفظ الطلب: " + (res?.error || "يرجى المحاولة لاحقاً")); return; }
        if (res.delivery_pin) rec.delivery_pin = res.delivery_pin;
      }
      deliveryOrdersData.unshift(rec);
      const chosen = couriersData.find(c => c.id === courierId);
      const targetWa = chosen ? chosen.phone : (state.settings?.ownerWhatsApp || "201126630356");
      const msg = (window.GKShare && window.GKShare.orderCourier)
        ? window.GKShare.orderCourier(rec, { brand: state.settings?.brandName })
        : `🛵 طلب توصيل جديد عبر جارك\n📍 من: ${rec.pickup_place}\n🏠 إلى: ${rec.dropoff_area}\n📦 الطلب: ${rec.items_text}\n👤 العميل: ${rec.customer_name} (${rec.customer_phone})\n💵 الدفع عند الاستلام`;
      e.target.reset();
      document.getElementById("deliv-listing-id").value = "";
      renderDeliveryView();
      const href = waLink(targetWa, msg);
      if (href) {
        const oldBar = document.getElementById("deliv-wa-bar");
        if (oldBar) oldBar.remove();
        const formEl = document.getElementById("form-delivery-order");
        if (formEl && formEl.parentNode) {
          const bar = document.createElement("div");
          bar.id = "deliv-wa-bar";
          bar.className = "mt-3 bg-emerald-50 border border-emerald-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2";
          bar.innerHTML = `<span class="text-xs font-black text-emerald-900">✓ تم تسجيل طلبك بنجاح</span><a href="${esc(href)}" target="_blank" rel="noopener noreferrer" class="bg-emerald-600 text-white text-xs font-black px-4 py-2 rounded-xl shadow-sm">افتح واتساب للتنسيق الآن</a>`;
          formEl.parentNode.insertBefore(bar, formEl.nextSibling);
          bar.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        try { window.open(href, "_blank", "noopener,noreferrer"); } catch (e) {}
      }
    });

    document.getElementById("form-register-courier")?.addEventListener("submit", async e => {
      e.preventDefault();
      if (window.GARAK_CLOUD?.enabled && !window.GARAK_CLOUD.user) {
        openCloudLoginForm("سجّل دخولك أولاً للتسجيل كمندوب توصيل");
        return;
      }
      const rec = {
        id: "cour-" + Date.now(),
        name: document.getElementById("cour-name").value.trim(),
        phone: document.getElementById("cour-phone").value.trim(),
        vehicle: document.getElementById("cour-vehicle").value,
        village: document.getElementById("cour-village").value.trim() || "الصوة",
        service_area: document.getElementById("cour-area").value.trim(),
        rate_note: document.getElementById("cour-rate").value.trim(),
        is_available: true,
        approved: false,
        plan: "مجاني",
        created_at: new Date().toISOString()
      };
      if (!isEgyptianMobile(rec.phone)) {
        showToast("رقم تليفون المندوب مش صح — اكتب موبايل مصري ١١ رقم يبدأ بـ 010 أو 011 أو 012 أو 015");
        const ph = document.getElementById("cour-phone");
        if (ph) { ph.focus(); ph.classList.add("ring-2", "ring-red-400"); setTimeout(() => ph.classList.remove("ring-2", "ring-red-400"), 2500); }
        return;
      }
      if (window.GARAK_CLOUD?.registerCourier) {
        const res = await window.GARAK_CLOUD.registerCourier(rec);
        if (!res?.ok) { showToast("تعذّر تسجيل المندوب: " + (res?.error || "يرجى المحاولة لاحقاً")); return; }
      }
      couriersData.unshift(rec);
      e.target.reset();
      renderDeliveryView();
      showLiveAlert("تم استلام طلبك كمندوب", "سيظهر ملفك للجميع فور موافقة الإدارة ✓", "حسناً", () => {});
    });

    // Bind Pulse Controls
    document.getElementById("btn-toggle-live")?.addEventListener("click", () => { onlyLiveBtn = !onlyLiveBtn; renderDirectory(); });
    document.getElementById("btn-toggle-gov")?.addEventListener("click", () => {
      govExpanded = !govExpanded;
      document.getElementById("gov-grid").classList.toggle("hidden", !govExpanded);
      document.getElementById("gov-chevron").style.transform = govExpanded ? "rotate(180deg)" : "";
    });
    document.getElementById("btn-open-price-modal")?.addEventListener("click", () => openPriceModal());
    document.getElementById("btn-close-price-modal")?.addEventListener("click", () => document.getElementById("modal-price").classList.add("hidden"));
    document.getElementById("modal-price")?.addEventListener("click", e => {
      if (e.target.id === "modal-price") e.target.classList.add("hidden");
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") document.getElementById("modal-price")?.classList.add("hidden");
    });
    /* v235: شيت «كل اختصارات البحث» — كان سكربت منفصل بيزرع الزر والشيت، بقى جزء من التطبيق */
    (function bindChipsSheet() {
      const sheet = document.getElementById("gk-chips-sheet");
      const moreBtn = document.getElementById("btn-chips-more");
      const grid = document.getElementById("gk-chips-grid");
      if (!sheet || !moreBtn || !grid) return;
      const PAL = [["#FFF7DA","#F5B700","#6B4A00"],["#E4F7EE","#14A06E","#0F5B44"],["#EFE9FC","#7C5CE0","#4A2F9E"],
                   ["#E3F3FE","#1E88C7","#0B5C86"],["#E4F4F1","#12907C","#0E5E51"],["#E8EDF7","#2B4B7E","#16305A"]];
      const close = () => sheet.classList.add("hidden");
      function open() {
        const chips = Array.from(document.querySelectorAll(".gk-quick-chips > .ai-chip"));
        if (!chips.length) return;
        grid.innerHTML = chips.map(function (c, i) {
          const pal = PAL[i % PAL.length];
          const ic = c.querySelector("svg");
          const icHtml = ic ? ic.outerHTML.replace("<svg", '<svg style="width:20px;height:20px;padding:5px;box-sizing:content-box;border-radius:11px;background:' + pal[1] + '22;color:' + pal[1] + ';flex:none"') : "";
          return '<button type="button" data-chip-pick="' + i + '" class="gk-sheet-cell" style="background:' + pal[0] + ";border-color:" + pal[1] + "55;color:" + pal[2] + '">' + icHtml + "<span>" + esc((c.textContent || "").trim()) + "</span></button>";
        }).join("");
        grid.querySelectorAll("[data-chip-pick]").forEach(function (b) {
          b.addEventListener("click", function () {
            const c = chips[Number(b.dataset.chipPick)];
            close();
            if (c) c.click();
          });
        });
        sheet.classList.remove("hidden");
      }
      moreBtn.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); open(); });
      const xBtn = document.getElementById("gk-chips-close");
      if (xBtn) xBtn.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); close(); });
      sheet.addEventListener("click", function (ev) { if (ev.target === sheet) close(); });
      document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") close(); });

      /* v236: شيت «كل التصنيفات» — نفس الشكل والألوان، والتصنيفات بتتبني من صف الفلاتر الأصلي */
      const catsSheet = document.getElementById("gk-cats-sheet");
      const catsBtn = document.getElementById("btn-cats-more");
      const catsGrid = document.getElementById("gk-cats-grid");
      if (catsSheet && catsBtn && catsGrid) {
        const closeCats = () => catsSheet.classList.add("hidden");
        catsBtn.addEventListener("click", function (ev) {
          ev.preventDefault(); ev.stopPropagation();
          const cats = Array.from(document.querySelectorAll("#dir-category-pills .cat-btn"));
          if (!cats.length) return;
          catsGrid.innerHTML = cats.map(function (c, i) {
            const pal = PAL[i % PAL.length];
            return '<button type="button" data-cat-pick="' + i + '" class="gk-sheet-cell" style="background:' + pal[0] + ";border-color:" + pal[1] + "55;color:" + pal[2] + '"><span>' + esc((c.textContent || "").trim()) + "</span></button>";
          }).join("");
          catsGrid.querySelectorAll("[data-cat-pick]").forEach(function (b) {
            b.addEventListener("click", function () {
              const c = cats[Number(b.dataset.catPick)];
              closeCats();
              if (c) c.click();
            });
          });
          catsSheet.classList.remove("hidden");
        });
        const catsX = document.getElementById("gk-cats-close");
        if (catsX) catsX.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); closeCats(); });
        catsSheet.addEventListener("click", function (ev) { if (ev.target === catsSheet) closeCats(); });
        document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") closeCats(); });
      }
    })();
    document.getElementById("btn-open-privacy")?.addEventListener("click", () => document.getElementById("modal-privacy")?.classList.remove("hidden"));
    document.getElementById("btn-close-privacy")?.addEventListener("click", () => document.getElementById("modal-privacy")?.classList.add("hidden"));
    document.getElementById("modal-privacy")?.addEventListener("click", e => {
      if (e.target.id === "modal-privacy") e.target.classList.add("hidden");
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") document.getElementById("modal-privacy")?.classList.add("hidden");
    });

    document.getElementById("btn-cta-post-request")?.addEventListener("click", () => { switchMode("requests"); document.getElementById("req-title")?.focus(); });
    document.getElementById("btn-cta-view-requests")?.addEventListener("click", () => switchMode("requests"));
    document.getElementById("req-from-listing-clear")?.addEventListener("click", () => {
      try { document.getElementById("req-from-listing")?.classList.add("hidden"); } catch (e) {}
    });
    document.getElementById("req-title")?.addEventListener("input", e => { try { gkReqAutofill(e.target.value); } catch (_) {} });
    document.querySelectorAll(".req-quick-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        try { document.getElementById("req-from-listing")?.classList.add("hidden"); } catch (e) {}
        document.getElementById("req-title").value = chip.dataset.title || "";
        const rc = document.getElementById("req-category");
        if (rc && chip.dataset.cat) rc.value = chip.dataset.cat;
        document.getElementById("req-title").focus();
      });
    });

    document.getElementById("price-form")?.addEventListener("submit", async e => {
      e.preventDefault();
      ensurePulseState();
      let [id, item, unit] = document.getElementById("pr-item").value.split("|");
      if (id === "__custom__") {
        item = (document.getElementById("pr-custom-name")?.value || "").trim();
        unit = (document.getElementById("pr-custom-unit")?.value || "كيلو").trim() || "كيلو";
        if (!item) { showToast("من فضلك اكتب اسم السلعة أولاً"); return; }
        id = "custom_" + item.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, "_").replace(/^_|_$/g, "").slice(0, 32);
      }
      const price = Number(document.getElementById("pr-value").value);
      const source_shop = document.getElementById("pr-shop").value.trim();
      const village = document.getElementById("pr-village").value;
      const updated_at = new Date().toISOString();
      if (!price || price <= 0) return;
      /* v239: فحص سعر المشرف — تنبيه لو السعر بعيد جدًا عن سعر السوق الرسمي */
      try {
        const entry = buildPriceEntries().find(x => x.key === id || (x.local && x.local.id === id));
        const off = entry && entry.official ? Number(entry.official.price) : 0;
        if (off > 0 && price > 0) {
          const ratio = price / off;
          if (ratio >= 2.5 || ratio <= 0.4) {
            const ok = confirm(`السعر اللي كتبته ${price} ج، وسعر السوق المسجّل ${off} ج — الفرق كبير. متأكد إنه صح؟`);
            if (!ok) return;
          }
        }
      } catch (_) {}
      const rec = { id, item, unit, price, source_shop, village, updated_at };
      if (window.GARAK_CLOUD?.enabled) {
        const res = await window.GARAK_CLOUD.savePrice(rec);
        if (!res?.ok) {
          showToast("لم يُحفظ السعر: " + (res?.error || "تعديل الأسعار متاح للمشرف فقط"));
          return;
        }
      }
      const idx = state.dailyPrices.findIndex(p => p.id === id);
      if (idx >= 0) state.dailyPrices[idx] = rec; else state.dailyPrices.push(rec);
      saveState();
      document.getElementById("modal-price").classList.add("hidden");
      e.target.reset();
      renderDailyPrices();
      renderLiveTicker();
      showToast("تم نشر سعر اليوم للجميع بنجاح ✓");
    });

    document.getElementById("req-form")?.addEventListener("submit", async e => {
      e.preventDefault();
      ensurePulseState();
      const isUrgent = !!document.getElementById("req-urgent")?.checked;
      const rawNote = document.getElementById("req-note").value.trim();
      const rec = {
        id: "req-" + Date.now(),
        title: document.getElementById("req-title").value.trim(),
        category: document.getElementById("req-category").value,
        village: document.getElementById("req-village").value,
        author_name: document.getElementById("req-author").value.trim(),
        phone: document.getElementById("req-phone").value.trim(),
        note: isUrgent ? (rawNote ? "⚡ عاجل • " + rawNote : "⚡ عاجل الآن") : rawNote,
        urgent: isUrgent,
        status: "open",
        created_at: new Date().toISOString()
      };
      if (!rec.title || !rec.phone) return;
      if (window.GARAK_CLOUD?.enabled) {
        if (!window.GARAK_CLOUD.user) {
          openCloudLoginForm("سجّل دخولك أولاً لنشر طلب في البلد");
          return;
        }
        const res = await window.GARAK_CLOUD.addRequest(rec);
        if (!res?.ok) {
          showToast("تعذّر نشر الطلب: " + (res?.error || "حاول مرة أخرى"));
          return;
        }
      }
      state.requests.unshift(rec);
      saveState();
      e.target.reset();
      if (typeof updateReqMatchPreview === "function") updateReqMatchPreview();
      renderRequests();
      updateOpenRequestsBadge();
      renderLiveTicker();
      if (typeof showReqDispatchPanel === "function") showReqDispatchPanel(rec);
      try { document.getElementById("req-from-listing")?.classList.add("hidden"); } catch (e) {}
      showToast("تم نشر طلبك! اختر الأنشطة المطابقة وأرسل لها عبر واتساب الآن.");
    });

    function renderLiveTicker() {
      const track = document.getElementById("garak-ticker-track");
      if (!track) return;
      ensurePulseState();
      const items = [];

      // 1) Official auto-fetched prices first (matching Rotating Price Board — zero stale test overrides!)
      const tickerPrices = (typeof buildPriceEntries === "function" ? buildPriceEntries() : [])
        .map(e => e.official
          ? { label: e.label, price: e.official.price, unit: e.official.unit || "" }
          : (e.local && e.local.price !== null && e.local.price !== undefined && e.local.price !== ""
              ? { label: e.label, price: e.local.price, unit: e.local.unit || "" }
              : null))
        .filter(Boolean);
      if (tickerPrices.length > 0) {
        for (const p of tickerPrices) {
          items.push({
            action: "prices",
            html: `<svg class="gk-tick-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg> ${esc(p.label)}: <span class="garak-ticker-val">${esc(String(p.price))} ج/${esc(p.unit)}</span>`
          });
        }
      } else {
        items.push({
          action: "prices",
          html: `<svg class="gk-tick-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8"/><path d="M17 7h4v4"/></svg> <span class="garak-ticker-val">أسعار اليوم</span> في أبوحماد وكل قراها — اضغط هنا لإضافة أول سعر من السوق`
        });
      }

      // 2) Live Open Requests count
      const openReqs = (state.requests || []).filter(r => r.status !== "closed").length;
      if (openReqs > 0) {
        items.push({
          action: "requests",
          html: `📣 <span class="garak-ticker-live">${openReqs} طلب مفتوح الآن</span> في «مين عنده؟» — رد مباشرةً على واتساب`
        });
      } else {
        items.push({
          action: "requests",
          html: `📣 قسم «مين عنده؟» — اكتب احتياجك في ثانية ويرد عليك تجار وحرفيو بلدك`
        });
      }

      // 2.5) Available Couriers in Live Ticker
      const onlineCouriers = (typeof couriersData !== "undefined" ? couriersData : []).filter(c => c.approved && c.is_available).length;
      if (onlineCouriers > 0) {
        items.push({ action: "delivery", html: `🛵 <span class="garak-ticker-live">${onlineCouriers} مندوب متاح الآن</span> للتوصيل السريع` });
      }

      // 3) Live Check-ins count
      const liveNowCount = (state.listings || []).filter(l => l.active && isLiveNow(l)).length;
      if (liveNowCount > 0) {
        items.push({
          action: "live",
          html: `🟢 <span class="garak-ticker-live">${liveNowCount} نشاط</span> مؤكّد إنه مفتوح ومتاح الآن`
        });
      }

      // 3.5) Latest approved community reviews in the live ticker!
      const approvedRevs = (state.listings || []).flatMap(l =>
        (l.reviews || []).filter(r => r.approved !== false).map(r => ({
          shopId: l.id,
          shopName: l.name,
          author: r.author,
          stars: r.stars,
          text: r.text
        }))
      ).slice(0, 3);
      for (const rv of approvedRevs) {
        const snippet = String(rv.text || "").slice(0, 42);
        items.push({
          action: "review",
          listingId: rv.shopId,
          html: `⭐ <span class="garak-ticker-val">${esc(String(rv.stars))}/5</span> على ${esc(rv.shopName)}: ${esc(snippet)}`
        });
      }

      // 4) 24/7 Emergency Services
      const count24h = (state.listings || []).filter(l => l.active && l.open24h).length;
      if (count24h > 0) {
        items.push({
          action: "24h",
          html: `💊 <span class="garak-ticker-val">${count24h} صيدليات ومستشفيات</span> تعمل 24 ساعة في المنطقة`
        });
      }

      // 5) Free Merchant Registration CTA
      items.push({
        action: "provider",
        html: `🏪 عندك محل أو مهنة؟ <span class="garak-ticker-val">سجّل مجاناً</span> واظهر أول الصفحة بدون أي عمولة`
      });

      // 6) Admin custom banner message if set
      const customMsg = (state.settings && state.settings.bannerText ? String(state.settings.bannerText).trim() : "");
      if (customMsg) {
        items.push({
          action: "top",
          html: `✨ ${esc(customMsg)}`
        });
      }

      const groupHtml = items.map(it =>
        `<span class="garak-ticker-item" data-ticker-action="${it.action}" ${it.listingId ? `data-listing-id="${esc(it.listingId)}"` : ""}>${it.html}</span><span class="garak-ticker-sep">◆</span>`
      ).join("");

      // Duplicate twice for seamless infinite RTL loop
      track.innerHTML = `<span class="garak-ticker-group">${groupHtml}</span><span class="garak-ticker-group" aria-hidden="true">${groupHtml}</span>`;

      // Adjust speed gently by item count so reading stays comfortable
      const dur = Math.max(64, Math.min(125, items.length * 15));
      track.style.animationDuration = `${dur}s`;

      track.querySelectorAll("[data-ticker-action]").forEach(el => {
        el.onclick = () => {
          const act = el.dataset.tickerAction;
          if (act === "prices") {
            switchMode("directory");
            setTimeout(() => {
              const fold = document.getElementById("gk-prices-fold");
              if (fold) fold.open = true;
              document.getElementById("prices-section")?.scrollIntoView({ behavior: "smooth", block: "center" });
            }, 60);
          } else if (act === "delivery") {
            switchMode("delivery");
          } else if (act === "requests") {
            switchMode("requests");
          } else if (act === "live") {
            onlyLiveBtn = true;
            switchMode("directory");
            setTimeout(() => document.getElementById("dir-filter-card")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
          } else if (act === "24h") {
            only24hBtn = true;
            switchMode("directory");
            setTimeout(() => document.getElementById("dir-filter-card")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
          } else if (act === "review" && el.dataset.listingId) {
            openDetail(el.dataset.listingId);
          } else if (act === "provider") {
            switchMode("provider");
            document.getElementById("prov-tab-register")?.click();
          }
        };
      });
    }

    async function loadOfficialPrices() {
      const metaEl = document.getElementById("prices-source-meta");
      if (!metaEl) return;
      try {
        const res = await (typeof window.garakFetchPrices === "function" ? window.garakFetchPrices().then(d => ({ ok: true, json: () => Promise.resolve(d) })) : fetch("./prices.json", { cache: "no-store" }));
        if (!res.ok) return;
        const official = await res.json();
        if (!official || !official.source_name) return;
        const safeHref = /^https?:\/\//i.test(official.source_url || "") ? official.source_url : "#";
        const updatedIso = official.updated_at || "";
        const updatedFmt = updatedIso
          ? new Date(updatedIso).toLocaleString("ar-EG", { timeZone: "Africa/Cairo", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })
          : "";
        const dayText = [official.day_ar, official.date_ar].filter(Boolean).join(" ");
        const timeText = updatedFmt ? `آخر جلب تلقائي: ${updatedFmt}` : (official.time_ar ? `آخر تحديث: ${official.time_ar}` : "");
        metaEl.innerHTML = `
          <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] sm:text-xs text-zinc-600">
            <span class="font-bold text-emerald-700">● المصدر: <a href="${esc(safeHref)}" target="_blank" rel="noopener noreferrer" class="underline">${esc(String(official.source_name))}</a></span>
            ${dayText ? `<span>• ${esc(dayText)}</span>` : ""}
            ${timeText ? `<span>• ${esc(timeText)}</span>` : ""}
          </div>`;
        if (Array.isArray(official.items)) {
          ensurePulseState();
          officialPrices = Object.fromEntries(official.items.filter(i => i.price && i.published_at).map(i => [i.key, i]));
          renderDailyPrices();
          // تنبيه عند ظهور نشرة أحدث من آخر زيارة
          const newest = Object.values(officialPrices).map(i => i.published_at).sort().pop();
          try {
            const seen = localStorage.getItem("garak_prices_seen");
            if (newest && seen && newest > seen && typeof showToast === "function")
              showToast("أسعار جديدة منشورة بتاريخ " + new Date(newest).toLocaleDateString("ar-EG", { timeZone: "Africa/Cairo", day: "numeric", month: "long" }));
            if (newest) localStorage.setItem("garak_prices_seen", newest);
          } catch (e) {}
        }
        renderLiveTicker();
      } catch (e) {}
    }
    document.getElementById("btn-refresh-prices")?.addEventListener("click", async () => {
      const btn = document.getElementById("btn-refresh-prices");
      if (!btn || btn.disabled) return;
      btn.disabled = true;
      btn.classList.add("opacity-60");
      try {
        await loadOfficialPrices();
        if (typeof showToast === "function") showToast("تم تحديث الأسعار الرسمية الآن ✓");
      } finally {
        btn.disabled = false;
        btn.classList.remove("opacity-60");
      }
    });
    setInterval(() => { if (!document.hidden) loadOfficialPrices(); }, 15 * 60 * 1000);

    // Init
    applySiteSettings();
    renderLiveTicker();
    loadOfficialPrices();
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        loadOfficialPrices();
        if (typeof startPriceBoardTimer === "function") startPriceBoardTimer();
      } else if (typeof stopPriceBoardTimer === "function") {
        stopPriceBoardTimer();
      }
    });
    if (state.profile && state.profile.name) document.getElementById("profile-label-desk").textContent = `أهلاً، ${state.profile.name.split(" ")[0]}`;
    switchMode("directory");

    // Lazy offline seed fallback: only fetched if cloud sync fails AND local listings are empty
    let _offlineSeedLoading = false;
    window.ensureGarakOfflineSeed = function() {
      if (_offlineSeedLoading) return;
      if (state && Array.isArray(state.listings) && state.listings.length > 0) return;
      _offlineSeedLoading = true;
      const apply = () => {
        try {
          if (typeof window.createGarakSeedListings !== "function") return;
          if (state.listings.length > 0) return;
          const deletedSet = new Set(Array.isArray(state.deletedSeedIds) ? state.deletedSeedIds : []);
          const seeds = window.createGarakSeedListings(IMAGES).filter(l => !deletedSet.has(l.id));
          if (seeds.length) {
            window.__garakCloudLoading = false;
            state.listings = seeds;
            saveState();
            if (typeof renderDirectory === "function") renderDirectory();
            if (typeof renderAdmin === "function") renderAdmin();
          }
        } catch (e) {}
      };
      if (typeof window.createGarakSeedListings === "function") {
        apply();
        return;
      }
      const s = document.createElement("script");
      s.src = "./seed-listings.js";
      s.async = true;
      s.onload = apply;
      s.onerror = () => { _offlineSeedLoading = false; };
      document.head.appendChild(s);
    };


    // === GARAK v97: Clean 4-Tab Delivery Controller & Courier Filters ===
    window._delivCourFilter = "all";
    window._delivActiveTab = "couriers";
    window.setDeliverySubTab = function(tab) {
      const valid = ["couriers", "order", "orders", "join"];
      const t = valid.includes(tab) ? tab : "couriers";
      window._delivActiveTab = t;
      const pCour = document.getElementById("deliv-panel-couriers");
      const pOrder = document.getElementById("form-delivery-order");
      const pJoin = document.getElementById("form-register-courier");
      const pOrders = document.getElementById("my-delivery-orders-wrap");

      if (pCour) pCour.classList.toggle("hidden", t !== "couriers");
      if (pOrder) pOrder.classList.toggle("hidden", t !== "order");
      if (pJoin) pJoin.classList.toggle("hidden", t !== "join");
      if (pOrders) {
        if (t === "orders") {
          pOrders.classList.remove("hidden");
          const list = document.getElementById("my-delivery-orders-list");
          if (list && !list.children.length) {
            list.innerHTML = '<div class="rounded-2xl border border-dashed border-zinc-300 bg-white p-6 text-center text-xs font-bold text-zinc-500">لا توجد طلبات توصيل مرتبطة بحسابك حتى الآن.</div>';
          }
        } else {
          pOrders.classList.add("hidden");
        }
      }

      document.querySelectorAll("#deliv-subtabs .gk-dlv-tab").forEach(btn => {
        const active = btn.dataset.dtab === t;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
    };

    (function initDeliveryTabsV97() {
      const tabsWrap = document.getElementById("deliv-subtabs");
      if (tabsWrap) {
        tabsWrap.querySelectorAll(".gk-dlv-tab").forEach(btn => {
          btn.addEventListener("click", () => window.setDeliverySubTab(btn.dataset.dtab));
        });
      }
      const btnOrder = document.getElementById("btn-deliv-tab-order");
      if (btnOrder) btnOrder.addEventListener("click", () => window.setDeliverySubTab("order"));
      const btnJoin = document.getElementById("btn-deliv-tab-courier");
      if (btnJoin) btnJoin.addEventListener("click", () => window.setDeliverySubTab("join"));

      const fWrap = document.getElementById("deliv-cour-filters");
      if (fWrap) {
        fWrap.querySelectorAll(".gk-dfilt").forEach(btn => {
          btn.addEventListener("click", () => {
            fWrap.querySelectorAll(".gk-dfilt").forEach(b => b.classList.remove("is-active"));
            btn.classList.add("is-active");
            window._delivCourFilter = btn.dataset.dfilt || "all";
            if (typeof renderDeliveryView === "function") renderDeliveryView();
          });
        });
      }
      // Start clean on 'couriers' sub-tab
      window.setDeliverySubTab("couriers");
    })();


/* === GARAK v127: Live Product Studio Preview & Quick Price Chips === */
(function () {
  function fmtP(raw) {
    const s = String(raw ?? "").trim();
    if (!s) return "0 ج.م";
    return /^\d+(?:[.,]\d+)?$/.test(s) ? `${s} ج.م` : s;
  }
  function bindProductStudio() {
    const form = document.getElementById("form-add-item");
    if (!form || form.dataset.studioBound === "1") return;
    form.dataset.studioBound = "1";
    setTimeout(() => { try { syncPreviewVisibility(); } catch (e) {} }, 0);
    const nameIn = document.getElementById("item-name");
    const lpWrap = document.getElementById("item-live-preview");
    function syncPreviewVisibility() {
      if (!lpWrap) return;
      const has = !!(nameIn && nameIn.value.trim());
      lpWrap.style.display = has ? "" : "none";
    }
    const priceIn = document.getElementById("item-price");
    const descIn = document.getElementById("item-desc");
    const lpName = document.getElementById("item-lp-name");
    const lpDesc = document.getElementById("item-lp-desc");
    const lpPrice = document.getElementById("item-lp-price");
    const lpImg = document.getElementById("item-lp-img");
    const srcWrap = document.getElementById("item-photo-preview-wrap");

    function syncPreview() {
      syncPreviewVisibility();
      if (lpName) lpName.textContent = (nameIn?.value || "").trim() || "اسم المنتج أو الخدمة";
      if (lpDesc) lpDesc.textContent = (descIn?.value || "").trim() || "وصف مختصر يوضح المميزات...";
      if (lpPrice) lpPrice.textContent = fmtP(priceIn?.value || "");
      const action = document.getElementById("item-lp-action");
      if (action) action.textContent = window.GARAK_ORDER?.priceOf(priceIn?.value) != null ? "+ أضف" : "اسأل";
      if (lpImg && srcWrap) {
        const img = srcWrap.querySelector("img");
        if (img && img.src) {
          lpImg.innerHTML = `<img src="${img.src}" alt="" class="w-full h-full object-cover rounded-xl">`;
        } else {
          lpImg.textContent = "";
        }
        lpImg.hidden = !(img && img.src);
      }
      const isEditing = !document.getElementById("btn-cancel-item-edit")?.classList.contains("hidden");
      form.classList.toggle("is-editing", isEditing);
    }

    [nameIn, priceIn, descIn].forEach(el => {
      if (el) el.addEventListener("input", syncPreview);
    });
    if (srcWrap) new MutationObserver(syncPreview).observe(srcWrap, { childList: true, subtree: true, attributes: true });
    const cancelBtn = document.getElementById("btn-cancel-item-edit");
    if (cancelBtn) new MutationObserver(syncPreview).observe(cancelBtn, { attributes: true, attributeFilter: ["class"] });

    document.querySelectorAll("#item-price-chips button[data-qprice]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (!priceIn) return;
        priceIn.value = btn.getAttribute("data-qprice") || "";
        priceIn.dispatchEvent(new Event("input", { bubbles: true }));
        priceIn.focus();
      });
    });

    form.addEventListener("submit", () => setTimeout(syncPreview, 120));
    form.addEventListener("reset", () => setTimeout(syncPreview, 60));
    syncPreview();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindProductStudio);
  } else {
    bindProductStudio();
  }

    // ===== ربط أزرار "اطلب الرقم" و"الأنشطة المطابقة" =====
    document.addEventListener("click", (e) => {
      const noPh = e.target.closest("[data-nophone-id]");
      if (noPh) {
        e.preventDefault(); e.stopPropagation();
        const l = (state.listings || []).find(x => x.id === noPh.dataset.nophoneId);
        openPhoneRequest(l);
        return;
      }
      const matchBtn = e.target.closest("[data-open-match]");
      if (matchBtn) {
        e.preventDefault(); e.stopPropagation();
        openDetail(matchBtn.dataset.openMatch);
      }
    });

    /* ===== v232: بطاقة QR جاهزة للطباعة ===== */
    /* ===== v232: عدّاد التنزيلات الفعلي (أجهزة حقيقية فقط، بدون أرقام مزروعة) ===== */
    function gkFillInstalls() {
      var el = document.getElementById("adm-installs-count");
      if (!el) return;
      var cfg = window.GARAK_CONFIG || {};
      if (!cfg.url || !cfg.key) return;
      fetch(cfg.url + "/rest/v1/app_installs?select=device_id&limit=1", {
        headers: { apikey: cfg.key, Authorization: "Bearer " + cfg.key, Prefer: "count=exact", Range: "0-0" }
      }).then(function (r) {
        var cr = r.headers.get("content-range") || "";
        var n = cr.indexOf("/") >= 0 ? cr.split("/")[1] : "";
        if (n !== "" && !isNaN(+n)) el.textContent = (+n).toLocaleString("en-US");
      }).catch(function () {});
    }
    function gkInstallId() {
      try {
        var d = localStorage.getItem("gk_dev_id");
        if (!d) { d = "d-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem("gk_dev_id", d); }
        return d;
      } catch (e) { return null; }
    }
    function gkTrackInstall() {
      try {
        var standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
        if (!standalone) return;
        var dev = gkInstallId(); if (!dev) return;
        if (localStorage.getItem("gk_install_logged") === dev) return;
        var cfg = window.GARAK_CONFIG || {};
        if (!cfg.url || !cfg.key) return;
        fetch(cfg.url + "/rest/v1/app_installs", {
          method: "POST",
          headers: { apikey: cfg.key, Authorization: "Bearer " + cfg.key, "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
          body: JSON.stringify({ device_id: dev })
        }).then(function (r) { if (r.ok) { try { localStorage.setItem("gk_install_logged", dev); } catch (e) {} } }).catch(function () {});
      } catch (e) {}
    }
    window.addEventListener("appinstalled", function () { try { localStorage.removeItem("gk_install_logged"); } catch (e) {} gkTrackInstall(); });
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", gkTrackInstall); else gkTrackInstall();

    /* v239: شريط «الطلب مربوط بنشاط» فوق فورم «انشر طلبك» */
    function showReqFromListing(l) {
      try {
        const box = document.getElementById("req-from-listing");
        const txt = document.getElementById("req-from-listing-txt");
        if (!box || !txt || !l) return;
        txt.innerHTML = `الطلب على نشاط: <b>${esc(l.name)}</b>${l.village ? ` — ${esc(l.village)}` : ""} · رقمه مش متاح، فالطلب هيوصل لأهل البلد`;
        box.classList.remove("hidden");
      } catch (e) {}
    }
    function hideReqFromListing() {
      try { document.getElementById("req-from-listing")?.classList.add("hidden"); } catch (e) {}
    }

    function openPhoneRequest(l) {
      const titleEl = document.getElementById("req-title");
      const catEl = document.getElementById("req-category");
      const villEl = document.getElementById("req-village");
      if (!titleEl || !catEl) { try { if (typeof switchMode === "function") switchMode("requests"); } catch (e) {} return; }
      /* v232: صفحة النشاط مودال مفتوح فوق التطبيق — لازم يتقفل الأول قبل ما ننقل لقسم «مين عنده؟» */
      try {
        const dm = document.getElementById("modal-detail");
        if (dm && !dm.classList.contains("hidden")) dm.classList.add("hidden");
      } catch (e) {}
      try { if (typeof switchMode === "function") switchMode("requests"); } catch (e) {}
      const modal = document.getElementById("modal-requests") || document.getElementById("modal-req") || document.getElementById("req-form");
      const openers = ["btn-cta-post-request", "btn-jump-req-form", "btn-cta-view-requests"];
      try {
        /* v232: لو مفيش مودال في الصفحة (زي صفحة النشاط) لازم ننقل المستخدم لقسم «مين عنده؟» بالشكل */
        if (!modal || modal.classList.contains("hidden")) {
          const btn = openers.map(id => document.getElementById(id)).find(b => b);
          if (btn) btn.click();
          else if (typeof switchMode === "function") switchMode("requests");
        }
      } catch (e) { try { if (typeof switchMode === "function") switchMode("requests"); } catch (e2) {} }
      if (l) {
        /* v239: النشاط بيظهر تلقائي في الطلب — العنوان + القسم + القرية + شريط فوق الفورم.
           ولو قسم النشاط أو قريته مضافة يدويًا ومش موجودة في ليستة الاختيار، بنضيفها
           عشان الاختيار ما يقعش على الفاضي ويظهر المكان فاضي للمستخدم. */
        // القوائم بتتملي مرة واحدة في renderRequests؛ لو الطلب اتفتح قبلها بتبقى فاضية، فبنملاها هنا
        fillReqSelects();
        const ensureOpt = (sel, val) => {
          if (!sel || !val) return;
          if (!Array.from(sel.options).some(o => o.value === val)) {
            const op = document.createElement("option");
            op.value = val; op.textContent = val; sel.appendChild(op);
          }
        };
        ensureOpt(catEl, l.category);
        ensureOpt(villEl, l.village);
        titleEl.value = `محتاج رقم تليفون «${l.name}»${l.village ? " — " + l.village : ""}`;
        if (catEl) { catEl.value = l.category; }
        if (villEl && l.village) { villEl.value = l.village; }
        showReqFromListing(l);
      } else {
        titleEl.value = "محتاج رقم تليفون نشاط من الدليل";
        hideReqFromListing();
      }
      try { updateReqMatchHint(); } catch (e) {}
      setTimeout(() => { try { titleEl.focus(); titleEl.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {} }, 350);
      if (typeof showToast === "function") showToast("اكتب اسمك ورقم واتسابك وابعت الطلب — هنوصله لأهل البلد");
    }



})();
try { initRegHoursEditor(); buildHoursEditor("edit-hours-days", "edit-biz-24h", "btn-edit-copy-hours-all"); } catch (e) {}

/* ===== v3.1: تحديد قرية المستخدم (يدوي مرة واحدة أو GPS) وترتيب النتائج حسب القُربى ===== */
(() => {
  const KEY_OFF = "garak_village_prompt_off";
  const geoTable = () => window.GARAK_VILLAGES_GEO || {};
  const $ = (id) => document.getElementById(id);

  function applyVillage(village, source) {
    if (!village) return false;
    setUserVillage(village);
    const sel = $("dir-village-filter");
    if (sel && [...sel.options].some((o) => o.value === village)) {
      sel.value = village;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
    try { renderDirectory(); } catch (e) {}
    try { window.dispatchEvent(new Event("garak:village")); } catch (e) {}
    showToast(source === "gps" ? `ظهرنا لك محلات ${village} الأول 👌` : `تمام — محلات ${village} في الأول`);
    return true;
  }

  function nearestVillage(lat, lon) {
    const geo = geoTable();
    let best = null, bestD = Infinity;
    Object.keys(geo).forEach((name) => {
      const entry = geo[name];
      const [la, lo] = Array.isArray(entry) ? entry : entry.c;
      const dx = (la - lat) * 111.32;
      const dy = (lo - lon) * 111.32 * Math.cos((lat * Math.PI) / 180);
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestD) { bestD = d; best = { name, entry }; }
    });
    if (!best) return null;
    const target = Array.isArray(best.entry) ? best.name : best.entry.village || best.name;
    return { name: target, km: bestD, point: best.name };
  }

  function askGps(btn) {
    if (!navigator.geolocation) { showToast("جهازك مش بيدعم تحديد الموقع — اختار قريتك من القائمة"); return; }
    const old = btn.textContent;
    btn.textContent = "بنجيب موقعك…";
    btn.disabled = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        btn.textContent = old; btn.disabled = false;
        const hit = nearestVillage(pos.coords.latitude, pos.coords.longitude);
        if (hit) {
          applyVillage(hit.name, "gps");
          if (hit.km > 12) {
            showToast(`أقرب قرية ليك في أبوحماد: ${hit.name} — لو مش صح اختار قريتك من القائمة`);
          }
        } else { showToast("مش قادرين نحدد قريتك تلقائيًا — اختارها من القائمة وهنفتكرها"); $("dir-village-filter")?.focus(); }
      },
      () => {
        btn.textContent = old; btn.disabled = false;
        showToast("مفيش مشكلة — اختار قريتك من القائمة وهنفتكرها في كل زيارة");
        $("dir-village-filter")?.focus();
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 600000 }
    );
  }

  // شريحة صغيرة جوه شريط الفلاتر بدل الكارت الكبير
  function villageChip() {
    const card = $("dir-filter-card");
    if (!card || $("gk-village-chip")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "gk-village-chip";
    btn.setAttribute("aria-label", "اختيار قريتك لعرض محلاتها الأول");
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg><span></span><svg class="gk-vc-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    const paint = () => {
      const label = btn.querySelector("span");
      label.textContent = userVillage || "قريتك؟";
      btn.classList.toggle("is-set", !!userVillage);
      btn.title = userVillage ? `بتشوف محلات ${userVillage} الأول — اضغط للتغيير` : "اختار قريتك عشان نوريك محلاتها الأول";
    };
    btn.addEventListener("click", () => {
      const sel = $("dir-village-filter");
      const toggle = $("gk-filter-toggle");
      if (toggle && toggle.getAttribute("aria-expanded") === "false") toggle.click();
      if (sel) {
        sel.focus({ preventScroll: true });
        sel.scrollIntoView({ behavior: "smooth", block: "center" });
        try { sel.showPicker && sel.showPicker(); } catch (e) {}
      }
      if (!userVillage && navigator.geolocation) {
        // أول ضغطة: نعرض له الاختيار، وممكن يستخدم موقعه من زرار صغير جوه الشريط
        if (!btn.dataset.gpsAsked) {
          btn.dataset.gpsAsked = "1";
          const g = document.createElement("button");
          g.type = "button";
          g.className = "gk-vc-gps";
          g.textContent = "استخدم موقعي";
          g.addEventListener("click", (ev) => { ev.stopPropagation(); askGps(g); });
          btn.parentNode.insertBefore(g, btn.nextSibling);
          setTimeout(() => g.remove(), 12000);
        }
      }
    });
    const toggle = $("gk-filter-toggle");
    if (toggle && toggle.parentNode) toggle.parentNode.insertBefore(btn, toggle.nextSibling);
    else card.insertBefore(btn, card.firstChild);
    paint();
    window.addEventListener("garak:village", paint);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(villageChip, 1400));
  else setTimeout(villageChip, 1400);

  // إشعار خفيف «إنت من أي قرية؟» — يظهر بس للمستخدم اللي قريته مش معروفة والـGPS مش متاح/مرفوض
  function villageNudge() {
    if (userVillage || $("gk-village-nudge")) return;
    try { if (localStorage.getItem(KEY_OFF) === "1") return; } catch (e) {}
    const kill = (permanent) => {
      const n = $("gk-village-nudge");
      if (n) { n.classList.remove("is-in"); setTimeout(() => { const x = $("gk-village-nudge"); if (x) x.remove(); }, 220); }
      document.body.classList.remove("has-nudge");
      if (permanent) { try { localStorage.setItem(KEY_OFF, "1"); } catch (e) {} }
    };
    const mount = () => {
      if (userVillage || $("gk-village-nudge")) return;
      // لا نكرر السؤال ما دام زر «قريتك» ظاهراً على الشاشة
      const r = $("gk-village-chip")?.getBoundingClientRect();
      if (r && r.height && r.bottom > 0 && r.top < window.innerHeight - 90) return;
      const n = document.createElement("div");
      n.id = "gk-village-nudge";
      n.setAttribute("role", "status");
      n.innerHTML = '<svg class="gk-vn-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>' +
        '<span class="gk-vn-txt">إنت من أي قرية؟</span>' +
        '<button type="button" class="gk-vn-pick">اختار قريتك</button>' +
        '<button type="button" class="gk-vn-x" aria-label="إغلاق">×</button>';
      document.body.appendChild(n);
      document.body.classList.add("has-nudge");
      requestAnimationFrame(() => n.classList.add("is-in"));
      n.querySelector(".gk-vn-pick").addEventListener("click", () => {
        kill(false);
        const chip = $("gk-village-chip");
        if (chip) chip.click();
        else { const sel = $("dir-village-filter"); if (sel) { const t = $("gk-filter-toggle"); if (t && t.getAttribute("aria-expanded") === "false") t.click(); sel.focus(); } }
      });
      n.querySelector(".gk-vn-x").addEventListener("click", () => kill(true));
      setTimeout(() => { if ($("gk-village-nudge")) kill(false); }, 20000);
    };
    try {
      if (!navigator.geolocation) { mount(); return; }
      if (navigator.permissions && navigator.permissions.query) {
        navigator.permissions.query({ name: "geolocation" }).then((perm) => {
          if (perm.state !== "granted") { mount(); return; }
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const hit = nearestVillage(pos.coords.latitude, pos.coords.longitude);
              if (hit) applyVillage(hit.name, "gps"); else mount();
            },
            () => { if (!userVillage) mount(); },
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
          );
        }).catch(() => { if (!userVillage) mount(); });
      } else { mount(); }
    } catch (e) { mount(); }
  }
  window.addEventListener("garak:village", () => {
    const n = $("gk-village-nudge");
    if (n) { n.remove(); document.body.classList.remove("has-nudge"); }
    // v229: بمجرد ما المستخدم يختار قريته، الشريط ميتكررش تاني خالص
    try { localStorage.setItem(KEY_OFF, "1"); } catch (e) {}
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(villageNudge, 2200));
  else setTimeout(villageNudge, 2200);

  // v3.5.25: روابط الإشعارات (?go=…) توجّه صح — بنحاول لحد ما الشاشة المطلوبة تظهر فعلاً
  // v246: فتح رابط المالك (?own=TOKEN) — يدخل وضع المالك لصفحة واحدة من غير أي حساب
  async function tryOpenOwnerLink(tok) {
    const cloud = window.GARAK_CLOUD;
    if (!cloud || typeof cloud.openOwnerLink !== "function") { setTimeout(() => tryOpenOwnerLink(tok), 600); return; }
    let r = null;
    try { r = await cloud.openOwnerLink(tok); } catch (e) { r = null; }
    if (!r || !r.ok) {
      showToast((r && r.error) ? r.error : "رابط المالك غير صالح أو اتلغى");
      return;
    }
    ownerSession = { isAdmin: false, phoneNorm: "link", phoneRaw: "رابط مالك", listingIds: [r.listing_id], linkToken: tok };
    selectedProvId = r.listing_id; provPicked = true;
    const go = (n) => {
      const l = (state.listings || []).find(x => x && x.id === r.listing_id);
      if (l || n <= 0) {
        try { switchMode("provider"); } catch (e) {}
        if (window.lucide) lucide.createIcons();
        showToast("أهلاً بيك — دي صفحة نشاطك، عدّل اللي تحبه واضغط حفظ");
        return;
      }
      setTimeout(() => go(n - 1), 500);
    };
    go(20);
  }
  function routeFromQuery() {
    try {
      const params = new URLSearchParams(location.search || "");
      const _ownTok = String(params.get("own") || "").trim();
      if (_ownTok) { tryOpenOwnerLink(_ownTok); return; }
      const go = String(params.get("go") || "").toLowerCase();
      // إشعار «تم اعتماد نشاطك» و«الفصل» بيجوا بمعرّف النشاط مباشرة: نفتح صفحته
      const _idTarget = String(params.get("id") || "").trim();
      if (!go && _idTarget) {
        const openIt = (n) => {
          if (typeof window.openDetail === "function") {
            try { window.openDetail(_idTarget); } catch (e) {}
            try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
            return;
          }
          if (n > 0) setTimeout(() => openIt(n - 1), 400);
        };
        setTimeout(() => openIt(20), 900);
        return;
      }
      if (!go) return;
      const map = {
        delivery: "delivery", orders: "admin", admin: "admin", analytics: "admin",
        claims: "admin", reviews: "admin", couriers: "admin", listings: "admin",
        requests: "requests", provider: "provider", directory: "directory", home: "directory"
      };
      const mode = map[go] || "";
      // الوجهة جوه لوحة الإدارة لكل نوع إشعار: التاب + العنصر اللي نتمرر له
      const ADMIN_LAND = {
        orders: { tab: "orders", panel: "panel-orders" },
        reviews: { tab: "reviews", panel: "panel-reviews" },
        couriers: { tab: "couriers", panel: "panel-couriers" },
        listings: { tab: "listings", panel: "tbl-listings" },
        claims: { tab: "", panel: "adm-claims" }
      };
      const wantAdmin = (go === "orders" || go === "admin" || go === "analytics" || go === "claims" || go === "reviews" || go === "couriers" || go === "listings");
      const visible = (id) => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== "none"; };
      const openAnalyticsTab = (tries) => {
        const tab = document.querySelector('.adm-tab-btn[data-atab="analytics"]');
        if (tab) {
          tab.click();
          setTimeout(() => { const p = document.getElementById("panel-analytics"); if (p) p.scrollIntoView({ behavior: "smooth", block: "start" }); }, 800);
          return;
        }
        if (tries > 0) setTimeout(() => openAnalyticsTab(tries - 1), 300);
      };
      const finish = () => {
        const land = ADMIN_LAND[go] || null;
        if (land && land.tab) {
          activeAdminTab = land.tab;
          try { renderAdminContent(); } catch (e) {}
          const tabBtn = document.querySelector('.adm-tab-btn[data-atab="' + land.tab + '"]');
          if (tabBtn) { try { tabBtn.click(); } catch (e) {} }
        }
        if (go === "orders" || go === "analytics") {
          activeAdminTab = (go === "analytics") ? "analytics" : "orders";
          try { renderAdminContent(); } catch (e) {}
        }
        if (go === "analytics") openAnalyticsTab(16);
        else if (go === "claims") {
          try { if (typeof renderAdminClaims === "function") renderAdminClaims(); } catch (e) {}
          setTimeout(() => { const h = document.getElementById("adm-claims"); if (h) h.scrollIntoView({ behavior: "smooth", block: "center" }); }, 800);
        } else if (land) {
          setTimeout(() => { const p = document.getElementById(land.panel); if (p) p.scrollIntoView({ behavior: "smooth", block: "start" }); }, 700);
        }
        try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
      };
      let attempt = 0;
      const step = () => {
        attempt++;
        if (mode) {
          // بنضغط زرار الوضع نفسه (نفس مسار المستخدم) — أضمن من النداء الداخلي وقت التحميل
          const btn = document.querySelector('[data-mode="' + mode + '"]');
          if (btn) { try { btn.click(); } catch (e) {} }
          else { try { switchMode(mode); } catch (e) {} }
        }
        const ready = wantAdmin ? visible("view-admin") : true;
        if (!ready && attempt < 30) return setTimeout(step, 400);
        finish();
      };
      step();
    } catch (e) {}
  }
  setTimeout(routeFromQuery, 700);

  window.GARAK_SET_VILLAGE = applyVillage;
})();

/* ===== gk-ux-v215: شاشة البداية + تحميل الأيقونات بعد أول رسم + رقم الإصدار ===== */
(function () {
  "use strict";
  var V = window.GARAK_VER || { n: 0, date: "", note: "" };

  // (1) شاشة البداية: تتشال أول ما أول كارت يظهر، أو بعد ٧ ثواني كحد أقصى
  var boot = document.getElementById("gk-boot");
  function killBoot() {
    if (!boot) return;
    var b = boot; boot = null;
    b.classList.add("gk-boot-out");
    setTimeout(function () { if (b && b.parentNode) b.parentNode.removeChild(b); }, 430);
  }
  if (boot) {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      var anyCard = document.querySelectorAll(".gk-shop-card, .gk-item-card, #grid > *, [data-id]").length > 0;
      // مش بنشيل الشاشة قبل ما الستايل يوصل، عشان مفيش لقطة صفحة بدون تنسيق
      var styled = (window.__gkCSS === 1) || (tries > 26);
      if (anyCard && styled) { clearInterval(iv); killBoot(); }
      else if (tries > 41) { clearInterval(iv); killBoot(); }
    }, 120);
  }

  // (2) أيقونات lucide: بتتحمّل بعد ما الصفحة ترسم، فمش بتزاحم تحميل التطبيق
  function loadLucide() {
    if (window.lucide) { try { window.lucide.createIcons(); } catch (e) {} return; }
    if (document.querySelector('script[data-gk-lucide]')) return;
    var s = document.createElement("script");
    s.src = "vendor/lucide.js";
    s.async = true;
    s.setAttribute("data-gk-lucide", "1");
    s.onload = function () { try { window.lucide.createIcons(); } catch (e) {} };
    document.body.appendChild(s);
  }
  if (window.requestIdleCallback) { try { requestIdleCallback(loadLucide, { timeout: 2200 }); } catch (e) { setTimeout(loadLucide, 1200); } }
  else setTimeout(loadLucide, 1200);

  // (3) رقم الإصدار: شيب في الهيدر + سطر في الفوتر + شيت فيه زر تحديث حقيقي
  function verText() { return "الإصدار " + V.n; }
  function buildChip() {
    if (document.getElementById("gk-ver-chip")) return;
    var brand = document.getElementById("site-brand-name");
    if (!brand || !brand.parentNode) return;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "gk-ver-chip";
    b.className = "gk-ver-chip";
    b.setAttribute("dir", "ltr");
    b.textContent = "v" + V.n;
    b.title = verText() + " — اضغط للتفاصيل والتحديث";
    b.setAttribute("aria-label", verText() + "، اضغط للتفاصيل والتحديث");
    b.onclick = function (e) { e.stopPropagation(); openVerSheet(); };
    brand.parentNode.appendChild(b);
  }
  function fillFoot() {
    var n = document.getElementById("gk-ver-foot-n");
    var d = document.getElementById("gk-ver-foot-d");
    if (n) n.textContent = String(V.n);
    if (d && V.date) d.textContent = V.date;
    var btn = document.getElementById("gk-ver-foot-btn");
    if (btn) btn.onclick = function () { openVerSheet(); };
  }
  function openVerSheet() {
    var old = document.getElementById("gk-ver-sheet");
    if (old) old.remove();
    var wrap = document.createElement("div");
    wrap.id = "gk-ver-sheet";
    wrap.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(15,35,66,.55);display:flex;align-items:center;justify-content:center;padding:18px";
    var box = document.createElement("div");
    box.style.cssText = "background:#fff;border-radius:18px;padding:18px;max-width:340px;width:100%;text-align:center;font-family:inherit;box-shadow:0 20px 50px rgba(0,0,0,.3)";
    box.innerHTML =
      '<div style="font-weight:900;font-size:15px;color:#0F2342">' + verText() + '</div>' +
      '<div style="font-size:12px;color:#64748B;font-weight:800;margin-top:4px">آخر تحديث: <span dir="ltr">' + (V.date || "—") + '</span></div>' +
      (V.note ? '<div style="font-size:12px;color:#0F2342;font-weight:800;margin-top:9px;background:#F1F5F9;border-radius:10px;padding:8px 10px;line-height:1.7">' + V.note + '</div>' : '') +
      '<div style="font-size:11.5px;color:#64748B;font-weight:700;margin-top:9px;line-height:1.8">لو التطبيق مش بيوريك آخر تعديلات، اضغط «تحديث الآن».</div>' +
      '<button type="button" id="gk-ver-go" style="margin-top:14px;width:100%;padding:12px;border-radius:12px;background:#164A8A;color:#FFD100;font-weight:900;font-size:14px;border:0;font-family:inherit">تحديث الآن</button>' +
      '<button type="button" id="gk-ver-x" style="margin-top:8px;width:100%;padding:10px;border-radius:12px;background:#F1F5F9;color:#0F2342;font-weight:900;font-size:13px;border:0;font-family:inherit">إغلاق</button>';
    wrap.appendChild(box);
    document.body.appendChild(wrap);
    wrap.onclick = function (e) { if (e.target === wrap) wrap.remove(); };
    var x = document.getElementById("gk-ver-x");
    if (x) x.onclick = function () { wrap.remove(); };
    var go = document.getElementById("gk-ver-go");
    if (go) go.onclick = async function () {
      go.textContent = "بحدّث…";
      go.disabled = true;
      try { var ks = await caches.keys(); await Promise.all(ks.map(function (k) { return caches.delete(k); })); } catch (e) {}
      try {
        if (navigator.serviceWorker) {
          var rs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(rs.map(function (r) { return r.unregister(); }));
        }
      } catch (e) {}
      location.reload();
    };
  }
  window.gkVersionSheet = openVerSheet;
  function paintVer() { try { buildChip(); fillFoot(); } catch (e) {} }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paintVer);
  else paintVer();
  setTimeout(paintVer, 1500);
})();

/* ===== gk-save-banner: تعديل مش محفوظ على السيرفر مايظهرش كأنه منشور ===== */
function gkSaveBanner() {
  var host = document.getElementById("prov-panel-manage");
  if (!host) return;
  var old = document.getElementById("gk-save-banner");
  var bad = [];
  try {
    // الشريط يظهر بس لو فيه تعديل فعلاً لسه مش محفوظ (مش مجرد علم قديم من محاولة قديمة)
    bad = (state.listings || []).filter(function (l) { return l && (l._conflict || (l._saveFailed && (l._pending || !l._cloud))); });
  } catch (e) { bad = []; }
  if (!bad.length) { if (old) old.parentNode && old.parentNode.removeChild(old); return; }
  var names = bad.map(function (l) { return l.name || "نشاطك"; }).slice(0, 2).join("، ");
  // v229: خطأ شبكة ≠ خطأ حقيقي — الرسالة تتقال بهدوء من غير ما نعرض TypeError خام
  var isNet = /failed to fetch|networkerror|load failed|network request failed|err_internet|err_network/i.test(String(bad[0]._saveErrMsg || ""));
  if (!old) {
    old = document.createElement("div");
    old.id = "gk-save-banner";
    old.style.cssText = "background:#FEF2F2;border:1.5px solid #FCA5A5;border-radius:14px;padding:11px 12px;margin-bottom:12px;font-weight:800;color:#991B1B;font-size:12.5px;line-height:1.7";
    host.insertBefore(old, host.firstChild);
  }
  old.innerHTML =
    '<div style="display:flex;gap:7px;align-items:flex-start">' +
      '<span style="font-size:15px;line-height:1">⚠️</span>' +
      '<div style="flex:1">' +
        '<div style="font-weight:900;margin-bottom:3px">' + (bad[0]._conflict ? "تعديلك اتعارض مع نسخة السيرفر" : (isNet ? "التعديلات محفوظة على جهازك — لسه ما وصلتش للسيرفر" : "التعديلات دي مش محفوظة على السيرفر")) +
          (bad[0]._saveFailedAt ? '<span style="font-weight:800;font-size:11px;color:#B91C1C"> · آخر محاولة ' + new Date(bad[0]._saveFailedAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }) + '</span>' : '') +
        '</div>' +
        '<div style="color:#B91C1C">' + names + (bad[0]._conflict ? ' — نسختك المحلية محفوظة، اضغط «احتفظ بتعديلي» لرفعها فوق نسخة السيرفر.' : ' — ظاهرة على جهازك بس، ومش ظاهرة لباقي الناس.') + '</div>' +
        (isNet ? '<div style="margin-top:4px;font-size:11px;color:#991B1B;font-weight:800">هيترفع لوحده أول ما النت يرجع — أو دوس «حاول تاني».</div>' : (bad[0]._saveErrMsg ? '<div style="margin-top:5px;font-size:10.5px;color:#7F1D1D;font-weight:700;direction:ltr;text-align:left;word-break:break-word;background:#FEE2E2;border-radius:7px;padding:4px 6px">' + String(bad[0]._saveErrMsg).slice(0,180) + '</div>' : '')) +
        '<button type="button" id="gk-save-retry" style="margin-top:8px;background:#991B1B;color:#fff;border:0;border-radius:9px;padding:7px 12px;font-weight:900;font-size:12px;font-family:inherit">' + (bad[0]._conflict ? "احتفظ بتعديلي" : "حاول تاني") + '</button>' +
      '</div>' +
    '</div>';
  var btn = document.getElementById("gk-save-retry");
  if (btn) btn.onclick = function () {
    var keep = !!bad[0]._conflict, keepId = bad[0].id;
    btn.textContent = "بحاول…"; btn.disabled = true;
    try {
      if (keep) { if (window.GARAK_CLOUD && window.GARAK_CLOUD.keepMine) window.GARAK_CLOUD.keepMine(keepId); }
      else { if (window.GARAK_CLOUD && window.GARAK_CLOUD.retrySave) window.GARAK_CLOUD.retrySave(); }
    } catch (e) {}
    setTimeout(function () { try { renderProvider(); } catch (e) {} }, 2200);
  };
}

/* ===== v231: عروض اليوم — مؤشر «فيه عروض تانية» + تمرير تلقائي هادئ =====
   1) الكارت أضيق فبيبان اللي بعده، وعدّاد «1 من N» + نقط بتتحرك مع التمرير.
   2) تمرير تلقائي كل 4.5 ثانية، بيقف أول ما المستخدم يلمس/يسحب، وبيرجع لوحده بعد 8 ثواني سكون،
      وبيقف خالص لو القسم مش ظاهر على الشاشة أو التطبيق في الخلفية، وبيحترم «تقليل الحركة». */
(function dealsPager() {
  var sec = document.getElementById('deals-section');
  var row = document.getElementById('deals-row');
  if (!sec || !row) return;
  var bar = sec.querySelector('.gk-deals-pager');
  if (!bar) { bar = document.createElement('div'); bar.className = 'gk-deals-pager'; sec.appendChild(bar); }

  var reduce = false;
  try { reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function cards() { return Array.prototype.slice.call(row.querySelectorAll('.deal-card')); }
  function step() { var c = cards()[0]; return (c ? c.getBoundingClientRect().width : 256) + 12; }
  function index() {
    var n = cards().length; if (!n) return 0;
    return Math.min(n - 1, Math.max(0, Math.round(Math.abs(row.scrollLeft) / step())));
  }
  function paint() {
    var n = cards().length;
    if (!n) { bar.style.display = 'none'; return; }
    bar.style.display = 'flex';
    var i = index();
    var html = '<span class="gk-deals-count">' + (i + 1) + ' من ' + n + '</span>';
    for (var k = 0; k < n; k++) html += '<i class="' + (k === i ? 'on' : '') + '"></i>';
    if (bar.dataset.sig !== html) { bar.innerHTML = html; bar.dataset.sig = html; }
  }
  function goTo(i) {
    var cs = cards(); if (!cs.length) return;
    var target = cs[Math.max(0, Math.min(cs.length - 1, i))];
    try { target.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' }); }
    catch (e) { target.scrollIntoView(); }
  }

  /* ---- التمرير التلقائي ---- */
  var timer = null, holdUntil = 0, visible = false, running = false;
  function tick() {
    if (document.hidden || !visible) return;
    if (Date.now() < holdUntil) return;
    if (sec.classList.contains('hidden') || sec.offsetParent === null) return;
    var cs = cards(); if (cs.length < 2) return;
    var i = index();
    goTo(i >= cs.length - 1 ? 0 : i + 1);
  }
  function start() {
    if (running || reduce) return;
    running = true;
    timer = setInterval(tick, 4500);
  }
  function stop() { running = false; if (timer) { clearInterval(timer); timer = null; } }
  function hold(ms) { holdUntil = Date.now() + (ms || 8000); }

  ['pointerdown', 'touchstart', 'wheel', 'mouseenter'].forEach(function (ev) {
    row.addEventListener(ev, function () { hold(8000); }, { passive: true });
  });
  row.addEventListener('scroll', function () { clearTimeout(row._t); row._t = setTimeout(paint, 70); }, { passive: true });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else if (visible) start(); });
  try {
    new IntersectionObserver(function (es) {
      visible = es[0] && es[0].isIntersecting;
      if (visible) start(); else stop();
    }, { threshold: 0.35 }).observe(sec);
  } catch (e) { visible = true; start(); }
  try { new MutationObserver(function () { paint(); if (cards().length > 1) start(); }).observe(row, { childList: true }); } catch (e) {}
  paint();
  window.addEventListener('resize', paint);
})();
