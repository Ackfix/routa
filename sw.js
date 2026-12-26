/* ROUTACK – service worker : l'app s'ouvre même avec un réseau faible. */
const CACHE = 'routa-v1.1.08';
const MAPC = 'routa-map';
const SHELL = ['./', './index.html', './style.css', './app.js', './native.js', './extra.js', './pro2.js', './account.js', './propay.js', './i18n-q.js', './i18n-a.js', './i18n-c.js', './i18n-d.js', './i18n.js', './config.js', './countries.js', './aide.html', './confidentialite.html', './i18n-e.js', './i18n-f.js', './i18n-g.js', './i18n-h.js', './zfe.js', './dash.js', './plus.js', './pro.js', './more.js', './plan.js', './act.js', './cols.js', './low.js', './i18n-p.js', './i18n-m.js', './i18n-n.js', './veh-db.js', './vendor/maplibre-gl.js', './vendor/maplibre-gl.css', './vendor/supabase.min.js', './vendor/fonts.css', './manifest.webmanifest', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './app.js?v=1.0.64', './extra.js?v=1.0.40', './addon-budget.js', './addon-leisure.js', './addon-departure.js', './addon-ev.js', './addon-offline.js', './addon-export.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== MAPC).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Carte : réseau d'abord ; sans réseau, la carte téléchargée de la région.
  if (e.request.method === 'GET' && url.hostname === 'tiles.openfreemap.org') {
    const tile = /\.pbf$/.test(url.pathname);
    // tuiles : d'abord la copie enregistrée (affichage immédiat, même avec un réseau faible), puis mise à jour en arrière-plan ;
    // si le réseau échoue, un deuxième essai avant d'abandonner
    const net = () => fetch(e.request).catch(() => new Promise((ok) => setTimeout(ok, 1200)).then(() => fetch(e.request)));
    e.respondWith(caches.open(MAPC).then((c) => c.match(e.request.url).then((hit) => {
      const upd = net().then((r) => { if (r && r.ok) c.put(e.request.url, r.clone()).catch(() => {}); return r; });
      if (hit) { e.waitUntil(upd.catch(() => {})); return hit; }
      return upd.catch(() => Response.error());
    })));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Réseau d'abord (toujours la dernière version), cache si pas de réseau.
  e.respondWith(
    fetch(e.request).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      return r;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
