/* 916 學測英語題庫退場用的 service worker（2026-12-22 做，學測 2027-01 考完才上線）。
   已安裝的舊 PWA 會抓到這一版：裝好立刻接手 → 只快取搬家頁（index.html、manifest、圖示）→ 刪掉 916 舊版快取
   （同網域其他 App 的快取不動；家族共用 rl-fresh 只刪本 App 路徑底下的項目）→ 讓開著的分頁重新載入、轉到 ../cap-qbank/?exam=gsat。
   刻意不解除註冊：離線時點舊桌面圖示，仍能從快取拿到搬家頁，再轉到合併版（合併版有自己的離線快取）。
   C 這一行由 CI 的 stamp-version 蓋版號（每次部署都會變，保證瀏覽器看得到新版）。 */
const C = "916_gsat-qbank-retired-1372964fb6";
const A = ["./", "./index.html", "./manifest.json", "./favicon.svg", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C).then(c => c.addAll(A)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const scope = self.registration.scope;               // 例：https://x/gsat-qbank/
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== C && /^(916_gsat-qbank|gsatqb-)/.test(k)).map(k => caches.delete(k)));
    try {
      const fresh = await caches.open('rl-fresh');
      const reqs = await fresh.keys();
      await Promise.all(reqs.filter(r => r.url.indexOf(scope) === 0).map(r => fresh.delete(r)));
    } catch (x) {}
    await self.clients.claim();
    const cs = await self.clients.matchAll({ type: 'window' });
    cs.forEach(c => { try { c.navigate(c.url); } catch (x) {} });
  })());
});
/* 先拿線上（搬家頁之後若再改也拿得到），4 秒沒回應或離線才用快取的搬家頁 */
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf(new URL(self.registration.scope).pathname) !== 0) return;
  const net = fetch(req).then(r => { if (r && r.ok && r.type === 'basic' && A.some(a => new URL(a, self.registration.scope).pathname === url.pathname)) { const cp = r.clone(); caches.open(C).then(c => c.put(req, cp)); } return r; });
  const timer = new Promise(res => setTimeout(() => res(null), 4000));
  e.respondWith(Promise.race([net.catch(() => null), timer]).then(r => r || caches.match(req, { ignoreSearch: true }).then(c => c || (req.mode === 'navigate' ? caches.match('./index.html') : null)).then(c => c || net)));
});
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING' || (e.data && e.data.type === 'SKIP_WAITING')) self.skipWaiting(); });
