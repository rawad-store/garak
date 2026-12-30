#!/usr/bin/env python3
"""فحص بيئة توليد الكروت: Pillow + تشكيل عربي (raqm) + الخطوط + رسم كارت تجريبي.
بيتشغّل قبل بناء الصفحات في GitHub Actions عشان أي نقص يظهر كفشل واضح بدل كروت تالفة.
"""
import io, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

fail = []

try:
    import PIL
    from PIL import Image, ImageDraw, ImageFont, features
except Exception as e:  # noqa: BLE001
    print(f"FAIL: Pillow مش متاح ({e})")
    raise SystemExit(1)
print(f"Pillow: {PIL.__version__}")
print(f"raqm (تشكيل عربي): {bool(features.check('raqm'))}")
if not features.check("raqm"):
    fail.append("raqm مش متاح — النص العربي هيتكتب من غير تشكيل صحيح (ثبّت libraqm)")

import garak_media as gm

try:
    fonts = {k: gm.font_path(k) for k in ("bold", "semi", "kufi", "latin")}
    for k, v in fonts.items():
        print(f"font[{k}]: {v}")
except SystemExit as e:
    fail.append(str(e))

# كارت تجريبي: نتأكد إن الرسم فيه حبر فعلي (مش صفحة فاضية أو مربعات)
try:
    img = Image.new("RGB", (400, 120), (11, 27, 46))
    d = ImageDraw.Draw(img)
    f = ImageFont.truetype(gm.font_path("kufi"), 48)
    d.text((200, 60), "جارك أبوحماد", font=f, fill=(255, 255, 255), anchor="mm", direction="rtl", language="ar")
    buf = io.BytesIO(); img.save(buf, "JPEG", quality=80)
    raw = img.convert("L").tobytes()
    white = sum(1 for b in raw if b > 120)
    print(f"test card ink pixels: {white}")
    if white < 400:
        fail.append("الكارت التجريبي فاضي — الخط مش بيرسم العربي")
except Exception as e:  # noqa: BLE001
    fail.append(f"رسم الكارت التجريبي فشل: {type(e).__name__}: {e}")

if fail:
    print("\nFAIL:")
    for f_ in fail:
        print(" -", f_)
    raise SystemExit(1)
print("\nOK: بيئة الكروت جاهزة")
