// LifeOS service worker: opens the app fast, and opens it without a connection too.
// It keeps the app's own files only. Your data never goes through here.
const CACHE = 'lifeos-files';
const FILE = /^\/(js|css|vendor|fonts|icons)\//;
const filesIn = (html) => [...html.matchAll(/(?:src|href)="((?:js|css|vendor|icons)\/[^"]+)"/g)].map((m) => new URL(m[1], self.location.origin + '/').href);

// Saves a new page only after every file it needs is here, so the saved copy always works
async function keep(html) {
  const c = await caches.open(CACHE), old = await c.match('/'), want = [...filesIn(html), self.location.origin + '/vendor/chart-4.4.0.js'];
  if (old && (await old.text()) === html) return;
  await Promise.all(want.map(async (u) => { if (!(await c.match(u))) { const r = await fetch(u); if (!r.ok) throw new Error(u); await c.put(u, r); } }));
  await c.put('/', new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  for (const q of await c.keys()) { const u = new URL(q.url); if (/^\/(js|css)\//.test(u.pathname) && !want.includes(q.url)) await c.delete(q); }
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(fetch('/', { cache: 'no-store' }).then((r) => r.text()).then(keep).catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function page(e) {
  const net = fetch(e.request).then(async (r) => { if (r.ok) e.waitUntil(r.clone().text().then(keep).catch(() => {})); return r; });
  net.catch(() => {});
  const saved = async () => (await caches.open(CACHE)).match('/');
  const late = new Promise((ok) => setTimeout(async () => { const s = await saved(); if (s) ok(s); }, 2500));   // a slow network should not keep you waiting
  try { return await Promise.race([net, late]); } catch (x) { const s = await saved(); if (s) return s; throw x; }
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate' && u.pathname === '/') return e.respondWith(page(e));
  if (!FILE.test(u.pathname)) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request); if (hit) return hit;
    const r = await fetch(e.request); if (r.ok) e.waitUntil(c.put(e.request, r.clone())); return r;
  }));
});
