import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { PICTURE_FILES, offlinePictures, fileOf } from '../src/view/pictures';
import { ART, UJI_ART } from '../src/config/art';

const HOME = 'https://play.test/game/';
const page = (script) => `<script src="./assets/${script}"></script>`;

/** The real worker in a small world: `net` is what the server has, `kept` what the phone has. */
function start({ net, windows = 1, broken = false }) {
  const kept = new Map();
  const on = {};
  const open = Array.from({ length: windows }, (_, id) => ({ id }));
  const asked = [];
  const url = (key) => (typeof key === 'string' ? key : (key.url ?? key.href));
  const cache = {
    match: async (key) => kept.get(url(key))?.clone(),
    put: async (key, answer) => void kept.set(url(key), answer),
    delete: async (key) => kept.delete(url(key)),
    keys: async () => [...kept.keys()].map((one) => ({ url: one })),
  };
  const self = {
    registration: { scope: HOME }, location: new URL(HOME), skipWaiting: () => {},
    clients: { claim: async () => {}, matchAll: async () => open },
    addEventListener: (name, run) => (on[name] = run),
  };
  const caches = { open: async () => { if (broken) throw new Error('refused'); return cache; } };
  const fetch = async (request) => {
    asked.push(url(request));
    const body = net.get(url(request));
    if (net.offline) throw new TypeError('offline');
    return new Response(body ?? '', { status: body === undefined ? 404 : 200, headers: body?.startsWith('<html>') ? { 'Content-Type': 'text/html' } : {} });
  };
  new Function('self', 'caches', 'fetch', readFileSync('public/sw.js', 'utf8'))(self, caches, fetch);
  const get = async (path, more = {}) => {
    let answer;
    on.fetch({ request: { url: HOME + path, method: 'GET', cache: 'default', ...more }, respondWith: (one) => (answer = one) });
    return (await answer).text().then((text) => text.replace(/<!--files.*-->$/, ''));
  };
  const tell = async (script, names, id = 0, optional = []) => {
    let done;
    const reports = [];
    on.message({ ports: [{ postMessage: n => reports.push(n) }], source: { id }, data: { optional, script: `${HOME}assets/${script}`, files: [script, ...names].map((name) => `${HOME}assets/${name}`) }, waitUntil: (one) => (done = one) });
    await done;
    return reports;
  };
  return { kept, asked, get, tell, open, cache };
}
const server = (files) => new Map(Object.entries(files).map(([name, body]) => [HOME + name, body]));
const first = () => server({ '': page('a.js'), 'assets/a.js': 'A', 'assets/cat.webp': 'cat', 'licenses.txt': 'words' });

it('opens without a connection after the first visit', async () => {
  const net = first();
  const { get, tell } = start({ net });
  await tell('a.js', ['cat.webp']);
  await get('licenses.txt');
  net.offline = true;
  expect(await get('')).toBe(page('a.js'));
  expect(await get('index.html')).toBe(page('a.js'));
  expect(await get('assets/cat.webp')).toBe('cat');
});

it('keeps the last complete version when an update is interrupted', async () => {
  const net = first();
  const { get, tell } = start({ net });
  await tell('a.js', ['cat.webp']);
  net.set(HOME, page('b.js'));
  net.set(`${HOME}assets/b.js`, 'B');
  expect(await get('')).toBe(page('b.js'));
  await tell('b.js', ['dog.webp']); // not on the server yet
  net.offline = true;
  expect(await get('')).toBe(page('a.js'));
  expect(await get('assets/a.js')).toBe('A');
});

it('moves on to a complete new version, and never back for an old tab', async () => {
  const net = first();
  const { kept, tell } = start({ net });
  await tell('a.js', ['cat.webp']);
  net.set(HOME, page('b.js'));
  net.set(`${HOME}assets/b.js`, 'B');
  await tell('b.js', []);
  await tell('a.js', ['cat.webp']);
  expect([...kept.keys()].sort()).toEqual([HOME, `${HOME}assets/b.js`]);
});

it('leaves the files of another open tab alone', async () => {
  const net = first();
  const { kept, tell, open } = start({ net, windows: 2 });
  await tell('a.js', ['cat.webp']);
  net.set(HOME, page('b.js'));
  net.set(`${HOME}assets/b.js`, 'B');
  await tell('b.js', []);
  expect(kept.has(`${HOME}assets/cat.webp`)).toBe(true);
  // The new tab may even be gone before its message is worked on.
  open.pop();
  await tell('b.js', [], 1);
  expect(kept.has(`${HOME}assets/cat.webp`)).toBe(true);
});

it('clears away what an interrupted update left, but not the complete version', async () => {
  const net = first();
  const { kept, tell } = start({ net });
  await tell('a.js', ['cat.webp']);
  net.set(HOME, page('b.js'));
  net.set(`${HOME}assets/b.js`, 'B');
  await tell('b.js', ['missing.webp']);
  expect(kept.has(`${HOME}assets/b.js`)).toBe(true);
  net.set(HOME, page('c.js'));
  await tell('c.js', ['missing.webp']);
  expect([...kept.keys()].sort()).toEqual([HOME, `${HOME}assets/a.js`, `${HOME}assets/cat.webp`]);
});

it('goes past a damaged copy when asked to', async () => {
  const net = first();
  const { get } = start({ net });
  net.set(`${HOME}assets/cat.webp`, 'damaged');
  await get('assets/cat.webp');
  net.set(`${HOME}assets/cat.webp`, 'cat');
  expect(await get('assets/cat.webp')).toBe('damaged');
  expect(await get('assets/cat.webp', { cache: 'reload' })).toBe('cat');
  expect(await get('assets/cat.webp')).toBe('cat');
});

it('does not hold on to a damaged copy when there is no room for a new one', async () => {
  const net = first();
  const { get, cache } = start({ net });
  net.set(`${HOME}assets/cat.webp`, 'damaged');
  await get('assets/cat.webp');
  cache.put = async () => { throw new Error('full'); };
  net.set(`${HOME}assets/cat.webp`, 'cat');
  await get('assets/cat.webp', { cache: 'reload' });
  expect(await get('assets/cat.webp')).toBe('cat');
});

it('plays the kept version while a new one is still on its way to the server', async () => {
  const net = first();
  const { get, tell } = start({ net });
  await tell('a.js', ['cat.webp']);
  net.set(HOME, page('b.js'));
  expect(await get('')).toBe(page('a.js'));
  net.set(`${HOME}assets/b.js`, 'B');
  expect(await get('')).toBe(page('b.js'));
  net.delete(HOME);
  expect(await get('')).toBe(page('a.js'));
});

it('still starts offline when the phone was full at the very end of an update', async () => {
  const net = first();
  const { get, tell, cache } = start({ net });
  await tell('a.js', ['cat.webp']);
  const { put } = cache;
  cache.put = async (key, answer) => {
    if (key === HOME) throw new Error('full');
    return put(key, answer);
  };
  net.set(HOME, page('b.js'));
  net.set(`${HOME}assets/b.js`, 'B');
  await tell('b.js', []);
  net.set(HOME, page('c.js'));
  await tell('c.js', ['missing.webp']);
  net.offline = true;
  expect(await get('')).toBe(page('a.js'));
  expect(await get('assets/a.js')).toBe('A');
  expect(await get('assets/cat.webp')).toBe('cat');
});

it('still plays online when the browser keeps nothing', async () => {
  const { get } = start({ net: first(), broken: true });
  expect(await get('')).toBe(page('a.js'));
  expect(await get('assets/cat.webp')).toBe('cat');
});

it('caches the entire picture manifest, including cast and scenes never opened online', async () => {
  const net = first();
  const names = PICTURE_FILES.map((url) => url.split('/').at(-1));
  // Pictures for a later chapter may wait in the folder. The phone only keeps what the game can show.
  const files = readdirSync('assets/web');
  expect(names.filter((name) => !files.includes(name))).toEqual([]);
  expect(names).toHaveLength(Object.keys(ART).length);
  for (const name of names) net.set(HOME + 'assets/' + name, name);
  const { get, tell } = start({ net });
  await tell('a.js', names);
  net.offline = true;
  expect(await get('')).toBe(page('a.js'));
  for (const name of names) expect(await get('assets/' + name)).toBe(name);
});


it('defers Uji until Sendai and keeps watched layers without requesting any for offline installation', async () => {
  const firstDay = offlinePictures(1), sendai = offlinePictures(63);
  for (const name of Object.keys(UJI_ART)) {
    expect(firstDay.files).not.toContain(fileOf(name));
    expect(sendai.files).toContain(fileOf(name));
  }
  for (const name of Object.keys(ART).filter(key => key.startsWith('end-'))) {
    expect(sendai.optional).toContain(fileOf(name));
    expect(firstDay.files).not.toContain(fileOf(name));
    expect(sendai.files).not.toContain(fileOf(name));
  }
  const net = first(), layer = 'assets/end-sky.webp';
  net.set(HOME+layer,'sky');
  const { get, tell, asked } = start({ net });
  await tell('a.js', ['cat.webp'], 0, [HOME+layer]);
  expect(asked).not.toContain(HOME+layer);
  expect(await get(layer)).toBe('sky');
  await tell('a.js', ['cat.webp'], 0, [HOME+layer]);
  net.offline = true;
  expect(await get(layer)).toBe('sky');
});

it('keeps the previous offline game when new artwork arrives as HTML', async () => {
  const net = first();
  const { tell, get, kept } = start({ net });
  await tell('a.js', ['cat.webp']);
  net.set(HOME, page('b.js'));
  net.set(HOME + 'assets/b.js', 'B');
  net.set(HOME + 'assets/dog.webp', '<html>sign in</html>');
  await tell('b.js', ['dog.webp']);
  expect(kept.has(HOME + 'assets/dog.webp')).toBe(false);
  net.offline = true;
  expect(await get('')).toBe(page('a.js'));
});

it('reports completion only when the offline page and all required files are kept', async () => {
  const net = first();
  const { tell, kept } = start({ net });
  const files = Array.from({ length: 40 }, (_, i) => i + '.webp');
  for (const file of files) net.set(HOME + 'assets/' + file, 'picture');
  expect((await tell('a.js', [...files, 'lost.webp'])).at(-1)).toBe(-1);
  expect(kept.has(HOME)).toBe(false);
  expect(await tell('a.js', files)).toEqual([20, 40, 41]);
  expect(kept.has(HOME)).toBe(true);
});

it('keeps working files across a failed reload and checks the whole offline manifest on restart', async () => {
  const net = first();
  const { get, tell, kept } = start({ net });
  await tell('a.js', ['cat.webp']);
  net.offline = true;
  await expect(get('assets/a.js', { cache: 'reload' })).rejects.toThrow('offline');
  expect(await get('assets/a.js')).toBe('A');
  expect(await tell('a.js', ['cat.webp'])).toEqual([2]);
  expect(await tell('b.js', ['cat.webp'])).toEqual([-1]);
  kept.delete(HOME + 'assets/cat.webp');
  expect(await tell('a.js', ['cat.webp'])).toEqual([-1]);
});

it('preserves practice mode when recovering without JavaScript', () => {
  const href = readFileSync('index.html','utf8').match(/id="reload" href="([^"]*)"/)[1];
  expect(new URL(href, HOME + '?new').search).toBe('?new');
});
