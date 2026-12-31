// 福岡旅行 App 離線快取。只在使用者按下「準備離線資料」後才註冊；scope 只限本資料夾。
// 快取名稱 CACHE 由建置腳本依 index.html 與地圖內容的雜湊自動產生，內容一改名稱就變。
const CACHE = "fukuoka-offline-3a026128c9ee", PREFIX = 'fukuoka-offline-';
const FILES = ["./index.html","./assets/maps/map-c-0dd51380d614.svg","./assets/maps/map-d1-2ee1121e2083.webp","./assets/maps/map-d2-23ce91ca2ec6.webp","./assets/maps/map-d3-2f55e9db2152.webp","./assets/maps/map-d4-7ed2cc02e0b9.webp","./assets/maps/map-d5-850159f24765.webp","./assets/maps/map-d6-18139a0527e3.webp","./assets/maps/map-d7-baa7b21c0cb7.webp","./assets/maps/map-d8-51875b8dd83f.webp","./assets/maps/venue-01-2d9f10a7425a.webp","./assets/maps/venue-02-8fd5f85227dd.webp","./assets/maps/venue-03-44161c197a51.webp","./assets/maps/venue-04-7710b82c1f89.webp","./assets/maps/venue-05-eae0bd32e7e1.webp","./assets/maps/venue-06-c0e7b10d1a68.webp","./assets/maps/venue-07-39abfa5e9bea.webp","./assets/maps/venue-08-d9d0f7ea0ad5.webp","./assets/maps/venue-09-bedbbdfea0d0.webp","./assets/maps/venue-10-c08f2cd5aa46.webp","./assets/maps/venue-11-7725e5f1c195.webp"];
const URLS = FILES.map(p => new URL(p, self.registration.scope).href);
const SHELL = URLS[0], PATH = new URL(SHELL).pathname;
const MAPDIR = new URL('./assets/maps/', self.registration.scope).pathname;
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  try { await c.addAll(URLS.map(u => new Request(u, {cache: 'reload'}))); }
  catch (err) { await caches.delete(CACHE); throw err; }
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  // 換版時，把舊版快取裡已存的頁面與地圖搬到新快取，再刪舊快取；頁面隨後會補齊新版內容。
  const keys = await caches.keys();
  const olds = keys.filter(k => k.startsWith(PREFIX) && k !== CACHE);
  const c = await caches.open(CACHE);
  for (const k of olds) {
    const oc = await caches.open(k);
    for (const req of await oc.keys()) {
      if (!(await c.match(req))) { const res = await oc.match(req); if (res) await c.put(req, res); }
    }
  }
  await Promise.all(olds.map(k => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('message', e => {
  if (e.data === 'FUKUOKA_CACHE_VERSION' && e.ports[0]) e.ports[0].postMessage(CACHE);
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  if (r.mode === 'navigate' && (u.pathname === PATH || u.pathname === PATH.replace(/index\.html$/, ''))) {
    // 頁面：有網路先拿最新版並更新快取；沒網路才用快取
    e.respondWith((async () => {
      try {
        const res = await fetch(r);
        if (res && res.ok) { const c = await caches.open(CACHE); await c.put(SHELL, res.clone()); return res; }
        throw new Error('navigation unavailable');
      } catch (err) {
        const c = await caches.open(CACHE);
        const hit = await c.match(SHELL);
        if (hit) return hit;
        throw err;
      }
    })());
    return;
  }
  if (u.pathname.startsWith(MAPDIR)) {
    // 地圖：先用快取，沒有才上網並存起來（換版後新地圖檔名不同也能離線）
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(u.href);
      if (hit) return hit;
      const res = await fetch(r);
      if (res && res.ok) await c.put(u.href, res.clone());
      return res;
    })());
  }
});
