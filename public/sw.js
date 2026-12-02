// 離線快取：頁面用「先網路、失敗才用快取」，其他檔案用「先快取」。
// 更新 App 時把 VERSION 改掉，舊快取就會被清掉。
const VERSION = 'v2';
const CACHE = `dayplanner-${VERSION}`;
const ICS_CACHE = 'planner-ics'; // App 產生的 .ics 暫存（要和 src/lib/calendar.js 一致）

// 找不到暫存的 .ics 時顯示的小頁面，避免主畫面 App 卡在空白頁（沒有返回鍵）
const BACK_PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="3; url=../"><title>時間軸</title>
<body style="font:16px -apple-system,sans-serif;padding:40px 24px;text-align:center">
<p>找不到行事曆檔案，正在回到 App…</p><p><a href="../">回到 App</a></p></body>`;

async function precache() {
  const cache = await caches.open(CACHE);
  const res = await fetch('./', { cache: 'no-cache' });
  if (!res.ok) return;
  const html = await res.clone().text();
  await cache.put('./index.html', res);
  const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^(https?:)?\/\//.test(u));
  await cache.addAll([...new Set(urls)]);
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache().catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('dayplanner-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/\/cal\/[^/]+\.ics$/.test(url.pathname)) {
    e.respondWith(
      caches
        .open(ICS_CACHE)
        .then((c) => c.match(req.url, { ignoreSearch: true }))
        .then((hit) => hit || new Response(BACK_PAGE, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } })),
    );
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});

// 點通知 → 打開或切回 App
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if ('focus' in c) return c.focus();
      return self.clients.openWindow('./');
    }),
  );
});
