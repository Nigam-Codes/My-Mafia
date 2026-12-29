/**
 * Lets the installed app open with no signal. The build fills in the version
 * and file list (see vite.config.js). The page is fetched fresh when online;
 * everything else has a content hash in its name, so the cache is always right.
 */
const CACHE = "mafia-" + "__VERSION__";
const FILES = __PRECACHE__;
const at = (p) => new URL(p, self.registration.scope).toString();
const MATCH = { ignoreSearch: true, ignoreVary: true };

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map(at)))));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("mafia-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener("message", (e) => e.data === "skip-waiting" && self.skipWaiting());
self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  if (request.mode === "navigate") {
    const cached = () => caches.match(at("./"), MATCH);
    const slow = new Promise((r) => setTimeout(() => cached().then((c) => c && r(c)), 3000));
    e.respondWith(Promise.race([fetch(request), slow]).catch(() => cached().then((c) => c || Response.error())));
  } else e.respondWith(caches.match(request, MATCH).then((hit) => hit || fetch(request)));
});
