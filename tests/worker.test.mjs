import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const HOME = 'https://play.test/game/';
const page = (script) => `<script src="./assets/${script}"></script>`;

/** The real worker in a small world: `net` is what the server has, `kept` what the phone has. */
function start({ net, windows = 1, broken = false }) {
  const kept = new Map();
  const on = {};
  const asked = [];
  const url = (key) => (typeof key === 'string' ? key : key.url);
  const cache = {
    match: async (key) => kept.get(url(key))?.clone(),
    put: async (key, answer) => void kept.set(url(key), answer),
    delete: async (key) => kept.delete(url(key)),
    keys: async () => [...kept.keys()].map((one) => ({ url: one })),
  };
  const self = {
    registration: { scope: HOME }, location: new URL(HOME), skipWaiting: () => {},
    clients: { claim: async () => {}, matchAll: async () => Array(windows).fill({}) },
    addEventListener: (name, run) => (on[name] = run),
  };
  const caches = { open: async () => { if (broken) throw new Error('refused'); return cache; } };
  const fetch = async (request) => {
    asked.push(url(request));
    const body = net.get(url(request));
    if (net.offline) throw new TypeError('offline');
    return new Response(body ?? '', { status: body === undefined ? 404 : 200 });
  };
  new Function('self', 'caches', 'fetch', readFileSync('public/sw.js', 'utf8'))(self, caches, fetch);
  const get = async (path, more = {}) => {
    let answer;
    on.fetch({ request: { url: HOME + path, method: 'GET', cache: 'default', ...more }, respondWith: (one) => (answer = one) });
    return (await answer).text();
  };
  const tell = async (script, names) => {
    let done;
    on.message({ data: { script: `${HOME}assets/${script}`, files: [script, ...names].map((name) => `${HOME}assets/${name}`) }, waitUntil: (one) => (done = one) });
    await done;
  };
  return { kept, asked, get, tell };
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
  const { kept, tell } = start({ net, windows: 2 });
  await tell('a.js', ['cat.webp']);
  net.set(HOME, page('b.js'));
  net.set(`${HOME}assets/b.js`, 'B');
  await tell('b.js', []);
  expect(kept.has(`${HOME}assets/cat.webp`)).toBe(true);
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

it('still plays online when the browser keeps nothing', async () => {
  const { get } = start({ net: first(), broken: true });
  expect(await get('')).toBe(page('a.js'));
  expect(await get('assets/cat.webp')).toBe('cat');
});
