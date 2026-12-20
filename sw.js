const CACHE_NAME = "star-map-static-v1";
const SCOPE_URL = new URL(self.registration.scope);
const STATIC_ASSET_PATTERN = /\.(?:css|js|svg|png|ico|webmanifest|woff2?|ttf|webp)$/i;
const PRECACHE_URLS = [
    "./",
    "index.html",
    "submap.html",
    "style.css",
    "app.js",
    "submap.js",
    "slim-toolbar.js",
    "pwa.js",
    "manifest.webmanifest",
    "icons/star-map.svg",
    "icons/star-map-192.png",
    "icons/star-map-512.png"
].map(path => new URL(path, SCOPE_URL).href);

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(PRECACHE_URLS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys
                .filter(key => key.startsWith("star-map-static-") && key !== CACHE_NAME)
                .map(key => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

async function networkFirst(request, isNavigation) {
    try {
        const response = await fetch(request);
        if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, response.clone());
        }
        return response;
    } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (isNavigation) {
            const appShell = await caches.match(new URL("index.html", SCOPE_URL).href);
            if (appShell) return appShell;
        }
        return Response.error();
    }
}

self.addEventListener("fetch", event => {
    const request = event.request;
    if (request.method !== "GET") return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE_URL.pathname)) return;

    if (request.mode === "navigate") {
        event.respondWith(networkFirst(request, true));
        return;
    }

    if (STATIC_ASSET_PATTERN.test(url.pathname)) {
        event.respondWith(networkFirst(request, false));
    }
});
