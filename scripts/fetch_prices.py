"""يجلب آخر نشرة لأسعار السلع الأساسية (مصراوي نقلاً عن بوابة أسعار مجلس الوزراء) ويحدّث prices.json.
يشمل كل السلع المنشورة في النشرة (18 سلعة في القاموس)، مع الإبقاء على أي سلع يدوية إضافية في prices.json دون حذف.
لا يخترع أي سعر: عند غياب سلعة أو فشل الجلب تبقى آخر قيمة منشورة بتاريخها دون فشل مزعج للـ workflow."""
import json, re, sys, time, urllib.error, urllib.request
from datetime import datetime
from urllib.parse import unquote, urljoin, quote
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Africa/Cairo")
TAG = "https://www.masrawy.com/tag/98961/" + quote("أسعار-السلع-الأساسية")
SOURCE = "مصراوي عن بوابة أسعار مجلس الوزراء"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "ar-EG,ar;q=0.9,en-US;q=0.8,en;q=0.7",
    "Cache-Control": "no-cache",
}
LABELS = {
    "chicken": ([r"كيلو الدواجن الطازجة", r"الفراخ البيضاء"], "الفراخ البيضاء", "كيلو"),
    "beef": ([r"كيلو اللحوم الطازجة", r"اللحوم الطازجة"], "اللحمة البلدي", "كيلو"),
    "baladi_egg": ([r"البيض البلدي\s*\(بيضة واحدة\)", r"البيض البلدي"], "البيض البلدي", "بيضة واحدة"),
    "eggs": ([r"كرتونة البيض الأبيض", r"طبق البيض الأبيض", r"كرتونة البيض", r"طبق البيض"], "طبق البيض الأبيض", "طبق"),
    "sugar": ([r"كيلو السكر المعبأ", r"السكر المعبأ"], "السكر المعبأ", "كيلو"),
    "oil": ([r"لتر زيت عباد الشمس", r"زيت عباد الشمس"], "زيت عباد الشمس", "لتر"),
    "corn_oil": ([r"لتر زيت الذرة", r"زيت الذرة"], "زيت الذرة", "لتر"),
    "rice": ([r"كيلو الأرز المعبأ", r"الأرز المعبأ"], "الأرز المعبأ", "كيلو"),
    "rice_bulk": ([r"كيلو الأرز السائب", r"الأرز السائب"], "الأرز السائب", "كيلو"),
    "pasta": ([r"كيلو المكرونة المعبأة", r"المكرونة المعبأة"], "المكرونة المعبأة", "كيلو"),
    "flour": ([r"كيلو الدقيق المعبأ", r"الدقيق المعبأ"], "الدقيق المعبأ", "كيلو"),
    "fava": ([r"كيلو الفول المعبأ", r"الفول المعبأ"], "الفول المعبأ", "كيلو"),
    "fava_bulk": ([r"كيلو الفول الصحيح السائب", r"الفول الصحيح السائب"], "الفول الصحيح السائب", "كيلو"),
    "lentils": ([r"كيلو العدس المعبأ", r"العدس المعبأ"], "العدس المعبأ", "كيلو"),
    "white_cheese": ([r"كيلو الجبن الأبيض", r"الجبن الأبيض"], "الجبن الأبيض", "كيلو"),
    "romi_cheese": ([r"كيلو الجبن الرومي", r"الجبن الرومي"], "الجبن الرومي", "كيلو"),
    "milk_bulk": ([r"كيلو اللبن السائب", r"اللبن السائب"], "اللبن السائب", "كيلو"),
    "ghee": ([r"كيلو المسلى الصناعي", r"المسلى الصناعي"], "المسلى الصناعي", "كيلو"),
}

def get(url, retries=3):
    last_err = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=25) as r:
                return r.read().decode("utf-8", "replace")
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, OSError) as e:
            last_err = e
            print(f"::warning::محاولة جلب {attempt}/{retries} فشلت لـ {url}: {e}")
            if attempt < retries:
                time.sleep(2 ** attempt)
    raise RuntimeError(f"تعذّر جلب {url} بعد {retries} محاولات: {last_err}")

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
    for key, (patterns, label, unit) in LABELS.items():
        for pat in patterns:
            m = re.search(pat + r"\s*[:\-–]?\s*(\d+(?:\.\d+)?)\s*جني", text)
            if m:
                try:
                    val = float(m[1])
                except ValueError:
                    continue
                if 2 < val < 5000:
                    out[key] = dict(key=key, label=label, price=val, unit=unit,
                                    source=SOURCE, source_url=url, published_at=published, has_time=bool(t))
                    break
    return out

def merge(data, new):
    changed = False
    by_key = {it["key"]: it for it in data.get("items", [])}
    for key, n in new.items():
        it = by_key.get(key)
        if it is None:
            data.setdefault("items", []).append(n)
            by_key[key] = n
            changed = True
            print(f"Added {key}: {n['price']} ({n['published_at']})")
            continue
        old = it.get("price")
        if n["published_at"] < (it.get("published_at") or ""):
            continue
        if old and abs(n["price"] - old) / old > 0.45:
            print(f"::warning::قفزة غير معتادة في {key}: {old} -> {n['price']}، راجعها يدوياً")
            continue
        if any(it.get(k) != v for k, v in n.items()):
            changed = True
            print(f"Updated {key}: {old} -> {n['price']} ({n['published_at']})")
            it.update(n)
    return changed

def main(path="prices.json"):
    try:
        url = latest_article(get(TAG))
        new = parse(get(url), url)
        if not new:
            print(f"::warning::تغيّرت صيغة النشرة أو لم تُقرأ أسعار: {url} — تم الإبقاء على الأسعار الحالية.")
            return 0
    except Exception as e:
        print(f"::warning::تعذّر التحديث التلقائي للأسعار ({e}) — تم الإبقاء على آخر أسعار منشورة.")
        return 0
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    if merge(data, new):
        data["updated_at"] = datetime.now(TZ).isoformat(timespec="seconds")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"Fetched {len(new)} items from {url}: {', '.join(sorted(new.keys()))}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
