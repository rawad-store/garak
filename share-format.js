/* === جارك | Garak — تنسيق موحّد لكل الرسائل والمشاركات (نصوص جاهزة للواتساب) ===
   v3.5.16: كل رسالة بقت بنفس الشكل — عنوان بولد، خط فاصل، سطور واضحة، ولينك في الآخر.
   القاعدة: *نص* = بولد في واتساب، وDIV = الخط الفاصل. */
(function () {
  "use strict";
  var DIV = "━━━━━━━━━━━━━━━";
  var BRAND = "جارك | Garak";

  function clean(v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim(); }
  function bold(v) { var t = clean(v); return t ? "*" + t + "*" : ""; }
  function line(emoji, label, value) {
    var v = clean(value);
    return v ? emoji + " " + bold(label + ":") + " " + v : "";
  }
  function bullet(emoji, text) {
    var t = clean(text);
    return t ? emoji + " " + t : "";
  }
  function push(list, item) { if (item) list.push(item); return list; }
  function brandName(brand) { return clean(brand) || BRAND; }
  function join(out) { return out.filter(Boolean).join("\n"); }

  function listing(l, opts) {
    opts = opts || {};
    var l2 = l || {};
    var name = clean(l2.name) || "نشاط";
    var out = [];
    // 1) افتتاحية لفت الانتباه: النشاط بقى على جارك
    out.push("🎉 " + bold(name + " بقى على " + brandName(opts.brand)));
    out.push("دليل أبوحماد وقراها — الأنشطة والتليفونات والعروض في مكان واحد");
    out.push(DIV);
    // 2) بيانات النشاط منظّمة
    var titleLine = "🏪 " + bold(name);
    var cat = clean(l2.category);
    if (cat) titleLine += " — " + cat;
    out.push(titleLine);
    var vill = clean(l2.village);
    var addr = clean(l2.address);
    if (vill && addr && addr.indexOf(vill) !== -1) vill = "";
    var loc = [vill, addr].filter(Boolean).join(" — ");
    push(out, loc ? "📍 " + loc : "");
    push(out, clean(l2.hours) ? "⏰ " + bold("المواعيد:") + " " + clean(l2.hours) : "");
    push(out, clean(l2.offer) ? "🔥 " + bold("عرض حالي:") + " " + clean(l2.offer) : "");
    var items = (l2.items || []).filter(function (it) { return it && clean(it.name); }).slice(0, 4);
    if (items.length) {
      out.push("\u200B");
      out.push(bold("أبرز اللي تقدّمه:"));
      items.forEach(function (it) {
        var price = clean(it.price);
        out.push("• " + clean(it.name) + (price ? " — " + price : ""));
      });
    }
    out.push(DIV);
    // 3) التواصل + الدعوة للتواصل بدون عمولة
    push(out, clean(l2.phone) ? "📞 " + bold(clean(l2.phone)) : "");
    out.push(clean(l2.phone) ? "💬 كلّمهم واتساب — بدون عمولة" : "💬 شوف التفاصيل وكلّمهم من " + brandName(opts.brand));
    // 4) اللينك
    if (opts.url) out.push("🔗 " + opts.url);
    return join(out);
  }

  function found(s, opts) {
    opts = opts || {};
    var x = s || {};
    var out = [];
    out.push("🔎 " + bold("لقيناها — " + brandName(opts.brand)));
    out.push(DIV);
    out.push("📦 " + bold(clean(x.item) || "حاجة طلبتها"));
    var place = [clean(x.shop), clean(x.village)].filter(Boolean).join(" — ");
    push(out, place ? "🏪 " + place : "");
    push(out, opts.statusText ? "🕒 " + bold("الحالة:") + " " + clean(opts.statusText) : "");
    push(out, opts.note ? "⚠️ " + clean(opts.note) : "");
    out.push(DIV);
    if (opts.url) out.push("🔗 " + opts.url);
    out.push("📲 افتح الكارت مباشرة — بدون تحميل أو تسجيل");
    return join(out);
  }

  function deal(d, opts) {
    opts = opts || {};
    var x = d || {};
    var out = [];
    out.push("⚡ " + bold("عرض خاطف — " + brandName(opts.brand)));
    out.push(DIV);
    push(out, x.title ? "🔥 " + bold(clean(x.title)) : "");
    var biz = [clean(x.bizName), clean(x.village)].filter(Boolean).join(" — ");
    push(out, biz ? "🏪 " + biz : "");
    push(out, clean(x.price) ? "💵 " + bold("السعر:") + " " + clean(x.price) : "");
    push(out, x.phone ? "📞 " + clean(x.phone) : "");
    out.push(DIV);
    out.push("⏳ العرض لفترة محدودة — لحق قبل ما يخلص");
    if (opts.url) out.push("🔗 " + opts.url);
    return join(out);
  }

  function reel(r, opts) {
    opts = opts || {};
    var x = r || {};
    var out = [];
    out.push("🎬 " + bold(clean(x.title) || "شرح سريع"));
    out.push(DIV);
    push(out, x.desc ? "📝 " + clean(x.desc) : "");
    out.push("⏱️ أقل من دقيقة — شرح عملي خطوة بخطوة");
    out.push(DIV);
    out.push("▶️ شاهد الريل: " + clean(opts.url || x.url || ""));
    out.push("📲 " + brandName(opts.brand) + " — دليل وخدمات أبوحماد وقراها");
    return join(out);
  }

  function app(opts) {
    opts = opts || {};
    var out = [];
    out.push("✨ " + bold(brandName(opts.brand) + " — دليل كل قرى مركز أبوحماد"));
    out.push(DIV);
    out.push("🔎 دوّر على أي محل أو صنايعي في ثانية");
    out.push("💬 كلّمهم واتساب مباشرة بدون عمولة");
    out.push("🛵 اطلب التوصيل لحد بابك");
    out.push("⚡ عروض خاطفة وأسعار اليوم أول بأول");
    out.push("🏪 عندك محل أو صنعة؟ ضيفه مجاناً");
    out.push(DIV);
    out.push("👇 افتح من هنا:");
    if (opts.url) out.push(opts.url);
    return join(out);
  }

  function digest(data) {
    var d = data || {};
    var out = [];
    out.push("☀️ " + bold("نشرة " + brandName(d.brand) + " اليومية" + (d.date ? " — " + clean(d.date) : "")));
    out.push("📍 أبوحماد • 34 قرية");
    out.push(DIV);
    push(out, d.pharmacy ? "💊 " + bold("صيدلية المناوبة:") + " " + clean(d.pharmacy) : "");
    push(out, d.notice ? "📣 " + bold("تنبيه اليوم:") + " " + clean(d.notice) : "");
    if (d.prices && d.prices.length) {
      out.push(bold("💹 أبرز الأسعار:"));
      d.prices.forEach(function (p) { out.push("• " + clean(p)); });
    }
    push(out, d.count ? "🏪 " + bold("الأنشطة المتاحة الآن:") + " " + d.count + " نشاط" : "");
    out.push(DIV);
    if (d.url) out.push("🔗 " + d.url);
    return join(out);
  }

  /* ==== رسائل التواصل والاستفسار ==== */

  function contact(opts) {
    var o = opts || {};
    var out = ["👋 " + bold("مرحباً")];
    out.push("وصلت لكم عبر " + bold(brandName(o.brand)) + " — دليل أبوحماد وقراها");
    out.push(DIV);
    if (clean(o.about)) out.push("📌 " + bold("بخصوص:") + " " + clean(o.about));
    out.push("🙏 أتمنى أعرف التفاصيل والمواعيد، وشكراً.");
    return join(out);
  }

  function itemAsk(l, item, opts) {
    opts = opts || {};
    var x = l || {}, it = item || {};
    var out = ["👋 " + bold("استفسار عن صنف — " + brandName(opts.brand))];
    out.push(DIV);
    out.push("🏪 " + bold("المحل:") + " " + (clean(x.name) || "نشاط") + (clean(x.village) ? " — " + clean(x.village) : ""));
    var price = clean(it.price);
    out.push("📦 " + bold("الصنف:") + " " + (clean(it.name) || "صنف") + (price ? " — " + price : ""));
    out.push(DIV);
    out.push("❓ متوفر دلوقتي؟ ولو فيه تفاصيل عن السعر أو المقاس ياريت.");
    if (opts.url) out.push("🔗 " + opts.url);
    return join(out);
  }

  /* ==== رسائل التوصيل ==== */

  function orderCourier(o, opts) {
    opts = opts || {};
    var x = o || {};
    var out = ["🛵 " + bold("طلب توصيل جديد — " + brandName(opts.brand))];
    out.push(DIV);
    push(out, x.pickup_place ? "📍 " + bold("من:") + " " + clean(x.pickup_place) : "");
    push(out, x.dropoff_area ? "🏠 " + bold("إلى:") + " " + clean(x.dropoff_area) : "");
    push(out, x.items_text ? "📦 " + bold("الطلب:") + " " + clean(x.items_text) : "");
    push(out, x.customer_name ? "👤 " + bold("العميل:") + " " + clean(x.customer_name) : "");
    push(out, x.customer_phone ? "📞 " + bold("تليفون:") + " " + clean(x.customer_phone) : "");
    out.push("💵 " + bold("الدفع:") + " عند الاستلام");
    out.push(DIV);
    out.push("⏱️ الطلب مستني مندوب — لو جاهز كلّم العميل على طول.");
    if (opts.url) out.push("🔗 " + opts.url);
    return join(out);
  }

  function orderCustomer(o, opts) {
    opts = opts || {};
    var x = o || {};
    var out = ["🛵 " + bold("طلب التوصيل بتاعك — " + brandName(opts.brand))];
    out.push(DIV);
    push(out, x.pickup_place ? "📍 " + bold("من:") + " " + clean(x.pickup_place) : "");
    push(out, x.dropoff_area ? "🏠 " + bold("إلى:") + " " + clean(x.dropoff_area) : "");
    push(out, x.items_text ? "📦 " + bold("الطلب:") + " " + clean(x.items_text) : "");
    push(out, opts.courierName ? "🧑‍🔧 " + bold("المندوب:") + " " + clean(opts.courierName) : "🧑‍🔧 " + bold("المندوب:") + " لسه بيتحدد");
    out.push("💵 " + bold("الدفع:") + " عند الاستلام");
    out.push(DIV);
    out.push("📞 لأي تعديل أو استفسار، رد على الرسالة دي.");
    return join(out);
  }

  function orderGreeting(o, opts) {
    opts = opts || {};
    var x = o || {};
    var out = ["👋 " + bold("أهلاً " + (clean(x.customer_name) || ""))];
    out.push("أنا " + bold("مندوب جارك") + " بخصوص طلب التوصيل");
    out.push(DIV);
    push(out, x.pickup_place ? "📍 " + bold("من:") + " " + clean(x.pickup_place) : "");
    push(out, x.dropoff_area ? "🏠 " + bold("إلى:") + " " + clean(x.dropoff_area) : "");
    push(out, x.items_text ? "📦 " + bold("الطلب:") + " " + clean(x.items_text) : "");
    out.push(DIV);
    out.push("⏱️ جاي في الطريق — لو محتاج تعدّل حاجة قولّي.");
    return join(out);
  }

  function orderReport(o, opts) {
    opts = opts || {};
    var x = o || {};
    var out = ["⚠️ " + bold("بلاغ عن طلب توصيل")];
    out.push(DIV);
    push(out, x.id ? "🆔 " + bold("رقم الطلب:") + " " + clean(x.id) : "");
    var path = [clean(x.pickup_place), clean(x.dropoff_area)].filter(Boolean).join(" ← ");
    push(out, path ? "📍 " + bold("المسار:") + " " + path : "");
    push(out, x.customer_name ? "👤 " + bold("العميل:") + " " + clean(x.customer_name) + (clean(x.customer_phone) ? " (" + clean(x.customer_phone) + ")" : "") : "");
    push(out, x.items_text ? "📦 " + bold("الطلب:") + " " + clean(x.items_text) : "");
    out.push(DIV);
    out.push("📝 " + bold("المشكلة:") + " ");
    return join(out);
  }

  function courierReport(c, opts) {
    opts = opts || {};
    var x = c || {};
    var out = ["⚠️ " + bold("بلاغ/ملاحظة عن مندوب توصيل")];
    out.push(DIV);
    push(out, x.name ? "👤 " + bold("الاسم:") + " " + clean(x.name) : "");
    var v = [clean(x.vehicle), clean(x.village)].filter(Boolean).join(" • ");
    push(out, v ? "🛵 " + v : "");
    push(out, x.phone ? "📞 " + bold("تليفون:") + " " + clean(x.phone) : "");
    push(out, x.id ? "🆔 " + bold("المعرّف:") + " " + clean(x.id) : "");
    out.push(DIV);
    out.push("📝 " + bold("السبب:") + " ");
    return join(out);
  }

  function courierRequest(c, opts) {
    opts = opts || {};
    var x = c || {};
    var out = ["🛵 " + bold("محتاج مندوب — " + brandName(opts.brand))];
    out.push(DIV);
    push(out, x.name ? "👋 " + bold("أهلاً " + clean(x.name)) : "👋 " + bold("أهلاً"));
    var info = [clean(x.vehicle), clean(x.village)].filter(Boolean).join(" • ");
    push(out, info ? "🛵 " + info : "");
    out.push("📦 عندي طلب عايز أبعته — متاح دلوقتي؟");
    return join(out);
  }

  function cart(shop, opts) {
    opts = opts || {};
    var s = shop || {};
    var out = ["🛒 " + bold("طلب جديد — " + brandName(opts.brand))];
    out.push(DIV);
    out.push("🏪 " + bold(clean(s.name) || "المحل"));
    (opts.rows || []).forEach(function (r) { if (r) out.push("• " + r); });
    out.push(DIV);
    if (opts.total) out.push("💰 " + bold("الإجمالي التقريبي:") + " " + opts.total);
    if (opts.method) out.push("🚚 " + bold("الاستلام:") + " " + opts.method);
    if (opts.address) out.push("📍 " + bold("العنوان:") + " " + opts.address);
    if (opts.note) out.push("📝 " + bold("ملاحظة:") + " " + opts.note);
    out.push("🙏 في انتظار تأكيد الطلب.");
    return join(out);
  }

  function flashClaim(d, opts) {
    opts = opts || {};
    var x = d || {};
    var out = ["⚡ " + bold("عرض خاطف — " + brandName(opts.brand))];
    out.push(DIV);
    push(out, x.title ? "🔥 " + bold(clean(x.title)) : "");
    var biz = [clean(x.bizName), clean(x.village)].filter(Boolean).join(" — ");
    push(out, biz ? "🏪 " + biz : "");
    push(out, clean(x.price) ? "💵 " + bold("السعر:") + " " + clean(x.price) : "");
    out.push(DIV);
    out.push("👋 شاهدت العرض على " + brandName(opts.brand) + " وعايز أحجزه.");
    if (opts.url) out.push("🔗 " + opts.url);
    return join(out);
  }

  function renewal(opts) {
    opts = opts || {};
    var out = ["👑 " + bold("تجديد اشتراك «مميز» — " + brandName(opts.brand))];
    out.push(DIV);
    push(out, opts.name ? "🏪 " + bold("النشاط:") + " " + clean(opts.name) : "");
    push(out, opts.ends ? "📅 " + bold("ينتهي:") + " " + clean(opts.ends) : "");
    push(out, opts.price ? "💵 " + bold("التجديد:") + " " + clean(opts.price) : "");
    out.push(DIV);
    out.push("🙏 لو عايز تجدد، رد على الرسالة دي وهنفعّله على طول.");
    return join(out);
  }

  function notif(n, opts) {
    opts = opts || {};
    var x = n || {};
    var out = ["🔔 " + bold("إشعار — " + brandName(opts.brand))];
    out.push(DIV);
    push(out, x.title ? "📌 " + bold(clean(x.title)) : "");
    push(out, x.detail ? "📝 " + clean(x.detail) : "");
    push(out, x.time ? "🕒 " + clean(x.time) : "");
    return join(out);
  }

  function basket(lines, opts) {
    opts = opts || {};
    var out = ["🛒 " + bold("قائمة مشتريات — " + brandName(opts.brand))];
    out.push(DIV);
    (lines || []).forEach(function (l) { if (l) out.push("• " + clean(l)); });
    out.push(DIV);
    if (opts.total) out.push("💰 " + bold("الإجمالي التقديري:") + " " + opts.total);
    if (opts.url) out.push("🔗 " + opts.url);
    return join(out);
  }

  window.GKShare = {
    DIV: DIV, BRAND: BRAND,
    listing: listing, found: found, deal: deal, reel: reel, app: app, digest: digest,
    contact: contact, itemAsk: itemAsk,
    orderCourier: orderCourier, orderCustomer: orderCustomer, orderGreeting: orderGreeting,
    orderReport: orderReport, courierReport: courierReport, courierRequest: courierRequest,
    cart: cart, flashClaim: flashClaim, renewal: renewal, notif: notif, basket: basket
  };
})();
