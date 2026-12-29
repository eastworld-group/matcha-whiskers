const KEY = 'matcha-whiskers.muted';

/** Remembers whether sound and vibration are off. Works without storage too, just not next time. */
export class MuteSwitch {
  /** The button in the corner: silences everything. */
  muted: boolean;
  /** Choices from the settings. They count while nothing is muted. */
  music = true;
  shake = true;

  constructor() {
    this.muted = read();
  }

  turn(what: 'music' | 'shake'): void {
    this[what] = !this[what];
  }

  toggle(): void {
    this.muted = !this.muted;
    try {
      localStorage.setItem(KEY, this.muted ? '1' : '0');
    } catch {
      // Private browsing can refuse storage. The switch still works for this visit.
    }
  }
}

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
