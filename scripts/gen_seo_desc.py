#!/usr/bin/env python3
"""v239: يولّد وصف SEO قصير لكل نشاط بالذكاء ويحفظه في data/seo-desc.json.

- يشتغل على دفعات صغيرة (10 نشاطات في المرة) عشان يفضل جوه حد garak-ai (12 لكل زائر/10 دقايق).
- اللي عنده وصف خلاص بيتخطى، فالملف بيكتمل تدريجيًا على كام تشغيل.
- لو الدالة رجّعت خطأ أو الحد خلص، بيقف ويكمّل في التشغيل اللي بعده (ما بيكسرش البناء).

التشغيل من جذر المستودع: python scripts/gen_seo_desc.py
"""
import json, os, re, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'seo-desc.json')
BATCH = int(os.environ.get('SEO_DESC_BATCH', '10'))
GAP = float(os.environ.get('SEO_DESC_GAP', '7'))  # ثواني بين النداءات


def read_cfg():
    path = os.path.join(ROOT, 'config.js')
    txt = open(path, encoding='utf-8').read() if os.path.exists(path) else ''
    url = (re.search(r'url:\s*"([^"]+)"', txt) or [None, ''])[1]
    key = (re.search(r'key:\s*"([^"]+)"', txt) or [None, ''])[1]
    return url.rstrip('/'), key


def facts(l):
    items = l.get('items') or []
    names = [str(i.get('name') or '').strip() for i in items[:6] if isinstance(i, dict)]
    return json.dumps({
        'name': (l.get('name') or '').strip(),
        'category': (l.get('category') or '').strip(),
        'village': (l.get('village') or '').strip(),
        'address': (l.get('address') or '').strip(),
        'hours': (l.get('hours') or '').strip(),
        'offer': (l.get('offer') or '').strip(),
        'items': [n for n in names if n],
    }, ensure_ascii=False)


def main():
    import garak_data
    listings, live = garak_data.load_listings()
    url, key = read_cfg()
    if not url or not key:
        print('FAIL: config.js مفيش فيه url/key')
        return 1
    try:
        done = json.load(open(OUT, encoding='utf-8'))
    except Exception:
        done = {}
    todo = [l for l in listings
            if (l.get('name') or '').strip()
            and str(l.get('id')) not in done
            and (l.get('name') or '').strip() not in done]
    print(f'listings: {len(listings)} · عندهم وصف: {len(done)} · محتاجين: {len(todo)} (هيتم {min(BATCH, len(todo))} دلوقتي)')
    made = 0
    for l in todo[:BATCH]:
        body = json.dumps({'task': 'seo_desc', 'q': facts(l)}, ensure_ascii=False).encode()
        req = urllib.request.Request(url + '/functions/v1/garak-ai', data=body, method='POST',
                                     headers={'Content-Type': 'application/json', 'apikey': key,
                                              'Authorization': 'Bearer ' + key})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                d = json.loads(r.read().decode())
        except Exception as e:
            print('stop:', str(e)[:80])
            break
        if not d.get('ok'):
            print('stop:', d.get('error'), d.get('reason', ''))
            break
        desc = ((d.get('result') or {}).get('desc') or '').strip()
        if desc:
            done[str(l.get('id'))] = desc
            made += 1
        time.sleep(GAP)
    if made:
        os.makedirs(os.path.dirname(OUT), exist_ok=True)
        json.dump(done, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
    print(f'اتكتب {made} وصف جديد · الإجمالي {len(done)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
