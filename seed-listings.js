// Offline fallback seed listings (extracted from index.html in v93)
// Loaded on demand ONLY if Supabase is unreachable AND local cache is empty.
window.createGarakSeedListings = function(IMAGES) {
  return [
          {
            id: "ab1", name: "صيدلية د. عماد", category: "صيدليات وعيادات", village: "مركز أبوحماد",
            address: "شارع التحرير، مركز أبوحماد، الشرقية", phone: "0553405880", hours: "مفتوح 24 ساعة يومياً",
            open24h: true, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "خرائط Google / يلوبيدجز", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{ name: "صرف روشتات وأدوية", price: "متاح 24 ساعة", desc: "خدمة ليلية ومناوبة يومية" }],
            reviews: []
          },
          {
            id: "ab2", name: "صيدلية د. أميرة الأعصر", category: "صيدليات وعيادات", village: "مركز أبوحماد",
            address: "شارع المركز، بجوار المزلقان الجديد، مركز أبوحماد", phone: "01028383549", hours: "9 ص - 12 م (الجمعة 12:30 م - 12 م)",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "خرائط Google", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{ name: "أدوية ومستحضرات تجميل وعناية", price: "حسب الصنف", desc: "" }],
            reviews: []
          },
          {
            id: "ab3", name: "صيدلية د. عاطف محمد", category: "صيدليات وعيادات", village: "الصوة",
            address: "54 مساكن طابا، قرية الصوة، مركز أبوحماد", phone: "", hours: "مواعيد العمل تُؤكَّد بالتواصل",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "يلوبيدجز مصر", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{ name: "خدمات صيدلانية وأدوية", price: "بالصيدلية", desc: "يمكن للمالك إضافة الرقم والأصناف بعد التوثيق" }],
            reviews: []
          },
          {
            id: "ab4", name: "صيدلية د. سالي", category: "صيدليات وعيادات", village: "كفر عياد",
            address: "بجوار مدرسة عبد الجواد موسى للتعليم الأساسي، كفر عياد، أبوحماد", phone: "01271713399", hours: "مفتوح 24 ساعة يومياً",
            open24h: true, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "سمارت ميديكال / Google", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{ name: "صرف أدوية وخدمة مناوبة", price: "متاح 24 ساعة", desc: "ضمن شبكة سمارت للخدمات الطبية" }],
            reviews: []
          },
          {
            id: "ab5", name: "صيدلية د. أشرف محمد عبد القادر", category: "صيدليات وعيادات", village: "مركز أبوحماد",
            address: "شارع الجلاء، أمام موقف الزقازيق، مركز أبوحماد", phone: "01092288288", whatsapp: "01211911061", hours: "يومياً",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "سمارت للخدمات الطبية", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{ name: "صرف روشتات وتأمين طبي", price: "حسب الصنف", desc: "فرع آخر بجوار مدرسة الصنايع" }],
            reviews: []
          },
          {
            id: "ab6", name: "صيدلية يونس", category: "صيدليات وعيادات", village: "مركز أبوحماد",
            address: "كوبري المركز، أبوحماد، الشرقية", phone: "0553407776", hours: "يومياً",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دكتور يونيو", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{ name: "أدوية واستشارات صيدلانية", price: "حسب الصنف" }],
            reviews: []
          },
          {
            id: "ab7", name: "صيدلية الجمال", category: "صيدليات وعيادات", village: "عرب الفدان",
            address: "شارع عليوة، قرية عرب الفدان، مركز أبوحماد", phone: "01280253244", hours: "يومياً",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "خرائط Google", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{ name: "خدمات صيدلانية متكاملة", price: "حسب الصنف" }],
            reviews: []
          },
          {
            id: "ab8", name: "صيدلية د. أحمد محمد الناجي", category: "صيدليات وعيادات", village: "عرب الفدان",
            address: "شارع السلام، قرية عرب الفدان، مركز أبوحماد", phone: "01020487630", hours: "يومياً",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "سمارت للخدمات الطبية", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{ name: "صرف روشتات وتأمين طبي", price: "حسب الصنف" }],
            reviews: []
          },
          {
            id: "ab9", name: "مستشفى منارة الطب التخصصي (المنارة)", category: "صيدليات وعيادات", village: "القطاوية",
            address: "طريق خلف ميس الضباط، القطاوية، مركز أبوحماد", phone: "01067142105", hours: "مفتوح 24 ساعة يومياً",
            open24h: true, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "خرائط Google", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{ name: "طوارئ ورعاية طبية تخصصية", price: "متاح 24 ساعة", desc: "استقبال وعيادات خارجية" }],
            reviews: []
          },
          {
            id: "ab10", name: "كشري الطيب", category: "مطاعم ومأكولات", village: "القطاوية",
            address: "شارع الجيش، القطاوية، مركز أبوحماد", phone: "01202777815", whatsapp: "01212333357", hours: "يومياً",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "خرائط Google / يلوبيدجز", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.restaurant,
            items: [{ name: "أطباق كشري ومأكولات شعبية", price: "حسب الحجم", desc: "" }],
            reviews: []
          },
          {
            id: "ab11", name: "مشويات أولاد أبو عوف", category: "مطاعم ومأكولات", village: "مركز أبوحماد",
            address: "شارع الجيش، أبوحماد، الشرقية", phone: "01228881496", hours: "يومياً",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل إداريا", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.restaurant,
            items: [{ name: "مشويات على الفحم وطلبات عائلية", price: "حسب الطلب" }],
            reviews: []
          },
          {
            id: "ab12", name: "قصر الدسوقي للحلويات الشرقية", category: "مخبوزات وحلويات", village: "القطاوية",
            address: "طريق الإسماعيلية - الزقازيق، القطاوية، مركز أبوحماد", phone: "", hours: "يومياً",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "يلوبيدجز / خرائط Google", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.bakery,
            items: [{ name: "حلويات شرقية ومخبوزات ومعجنات", price: "بالمحل" }],
            reviews: []
          },
          {
            id: "ab13", name: "مونجيني (فرع أبوحماد)", category: "مخبوزات وحلويات", village: "مركز أبوحماد",
            address: "53 شارع سعد زغلول / كوبري السمك بجوار بنزينة أبو المجد، أبوحماد", phone: "", hours: "يومياً",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "يلوبيدجز / خرائط Google", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.bakery,
            items: [{ name: "تورت وجاتوهات ومخبوزات", price: "حسب الصنف" }],
            reviews: []
          },
          {
            id: "ab14", name: "مركز صيانة شاشات وريسيفر (العراقي)", category: "حرفيون وصيانة", village: "العراقي",
            address: "قرية العراقي، مركز أبوحماد، الشرقية", phone: "01229222975", hours: "يومياً — بالتواصل الهاتفي",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل مراكز الصيانة (سوفتاوي)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.craftsmen,
            items: [{ name: "صيانة شاشات وأجهزة ريسيفر", price: "حسب العطل" }],
            reviews: []
          },
          {
            id: "ab15", name: "صيدليات أورنج (فرع بحطيط)", category: "صيدليات وعيادات", village: "بحطيط",
            address: "قرية بحطيط، مركز أبوحماد، الشرقية", phone: "19001", hours: "يومياً",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "سمارت للخدمات الطبية", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{ name: "الخط الساخن وصرف الأدوية", price: "19001" }],
            reviews: []
          },
          {
            id: "ab16", name: "صيدلية العزبي (فرع أبوحماد)", category: "صيدليات وعيادات", village: "مركز أبوحماد",
            address: "شارع الجيش، أمام مسجد النصر، مركز أبوحماد", phone: "19600", hours: "يومياً",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "سمارت للخدمات الطبية", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{ name: "الخط الساخن والروشتات الطبية", price: "19600" }],
            reviews: []
          },
          {
            id: "ab17", name: "أزياء الأصل للملابس الجاهزة", category: "ملابس جاهزة", village: "مركز أبوحماد",
            address: "2 شارع الجيش، مركز أبوحماد، الشرقية", phone: "", hours: "يومياً",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "يلوبيدجز مصر", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.building,
            items: [{ name: "ملابس جاهزة", price: "بالمحل" }],
            reviews: []
          },
          {
            id: "ab18", name: "رئاسة مركز ومدينة أبوحماد", category: "خدمات حكومية ورسمية", village: "مركز أبوحماد",
            address: "شارع الجلاء، أمام مركز الشرطة، أبوحماد", phone: "0553407740", hours: "مواعيد العمل الرسمية",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "بوابة محافظة الشرقية الرسمية", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.building,
            items: [{ name: "الاستعلامات والخدمات المحلية", price: "0553407740 / 0553400073" }],
            reviews: []
          },
          {
            id: "ab19", name: "مكتب بريد الصوة", category: "خدمات حكومية ورسمية", village: "الصوة",
            address: "قرية الصوة، مركز أبوحماد، الشرقية (الرقم البريدي: 44724)", phone: "0553480016", hours: "الأحد إلى الخميس: 8 ص - 3 م",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل الرقم البريدي المصري (egpostal.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.building,
            items: [{"name": "خدمات البريد والرقم البريدي 44724", "price": "الأحد–الخميس 8 ص - 3 م"}],
            reviews: []
          },
          {
            id: "ab20", name: "صيدلية د. طارق حسين محمد المسلمي", category: "صيدليات وعيادات", village: "عمريط",
            address: "ناحية عمريط، الوحدة المحلية بالصوة، أبوحماد، الشرقية", phone: "0553481122", hours: "مواعيد العمل تُؤكَّد بالتواصل",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل 140 أونلاين الرسمي (140online.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{"name": "صرف الأدوية والروشتات", "price": "حسب الصنف"}],
            reviews: []
          },
          {
            id: "ab21", name: "عيادة د. أحمد حمدي صبره (طب وجراحة العيون)", category: "صيدليات وعيادات", village: "السناجرة",
            address: "السناجرة، أمام قصر النائب أحمد فؤاد أبادة، أبوحماد، الشرقية", phone: "", hours: "السبت والاثنين والأربعاء: 7 م - 9 م",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "منصة نظارتي الطبية (nzarty.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{"name": "كشف طب وجراحة العيون (فرع السناجرة)", "price": "200 جنيه (حسب صفحة نظارتي)"}],
            reviews: []
          },
          {
            id: "ab22", name: "مكتب بريد الخيس", category: "خدمات حكومية ورسمية", village: "الخيس",
            address: "قرية الخيس، الوحدة المحلية بالصوة، أبوحماد (الرقم البريدي: 44912)", phone: "0553480187", hours: "الأحد إلى الخميس: 8 ص - 3 م",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "خريطة البريد المصري (epostalmap.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.building,
            items: [{"name": "خدمات البريد والرقم البريدي 44912", "price": "الرقم المالي: 10263"}],
            reviews: []
          },
          {
            id: "ab23", name: "مكتب بريد صفط الحنة", category: "خدمات حكومية ورسمية", village: "صفط الحنة",
            address: "قرية صفط الحنة، مركز أبوحماد، الشرقية (الرقم البريدي: 44953)", phone: "", hours: "الأحد إلى الخميس: 8 ص - 3 م",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل الرقم البريدي المصري (egpostal.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.building,
            items: [{"name": "خدمات البريد والرقم البريدي 44953", "price": "الرقم المالي: 10302"}],
            reviews: []
          },
          {
            id: "ab24", name: "مكتب بريد عليم", category: "خدمات حكومية ورسمية", village: "عليم",
            address: "قرية عليم، الوحدة المحلية بالصوة، أبوحماد (الرقم البريدي: 47559)", phone: "", hours: "الأحد إلى الخميس (مواعيد العمل الرسمية)",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل الرقم البريدي المصري (egpostal.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.building,
            items: [{"name": "خدمات البريد والرقم البريدي 47559", "price": "الرقم المالي: 10608"}],
            reviews: []
          },
          {
            id: "ab25", name: "مدرسة الصوة الثانوية المشتركة", category: "خدمات حكومية ورسمية", village: "الصوة",
            address: "قرية الصوة، مركز أبوحماد، الشرقية", phone: "0553481189", hours: "مواعيد الدراسة الرسمية",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل عنواني (3enwany.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.building,
            items: [{"name": "التعليم الثانوي العام (مشتركة حكومي)", "price": "مؤسسة تعليمية حكومية"}],
            reviews: []
          },
          {
            id: "ab26", name: "مدرسة السناجرة الابتدائية", category: "خدمات حكومية ورسمية", village: "السناجرة",
            address: "قرية السناجرة، الوحدة المحلية بالصوة، أبوحماد", phone: "0553481026", hours: "مواعيد الدراسة الرسمية",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل عنواني (3enwany.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.building,
            items: [{"name": "التعليم الابتدائي الحكومي", "price": "مؤسسة تعليمية حكومية"}],
            reviews: []
          },
          {
            id: "ab27", name: "مدرسة السناجرة التجارية المشتركة", category: "خدمات حكومية ورسمية", village: "السناجرة",
            address: "قرية السناجرة، الوحدة المحلية بالصوة، أبوحماد", phone: "0553481027", hours: "مواعيد الدراسة الرسمية",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل 140 أونلاين الرسمي (140online.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.building,
            items: [{"name": "التعليم الفني التجاري", "price": "مؤسسة تعليمية حكومية"}],
            reviews: []
          },
          {
            id: "ab28", name: "مدرسة كشيك الابتدائية", category: "خدمات حكومية ورسمية", village: "كشيك",
            address: "قرية كشيك، مقر المعهد الديني الأزهري، الصوة، الشرقية", phone: "0553483019", hours: "مواعيد الدراسة الرسمية",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل 140 أونلاين الرسمي (140online.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.building,
            items: [{"name": "التعليم الابتدائي الحكومي", "price": "مؤسسة تعليمية حكومية"}],
            reviews: []
          },
          {
            id: "ab29", name: "مدرسة عليم الابتدائية (عليم ب)", category: "خدمات حكومية ورسمية", village: "عليم",
            address: "قرية عليم، الوحدة المحلية بالصوة، أبوحماد", phone: "0553480488", hours: "مواعيد الدراسة الرسمية",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل عنواني (3enwany.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.building,
            items: [{"name": "التعليم الابتدائي الحكومي", "price": "مؤسسة تعليمية حكومية"}],
            reviews: []
          },
          {
            id: "ab30", name: "الوحدة الصحية بصفط الحنة", category: "صيدليات وعيادات", village: "صفط الحنة",
            address: "قرية صفط الحنة، الوحدة المحلية بالصوة، مركز أبوحماد", phone: "", hours: "مواعيد العمل الرسمية للوحدات الصحية",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "خريطة مشروعات مصر الرسمية (egy-map.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{"name": "خدمات الرعاية الصحية الأولية", "price": "خدمة حكومية"}],
            reviews: []
          },
          {
            id: "ab31", name: "مستشفى أبو حماد المركزي", category: "صيدليات وعيادات", village: "مركز أبوحماد",
            address: "شارع التحرير، مركز أبوحماد، الشرقية", phone: "0553400050", hours: "مفتوح 24 ساعة (طوارئ)",
            open24h: true, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل 140 أونلاين الرسمي (140online.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{"name": "أرقام بديلة للاستقبال", "price": "0553407055 / 0553407058"}],
            reviews: []
          },
          {
            id: "ab32", name: "مستشفى أبوساطي التخصصي", category: "صيدليات وعيادات", village: "مركز أبوحماد",
            address: "جوار المحكمة، مركز أبوحماد، الشرقية", phone: "0553400744", hours: "مفتوح 24 ساعة",
            open24h: true, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل 140 أونلاين الرسمي (140online.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{"name": "رقم بديل", "price": "0553402369"}],
            reviews: []
          },
          {
            id: "ab33", name: "مكتب صحة أبوحماد", category: "خدمات حكومية ورسمية", village: "مركز أبوحماد",
            address: "شارع عبد السلام عارف متفرع من شارع بورسعيد، أبوحماد", phone: "0553400196", hours: "مواعيد العمل الرسمية",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل الخدمات العامة الرسمي (ILO/Egypt)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.building,
            items: [{"name": "شهادات المواليد والوفيات والخدمات الصحية", "price": "خدمة حكومية"}],
            reviews: []
          },
          {
            id: "ab34", name: "مكتبة وليد", category: "مكتبات وقرطاسية وطباعة", village: "مركز أبوحماد",
            address: "شارع الزهور، أبوحماد، الشرقية", phone: "01228810146", hours: "مواعيد العمل تُؤكَّد بالتواصل",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل 140 (dalil140.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.bookstore,
            items: [{"name": "أدوات مكتبية وقرطاسية ومستلزمات مدرسية", "price": "بالمحل"}],
            reviews: []
          },
          {
            id: "ab35", name: "مكتبة الفارابي", category: "مكتبات وقرطاسية وطباعة", village: "مركز أبوحماد",
            address: "حي المغازي، شارع صيدلية د. منى بكري، أبوحماد", phone: "01012829207", hours: "مواعيد العمل تُؤكَّد بالتواصل",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "صفحة الموزعين المعتمدين (mr-ahmed-adel.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.bookstore,
            items: [{"name": "كتب ومستلزمات دراسية", "price": "بالمحل"}],
            reviews: []
          },
          {
            id: "ab36", name: "مطعم القرش (مأكولات بحرية)", category: "مطاعم ومأكولات", village: "مركز أبوحماد",
            address: "برج أباظة، مركز أبوحماد، الشرقية", phone: "0553418168", whatsapp: "01212118080", hours: "مواعيد العمل تُؤكَّد بالتواصل",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل 140 أونلاين الرسمي (140online.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.restaurant,
            items: [{"name": "مأكولات بحرية وأسماك", "price": "حسب الطلب"}],
            reviews: []
          },
          {
            id: "ab37", name: "سوبر ماركت شيخون", category: "سوبر ماركت وتموين", village: "مركز أبوحماد",
            address: "شارع سعد زغلول، مركز أبوحماد، الشرقية", phone: "0553414550", hours: "مواعيد العمل تُؤكَّد بالتواصل",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل 140 أونلاين الرسمي (140online.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.grocery,
            items: [{"name": "مواد غذائية وسلع تموينية", "price": "بالمحل"}],
            reviews: []
          },
          {
            id: "ab38", name: "صيدلية مصر (أبوحماد)", category: "صيدليات وعيادات", village: "مركز أبوحماد",
            address: "شارع بورسعيد، مركز أبوحماد، الشرقية", phone: "0553400450", whatsapp: "01115918469", hours: "مواعيد العمل تُؤكَّد بالتواصل",
            open24h: false, verified: false, plan: "مجاني", active: true, views: 0, clicks: 0,
            source: "دليل 140 أونلاين الرسمي (140online.com)", ownerClaimed: false, ownerPinHash: null, ownerSalt: null,
            offer: "", image: IMAGES.pharmacy,
            items: [{"name": "أدوية ومستلزمات طبية", "price": "حسب الصنف"}],
            reviews: []
          }
        ];
};
