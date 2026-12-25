// Bei jeder Änderung hochzählen (gleich wie APP_VERSION in index.html)
const VERSION = '1.121.1';
const CACHE = 'verwaltung-' + VERSION;
const FBC = 'verwaltung-firebase';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './favicon-32.png', './icon.svg'];

const WEXCORE = ['wex-core.css', 'wex-base.js', 'wex-core.js'].map(f => '/wexhainis-stundentracker/core/' + f);   // gemeinsame Bausteine, schon beim ersten Öffnen sichern
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).then(() => Promise.all(WEXCORE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('verwaltung-') && k !== CACHE && k !== FBC).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Nur eigene Dateien: erst Netz (immer aktuell), offline aus dem Cache. Firebase-Daten laufen nie über den Cache.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Firebase-Programmbibliotheken (versionierte Adresse, ändert sich nie): einmal laden, danach auch offline aus dem Cache
  if (e.request.method === 'GET' && u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) {
    e.respondWith(caches.open(FBC).then(c => c.match(e.request).then(h => h || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  // nur eigene Dateien (nicht die anderen Apps auf derselben Domain, z. B. beim Abfragen ihrer Version)
  // Ausnahme: gemeinsame Bausteine (WexCore) aus dem Stundentracker-Ordner, damit sie auch offline da sind
  const core = u.origin === location.origin && u.pathname.startsWith('/wexhainis-stundentracker/core/');
  if (e.request.method !== 'GET' || u.origin !== location.origin || (!core && !e.request.url.startsWith(self.registration.scope))) return;
  e.respondWith(fetch(e.request, core ? { cache: 'no-cache' } : undefined).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.open(CACHE).then(c => c.match(e.request)).then(r => r || caches.match(e.request)).then(r => r || caches.match('./index.html'))));
});
