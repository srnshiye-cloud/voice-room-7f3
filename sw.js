// トランシーバー Service Worker
// ページ本体は「新しい版を先に取りに行く」方式。前にキャッシュを
// 先に表示していたため、直した版を公開しても開き直し1回目は
// 古い版のまま動き、「直ってない」になっていた。
// ネットが遅い/切れているときだけキャッシュで表示する。
var CACHE = "toransiba-v5";
self.addEventListener("install", function (event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(["./", "./index.html"]).catch(function () {});
    })
  );
});
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  var isPage = event.request.mode === "navigate" ||
    url.pathname.endsWith("/") || url.pathname.endsWith(".html");
  if (!isPage) return;
  event.respondWith(
    Promise.race([
      fetch(event.request, { cache: "no-cache" }),
      new Promise(function (resolve, reject) {
        setTimeout(function () { reject(new Error("slow")); }, 3000);
      })
    ]).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put("./index.html", copy); });
      }
      return res;
    }).catch(function () {
      return caches.match("./index.html", { ignoreSearch: true }).then(function (cached) {
        return cached || fetch(event.request);
      });
    })
  );
});
self.addEventListener("push", function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) {}
  var title = data.title || "トランシーバー";
  var body = data.body || "呼び出しが来てるよ";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: body,
      icon: "icon-192.png",
      badge: "icon-192.png",
      vibrate: [200, 100, 200, 100, 300],
      tag: "toransiba-wake",
      renotify: true
    })
  );
});
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clients) {
      for (var i = 0; i < clients.length; i++) {
        if ("focus" in clients[i]) return clients[i].focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("./index.html");
    })
  );
});
