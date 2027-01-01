const CACHE_NAME = "garak-pwa-v231";
const NETWORK_TIMEOUT_MS = 3000;
const APP_SHELL = [
  "./",
  "./index.html",
  "./app-bundle.css",
  "./share-format.js",
  "./assistant.js",
  "./app.js",
  "./cloud.js",
  "./seed-listings.js",
  "./config.js",
  "./data/verified-contacts.js",
  "./data/owner-listings.js",
  "./data/share-pages.js",
  "./prices.json",
  "./motion.js",
  "./subscriptions.js",
  "./growth.js",
  "./analytics.js",
  "./found.js",
  "./reels.js",
  "./reels.html",
  "./quick-jump.js",
  "./ux-pro.js",
  "./enhance-v106.js",
  "./data/villages-geo.js",
  "./data/place-coords.js",
  "./v3-motion.js",
  "./v32.js",
  "./order.js",
  "./mobile-v112.js",
  "./garak-builder.js",
  "./images/a5635623.webp",
  "./vendor/lucide.js",
  "./vendor/supabase.js",
  "./vendor/chart.js",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./badge-96.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      // cache: "reload" — نتجاهل كاش HTTP (GitHub Pages بيحط max-age=600) وقت تعبئة الكاش
      Promise.allSettled(APP_SHELL.map(url => cache.add(new Request(url, { cache: "reload" }))))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      // Only delete Garak caches so sibling PWAs on rawad-store.github.io stay intact
      Promise.all(keys.filter(k => k.startsWith("garak-") && k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

function fetchWithTimeout(req, ms) {
  // cache: "no-cache" = راجع السيرفر قبل ما تستخدم نسخة كاش HTTP.
  // من غيره GitHub Pages (max-age=600) بيخلي الصفحة والملفات تفضل قديمة ١٠ دقايق
  // حتى بعد رفع نسخة جديدة، فاللي بيشوفه المستخدم يبقى الشكل القديم.
  const opts = { cache: "no-cache" };
  if (typeof AbortController === "undefined") return fetch(req, opts);
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  return fetch(req, { ...opts, signal: ctrl.signal }).finally(() => clearTimeout(tid));
}

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never cache Supabase API or external live requests
  if (url.hostname.includes("supabase.co")) return;

  // Never cache self-hosted video media: large files + Range requests don't belong in the Cache API
  if (req.destination === "video" || req.headers.has("range") || /\.(mp4|webm|mov|m4v)$/i.test(url.pathname)) return;

  // Stale-while-revalidate / cache-first for Google Fonts
  if (url.hostname.startsWith("fonts.g")) {
    event.respondWith(
      caches.match(req).then(hit => {
        if (hit) return hit;
        return fetch(req).then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => new Response("", { status: 504, statusText: "Offline" }));
      })
    );
    return;
  }

  // Cache-first (no timeout abort) for same-origin images so slow mobile internet never breaks them
  if (url.origin === self.location.origin && (req.destination === "image" || /\.(webp|png|jpe?g|gif|svg|ico)$/i.test(url.pathname))) {
    event.respondWith(
      caches.match(req).then(hit => {
        if (hit) return hit;
        return fetch(req).then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => caches.match("./images/a5635623.webp").then(fb => fb || new Response("", { status: 504, statusText: "Offline" })));
      })
    );
    return;
  }

  // Network-first with 3s timeout for same-origin assets (no double-fetch retry)
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetchWithTimeout(req, NETWORK_TIMEOUT_MS)
        .then(res => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then(cached => {
          if (cached) return cached;
          if (req.mode === "navigate") return caches.match("./index.html");
          return new Response("", { status: 504, statusText: "Offline" });
        }))
    );
  }
});

// Web Push listener (ready for VAPID Edge Function / backend pushes when app is closed)
self.addEventListener("push", event => {
  let payload = { title: "جارك", body: "يوجد تحديث جديد على جارك.", url: "./" };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch (e) {
    try { if (event.data) payload.body = event.data.text(); } catch (_) {}
  }
  // v227: تنظيف عنوان الإشعار — إزالة الرموز البادئة (• · -) وتقصير الاسم
  try {
    payload.title = String(payload.title || "جارك").replace(/^[\s\u2022\u00b7\-\u2013\u2014]+/, "").trim() || "جارك";
    if (payload.body) payload.body = String(payload.body).trim();
  } catch (e) {}
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "./icon-192.png",
      badge: "./badge-96.png",
      dir: "rtl",
      lang: "ar",
      vibrate: [200, 100, 200, 100, 200],
      renotify: true,
      requireInteraction: Boolean(payload.urgent || (payload.tag && /adm-ord|cour-ord/.test(payload.tag))),
      timestamp: Date.now(),
      data: { url: payload.url || "./" },
      tag: payload.tag || ("garak-push-" + Date.now())
    })
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const baseUrl = (self.registration && self.registration.scope) || (self.location.origin + "/garak/");
  const baseParsed = new URL(baseUrl);
  let targetUrl = baseUrl;
  try {
    const raw = (event.notification.data && event.notification.data.url) || "./";
    const resolved = new URL(raw, baseUrl);
    if (resolved.origin === baseParsed.origin && resolved.pathname.startsWith(baseParsed.pathname)) {
      targetUrl = resolved.href;
    }
  } catch (_) {}
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(async list => {
      // ONLY reuse a window that belongs to /garak/ (never focus the root bookstore tab!)
      for (const client of list) {
        try {
          const cUrl = new URL(client.url);
          if (cUrl.origin === baseParsed.origin && cUrl.pathname.startsWith(baseParsed.pathname) && "focus" in client) {
            if ("navigate" in client && client.url !== targetUrl && targetUrl !== baseUrl) {
              try { await client.navigate(targetUrl); } catch (_) {}
            }
            return client.focus();
          }
        } catch (_) {}
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});


self.addEventListener("message", (e) => {
  if (e && e.data && e.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
