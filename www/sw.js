const key="fn-83553340ec517e64",paths=["reader.wasm","manifest.webmanifest","index.html","app.js","style.css","logo.svg","font.woff2"];
self.oninstall = (e) =>
  e.waitUntil(caches.open(key).then((c) => c.addAll(paths)));
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("fn-") && k !== key)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => clients.claim()),
  );
self.onfetch = (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== "GET") return;
  const path =
    url.href === self.registration.scope
      ? "index.html"
      : url.href.slice(self.registration.scope.length);
  if (paths.includes(path))
    e.respondWith(
      caches
        .open(key)
        .then((c) => c.match(path))
        .then((r) => r || fetch(e.request)),
    );
};
