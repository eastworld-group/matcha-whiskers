import { DAYS, PLACES } from '../config/content';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';
import { isHomeScreenApp, isTurned } from './page';
import { isNewer } from './save';
import { CODE_LIMIT, fromCode } from './saveCode';

type Phone = Pick<DaySnapshot, 'day' | 'stop' | 'coins' | 'record'> & Partial<Pick<DaySnapshot, 'screen' | 'tasting' | 'served' | 'ending'>>;
type Card = ReturnType<typeof card>;

/** A sibling of the game. Fingers never pass through the game's pointer listeners. */
function card(title: string, done: (game: object | null) => void) {
  const frame = document.getElementById('frame')!;
  const shade = document.createElement('div');
  shade.className = 'code-page';
  const panel = document.createElement('section');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', title);
  const heading = document.createElement('h2');
  heading.textContent = title;
  const field = document.createElement('textarea');
  field.setAttribute('aria-label', 'Save code');
  field.autocapitalize = 'off';
  field.autocomplete = 'off';
  field.spellcheck = false;
  field.setAttribute('autocorrect', 'off');
  field.rows = 2;
  const message = document.createElement('div');
  message.setAttribute('role', 'status');
  const actions = document.createElement('div');
  actions.className = 'code-actions';
  const back = document.createElement('button');
  const use = document.createElement('button');
  actions.append(back, use);
  const content = document.createElement('div');
  content.className = 'code-content';
  content.append(field, message);
  panel.append(heading, content, actions);
  shade.append(panel);
  frame.append(shade);

  // When the keyboard comes up, only part of the frame is in sight.
  const view = window.visualViewport;
  function fit(): void {
    if (!view) return;
    const turned = isTurned();
    const bounds = frame.getBoundingClientRect();
    const left = turned ? view.offsetTop - bounds.top : view.offsetLeft - bounds.left;
    const top = turned ? bounds.right - view.offsetLeft - view.width : view.offsetTop - bounds.top;
    shade.style.setProperty('--left', left + 'px');
    shade.style.setProperty('--top', top + 'px');
    shade.style.setProperty('--wide', (turned ? view.height : view.width) + 'px');
    shade.style.setProperty('--high', (turned ? view.width : view.height) + 'px');
  }
  fit();
  view?.addEventListener('resize', fit);
  view?.addEventListener('scroll', fit);
  window.addEventListener('resize', fit);

  // Back on the phone does the same as the button on the card.
  let pushed = false;
  try {
    history.pushState({ codePage: true }, '');
    pushed = true;
  } catch {
    // Some web views have no history.
  }
  /** `leaving`: the page is about to load again. Going back in the same moment could stop that. */
  function close(game: object | null = null, leaving = false): void {
    if (!shade.isConnected) return;
    window.removeEventListener('keydown', key);
    window.removeEventListener('popstate', previous);
    window.removeEventListener('resize', fit);
    view?.removeEventListener('resize', fit);
    view?.removeEventListener('scroll', fit);
    shade.remove();
    if (pushed && !leaving) history.back();
    done(game);
  }
  function previous(): void {
    pushed = false;
    close();
  }
  function key(event: KeyboardEvent): void {
    if (event.key === 'Escape' || event.key === 'BrowserBack') {
      event.preventDefault();
      close();
    }
  }
  window.addEventListener('keydown', key);
  window.addEventListener('popstate', previous);
  back.onclick = () => close();
  return { shade, heading, field, message, actions, use, back, close };
}

/** PointerInput calls us synchronously from pointerup. Keep the clipboard request in that tap. */
export function showCode(code: string, copied: () => void): void {
  const { field, message, use, back } = card('Save a copy', () => {});
  field.readOnly = true;
  field.value = code;
  back.textContent = 'Done';
  use.textContent = 'Copy';
  let saved = false;
  function success(): void {
    if (!saved) copied();
    saved = true;
    message.textContent = 'Copied! Now paste it in your notes or send it to yourself.';
    use.textContent = 'Copy again';
  }
  field.oncopy = (event) => {
    if (event.isTrusted && field.selectionStart === 0 && field.selectionEnd === code.length) success();
  };
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      if (!field.isConnected) return;
      field.focus();
      field.select();
      field.setSelectionRange(0, code.length);
      message.textContent = 'Hold the selected text and choose Copy. Then paste it in your notes.';
      return;
    }
    success();
  }
  use.onclick = copy;
  void copy();
}

const place = (stop: Phone['stop']) => PLACES[stop][0]!.toUpperCase() + PLACES[stop].slice(1);

/** All ways in have the same last step. The green button is what the player came for, and the old game stays at hand. */
function compare(dialog: Card, phone: Phone, game: object, restore = false): void {
  const { heading, field, message, actions, use, back, close } = dialog;
  const { day, coins = 0, best = {}, now, evening } = game as {
    day: number; coins?: number; best?: Record<number, number>; evening?: boolean; now?: { earned?: number; served?: number };
  };
  const stage = (during: boolean, served?: number, finished = false) => {
    if (!during) return finished ? ' · Evening' : ' · Before service';
    const guests = served !== undefined && Number.isSafeInteger(served) && served >= 0 ? `, ${served} ${served === 1 ? 'guest' : 'guests'} served` : '';
    return ` · In the middle of the day${guests}`;
  };
  const stop = DAYS.find((plan) => plan.day === day)?.stop;
  const say = (at: Phone['stop'] | undefined, on: number, purse: number, stars: Phone['record']) =>
    `${at ? place(at) + ' · ' : ''}Day ${on} · ${purse} coins · ${DAYS.reduce((sum, plan) => sum + (stars[plan.day] ?? 0), 0)} stars`;
  field.hidden = true;
  heading.textContent = restore ? 'Bring back this game?' : 'Load this copy?';
  message.textContent = `Your game now: ${say(phone.stop, phone.day, phone.coins, phone.record)}`
    + stage(phone.screen === 'service' && !phone.tasting, phone.served, phone.screen === 'dayEnd' || phone.ending) + '\n'
    + `${restore ? 'Before' : 'This copy'}: ${say(stop, day, coins + (now?.earned ?? 0), best)}`
    + stage(!!now, now?.served, evening) + '\n'
    + 'You can still go back to the other one later.';
  back.textContent = 'No, go back';
  use.textContent = 'Yes, load it';
  actions.append(back, use);
  // The second half of a double tap on Paste must not answer this.
  const since = performance.now();
  use.onclick = () => {
    if (performance.now() - since >= TUNING.save.answerAfterMs) close(game, true);
  };
  use.focus();
}

export function askRestore(phone: Phone, before: object): Promise<object | null> {
  return new Promise((resolve) => compare(card('Bring back a game', resolve), phone, before, true));
}

const INCOMPLETE = 'We couldn’t read that code. Please copy all of it.';
const WRONG_FILE = 'We couldn’t read this file. Choose your Matcha Whiskers text file, or paste your code.';
const NEWER = 'This copy comes from a newer version. Close the game, open it again with a connection, and load it then.';
const OTHER_GAME = 'Played in Safari? That game is kept there. Tap Save in Safari, copy the code and paste it here.';

/** One card for both ways in, so whoever is stuck with one finds the other right there. */
function loadCard(phone: Phone, resolve: (game: object | null) => void) {
  const dialog = card('Load a copy', resolve);
  const { shade, field, message, actions, use, back } = dialog;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.txt,text/plain';
  input.className = 'code-file';
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');
  // It has to be part of the page: an iPhone may forget a loose one while the player looks for the file.
  shade.append(input);
  const choose = document.createElement('button');
  choose.textContent = 'Choose file';
  choose.onclick = pick;
  actions.append(back, choose, use);
  field.placeholder = 'Paste your code here';
  back.textContent = 'Back';
  use.textContent = 'Paste';
  if (isHomeScreenApp()) message.textContent = OTHER_GAME;

  const asked = () => !field.isConnected || field.hidden;
  function found(game: object): void {
    // This version would only hide it.
    if (isNewer(game)) {
      message.textContent = NEWER;
      return;
    }
    choose.remove();
    compare(dialog, phone, game);
  }
  function pick(): void {
    try {
      input.click();
    } catch {
      message.textContent = 'This browser can’t open files. Paste your code instead.';
    }
  }
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    const game = await readFile(file).catch(() => null);
    input.value = '';
    if (asked()) return;
    if (game) found(game);
    else message.textContent = WRONG_FILE;
  };
  field.oninput = () => {
    message.textContent = '';
    use.textContent = field.value.trim() ? 'Check code' : 'Paste';
    const game = fromCode(field.value);
    if (game) found(game);
  };
  use.onclick = async () => {
    if (!field.value.trim()) {
      // An iPhone first shows a small sign of its own and waits for a tap on it.
      message.textContent = 'If a small “Paste” appears, tap it.';
      try {
        const text = await navigator.clipboard.readText();
        if (asked()) return;
        if (!field.value.trim()) field.value = text;
      } catch {
        // The system Paste menu still works without clipboard permission.
      }
      if (asked()) return;
      if (!field.value.trim()) {
        message.textContent = 'Hold the empty box and choose Paste.';
        field.focus();
        return;
      }
    }
    const game = fromCode(field.value);
    if (game) return found(game);
    message.textContent = INCOMPLETE;
    field.focus();
    field.select();
    use.textContent = 'Check code';
  };
  return { ...dialog, pick };
}

export function askCode(phone: Phone): Promise<object | null> {
  return new Promise((resolve) => loadCard(phone, resolve).use.focus());
}

/** Starts the picker in the original tap. When the phone does not open it, the card has a real button for it. */
export function openFile(phone: Phone): Promise<object | null> {
  return new Promise((resolve) => loadCard(phone, resolve).pick());
}

function download(file: File): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 0);
}

function cancelled(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';
}

/** A cancelled share must never turn into a download or a copy reminder reset. */
export async function saveFile(code: string, day: number): Promise<boolean> {
  const file = new File(['Open this file in Matcha Whiskers to load your game.\n', code, '\n'],
    `matcha-whiskers-day-${day}.txt`, { type: 'text/plain' });
  const data = { files: [file] };
  let share = false;
  try {
    share = !!navigator.share && !!navigator.canShare?.(data);
    if (navigator.userActivation?.isActive !== false) {
      if (share) await navigator.share(data);
      else download(file);
      return true;
    }
  } catch (error) {
    if (cancelled(error)) return false;
    share = false;
  }
  // Some web views only allow a file action from a real button.
  return new Promise((resolve) => {
    const { field, message, use, back, close } = card('Save as file', (result) => resolve(!!result));
    field.hidden = true;
    back.textContent = 'Back';
    message.textContent = 'Keep this file somewhere safe.';
    use.textContent = share ? 'Save as file' : 'Download';
    use.onclick = async () => {
      try {
        if (share) await navigator.share(data);
        else download(file);
        close(file);
      } catch (error) {
        if (cancelled(error)) return close();
        if (share) {
          share = false;
          use.textContent = 'Download';
        } else message.textContent = 'This browser can’t save a file. Try Copy save code instead.';
      }
    };
  });
}

export async function readFile(file: File): Promise<object | null> {
  return file.size > CODE_LIMIT ? null : fromCode(await file.text());
}
