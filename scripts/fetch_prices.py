import json
import os
from datetime import datetime
from zoneinfo import ZoneInfo

CAIRO_TZ = ZoneInfo("Africa/Cairo")

DAYS_AR = {
    "Monday": "الإثنين",
    "Tuesday": "الثلاثاء",
    "Wednesday": "الأربعاء",
    "Thursday": "الخميس",
    "Friday": "الجمعة",
    "Saturday": "السبت",
    "Sunday": "الأحد",
}

MONTHS_AR = {
    1: "يناير", 2: "فبراير", 3: "مارس", 4: "أبريل",
    5: "مايو", 6: "يونيو", 7: "يوليو", 8: "أغسطس",
    9: "سبتمبر", 10: "أكتوبر", 11: "نوفمبر", 12: "ديسمبر",
}

DEFAULT_ITEMS = [
    {"key": "chicken", "label": "الفراخ البيضاء", "unit": "ج.م / كيلو", "price": None, "source": "السوق المحلي"},
    {"key": "eggs", "label": "طبق البيض الأبيض", "unit": "ج.م / طبق", "price": None, "source": "السوق المحلي"},
    {"key": "beef", "label": "اللحمة البلدي", "unit": "ج.م / كيلو", "price": None, "source": "السوق المحلي"},
    {"key": "gas", "label": "أنبوبة البوتاجاز", "unit": "ج.م / أنبوبة", "price": None, "source": "التسعيرة الرسمية"},
    {"key": "sugar", "label": "السكر الحر", "unit": "ج.م / كيلو", "price": None, "source": "السوق المحلي"},
    {"key": "oil", "label": "زيت الطعام", "unit": "ج.م / زجاجة", "price": None, "source": "السوق المحلي"},
]

def format_time_ar(dt: datetime) -> str:
    suffix = "ص" if dt.hour < 12 else "م"
    hour12 = dt.hour % 12 or 12
    return f"{hour12:02d}:{dt.minute:02d} {suffix}"

def load_existing(path: str) -> dict:
    if not os.path.exists(path):
        return {"items": DEFAULT_ITEMS}
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data.get("items"), list) or not data["items"]:
        data["items"] = DEFAULT_ITEMS
    return data

def has_real_prices(items: list) -> bool:
    return any(isinstance(it, dict) and it.get("price") not in (None, "", 0) for it in items)

def main() -> None:
    path = "prices.json"
    now = datetime.now(CAIRO_TZ)
    data = load_existing(path)

    feed_url = os.environ.get("OFFICIAL_PRICES_FEED_URL", "").strip()
    synced = False
    status = "awaiting_feed"
    if feed_url:
        try:
            import requests
            resp = requests.get(feed_url, timeout=15)
            resp.raise_for_status()
            payload = resp.json()
            if isinstance(payload.get("items"), list) and has_real_prices(payload["items"]):
                data["items"] = payload["items"]
                synced = True
                status = "synced"
            else:
                status = "feed_empty"
        except Exception as exc:
            print(f"Feed sync skipped: {exc}")
            status = "fallback_cached"

    # لا نحدّث تاريخ الأسعار إلا إذا وصلت أسعار حقيقية فعلاً (لتفادي إيهام الزائر أن الأسعار الفارغة محدثة)
    if synced:
        data.update({
            "updated_at": now.isoformat(),
            "day_ar": DAYS_AR.get(now.strftime("%A"), ""),
            "date_ar": f"{now.day} {MONTHS_AR[now.month]} {now.year}",
            "time_ar": format_time_ar(now),
        })
    elif not has_real_prices(data.get("items", [])):
        data["updated_at"] = None
        data["day_ar"] = ""
        data["date_ar"] = ""
        data["time_ar"] = ""

    data.update({
        "source_name": "أسعار السوق المحلي (مرجع: مركز معلومات مجلس الوزراء)",
        "source_url": "https://www.idsc.gov.eg/",
        "status": status,
        "note": "لا يتم تحديث تاريخ النشر تلقائياً إلا عند وصول أسعار حقيقية. تُعرض الأسعار الفعلية من المشرف والتجار المعتمدين عبر لوحة المنصة.",
    })

    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

if __name__ == "__main__":
    main()
