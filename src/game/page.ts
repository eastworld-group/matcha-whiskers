/** The little that lies around the canvas: the loading page, a note, and playing without a connection. */

const at = (id: string): HTMLElement | null => document.getElementById(id);

export function showProgress(share: number): void {
  at('track')?.setAttribute('aria-valuenow', String(Math.round(share * 100)));
  const bar = at('bar');
  if (bar) bar.style.transform = `scaleX(${Math.max(0.03, share)})`;
}

/** Longest wait, in milliseconds, for lost files before the page simply starts over. */
const AGAIN_WITHIN = 8000;

/** Files the game cannot do without did not arrive, or arrived damaged. */
export function showFailure(files: readonly string[], retry?: () => void): void {
  at('loading')?.classList.add('failed');
  at('again')?.addEventListener('click', () => {
    // 'reload' goes past every kept copy, which may be the damaged one.
    const again = Promise.allSettled(files.map((file) => fetch(file, { cache: 'reload' }).then((answer) => answer.blob())));
    void Promise.race([again, new Promise((done) => setTimeout(done, AGAIN_WITHIN))]).then(() => {
      if (!retry) return location.reload();
      showLoading();
      retry();
    });
  }, { once: true });
}

export function showLoading(): void {
  const page = at('loading');
  if (!page) return;
  page.classList.remove('failed');
  page.style.opacity = '1';
  page.style.pointerEvents = 'auto';
  page.removeAttribute('inert');
  showProgress(0);
}

export function hideLoading(): void {
  const page = at('loading');
  if (!page) return;
  page.style.opacity = '0';
  page.style.pointerEvents = 'none';
  page.setAttribute('inert', '');
}

let noteTimer = 0;

/** A few words at the bottom of the screen that go away by themselves. */
export function showNote(text: string, seconds: number): void {
  const note = at('note');
  if (!note) return;
  note.textContent = text;
  note.classList.add('shown');
  clearTimeout(noteTimer);
  noteTimer = window.setTimeout(() => note.classList.remove('shown'), seconds * 1000);
}

let savedTimer = 0;

/** A small leaf in the corner of the eye: the game is safe. It lies where nothing has to be tapped. */
export const showSaved = (place: string): void => showSign(`Saved · ${place}`, 1.8);

export function showSign(text: string, seconds: number): void {
  const sign = at('saved');
  if (!sign) return;
  const words = sign.querySelector('span');
  if (words) words.textContent = text;
  sign.classList.add('shown');
  clearTimeout(savedTimer);
  savedTimer = window.setTimeout(hideSign, seconds * 1000);
}

export function hideSign(): void {
  at('saved')?.classList.remove('shown');
}

/** The game is wider than high. On an upright screen `index.html` turns everything a quarter to the right, by the same rule. */
const upright = typeof matchMedia === 'function' ? matchMedia('(orientation: portrait)') : null;

export const isTurned = (): boolean => upright?.matches === true;

/** Opened from the home screen of an iPhone or iPad. It keeps its own save there, apart from the one in Safari. */
export const isHomeScreenApp = (): boolean => (navigator as { standalone?: boolean }).standalone === true;

/** Where a finger on the screen is in the game. */
export function toGame(x: number, y: number): readonly [number, number] {
  return isTurned() ? [y, window.innerWidth - x] : [x, y];
}

/** Nobody can see the game right now, so its time stands still. */
export function isCovered(): boolean {
  return document.hidden;
}

/** Asks the browser not to clear away the save when it needs room. It may say no, and nobody has to know. */
export function keepSave(): void {
  void navigator.storage?.persist?.().catch(() => undefined);
}

let offline = '';
let current: MessagePort | undefined;
let workerChanged: (() => void) | undefined;
let retryOffline: (() => void) | undefined;
export const offlineStatus = (): string => offline;

/** Keeps the files of this version on the phone, so the game also opens on a train. */
export function keepOffline({ files, optional }: { files: readonly string[]; optional: readonly string[] }): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  const own = [...document.querySelectorAll<HTMLScriptElement>('script[src]')].map(({ src }) => src);
  const urls = [...own, ...[...files, './icon-192.png', './manifest.webmanifest'].map((file) => new URL(file, document.baseURI).href)];
  if (retryOffline) window.removeEventListener('online', retryOffline);
  if (workerChanged) navigator.serviceWorker.removeEventListener('controllerchange', workerChanged);
  current?.close();
  const channel = new MessageChannel();
  current = channel.port1;
  const paused = () => {
    if (current !== channel.port1) return;
    offline = 'Offline download paused';
    current.close();
    retryOffline = () => keepOffline({ files, optional });
    window.addEventListener('online', retryOffline, { once: true });
  };
  channel.port1.onmessage = ({ data }) => {
    if (current !== channel.port1) return;
    if (data < 0) return paused();
    if (data < urls.length) {
      offline = `Saving for offline play · ${Math.floor(100 * data / urls.length)}%`;
      return;
    }
    offline = 'Current stop ready offline';
    current.close();
  };
  offline = 'Preparing offline play…';
  navigator.serviceWorker
    .register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(({ active }) => {
      if (current !== channel.port1) return;
      if (!active) return paused();
      // On an upgrade the old worker may still control this tab and cannot report progress.
      workerChanged = () => {
        if (navigator.serviceWorker.controller !== active) keepOffline({ files, optional });
      };
      navigator.serviceWorker.addEventListener('controllerchange', workerChanged);
      active.postMessage({ files: urls, optional: optional.map(file => new URL(file, document.baseURI).href), script: own[0] }, [channel.port2]);
    })
    .catch(paused);
}
