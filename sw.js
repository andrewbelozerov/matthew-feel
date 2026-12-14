const files=["assets/index-Bz5hzEsB.css","assets/index-C_1npHeu.js","assets/logo-wordmark.svg","assets/vibe-1/apple-touch-icon.png","assets/vibe-1/favicon.ico","assets/vibe-1/favicon.svg","assets/vibe-1/icon-192.png","assets/vibe-1/icon-512.png","assets/vibe-1/maskable-192.png","assets/vibe-1/maskable-512.png","index.html","manifest.webmanifest"],revision="d2fcc5468b409b44";
const scope = self.registration.scope,
  prefix = "matthew-feel:" + scope + ":",
  version = prefix + revision;
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) =>
        c.addAll(
          files.map((f) => new Request(new URL(f, scope), { cache: "reload" })),
        ),
      ),
  );
self.onactivate = (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith(prefix) && k !== version) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
self.onfetch = (e) => {
  const u = e.request.url;
  if (e.request.method !== "GET" || !u.startsWith(scope)) return;
  const f = u === scope ? "index.html" : u.slice(scope.length);
  if (files.includes(f))
    e.respondWith(
      caches
        .open(version)
        .then(async (c) => (await c.match(scope + f)) || fetch(e.request)),
    );
};
