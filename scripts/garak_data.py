#!/usr/bin/env python3
"""مصدر واحد لبيانات الأنشطة: Supabase الحيّ (مصدر الحقيقة) + دمج أنشطة data/owner-listings.json.
يستخدمه مولّد الصفحات ومولّد الكروت، عشان الاتنين يشوفوا نفس البيانات ونفس الصور.
"""
import json, os, re, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _config():
    cfg = open(os.path.join(ROOT, "config.js"), encoding="utf-8").read()
    url = re.search(r'url:\s*"([^"]+)"', cfg)
    key = re.search(r'key:\s*"([^"]+)"', cfg)
    if not url or not key:
        raise SystemExit("config.js: مش لاقي url/key")
    return url.group(1).rstrip("/"), key.group(1)


def fetch_live(timeout=45):
    """كل الأنشطة المعتمدة من القاعدة. بيرفع SystemExit لو الشبكة/المفتاح مش متاحين."""
    url, key = _config()
    req = urllib.request.Request(
        f"{url}/rest/v1/listings?select=id,data,approved&approved=eq.true&limit=1000",
        headers={"apikey": key, "Authorization": "Bearer " + key},
    )
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


def _normalize(row):
    """صف القاعدة → dict نشاط مسطّح (data + id)."""
    data = row.get("data") if isinstance(row, dict) else None
    if not isinstance(data, dict):
        data = {}
    out = dict(data)
    out["id"] = str(row.get("id") or out.get("id") or "")
    out["approved"] = row.get("approved", True)
    return out


def merge_owner(rows):
    """يضيف أنشطة owner-listings اللي مش موجودة في القاعدة (القاعدة تفوز عند التعارض)."""
    path = os.path.join(ROOT, "data", "owner-listings.json")
    if not os.path.exists(path):
        return rows
    owner = json.load(open(path, encoding="utf-8"))
    have = {str(r.get("id")) for r in rows}
    for o in owner:
        if str(o.get("id")) in have:
            continue
        row = dict(o)
        row["approved"] = True
        rows.append(row)
    return rows


def load_listings(allow_offline=True):
    """القائمة النهائية: الحيّ أولًا، ولو الشبكة وقعت نكمّل بملفات المستودع (مع تحذير واضح)."""
    rows = []
    live_ok = False
    try:
        rows = [_normalize(r) for r in fetch_live()]
        live_ok = True
    except Exception as e:  # noqa: BLE001
        if not allow_offline:
            raise
        print(f"WARN: تعذّر قراءة Supabase ({type(e).__name__}: {e}) — نكمل بملفات المستودع", file=sys.stderr)
    if not live_ok:
        seed = open(os.path.join(ROOT, "seed-listings.js"), encoding="utf-8").read()
        for m in re.finditer(r'id:\s*"([^"]+)"', seed):
            chunk = seed[m.start():m.start() + 1200]

            def f(k, ch=chunk):
                mm = re.search(k + r':\s*"([^"]*)"', ch)
                return mm.group(1) if mm else ""

            rows.append({"id": m.group(1), "name": f("name"), "category": f("category"),
                         "village": f("village"), "address": f("address"), "phone": f("phone"),
                         "whatsapp": f("whatsapp"), "hours": f("hours"), "approved": True})
    rows = merge_owner(rows)
    return rows, live_ok


if __name__ == "__main__":
    rows, live = load_listings()
    print(f"listings: {len(rows)} | live: {live}")
    with_image = [r for r in rows if str(r.get("image", "")).startswith("http")]
    print(f"بصور سحابية: {len(with_image)}")
    for r in with_image[:5]:
        print(" -", r["id"], r.get("name"), r["image"][:80])
