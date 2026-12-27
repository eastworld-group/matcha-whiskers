import * as Phaser from 'phaser';
import { MuteSwitch } from '../audio/MuteSwitch';
import { SoundPresenter } from '../audio/SoundPresenter';
import { VibrationPresenter } from '../audio/VibrationPresenter';
import { computeLayout, inBox, type Layout } from '../config/layout';
import { Session } from '../logic/Session';
import { EventBus } from '../shared/events';
import type { BowlPoint, GameEvents, GameSnapshot, Presenter } from '../shared/types';
import { BowlView } from '../view/BowlView';
import { ChasenView } from '../view/ChasenView';
import { EffectsView } from '../view/EffectsView';
import { HandHint } from '../view/HandHint';
import { RoomView } from '../view/RoomView';
import { ToolsView } from '../view/ToolsView';
import { type ButtonName, UiView } from '../view/UiView';
import type { View } from '../view/View';
import { PointerInput, type PointerHandler } from './PointerInput';
import { readSafeArea } from './safeArea';

/** Longest frame the pictures play through, so nothing jumps after a pause. */
const LONGEST_FRAME_MS = 100;

/** Connects fingers to the session, and the session to everything that shows or plays it. */
export class WhiskScene extends Phaser.Scene implements PointerHandler<ButtonName> {
  private readonly bus = new EventBus<GameEvents>();
  private readonly session = new Session(this.bus);
  private readonly mute = new MuteSwitch();
  private views: View[] = [];
  private presenters: Presenter[] = [];
  private ui!: UiView;
  private pointers!: PointerInput<ButtonName>;
  private place: Layout | null = null;
  private resized = false;
  private touched = false;
  private lastFrame = 0;
  /** The screen changed under a whisking finger, so its next position starts a new stroke. */
  private regrip = false;
  /** Reused for every finger position. The session copies what it needs. */
  private readonly finger = { x: 0, y: 0 };

  constructor() {
    super('whisk');
  }

  get snapshot(): GameSnapshot {
    return this.session.snapshot;
  }

  create(): void {
    const { bus, mute } = this;
    this.ui = new UiView(this, mute);
    this.views = [
      new RoomView(this),
      new ChasenView(this, bus),
      new BowlView(this, bus),
      new ToolsView(this, bus),
      new EffectsView(this, bus),
      this.ui,
      new HandHint(this),
    ];
    this.presenters = [...this.views, new SoundPresenter(bus, mute), new VibrationPresenter(bus, mute)];
    this.fitScreen();

    const parent = this.game.canvas.parentElement!;
    this.pointers = new PointerInput(parent, this);
    // Only take note here. Resizing the canvas between frames would show a blank one.
    const onResize = () => {
      this.resized = true;
      if (!this.snapshot.whisking) return;
      // The bowl is about to move under the finger. That must not count as a stroke.
      this.session.release(performance.now());
      this.regrip = true;
    };
    const observer = new ResizeObserver(onResize);
    observer.observe(parent);
    window.addEventListener('resize', onResize);
    this.lastFrame = performance.now();

    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      this.pointers.destroy();
      for (const presenter of this.presenters) presenter.destroy();
      bus.clear();
    });
  }

  override update(): void {
    if (this.resized) this.fitScreen();
    const now = performance.now();
    const dt = Math.min(LONGEST_FRAME_MS, now - this.lastFrame);
    this.lastFrame = now;
    this.session.step(now);
    for (const presenter of this.presenters) presenter.update(this.session.snapshot, dt);
  }

  down(x: number, y: number, timeMs: number): boolean {
    this.greet();
    if (this.resized) this.fitScreen();
    if (!this.place) return false;
    // After serving, a tap anywhere starts the next bowl.
    if (this.snapshot.phase !== 'served' && !inBox(this.place.touchArea, x, y)) return false;
    this.session.press(this.toBowl(x, y), timeMs);
    return true;
  }

  move(x: number, y: number, timeMs: number): void {
    if (this.resized) return;
    if (this.regrip && this.snapshot.phase === 'whisk') this.session.press(this.toBowl(x, y), timeMs);
    else this.session.move(this.toBowl(x, y), timeMs);
    this.regrip = false;
  }

  up(timeMs: number): void {
    this.regrip = false;
    this.session.release(timeMs);
  }

  cancel(timeMs: number): void {
    this.regrip = false;
    this.session.cancel(timeMs);
  }

  buttonAt(x: number, y: number): ButtonName | null {
    return this.ui.buttonAt(x, y);
  }

  buttonHeld(button: ButtonName | null): void {
    if (button !== null) this.greet();
    this.ui.setPressed(button);
  }

  buttonTapped(button: ButtonName, timeMs: number): void {
    if (button === 'mute') this.mute.toggle();
    else if (button === 'serve') this.session.serve(timeMs);
    else this.session.replay();
  }

  private greet(): void {
    if (this.touched) return;
    this.touched = true;
    this.bus.emit('firstTouch', undefined);
  }

  private toBowl(x: number, y: number): BowlPoint {
    if (this.place) {
      const { bowl } = this.place;
      this.finger.x = (x - bowl.x) / bowl.rx;
      this.finger.y = (y - bowl.y) / bowl.ry;
    }
    return this.finger;
  }

  /** Fits canvas, camera and views to the screen. The bowl in progress is left as it is. */
  private fitScreen(): void {
    this.resized = false;
    const { canvas, scale } = this.game;
    const { clientWidth: width, clientHeight: height } = canvas.parentElement!;
    if (width === 0 || height === 0) return;
    const place = computeLayout(width, height, readSafeArea(), window.devicePixelRatio || 1);
    if (JSON.stringify(this.place) === JSON.stringify(place)) return;
    this.place = place;

    const canvasWidth = Math.round(width * place.density);
    const canvasHeight = Math.round(height * place.density);
    scale.setZoom(1 / place.density);
    scale.resize(canvasWidth, canvasHeight);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    this.cameras.main.setViewport(0, 0, canvasWidth, canvasHeight).setOrigin(0, 0).setZoom(place.density);
    for (const view of this.views) view.layout(place);
  }
}
