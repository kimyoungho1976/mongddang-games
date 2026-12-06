/* 좀비 서바이벌 아레나 — 오프라인 캐시 서비스 워커 (Microsoft Store PWA)
 * 설치 시 핵심 자산을 미리 받아 두고, 이후에는 캐시를 먼저 씁니다.
 * 외부 요청은 건드리지 않습니다(이 앱은 외부 리소스를 쓰지 않습니다).
 */
const VERSION = 'wasd-survivor-arena-bb78acda';
const CACHE = 'mongddang-' + VERSION;
const CORE = ["./index.html", "./manifest.webmanifest", "./assets/dist-Cihm9ID-.js", "./assets/index-Kz-WxYh6.js", "./assets/index-c_jUGuEi.css", "./icons/icon-1024.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-192.png", "./icons/icon-maskable-512.png", "./privacy.html"];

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
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('mongddang-') && k !== CACHE).map((k) => caches.delete(k))))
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
