/* Garak local assistant: on-device, offline, primary. Pure logic, no DOM, no network. */
(function (root) {
  const norm = s => String(s || "").toLowerCase()
    .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/[ىئ]/g, "ي").replace(/ؤ/g, "و")
    .replace(/([\u0621-\u064A])\1{2,}/g, "$1")
    .replace(/[^\u0621-\u064Aa-z0-9.\s]/g, " ").replace(/\s+/g, " ").trim();
  const bare = w => w.replace(/^(وال|بال|فال|كال|لل|ال)(?=..)/, "");
  const STOP = new Set("في من علي عن ايه اي كم بكام كام عايز عاوز محتاج ممكن فين هل اليوم دلوقتي النهارده سعر اسعار محل محلات رقم رقمه رقمهم تليفون تليفونه عنوان عنوانه مكانه مواعيد مواعيده موجود عندكم بتاع لو سمحت يا اللي ده دي اقرب احسن افضل شغال فاتح فاتحه مفتوح مفتوحه بيفتح بيقفل امتي طب طيب و او مع عند انا هو هي ارخص كيلو لتر كرتونه نص ربع عرض عروض خصم واتساب واتس كلمه ابعت هات وريني دلني عليه".split(" "));
  const tokens = q => norm(q).split(" ").map(bare).filter(t => t.length > 1 && !STOP.has(t) && !/^[\d.]+$/.test(t));

  function near(a, b) { // edit distance <= 1 (2 for long words)
    const max = a.length >= 6 ? 2 : 1;
    if (a.length < 4 || Math.abs(a.length - b.length) > max) return false;
    let p = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const c = [i];
      for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      p = c;
    }
    return p[b.length] <= max;
  }
  const has = (words, t) => words.some(w => w === t || (t.length >= 3 && w.startsWith(t))) ? 1 : words.some(w => near(t, w)) ? 0.5 : 0;
  const words = s => norm(s).split(" ").map(bare);

  const CATS = [
    ["مكتبات", "مكتبه قرطاسيه طباعه تصوير ملازم كتب كشاكيل اقلام"],
    ["صيدليات", "صيدليه دوا دواء علاج دكتور دكتوره طبيب عياده كشف تحاليل صداع مسكن برد سخونيه"],
    ["حرفيون", "سباك كهربايي نجار صيانه تكييف فني غساله تلاجه دش موتور حداد نقاش عطلان بايظ مواسير حنفيه"],
    ["مطاعم", "مطعم اكل جعان غدا عشا فطار شاورما مشويات كباب بيتزا كشري كريب فول طعميه ساندوتش"],
    ["ألبان", "البان لبن جبنه زبده سمنه علف زراعه فلاح تقاوي سماد"],
    ["مخبوزات", "مخبز فرن عيش فطير حلويات حلواني تورته كيك جاتوه بقلاوه"],
    ["مواد", "بناء تشطيب دهانات بويات جبس اسمنت سيراميك حديد حدايد سباكه"],
    ["ملابس", "ملابس هدوم احذيه جزم شنط ترزي"],
    ["سوبر", "سوبر ماركت بقال بقاله تموين"]
  ].map(([c, w]) => [norm(c), w.split(" ").map(norm)]);
  const PRICE_ALIAS = { "فراخ": "chicken poultry", "دجاج": "chicken poultry", "دواجن": "chicken poultry", "لحمه": "beef", "لحم": "beef", "بيض": "egg", "سكر": "sugar", "زيت": "oil", "رز": "rice", "ارز": "rice", "مكرونه": "pasta", "دقيق": "flour", "فول": "fava", "عدس": "lentils", "جبنه": "cheese", "لبن": "milk", "سمنه": "ghee", "انبوبه": "gas", "بوتاجاز": "gas" };

  const CHIPS = ["مين فاتح دلوقتي؟", "عروض النهارده", "سعر البيض", "مندوب توصيل"];
  const out = (text, matches = [], chips = [], final = false) => ({ text, matches: matches.slice(0, 3), chips, final });

  /* v240: نفس محرك الترتيب، مكشوف عشان المساعد يبعت أفضل المرشحين للسحابة بدل كل الأنشطة */
  function rankListings(listings, ctx) {
    const { terms, specific, cat, village, wantsOpen, isOpen, rx } = ctx;
    let found = listings.map(l => {
      /* v242: العنوان اتشال من المطابقة — كان بيخلي «عايز مطعم» يجيب صيدلية عنوانها «أمام مطعم …» */
      const f = [[words(l.name), 10], [words((l.items || []).map(i => `${i.name} ${i.desc || ""}`).join(" ")), 8], [words(l.offer), 5], [words(l.category), 4]];
      let text = 0;
      for (const x of terms) text += Math.max(...f.map(([w, weight]) => has(w, x) * weight));
      const inCat = cat && norm(l.category).includes(cat[0]);
      const relevant = cat ? inCat || specific.some(x => has(f[0][0], x) || has(f[1][0], x)) : !terms.length || text > 0;
      return { l, s: relevant ? 1 + text + (inCat ? 8 : 0) + (isOpen(l) ? 2 : 0) + Math.min(3, (l.clicks || 0) / 20) : 0 };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.l);
    if (rx(/صيدلي|صيدليات|اجزخان/)) {
      const onlyPharm = found.filter(l => /صيدلي|اجزخان/i.test(String(l.name || "") + " " + String(l.desc || "")));
      if (onlyPharm.length) found = onlyPharm;
    }
    /* v242: دقة قبل الكمية — لو الطلب فيه حرفة/تخصص بالاسم، لازم النشاط نفسه يذكرها في اسمه أو منتجاته أو عرضه.
       قبل كده كان أي نشاط في قسم «حرفيون» بيتعدّ مطابق لسؤال «محتاج سباك» حتى لو مركز صيانة موبايلات. */
    const SKILL_RX = /سباك|كهرباي|نجار|حداد|نقاش|فني|تكييف|غساله|تلاجه|موتور|مواسير|حنفيه|ترزي|صنايعي|دش|عامل/;
    const skillTerms = terms.filter(x => SKILL_RX.test(x));
    if (skillTerms.length) {
      found = found.filter(l => {
        const own = words(String(l.name || "") + " " + (l.items || []).map(i => `${i.name || ""} ${i.desc || ""}`).join(" ") + " " + String(l.offer || ""));
        return skillTerms.some(x => has(own, x) > 0);
      });
    }
    const notes = [];
    if (village) { const v = found.filter(l => l.village === village); if (v.length) found = v; else if (found.length) notes.push(`مفيش في **${village}**، دي أقرب اختيارات من قرى تانية.`); }
    if (wantsOpen) { const o = found.filter(isOpen); if (o.length) found = o; else if (found.length) notes.push("مفيش حد منهم فاتح دلوقتي، راجع المواعيد."); }
    return { found, notes };
  }

  /* v240: أقسام الإدارة المخصصة تدخل قاموس المساعد (كانت مكتوبة بثابت) */
  function extendCats(names) {
    (names || []).forEach(n => {
      const k = norm(n);
      if (!k || CATS.some(c => c[0] === k)) return;
      const ws = words(n).filter(w => w.length > 2);
      if (ws.length) CATS.push([k, ws]);
    });
  }

  /* v240: ترتيب مرشحين لأي سؤال — يستخدمه المساعد قبل ما يبعت للسحابة */
  function rank(query, data, limit = 15) {
    const q = norm(query), t = tokens(query);
    const listings = (data.listings || []).filter(l => l && l.active !== false);
    extendCats(data.categories);
    const _baseOpen = data.isOpen || (l => !!l.open24h);
    const isOpen = l => !!l.open24h || /(24|٢٤)\s*ساع/.test(String(l && l.hours || "")) || _baseOpen(l);
    const rx = r => r.test(q);
    const village = (data.villages || []).find(v => (" " + q + " ").includes(" " + norm(v) + " ") || q.includes("في " + norm(v)));
    const vWords = village ? words(village) : [];
    const cat = CATS.find(([, w]) => t.some(x => w.includes(x) || w.some(y => near(x, y))));
    const wantsOpen = rx(/فاتح|مفتوح|شغال|دلوقتي|24|بالليل|سهران/);
    const catWords = cat ? cat[1] : [];
    const terms = t.filter(x => !vWords.includes(x));
    /* v242: أسماء القرى/المناطق مش «حاجة محددة» — قبل كده «مطعم في أبوحماد» كانت تجيب أي نشاط اسمه فيه «أبوحماد» */
    const placeWords = new Set();
    (data.villages || []).forEach(v => words(v).forEach(w => { if (w.length > 2) placeWords.add(w); }));
    const isPlace = x => placeWords.has(x) || Array.from(placeWords).some(w => near(x, w));
    const specific = terms.filter(x => !catWords.includes(x) && !isPlace(x));
    const r = rankListings(listings, { terms, specific, cat, village, wantsOpen, isOpen, rx });
    return { found: r.found.slice(0, Math.max(1, limit)), notes: r.notes, village: village || "", cat: cat ? cat[0] : "" };
  }

  function answer(query, data, memory = {}) {
    const q = norm(query), t = tokens(query);
    const listings = (data.listings || []).filter(l => l && l.active !== false);
    extendCats(data.categories);
    const _baseOpen = data.isOpen || (l => !!l.open24h);
    const isOpen = l => !!l.open24h || /(24|٢٤)\s*ساع/.test(String(l && l.hours || "")) || _baseOpen(l);
    const rx = r => r.test(q);

    if (rx(/تسريب (ال)?غاز|ريحه (ال)?غاز/)) return out("**اخرج من المكان فوراً.** متشغلش ولا تطفي أي مفتاح كهربا ومتولعش نار. لو المحبس في طريقك اقفله وافتح الشبابيك.\nطوارئ الغاز **129** — المطافي **180**", [], [], true);
    if (rx(/اسعاف|نزيف|مغمي|مش بيتنفس|تسمم|حادثه/)) return out("اتصل بالإسعاف حالاً على **123**. خليك مع المصاب ومتحركوش لو فيه إصابة في الرقبة أو الضهر.", [], [], true);
    if (rx(/حريق|مطافي|ماس كهرب/)) return out("المطافي **180** — طوارئ الكهرباء **121**. ابعد عن المكان ومتستخدمش مية على حريق كهربا.", [], [], true);
    if (rx(/بوليس|النجده|سرقه|حرامي/)) return out("اتصل بشرطة النجدة على **122**.", [], [], true);
    if (rx(/^(السلام عليكم|سلام|اهلا|مرحبا|هاي|صباح|مساء|ازيك|hi|hello)/) && t.length <= 3) return out("أهلاً بيك في **جارك** 👋 بتدور على إيه؟ محل، سعر، عرض، ولا توصيل؟", [], CHIPS);
    if (rx(/^(شكرا|تسلم|متشكر|جزاك|تمام|ماشي)/)) return out("العفو، في خدمتك 💛");
    if (rx(/(سجل|اضيف|اضف).*(محل|نشاط|منتج|خدمه)/)) return out("اضغط **«🏪 سجّل نشاطي»** أو **«📦 أضف منتجاً»** فوق خانة الكتابة، وهمشي معاك خطوة بخطوة.");

    const village = (data.villages || []).find(v => (" " + q + " ").includes(" " + norm(v) + " ") || q.includes("في " + norm(v)));
    const vWords = village ? words(village) : [];
    const cat = CATS.find(([, w]) => t.some(x => w.includes(x) || w.some(y => near(x, y))));
    const wantsOpen = rx(/فاتح|مفتوح|شغال|دلوقتي|24|بالليل|سهران/);

    // Follow-up about the last result: "رقمه؟" "بيفتح امتى؟" "فين؟"
    const last = memory.last;
    if (last && !cat && !village && !t.length && rx(/رقم|تليفون|واتس|كلم|عنوان|فين|مكان|مواعيد|بيفتح|بيقفل|فاتح/)) {
      return out(`**${last.name}**\n📍 ${[last.village, last.address].filter(Boolean).join(" — ") || "العنوان مش مسجل"}\n🕒 ${last.hours || "المواعيد مش مسجلة"}${isOpen(last) ? " • **فاتح دلوقتي**" : ""}\nللتواصل اضغط الزر على البطاقة.`, [last]);
    }
    // "طب في الصوة؟" repeats the last search in another village
    const effective = village && !cat && memory.query && t.every(x => vWords.includes(x)) ? memory.query : null;
    if (effective) return answer(effective.replace(memory.village || "\u0000", "") + " في " + village, data, { village: memory.village });

    if (rx(/توصيل|دليفري|مندوب|موتوسيكل|توكتوك|مشوار/)) {
      const c = (data.couriers || []).filter(x => x.approved && x.is_available && (!village || norm(x.village) === norm(village)));
      return out(c.length ? `المتاحين دلوقتي:\n${c.slice(0, 4).map(x => `🛵 **${x.name}** — ${x.vehicle || "مندوب"} (${x.village || ""})`).join("\n")}\nاطلب من تبويب **«التوصيل»**.` : `مفيش مندوب متاح ${village ? "في " + village + " " : ""}دلوقتي. جرّب تبويب **«التوصيل»** بعد شوية.`);
    }

    if (rx(/عرض|عروض|خصم|تخفيض/)) {
      const lines = (data.deals || []).filter(d => !village || norm(d.village) === norm(village)).slice(0, 4).map(d => `🔥 **${d.biz_name || "عرض"}**: ${d.title}`);
      const shops = listings.filter(l => l.offer && (!village || l.village === village) && (!cat || norm(l.category).includes(cat[0])));
      shops.slice(0, 3).forEach(l => lines.push(`🏷️ **${l.name}**: ${l.offer}`));
      return out(lines.length ? lines.join("\n") : "مفيش عروض مسجلة دلوقتي.", shops);
    }

    const items = data.prices?.items || [];
    const keys = t.flatMap(x => (PRICE_ALIAS[x] || PRICE_ALIAS[x.replace(/ه$/, "")] || "").split(" ")).filter(Boolean);
    const priceHits = items.filter(it => keys.length ? keys.some(k => String(it.key).includes(k)) : t.some(x => words(it.label).includes(x)));
    const asksPrice = rx(/سعر|اسعار|بكام|(^| )كام( |$)/);
    if (priceHits.length && (asksPrice || (keys.length && !rx(/محل|مين|عند|عندي/)))) {
      const num = q.match(/(\d+(?:\.\d+)?)\s*(?:كيلو|لتر|كرتون|انبوب|طبق|اطباق)/);
      const qty = num ? +num[1] : /نص (كيلو|لتر|كرتون|طبق)/.test(q) ? 0.5 : /ربع (كيلو|لتر)/.test(q) ? 0.25 : /كيلوين|كرتونتين|انبوبتين|لترين|طبقين/.test(q) ? 2 : 1;
      const lines = priceHits.slice(0, 5).map(it => `• **${it.label}**: ${it.price} ج / ${it.unit}` + (qty !== 1 && /^(1 )?(كيلو|لتر|كرتون|انبوب|طبق)/.test(norm(it.unit)) ? ` ← ${qty} = **${+(qty * it.price).toFixed(2)} ج**` : ""));
      const date = String(data.prices.updated_at || "").slice(0, 10);
      return out(`${lines.join("\n")}\n${date ? `آخر تحديث ${date}. ` : ""}السعر استرشادي وممكن يختلف من محل للتاني.`, [], ["عروض النهارده"]);
    }
    if (asksPrice && !t.length) return out("سعر إيه بالظبط؟", [], ["سعر البيض", "سعر الفراخ", "سعر السكر", "سعر الأنبوبة"]);

    const catWords = cat ? cat[1] : [];
    const terms = t.filter(x => !vWords.includes(x));
    const specific = terms.filter(x => !catWords.includes(x));
    if (!terms.length && !cat && !village && !wantsOpen) return out("قولّي محتاج إيه، مثلاً: «سباك في الصوة» أو «صيدلية فاتحة».", [], CHIPS);

    const { found: foundRanked, notes } = rankListings(listings, { terms, specific, cat, village, wantsOpen, isOpen, rx });
    let found = foundRanked;
    if (rx(/دوا|علاج|صداع|سخونيه|تعبان|وجع|عندي/) && cat && cat[0] === norm("صيدليات")) notes.push("أنا مش بوصف أدوية، اسأل الصيدلي أو الدكتور. ولو الحالة شديدة اتصل بـ **123**.");
    if (!found.length) return out(`ملقتش حاجة مطابقة. تقدر تنشر طلبك في **«مين عنده؟»** وأهل البلد يردوا عليك.`, [], CHIPS);

    memory.last = found[0]; memory.query = query; memory.village = village;
    const item = (found[0].items || []).find(i => specific.some(x => has(words(i.name), x)));
    const head = item ? `**${item.name}**${item.price ? ` (${item.price}${/^[\d.]+$/.test(item.price) ? " ج" : ""})` : ""} موجود عند **${found[0].name}**.` : `لقيت ${found.length > 3 ? "أفضل 3 من " + found.length : found.length} ${found.length === 1 ? "اختيار" : "اختيارات"}${village && !notes.length ? " في " + village : ""}:`;
    return out([head, ...notes].join("\n"), found, wantsOpen ? [] : ["مين فاتح دلوقتي؟"]);
  }
  const api = { answer, rank, norm };
  if (typeof module !== "undefined") module.exports = api; else root.GarakBrain = api;
})(this);
