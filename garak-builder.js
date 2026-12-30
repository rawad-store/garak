/* === GARAK v129: Conversational Local Builder (Listing & Product Wizard) ===
 * Zero Gemini quota usage — runs 100% locally in 0ms inside #modal-ai-concierge.
 * Collects details step-by-step like a WhatsApp chat, shows a live preview card,
 * then auto-fills the official #form-reg-listing or #form-add-item form so login,
 * RLS security, image compression, and validation work identically with zero duplication.
 */
(() => {
  "use strict";

  const GB_POPULAR_VILLAGES = (function(){try{ if (window.GARAK_UNITS && window.GARAK_UNITS.length) { var seen={}, out=[]; window.GARAK_UNITS.forEach(function(u){ (u.villages||[]).forEach(function(v){ if(!seen[v]){seen[v]=1; out.push(v);} }); }); if (out.length) return ["مركز أبوحماد"].concat(out); } }catch(e){} return [
    "الصوة",
    "مركز أبوحماد",
    "العزازي",
    "الحلمية",
    "العباسة",
    "القرين"
  ]; })();
  const GB_HOURS_CHIPS = [
    "مفتوح 24 ساعة",
    "يومياً 9 ص - 11 م",
    "يومياً 8 ص - 8 م",
    "يومياً 10 ص - 12 م"
  ];
  const GB_PRICE_CHIPS = ["50", "100", "150", "250", "500", "حسب الطلب"];

  let active = null; // { kind: 'listing'|'product', step: number, data: {}, awaitingCustom: '' }

  function escHtml(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toWesternDigits(s) {
    const ar = "٠١٢٣٤٥٦٧٨٩";
    const fa = "۰۱۲۳۴۵۶۷۸۹";
    return String(s || "")
      .replace(/[٠-٩]/g, d => String(ar.indexOf(d)))
      .replace(/[۰-۹]/g, d => String(fa.indexOf(d)));
  }

  function cleanPhone(s) {
    return toWesternDigits(s).replace(/[^\d+]/g, "");
  }

  function fmtPrice(raw) {
    const t = toWesternDigits(raw).trim();
    if (!t) return "حسب الطلب";
    if (/ج\.?\s*م|جنيه|حسب/.test(t)) return t;
    if (/^\d+(\.\d+)?$/.test(t)) return `${t} ج.م`;
    return t;
  }

  function notify(msg) {
    try {
      if (typeof window.showToast === "function") {
        window.showToast(msg);
        return;
      }
    } catch (_) {}
    const t = document.getElementById("toast");
    if (t) {
      t.textContent = msg;
      t.classList.remove("hidden");
      clearTimeout(t._gbTimer);
      t._gbTimer = setTimeout(() => t.classList.add("hidden"), 3200);
    }
  }

  function getMsgBox() {
    return document.getElementById("ai-chat-messages");
  }

  function scrollChatBottom() {
    const box = getMsgBox();
    if (box) box.scrollTop = box.scrollHeight;
  }

  function appendUserBubble(text) {
    const box = getMsgBox();
    if (!box) return;
    const wrap = document.createElement("div");
    wrap.className = "ai-chat-bubble flex justify-start gb-msg";
    wrap.innerHTML = `<div class="bg-zinc-950 text-[#FFD100] px-3.5 py-2.5 rounded-2xl rounded-tr-sm text-xs font-bold max-w-[85%] shadow-sm">${escHtml(text)}</div>`;
    box.appendChild(wrap);
    scrollChatBottom();
  }

  function appendBotCard(html) {
    const box = getMsgBox();
    if (!box) return;
    const wrap = document.createElement("div");
    wrap.className = "ai-chat-bubble flex justify-end gb-msg";
    wrap.innerHTML = `<div class="gb-card bg-white border border-zinc-200 px-3.5 py-3 rounded-2xl rounded-tl-sm text-xs text-zinc-800 font-semibold max-w-[94%] space-y-2.5 shadow-sm leading-relaxed">${html}</div>`;
    box.appendChild(wrap);
    bindCardActions(wrap);
    scrollChatBottom();
  }

  function readSelectOptions(id, max) {
    const el = document.getElementById(id);
    if (!el) return [];
    const list = [];
    for (const opt of el.options) {
      const val = (opt.value || opt.text || "").trim();
      if (!val || /اختر|أخرى|غير ذلك|custom/i.test(val)) continue;
      list.push(val);
      if (max && list.length >= max) break;
    }
    return list;
  }

  function detectIntent(raw) {
    const q = toWesternDigits(raw).trim().toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه");
    if (/(عايز|عاوز|ابغي|أرغب|اريد|كيف|ازاي|ممكن)?\s*(اضيف|اضافه|احط|انزل|نشر|ادخال)\s*(منتج|صنف|خدمه جديده|بضاعه|سلعه)/.test(q)) {
      return "product";
    }
    if (/(عايز|عاوز|اريد|كيف|ازاي|ممكن)?\s*(اسجل|اضيف|اضافه|افتح|انشئ|اعمل)\s*(نشاط|محل|متجر|عياده|صيدليه|ورشه|مشروع|صفحه)/.test(q)) {
      return "listing";
    }
    if (/^(سجل نشاطي|اضف نشاط|اضافة نشاط)$/.test(q)) return "listing";
    if (/^(اضف منتج|اضافة منتج|اضف منتجا)$/.test(q)) return "product";
    return "";
  }

  function setInputPlaceholder(text) {
    const inp = document.getElementById("ai-chat-input");
    if (inp) inp.placeholder = text || "اسألني: محتاج سباك في الصوة...";
  }

  function resetWizard(silent) {
    active = null;
    clearDraft();
    setInputPlaceholder("اسألني: محتاج سباك في الصوة...");
    if (!silent) {
      appendBotCard(
        `<div class="gb-badge">✨ مساعد البناء المحلي</div>` +
        `<p>تمام، ألغينا الخطوات. تقدر تسألني أي سؤال تاني أو تبدأ من جديد في أي وقت.</p>`
      );
    }
  }

  function startWizard(kind) {
    const modal = document.getElementById("modal-ai-concierge");
    if (modal && modal.classList.contains("hidden")) {
      modal.classList.remove("hidden");
    }
    let resumed = null;
    try {
      const saved = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
      if (saved && saved.kind === kind && saved.step > 0 && saved.data && Object.keys(saved.data).length > 0) {
        resumed = saved;
      }
    } catch (_) {}
    active = resumed
      ? { kind: resumed.kind, step: resumed.step, data: resumed.data, awaitingCustom: "" }
      : { kind, step: 0, data: {}, awaitingCustom: "" };
    saveDraft();
    appendUserBubble(kind === "listing" ? "🏪 سجّل نشاطي خطوة بخطوة" : "📦 أضف منتجاً لنشاطي");
    if (resumed) {
      appendBotCard(`<div class="gb-badge">♻️ استكمال المسودة السابقة</div><p>رجعناك من نفس الخطوة اللي وقفت عندها عشان متعيدش الكتابة.</p>`);
    }
    renderCurrentStep();
  }

  function getListingSteps() {
    const cats = readSelectOptions("reg-cat", 8);
    const catChips = cats.length ? cats : ["مطاعم ومأكولات", "صيدليات وعيادات", "سوبر ماركت وبقالة", "مكتبات وقرطاسية وطباعة", "كهرباء وسباكة"];
    const villages = GB_POPULAR_VILLAGES.slice();
    return [
      {
        key: "name",
        title: "الخطوة 1 من 7",
        prompt: "ممتاز! هبني معاك صفحة نشاطك في دقيقة 🌟\nإيه <strong>اسم النشاط التجاري أو صاحب المهنة</strong>؟",
        placeholder: "مثال: ورشة النور للكهرباء",
        required: true
      },
      {
        key: "category",
        title: "الخطوة 2 من 7",
        prompt: "حلو جدًا! اختار <strong>مجال / تصنيف النشاط</strong> (أو اكتبه لو مش موجود):",
        chips: catChips,
        placeholder: "اختار من فوق أو اكتب المجال...",
        required: true
      },
      {
        key: "village",
        title: "الخطوة 3 من 7",
        prompt: "موجود في أي <strong>قرية أو منطقة</strong>؟",
        chips: villages,
        placeholder: "اختار من فوق أو اكتب اسم القرية...",
        required: true
      },
      {
        key: "phone",
        title: "الخطوة 4 من 7",
        prompt: "إيه <strong>رقم الهاتف أو واتساب</strong> اللي العملاء يتواصلوا عليه؟",
        placeholder: "مثال: 01012345678",
        required: true,
        validate: v => cleanPhone(v).replace(/^\+/, "").length >= 10
          ? ""
          : "من فضلك اكتب رقم هاتف صحيح (10 أرقام على الأقل)."
      },
      {
        key: "address",
        title: "الخطوة 5 من 7",
        prompt: "إيه <strong>العنوان أو العلامة المميزة</strong> للوصول ليك بسهولة؟",
        placeholder: "مثال: أمام سنترال الصوة - بجوار المسجد الكبير",
        required: true
      },
      {
        key: "hours",
        title: "الخطوة 6 من 7",
        prompt: "إيه <strong>مواعيد العمل</strong> اليومية؟",
        chips: GB_HOURS_CHIPS,
        placeholder: "مثال: يومياً 9 ص - 11 م",
        required: true
      },
      {
        key: "offer",
        title: "الخطوة 7 من 7 (اختياري)",
        prompt: "تحب تضيف <strong>عرض ترحيبي أو خصم حالي</strong> يجذب الزباين؟ (أو اضغط تخطي)",
        placeholder: "مثال: خصم 15% لأهالي الصوة",
        optional: true
      }
    ];
  }

  function getProductSteps() {
    return [
      {
        key: "name",
        title: "الخطوة 1 من 3",
        prompt: "يلا نضيف منتجك الجديد لنشاطك بسرعة 📦\nإيه <strong>اسم المنتج أو الخدمة</strong>؟",
        placeholder: "مثال: طباعة ملونة، تورتة، باقة صيانة...",
        required: true
      },
      {
        key: "price",
        title: "الخطوة 2 من 3",
        prompt: "كام <strong>السعر بالجنيه</strong>؟ (اختار من الأزرار أو اكتب السعر):",
        chips: GB_PRICE_CHIPS,
        placeholder: "مثال: 150 أو حسب الطلب",
        required: true
      },
      {
        key: "desc",
        title: "الخطوة 3 من 3 (اختياري)",
        prompt: "اكتب <strong>وصف مختصر</strong> يوضح المميزات للعميل (أو اضغط تخطي):",
        placeholder: "مثال: توصيل فوري خلال ساعة داخل القرية",
        optional: true
      }
    ];
  }

  function getSteps() {
    if (!active) return [];
    return active.kind === "listing" ? getListingSteps() : getProductSteps();
  }

  function controlsHtml(stepObj, stepIndex) {
    const btns = [];
    if (stepObj.optional) {
      btns.push(`<button type="button" class="gb-ctrl-btn gb-skip" data-gb-action="skip">تخطي ↵</button>`);
    }
    if (stepIndex > 0) {
      btns.push(`<button type="button" class="gb-ctrl-btn" data-gb-action="back">→ رجوع خطوة</button>`);
    }
    btns.push(`<button type="button" class="gb-ctrl-btn gb-cancel" data-gb-action="cancel">إلغاء</button>`);
    return `<div class="gb-controls">${btns.join("")}</div>`;
  }

  function renderCurrentStep() {
    if (!active) return;
    const steps = getSteps();
    if (active.step >= steps.length) {
      renderSummary();
      return;
    }
    const st = steps[active.step];
    const pct = Math.round(((active.step + 1) / steps.length) * 100);
    setInputPlaceholder(st.placeholder || "اكتب إجابتك هنا...");

    const chipsHtml = st.chips && st.chips.length
      ? `<div class="gb-chips">${st.chips.map(c => `<button type="button" class="gb-chip" data-gb-pick="${escHtml(c)}">${escHtml(c)}</button>`).join("")}</div>`
      : "";

    appendBotCard(`
      <div class="gb-head">
        <span class="gb-badge">⚡ ${active.kind === "listing" ? "منشئ النشاط" : "منشئ المنتج"} • ${escHtml(st.title)}</span>
        <div class="gb-progress"><span style="width:${pct}%"></span></div>
      </div>
      <p class="gb-prompt">${st.prompt.replace(/\n/g, "<br>")}</p>
      ${chipsHtml}
      ${controlsHtml(st, active.step)}
    `);
  }

  function renderSummary() {
    if (!active) return;
    setInputPlaceholder("اسألني: محتاج سباك في الصوة...");
    const d = active.data;
    if (active.kind === "listing") {
      appendBotCard(`
        <div class="gb-badge gb-badge-ok">✅ نشاطك جاهز للمراجعة والإرسال</div>
        <div class="gb-summary">
          <div class="gb-sum-title">${escHtml(d.name)}</div>
          <div class="gb-sum-row"><span>التصنيف:</span> <strong>${escHtml(d.category)}</strong></div>
          <div class="gb-sum-row"><span>القرية / المنطقة:</span> <strong>${escHtml(d.village)}</strong></div>
          <div class="gb-sum-row"><span>واتساب / هاتف:</span> <strong dir="ltr">${escHtml(cleanPhone(d.phone))}</strong></div>
          <div class="gb-sum-row"><span>العنوان:</span> <strong>${escHtml(d.address)}</strong></div>
          <div class="gb-sum-row"><span>المواعيد:</span> <strong>${escHtml(d.hours)}</strong></div>
          ${d.offer ? `<div class="gb-sum-row"><span>العرض الترحيبي:</span> <strong>${escHtml(d.offer)}</strong></div>` : ""}
        </div>
        <div class="gb-actions">
          <button type="button" class="gb-btn-primary" data-gb-action="apply-listing">فتح نموذج الإرسال جاهزاً ←</button>
          <button type="button" class="gb-ctrl-btn" data-gb-action="back">→ تعديل</button>
          <button type="button" class="gb-ctrl-btn gb-cancel" data-gb-action="cancel">إلغاء</button>
        </div>
      `);
    } else {
      appendBotCard(`
        <div class="gb-badge gb-badge-ok">✅ منتجك جاهز للمعاينة والحفظ</div>
        <div class="gb-summary">
          <div class="gb-sum-title">${escHtml(d.name)}</div>
          <div class="gb-sum-row"><span>السعر:</span> <strong>${escHtml(fmtPrice(d.price))}</strong></div>
          ${d.desc ? `<div class="gb-sum-row"><span>الوصف:</span> <strong>${escHtml(d.desc)}</strong></div>` : ""}
        </div>
        <div class="gb-actions">
          <button type="button" class="gb-btn-primary" data-gb-action="apply-product">فتح صفحة المنتج جاهزةً ←</button>
          <button type="button" class="gb-ctrl-btn" data-gb-action="back">→ تعديل</button>
          <button type="button" class="gb-ctrl-btn gb-cancel" data-gb-action="cancel">إلغاء</button>
        </div>
      `);
    }
  }

  function handleAnswer(rawValue, fromSkip) {
    if (!active) return;
    const steps = getSteps();
    if (active.step >= steps.length) return;
    const st = steps[active.step];
    const val = fromSkip ? "" : String(rawValue || "").trim();

    if (!fromSkip && st.required && !val) {
      appendBotCard(`<p class="text-amber-800">⚠️ ${escHtml("من فضلك اكتب إجابة أو اختار من الأزرار للمتابعة.")}</p>`);
      return;
    }
    if (!fromSkip && st.validate) {
      const err = st.validate(val);
      if (err) {
        appendUserBubble(val);
        appendBotCard(`<p class="text-amber-800">⚠️ ${escHtml(err)}</p>${controlsHtml(st, active.step)}`);
        return;
      }
    }

    appendUserBubble(fromSkip ? "تخطي" : val);
    active.data[st.key] = st.key === "phone" ? cleanPhone(val) : val;
    active.step += 1;
    saveDraft();
    renderCurrentStep();
  }

  const DRAFT_KEY = "garak_builder_draft_v1";

  function normArSimple(s) {
    return String(s || "").toLowerCase()
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").trim();
  }

  function saveDraft() {
    try {
      if (active) sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ kind: active.kind, step: active.step, data: active.data }));
      else sessionStorage.removeItem(DRAFT_KEY);
    } catch (_) {}
  }

  function clearDraft() {
    try { sessionStorage.removeItem(DRAFT_KEY); } catch (_) {}
  }

  function setSelectOrCustom(selectId, customId, value) {
    const sel = document.getElementById(selectId);
    const cus = document.getElementById(customId);
    if (!sel) return;
    const target = String(value || "").trim();
    const nt = normArSimple(target);
    let matched = "";
    let otherVal = "";
    for (const opt of sel.options) {
      const ov = (opt.value || "").trim();
      const ot = (opt.text || "").trim();
      if (ov === target || ot === target || (nt.length >= 3 && (normArSimple(ot).includes(nt) || nt.includes(normArSimple(ot))))) {
        matched = ov;
        break;
      }
      if (/أخرى|اخرى|غير ذلك|custom/i.test(ot) || ov === "__custom__" || ov === "other") {
        otherVal = ov;
      }
    }
    if (matched) {
      sel.value = matched;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      if (cus) cus.value = "";
    } else if (otherVal) {
      sel.value = otherVal;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      if (cus) {
        cus.classList.remove("hidden");
        cus.value = target;
        cus.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
  }

  function openModeProvider() {
    if (typeof window.switchMode === "function") {
      try { window.switchMode("provider"); return; } catch (_) {}
    }
    const btn = document.querySelector('[data-mode="provider"]');
    if (btn) btn.click();
  }

  function closeAiModal() {
    const m = document.getElementById("modal-ai-concierge");
    if (m) m.classList.add("hidden");
  }

  function applyListingToForm() {
    if (!active || active.kind !== "listing") return;
    const d = active.data;
    active = null;
    clearDraft();
    setInputPlaceholder("اسألني: محتاج سباك في الصوة...");
    closeAiModal();
    openModeProvider();

    setTimeout(() => {
      const setVal = (id, v) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.value = v || "";
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      };
      setVal("reg-name", d.name);
      setSelectOrCustom("reg-cat", "reg-cat-custom", d.category);
      setSelectOrCustom("reg-village", "reg-village-custom", d.village);
      setVal("reg-phone", d.phone);
      setVal("reg-address", d.address);
      const is24 = /24/.test(d.hours || "");
      const cb24 = document.getElementById("reg-24h");
      if (cb24) {
        cb24.checked = is24;
        cb24.dispatchEvent(new Event("change", { bubbles: true }));
      }
      setVal("reg-hours", is24 ? "مفتوح 24 ساعة" : d.hours);
      setVal("reg-offer", d.offer || "");

      const form = document.getElementById("form-reg-listing");
      if (form) form.scrollIntoView({ behavior: "smooth", block: "center" });
      notify("تم ملء بيانات نشاطك ✅ راجعها وأضف صورة اختيارية ثم اضغط إرسال");
    }, 120);
  }

  function applyProductToForm() {
    if (!active || active.kind !== "product") return;
    const d = active.data;
    active = null;
    clearDraft();
    setInputPlaceholder("اسألني: محتاج سباك في الصوة...");
    closeAiModal();
    window.GARAK_openOwnShop?.();
    openModeProvider();
    document.getElementById("prov-tab-manage")?.click();

    setTimeout(() => {
      const nameEl = document.getElementById("item-name");
      const priceEl = document.getElementById("item-price");
      const descEl = document.getElementById("item-desc");
      if (nameEl) {
        nameEl.value = d.name || "";
        nameEl.dispatchEvent(new Event("input", { bubbles: true }));
      }
      if (priceEl) {
        priceEl.value = d.price || "";
        priceEl.dispatchEvent(new Event("input", { bubbles: true }));
      }
      if (descEl) {
        descEl.value = d.desc || "";
        descEl.dispatchEvent(new Event("input", { bubbles: true }));
      }
      const form = document.getElementById("form-add-item");
      if (form && form.offsetParent !== null) {
        form.scrollIntoView({ behavior: "smooth", block: "center" });
        notify("تم ملء بيانات المنتج ✅ أضف صورة اختيارية واضغط «إضافة لصفحتي»");
      } else {
        notify("سجّل دخولك واختر نشاطك أولاً لإضافة المنتج.");
      }
    }, 140);
  }

  function bindCardActions(scope) {
    scope.querySelectorAll("[data-gb-pick]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (!active) return;
        handleAnswer(btn.getAttribute("data-gb-pick") || "", false);
      });
    });
    scope.querySelectorAll("[data-gb-action]").forEach(btn => {
      btn.addEventListener("click", () => {
        const act = btn.getAttribute("data-gb-action");
        if (act === "skip") handleAnswer("", true);
        else if (act === "back") {
          if (!active) return;
          active.step = Math.max(0, active.step - 1);
          renderCurrentStep();
        } else if (act === "cancel") {
          resetWizard(false);
        } else if (act === "apply-listing") {
          applyListingToForm();
        } else if (act === "apply-product") {
          applyProductToForm();
        }
      });
    });
  }

  function init() {
    // 1. Bind starter chips inside #modal-ai-concierge
    document.querySelectorAll("[data-gb-start]").forEach(btn => {
      btn.addEventListener("click", () => {
        startWizard(btn.getAttribute("data-gb-start"));
      });
    });

    // 2. Intercept #form-ai-chat in capture phase ONLY when wizard is active or intent clearly matches
    const form = document.getElementById("form-ai-chat");
    const input = document.getElementById("ai-chat-input");
    if (form && input) {
      form.addEventListener("submit", e => {
        const text = (input.value || "").trim();
        if (active) {
          e.preventDefault();
          e.stopImmediatePropagation();
          input.value = "";
          if (/^(الغاء|إلغاء|كنسل|توقف|خروج)$/.test(text)) {
            appendUserBubble(text);
            resetWizard(false);
            return;
          }
          handleAnswer(text, false);
          return;
        }
        const intent = detectIntent(text);
        if (intent) {
          e.preventDefault();
          e.stopImmediatePropagation();
          input.value = "";
          startWizard(intent);
        }
      }, true);
    }

    // 3. Reset wizard silently when AI modal closes
    const closeBtn = document.getElementById("btn-close-ai-concierge");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => { active = null; });
    }
  }

  window.GARAK_BUILDER = { start: startWizard, cancel: () => resetWizard(false) };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
