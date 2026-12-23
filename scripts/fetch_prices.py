import json
import os
from datetime import datetime, timedelta, timezone

CAIRO_TZ = timezone(timedelta(hours=2))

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
    {"key": "chicken", "label": "الفراخ البيضاء", "unit": "ج.م / كيلو", "price": None, "source": "بورصة الدواجن / مجلس الوزراء"},
    {"key": "eggs", "label": "طبق البيض الأبيض", "unit": "ج.م / طبق", "price": None, "source": "بوابة أسعار السلع"},
    {"key": "beef", "label": "اللحمة البلدي", "unit": "ج.م / كيلو", "price": None, "source": "بوابة أسعار السلع"},
    {"key": "gas", "label": "أنبوبة البوتاجاز", "unit": "ج.م / أسطوانة", "price": None, "source": "التسعيرة الرسمية"},
    {"key": "sugar", "label": "السكر المعبأ", "unit": "ج.م / كيلو", "price": None, "source": "بوابة أسعار السلع"},
    {"key": "oil", "label": "زيت الطعام", "unit": "ج.م / لتر", "price": None, "source": "بوابة أسعار السلع"},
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

def main() -> None:
    path = "prices.json"
    now = datetime.now(CAIRO_TZ)
    data = load_existing(path)

    feed_url = os.environ.get("OFFICIAL_PRICES_FEED_URL", "").strip()
    status = "pending_feed"
    if feed_url:
        try:
            import requests
            resp = requests.get(feed_url, timeout=15)
            resp.raise_for_status()
            payload = resp.json()
            if isinstance(payload.get("items"), list) and payload["items"]:
                data["items"] = payload["items"]
                status = "synced"
        except Exception as exc:
            print(f"Feed sync skipped due to error: {exc}")
            status = "fallback_cached"

    data.update({
        "updated_at": now.isoformat(),
        "day_ar": DAYS_AR.get(now.strftime("%A"), ""),
        "date_ar": f"{now.day} {MONTHS_AR[now.month]} {now.year}",
        "time_ar": format_time_ar(now),
        "source_name": "بوابة أسعار السلع المحلية والعالمية — مركز المعلومات بمجلس الوزراء",
        "source_url": "https://price.idsc.gov.eg/",
        "status": status,
        "note": "متوسط استرشادي رسمي — يُحدَّث تلقائياً عند توفر تغذية رسمية، ويمكن لتجار الصوة وأبوحماد إدخال السعر المحلي الفعلي.",
    })

    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

if __name__ == "__main__":
    main()
