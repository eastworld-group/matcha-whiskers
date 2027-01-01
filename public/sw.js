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

/** Some connections answer with a page of their own in place of game files. That one must never be kept. */
const isRight = ({ status, headers }) => status === 200 && !/html/i.test(headers?.get('content-type') ?? '');
const src = (script) => new URL(script, self.registration.scope).href;

async function keptFirst(request) {
  const files = await open();
  // 'reload' is how the page asks for a picture again that arrived damaged.
  const reload = request.cache === 'reload';
  const kept = !reload && await find(files, request.url);
  if (kept && isRight(kept)) return kept;
  const fresh = await fetch(request);
  if (isRight(fresh) && files) {
    // A failed download leaves a usable copy intact. Once repaired, never serve the damaged one again.
    if (reload) await files.put(request.url, fresh.clone()).catch(() => files.delete(request.url).catch(() => {}));
    else await keep(files, request.url, fresh.clone());
  }
  return fresh;
}

async function networkFirst(request, key) {
  const { scope } = self.registration;
  const kept = async () => find(await open(), key);
  try {
    const fresh = await fetch(request);
    if (key !== scope) return fresh;
    // A page is only as good as its script. While a new version is still on its way to the server, the kept one plays.
    if (fresh.status === 200 && (await hasScript(await fresh.clone().text()))) return fresh;
    return (await kept()) ?? fresh;
  } catch (error) {
    const page = await kept();
    if (page) return page;
    throw error;
  }
}

async function hasScript(html) {
  const [script] = html.match(/assets\/[^"]+\.js/) ?? [];
  if (!script) return false;
  const answer = await keptFirst(new Request(src(script))).catch(() => null);
  return !!answer && isRight(answer);
}

// The page sends the files of its version: `script` is what makes it this version and no other.
let work = Promise.resolve();
self.addEventListener('message', (event) => {
  const { files: wanted, optional = [], script } = event.data ?? {};
  if (!Array.isArray(wanted) || !script) return;
  const progress = count => event.ports?.[0]?.postMessage(count);
  work = work.then(() => keepVersion(wanted, script, event.source?.id, optional, progress))
    .then(ok => progress(ok ? wanted.length : -1), () => progress(-1));
  event.waitUntil(work);
});

// A download that hangs must not hold up the next version.
const ask = (url, more) => fetch(url, { ...more, signal: AbortSignal.timeout(30000) });

/** Removes everything but `names`, unless another open tab may still need the files of its own version. */
async function tidy(files, names, asker) {
  const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (open.some(({ id }) => id !== asker)) return;
  const stays = new Set(names);
  for (const { url } of await files.keys()) if (!stays.has(url)) await files.delete(url);
}

// The kept page carries the list of its files, so the two can never disagree.
const LIST = /<!--files (.*)-->$/;

async function keepVersion(wanted, script, asker, optional, progress) {
  const files = await open();
  if (!files) return;
  const { scope } = self.registration;
  // An old tab may still be open after an update. Its version is not the one to keep.
  const page = await ask(scope, { cache: 'no-store' }).catch(() => null);
  if (!page) {
    // Offline boot. Only report ready if this exact version and every requested file are present.
    const kept = await files.match(scope).then(answer => answer?.text());
    const manifest = kept?.match(LIST)?.[1];
    if (!manifest || !kept.includes(script.split('/').pop())) return false;
    const ready = new Set(JSON.parse(manifest));
    const available = new Set((await files.keys()).map(key => key.url));
    return wanted.every(url => ready.has(url) && available.has(url));
  }
  const html = await page.text();
  if (page.status !== 200 || !html.includes(script.split('/').pop())) return;
  // What an interrupted update left behind would only take up room.
  const before = await files.match(scope).then((kept) => kept?.text());
  const list = before?.match(LIST)?.[1];
  if (list || !before) await tidy(files, [...JSON.parse(list ?? '[]'), ...wanted, ...optional, scope], asker);
  // Limit background traffic and wait for outstanding writes even when one download fails.
  let next = 0, done = 0, failed = false;
  async function download() {
    try {
      while (!failed && next < wanted.length) {
        const url = wanted[next++];
        const there = url.includes('/assets/') && (await files.match(url));
        if (!there || !isRight(there)) {
          const fresh = await ask(url, { priority: 'low' });
          if (!isRight(fresh)) { failed = true; return; }
          await files.put(url, fresh);
        }
        if (++done % 20 === 0 && done < wanted.length) progress(done);
      }
    } catch { failed = true; }
  }
  await Promise.all([download(), download(), download()]);
  if (failed) return;
  await files.put(scope, new Response(`${html}<!--files ${JSON.stringify(wanted)}-->`, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  await tidy(files, [...wanted, ...optional, scope], asker);
  return true;
}
