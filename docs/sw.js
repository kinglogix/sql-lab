// SQL Lab service worker: works offline; a newer version waits until the app says "tap to refresh".
const CACHE = 'sqllab-c1059cdf9e';
const FILES = ["./", "datasets.json", "datasets/credit/data.json", "datasets/credit/questions.json", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "index.html", "learn/cards/case-when.json", "learn/case-01-freight-bands.json", "learn/case-02-custom-order.json", "learn/case-03-conditional-aggregation.json", "learn/case-04-missing-values.json", "learn/corr-01-own-group-average.json", "learn/corr-02-latest-per-entity.json", "learn/corr-03-join-rewrite.json", "learn/corr-04-window-rewrite.json", "learn/cte-01-one-named-result.json", "learn/cte-02-chain-steps.json", "learn/cte-03-reuse-a-result.json", "learn/cte-04-rank-and-filter.json", "learn/index.json", "learn/subq-01-where-subqueries.json", "learn/subq-02-derived-tables.json", "learn/subq-03-scalar-select.json", "learn/subq-04-exists.json", "learn/wf-01-what-is-a-window.json", "learn/wf-02-partition-by.json", "learn/wf-03-row-number-rank.json", "learn/wf-04-running-totals.json", "learn/wf-05-lag-lead.json", "learn/wf-06-share-and-top-n.json", "manifest.webmanifest", "nw.json", "questions.json", "vendor/cm-sql.js", "vendor/codemirror.js", "vendor/fonts/fonts.css", "vendor/fonts/fredoka-latin-500-normal.woff2", "vendor/fonts/fredoka-latin-600-normal.woff2", "vendor/fonts/hanken-grotesk-latin-400-normal.woff2", "vendor/fonts/hanken-grotesk-latin-500-normal.woff2", "vendor/fonts/hanken-grotesk-latin-600-normal.woff2", "vendor/fonts/hanken-grotesk-latin-700-normal.woff2", "vendor/fonts/jetbrains-mono-latin-400-normal.woff2", "vendor/fonts/jetbrains-mono-latin-500-normal.woff2", "vendor/matchbrackets.js", "vendor/show-hint.js", "vendor/sql-asm.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.registration.active ? null : self.skipWaiting())); });
self.addEventListener('message', e => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const key = u.pathname.endsWith('/') ? './' : e.request;
    const hit = await c.match(key, {ignoreSearch: true});
    const net = fetch(e.request).then(r => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
