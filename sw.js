// 월급 가계부 — 오프라인에서도 앱이 열리게 하는 서비스 워커
// - 앱 파일(같은 주소): 인터넷 우선, 안 되면 저장해둔 것 사용 → 업데이트는 바로 반영됨
// - 글꼴·라이브러리(CDN, 버전 고정): 한 번 받으면 저장해둔 것 사용
// - 로그인·동기화(Supabase)·환율 요청은 건드리지 않음
const CACHE = 'gagyebu-v1';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function withTimeout(p, ms){
  return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin){
    e.respondWith((async () => {
      try {
        const res = await withTimeout(fetch(req), 5000);
        if (res && res.ok){ const c = await caches.open(CACHE); c.put(req, res.clone()); }
        return res;
      } catch(err){
        const hit = await caches.match(req, { ignoreSearch: true });
        if (hit) return hit;
        if (req.mode === 'navigate') return (await caches.match('index.html')) || (await caches.match('./'));
        throw err;
      }
    })());
    return;
  }

  if (url.hostname === 'cdn.jsdelivr.net'){
    e.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && (res.ok || res.type === 'opaque')){ const c = await caches.open(CACHE); c.put(req, res.clone()); }
      return res;
    })());
  }
});
