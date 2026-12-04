/* 차도녀 마음 열기 챌린지 — 오프라인 캐시 서비스 워커 (Microsoft Store PWA)
 * 전략: 설치 시 핵심 자산 프리캐시 → 자산은 캐시 우선, 문서는 네트워크 우선.
 * 외부 요청은 건드리지 않습니다(이 앱은 외부 리소스를 쓰지 않습니다).
 */
const VERSION = 'chadonya-heart-rush-6971e2da';
const CACHE = 'gamestore-' + VERSION;
const CORE = ["./index.html", "./manifest.webmanifest", "./assets/dist-BFRBqsZ9.js", "./assets/index-CeMPYHCb.js", "./assets/index-D-8Ob3Rs.css", "./icons/icon-1024.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-192.png", "./icons/icon-maskable-512.png"];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(CORE.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gamestore-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || caches.match(req)))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    }))
  );
});
