"""يجلب آخر نشرة لأسعار السلع (مصراوي نقلاً عن بوابة أسعار مجلس الوزراء) ويحدّث prices.json.
يشمل الدواجن، اللحوم، السكر، الزيت، وكرتونة/طبق البيض الأبيض متى ذُكرت في النشرة.
عند أي فشل تبقى آخر أسعار منشورة بتاريخها، ويفشل التشغيل ليصلك تنبيه من GitHub."""
import json, re, sys, urllib.request
from datetime import datetime
from urllib.parse import unquote, urljoin, quote
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Africa/Cairo")
TAG = "https://www.masrawy.com/tag/98961/" + quote("أسعار-السلع-الأساسية")
SOURCE = "مصراوي عن بوابة أسعار مجلس الوزراء"
LABELS = {  # المفتاح: (قائمة الصيغ المحتملة في النشرة، الوحدة المعروضة)
    "chicken": ([r"كيلو الدواجن الطازجة", r"الفراخ البيضاء"], "كيلو"),
    "beef": ([r"كيلو اللحوم الطازجة", r"اللحوم الطازجة"], "كيلو"),
    "sugar": ([r"كيلو السكر المعبأ", r"السكر المعبأ"], "كيلو معبأ"),
    "oil": ([r"لتر زيت عباد الشمس", r"زيت عباد الشمس"], "لتر عباد"),
    "eggs": ([r"كرتونة البيض الأبيض", r"طبق البيض الأبيض", r"كرتونة البيض", r"طبق البيض"], "طبق"),
}

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (GarakPrices)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", "replace")

def latest_article(html):
    found = {}
    for href in re.findall(r'href="([^"]+)"', html):
        m = re.search(r"/news_economy/details/\d{4}/\d+/\d+/(\d+)/", href)
        if m and "أسعار-السلع" in unquote(href):
            url = urljoin(TAG, href.split("?")[0].split("#")[0])
            found[int(m[1])] = quote(url, safe=":/%-_")
    if not found:
        raise RuntimeError("لم يُعثر على نشرة في صفحة الوسم")
    return found[max(found)]

def parse(html, url):
    text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>|&nbsp;|\*", " ", html))
    y, mo, d = map(int, re.search(r"/details/(\d{4})/(\d+)/(\d+)/", url).groups())
    t = re.search(rf"(\d{{1,2}}):(\d\d) ([صم]) 0?{d}/0?{mo}/{y}", text)
    hour = int(t[1]) % 12 + (12 if t[3] == "م" else 0) if t else 0
    published = datetime(y, mo, d, hour, int(t[2]) if t else 0, tzinfo=TZ).isoformat()
    out = {}
    for key, (patterns, unit) in LABELS.items():
        for pat in patterns:
            m = re.search(pat + r"\s*[:\-–]?\s*([\d.]+)\s*جني", text)
            if m and 5 < float(m[1]) < 5000:
                out[key] = dict(price=float(m[1]), unit=unit, source=SOURCE, source_url=url,
                                published_at=published, has_time=bool(t))
                break
    return out

def merge(data, new):
    changed = False
    for it in data["items"]:
        n, old = new.get(it["key"]), it.get("price")
        if not n:
            continue
        if n["published_at"] < (it.get("published_at") or ""):
            continue
        if old and abs(n["price"] - old) / old > 0.4:
            print(f"::warning::قفزة غير معتادة في {it['key']}: {old} -> {n['price']}، راجعها يدوياً")
            continue
        item_changed = any(it.get(k) != v for k, v in n.items())
        if item_changed:
            changed = True
            print(f"Updated {it['key']}: {old} -> {n['price']} ({n['published_at']})")
        it.update(n)
    return changed

def main(path="prices.json"):
    url = latest_article(get(TAG))
    new = parse(get(url), url)
    if not new:
        raise RuntimeError("تغيّرت صيغة النشرة: " + url)
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    if merge(data, new):
        data["updated_at"] = datetime.now(TZ).isoformat(timespec="seconds")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"Fetched {len(new)} items from {url}: {', '.join(sorted(new.keys()))}")

if __name__ == "__main__":
    sys.exit(main())
