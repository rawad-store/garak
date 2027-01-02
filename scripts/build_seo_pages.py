#!/usr/bin/env python3
"""مولّد صفحات SEO للأنشطة (نسخة v2) — يقرأ الأنشطة من Supabase ويولّد places/*.html وsitemap.xml.
التشغيل من جذر المستودع: python scripts/build_seo_pages.py
"""
import json, os, re, sys, html, datetime, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def load_place_coords():
    path = os.path.join(ROOT, 'data', 'place-coords.js')
    if not os.path.exists(path):
        return {}
    txt = open(path, encoding='utf-8').read()
    return {m.group(1): [float(m.group(2)), float(m.group(3))]
            for m in re.finditer(r'"(\w[\w-]*)":\s*\[(-?[\d.]+),\s*(-?[\d.]+)\]', txt)}

PLACE_COORDS = load_place_coords()

def load_seo_desc():
    # v239: أوصاف جاهزة (من scripts/gen_seo_desc.py) — لو مفيش ملف بنكمّل بالوصف المولّد من البيانات
    path = os.path.join(ROOT, 'data', 'seo-desc.json')
    if not os.path.exists(path):
        return {}
    try:
        with open(path, encoding='utf-8') as f:
            d = json.load(f)
        return d if isinstance(d, dict) else {}
    except Exception:
        return {}

SEO_DESC = load_seo_desc()
import garak_data
listings, LIVE_DATA = garak_data.load_listings()

# v250: ترتيب ثابت — الملفات والـsitemap بيتولّدوا بنفس الترتيب كل مرة (ab2 قبل ab10 قبل ab29)
def _id_sort_key(r):
    m = re.match(r'^([A-Za-z_-]*)(\d*)$', str(r.get('id') or ''))
    return (m.group(1) if m else '', int(m.group(2)) if (m and m.group(2)) else 0, str(r.get('id') or ''))
try:
    listings.sort(key=_id_sort_key)
except Exception:
    pass
print("data source:", "live Supabase" if LIVE_DATA else "repo files")

# حماية: لو البيانات الحيّة مش متاحة وقت البناء على GitHub، منسيبش الموقع يتنشر ناقص.
# (محليًا بنكمّل عادي بملفات المستودع.)
if not LIVE_DATA and os.environ.get("GITHUB_ACTIONS"):
    print("FAIL: Supabase مش متاح وقت البناء — البناء اتوقف عشان الصفحات والكروت ما تتكتبش ناقصة.", file=sys.stderr)
    raise SystemExit(1)
BASE = 'https://rawad-store.github.io/garak'

def esc(x):
    return html.escape(str(x or ''), quote=True)

def ld_json(obj):
    # JSON داخل <script>: نهرّب < > & حتى لا يغلق نص المستخدم الوسم
    return (json.dumps(obj, ensure_ascii=False)
            .replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026'))

def clean_digits(p):
    d = re.sub(r'\D', '', str(p or ''))
    return d

def is_mobile(p):
    d = clean_digits(p)
    if d.startswith('0020'):
        d = d[3:]
    elif d.startswith('20') and len(d) == 12:
        d = '0' + d[2:]
    return bool(re.match(r'^01[0125]\d{8}$', d))

def wa_number(p):
    d = clean_digits(p)
    if d.startswith('0020'):
        d = d[2:]
    elif d.startswith('0'):
        d = '2' + d
    return d

def tel_link(p):
    d = clean_digits(p)
    if not d:
        return ''
    if d.startswith('0020'):
        return '+20' + d[4:]
    if d.startswith('20') and len(d) >= 11:
        return '+' + d
    if d.startswith('0') and len(d) >= 9:
        return '+20' + d[1:]
    return d

def hours_text(l):
    if l.get('open24h'):
        return 'مفتوح 24 ساعة يومياً'
    return (l.get('hours') or '').strip()

def items_of(l):
    out = []
    for it in (l.get('items') or []):
        n = (it.get('name') or '').strip()
        if not n:
            continue
        pr = it.get('price')
        out.append({'name': n, 'price': str(pr).strip() if pr not in (None, '') else ''})
    return out

PAGE = """<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="script-src 'none'; object-src 'none'; base-uri 'none'">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title}</title>
  <meta name="description" content="{desc}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="{url}">
  <link rel="icon" type="image/png" sizes="192x192" href="../icon-192.png">
  <link rel="icon" href="../favicon.ico" sizes="any">
  <link rel="icon" type="image/png" sizes="32x32" href="../favicon-32x32.png">
  <link rel="apple-touch-icon" sizes="192x192" href="../icon-192.png">
  <meta property="og:site_name" content="جارك | Garak">
  <meta property="og:type" content="business.business">
  <meta property="og:locale" content="ar_EG">
  <meta property="og:title" content="{ogtitle}">
  <meta property="og:description" content="{desc}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{image}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{ogtitle}">
  <meta name="twitter:description" content="{desc}">
  <meta name="twitter:image" content="{image}">
  <script type="application/ld+json">{jsonld}</script>
  <script type="application/ld+json">{crumbs}</script>
  <style>
    body{{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#f6f7f9;color:#18181b;line-height:1.7}}
    .wrap{{max-width:680px;margin:24px auto;padding:16px}}
    .card{{background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 6px 24px rgba(0,0,0,.07)}}
    .hero{{width:100%;max-height:320px;object-fit:cover;background:#164a8a;display:block}}
    .body{{padding:20px}}
    .badge{{display:inline-block;background:#fff8d6;color:#7a5b00;padding:4px 12px;border-radius:999px;font-size:13px;font-weight:700}}
    h1{{margin:12px 0 6px;font-size:24px;color:#164a8a}}
    h2{{font-size:16px;color:#164a8a;margin:20px 0 8px}}
    .meta{{color:#4b5563;font-size:15px;margin:6px 0}}
    ul.items{{list-style:none;padding:0;margin:0;display:grid;gap:6px}}
    ul.items li{{display:flex;justify-content:space-between;background:#f8fafc;border:1px solid #e5e7eb;border-radius:10px;padding:8px 12px;font-size:14px}}
    ul.items b{{color:#164a8a}}
    .actions{{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}}
    .btn{{text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:700;font-size:15px;display:inline-block}}
    .wa{{background:#16a34a;color:#fff}}
    .call{{background:#164a8a;color:#fff}}
    .app{{background:#ffd100;color:#111113}}
    .nophone{{background:#fff7e6;color:#7a5b00;border:1px dashed #f6b21b}}
    .map{{background:#f1f5f9;color:#0f2342;border:1px solid #cbd5e1}}
    footer{{text-align:center;color:#6b7280;font-size:13px;margin-top:18px}}
    @media (prefers-color-scheme: dark){{
      body{{background:#0b1220;color:#e5e7eb}}
      .card{{background:#111a2b;box-shadow:0 6px 24px rgba(0,0,0,.5)}}
      h1,h2{{color:#ffd100}}
      .badge{{background:#2a2410;color:#ffd100}}
      .meta{{color:#cbd5e1}}
      ul.items li{{background:#0f1a2c;border-color:#1f2b40;color:#e5e7eb}}
      ul.items b{{color:#ffd100}}
      .map{{background:#16233a;color:#cbd5e1;border-color:#243349}}
      .nophone{{background:#2a2410;color:#ffd100;border-color:#7a5b00}}
      footer{{color:#94a3b8}}
      footer a{{color:#ffd100}}
    }}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <img class="hero" src="{hero_src}" alt="{name} — {village}" loading="eager" decoding="async">
      <div class="body">
        <span class="badge">{category} • {village}</span>
        <h1>{name}</h1>
        {address_line}
        {hours_line}
        {offer_line}
        {items_block}
        <div class="actions">
          <a class="btn app" href="{base}/?id={lid}">افتح الصفحة داخل جارك</a>
          {contact_buttons}
        </div>
      </div>
    </div>
    {related_block}
    <footer>مدرج في <a href="{base}/">جارك | Garak — دليل وخدمات أبوحماد وكل قراها</a></footer>
  </div>
</body>
</html>
"""

today = datetime.date.today().isoformat()
count = 0
missing_phone = []
for row in listings:
    l = row.get('data') if isinstance(row.get('data'), dict) else row
    lid = row.get('id') or l.get('id')
    if not lid:
        continue
    fname = lid if re.match(r'^[A-Za-z0-9_-]+$', lid) else None
    if not fname:
        continue
    path = os.path.join(ROOT, 'places', fname + '.html')
    name = (l.get('name') or '').strip()
    cat = (l.get('category') or '').strip()
    village = (l.get('village') or '').strip()
    addr = (l.get('address') or '').strip()
    hours = hours_text(l)
    # v239: لو مفيش phone نستخدم whatsapp — كان الموقع بيقول «الرقم مش متاح» والتطبيق بيدي واتساب شغال
    phone = (l.get('phone') or '').strip() or (l.get('whatsapp') or '').strip()
    items = items_of(l)
    try:
        import garak_media as _gm
        image = _gm.pick_image(l)
    except Exception:
        image = (l.get('image') or '').strip() or 'og-garak.jpg'
    image = image or 'og-garak.jpg'
    if image.startswith('images/'):
        image = BASE + '/' + image
    if image.startswith('./'):
        image = BASE + '/' + image[2:]
    # visible hero: relative when the file ships with the site, so the page also
    # renders on a local preview or a future custom domain; og:image stays absolute.
    if image.startswith(BASE + '/'):
        hero_src = '../' + image[len(BASE) + 1:]
    else:
        hero_src = image
    url = f'{BASE}/places/{fname}.html'

    bits = [f'{name} في {village}' if village else name]
    if cat:
        bits.append(cat)
    if addr:
        bits.append(addr)
    if hours:
        bits.append(hours)
    if items:
        bits.append('أصناف: ' + '، '.join(i['name'] for i in items[:4]))
    desc = ' — '.join(bits)
    ai_desc = (SEO_DESC.get(str(lid)) or SEO_DESC.get(name) or '').strip()
    if ai_desc:
        desc = ai_desc + ' — ' + desc
    if len(desc) > 300:
        desc = desc[:297] + '…'

    if phone:
        tel = tel_link(phone)
        buttons = []
        if is_mobile(phone):
            buttons.append(f'<a class="btn wa" href="https://wa.me/{wa_number(phone)}" target="_blank" rel="noopener noreferrer">تواصل واتساب</a>')
        if tel:
            buttons.append(f'<a class="btn call" href="tel:{esc(tel)}">اتصال مباشر</a>')
        contact_buttons = '\n          '.join(buttons)
    else:
        missing_phone.append((fname, name, village, cat))
        contact_buttons = '<a class="btn nophone" href="{}/?id={}">الرقم مش متاح — اطلبه من أهل البلد</a>'.format(BASE, lid)

    _co = PLACE_COORDS.get(str(lid))
    _q = ('{},{}'.format(_co[0], _co[1]) if _co
          else '{}، {}، أبوحماد، الشرقية'.format(name, village or 'مركز أبوحماد'))
    map_btn = '<a class="btn map" href="https://www.google.com/maps/{}" target="_blank" rel="noopener noreferrer">{}</a>'.format(
        ('?q=' + _q) if _co else ('search/?api=1&query=' + __import__('urllib.parse', fromlist=['quote']).quote(_q)),
        'الموقع على الخريطة')
    contact_buttons = (contact_buttons or '') + '\n          ' + map_btn

    ld = {
        '@context': 'https://schema.org',
        '@type': 'LocalBusiness',
        'name': name,
        'description': desc,
        'url': url,
        'image': image,
        'address': {
            '@type': 'PostalAddress',
            'streetAddress': addr or village,
            'addressLocality': village or 'مركز أبوحماد',
            'addressRegion': 'الشرقية',
            'addressCountry': 'EG',
        },
        'areaServed': f'{village or "مركز أبوحماد"}، الشرقية، مصر',
    }
    if phone:
        ld['telephone'] = tel_link(phone) or phone
    if hours:
        ld['openingHours'] = hours
    if items:
        ld['hasOfferCatalog'] = {
            '@type': 'OfferCatalog',
            'name': 'أصناف وخدمات',
            'itemListElement': [
                {'@type': 'Offer', 'itemOffered': {'@type': 'Service', 'name': i['name']}, **({'price': i['price']} if i['price'] else {})}
                for i in items[:12]
            ],
        }
    crumbs = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'جارك', 'item': BASE + '/'},
            {'@type': 'ListItem', 'position': 2, 'name': cat or 'دليل الخدمات', 'item': BASE + '/?cat=' + (cat or '')},
            {'@type': 'ListItem', 'position': 3, 'name': name, 'item': url},
        ],
    }

    items_block = ''
    if items:
        items_block = '<h2>المنتجات والخدمات</h2><ul class="items">' + ''.join(
            f'<li><span>{esc(i["name"])}</span>' + (f'<b>{esc(i["price"])}</b>' if i['price'] else '') + '</li>' for i in items[:12]
        ) + '</ul>'

    rel = [r for r in listings if (r.get('data') or {}).get('village') == village and r.get('id') != lid][:5]
    if len(rel) < 3:
        rel += [r for r in listings if (r.get('data') or {}).get('category') == cat and r.get('id') != lid and r not in rel][:5 - len(rel)]
    related_block = ''
    if rel:
        related_block = '<div class="card" style="margin-top:16px"><div class="body"><h2>أنشطة قريبة من ' + esc(village or 'مركز أبوحماد') + '</h2><ul class="items">' + ''.join(
            f'<li><a href="{BASE}/places/{esc(r.get("id"))}.html" style="color:#164a8a;font-weight:700;text-decoration:none">{esc((r.get("data") or {}).get("name"))}</a><span style="color:#6b7280;font-size:12px">{esc((r.get("data") or {}).get("category"))}{((" • " + esc((r.get("data") or {}).get("village"))) if (r.get("data") or {}).get("village") and (r.get("data") or {}).get("village") != village else "")}</span></li>'
            for r in rel) + '</ul></div></div>'

    page = PAGE.format(
        title=esc(f'{name} — {village} | جارك | Garak' if village else f'{name} | جارك | Garak'),
        ogtitle=esc(f'{name} — {village} | جارك' if village else f'{name} | جارك'),
        desc=esc(desc),
        url=url,
        image=esc(image),
        hero_src=esc(hero_src),
        jsonld=ld_json(ld),
        crumbs=ld_json(crumbs),
        name=esc(name),
        village=esc(village or 'مركز أبوحماد'),
        category=esc(cat),
        lid=esc(lid),
        base=BASE,
        address_line=f'<p class="meta"><svg class="ico" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" fill="currentColor"/></svg> {esc(addr)}</p>' if addr else '',
        hours_line=f'<p class="meta"><strong>مواعيد العمل:</strong> {esc(hours)}</p>' if hours else '',
        offer_line=f'<p class="meta"><strong>عرض حالي:</strong> {esc(l.get("offer"))}</p>' if l.get('offer') else '',
        items_block=items_block,
        contact_buttons=contact_buttons,
        related_block=related_block,
    )
    open(path, 'w', encoding='utf-8').write(page)
    count += 1

# sitemap refresh (same URLs, fresh lastmod)
urls = [f'{BASE}/'] + [f'{BASE}/places/{r.get("id")}.html' for r in listings if re.match(r'^[A-Za-z0-9_-]+$', str(r.get('id')))]
sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for i, u in enumerate(urls):
    pr = '1.0' if i == 0 else '0.8'
    cf = 'daily' if i == 0 else 'weekly'
    sm.append(f'  <url><loc>{u}</loc><lastmod>{today}</lastmod><changefreq>{cf}</changefreq><priority>{pr}</priority></url>')
sm.append('</urlset>')
open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8').write('\n'.join(sm) + '\n')

print('pages written:', count)
print('no-phone listings:', len(missing_phone))
for m in missing_phone:
    print(' -', m)

# share cards (og:image per listing) — run after pages so og tags point at the fresh card
try:
    import subprocess, sys as _sys
    subprocess.run([_sys.executable, os.path.join(ROOT, "scripts", "build_share_cards.py")], check=True)
except Exception as _e:
    print("share cards skipped:", _e)
