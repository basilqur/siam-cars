/* SIAM: makes the home-screen app open at once, even with a weak signal.
   It keeps one complete copy of the app's own files (never invoices, never
   Hisaab data, never anything from Google or Firebase). Every time the app
   opens it asks the website whether anything changed; if so it fetches the
   whole new version first and only then swaps it in, so old and new files are
   never mixed. Used only by the installed phone app, not by browsers.
   It also shows the reminders when the phone receives one. */
/* edition 4: any way of refreshing brings the new version */
const META = 'siam-meta', PRE = 'siam-app-';
const FILES = ['/index.html', '/css/app.css', '/css/phone.css', '/js/app.js', '/js/phone.js', '/js/links.js', '/js/account.js', '/js/deals.js', '/js/engine.js', '/js/share.js', '/js/inlineedit.js', '/js/guard.js', '/js/combo.js', '/js/import-parser.js', '/vendor/firebase.js', '/vendor/qrcode.min.js', '/hisaab/index.html', '/manifest.json', '/data/ports.json',
  '/fonts/cinzel-latin-600-normal.woff2', '/fonts/cinzel-latin-700-normal.woff2', '/fonts/inter-latin-400-normal.woff2', '/fonts/inter-latin-500-normal.woff2', '/fonts/inter-latin-600-normal.woff2', '/fonts/inter-latin-700-normal.woff2', '/fonts/jetbrains-mono-latin-500-normal.woff2', '/icons/icon-maskable-512.png'];
const OPT = ['/firebase-config.js', '/__/firebase/init.json'];
const current = async () => { const r = await (await caches.open(META)).match('/current'); return r ? r.text() : ''; };
const same = (a, b) => { if (a.byteLength !== b.byteLength) return false; const x = new Uint8Array(a), y = new Uint8Array(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false; return true; };
let busy = null;
function check() { return busy ||= (async () => {
  const cur = await current(), old = cur && await caches.has(cur) ? await caches.open(cur) : null; let changed = !old; const got = [];
  await Promise.all([...FILES, ...OPT].map(async f => { let r; try { r = await fetch(f, { cache: 'no-cache' }); } catch (e) { r = null; } const need = FILES.includes(f);
    if (!r || !r.ok || r.redirected && need) { if (need) throw new Error('not complete: ' + f); return; }
    const c = r.clone(), b = await r.arrayBuffer(); got.push([f, c]); if (old && !changed) { const o = await old.match(f); if (!o || !same(b, await o.arrayBuffer())) changed = true; } }));
  if (!changed) return false; const name = PRE + Date.now(), box = await caches.open(name); await Promise.all(got.map(([f, r]) => box.put(f, r)));
  await (await caches.open(META)).put('/current', new Response(name)); for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== name) await caches.delete(k); return !!old;
})().finally(() => { busy = null; }); }
self.addEventListener('install', e => e.waitUntil(check().catch(() => { }).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => { if (e.data === 'check') e.waitUntil(check().then(n => { if (n && e.source) e.source.postMessage('new'); }).catch(() => { })); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  let f = u.pathname; if (f === '/') f = '/index.html'; if (f === '/hisaab/') f = '/hisaab/index.html'; if (!FILES.includes(f) && !OPT.includes(f)) return;
  e.respondWith((async () => { try { const c = await current(); if (c && await caches.has(c)) { const r = await (await caches.open(c)).match(f); if (r) return r; } } catch (x) { } return fetch(e.request); })());
});

/* ---- reminders ---- */
self.addEventListener('push', e => { let n = {}; try { n = (e.data.json() || {}).notification || {}; } catch (x) { }
  e.waitUntil(Promise.all([self.registration.showNotification(n.title || 'SIAM', { body: n.body || 'Open the app to see what is waiting.', icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: n.tag || 'siam', data: { url: n.navigate || '/#/home' } }), self.navigator && self.navigator.setAppBadge ? self.navigator.setAppBadge(1).catch(() => { }) : 0])); });
self.addEventListener('notificationclick', e => { e.notification.close(); let h = '#/home'; try { h = new URL(e.notification.data.url, location.origin).hash || h; } catch (x) { }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async l => { const c = l.find(w => new URL(w.url).pathname === '/'); if (c) { try { await c.focus(); } catch (x) { } c.postMessage({ go: h }); return; } return self.clients.openWindow('/' + h); })); });
