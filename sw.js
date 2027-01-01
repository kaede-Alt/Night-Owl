/* 字卡传讯 · 站外消息通知专用 Service Worker
   与 index.html 放在同一目录、通过 http(s) 同源访问即可生效。
   1) 负责系统通知的展示与点击回站；
   2) 把页面设置好的通知图标以同源静态文件形式提供出来，
      供 apple-touch-icon / manifest 图标 / 通知资源加载使用（无需手动上传 PNG）。
   除此之外不缓存页面、不拦截其它请求。 */
var ICON_CACHE = 'dreamchat-notify-icons';
var ICON_NAMES = ['notify-icon.png', 'notify-badge.png', 'apple-touch-icon.png'];

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

function dataUrlToBlob(u) {
  var m = /^data:([^;,]+);base64,(.*)$/.exec(u);
  if (!m) return null;
  try {
    var bin = atob(m[2]), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: m[1] });
  } catch (e) { return null; }
}

self.addEventListener('message', function (e) {
  var d = e.data;
  if (!d || d.type !== 'setIcons' || !d.icons) return;
  e.waitUntil(
    caches.open(ICON_CACHE).then(function (c) {
      var ps = [];
      ICON_NAMES.forEach(function (n) {
        var b = dataUrlToBlob(d.icons[n]);
        if (!b) return;
        var url = new URL(n, self.registration.scope).toString();
        ps.push(c.put(url, new Response(b, { headers: { 'Content-Type': 'image/png' } })));
      });
      return Promise.all(ps);
    }).catch(function () {})
  );
});

self.addEventListener('fetch', function (e) {
  try {
    var u = new URL(e.request.url);
    if (u.origin !== self.location.origin) return;
    var name = u.pathname.split('/').pop();
    if (ICON_NAMES.indexOf(name) < 0) return;
    e.respondWith(
      caches.open(ICON_CACHE).then(function (c) {
        return c.match(e.request, { ignoreSearch: true });
      }).then(function (r) {
        return r || fetch(e.request);
      }).catch(function () { return fetch(e.request); })
    );
  } catch (err) {}
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url && 'focus' in list[i]) return list[i].focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
