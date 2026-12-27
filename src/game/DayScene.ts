import * as Phaser from 'phaser';
import { MuteSwitch } from '../audio/MuteSwitch';
import { SoundPresenter } from '../audio/SoundPresenter';
import { VibrationPresenter } from '../audio/VibrationPresenter';
import { DAY_1, type ShopTab } from '../config/content';
import { computeLayout, flowPlace, guestTouch, inBox, type Layout, onButton } from '../config/layout';
import { DayRun } from '../logic/DayRun';
import { EventBus } from '../shared/events';
import type { BowlPoint, DaySnapshot, GameEvents, GuestId, Presenter, StationId, UpgradeId } from '../shared/types';
import { BowlView } from '../view/BowlView';
import { ChasenView } from '../view/ChasenView';
import { DayEndView, type EveningButton } from '../view/DayEndView';
import { EffectsView } from '../view/EffectsView';
import { GuestsView } from '../view/GuestsView';
import { GoalView } from '../view/GoalView';
import { HandHint } from '../view/HandHint';
import { HudView } from '../view/HudView';
import { OrdersView } from '../view/OrdersView';
import { loadPictures } from '../view/pictures';
import { RoomView } from '../view/RoomView';
import { StaffView } from '../view/StaffView';
import { StationsView } from '../view/StationsView';
import { StoryView } from '../view/StoryView';
import { ToolsView } from '../view/ToolsView';
import { TrayView } from '../view/TrayView';
import type { DayView, View } from '../view/View';
import { PointerInput, type PointerHandler } from './PointerInput';
import { readSafeArea } from './safeArea';
import { loadProgress, saveProgress } from './save';

/** Longest frame the pictures play through, so nothing jumps after a pause. */
const LONGEST_FRAME_MS = 100;

type ButtonName = 'mute' | 'next' | 'skip' | 'tray' | `guest-${number}-${GuestId}` | EveningButton;

/** Connects fingers to the day, and the day to everything that shows or plays it. */
export class DayScene extends Phaser.Scene implements PointerHandler<ButtonName> {
  private readonly bus = new EventBus<GameEvents>();
  private readonly plan = DAY_1;
  private readonly day = new DayRun(this.bus, this.plan, loadProgress());
  private readonly mute = new MuteSwitch();
  /** Views of the whole day, and views and sounds that only follow the bowl. */
  private dayViews: DayView[] = [];
  private bowlViews: View[] = [];
  private bowlPresenters: Presenter[] = [];
  private hud!: HudView;
  private story!: StoryView;
  private stations!: StationsView;
  private evening!: DayEndView;
  private tray!: TrayView;
  private goal!: GoalView;
  private bowl!: BowlView;
  private tools!: ToolsView;
  private pointers!: PointerInput<ButtonName>;
  private place: Layout | null = null;
  private resized = false;
  private touched = false;
  private lastFrame = 0;
  /** The station button under the finger. Moving there is not whisking. */
  private station: StationId | null = null;
  /** The screen changed under a whisking finger, so its next position starts a new stroke. */
  private regrip = false;
  /** Reused for every finger position. The day copies what it needs. */
  private readonly finger = { x: 0, y: 0 };

  constructor() {
    super('day');
  }

  get snapshot(): DaySnapshot {
    return this.day.snapshot;
  }

  preload(): void {
    loadPictures(this);
  }

  create(): void {
    const { bus, mute, plan } = this;
    this.hud = new HudView(this, mute);
    this.story = new StoryView(this, plan.story);
    this.stations = new StationsView(this, bus, plan.stations);
    this.evening = new DayEndView(this, bus, plan);
    this.tray = new TrayView(this, bus);
    this.goal = new GoalView(this, bus);
    this.dayViews = [
      new RoomView(this),
      new GuestsView(this, bus),
      new ChasenView(this, bus),
      this.tray,
      new OrdersView(this),
      this.goal,
      this.stations,
      new StaffView(this, bus, plan.stations.length),
      this.hud,
      new HandHint(this, plan.stations),
      this.story,
      this.evening,
    ];
    this.bowl = new BowlView(this, bus);
    this.tools = new ToolsView(this, bus);
    this.bowlViews = [this.bowl, this.tools, new EffectsView(this, bus)];
    this.bowlPresenters = [...this.bowlViews, new SoundPresenter(bus, mute), new VibrationPresenter(bus, mute)];
    this.fitScreen();

    const dropBowl = () => {
      this.pointers.dropBowl();
      this.letGo();
    };
    bus.on('replay', dropBowl);
    bus.on('screen', ({ screen }) => {
      this.pointers.dropAll();
      this.letGo();
      if (screen === 'dayEnd') this.save();
    });
    bus.on('guestServed', () => this.save());
    bus.on('upgraded', () => this.save());

    const parent = this.game.canvas.parentElement!;
    this.pointers = new PointerInput(parent, this);
    // Only take note here. Resizing the canvas between frames would show a blank one.
    const onResize = () => {
      this.resized = true;
      if (!this.snapshot.bowl.whisking) return;
      // The bowl is about to move under the finger. That must not count as a stroke.
      this.day.release(performance.now());
      this.regrip = true;
    };
    const observer = new ResizeObserver(onResize);
    observer.observe(parent);
    window.addEventListener('resize', onResize);
    this.lastFrame = performance.now();
    // Whoever has played before knows the story.
    if (this.snapshot.best > 0) {
      this.story.hide();
      this.day.skipStory();
    }

    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      this.pointers.destroy();
      for (const view of this.dayViews) view.destroy();
      for (const presenter of this.bowlPresenters) presenter.destroy();
      bus.clear();
    });
  }

  override update(): void {
    if (this.resized) this.fitScreen();
    const now = performance.now();
    const dt = Math.min(LONGEST_FRAME_MS, now - this.lastFrame);
    this.lastFrame = now;
    this.day.step(now);
    const { snapshot } = this;
    this.bowl.setLevel(snapshot.upgrades.bowls);
    this.tools.setLevel(snapshot.upgrades.whisk);
    for (const view of this.dayViews) view.update(snapshot, dt);
    for (const presenter of this.bowlPresenters) presenter.update(snapshot.bowl, dt);
  }

  down(x: number, y: number, timeMs: number): boolean {
    this.greet();
    if (this.resized) this.fitScreen();
    if (!this.place || this.snapshot.screen !== 'service' || this.covered) return false;
    const station = this.stations.stationAt(x, y);
    if (station) {
      // A station that is not needed now only wiggles, and leaves the bowl free for another finger.
      if (!this.day.pressStation(station, timeMs)) return false;
      this.stations.setHeld(station);
      this.station = station;
      return true;
    }
    if (!inBox(this.place.touchArea, x, y)) return false;
    this.day.press(this.toBowl(x, y), timeMs);
    return true;
  }

  move(x: number, y: number, timeMs: number): void {
    if (this.resized) return;
    if (this.station) {
      // Once the water is in, a finger can slide from the kettle straight into the bowl.
      if (this.station !== 'kettle' || this.snapshot.bowl.phase !== 'whisk' || !inBox(this.place!.touchArea, x, y)) return;
      this.letGo();
      this.day.press(this.toBowl(x, y), timeMs);
      return;
    }
    if (this.regrip && this.snapshot.bowl.phase === 'whisk') this.day.press(this.toBowl(x, y), timeMs);
    else this.day.move(this.toBowl(x, y), timeMs);
    this.regrip = false;
  }

  up(timeMs: number): void {
    this.letGo();
    this.day.release(timeMs);
  }

  cancel(timeMs: number): void {
    this.letGo();
    this.day.cancel(timeMs);
  }

  buttonAt(x: number, y: number): ButtonName | null {
    if (this.hud.onMute(x, y)) return 'mute';
    const { screen, seats, guests } = this.snapshot;
    if (screen === 'story') return this.story.onSkip(x, y) ? 'skip' : 'next';
    if (screen === 'dayEnd') return this.evening.buttonAt(x, y);
    if (!this.place || this.covered) return null;
    if (this.goal.showsFlow && onButton(flowPlace(this.place), x, y)) return null;
    if (this.tray.onTray(x, y)) return 'tray';
    for (const { seat, guest } of guests) {
      if (onButton(guestTouch(this.place, seat, seats), x, y)) return `guest-${seat}-${guest}`;
    }
    return null;
  }

  buttonHeld(button: ButtonName | null): void {
    if (button !== null) this.greet();
    this.hud.setPressed(button === 'mute');
    this.day.reachFor(button?.startsWith('guest-') ?? false);
    this.evening.setPressed(button === 'again' || button?.startsWith('buy-') || button?.startsWith('tab-') ? (button as EveningButton) : null);
  }

  buttonTapped(button: ButtonName, timeMs: number): void {
    if (button === 'mute') this.mute.toggle();
    else if (button === 'next') this.day.tellMore();
    else if (button === 'skip') this.day.skipStory();
    else if (button === 'tray') this.day.setAside(timeMs);
    else if (button === 'again') this.day.playAgain();
    else if (button.startsWith('buy-')) this.day.buy(button.slice(4) as UpgradeId);
    else if (button.startsWith('tab-')) this.evening.show(button.slice(4) as ShopTab);
    else this.day.serve(Number(button.split('-')[1]), timeMs);
  }

  /** Another screen still lies over the tea house, so a tap meant for it must not work the bowl. */
  private get covered(): boolean {
    return this.story.visible || this.evening.visible;
  }

  private save(): void {
    // Another tab is further along: show that game instead of undoing it.
    if (!saveProgress(this.day.progress)) location.reload();
  }

  private letGo(): void {
    this.regrip = false;
    this.station = null;
    this.stations.setHeld(null);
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
    for (const view of this.dayViews) view.layout(place);
    for (const view of this.bowlViews) view.layout(place);
  }
}
