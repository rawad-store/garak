/* === GARAK v167 — شروحات جارك بالفيديو (25 ريلز) ===
   Self-contained, zero-bloat, fast interactive showcase module.
   No external thumbnails (0ms load), strict XSS escaping, native RTL.
*/
(function () {
  "use strict";

  const REELS = [
    {
      num: "01",
      cat: "intro",
      catLabel: "تعريف بجارك",
      icon: "📲",
      grad: "linear-gradient(145deg,#0b1e33 0%,#12406b 55%,#1f7bb5 100%)",
      accent: "#ffd100",
      title: "ثبّت جارك على شاشتك",
      desc: "خطوتين وتلاقي أيقونة جارك على شاشتك — تفتح أسرع وتوصلك الإشعارات.",
      url: "https://www.facebook.com/share/r/1KB9Zim8Qa/"
    },
    {
      num: "02",
      cat: "intro",
      catLabel: "تعريف بجارك",
      icon: "🔔",
      grad: "linear-gradient(145deg,#0c2036 0%,#14456f 55%,#2280b8 100%)",
      accent: "#ffd100",
      title: "فعّل تنبيهات جارك",
      desc: "خطوتين وتوصلك تنبيهات الطلبات والتسجيلات — حتى والتطبيق مقفول.",
      url: "https://www.facebook.com/share/r/1EbFkDEaQD/"
    },
    {
      num: "03",
      cat: "intro",
      catLabel: "تعريف بجارك",
      icon: "🤖",
      grad: "linear-gradient(145deg,#0b1b2e 0%,#133f66 55%,#1f7fae 100%)",
      accent: "#ffd100",
      title: "اسأل مساعد جارك الذكي",
      desc: "اكتب اللي محتاجه بالعامية — المساعد يلاقيلك المحل أو الخدمة في ثانية.",
      url: "https://www.facebook.com/share/r/1FWPa9DUKP/"
    },
    {
      num: "04",
      cat: "intro",
      catLabel: "تعريف بجارك",
      icon: "🧭",
      grad: "linear-gradient(145deg,#0f2942 0%,#164a8a 60%,#1d6ec2 100%)",
      accent: "#ffd100",
      title: "إيه هو جارك؟",
      desc: "اتعرّف على دليل المحلات والحرفيين وخدمات التوصيل.",
      url: "https://www.facebook.com/share/r/1AKJEMXG2a/"
    },
    {
      num: "05",
      cat: "intro",
      catLabel: "تعريف بجارك",
      icon: "🎬",
      grad: "linear-gradient(145deg,#0b1d36 0%,#133d73 52%,#047857 100%)",
      accent: "#ffd100",
      title: "تعرّف على جارك — الدليل الرسمي",
      desc: "أول فيديو تشوفه: جولة كاملة وسريعة في جارك لأهل مركز أبوحماد.",
      url: "https://www.facebook.com/share/r/18qG1JProi/"
    },
    {
      num: "06",
      cat: "intro",
      catLabel: "تعريف بجارك",
      icon: "📍",
      grad: "linear-gradient(145deg,#0f2942 0%,#123b66 55%,#2a7fb8 100%)",
      accent: "#ffd100",
      title: "نبذة عن فكرة جارك",
      desc: "الفكرة في دقيقة: دليل أهل البلد، مين عنده، وتوصيل بدون عمولة.",
      url: "https://www.facebook.com/share/r/1BUBDGCai6/"
    },
    {
      num: "07",
      cat: "delivery",
      catLabel: "اطلب توصيل",
      icon: "🛵",
      grad: "linear-gradient(145deg,#0b1f38 0%,#153f6e 58%,#1d6ec2 100%)",
      accent: "#ffd100",
      title: "طريقة اطلب توصيل",
      desc: "خطوة بخطوة: اطلب مندوب، تابع الطلب، وأكّد التسليم بكود الاستلام.",
      url: "https://www.facebook.com/share/r/1RZBrTB9Qg/"
    },
    {
      num: "08",
      cat: "merchants",
      catLabel: "للمحلات",
      icon: "🏪",
      grad: "linear-gradient(145deg,#78350f 0%,#b45309 55%,#f59e0b 100%)",
      accent: "#fef3c7",
      title: "عندك محل أو حِرفة؟",
      desc: "شوف إزاي تضيف نشاطك لدليل جارك.",
      url: "https://www.facebook.com/share/r/1AceusbtUf/"
    },
    {
      num: "09",
      cat: "merchants",
      catLabel: "للمحلات",
      icon: "🚀",
      grad: "linear-gradient(145deg,#6b2c0c 0%,#d97706 55%,#f59e0b 100%)",
      accent: "#fef9c3",
      title: "وصّل نشاطك لكل أهل المركز",
      desc: "خلّي محلك أو حرفتك يظهر لكل أهالي مركز أبوحماد ويزوّد طلباتك.",
      url: "https://www.facebook.com/share/r/1K2N5kcftV/"
    },
    {
      num: "10",
      cat: "merchants",
      catLabel: "للمحلات",
      icon: "🤖",
      grad: "linear-gradient(145deg,#0f2342 0%,#164a8a 55%,#2563eb 100%)",
      accent: "#ffd100",
      title: "سجّل نشاطك ومنتجاتك بالمساعد الذكي",
      desc: "اضغط «سجّل نشاطي» أو «أضف منتجاً» وجاوب على الأسئلة فقط.",
      url: "https://www.facebook.com/share/r/1JfrPgFt6E/"
    },
    {
      num: "11",
      cat: "merchants",
      catLabel: "للمحلات",
      icon: "🔗",
      grad: "linear-gradient(145deg,#12233b 0%,#1b4a7a 58%,#2b86c5 100%)",
      accent: "#ffd100",
      title: "اطلب ربط النشاط",
      desc: "نشاطك موجود في الدليل؟ اربطه بحسابك في خطوتين وخُد لوحة التحكم كاملة.",
      url: "https://www.facebook.com/share/r/1AKJ9awBUy/"
    },
    {
      num: "12",
      cat: "merchants",
      catLabel: "للمحلات",
      icon: "✅",
      grad: "linear-gradient(145deg,#0d2338 0%,#17497a 56%,#1f79b8 100%)",
      accent: "#ffd100",
      title: "ربط نشاطك بحسابك",
      desc: "بعد موافقة الإدارة: صفحتك بقت تحت إيدك — تعدّل، تضيف منتجات، وتتابع الأرقام.",
      url: "https://www.facebook.com/share/r/1A7v3RKweG/"
    },
    {
      num: "13",
      cat: "merchants",
      catLabel: "للمحلات",
      icon: "🖨️",
      grad: "linear-gradient(145deg,#312e81 0%,#4338ca 55%,#6366f1 100%)",
      accent: "#e0e7ff",
      title: "الحبر خلص؟",
      desc: "دور على مكتبة مفتوحة واتصل قبل ما تنزل.",
      url: "https://www.facebook.com/share/r/1LKQdA8EyP/"
    },
    {
      num: "14",
      cat: "merchants",
      catLabel: "للمحلات",
      icon: "🖨️",
      grad: "linear-gradient(145deg,#102a44 0%,#1a4f7d 56%,#2a8bc4 100%)",
      accent: "#ffd100",
      title: "بطاقة QR جاهزة للطباعة",
      desc: "من صفحة نشاطك → المزيد: نزّل بطاقة QR واطبعها وحطها على المحل.",
      url: "https://www.facebook.com/share/r/1F6xbT8mXq/"
    },
    {
      num: "15",
      cat: "couriers",
      catLabel: "للمندوبين",
      icon: "🛵",
      grad: "linear-gradient(145deg,#0c4a6e 0%,#0369a1 55%,#0ea5e9 100%)",
      accent: "#e0f2fe",
      title: "سجّل كمندوب",
      desc: "خطوات تقديم طلب التسجيل كمندوب توصيل.",
      url: "https://www.facebook.com/share/r/18z7VgqCN2/"
    },
    {
      num: "16",
      cat: "couriers",
      catLabel: "للمندوبين",
      icon: "⚡",
      grad: "linear-gradient(145deg,#1e3a8a 0%,#1d4ed8 55%,#3b82f6 100%)",
      accent: "#ffd100",
      title: "وصّل في وقت فراغك",
      desc: "اختار وسيلتك، سجّل للتوصيل، وحدّد إمتى تكون متاح.",
      url: "https://www.facebook.com/share/r/1ELdtLvi82/"
    },
    {
      num: "17",
      cat: "couriers",
      catLabel: "للمندوبين",
      icon: "⏰",
      grad: "linear-gradient(145deg,#18181b 0%,#27272a 55%,#164a8a 100%)",
      accent: "#ffd100",
      title: "اشتغل بوقتك",
      desc: "سجّل نشاطك أو قدّم للتوصيل وحدّد مواعيدك.",
      url: "https://www.facebook.com/share/r/1ETZ7WNebg/"
    },
    {
      num: "18",
      cat: "village",
      catLabel: "مميزات القرى",
      icon: "📝",
      grad: "linear-gradient(145deg,#0f2a3f 0%,#1a5578 56%,#2b8bb0 100%)",
      accent: "#ffd100",
      title: "تعرف محل أو حرفي في قريتك؟",
      desc: "اكتب اسمه في جارك — التسجيل مجاني، وأهل قريتك يوصلوا له على طول.",
      url: "https://www.facebook.com/share/r/1CVZEfAn39/"
    },
    {
      num: "19",
      cat: "village",
      catLabel: "مميزات القرى",
      icon: "🏘️",
      grad: "linear-gradient(145deg,#0e2742 0%,#17507f 57%,#2b8fc9 100%)",
      accent: "#ffd100",
      title: "فلتر القرى ولوحة الترتيب",
      desc: "اختار قريتك، شوف أكتر القرى تفاعلًا، وسجّل نشاطك مجانًا في دقيقة.",
      url: "https://www.facebook.com/share/r/1DYewmB8zT/"
    },
    {
      num: "20",
      cat: "village",
      catLabel: "مميزات القرى",
      icon: "📣",
      grad: "linear-gradient(145deg,#064e3b 0%,#047857 60%,#10b981 100%)",
      accent: "#d1fae5",
      title: "مين عنده؟",
      desc: "بتدور على حاجة أو محتاج خدمة؟ شوف إزاي تكتب طلبك.",
      url: "https://www.facebook.com/share/r/1FpM29MpnQ/"
    },
    {
      num: "21",
      cat: "village",
      catLabel: "مميزات القرى",
      icon: "💬",
      grad: "linear-gradient(145deg,#054032 0%,#059669 55%,#10b981 100%)",
      accent: "#fef08a",
      title: "لأهل البلد: اسأل واتواصل واتساب",
      desc: "اطلب أي حاجة وتواصل مباشرة مع المحلات والحرفيين بدون عمولة.",
      url: "https://www.facebook.com/share/r/1L8CoDuauP/"
    },
    {
      num: "22",
      cat: "village",
      catLabel: "مميزات القرى",
      icon: "✅",
      grad: "linear-gradient(145deg,#14532d 0%,#15803d 55%,#22c55e 100%)",
      accent: "#dcfce7",
      title: "لقيناها",
      desc: "شارك المكان اللي لقيت فيه الحاجة مع جيرانك.",
      url: "https://www.facebook.com/share/r/1CxarFehKq/"
    },
    {
      num: "23",
      cat: "village",
      catLabel: "مميزات القرى",
      icon: "🥖",
      grad: "linear-gradient(145deg,#7c2d12 0%,#c2410c 55%,#fb923c 100%)",
      accent: "#ffedd5",
      title: "العروض الخاطفة للمخابز",
      desc: "إزاي تنشر عرض آخر اليوم وتحدّد مدته.",
      url: "https://www.facebook.com/share/r/1MuZ3yLQs2/"
    },
    {
      num: "24",
      cat: "village",
      catLabel: "مميزات القرى",
      icon: "🛒",
      grad: "linear-gradient(145deg,#134e4a 0%,#0f766e 55%,#14b8a6 100%)",
      accent: "#ccfbf1",
      title: "العروض الخاطفة للسوبر ماركت",
      desc: "مثال لعرض على باقة سلع يومية.",
      url: "https://www.facebook.com/share/r/19n94v64Cw/"
    },
    {
      num: "25",
      cat: "village",
      catLabel: "مميزات القرى",
      icon: "🍎",
      grad: "linear-gradient(145deg,#365314 0%,#4d7c0f 55%,#84cc16 100%)",
      accent: "#ecfccb",
      title: "العروض الخاطفة للخضار والفاكهة",
      desc: "مثال لعرض على فاكهة الموسم.",
      url: "https://www.facebook.com/share/r/1EUAoWC54W/"
    }
  ];;;;

  const TABS = [
    { key: "all", label: "الكل", count: REELS.length },
    { key: "intro", label: "تعريف بجارك", count: REELS.filter(r => r.cat === "intro").length },
    { key: "delivery", label: "اطلب توصيل", count: REELS.filter(r => r.cat === "delivery").length },
    { key: "merchants", label: "للمحلات", count: REELS.filter(r => r.cat === "merchants").length },
    { key: "couriers", label: "للمندوبين", count: REELS.filter(r => r.cat === "couriers").length },
    { key: "village", label: "مميزات القرى", count: REELS.filter(r => r.cat === "village").length }
  ];

  let activeCat = "all";
  let viewMode = "track"; // "track" (horizontal reel swipe) | "grid"

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function matchCat(r, cat) {
    if (cat === "all") return true;
    if (cat === "flash") return r.title.includes("العروض الخاطفة");
    return r.cat === cat;
  }

  function toast(msg) {
    try {
      if (typeof showToast === "function") return showToast(msg);
    } catch (_) {}
    alert(msg);
  }

  function injectStyles() {
    if (document.getElementById("gk-reels-css")) return;
    const st = document.createElement("style");
    st.id = "gk-reels-css";
    st.textContent = `
      .gk-reels-sec{margin:28px 0 8px;padding:18px 16px;background:linear-gradient(180deg,#ffffff 0%,#f8fafc 100%);border:1px solid #e2e8f0;border-radius:24px;box-shadow:0 8px 28px rgba(15,41,66,.06);content-visibility:auto;contain-intrinsic-size:0 380px}
      html[data-theme="dark"] .gk-reels-sec{background:linear-gradient(180deg,#101e31 0%,#0b1626 100%);border-color:#253b57;box-shadow:0 12px 32px rgba(0,0,0,.35)}
      html[data-theme="dark"] .gk-reels-title,html[data-theme="dark"] .gk-reels-head h3{color:#f8fafc}
      html[data-theme="dark"] .gk-reels-sub,html[data-theme="dark"] .gk-reels-head p{color:#b4c4d8}
      html[data-theme="dark"] .gk-reels-view-btn{background:#172a42;color:#ffd100;border-color:#334e70}
      html[data-theme="dark"] .gk-reels-view-btn:hover{background:#ffd100;color:#0f2942;border-color:#ffd100}
      html[data-theme="dark"] .gk-reels-tab{background:#172a42;color:#e2e8f0;border-color:#2b4363}
      html[data-theme="dark"] .gk-reels-tab.is-active{background:#ffd100;color:#0f2942;border-color:#ffd100}
      .gk-reels-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
      .gk-reels-head-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
      .gk-reels-title-wrap{display:flex;align-items:center;gap:10px}
      .gk-reels-icon{width:40px;height:40px;border-radius:14px;background:#0f2942;color:#ffd100;display:flex;align-items:center;justify-content:center;font-size:19px;box-shadow:0 4px 12px rgba(15,41,66,.18);flex-shrink:0}
      .gk-reels-head h3{margin:0;font-size:16px;font-weight:900;color:#0f2942;line-height:1.25}
      .gk-reels-head p{margin:2px 0 0;font-size:12px;font-weight:700;color:#64748b}
      .gk-reels-hub-btn{display:inline-flex;align-items:center;gap:6px;text-decoration:none;border:1px solid rgba(255,209,0,.65);background:linear-gradient(135deg,#0f2342 0%,#164a8a 100%);color:#ffd100;border-radius:999px;padding:6px 13px;font-size:12px;font-weight:900;box-shadow:0 4px 14px rgba(22,74,138,.28);transition:.18s ease}
      .gk-reels-hub-btn:hover{transform:translateY(-1px);box-shadow:0 6px 18px rgba(255,209,0,.35)}
      .gk-reels-view-btn{border:1px solid #cbd5e1;background:#fff;color:#0f2942;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:800;cursor:pointer;transition:.18s ease}
      .gk-reels-view-btn:hover{background:#0f2942;color:#ffd100;border-color:#0f2942}
      .gk-reels-tabs{display:flex;gap:7px;overflow-x:auto;padding-bottom:6px;margin-bottom:12px;scrollbar-width:none}
      .gk-reels-tabs::-webkit-scrollbar{display:none}
      .gk-reels-tab{white-space:nowrap;border:1px solid #e2e8f0;background:#fff;color:#334155;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:800;cursor:pointer;transition:.18s ease;flex-shrink:0}
      .gk-reels-tab.is-active{background:#0f2942;color:#ffd100;border-color:#0f2942;box-shadow:0 4px 10px rgba(15,41,66,.16)}
      .gk-reels-track{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;padding:2px 2px 10px;scrollbar-width:thin}
      .gk-reels-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:12px}
      .gk-reel-card{scroll-snap-align:start;min-width:215px;max-width:240px;flex:0 0 215px;border-radius:20px;color:#fff;padding:14px;display:flex;flex-direction:column;justify-content:space-between;min-height:255px;position:relative;overflow:hidden;box-shadow:0 10px 24px rgba(15,41,66,.16);transition:transform .2s ease,box-shadow .2s ease}
      .gk-reel-card.is-new{box-shadow:0 12px 28px rgba(15,41,66,.26),0 0 0 1.5px rgba(255,209,0,.7)}
      .gk-reels-grid .gk-reel-card{max-width:none;min-width:0;flex:initial;min-height:235px}
      .gk-reel-card::before{content:"";position:absolute;inset:-40% -20% auto auto;width:140px;height:140px;border-radius:50%;background:rgba(255,255,255,.09);pointer-events:none}
      .gk-reel-card:hover{transform:translateY(-3px);box-shadow:0 14px 30px rgba(15,41,66,.24)}
      /* ===== v229: رفع مستوى كروت المكتبة (بوستر + رقم شبح + دخول متدرج) ===== */
      .gk-reel-card{isolation:isolate;border:1px solid rgba(255,255,255,.14)}
      .gk-reel-poster{position:absolute;inset:0;z-index:0;pointer-events:none;border-radius:inherit;
        background:
          radial-gradient(120% 70% at 85% -10%, rgba(255,255,255,.20), transparent 60%),
          radial-gradient(80% 60% at 0% 110%, rgba(0,0,0,.34), transparent 65%),
          repeating-linear-gradient(135deg, rgba(255,255,255,.05) 0 2px, transparent 2px 9px);}
      .gk-reel-ghost{position:absolute;z-index:0;inset-inline-start:-6px;bottom:-22px;font-size:88px;font-weight:900;
        line-height:1;color:rgba(255,255,255,.10);letter-spacing:-4px;pointer-events:none;font-family:system-ui,sans-serif}
      .gk-reel-card > *:not(.gk-reel-poster):not(.gk-reel-ghost){position:relative;z-index:1}
      .gk-reel-card{animation:gkReelIn .42s cubic-bezier(.22,.9,.28,1) both;animation-delay:calc(var(--i,0) * 45ms)}
      @keyframes gkReelIn{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:none}}
      @media (prefers-reduced-motion:reduce){.gk-reel-card{animation:none!important}}
      .gk-reel-card h4{font-size:15.5px;letter-spacing:-.2px;text-shadow:0 1px 2px rgba(0,0,0,.18)}
      .gk-reel-card p{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:36px}
      .gk-reel-play{box-shadow:0 6px 16px rgba(255,209,0,.28)}
      .gk-reel-num{box-shadow:inset 0 0 0 1px rgba(255,209,0,.35)}
      .gk-reel-cat{box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}
      .gk-reels-tab{display:inline-flex;align-items:center;gap:5px;scroll-snap-align:start;box-shadow:0 1px 2px rgba(15,41,66,.04)}
      .gk-reels-tab.is-active{background:linear-gradient(135deg,#0f2342 0%,#164a8a 100%);color:#ffd100;border-color:#0f2342;box-shadow:0 6px 16px rgba(15,41,66,.22)}
      .gk-reels-tabs{scroll-snap-type:x proximity;scroll-padding-inline:2px;
        -webkit-mask-image:linear-gradient(to left,#000 0,#000 88%,rgba(0,0,0,.15) 100%);
        mask-image:linear-gradient(to left,#000 0,#000 88%,rgba(0,0,0,.15) 100%)}
      .gk-reels-track{scroll-snap-type:x mandatory;scroll-padding-inline:2px;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}
      .gg-rcard{position:relative;isolation:isolate;border:1px solid rgba(255,255,255,.14)}
      .gg-rcard::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:0;
        background:radial-gradient(120% 70% at 85% -10%, rgba(255,255,255,.18), transparent 60%),radial-gradient(80% 60% at 0% 110%, rgba(0,0,0,.28), transparent 65%)}
      .gg-rcard > *{position:relative;z-index:1}
      .gg-reels-tabs{scroll-snap-type:x proximity}
      .gk-reel-top{display:flex;align-items:center;justify-content:space-between;gap:6px;position:relative;z-index:1;flex-wrap:wrap}
      .gk-reel-num{background:rgba(0,0,0,.32);backdrop-filter:blur(4px);color:#ffd100;font-weight:900;font-size:11px;padding:3px 9px;border-radius:999px;letter-spacing:.5px}
      .gk-reel-new{background:#ffd100;color:#0f2342;font-weight:900;font-size:10px;padding:2px 7px;border-radius:999px;box-shadow:0 0 10px rgba(255,209,0,.6)}
      .gk-reel-cat{font-size:10.5px;font-weight:800;color:rgba(255,255,255,.92);background:rgba(255,255,255,.16);padding:3px 8px;border-radius:999px}
      .gk-reel-mid{margin:14px 0;position:relative;z-index:1}
      .gk-reel-emoji{width:46px;height:46px;border-radius:15px;background:rgba(255,255,255,.16);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;font-size:24px;margin-bottom:10px;border:1px solid rgba(255,255,255,.2)}
      .gk-reel-card h4{margin:0 0 6px;font-size:15px;font-weight:900;line-height:1.35;color:#fff}
      .gk-reel-card p{margin:0;font-size:12px;font-weight:600;line-height:1.5;color:rgba(255,255,255,.88)}
      .gk-reel-actions{display:flex;align-items:center;gap:7px;position:relative;z-index:1;margin-top:8px}
      .gk-reel-play{flex:1;text-align:center;text-decoration:none;background:#ffd100;color:#0f2942;font-size:12px;font-weight:900;padding:8px 10px;border-radius:12px;transition:.16s ease}
      .gk-reel-play:hover{filter:brightness(1.06)}
      .gk-reel-share{border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.14);color:#fff;font-size:11.5px;font-weight:800;padding:8px 10px;border-radius:12px;cursor:pointer;transition:.16s ease}
      .gk-reel-share:hover{background:rgba(255,255,255,.26)}
      .gg-rcard-new{background:#ffd100;color:#0f2342;font-size:9.5px;font-weight:900;padding:1px 6px;border-radius:999px;margin-inline-start:4px}
      .gg-reels-hub-link{color:#164a8a;font-size:11px;font-weight:900;text-decoration:none;background:#eff6ff;border:1px solid #bfdbfe;border-radius:999px;padding:3px 9px;white-space:nowrap}
      html[data-theme="dark"] .gg-reels-hub-link{background:#172a42;border-color:#334e70;color:#ffd100}
    `;
    document.head.appendChild(st);
  }

  function renderSection() {
    const dir = document.getElementById("view-directory");
    if (!dir) return;
    injectStyles();

    let sec = document.getElementById("gk-reels-section");
    if (!sec) {
      sec = document.createElement("section");
      sec.id = "gk-reels-section";
      sec.className = "gk-reels-sec";
      sec.setAttribute("aria-label", "شروحات جارك بالفيديو");
      dir.appendChild(sec);
    }

    const items = REELS.filter(r => matchCat(r, activeCat));
    const tabsHtml = TABS.map(t =>
      `<button type="button" class="gk-reels-tab${activeCat === t.key ? " is-active" : ""}" data-reel-cat="${esc(t.key)}">${esc(t.label)} (${t.count})</button>`
    ).join("");

    const cardsHtml = items.map((r, i) => `
      <article class="gk-reel-card${r.isNew ? " is-new" : ""}" style="background:${esc(r.grad)};--i:${i}">
        <span class="gk-reel-poster" aria-hidden="true"></span>
        <span class="gk-reel-ghost" aria-hidden="true">${esc(r.num)}</span>
        <div class="gk-reel-top">
          <div style="display:flex;align-items:center;gap:5px">
            <span class="gk-reel-num">ريل ${esc(r.num)}</span>
            ${r.isNew ? '<span class="gk-reel-new">جديد</span>' : ""}
          </div>
          <span class="gk-reel-cat">${esc(r.catLabel)}</span>
        </div>
        <div class="gk-reel-mid">
          <div class="gk-reel-emoji" aria-hidden="true">${esc(r.icon)}</div>
          <h4>${esc(r.title)}</h4>
          <p>${esc(r.desc)}</p>
        </div>
        <div class="gk-reel-actions">
          <a class="gk-reel-play" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">▶ شاهد الريل</a>
          <button type="button" class="gk-reel-share" data-reel-share="${esc(r.num)}" aria-label="مشاركة الريل">مشاركة</button>
        </div>
      </article>
    `).join("");

    sec.innerHTML = `
      <div class="gk-reels-head">
        <div class="gk-reels-title-wrap">
          <div class="gk-reels-icon" aria-hidden="true">🎬</div>
          <div>
            <h3>شروحات جارك بالفيديو (${REELS.length} ريلز)</h3>
            <p>فيديوهات قصيرة وسريعة تشرح كل ميزة في أقل من دقيقة</p>
          </div>
        </div>
        <div class="gk-reels-head-actions">
          <a class="gk-reels-hub-btn" href="./reels.html">✨ الدليل التفاعلي</a>
          <button type="button" id="gk-reels-toggle-view" class="gk-reels-view-btn">
            ${viewMode === "track" ? "عرض الكل كشبكة" : "عرض كشريط ريلز"}
          </button>
        </div>
      </div>
      <div class="gk-reels-tabs">${tabsHtml}</div>
      <div class="${viewMode === "track" ? "gk-reels-track" : "gk-reels-grid"}">${cardsHtml}</div>
    `;

    sec.querySelectorAll("[data-reel-cat]").forEach(btn => {
      btn.onclick = () => {
        activeCat = btn.getAttribute("data-reel-cat") || "all";
        renderSection();
      };
    });

    const toggleBtn = document.getElementById("gk-reels-toggle-view");
    if (toggleBtn) {
      toggleBtn.onclick = () => {
        viewMode = viewMode === "track" ? "grid" : "track";
        renderSection();
      };
    }

    sec.querySelectorAll("[data-reel-share]").forEach(btn => {
      btn.onclick = async () => {
        const num = btn.getAttribute("data-reel-share");
        const r = REELS.find(x => x.num === num);
        if (!r) return;
        const shareText = (window.GKShare && window.GKShare.reel)
          ? window.GKShare.reel(r, { url: r.url })
          : `🎬 *${r.title}* — شرح سريع من منصة *جارك | Garak*\n${r.desc}\n\n🔗 ${r.url}`;
        if (navigator.share) {
          try {
            await navigator.share({ title: `${r.title} | جارك | Garak`, text: shareText });
            return;
          } catch (err) {
            if (err && err.name === "AbortError") return;
          }
        }
        try {
          await navigator.clipboard.writeText(shareText);
          toast("تم نسخ رابط الريل للمشاركة ✓");
        } catch (_) {
          toast("انسخ الرابط من نافذة الفيديو");
        }
      };
    });
  }

  window.GARAK_REELS = REELS;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderSection);
  } else {
    renderSection();
  }

  function renderOnboardingReels() {
    const host = document.getElementById("gg-reels-showcase");
    if (!host || host.dataset.ready === "1") return;
    host.dataset.ready = "1";

    const cats = [
      { id: "all", label: `الكل (${REELS.length})` },
      { id: "intro", label: `تعريف بجارك (${REELS.filter(r => r.cat === "intro").length})` },
      { id: "delivery", label: `اطلب توصيل (${REELS.filter(r => r.cat === "delivery").length})` },
      { id: "merchants", label: `للمحلات (${REELS.filter(r => r.cat === "merchants").length})` },
      { id: "couriers", label: `للمندوبين (${REELS.filter(r => r.cat === "couriers").length})` },
      { id: "village", label: `مميزات القرى (${REELS.filter(r => r.cat === "village").length})` }
    ];

    host.innerHTML = `
      <div class="gg-reels-head">
        <span class="gg-reels-title">🎬 شروحات جارك بالفيديو (${REELS.length} ريل)</span>
        <a href="./reels.html" class="gg-reels-hub-link">✨ الدليل الكامل ←</a>
      </div>
      <div class="gg-reels-tabs" role="tablist" aria-label="تصنيف الريلز">
        ${cats.map((c, i) => `<button type="button" class="gg-rtab${i === 0 ? " is-active" : ""}" data-rcat="${esc(c.id)}">${esc(c.label)}</button>`).join("")}
      </div>
      <div class="gg-reels-track" id="gg-reels-track"></div>
    `;

    const track = host.querySelector("#gg-reels-track");
    const draw = (cat) => {
      const list = REELS.filter(r => matchCat(r, cat));
      track.innerHTML = list.map(r => `
        <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer" class="gg-rcard" style="background:${esc(r.grad)}">
          <div class="gg-rcard-top">
            <span class="gg-rcard-num">ريل ${esc(r.num)}${r.isNew ? '<span class="gg-rcard-new">جديد</span>' : ""}</span>
            <span class="gg-rcard-ico">${esc(r.icon)}</span>
          </div>
          <strong class="gg-rcard-title">${esc(r.title)}</strong>
          <span class="gg-rcard-cta" style="color:${esc(r.accent || '#ffd100')}">▶ شاهد الآن</span>
        </a>
      `).join("");
    };
    draw("all");

    host.querySelectorAll(".gg-rtab").forEach(btn => {
      btn.addEventListener("click", () => {
        host.querySelectorAll(".gg-rtab").forEach(b => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        draw(btn.dataset.rcat || "all");
        track.scrollTo({ left: 0, behavior: "smooth" });
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderOnboardingReels);
  } else {
    renderOnboardingReels();
  }
  window.renderGarakOnboardingReels = renderOnboardingReels;

  function wireHeaderReelsBtn() {
    const btn = document.getElementById("btn-header-reels");
    if (!btn) return;
    const label = `شروحات جارك بالفيديو (${REELS.length} ريل)`;
    btn.setAttribute("title", label);
    btn.setAttribute("aria-label", label);
    const badge = btn.querySelector(".gk-hdr-reels-badge");
    if (badge) badge.textContent = String(REELS.length);
    if (btn.dataset.wired === "1") return;
    btn.dataset.wired = "1";
    btn.addEventListener("click", () => {
      const go = () => {
        const el = document.getElementById("gk-reels-section") || document.querySelector(".gk-reels-sec");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          el.classList.add("gk-qj-pulse");
          setTimeout(() => el.classList.remove("gk-qj-pulse"), 1800);
          return true;
        }
        return false;
      };
      if (typeof window.switchMode === "function") {
        window.switchMode("directory");
        setTimeout(go, 120);
      } else {
        go();
      }
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wireHeaderReelsBtn);
  } else {
    wireHeaderReelsBtn();
  }
})();
