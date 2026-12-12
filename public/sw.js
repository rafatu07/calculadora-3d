/* Service worker da Calculadora 3D: guarda o app e os arquivos estáticos para abrir offline. */
var VERSAO = "calc3d-v2";
var CACHE_APP = VERSAO + "-app";
var CACHE_ESTATICO = VERSAO + "-estatico";
var BASE = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-192.png", "/icons/icon-maskable-512.png", "/icons/apple-touch-icon.png"];

function urlsDoHtml(html) {
  var urls = [];
  var re = /(?:src|href)=["']([^"']+)["']/g;
  var m;
  while ((m = re.exec(html))) {
    var u = m[1].replace(/&amp;/g, "&");
    if (u.indexOf("/_next/") === 0 || u.indexOf("/icons/") === 0) urls.push(u);
  }
  return urls;
}

function guardarExtras(cache, html) {
  var urls = urlsDoHtml(html);
  return Promise.all(urls.map(function (u) {
    return cache.match(u).then(function (tem) {
      if (tem) return;
      return fetch(u, { credentials: "same-origin" }).then(function (r) { if (r && r.ok) return cache.put(u, r); }).catch(function () {});
    });
  }));
}

function guardarPagina(cache, url) {
  return fetch(url, { cache: "no-cache", credentials: "same-origin" }).then(function (res) {
    if (!res || !res.ok) return;
    var copia = res.clone();
    return cache.put(url, res).then(function () { return copia.text(); }).then(function (html) {
      return guardarExtras(cache, html);
    });
  });
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_APP).then(function (cache) {
      return Promise.all(BASE.map(function (u) {
        if (u === "/") return guardarPagina(cache, "/").catch(function () {});
        return cache.add(new Request(u, { cache: "reload" })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (nomes) {
      return Promise.all(nomes.filter(function (n) { return n.indexOf(VERSAO) !== 0; }).map(function (n) { return caches.delete(n); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function redePrimeiro(req) {
  return fetch(req).then(function (res) {
    if (res && res.ok) {
      var copia = res.clone();
      var copia2 = res.clone();
      caches.open(CACHE_APP).then(function (c) {
        c.put("/", copia);
        copia2.text().then(function (html) { return guardarExtras(c, html); }).catch(function () {});
      });
    }
    return res;
  }).catch(function () {
    return caches.open(CACHE_APP).then(function (c) {
      return c.match("/").then(function (hit) { return hit || c.match(req, { ignoreSearch: true }); });
    }).then(function (hit) { return hit || Response.error(); });
  });
}

function cachePrimeiro(req, nomeCache) {
  return caches.open(nomeCache).then(function (c) {
    return c.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) c.put(req, res.clone());
        return res;
      });
    });
  });
}

function redeComCache(req) {
  return fetch(req).then(function (res) {
    if (res && res.ok) { var copia = res.clone(); caches.open(CACHE_APP).then(function (c) { c.put(req, copia); }); }
    return res;
  }).catch(function () {
    return caches.match(req).then(function (hit) { return hit || Response.error(); });
  });
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") { event.respondWith(redePrimeiro(req)); return; }
  if (url.pathname.indexOf("/_next/static/") === 0) { event.respondWith(cachePrimeiro(req, CACHE_ESTATICO)); return; }
  event.respondWith(redeComCache(req));
});
