import { toGame } from './page';

/** What a finger can do. Positions are CSS pixels of the game, also when it is turned, times are performance.now() milliseconds. */
export interface PointerHandler<Button extends string> {
  /** A finger landed. Return true to follow it, false to leave it alone. */
  down(x: number, y: number, timeMs: number): boolean;
  move(x: number, y: number, timeMs: number): void;
  up(timeMs: number): void;
  /** The phone or browser took the finger away. */
  cancel(timeMs: number): void;
  buttonAt(x: number, y: number): Button | null;
  /** The button being held changed. */
  buttonHeld(button: Button | null): void;
  buttonTapped(button: Button, timeMs: number): void;
}

/** Older event times than this are not trusted. */
const STALE_MS = 1000;

/**
 * Browser pointer events, read directly so that every position between two frames counts.
 * One finger works the bowl. Extra fingers are ignored, except on a button.
 */
export class PointerInput<Button extends string> {
  get touchingBowl(): boolean { return this.bowlFinger !== null; }

  private bowlFinger: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private buttonFinger: number | null = null;
  private button: Button | null = null;

  constructor(private readonly element: HTMLElement, private readonly handler: PointerHandler<Button>) {
    element.addEventListener('pointerdown', this.onDown);
    element.addEventListener('pointermove', this.onMove);
    element.addEventListener('pointerup', this.onUp);
    element.addEventListener('pointercancel', this.onCancel);
    element.addEventListener('lostpointercapture', this.onCancel);
    // Keeps a long press from opening menus or the iOS magnifier while pouring.
    element.addEventListener('contextmenu', preventDefault);
    element.addEventListener('touchstart', preventDefault, { passive: false });
    window.addEventListener('blur', this.letGo);
    document.addEventListener('visibilitychange', this.letGo);
  }

  /** Lifts every finger, for example when the page is hidden. */
  readonly letGo = (): void => {
    this.holdButton(null, null);
    if (this.bowlFinger === null) return;
    this.bowlFinger = null;
    this.handler.cancel(performance.now());
  };

  /** The bowl under the finger was replaced. Its finger has to land again, buttons are not touched. */
  dropBowl(): void {
    this.bowlFinger = null;
  }

  /** Another screen came up. Every finger has to land again. */
  dropAll(keep?: Button): void {
    this.bowlFinger = null;
    if (this.button !== keep) this.holdButton(null, null);
  }

  destroy(): void {
    const { element } = this;
    element.removeEventListener('pointerdown', this.onDown);
    element.removeEventListener('pointermove', this.onMove);
    element.removeEventListener('pointerup', this.onUp);
    element.removeEventListener('pointercancel', this.onCancel);
    element.removeEventListener('lostpointercapture', this.onCancel);
    element.removeEventListener('contextmenu', preventDefault);
    element.removeEventListener('touchstart', preventDefault);
    window.removeEventListener('blur', this.letGo);
    document.removeEventListener('visibilitychange', this.letGo);
  }

  private readonly onDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const { pointerId } = event;
    const [x, y] = toGame(event.clientX, event.clientY);
    if (event.pointerType === 'mouse') this.capture(pointerId);
    const button = this.handler.buttonAt(x, y);
    if (button !== null) {
      if (this.buttonFinger !== null) return;
      this.holdButton(pointerId, button);
      return;
    }
    if (this.bowlFinger !== null || !this.handler.down(x, y, timeOf(event))) return;
    this.bowlFinger = pointerId;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
  };

  private readonly onMove = (event: PointerEvent): void => {
    if (event.pointerId === this.buttonFinger) {
      const over = this.handler.buttonAt(...toGame(event.clientX, event.clientY)) === this.button;
      this.handler.buttonHeld(over ? this.button : null);
    }
    if (event.pointerId !== this.bowlFinger) return;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    // Missing on plain http and older Safari. The event itself is then all there is.
    const steps = event.getCoalescedEvents?.() ?? [];
    for (const step of steps) {
      if (this.bowlFinger !== event.pointerId) break;
      this.handler.move(...toGame(step.clientX, step.clientY), timeOf(step));
    }
    if (steps.length === 0) this.handler.move(...toGame(event.clientX, event.clientY), timeOf(event));
  };

  private readonly onUp = (event: PointerEvent): void => {
    if (event.pointerId === this.buttonFinger) {
      const button = this.button!;
      const over = this.handler.buttonAt(...toGame(event.clientX, event.clientY)) === button;
      this.holdButton(null, null);
      if (over) this.handler.buttonTapped(button, timeOf(event));
      // The tap can open a bowl inside the same screen. Only a new press belongs to it.
      return;
    }
    if (event.pointerId === this.bowlFinger) {
      // A quick flick can end between two moves. Its last stretch still counts.
      const moved = event.clientX !== this.lastX || event.clientY !== this.lastY;
      if (moved) this.handler.move(...toGame(event.clientX, event.clientY), timeOf(event));
      // The last stretch may itself have finished a story act or replaced the bowl.
      if (this.bowlFinger !== event.pointerId) return;
      this.bowlFinger = null;
      this.handler.up(timeOf(event));
    }
  };

  private readonly onCancel = (event: PointerEvent): void => {
    if (event.pointerId === this.buttonFinger) this.holdButton(null, null);
    if (event.pointerId === this.bowlFinger) {
      this.bowlFinger = null;
      this.handler.cancel(timeOf(event));
    }
  };

  private holdButton(finger: number | null, button: Button | null): void {
    this.buttonFinger = finger;
    this.button = button;
    this.handler.buttonHeld(button);
  }

  /** Keeps following a mouse that leaves the window. Browsers do this for touches by themselves. */
  private capture(pointerId: number): void {
    try {
      this.element.setPointerCapture(pointerId);
    } catch {
      // The pointer may already be gone, or come from a test script.
    }
  }
}

function preventDefault(event: Event): void {
  event.preventDefault();
}

function timeOf(event: Event): number {
  const now = performance.now();
  const { timeStamp } = event;
  return timeStamp > now - STALE_MS && timeStamp <= now ? timeStamp : now;
}
