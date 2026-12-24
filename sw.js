/* Works without internet after the first visit, and lets the smart tools use several processor cores. */
const C = 'photo-editor-1.1.0-d6c2023e', CORE = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(CORE)).then(() => skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('photo-editor-') && n !== C && n !== 'photo-editor-lib' && n !== 'photo-editor-share').map((n) => caches.delete(n)))).then(() => clients.claim())));
const safe = (r) => { if (!r || r.status === 0 || r.type === 'opaque') return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'credentialless'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }); };
self.addEventListener('fetch', (e) => { const u = new URL(e.request.url);
  if (e.request.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/share')) { e.respondWith((async () => { const f = (await e.request.formData()).get('picture'); if (f) await (await caches.open('photo-editor-share')).put('picture', new Response(f, { headers: { 'Content-Type': f.type || 'image/png', 'X-Name': encodeURIComponent(f.name || 'Shared') } })); return Response.redirect('./' + (f ? '?shared=1' : ''), 303); })()); return; }
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/models/')) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const k = r.clone(); caches.open(C).then((c) => c.put('./', k)); } return safe(r); }).catch(async () => safe(await caches.match('./')))); return; }
  const lib = u.pathname.includes('/lib/'); e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(async (m) => { if (m) return safe(m); const r = await fetch(e.request); if (r.ok && lib) { const k = r.clone(); caches.open('photo-editor-lib').then((c) => c.put(e.request, k)); } return safe(r); }));
});
