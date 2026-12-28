// Lets the game open without a connection.
// The page itself always comes from the network first, so a new version shows at once.
// Files in assets/ have their content in their name and never change, so a kept copy is always right.
const KEPT = 'matcha-whiskers-files';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(url.pathname.includes('/assets/') ? keptFirst(request) : networkFirst(request));
});

async function keptFirst(request) {
  const files = await caches.open(KEPT);
  const kept = await files.match(request.url);
  if (kept) return kept;
  const fresh = await fetch(request);
  if (fresh.status === 200) await files.put(request.url, fresh.clone()).catch(() => {});
  return fresh;
}

async function networkFirst(request) {
  const files = await caches.open(KEPT);
  const key = request.mode === 'navigate' ? self.registration.scope : request.url;
  try {
    const fresh = await fetch(request);
    if (fresh.status === 200) await files.put(key, fresh.clone()).catch(() => {});
    return fresh;
  } catch (error) {
    const kept = await files.match(key);
    if (kept) return kept;
    throw error;
  }
}

// The page sends the files of its version. It gets the missing ones, and older ones go.
self.addEventListener('message', (event) => {
  const { files: wanted } = event.data ?? {};
  if (!Array.isArray(wanted) || wanted.length === 0) return;
  event.waitUntil(keepOnly(wanted));
});

async function keepOnly(wanted) {
  const files = await caches.open(KEPT);
  const names = new Set(wanted);
  const kept = new Set();
  for (const { url } of await files.keys()) {
    if (url.includes('/assets/') && !names.has(url)) await files.delete(url);
    else kept.add(url);
  }
  // One after another, so this never slows down the game's own pictures.
  for (const url of wanted) {
    if (kept.has(url)) continue;
    const fresh = await fetch(url).catch(() => null);
    if (!fresh) return;
    if (fresh.status === 200) await files.put(url, fresh).catch(() => {});
  }
}
