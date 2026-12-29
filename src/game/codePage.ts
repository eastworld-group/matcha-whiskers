import { DAYS, PLACES } from '../config/content';
import type { DaySnapshot } from '../shared/types';
import { isTurned } from './page';
import { CODE_LIMIT, fromCode } from './saveCode';

type Phone = Pick<DaySnapshot, 'day' | 'stop' | 'coins' | 'record'>;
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
  function close(game: object | null = null): void {
    if (!shade.isConnected) return;
    window.removeEventListener('keydown', key);
    window.removeEventListener('popstate', previous);
    window.removeEventListener('resize', fit);
    view?.removeEventListener('resize', fit);
    view?.removeEventListener('scroll', fit);
    shade.remove();
    if (pushed) history.back();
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
  return { heading, field, message, actions, use, back, close };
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

/** All three ways in have the same last step. Only the left button can replace a game. */
function compare(dialog: Card, phone: Phone, game: object, restore = false): void {
  const { heading, field, message, actions, use, back, close } = dialog;
  const { day, coins = 0, best = {}, now } = game as { day: number; coins?: number; best?: Record<number, number>; now?: { earned?: number } };
  const stop = DAYS.find((plan) => plan.day === day)?.stop;
  const say = (at: Phone['stop'] | undefined, on: number, purse: number, stars: Phone['record']) =>
    `${at ? place(at) + ' · ' : ''}Day ${on} · ${purse} coins · ${DAYS.reduce((sum, plan) => sum + (stars[plan.day] ?? 0), 0)} stars`;
  field.hidden = true;
  heading.textContent = restore ? 'Bring back this game?' : 'Load this copy?';
  message.textContent = `On this phone: ${say(phone.stop, phone.day, phone.coins, phone.record)}\n`
    + `${restore ? 'Before' : 'This copy'}: ${say(stop, day, coins + (now?.earned ?? 0), best)}\n`
    + 'You can bring back the game on this phone later.';
  back.textContent = 'No, go back';
  use.textContent = 'Yes, load it';
  // Keep the safe answer under the finger that just tapped Paste.
  actions.append(back);
  use.onclick = () => close(game);
  back.focus();
}

export function askRestore(phone: Phone, before: object): Promise<object | null> {
  return new Promise((resolve) => compare(card('Bring back a game', resolve), phone, before, true));
}

const INCOMPLETE = 'We couldn’t read that code. Please copy all of it.';

export function askCode(phone: Phone): Promise<object | null> {
  return new Promise((resolve) => {
    const dialog = card('Load a copy', resolve);
    const { field, message, use, back } = dialog;
    field.placeholder = 'Paste your code here';
    back.textContent = 'Back';
    use.textContent = 'Paste';
    field.oninput = () => {
      message.textContent = '';
      use.textContent = field.value.trim() ? 'Check code' : 'Paste';
    };
    use.onclick = async () => {
      if (!field.value.trim()) {
        try {
          const text = await navigator.clipboard.readText();
          if (!field.isConnected || field.hidden) return;
          if (!field.value.trim()) field.value = text;
        } catch {
          // The system Paste menu still works without clipboard permission.
        }
        if (!field.value.trim()) {
          message.textContent = 'Hold the empty box and choose Paste.';
          field.focus();
          return;
        }
      }
      const game = fromCode(field.value);
      if (game) return compare(dialog, phone, game);
      message.textContent = INCOMPLETE;
      field.focus();
      field.select();
      use.textContent = 'Check code';
    };
    use.focus();
  });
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
  if (file.size > CODE_LIMIT) return null;
  const text = await file.text();
  const start = text.search(/MW[12]\./);
  if (start < 0) return null;
  const rest = text.slice(start);
  return fromCode(rest) ?? fromCode(rest.split(/[^A-Za-z0-9_.-]/, 1)[0]!);
}

/** Start the picker in the original tap. No dialog is needed if the player cancels. */
export function openFile(phone: Phone): Promise<object | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.hidden = true;
    input.accept = '.txt,text/plain';
    let dialog: Card | undefined;
    const show = () => dialog ??= card('Open a file', resolve);
    const cancel = () => dialog ? dialog.close() : resolve(null);
    function retry(words: string): void {
      const { field, message, use, back } = show();
      field.hidden = true;
      message.textContent = words;
      back.textContent = 'Back';
      use.textContent = 'Choose file';
      use.onclick = pick;
    }
    function pick(): void {
      try {
        if (input.showPicker) input.showPicker();
        else input.click();
      } catch (error) {
        if (cancelled(error)) return cancel();
        retry('Choose your Matcha Whiskers text file.');
      }
    }
    input.oncancel = cancel;
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return cancel();
      input.value = '';
      const game = await readFile(file).catch(() => null);
      if (dialog && !dialog.use.isConnected) return;
      if (game) compare(show(), phone, game);
      else retry('We couldn’t read this file. Choose your Matcha Whiskers text file.');
    };
    if (navigator.userActivation?.isActive === false) retry('Choose your Matcha Whiskers text file.');
    else pick();
  });
}
