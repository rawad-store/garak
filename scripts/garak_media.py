#!/usr/bin/env python3
"""منطق اختيار صورة النشاط المشتركة بين مولّد الكروت ومولّد الصفحات.
الصور العامة (stock) في مجلد images غير مسموح بها كنشاط محدد: بتستبدل بشريحة الفئة.
"""
import glob, os, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

CAT_SLUGS = [
    (r"مكتب|قرطاس|طباع", "books"),
    (r"صيدل|عياد|طبي|مستشف|دكتور", "pharmacy"),
    (r"مطاعم|مأكول|كشري|مشوي|بحري", "food"),
    (r"سوبر|تموين|بقال", "market"),
    (r"حرف|صيانة|ورش", "crafts"),
    (r"مخبوز|حلويات|كافيه|كوفي", "bakery"),
    (r"ملابس|أزياء|احذية|أحذية", "clothes"),
    (r"حكوم|رسمي|بريد|مدرس|مدرسة|وحدة", "gov"),
    (r"ألبان|البان|زراع|بذور|أسمدة", "dairy"),
]


def slug_for(category):
    c = (category or "").strip()
    for pat, slug in CAT_SLUGS:
        if re.search(pat, c):
            return slug
    return "other"


def stock_basenames():
    """أسماء ملفات الصور العامة المذكورة في IMAGES داخل app.js"""
    try:
        src = (ROOT / "app.js").read_text(encoding="utf-8")
    except OSError:
        return set()
    m = re.search(r"const IMAGES = \{(.*?)\};", src, re.S)
    if not m:
        return set()
    return {os.path.basename(v) for _, v in re.findall(r'(\w+):\s*"([^"]+)"', m.group(1))}


def pick_image(listing):
    """يرجّع مسار صورة النشاط الحقيقية (ملف محلي أو رابط من التخزين السحابي)، أو شريحة الفئة."""
    rel = (listing.get("image") or "").strip()
    if rel:
        if rel.startswith("http://") or rel.startswith("https://"):
            # صور أصحاب الأنشطة تُرفع إلى Supabase Storage وبتيجي كرابط كامل
            return rel
        base = os.path.basename(rel)
        if base not in stock_basenames() and (ROOT / rel).exists():
            return rel
    slug = slug_for(listing.get("category"))
    cand = f"images/cat/{slug}.jpg"
    return cand if (ROOT / cand).exists() else "images/cat/other.jpg"


# --- خطوط عربية: مسارات مرشّحة + بحث تلقائي، عشان تشتغل في أي بيئة (مثلًا GitHub Actions) ---
FONT_CANDIDATES = {
    "bold": [
        "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf",
        "/usr/share/fonts/opentype/noto/NotoSansArabic-Bold.ttf",
        "/usr/share/fonts/truetype/kacst/KacstTitle.ttf",
    ],
    "semi": [
        "/usr/share/fonts/truetype/noto/NotoSansArabic-SemiBold.ttf",
        "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf",
        "/usr/share/fonts/opentype/noto/NotoSansArabic-Bold.ttf",
    ],
    "kufi": [
        "/usr/share/fonts/truetype/noto/NotoKufiArabic-ExtraBold.ttf",
        "/usr/share/fonts/truetype/noto/NotoKufiArabic-Bold.ttf",
        "/usr/share/fonts/truetype/noto/NotoSansArabic-Bold.ttf",
    ],
    "latin": [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ],
}
_FONT_CACHE = {}


def font_path(kind="bold"):
    """أول خط موجود من المرشّحين، وإلا أول خط عربي/لاتيني متاح في النظام."""
    if kind in _FONT_CACHE:
        return _FONT_CACHE[kind]
    for cand in FONT_CANDIDATES.get(kind, []):
        if os.path.exists(cand):
            _FONT_CACHE[kind] = cand
            return cand
    patterns = (["*Arabic*Bold*.ttf", "*Arabic*.ttf"] if kind != "latin"
                else ["DejaVuSans-Bold.ttf", "LiberationSans-Bold.ttf"])
    for pat in patterns:
        for base in ("/usr/share/fonts", "/usr/local/share/fonts"):
            hits = sorted(glob.glob(os.path.join(base, "**", pat), recursive=True))
            if hits:
                _FONT_CACHE[kind] = hits[0]
                return hits[0]
    raise SystemExit(
        "مفيش خط عربي على الجهاز — ثبّت fonts-noto-core (Ubuntu) قبل تشغيل مولّد الكروت"
    )
