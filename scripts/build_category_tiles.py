#!/usr/bin/env python3
"""شرائح الفئات: صورة 900×675 بهوية جارك لكل فئة، تُستخدم للنشاطات اللي ملهاش صورة حقيقية."""
import pathlib
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import garak_media as gm

ROOT = gm.ROOT
OUT = ROOT / "images" / "cat"
F_BOLD = gm.font_path("bold")
F_SEMI = gm.font_path("semi")
F_KUFI = gm.font_path("kufi")
LATIN = gm.font_path("latin")
W, H = 900, 675
NAVY, BLUE, AMBER = (11, 27, 46), (22, 74, 138), (246, 178, 27)

TILES = {
    "pharmacy": ("صيدليات وعيادات", "PHARMACIES & CLINICS"),
    "food": ("مطاعم ومأكولات", "RESTAURANTS & FOOD"),
    "bakery": ("مخبوزات وحلويات", "BAKERY & SWEETS"),
    "market": ("سوبر ماركت وتموين", "MARKET & GROCERY"),
    "books": ("مكتبات وقرطاسية", "BOOKS & STATIONERY"),
    "crafts": ("حرفيون وصيانة", "CRAFTS & REPAIRS"),
    "clothes": ("ملابس جاهزة", "CLOTHING"),
    "gov": ("خدمات حكومية ورسمية", "GOVERNMENT SERVICES"),
    "dairy": ("ألبان ومستلزمات زراعية", "DAIRY & FARM SUPPLIES"),
    "other": ("أنشطة وخدمات", "LOCAL BUSINESSES"),
}


def tile(slug, name, latin):
    im = Image.new("RGB", (W, H), NAVY)
    d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H
        d.line([(0, y), (W, y)], fill=(int(NAVY[0] + (BLUE[0] - NAVY[0]) * t * 0.5),
                                       int(NAVY[1] + (BLUE[1] - NAVY[1]) * t * 0.5),
                                       int(NAVY[2] + (BLUE[2] - NAVY[2]) * t * 0.5)))
    glow = Image.new("RGB", (W, H), NAVY)
    gd = ImageDraw.Draw(glow)
    gd.ellipse([-160, 380, 520, 900], fill=(30, 90, 160))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    im = Image.blend(im, glow, 0.4)
    d = ImageDraw.Draw(im)

    # حلقة زخرفية
    d.ellipse([W // 2 - 190, 120, W // 2 + 190, 500], outline=(58, 104, 160), width=3)
    d.ellipse([W // 2 - 150, 160, W // 2 + 150, 460], outline=(44, 84, 134), width=2)

    logo = Image.open(ROOT / "icon-512.png").convert("RGB").resize((96, 96), Image.LANCZOS)
    mask = Image.new("L", (96, 96), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, 96, 96], radius=24, fill=255)
    im.paste(logo, (W // 2 - 48, 196), mask)
    d = ImageDraw.Draw(im)

    f_name = ImageFont.truetype(F_KUFI, 54)
    d.text((W // 2, 350), name, font=f_name, fill=(255, 255, 255), anchor="mm", direction="rtl", language="ar")
    f_lat = ImageFont.truetype(LATIN, 20)
    d.text((W // 2, 404), latin, font=f_lat, fill=AMBER, anchor="mm")
    d.rounded_rectangle([W // 2 - 60, 438, W // 2 + 60, 444], radius=3, fill=AMBER)

    f_tag = ImageFont.truetype(F_SEMI, 30)
    d.text((W // 2, 500), "جارك، دليل أبوحماد وقراها", font=f_tag, fill=(206, 222, 244), anchor="mm",
           direction="rtl", language="ar")
    f_small = ImageFont.truetype(F_SEMI, 22)
    d.text((W // 2, 560), "الأنشطة والتليفونات والعروض في مكان واحد", font=f_small, fill=(150, 176, 208), anchor="mm",
           direction="rtl", language="ar")
    return im


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for slug, (name, latin) in TILES.items():
        tile(slug, name, latin).save(OUT / f"{slug}.jpg", "JPEG", quality=86, optimize=True, progressive=True)
    print("tiles:", len(TILES), "->", OUT)
