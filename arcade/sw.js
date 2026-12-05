/* 몽땅 오락실 서비스 워커 — 테마 앱별 독립 캐시
 * · install: 허브·데이터·엔진·코어 스크립트를 미리 저장 (오프라인 첫 화면)
 * · fetch: 같은 범위의 페이지·스크립트를 캐시 우선으로 응답, 없으면 네트워크 후 저장
 * · message cache-all: 페이지에서 게임 목록을 받아 전부 저장(오프라인 전체 저장 버튼)
 */
const VERSION = 'hub-1ae52298';
const CACHE = 'mongddang-' + VERSION;
const SHELL = ["./", "index.html", "hub.css", "hub.js", "data/index.json", "manifest.webmanifest", "offline.html", "icons/icon-192.png", "icons/icon-512.png", "p/merge2048.html", "core/merge2048.js", "core/engine.js", "core/input.js", "core/audio.js", "core/mech.js", "core/webboot.js", "core/style.css", "core/growth.js", "core/ads.js", "k/putt.js", "k/colormix.js", "k/landing.js", "k/mole.js", "k/cannon.js", "k/maze.js", "k/sokoban.js", "k/crane.js", "k/memory.js", "k/tower.js", "k/ice.js", "k/gravityflip.js", "k/slide15.js", "k/climb.js", "k/lift.js", "k/traffic.js", "k/sorter.js", "k/grapple.js", "k/mirror.js", "k/lightsout.js", "k/water.js", "k/ant.js", "k/sonar.js", "k/gravity.js", "k/farm.js", "k/simon.js", "k/stack.js", "k/parry.js", "k/pipe.js", "k/archery.js", "k/fish.js", "k/runner.js", "k/snake.js", "k/falldodge.js", "k/mining.js", "k/drone.js", "k/reel.js", "k/recipe.js", "k/bomb.js", "k/match3.js", "k/escort.js", "k/surf.js", "k/bee.js", "k/keeper.js", "k/parking.js", "k/lava.js", "k/curling.js", "k/shooter.js", "k/cardduel.js", "k/sumo.js"];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k.indexOf('mongddang-') === 0 && k !== CACHE).map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

function cachePut(req, res) {
  if (!res || res.status !== 200 || res.type === 'opaque') return res;
  const copy = res.clone();
  caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => null);
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => cachePut(req, res)).catch(() =>
        caches.match(req).then((hit) => hit || caches.match('index.html') || caches.match('offline.html'))
      )
    );
    return;
  }
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => cachePut(req, res)).catch(() => hit))
  );
});

self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type !== 'cache-all' || !Array.isArray(d.urls)) return;
  const list = d.urls.slice();
  let done = 0;
  const total = list.length;
  const worker = async () => {
    while (list.length) {
      const u = list.shift();
      try {
        const res = await fetch(u, { cache: 'no-cache' });
        if (res && res.status === 200) {
          const c = await caches.open(CACHE);
          await c.put(u, res);
        }
      } catch (err) { /* 실패한 항목은 다음 실행에서 다시 */ }
      done++;
      if (done % 25 === 0 || done === total) {
        const cs = await self.clients.matchAll();
        cs.forEach((cl) => cl.postMessage({ type: 'cache-progress', done, total }));
      }
    }
    const cs = await self.clients.matchAll();
    cs.forEach((cl) => cl.postMessage({ type: 'cache-progress', done: total, total }));
  };
  e.waitUntil(worker());
});
