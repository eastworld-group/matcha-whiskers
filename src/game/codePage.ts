import { isTurned } from './page';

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
  panel.append(heading, field, message, actions);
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
  return { field, message, actions, use, back, close };
}

/** Shows a code to copy. */
export function showCode(code: string): void {
  const { field, message, use, back } = card('Copy to another phone', () => {});
  field.readOnly = true;
  field.value = code;
  message.textContent = 'Send it to yourself and open Settings on the other phone.';
  back.textContent = 'Done';
  use.textContent = 'Copy';
  use.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      if (!field.isConnected) return;
      field.focus();
      field.select();
      field.setSelectionRange(0, code.length);
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch {
        // Leave it selected for the phone's own Copy menu.
      }
      if (!copied) {
        message.textContent = 'Choose Copy on the selected text, then send it to yourself and open Settings on the other phone.';
        return;
      }
    }
    use.textContent = 'Copied';
  };
}

/** Asks for a code. Null when the player goes back. */
export function askCode(read: (text: string) => object | null): Promise<object | null> {
  return new Promise((resolve) => {
    const { field, message, actions, use, back, close } = card('Bring a game here', resolve);
    field.placeholder = 'Paste your code here';
    back.textContent = 'Back';
    use.textContent = 'Use this game';
    field.oninput = () => { message.textContent = ''; };
    use.onclick = () => {
      const game = read(field.value);
      if (!game || !('day' in game)) {
        message.textContent = 'This code is not complete. Copy all of it, please.';
        return;
      }
      field.hidden = true;
      message.textContent = `Day ${game.day} takes the place of the game on this phone. To keep that one, copy its code first.`;
      back.textContent = 'No';
      use.textContent = 'Yes';
      // A second tap in the same place keeps the game on this phone.
      actions.append(back);
      use.onclick = () => close(game);
      back.focus();
    };
    field.focus();
  });
}
