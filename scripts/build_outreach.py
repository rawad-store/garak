#!/usr/bin/env python3
"""مولّد رسائل صفحة التواصل outreach-x7k2.html.
مصدر واحد للصياغة: القوالب الثلاثة تحت + بيانات الأنشطة.
التشغيل من جذر المستودع: python scripts/build_outreach.py
"""
import json, re, urllib.parse, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = ROOT / "outreach-x7k2.html"
BASE = "https://rawad-store.github.io/garak/?id="

# ---- القوالب (مصدر الصياغة) ----
T_PHARMACY = """السلام عليكم ورحمة الله وبركاته 🌹
مع حضرتك طارق ابويحيى المغربي، (مكتبة الرواد بمجمع الصوة).

عملت تطبيق «جارك» — دليل وخدمات لأهل مركز أبوحماد وجميع قراه: بيجمع الأنشطة والخدمات والتوصيل في مكان واحد، ويسهّل على الناس إنهم يوصلوا للصيدلية اللي محتاجينها بسرعة.

ضفت «{shop}» على التطبيق، وحضرتك تقدر تسجل كمالك وتدير صفحتك بنفسك: مواعيد العمل، العروض، والرد على استفسارات وتقييمات العملاء. الخدمة مجانية بالكامل، والتسجيل دقيقة واحدة، وأنا موجود لو احتجت أي مساعدة في أي خطوة.

{incentive}

رابط صفحتك على التطبيق: {link}
يشرفنا وجودكم"""

T_SHOP = """السلام عليكم ورحمة الله وبركاته 🌹
مع حضرتك طارق ابويحيى المغربي، (مكتبة الرواد بمجمع الصوة).

عملت تطبيق «جارك» — دليل وخدمات لأهل مركزنا كله وجميع القرى: بيجمع المحلات والخدمات والتوصيل في مكان واحد عشان الناس تلاقي بعض بسهولة.

ضفت {noun} «{shop}» عليه، وتقدر حضرتك تسجل كمالك وتتحكم في صفحتك بنفسك: تعمل عروض، ترد على تقييمات الزباين، والناس توصلك أسهل. مجاني تمامًا والتسجيل دقيقة واحدة، ولو محتاج مساعدة في أي خطوة أنا في الخدمة.

{incentive}

رابط صفحتك على التطبيق: {link}
يشرفنا وجودكم"""

T_FORMAL = """السلام عليكم ورحمة الله وبركاته
مع حضرتكم طارق ابويحيى المغربي، (مكتبة الرواد بمجمع الصوة).

أتشرف بتعريف حضراتكم بتطبيق «جارك» — دليل وخدمات لأهل مركز أبوحماد وجميع قراه، يجمع الأنشطة والخدمات والتوصيل في مكان واحد ليتيسّر على أهل المركز الوصول إليها.

يسعدنا انضمام «{shop}» إلى التطبيق، ويشرفنا انضمام حضراتكم إلى تطبيق جارك: يمكنكم تسجيل النشاط كمالك وإدارة الصفحة بالكامل — بيانات التواصل، مواعيد العمل، العروض، والرد على الاستفسارات والتقييمات. الخدمة مجانية تمامًا، والتسجيل لا يستغرق أكثر من دقيقة، ونضع أنفسنا في خدمتكم لأي مساعدة.

{incentive}

رابط الصفحة على التطبيق: {link}
يشرفنا وجودكم"""

INCENTIVE_PLAIN = (
    "وكمان حاجة تفرق: بعد ما تسجّل نشاطك وتوثّقه، هنعملك بوست إعلاني على صفحتنا "
    "بنعرّف بيه أهل أبوحماد إنك بقيت على جارك — بأرقامك ومواعيدك وعروضك."
)
INCENTIVE_FORMAL = (
    "وميزة إضافية: بعد إتمام التسجيل والتوثيق، ننشر بوست إعلاني على صفحتنا "
    "يعرّف بكم وبأنشطتكم وأنكم أصبحتم على تطبيق جارك."
)


def build_message(item):
    style = item.get("style", "shop")
    link = BASE + item["id"]
    if style == "pharmacy":
        return T_PHARMACY.format(shop=item["shop"], incentive=INCENTIVE_PLAIN, link=link)
    if style == "formal":
        return T_FORMAL.format(shop=item["shop"], incentive=INCENTIVE_FORMAL, link=link)
    return T_SHOP.format(noun=item.get("noun", "محلك"), shop=item["shop"], incentive=INCENTIVE_PLAIN, link=link)


def wa_href(item):
    text = build_message(item)
    return "https://wa.me/" + item["phone"] + "?text=" + urllib.parse.quote(text, safe="")


def load_page():
    return PAGE.read_text(encoding="utf-8")


def current_items(html):
    m = re.search(r"var ITEMS = (\[.*?\]);", html, re.S)
    return json.loads(m.group(1))


def classify(items):
    """يستنتج نمط كل نشاط من الرسالة الحالية (صيدلية / محل / رسمي) والاسم الموصول."""
    out = []
    for it in items:
        u = urllib.parse.urlparse(it["href"])
        q = urllib.parse.parse_qs(u.query)
        t = q.get("text", [""])[0]
        phone = re.sub(r"\D", "", u.path)
        style, noun = "shop", "محلك"
        if "حضرتكم" in t:
            style = "formal"
        elif "للصيدلية اللي محتاجينها" in t:
            style = "pharmacy"
        else:
            m = re.search(r"ضفت (\S+) «", t)
            if m:
                noun = m.group(1)
        out.append({"id": it["id"], "shop": it["shop"], "village": it.get("village", ""),
                    "v": it.get("v", ""), "phone": phone, "style": style, "noun": noun})
    return out


def render(html, items):
    arr = [{"id": i["id"], "shop": i["shop"], "village": i["village"], "v": i["v"], "href": wa_href(i)} for i in items]
    new_json = json.dumps(arr, ensure_ascii=False)
    html = re.sub(r"var ITEMS = \[.*?\];", "var ITEMS = " + new_json + ";", html, count=1, flags=re.S)
    html = re.sub(r"من \d+", "من %d" % len(arr), html, count=1)
    return html


if __name__ == "__main__":
    html = load_page()
    items = classify(current_items(html))
    PAGE.write_text(render(html, items), encoding="utf-8")
    print("outreach page rebuilt:", len(items), "messages")
