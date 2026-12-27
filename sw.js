// מדבר בשבילי - offline service worker
const V = 'medaber-v1.6.2';
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './terms.html', './privacy.html', './accessibility.html', './delete-account.html', './fb/firebase-app-compat.js', './fb/firebase-auth-compat.js', './fb/firebase-firestore-compat.js', './fb/config.js'];
// big files (pictures and the Hebrew voice): kept apart, so a new version of the app does not download them again
const M = 'kol-media-1';
const BIG = ['./emoji.woff2', './voice/f-index-2.js'].concat([...Array(16).keys()].map(n => './voice/f-' + n + '.js'));
const isBig = p => p.endsWith('/emoji.woff2') || p.includes('/voice/');
self.addEventListener('message', e => { if (e.data === 'keep') e.waitUntil(caches.open(M).then(async c => { for (const b of BIG) if (!(await c.match(b))) { try { await c.add(b); } catch (x) {} } })); });
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== M).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin && isBig(u.pathname)) {
    e.respondWith(caches.open(M).then(c => c.match(r).then(m => m || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))));
  } else if (u.origin === location.origin) {
    // app pages: network first (fresh updates), fall back to cache when offline
    // always ask the site if there is something newer; on a slow line open the saved copy after 5 seconds
    const saved = () => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === 'navigate' ? caches.match('./index.html') : undefined));
    const net = fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r.mode === 'navigate' && !/\.html$/.test(u.pathname) ? './index.html' : r, cp)); } return res; });
    const slow = new Promise(ok => setTimeout(() => saved().then(m => m && ok(m)), 5000));
    e.respondWith(Promise.race([net, slow]).catch(() => saved().then(m => m || Response.error())));
    e.waitUntil(net.catch(() => {}));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    // fonts: cache first
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res; })));
  }
});
