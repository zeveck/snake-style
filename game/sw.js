// sw.js: offline play. The GitHub Pages workflow stamps VERSION with the
// commit and fills FILES with everything in the game folder, so each deploy
// caches a fresh copy on the next launch. Unstamped (local) copies cache as
// they go.
//
// Safari's <audio> asks for byte ranges and needs 206 answers, so a request
// with a Range header is answered by slicing the cached full file. A 206 is
// never put in the cache.
'use strict';
const VERSION = '__BUILD__';
const FILES = [/*__FILES__*/];
const PREFIX = 'snake-style-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(['./', ...FILES].map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function fullResponse(cache, req, key) {
  const hit = await cache.match(key, { ignoreSearch: true });
  if (hit) return hit;
  // Fetch the whole file (no Range) and cache that 200.
  const res = await fetch(new Request(req.url, { headers: {}, credentials: 'same-origin' }));
  if (res.ok && res.status === 200) await cache.put(key, res.clone());
  return res;
}

async function rangeResponse(cache, req) {
  const key = new URL(req.url).pathname;
  const full = await fullResponse(cache, req, req.url);
  if (!full.ok || full.status !== 200) return full;
  const buf = await full.arrayBuffer();
  const size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('Range') || '');
  let start = 0, end = size - 1;
  if (m) {
    if (m[1] === '' && m[2] !== '') { start = Math.max(0, size - parseInt(m[2], 10)); }
    else {
      start = parseInt(m[1], 10) || 0;
      if (m[2] !== '') end = Math.min(size - 1, parseInt(m[2], 10));
    }
  }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  const body = buf.slice(start, end + 1);
  return new Response(body, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': full.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(body.byteLength),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.headers.has('Range')) {
    event.respondWith(caches.open(CACHE).then(cache => rangeResponse(cache, req)));
    return;
  }
  const key = req.mode === 'navigate' ? './' : req;
  event.respondWith(caches.open(CACHE).then(cache =>
    cache.match(key, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok && res.status === 200) cache.put(key, res.clone());
      return res;
    }))));
});
