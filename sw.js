// Keeps the whole app on the phone so it works with no signal.
// Every release: raise the build number (it must never repeat) and the version people see after -v (2.3, 2.4 … 2.9, then 3.0).
const VERSION = 'perudo-33-v3.3';
const dice = []; for (let f = 1; f <= 6; f++) for (let i = 0; i < 4; i++) dice.push(`art/d${f}${i}.webp`);
const tables = ['felt', 'marble', 'pub', 'beach', 'saloon', 'cantina', 'teahouse', 'neon'];
const looks = ['black', 'oxblood', 'copper', 'wood', 'rawhide', 'clay', 'jade', 'steel'].map(c => `art/cup-${c}.webp`).concat(tables.map(t => `art/table-${t}.webp`), ['rosewood', ...tables].map(t => `art/mini-${t}.webp`));
for (const k of ['red', 'black', 'brass', 'sea', 'ivory', 'turq', 'lacquer', 'neon']) for (let f = 1; f <= 6; f++) for (let i = 0; i < 4; i++) looks.push(`art/d-${k}-${f}${i}.webp`);
const FILES = ['./', 'style.css', 'rules.js', 'brain.js', 'sound.js', 'base.js', 'looks.js', 'table.js', 'app.js', 'bots.js', 'learn.js', 'manifest.webmanifest', 'fonts/alegreya.woff2', 'art/cup.webp', 'art/crown.webp', 'art/table.webp', 'art/qr.svg', 'apple-touch-icon.png', 'art/icon-192.png', 'art/icon-512.png', ...dice, ...looks];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('perudo-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  if (new URL(e.request.url).pathname.includes('/music/')) // big and rarely changed: kept apart, saved the first time it's played
    return e.respondWith(caches.open('music-1').then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.status === 200) c.put(e.request, r.clone()); return r; }))));
  const ask = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(VERSION).then(c => c.match(ask, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
