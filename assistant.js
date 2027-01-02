/* Garak local assistant: on-device, offline, primary. Pure logic, no DOM, no network. */
(function (root) {
  const norm = s => String(s || "").toLowerCase()
    .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/[ىئ]/g, "ي").replace(/ؤ/g, "و")
    .replace(/([\u0621-\u064A])\1{2,}/g, "$1")
    .replace(/[^\u0621-\u064Aa-z0-9.\s]/g, " ").replace(/\s+/g, " ").trim();
  const bare = w => w.replace(/^(وال|بال|فال|كال|لل|ال)(?=..)/, "");
  const STOP = new Set("في من علي عن ايه اي كم بكام كام عايز عاوز عايزه محتاج محتاجه ممكن فين هل اليوم دلوقتي النهارده بكره بكرة سعر اسعار محل محلات رقم رقمه رقمهم تليفون تليفونه تليفونهم عنوان عنوانه مكانه مواعيد مواعيده موجود عندكم بتاع لو سمحت يا اللي ده دي دا اقرب احسن افضل شغال فاتح فاتحه مفتوح مفتوحه بيفتح بيقفل امتي امتى طب طيب و او مع عند انا هو هي ارخص كيلو لتر كرتونه نص ربع عرض عروض خصم واتساب واتس كلمه ابعت هات وريني دلني عليه فينو حضرتك حضرتك اكون تكون بقى كده كدا برضو برضه تاني تانيه كمان ايوه لا مش عارف عاوزة عايزة محتاجة حد حاجة حاجه ممكن تساعدني تساعدنى مساعده مساعدة محتاجين فيه فيها فيهم يوجد بتاعكم عندكو ياريت عاوزين نفسي برجاء فضلك عاوزين حضرتك".split(" "));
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

  /* v243: قاموس أوسع بالمصري الدارج — كل قسم ومرادفاته الشائعة */
  const CATS = [
    ["مكتبات", "مكتبه مكتبات قرطاسيه قرطاسية طباعه طباعة تصوير ملازم كتب كتاب كشاكيل كشكول اقلام قلم ورق دفتر دفاتر مسطر حبر مكتبة"],
    ["صيدليات", "صيدليه صيدلية صيدليات اجزخانه دوا دواء ادويه علاج روشته روشتة برشام حبوب كبسولات حقن فيتامين مكملات مسكن صداع سخونيه سخونة برد كحه زكام ضغط سكر انسولين حساسيه مضاد حيوي دكتور دكتوره طبيب عياده عيادة كشف تحاليل اشعه مستشفى مستشفي"],
    ["حرفيون", "سباك سباكه كهربايي كهربائي كهربا نجار نجاره حداد نقاش نقاشه فني صنايعي تكييف تكييفات غساله غسالة تلاجه تلاجة دش رسيفر موتور مواسير حنفيه حنفية عطلان بايظ صيانه صيانة تصليح يصلح ميكانيكي سمكري زجاج الوميتال محاره بلاط"],
    ["مطاعم", "مطعم مطاعم اكل ماكولات جعان غدا غداء عشا عشاء فطار فطور شاورما مشويات كباب كفته كفتة بيتزا كشري كريب فول طعميه طعمية ساندوتش سندوتش برجر فرايد تشيكن فراخ مشويه سمك جمبري مكرونه مكرونة كافيه قهوه قهوة عصير مشروب حلويات"],
    ["ألبان", "البان ألبان لبن جبنه جبنة زبده زبدة سمنه سمنة قشطه قشطة بيض علف اعلاف زراعه زراعة فلاح تقاوي سماد مبيد"],
    ["مخبوزات", "مخبز مخبزات فرن عيش فطير حلويات حلواني تورته كيك جاتوه جاتو بقلاوه بقلاوة بسكوت بسكويت كرواسون"],
    ["مواد", "بناء تشطيب دهانات بويات دهان بوهيه جبس اسمنت سيراميك بورسلين حديد حدايد سباكه رمل رملة طوب زلط محاره"],
    ["ملابس", "ملابس هدوم هدومي احذيه حزاء جزم جزمة شنط شنطه ترزي خياط قميص بنطلون فستان عبايه عباية طرحه طرحة جلبيه جلابية"],
    ["سوبر", "سوبر ماركت بقال بقاله بقالة تموين سوبرماركت مناديل منظفات صابون مسحوق شامبو حاجات البيت"],
    ["عطارة", "عطاره عطارة اعشاب أعشاب عسل زيوت حجامه حجامة مكسرات ينسون كراويه كراوية"],
    ["خدمات", "بريد مكتب بريد تموين سجل مدني شهر عقاري محكمه محكمة نيابه نيابة شهر مدارس مدرسه مدرسة وحده صحيه وحدة صحية مستشفى حكومي رخصه رخصة"]
  ].map(([c, w]) => [norm(c), w.split(" ").map(norm)]);
  const PRICE_ALIAS = { "فراخ": "chicken poultry", "دجاج": "chicken poultry", "دواجن": "chicken poultry", "لحمه": "beef", "لحم": "beef", "بيض": "egg", "سكر": "sugar", "زيت": "oil", "رز": "rice", "ارز": "rice", "مكرونه": "pasta", "دقيق": "flour", "فول": "fava", "عدس": "lentils", "جبنه": "cheese", "لبن": "milk", "سمنه": "ghee", "انبوبه": "gas", "بوتاجاز": "gas" };

  const CHIPS = ["مين فاتح دلوقتي؟", "عروض النهارده", "سعر البيض", "مندوب توصيل"];
  const out = (text, matches = [], chips = [], final = false) => ({ text, matches: matches.slice(0, 3), chips, final });

  /* ===== v243: مساعدات محلية (تقييم، اسم، أقل سعر، عدّ) ===== */
  const ratingOf = l => {
    const rs = (l && l.reviews) || [];
    if (!rs.length) return null;
    const s = rs.reduce((a, r) => a + (Number(r.stars) || 0), 0);
    return s / rs.length;
  };
  const minPriceOf = l => {
    const nums = (l && l.items || []).map(i => Number(String(i.price || "").replace(/[^\d.]/g, ""))).filter(n => n > 0);
    return nums.length ? Math.min(...nums) : null;
  };
  const priceLabel = p => (p == null ? "" : `${p} ج`);
  const GENERIC_NAME = new Set(["مكتبه", "مكتب", "صيدليه", "مطعم", "مخبز", "سوبر", "ماركت", "مركز", "محل", "شركه", "مؤسسه", "مدرسه", "مستشفي", "عياده", "كافيه", "عطاره", "بريد", "تموين", "محلات", "مطاعم", "صيدليات"]);
  function findByName(q, listings, placeWords) {
    const qn = norm(q);
    let best = null, bestScore = 0;
    for (const l of listings) {
      const nm = norm(l.name || "");
      if (!nm) continue;
      if (nm.length > 3 && qn.includes(nm)) return l;                       // الاسم كامل
      const w = words(l.name).filter(x => x.length > 3 && !GENERIC_NAME.has(x) && !(placeWords && placeWords.has(x)));
      if (!w.length) continue;
      const hit = w.filter(x => qn.includes(x)).length;
      const score = hit / w.length;
      if (hit && score > bestScore) { bestScore = score; best = l; }
    }
    return bestScore >= 0.6 ? best : null;
  }
  function hoursLine(l) {
    return `🕒 ${l.hours || "المواعيد مش مسجلة"}${(l.open24h ? " • **24 ساعة**" : "")}`;
  }
  function contactLine(l) {
    const place = Array.from(new Set([l.village, l.address].map(x => String(x || "").trim()).filter(Boolean)));
    return `📍 ${place.join(" — ") || "العنوان مش مسجل"}\n${hoursLine(l)}\nللتواصل اضغط البطاقة أو زر الاتصال/واتساب.`;
  }

  /* v240: نفس محرك الترتيب، مكشوف عشان المساعد يبعت أفضل المرشحين للسحابة بدل كل الأنشطة */
  function rankListings(listings, ctx) {
    const { terms, specific, cat, village, wantsOpen, isOpen, rx } = ctx;
    let found = listings.map(l => {
      /* v242: العنوان اتشال من المطابقة — كان بيخلي «عايز مطعم» يجيب صيدلية عنوانها «أمام مطعم …» */
      const f = [[words(l.name), 10], [words((l.items || []).map(i => `${i.name} ${i.desc || ""}`).join(" ")), 8], [words(l.offer), 5], [words(l.category), 4]];
      let text = 0;
      for (const x of terms) text += Math.max(...f.map(([w, weight]) => has(w, x) * weight));
      const inCat = cat && norm(l.category).includes(cat[0]);
      /* v243: لو السؤال فيه حاجة محددة مش موجودة في أي نشاط، مانرجعش لمجرد «نفس القسم» */
      const specHit = specific.some(x => has(f[0][0], x) || has(f[1][0], x) || has(f[2][0], x));
      const relevant = cat ? (specific.length === 0 ? inCat : specHit) : (!terms.length || text > 0);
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
    const infoOnly = t.length > 0 && t.every(x => /رقم|تليفون|واتس|كلم|عنوان|فين|مكان|مواعيد|بيفتح|بيقفل|فاتح|مفتوح|يقفل|تقييم|نجوم|كام/.test(x));
    if (last && !cat && !village && (!t.length || infoOnly) && rx(/رقم|تليفون|واتس|كلم|عنوان|فين|مكان|مواعيد|بيفتح|بيقفل|فاتح|مفتوح|يقفل|تقييم|نجوم/)) {
      return out(`**${last.name}**\n📍 ${[last.village, last.address].filter(Boolean).join(" — ") || "العنوان مش مسجل"}\n🕒 ${last.hours || "المواعيد مش مسجلة"}${isOpen(last) ? " • **فاتح دلوقتي**" : ""}\nللتواصل اضغط الزر على البطاقة.`, [last]);
    }
    // "طب في الصوة؟" repeats the last search in another village
    const effective = village && !cat && memory.query && t.every(x => vWords.includes(x)) ? memory.query : null;
    if (effective) return answer(effective.replace(memory.village || "\u0000", "") + " في " + village, data, { village: memory.village });

    /* ===================== v243: نوايا محلية أوسع ===================== */
    // (1) المساعد بيعرف يعمل إيه
    if (rx(/بتعرف (تعمل )?ايه|بتعمل ايه|تعمل ايه|ايه اللي عندك|الخدمات المتاحه|اسال عن ايه|ساعدني في ايه/)) {
      return out("أقدر أساعدك في: 🔎 أدور لك على نشاط أو حرفة في قريتك · 💰 أسعار اليوم وحساب الكمية · 🔥 عروض وخصومات · 🛵 مندوب توصيل متاح · 🕒 مواعيد ورقم وعنوان أي نشاط · ⭐ الأعلى تقييم · 💵 الأرخص · 📊 عدد الأنشطة في كل قرية وقسم.\nولو مفيش حاجة مطابقة هقولك بصراحة وتنشر طلبك في «مين عنده؟».", [], CHIPS);
    }
    // (2) عدّ: «كام صيدلية في الصوة»
    if (rx(/(^| )(كام|كم|عدد|كام واحد)( |$)/) && !rx(/بكام/) && (cat || village)) {
      const pool = listings.filter(l => (!cat || norm(l.category).includes(cat[0])) && (!village || l.village === village));
      if (pool.length) {
        const label = cat ? cat[0] : "نشاط";
        return out(`في **${pool.length}** ${label}${village ? " في **" + village + "**" : " في الدليل"}.${pool.length <= 3 ? "\n" + pool.map(l => `• ${l.name}`).join("\n") : ""}`, pool.slice(0, 3));
      }
      return out(`مفيش ${cat ? cat[0] : "نشاط"} مسجل${village ? " في " + village : ""} لحد دلوقتي — تقدر تنشر طلبك في **«مين عنده؟»**.`);
    }
    // (3) الأقسام المتاحة
    if (rx(/الاقسام|اقسام|التصنيفات|انواع الانشطه|ايه المتاح/)) {
      const byCat = {};
      listings.forEach(l => { const c = l.category || "غير مصنف"; byCat[c] = (byCat[c] || 0) + 1; });
      const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 12);
      return out(`الأقسام المتاحة:\n${rows.map(([c, n]) => `• **${c}** (${n})`).join("\n")}\nقولّي القسم أو الحاجة اللي محتاجها.`);
    }
    // (4) القرى
    if (rx(/القري|قري المركز|البلاد|المناطق|اكتر قري|ايه القري/)) {
      const byV = {};
      listings.forEach(l => { const v = l.village || ""; if (v) byV[v] = (byV[v] || 0) + 1; });
      const rows = Object.entries(byV).sort((a, b) => b[1] - a[1]).slice(0, 10);
      return out(`أكتر القرى فيها أنشطة:\n${rows.map(([v, n]) => `• **${v}** (${n})`).join("\n")}\nاكتب «صيدلية في الصوة» وأنا أدور لك.`);
    }
    // (5) محل بالاسم + سؤال عن معلوماته
    const placeWordsAll = new Set();
    (data.villages || []).forEach(v => words(v).forEach(w => { if (w.length > 2) placeWordsAll.add(w); }));
    const named = findByName(query, listings, placeWordsAll);
    const asksInfo = rx(/مواعيد|بيفتح|بيقفل|فاتح|مفتوح|يقفل|رقم|تليفون|واتس|عنوان|فين|مكان|تقييم|نجوم|نجمه|كام نجمة/);
    if (named && asksInfo) {
      const rt = ratingOf(named);
      const extra = rt ? `\n⭐ ${rt.toFixed(1)} من 5 (${(named.reviews || []).length} تقييم)` : "";
      return out(`**${named.name}**\n${contactLine(named)}${extra}${isOpen(named) ? "\n✅ **فاتح دلوقتي**" : ""}`, [named]);
    }
    // (6) الأعلى تقييم
    if (rx(/احسن|افضل|اعلي تقييم|الاعلي|احسنهم/)) {
      const pool = listings.filter(l => (!cat || norm(l.category).includes(cat[0])) && (!village || l.village === village) && ratingOf(l));
      if (pool.length) {
        const top = pool.sort((a, b) => ratingOf(b) - ratingOf(a)).slice(0, 3);
        return out(`الأعلى تقييم${cat ? " في " + cat[0] : ""}${village ? " في " + village : ""}:\n${top.map(l => `⭐ **${l.name}** — ${ratingOf(l).toFixed(1)} من 5 (${(l.reviews || []).length} تقييم)`).join("\n")}`, top);
      }
      const byEngage = listings.filter(l => (!cat || norm(l.category).includes(cat[0])) && (!village || l.village === village))
        .sort((x, y) => ((y.clicks || 0) * 3 + (y.views || 0)) - ((x.clicks || 0) * 3 + (x.views || 0))).slice(0, 3);
      if (byEngage.length) return out(`مفيش تقييمات مسجلة${cat ? " لـ" + cat[0] : ""}${village ? " في " + village : ""} لحد دلوقتي — دي الأكثر تفاعل:\n${byEngage.map(l => `• **${l.name}** — ${l.views || 0} مشاهدة`).join("\n")}`, byEngage);
      return out(`مفيش تقييمات مسجلة${cat ? " لـ" + cat[0] : ""}${village ? " في " + village : ""} لحد دلوقتي.`);
    }
    // (7) الأرخص
    if (rx(/ارخص|اقل سعر|رخيص|على قد الايد/)) {
      const pool = listings.filter(l => (!cat || norm(l.category).includes(cat[0])) && (!village || l.village === village) && minPriceOf(l) != null);
      if (pool.length) {
        const top = pool.sort((a, b) => minPriceOf(a) - minPriceOf(b)).slice(0, 3);
        return out(`الأرخص${cat ? " في " + cat[0] : ""}${village ? " في " + village : ""}:\n${top.map(l => `💵 **${l.name}** — يبدأ من ${priceLabel(minPriceOf(l))}`).join("\n")}`, top);
      }
      return out(`مفيش أسعار مسجلة${cat ? " لـ" + cat[0] : ""}${village ? " في " + village : ""} أقدر أقارن بيها.`);
    }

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
