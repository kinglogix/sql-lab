// SQL Lab service worker: works offline; a newer version waits until the app says "tap to refresh".
const CACHE = 'sqllab-v2-31cee00276';
const FILES = ["./", "THIRD_PARTY_LICENSES.txt", "art/files-1.webp", "art/files-2.webp", "art/files-3.webp", "art/home-day.webp", "art/home-evening.webp", "art/home-night.webp", "art/room-tall-day.webp", "art/room-tall-evening.webp", "art/room-tall-night.webp", "art/room-wide-day.webp", "art/room-wide-evening.webp", "art/room-wide-night.webp", "art/wx-drops.webp", "art/wx-leaves.webp", "art/wx-ledge.webp", "art/wx-petals.webp", "art/wx-rain.webp", "art/wx-snow.webp", "daily.json", "datasets.json", "datasets/games/data.json", "datasets/games/questions.json", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "index.html", "learn/an-01-quarters-and-percentiles.json", "learn/an-02-streaks-and-gaps.json", "learn/an-03-who-came-back.json", "learn/an-04-a-family-tree.json", "learn/cards/case-when.json", "learn/cards/correlated-subqueries.json", "learn/cards/ctes.json", "learn/cards/placement.json", "learn/cards/subqueries.json", "learn/cards/window-functions.json", "learn/case-01-freight-bands.json", "learn/case-02-custom-order.json", "learn/case-03-conditional-aggregation.json", "learn/case-04-missing-values.json", "learn/ck-01-find-duplicates.json", "learn/ck-02-totals-that-match.json", "learn/corr-01-own-group-average.json", "learn/corr-02-latest-per-entity.json", "learn/corr-03-join-rewrite.json", "learn/corr-04-window-rewrite.json", "learn/cte-01-one-named-result.json", "learn/cte-02-chain-steps.json", "learn/cte-03-reuse-a-result.json", "learn/cte-04-rank-and-filter.json", "learn/dt-02-whole-months.json", "learn/dt-03-month-by-month.json", "learn/flt-01-where-basics.json", "learn/flt-02-and-or-in.json", "learn/flt-03-like-and-ranges.json", "learn/flt-04-null-and-not.json", "learn/fq-01-what-is-a-table.json", "learn/fq-02-select-columns.json", "learn/fq-03-order-and-top.json", "learn/fq-04-aliases-distinct.json", "learn/index.json", "learn/jn-01-keys-and-why.json", "learn/jn-02-inner-and-left.json", "learn/jn-03-join-then-count.json", "learn/jn-04-inner-join-at-work.json", "learn/jn-05-find-whats-missing.json", "learn/jn-06-three-tables.json", "learn/jn-07-join-to-itself.json", "learn/st-01-stack-lists.json", "learn/st-02-compare-lists.json", "learn/subq-01-where-subqueries.json", "learn/subq-02-derived-tables.json", "learn/subq-03-scalar-select.json", "learn/subq-04-exists.json", "learn/sum-01-one-number.json", "learn/sum-02-group-by.json", "learn/sum-03-groups-and-sorting.json", "learn/sum-04-where-vs-having.json", "learn/sum-05-what-count-counts.json", "learn/trn-01-calculated-columns.json", "learn/trn-02-nulls-in-math.json", "learn/trn-03-dates-and-text.json", "learn/tx-01-tidy-text.json", "learn/tx-02-take-text-apart.json", "learn/tx-03-change-types-safely.json", "learn/tx-04-join-text.json", "learn/wf-01-what-is-a-window.json", "learn/wf-02-partition-by.json", "learn/wf-03-row-number-rank.json", "learn/wf-04-running-totals.json", "learn/wf-05-lag-lead.json", "learn/wf-06-share-and-top-n.json", "manifest.webmanifest", "nw.json", "questions.json", "skills.json", "sounds/button.wav", "sounds/caution.wav", "sounds/celebration.wav", "sounds/disabled.wav", "sounds/notification.wav", "sounds/select.wav", "sounds/swipe_01.wav", "sounds/swipe_02.wav", "sounds/swipe_03.wav", "sounds/swipe_04.wav", "sounds/swipe_05.wav", "sounds/tap_01.wav", "sounds/tap_02.wav", "sounds/tap_03.wav", "sounds/tap_04.wav", "sounds/tap_05.wav", "sounds/toggle_off.wav", "sounds/toggle_on.wav", "sounds/transition_down.wav", "sounds/transition_up.wav", "sounds/type_01.wav", "sounds/type_02.wav", "sounds/type_03.wav", "sounds/type_04.wav", "sounds/type_05.wav", "study.json", "vendor/cm-sql.js", "vendor/codemirror.js", "vendor/fonts/fonts.css", "vendor/fonts/fredoka-latin-500-normal.woff2", "vendor/fonts/fredoka-latin-600-normal.woff2", "vendor/fonts/hanken-grotesk-latin-400-normal.woff2", "vendor/fonts/hanken-grotesk-latin-500-normal.woff2", "vendor/fonts/hanken-grotesk-latin-600-normal.woff2", "vendor/fonts/hanken-grotesk-latin-700-normal.woff2", "vendor/fonts/jetbrains-mono-latin-400-normal.woff2", "vendor/fonts/jetbrains-mono-latin-500-normal.woff2", "vendor/matchbrackets.js", "vendor/show-hint.js", "vendor/sql-asm.js"];
// Bypass the HTTP cache so the waiting worker cannot install yesterday's HTML.
self.addEventListener('install', e => {
  const requests = FILES.map(path => new Request(path, {cache: 'reload'}));
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(requests))
    .then(() => self.registration.active ? null : self.skipWaiting()));
});
// A waiting release can be selected explicitly if browser activation stalls.
// Activation removes the temporary selection along with the previous release.
const CHOICE = new URL('__selected_release', self.registration.scope).href;
async function selectedRelease(){
  const choice = await caches.match(CHOICE, {cacheName:'sqllab-selection'});
  return choice ? choice.text() : CACHE;
}
self.addEventListener('message', e => {
  const type = e.data && e.data.type;
  if (type === 'SKIP_WAITING') e.waitUntil(self.skipWaiting());
  if (!e.ports[0]) return;
  if (type === 'IS_SELECTED') e.waitUntil((async () => {
    const choice = await caches.match(CHOICE, {cacheName:'sqllab-selection'});
    e.ports[0].postMessage(!!choice && await choice.text() === CACHE);
  })());
  if (type === 'SELECT_RELEASE') e.waitUntil((async () => {
    const ready = await caches.match('./', {cacheName:CACHE});
    if (ready) {
      const selection = await caches.open('sqllab-selection');
      await selection.put(CHOICE, new Response(CACHE));
    }
    e.ports[0].postMessage(!!ready);
  })());
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sqllab-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const release = self.registration.waiting ? await selectedRelease() : CACHE;
    const c = await caches.open(release);
    // Never replace individual files in the active release while an update waits.
    const hit = await c.match(e.request, {ignoreSearch: true});
    return hit || fetch(e.request);
  })());
});
