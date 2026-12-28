// Lets the game open without a connection.
// The page itself always comes from the network, so a new version shows at once. The kept page changes only when
// every file of that version is here too, so an interrupted update leaves the last complete version in place.
// Files in assets/ have their content in their name and never change, so a kept copy is always right.
const KEPT = 'matcha-whiskers-files';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, href, pathname } = new URL(request.url);
  const { scope } = self.registration;
  if (request.method !== 'GET' || origin !== self.location.origin || !href.startsWith(scope)) return;
  if (pathname.includes('/assets/')) return event.respondWith(keptFirst(request));
  const isPage = pathname === new URL(scope).pathname || pathname === new URL('index.html', scope).pathname;
  event.respondWith(networkFirst(request, isPage ? scope : href));
});

// A browser may refuse to keep anything. Then the game simply needs its connection.
const open = () => caches.open(KEPT).catch(() => null);
const find = (files, key) => (files ? files.match(key).catch(() => undefined) : undefined);
const keep = (files, key, answer) => (files ? files.put(key, answer).catch(() => {}) : undefined);

async function keptFirst(request) {
  const files = await open();
  // 'reload' is how the page asks for a picture again that arrived damaged.
  const kept = request.cache === 'reload' ? undefined : await find(files, request.url);
  if (kept) return kept;
  const fresh = await fetch(request);
  if (fresh.status === 200) await keep(files, request.url, fresh.clone());
  return fresh;
}

async function networkFirst(request, key) {
  try {
    return await fetch(request);
  } catch (error) {
    const kept = await find(await open(), key);
    if (kept) return kept;
    throw error;
  }
}

// The page sends the files of its version: `script` is what makes it this version and no other.
let work = Promise.resolve();
self.addEventListener('message', (event) => {
  const { files: wanted, script } = event.data ?? {};
  if (!Array.isArray(wanted) || !script) return;
  work = work.then(() => keepVersion(wanted, script)).catch(() => {});
  event.waitUntil(work);
});

async function keepVersion(wanted, script) {
  const files = await open();
  if (!files) return;
  const { scope } = self.registration;
  // An old tab may still be open after an update. Its version is not the one to keep.
  const page = await fetch(scope, { cache: 'no-store' });
  if (page.status !== 200 || !(await page.clone().text()).includes(script.split('/').pop())) return;
  // One after another, so this never slows down the game's own pictures.
  for (const url of wanted) {
    if (url.includes('/assets/') && (await files.match(url))) continue;
    const fresh = await fetch(url);
    if (fresh.status !== 200) return;
    await files.put(url, fresh);
  }
  await files.put(scope, page);
  // Another open tab may still need the files of its own version.
  if ((await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).length > 1) return;
  const names = new Set([...wanted, scope]);
  for (const { url } of await files.keys()) if (!names.has(url)) await files.delete(url);
}
