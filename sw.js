const files=["assets/apple-touch-icon.png","assets/favicon.ico","assets/favicon.svg","assets/icon-192.png","assets/icon-512.png","assets/index-CxkSpT4x.js","assets/index-_14VjVsL.css","assets/logo-wordmark.svg","assets/maskable-192.png","assets/maskable-512.png","index.html","manifest.webmanifest"],revision="5c8ecbaeaa12b1c7";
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
