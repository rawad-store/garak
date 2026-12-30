#!/usr/bin/env python3
"""مولّد كروت المشاركة: صورة النشاط جانب لوجو جارك (1200×630 JPEG) + تحديث وسوم og في صفحات الأنشطة.
التشغيل من جذر المستودع: python scripts/build_share_cards.py [--only ab2,ab10]
"""
import io, json, os, re, sys, pathlib, urllib.request
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import garak_media as gm
import garak_data

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "images" / "share"
FONT_DIR = pathlib.Path("/usr/share/fonts/truetype/noto")
F_BOLD = gm.font_path("bold")
F_SEMI = gm.font_path("semi")
F_KUFI = gm.font_path("kufi")
W, H = 1200, 630
NAVY, NAVY2, AMBER, GREEN = (11, 27, 46), (22, 74, 138), (246, 178, 27), (16, 185, 129)


def image_map():
    src = open(ROOT / "app.js", encoding="utf-8").read()
    m = re.search(r"const IMAGES = \{(.*?)\};", src, re.S)
    out = {}
    if m:
        for k, v in re.findall(r'(\w+):\s*"([^"]+)"', m.group(1)):
            out[k] = v
    return out


def load_listings():
    """نفس مصدر صفحات الأنشطة: Supabase الحيّ + owner-listings (الحيّ يفوز)."""
    rows, live = garak_data.load_listings()
    out, seen = [], set()
    for r in rows:
        rid = str(r.get("id") or "")
        if not rid or rid in seen:
            continue
        seen.add(rid)
        out.append({"id": rid, "name": r.get("name") or "", "category": r.get("category") or "",
                    "village": r.get("village") or "", "image": r.get("image") or ""})
    print(f"source: {'live Supabase' if live else 'repo files'} | listings: {len(out)}")
    # حماية: على GitHub، لو البيانات الحيّة مش متاحة منكتبش كروت ناقصة تغطي اللي موجود.
    if not live and os.environ.get("GITHUB_ACTIONS"):
        print("FAIL: Supabase مش متاح وقت البناء — توليد الكروت اتوقف.", file=sys.stderr)
        raise SystemExit(1)
    return out


def rounded(im, radius):
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, im.size[0], im.size[1]], radius=radius, fill=255)
    im = im.convert("RGB")
    im.putalpha(mask)
    return im


def contain_blur(im, w, h, radius=0):
    """الصورة كاملة (من غير قص) فوق نسخة مموّهة منها — عشان لوحة المحل ما تتقصّش."""
    base = cover(im, w, h).filter(ImageFilter.GaussianBlur(26))
    base = Image.blend(base, Image.new("RGB", (w, h), (12, 30, 52)), 0.35)
    im2 = im.convert("RGB")
    sw, sh = im2.size
    scale = min(w / sw, h / sh)
    im2 = im2.resize((max(1, int(sw * scale)), max(1, int(sh * scale))), Image.LANCZOS)
    base.paste(im2, ((w - im2.size[0]) // 2, (h - im2.size[1]) // 2))
    return base


def cover(im, w, h):
    im = im.convert("RGB")
    sw, sh = im.size
    scale = max(w / sw, h / sh)
    im = im.resize((max(1, int(sw * scale + 0.5)), max(1, int(sh * scale + 0.5))), Image.LANCZOS)
    sw, sh = im.size
    left, top = (sw - w) // 2, (sh - h) // 2
    return im.crop((left, top, left + w, top + h))


def wrap(draw, text, font, max_w):
    words, lines, cur = text.split(), [], ""
    for wd in words:
        t = (cur + " " + wd).strip()
        if draw.textlength(t, font=font) <= max_w or not cur:
            cur = t
        else:
            lines.append(cur); cur = wd
    if cur: lines.append(cur)
    return lines


def rtl(draw, xy, text, font, fill, anchor="rt"):
    draw.text(xy, text, font=font, fill=fill, anchor=anchor, direction="rtl", language="ar")


def build_card(row, out_path):
    base = Image.new("RGB", (W, H), NAVY)
    d = ImageDraw.Draw(base)
    for y in range(H):
        t = y / H
        d.line([(0, y), (W, y)], fill=(int(NAVY[0] + (NAVY2[0] - NAVY[0]) * t * 0.55),
                                       int(NAVY[1] + (NAVY2[1] - NAVY[1]) * t * 0.55),
                                       int(NAVY[2] + (NAVY2[2] - NAVY[2]) * t * 0.55)))
    # soft glow
    glow = Image.new("RGB", (W, H), NAVY)
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-260, 300, 620, 1000], fill=(30, 90, 160))
    glow = glow.filter(ImageFilter.GaussianBlur(140))
    base = Image.blend(base, glow, 0.35)
    d = ImageDraw.Draw(base)

    # ---- photo card (left) ----
    px, py, pw, ph = 44, 62, 600, 506
    photo = None
    img_rel = gm.pick_image(row)
    if img_rel.startswith("images/cat/"):
        img_rel = ""  # شريحة الفئة مش صورة النشاط: الكارت بيستخدم الحرف بدل التكرار
    if img_rel:
        try:
            if img_rel.startswith("http://") or img_rel.startswith("https://"):
                req = urllib.request.Request(img_rel, headers={"User-Agent": "garak-card-bot/1.0"})
                with urllib.request.urlopen(req, timeout=30) as r:
                    photo = contain_blur(Image.open(io.BytesIO(r.read())), pw, ph)
            else:
                p = ROOT / img_rel
                if p.exists():
                    photo = contain_blur(Image.open(p), pw, ph)
        except Exception:
            photo = None
    if photo is None:
        # لوحة الفئة: بديل صادق عن صورة مش بتاعة النشاط
        photo = Image.new("RGB", (pw, ph), (17, 42, 70))
        pd = ImageDraw.Draw(photo)
        for yy in range(ph):
            t = yy / ph
            pd.line([(0, yy), (pw, yy)], fill=(int(17 + 16 * t), int(42 + 34 * t), int(70 + 56 * t)))
        cx, cy = pw // 2, ph // 2
        pd.ellipse([cx - 210, cy - 210, cx + 210, cy + 210], outline=(52, 96, 148), width=2)
        pd.ellipse([cx - 176, cy - 176, cx + 176, cy + 176], outline=(40, 78, 124), width=2)
        cat = (row.get("category") or "").strip() or "أنشطة وخدمات"
        f_cat = ImageFont.truetype(str(F_KUFI), 52 if len(cat) <= 16 else 44)
        lines = wrap(pd, cat, f_cat, pw - 110)[:2]
        total = len(lines) * 66
        yy = cy - total // 2 + 20
        for ln in lines:
            pd.text((cx, yy), ln, font=f_cat, fill=(255, 255, 255), anchor="mt", direction="rtl", language="ar")
            yy += 66
        pd.rounded_rectangle([cx - 54, cy + total // 2 + 34, cx + 54, cy + total // 2 + 40], radius=3, fill=(246, 178, 27))

    card = rounded(photo, 30)
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([px - 6, py + 14, px + pw + 6, py + ph + 18], radius=34, fill=(0, 0, 0, 120))
    base = Image.alpha_composite(base.convert("RGBA"), shadow.filter(ImageFilter.GaussianBlur(18))).convert("RGB")
    base.paste(card, (px, py), card)
    d = ImageDraw.Draw(base)
    d.rounded_rectangle([px, py, px + pw, py + ph], radius=30, outline=(255, 255, 255), width=4)

    # ---- brand block (right, RTL) ----
    right = W - 56
    logo = Image.open(ROOT / "icon-512.png").convert("RGB").resize((104, 104), Image.LANCZOS)
    logo = rounded(logo, 26)
    base.paste(logo, (right - 104, 54), logo)
    d = ImageDraw.Draw(base)

    f_kufi = ImageFont.truetype(str(F_KUFI), 70)
    rtl(d, (right, 178), "جارك", f_kufi, (255, 255, 255), anchor="rt")
    f_latin = ImageFont.truetype(gm.font_path("latin"), 22)
    d.text((right, 264), "G A R A K", font=f_latin, fill=AMBER, anchor="rt")
    f_tag = ImageFont.truetype(str(F_SEMI), 27)
    rtl(d, (right, 302), "دليل أبوحماد وقراها", f_tag, (196, 214, 238), anchor="rt")

    # ---- business name + meta ----
    name = (row.get("name") or "نشاط").strip()
    # الأقواس مش موجودة في خط الواجهة المستخدم للكارت: نحوّلها لشرطة
    name = re.sub(r"[()\[\]{}]", " ", name)
    name = re.sub(r"\s+", " ", name).strip() or "نشاط"
    f_name = ImageFont.truetype(str(F_BOLD), 46)
    lines = wrap(d, name, f_name, 470)[:2]
    step = 58
    if len(lines) > 1:
        f_name = ImageFont.truetype(str(F_BOLD), 39)
        lines = wrap(d, name, f_name, 470)[:2]
        step = 50
    y = 368
    for ln in lines:
        rtl(d, (right, y), ln, f_name, (255, 255, 255), anchor="rt"); y += step
    meta = " - ".join([x for x in [(row.get("category") or "").strip(), (row.get("village") or "").strip()] if x])
    if meta:
        f_meta = ImageFont.truetype(str(F_SEMI), 26)
        rtl(d, (right, y + 4), meta, f_meta, (255, 214, 120), anchor="rt")

    # ---- bottom chips ----
    chip = "بدون عمولة - واتساب مباشر"
    f_chip = ImageFont.truetype(str(F_SEMI), 24)
    tw = d.textlength(chip, font=f_chip)
    d.rounded_rectangle([right - tw - 40, 540, right, 590], radius=25, fill=(16, 185, 129))
    rtl(d, (right - 20, 565), chip, f_chip, (255, 255, 255), anchor="rm")

    OUT.mkdir(parents=True, exist_ok=True)
    base.save(out_path, "JPEG", quality=88, optimize=True, progressive=True)
    return out_path


def update_page(row, card_rel):
    page = ROOT / "places" / f"{row['id']}.html"
    if not page.exists():
        return False
    s = page.read_text(encoding="utf-8")
    url = "https://rawad-store.github.io/garak/" + card_rel
    s = re.sub(r'<meta property="og:image" content="[^"]*"', f'<meta property="og:image" content="{url}"', s, count=1)
    s = re.sub(r'<meta name="twitter:image" content="[^"]*"', f'<meta name="twitter:image" content="{url}"', s, count=1)
    if 'property="og:image:width"' not in s:
        s = s.replace(f'<meta property="og:image" content="{url}"',
                      f'<meta property="og:image" content="{url}">\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">\n  <meta property="og:image:type" content="image/jpeg"', 1)
    page.write_text(s, encoding="utf-8")
    return True


if __name__ == "__main__":
    only = None
    if "--only" in sys.argv:
        only = set(sys.argv[sys.argv.index("--only") + 1].split(","))
    rows = load_listings()
    made = pages = 0
    for r in rows:
        if only and r["id"] not in only:
            continue
        rel = f"images/share/{r['id']}.jpg"
        build_card(r, ROOT / rel)
        made += 1
        if update_page(r, rel):
            pages += 1
    ids = sorted({r["id"] for r in rows if (ROOT / "places" / f"{r['id']}.html").exists()})
    (ROOT / "data" / "share-pages.js").write_text(
        "window.GARAK_SHARE_PAGES = " + json.dumps(ids, ensure_ascii=False) + ";\n", encoding="utf-8")
    print(f"cards: {made} | pages updated: {pages} | share-pages: {len(ids)}")
