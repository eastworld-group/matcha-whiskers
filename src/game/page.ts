/** The little that lies around the canvas: the loading page, a note, and playing without a connection. */

const at = (id: string): HTMLElement | null => document.getElementById(id);

export function showProgress(share: number): void {
  const bar = at('bar');
  if (bar) bar.style.transform = `scaleX(${Math.max(0.03, share)})`;
}

/** Longest wait, in milliseconds, for lost files before the page simply starts over. */
const AGAIN_WITHIN = 8000;

/** Files the game cannot do without did not arrive, or arrived damaged. */
export function showFailure(files: readonly string[]): void {
  at('loading')?.classList.add('failed');
  at('again')?.addEventListener('click', () => {
    // 'reload' goes past every kept copy, which may be the damaged one.
    const again = Promise.allSettled(files.map((file) => fetch(file, { cache: 'reload' }).then((answer) => answer.blob())));
    void Promise.race([again, new Promise((done) => setTimeout(done, AGAIN_WITHIN))]).then(() => location.reload());
  }, { once: true });
}

export function hideLoading(): void {
  const page = at('loading');
  if (!page) return;
  page.style.opacity = '0';
  page.style.pointerEvents = 'none';
  setTimeout(() => page.remove(), 450);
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

/** A phone on its side shows only the picture that asks to turn it. The same rule is in `index.html`. */
const sideways = typeof matchMedia === 'function' ? matchMedia('(orientation: landscape) and (max-height: 430px)') : null;

/** Nobody can see the game right now, so its time stands still. */
export function isCovered(): boolean {
  return document.hidden || sideways?.matches === true;
}

/** Keeps the files of this version on the phone, so the game also opens on a train. */
export function keepOffline(files: readonly string[]): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  const own = [...document.querySelectorAll<HTMLScriptElement>('script[src]')].map(({ src }) => src);
  const urls = [...own, ...[...files, './icon-192.png', './manifest.webmanifest'].map((file) => new URL(file, document.baseURI).href)];
  navigator.serviceWorker
    .register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(({ active }) => active?.postMessage({ files: urls, script: own[0] }))
    .catch(() => undefined);
}
