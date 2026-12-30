/* === جارك | Garak — تنسيق موحّد لكل الرسائل والمشاركات (نصوص جاهزة للواتساب) === */
(function () {
  "use strict";
  var DIV = "━━━━━━━━━━━━━━━";
  var BRAND = "جارك | Garak";

  function clean(v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim(); }
  function line(emoji, label, value) {
    var v = clean(value);
    return v ? emoji + " " + label + ": " + v : "";
  }
  function bullet(emoji, text) {
    var t = clean(text);
    return t ? emoji + " " + t : "";
  }
  function push(list, item) { if (item) list.push(item); return list; }
  function brandName(brand) { return clean(brand) || BRAND; }

  function listing(l, opts) {
    opts = opts || {};
    var l2 = l || {};
    var name = clean(l2.name) || "نشاط";
    var out = [];
    // 1) افتتاحية لفت الانتباه: النشاط بقى على جارك
    out.push("🎉 *" + name + "* بقى على *" + brandName(opts.brand) + "*");
    out.push("دليل أبوحماد وقراها — الأنشطة والتليفونات والعروض في مكان واحد");
    out.push(DIV);
    // 2) بيانات النشاط منظّمة
    var titleLine = "🏪 *" + name + "*";
    var cat = clean(l2.category);
    if (cat) titleLine += " — " + cat;
    out.push(titleLine);
    var vill = clean(l2.village);
    var addr = clean(l2.address);
    if (vill && addr && addr.indexOf(vill) !== -1) vill = "";
    var loc = [vill, addr].filter(Boolean).join(" — ");
    push(out, loc ? "📍 " + loc : "");
    push(out, clean(l2.hours) ? "⏰ المواعيد: " + clean(l2.hours) : "");
    push(out, clean(l2.offer) ? "🔥 *عرض حالي:* " + clean(l2.offer) : "");
    var items = (l2.items || []).filter(function (it) { return it && clean(it.name); }).slice(0, 4);
    if (items.length) {
      out.push("\u200B");
      out.push("أبرز اللي تقدّمه:");
      items.forEach(function (it) {
        var price = clean(it.price);
        out.push("• " + clean(it.name) + (price ? " — " + price : ""));
      });
    }
    out.push(DIV);
    // 3) التواصل + الدعوة للتواصل بدون عمولة
    push(out, clean(l2.phone) ? "📞 " + clean(l2.phone) : "");
    out.push(clean(l2.phone) ? "💬 كلّمهم واتساب — *بدون عمولة*" : "💬 شوف التفاصيل وكلّمهم من *" + brandName(opts.brand) + "*");
    // 4) اللينك
    if (opts.url) out.push("🔗 " + opts.url);
    return out.filter(Boolean).join("\n");
  }

  function found(s, opts) {
    opts = opts || {};
    var x = s || {};
    var out = [];
    out.push("🔎 *لقيناها — " + brandName(opts.brand) + "*");
    out.push(DIV);
    out.push("📦 *" + (clean(x.item) || "حاجة طلبتها") + "*");
    var place = [clean(x.shop), clean(x.village)].filter(Boolean).join(" — ");
    push(out, place ? "🏪 " + place : "");
    push(out, opts.statusText ? "🕒 الحالة: " + clean(opts.statusText) : "");
    push(out, opts.note ? "⚠️ " + clean(opts.note) : "");
    out.push(DIV);
    if (opts.url) out.push("🔗 " + opts.url);
    out.push("📲 افتح الكارت مباشرة — بدون تحميل أو تسجيل");
    return out.filter(Boolean).join("\n");
  }

  function deal(d, opts) {
    opts = opts || {};
    var x = d || {};
    var out = [];
    out.push("⚡ *عرض خاطف — " + brandName(opts.brand) + "*");
    out.push(DIV);
    push(out, x.title ? "🔥 *" + clean(x.title) + "*" : "");
    var biz = [clean(x.bizName), clean(x.village)].filter(Boolean).join(" — ");
    push(out, biz ? "🏪 " + biz : "");
    push(out, x.phone ? "📞 " + clean(x.phone) : "");
    out.push(DIV);
    out.push("⏳ العرض لفترة محدودة — لحق قبل ما يخلص");
    if (opts.url) out.push("🔗 " + opts.url);
    return out.filter(Boolean).join("\n");
  }

  function reel(r, opts) {
    opts = opts || {};
    var x = r || {};
    var out = [];
    out.push("🎬 *" + (clean(x.title) || "شرح سريع") + "*");
    out.push(DIV);
    push(out, x.desc ? "📝 " + clean(x.desc) : "");
    out.push("⏱️ أقل من دقيقة — شرح عملي خطوة بخطوة");
    out.push(DIV);
    out.push("▶️ شاهد الريل: " + clean(opts.url || x.url || ""));
    out.push("📲 *" + brandName(opts.brand) + "* — دليل وخدمات أبوحماد وقراها");
    return out.filter(Boolean).join("\n");
  }

  function app(opts) {
    opts = opts || {};
    var out = [];
    out.push("✨ *" + brandName(opts.brand) + "* — دليل كل قرى مركز أبوحماد");
    out.push(DIV);
    out.push("🔎 دوّر على أي محل أو صنايعي في ثانية");
    out.push("💬 كلّمهم واتساب مباشرة *بدون عمولة*");
    out.push("🛵 اطلب التوصيل لحد بابك");
    out.push("⚡ عروض خاطفة وأسعار اليوم أول بأول");
    out.push("🏪 عندك محل أو صنعة؟ ضيفه *مجاناً*");
    out.push(DIV);
    out.push("👇 افتح من هنا:");
    if (opts.url) out.push(opts.url);
    return out.filter(Boolean).join("\n");
  }

  function digest(data) {
    var d = data || {};
    var out = [];
    out.push("☀️ *نشرة " + brandName(d.brand) + " اليومية*" + (d.date ? " — " + clean(d.date) : ""));
    out.push("📍 أبوحماد • 34 قرية");
    out.push(DIV);
    push(out, d.pharmacy ? "💊 صيدلية المناوبة: " + clean(d.pharmacy) : "");
    push(out, d.notice ? "📣 تنبيه اليوم: " + clean(d.notice) : "");
    if (d.prices && d.prices.length) {
      out.push("💹 *أبرز الأسعار:*");
      d.prices.forEach(function (p) { out.push("• " + clean(p)); });
    }
    push(out, d.count ? "🏪 الأنشطة المتاحة الآن: " + d.count + " نشاط" : "");
    out.push(DIV);
    if (d.url) out.push("🔗 " + d.url);
    return out.filter(Boolean).join("\n");
  }

  function contact(opts) {
    var o = opts || {};
    var out = ["مرحباً 👋", "وصلت لكم عبر منصة *" + brandName(o.brand) + "* — دليل أبوحماد وقراها"];
    if (clean(o.about)) out.push("📌 بخصوص: *" + clean(o.about) + "*");
    out.push("🙏 أتمنى أعرف التفاصيل والمواعيد، وشكراً.");
    return out.join("\n");
  }

  window.GKShare = { DIV: DIV, BRAND: BRAND, listing: listing, found: found, deal: deal, reel: reel, app: app, digest: digest, contact: contact };
})();
