const CACHE_NAME = "garak-pwa-v58";
const NETWORK_TIMEOUT_MS = 3000;
const APP_SHELL = [
  "./",
  "./index.html",
  "./config.js",
  "./prices.json",
  "./motion.css",
  "./theme.css",
  "./motion.js",
  "./subscriptions.js",
  "./growth.js",
  "./found.js",
  "./vendor/tailwind.css",
  "./vendor/lucide.js",
  "./vendor/supabase.js",
  "./vendor/chart.js",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(APP_SHELL.map(url => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

function fetchWithTimeout(req, ms) {
  if (typeof AbortController === "undefined") return fetch(req);
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  return fetch(req, { signal: ctrl.signal }).finally(() => clearTimeout(tid));
}

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never cache Supabase API or external live requests
  if (url.hostname.includes("supabase.co")) return;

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
