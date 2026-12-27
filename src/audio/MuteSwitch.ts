const KEY = 'matcha-whiskers.muted';

/** Remembers whether sound and vibration are off. Works without storage too, just not next time. */
export class MuteSwitch {
  muted: boolean;

  constructor() {
    this.muted = read();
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
