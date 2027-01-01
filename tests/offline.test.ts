import { expect, it } from 'vitest';
import script from '../public/sw.js?raw';

/** Plays `public/sw.js` with a small network and store of its own. */
function worker() {
  const scope = 'https://game.test/tea/';
  const heard = new Map<string, (event: object) => void>();
  const saved = new Map<string, Response>();
  const net = new Map<string, Response>();
  const files = {
    match: async (name: string) => saved.get(name)?.clone(),
    put: async (name: string, answer: Response) => void saved.set(name, answer),
    delete: async (name: string) => saved.delete(name),
  };
  const self = { registration: { scope }, location: new URL(scope), addEventListener: (name: string, listener: (event: object) => void) => heard.set(name, listener) };
  const answer = async (asked: Request | string) => {
    const found = net.get(typeof asked === 'string' ? asked : asked.url);
    if (!found) throw new Error('offline');
    return found.clone();
  };
  new Function('self', 'caches', 'fetch', script)(self, { open: async () => files }, answer);
  const get = (file = '') => new Promise<Response>((resolve) => heard.get('fetch')!({ request: new Request(scope + file), respondWith: resolve }));
  return { scope, saved, net, get };
}
const page = (script: string) => new Response(`<script type="module" src="./assets/${script}.js"></script>`, { headers: { 'Content-Type': 'text/html' } });
const code = (text: string) => new Response(text, { headers: { 'Content-Type': 'text/javascript' } });

it('plays the kept version when a script arrives as a page, and the new one as soon as it is really there', async () => {
  const { scope, saved, net, get } = worker();
  saved.set(scope, page('old')).set(`${scope}assets/old.js`, code('old'));
  net.set(scope, page('new'));
  expect(await (await get()).text()).toContain('old.js');
  net.set(`${scope}assets/new.js`, page('sign in'));
  expect(await (await get()).text()).toContain('old.js');
  net.set(`${scope}assets/new.js`, code('new'));
  expect(await (await get()).text()).toContain('new.js');
  expect(await (await get('assets/new.js')).text()).toBe('new');
});

it('throws away a page that was kept as a script by an earlier version', async () => {
  const { scope, saved, net, get } = worker();
  saved.set(`${scope}assets/new.js`, page('wrong'));
  net.set(`${scope}assets/new.js`, code('new'));
  expect(await (await get('assets/new.js')).text()).toBe('new');
  expect(await saved.get(`${scope}assets/new.js`)!.clone().text()).toBe('new');
});

it('opens the saved game when a hotspot returns a sign-in page instead of the game', async () => {
  const { scope, saved, net, get } = worker();
  saved.set(scope, page('old'));
  net.set(scope, new Response('<html>Sign in first</html>', { headers: { 'Content-Type': 'text/html' } }));
  expect(await (await get()).text()).toContain('old.js');
});

it('does not cache an HTML login screen as artwork and repairs old copies', async () => {
  const { scope, saved, net, get } = worker();
  const key = scope + 'assets/cat.webp';
  net.set(key, page('sign in'));
  await get('assets/cat.webp');
  expect(saved.has(key)).toBe(false);
  saved.set(key, page('sign in'));
  net.set(key, new Response('cat', { headers: { 'Content-Type': 'image/webp' } }));
  expect(await (await get('assets/cat.webp')).text()).toBe('cat');
  expect(await saved.get(key)!.clone().text()).toBe('cat');
});
