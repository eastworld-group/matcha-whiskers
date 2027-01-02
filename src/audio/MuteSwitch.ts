type Choice = 'muted' | 'music' | 'shake' | 'swipe' | 'shared';
const PREFIX = 'matcha-whiskers.';

/** Remembers the device switches. Without storage they still work for this visit. */
export class MuteSwitch {
  muted = read('muted', false);
  music = read('music', true);
  shake = read('shake', true);

  swipe = read('swipe', true);
  shared = read('shared', false);

  turn(what: 'music' | 'shake' | 'swipe' | 'shared'): void {
    this.flip(what);
  }

  toggle(): void {
    this.flip('muted');
  }

  private flip(what: Choice): void {
    this[what] = !this[what];
    try {
      localStorage.setItem(PREFIX + what, this[what] ? '1' : '0');
    } catch {
      // Private browsing can refuse storage.
    }
  }
}

function read(what: Choice, initial: boolean): boolean {
  try {
    const value = localStorage.getItem(PREFIX + what);
    return value === '1' || value === '0' ? value === '1' : initial;
  } catch {
    return initial;
  }
}
