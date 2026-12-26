"""يولّد صفحات HTML مستقلة ومفهرسة لكل نشاط معتمد في جارك، ويحدّث sitemap.xml تلقائياً.
يستخدم المفتاح العام (publishable) فقط — لا يتطلب أي أسرار، وآمن 100% (XSS-escaped)."""
import html, json, os, re, sys, urllib.request
from datetime import datetime
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Africa/Cairo")
SITE = "https://rawad-store.github.io/garak"
SUPABASE_URL = os.environ.get("SUPABASE_URL", "https://qadpatuwiddjufhpiiog.supabase.co").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "sb_publishable_x-X6_rISIr0YuaIqNqqvlw_9fXrsM5n")
ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")

def fetch_approved_listings():
    url = f"{SUPABASE_URL}/rest/v1/listings?select=id,data,updated_at&approved=eq.true&limit=1000"
    req = urllib.request.Request(url, headers={
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Accept": "application/json",
    })
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode("utf-8"))

def safe_digits(s):
    return re.sub(r"\D", "", str(s or ""))

def safe_img(src):
    s = str(src or "").strip()
    if s.startswith("https://") or s.startswith("http://"):
        return s
    return f"{SITE}/og-garak.jpg"

def build_page(row):
    lid = str(row.get("id") or "")
    if not ID_RE.match(lid):
        return None
    d = row.get("data") or {}
    if not isinstance(d, dict):
        return None
    name = str(d.get("name") or "نشاط على جارك").strip()
    cat = str(d.get("category") or "خدمات").strip()
    area = str(d.get("village") or d.get("area") or "مركز أبوحماد").strip()
    desc = str(d.get("description") or d.get("address") or f"{name} — {cat} في {area} على منصة جارك.").strip()
    hours = str(d.get("hours") or "").strip()
    phone = safe_digits(d.get("phone") or d.get("whatsapp") or "")
    wa_num = ("2" + phone) if phone.startswith("0") and len(phone) >= 10 else phone
    img = safe_img(d.get("image"))
    page_url = f"{SITE}/places/{lid}.html"
    app_url = f"{SITE}/?id={lid}"

    ld = {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        "name": name,
        "description": desc,
        "url": page_url,
        "image": img,
        "areaServed": f"{area}، مركز أبوحماد، الشرقية، مصر",
    }
    if phone:
        ld["telephone"] = "+" + wa_num if wa_num else phone

    ld_json = json.dumps(ld, ensure_ascii=False).replace("<", "\\u003c")
    esc = lambda v: html.escape(str(v or ""), quote=True)
    wa_btn = f'<a class="btn wa" href="https://wa.me/{esc(wa_num)}" target="_blank" rel="noopener noreferrer">تواصل واتساب</a>' if len(wa_num) >= 10 else ""
    call_btn = f'<a class="btn call" href="tel:{esc(phone)}">اتصال مباشر</a>' if len(phone) >= 10 else ""
    hours_html = f'<p class="meta"><strong>مواعيد العمل:</strong> {esc(hours)}</p>' if hours else ""

    return f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{esc(name)} — {esc(area)} | جارك | Garak</title>
  <meta name="description" content="{esc(desc[:160])}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="{esc(page_url)}">
  <meta property="og:site_name" content="جارك | Garak">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ar_EG">
  <meta property="og:title" content="{esc(name)} — {esc(area)} | جارك">
  <meta property="og:description" content="{esc(desc[:160])}">
  <meta property="og:url" content="{esc(page_url)}">
  <meta property="og:image" content="{esc(img)}">
  <script type="application/ld+json">{ld_json}</script>
  <style>
    body{{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#f6f7f9;color:#18181b;line-height:1.6}}
    .wrap{{max-width:680px;margin:24px auto;padding:16px}}
    .card{{background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,.07)}}
    .hero{{width:100%;max-height:320px;object-fit:cover;background:#164a8a;display:block}}
    .body{{padding:20px}}
    .badge{{display:inline-block;background:#fff8d6;color:#7a5b00;padding:4px 12px;border-radius:999px;font-size:13px;font-weight:700}}
    h1{{margin:12px 0 6px;font-size:24px;color:#164a8a}}
    .meta{{color:#4b5563;font-size:15px;margin:6px 0}}
    .actions{{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}}
    .btn{{text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:700;font-size:15px;display:inline-block}}
    .wa{{background:#16a34a;color:#fff}}
    .call{{background:#164a8a;color:#fff}}
    .app{{background:#ffd100;color:#111113}}
    footer{{text-align:center;color:#6b7280;font-size:13px;margin-top:18px}}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <img class="hero" src="{esc(img)}" alt="{esc(name)}">
      <div class="body">
        <span class="badge">{esc(cat)} • {esc(area)}</span>
        <h1>{esc(name)}</h1>
        <p class="meta">{esc(desc)}</p>
        {hours_html}
        <div class="actions">
          <a class="btn app" href="{esc(app_url)}">افتح الصفحة داخل جارك</a>
          {wa_btn}
          {call_btn}
        </div>
      </div>
    </div>
    <footer>مدرج في <a href="{SITE}/">جارك | Garak — دليل وخدمات أبوحماد وكل قراها</a></footer>
  </div>
</body>
</html>
"""

def main():
    try:
        rows = fetch_approved_listings()
    except Exception as e:
        print(f"::warning::تعذّر جلب الأنشطة لتوليد صفحات SEO: {e}")
        return 0
    os.makedirs("places", exist_ok=True)
    today = datetime.now(TZ).strftime("%Y-%m-%d")
    urls = [(f"{SITE}/", today, "daily", "1.0")]
    count = 0
    generated_files = set()
    for row in rows:
        page = build_page(row)
        if not page:
            continue
        lid = str(row["id"])
        fname = f"{lid}.html"
        generated_files.add(fname)
        with open(os.path.join("places", fname), "w", encoding="utf-8") as f:
            f.write(page)
        urls.append((f"{SITE}/places/{fname}", today, "weekly", "0.8"))
        count += 1
    # Clean up stale SEO pages for deleted or unapproved listings
    for existing in os.listdir("places"):
        if existing.endswith(".html") and existing not in generated_files:
            os.remove(os.path.join("places", existing))
    lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for loc, lastmod, freq, prio in urls:
        lines.append(f"  <url><loc>{html.escape(loc)}</loc><lastmod>{lastmod}</lastmod><changefreq>{freq}</changefreq><priority>{prio}</priority></url>")
    lines.append("</urlset>")
    with open("sitemap.xml", "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(f"Generated {count} SEO listing pages and updated sitemap.xml ({len(urls)} URLs)")
    return 0

if __name__ == "__main__":
    sys.exit(main())
