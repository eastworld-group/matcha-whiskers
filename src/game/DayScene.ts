import * as Phaser from 'phaser';
import { MuteSwitch } from '../audio/MuteSwitch';
import { SoundPresenter } from '../audio/SoundPresenter';
import { VibrationPresenter } from '../audio/VibrationPresenter';
import { DAYS, PLACES } from '../config/content';
import type { ArtName } from '../config/art';
import { trailAt } from '../config/trails';
import { linesOf } from '../config/story';
import { FILM } from '../config/finale';
import { REGULARS } from '../config/guests';
import { TUNING } from '../config/tuning';
import { computeLayout, inBox, type Layout, onButton, tableTouch } from '../config/layout';
import { SteadyWhisk } from '../logic/SteadyWhisk';
import { canPause, DayRun, isDrink } from '../logic/DayRun';
import { EventBus } from '../shared/events';
import type { BowlPoint, CookerId, DaySnapshot, GameEvents, GuestId, ItemId, Presenter, StationId, UpgradeId } from '../shared/types';
import { BookView } from '../view/BookView';
import { BowlView } from '../view/BowlView';
import { DayEndView, type EveningButton } from '../view/DayEndView';
import { Drawings } from '../view/drawing';
import { EffectsView } from '../view/EffectsView';
import { FinaleView, type FilmDirector } from '../view/FinaleView';
import { GameView } from '../view/GameView';
import { GardenView } from '../view/GardenView';
import { HandHint } from '../view/HandHint';
import { type HomeButton, HomeView } from '../view/HomeView';
import { PLACES_ON_MAP, rigOf } from '../view/homeLayout';
import { HudView } from '../view/HudView';
import { KeepsakeView } from '../view/KeepsakeView';
import { type KitchenButton, KitchenView } from '../view/KitchenView';
import { MapView } from '../view/MapView';
import type { Page } from '../view/Page';
import { pairFaces, PairsView } from '../view/PairsView';
import { PauseView } from '../view/PauseView';
import { PartyView } from '../view/PartyView';
import { PlantView } from '../view/PlantView';
import { TalkView } from '../view/TalkView';
import { type RecipeButton, RecipeView } from '../view/RecipeView';
import { rigPaint, swap, fileOf, loadPictures, missingPictures, beforeUji, offlinePictures, PictureQueue } from '../view/pictures';
import { SettingsView } from '../view/SettingsView';
import { SaveView } from '../view/SaveView';
import { StationsView } from '../view/StationsView';
import { picturesFor, StoryView } from '../view/StoryView';
import { SkyView } from '../view/SkyView';
import { TasksView } from '../view/TasksView';
import { TerraceView } from '../view/TerraceView';
import { ToolsView } from '../view/ToolsView';
import { AirView } from '../view/AirView';
import { ContestView } from '../view/ContestView';
import { HanaView } from '../view/HanaView';
import { PonView } from '../view/PonView';
import { RainView } from '../view/RainView';
import { backdropsFor, TruckView } from '../view/TruckView';
import { MenuBoard, type MenuButton } from '../view/MenuBoard';
import { SpringView } from '../view/SpringView';
import type { DayView, View } from '../view/View';
import { WaiterView } from '../view/WaiterView';
import { askCode, askRestore, openFile, saveFile, showCode } from './codePage';
import { PointerInput, type PointerHandler } from './PointerInput';
import { readSafeArea } from './safeArea';
import { hideLoading, hideSign, isCovered, isHomeScreenApp, keepOffline, keepSave, showFailure, showLoading, showNote, showProgress, showSaved, showSign } from './page';
import { isBehind, isSave, keptGame, lastCopy, loadProgress, outdated, portableGame, previousGame, rememberCopy, replaceGame, saveProgress, testing } from './save';
import { toCode } from './saveCode';

/** Longest frame the pictures play through, so nothing jumps after a pause. */
const LONGEST_FRAME_MS = 100;

type MapButton = 'travel' | 'stay' | `place-${number}` | `day-${number}` | `open-${number}`;
type SettingsButton = `set-${'sound' | 'music' | 'shake' | 'swipe' | 'shared' | 'save' | 'code' | 'file' | 'load' | 'open' | 'restore' | 'over' | 'sure' | 'no'}`;
type PageButton = `card-${string}` | `paint-${number}` | 'watch' | MapButton | SettingsButton | `task-${string}` | 'leaf--1' | 'leaf-1' | 'page-close' | 'page-turn' | 'plant' | `piece-${string}` | `cat-${string}` | `friend-${string}`;
type StopButton = `stop-${'goals' | 'back' | 'go' | 'home' | 'again' | 'recipe' | 'skip' | 'sure' | 'no'}`;
type ButtonName = MenuButton | 'cancelMix' | 'film' | 'film-skip' | 'mute' | 'help' | 'goal' | 'pause' | StopButton | 'out' | RecipeButton | 'next' | 'skip' | `table-${number}` | KitchenButton | EveningButton | HomeButton | PageButton;

/** Connects fingers to the day, and the day to everything that shows or plays it. */
/** Buttons that only turn a page or choose something. */
const QUIET_BUTTONS: ReadonlySet<string> = new Set(['travel', 'stay', 'taste', 'suggest', 'startBoard', 'cancelMix', 'paint', 'watch', 'mute', 'help', 'goal', 'pause', 'stop', 'recipe', 'skip', 'shelf', 'flip', 'again', 'visit', 'page', 'piece', 'cat', 'home', 'house', 'place', 'day', 'leaf', 'set']);

/** Left for the page that loads next: another game was just put in the place of the old one. */
const LOADED = 'matcha-whiskers-loaded';

/** Keep replay in the map's own coordinate system and hit testing. */
class FilmMap extends MapView {
  private atHome = false;
  private truck?: Phaser.GameObjects.Image;
  private watch?: Phaser.GameObjects.Container;
  private makeWatch() { return this.scene.add.container(FILM.watch.x, FILM.watch.y, [
    this.scene.add.graphics().fillStyle(0xdcedbd).fillRoundedRect(-73,-21,146,42,21)
      .lineStyle(2.5,0x5b3a26).strokeRoundedRect(-73,-21,146,42,21),
    this.write(17,0,0,'Watch film'),
  ]).setVisible(false); }

  override choose(chapter: number): void {
    super.choose(chapter);
    this.atHome = PLACES_ON_MAP[chapter]?.sign === 'place-uji';
  }

  protected override animate(day: DaySnapshot, dt: number): void {
    super.animate(day,dt);
    if (day.painted) {
      if (!this.truck) {
        this.truck = this.scene.add.image(-260,-5,'rig-new');
        this.panel.add(this.truck);
      }
      swap(this.truck, rigPaint(day, 'rig-8')).setScale(76 / this.truck.width);
    }
    if (!day.painted || !this.atHome) { this.watch?.setVisible(false); return; }
    this.watch ??= this.makeWatch();
    if (!this.watch.parentContainer) this.panel.add(this.watch);
    this.watch.setVisible(true);
    this.press(this.watch, 'watch', dt);
  }

  protected override touch(x: number, y: number): string | null {
    return !this.asking && this.watch?.visible && onButton(FILM.watch,x,y,this.scale) ? 'watch' : super.touch(x,y);
  }
}

/** Use the story controls while stopped in the film. No recipe or restart. */
class FilmPause extends PauseView {
  private filmPage?: DaySnapshot;
  override update(day: DaySnapshot, dt: number): void {
    if (day.screen === 'film' && day.paused) {
      this.filmPage ??= { ...day, screen: 'story' };
      super.update(this.filmPage,dt);
    } else {
      this.filmPage = undefined;
      super.update(day,dt);
    }
  }
}

export class DayScene extends Phaser.Scene implements PointerHandler<ButtonName> {
  private readonly bus = new EventBus<GameEvents>();
  private readonly mute = new MuteSwitch();
  private readonly day = new DayRun(this.bus, DAYS, loadProgress(), this.mute.swipe, this.mute.shared);
  private readonly director: FilmDirector = this.day;
  private finale!: FinaleView;
  private readonly pictures = new PictureQueue(this);
  private loading = true;
  private gameView?: GameView;
  /** Views of the whole day, and views and sounds that only follow the bowl. */
  private dayViews: DayView[] = [];
  private bowlViews: View[] = [];
  private bowlPresenters: Presenter[] = [];
  private hud!: HudView;
  private story!: StoryView;
  private stations!: StationsView;
  private recipe!: RecipeView;
  private evening!: DayEndView;
  private garden!: GardenView;
  private book!: BookView;
  private pairs!: PairsView;
  private board!: MenuBoard;
  private home!: HomeView;
  private map!: MapView;
  private tasks!: TasksView;
  private settings!: SettingsView;
  private savePage!: SaveView;
  /** Lies over a stopped day or story. */
  private stop!: PauseView;
  /** Everything that can lie over the evening or the home page, one at a time. */
  private pages: readonly Page[] = [];
  private keepsake!: KeepsakeView;
  private kitchen!: KitchenView;
  private tea!: PlantView;
  private terrace!: TerraceView;
  private bowl!: BowlView;
  private tools!: ToolsView;
  private pointers!: PointerInput<ButtonName>;
  private place: Layout | null = null;
  private resized = false;
  /** The screen has changed since the last frame. */
  private moved = false;
  private touched = false;
  private sinceSave = 0;
  private lastFrame = 0;
  private boughtAt = -Infinity;
  private speaker!: SoundPresenter;
  /** The player knows that this browser keeps no saves. */
  private warned = false;
  /** The station button under the finger. Moving there is not whisking. */
  private readonly steady = new SteadyWhisk();
  private heldKey = '';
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

  private get reached(): number {
    return Math.max(this.snapshot.day, ...Object.keys(this.snapshot.record).map(Number));
  }

  private get morningOver(): boolean {
    const { screen, ending, tasting } = this.snapshot;
    return !this.snapshot.film?.again && !tasting && (screen !== 'story' || ending);
  }

  private serviceReady = false;
  private firstPages = false;
  private opening = false;
  private requested?: ButtonName;
  private retryDay?: () => void;

  /** Only the visible truck, its occupants, the sky and the working home controls block first paint. */
  private frontArt(): Set<ArtName> {
    const day = this.snapshot;
    const names = new Set<ArtName>([
      'rig-1', rigOf(day.upgrades), rigPaint(day, rigOf(day.upgrades)), ...backdropsFor(day.day).slice(0, 1),
      'chasen-stand', 'chasen-stand-blink', 'chasen-give', 'chasen-tail-up', 'hana-sit', 'hana-sit-blink', 'hana-happy', 'hana-knit',
      'postie-happy', 'usucha', 'star', 'coin', 'icon-settings', 'icon-code', 'icon-again', 'icon-shake', 'icon-music',
      'icon-map', 'icon-tasks', 'lantern', 'icon-house', 'grandma-idle',
    ]);
    if (day.upgrades.bigLight) { names.add('big-light'); names.add('big-light-on'); }
    if (day.upgrades.branch) names.add('branch');
    return names;
  }

  preload(): void {
    this.load.on('progress', showProgress);
    loadPictures(this, this.frontArt());
  }

  create(): void {
    this.load.off('progress', showProgress);
    // Without its bowls and buttons nobody can play. The page then offers to try again.
    const lost = missingPictures(this, this.frontArt());
    if (lost.length > 0) return showFailure(lost.flatMap((name) => fileOf(name) ?? []));
    const { bus, mute, day } = this;
    this.hud = new HudView(this, bus, mute, DAYS);
    const sound = (this.speaker = new SoundPresenter(bus, mute));
    this.stop = new FilmPause(this, mute);
    this.story = new StoryView(this, size => sound.boom(size), this.pictures);
    this.home = new HomeView(this, bus, () => lastCopy()?.through);
    this.settings = new SettingsView(this, mute);
    this.savePage = new SaveView(this);
    this.pages = [this.settings, this.savePage];
    this.dayViews = [this.hud, this.home, ...this.pages, this.stop];
    this.bowlPresenters = [sound];
    this.fitScreen();
    day.goHome();

    const dropBowl = () => {
      this.pointers.dropBowl();
      this.letGo();
    };
    bus.on('replay', dropBowl);
    bus.on('recipe', ({ item }) => { if (item) dropBowl(); });
    // A held paw cannot carry over to the other cup, or into the next line.
    bus.on('act', ({ progress, what }) => {
      if (progress === 0 || progress === 1 || (what !== 'whisk' && progress === 0.5)) dropBowl();
    });
    bus.on('pawPrint', () => this.save());
    bus.on('film', () => {
      this.pointers.dropAll('film-skip');
      this.sinceSave = Infinity;
    });
    bus.on('screen', ({ screen }) => {
      if (screen !== 'film') this.finale?.close();
      this.pointers.dropAll();
      this.letGo();
      this.save();
    });
    // Everything that happens is kept, and in between the running day every moment or two.
    for (const event of ['storyLine', 'recipe', 'seated', 'sent', 'parked', 'guestDone', 'collected', 'pouredOut'] as const) bus.on(event, () => (this.sinceSave = Infinity));
    bus.on('upgraded', () => this.save());
    bus.on('stamped', ({ day }) => showNote(`${trailAt(day)!.title} · Day ${day} stamped! See Tasks at home.`, TUNING.save.noteSeconds));
    bus.on('board', () => this.save());
    bus.on('planted', () => this.save());
    bus.on('rewarded', () => this.save());
    bus.on('home', ({ open }) => {
      if (!open) hideSign();
      if (open) this.finale?.close();
      this.pointers.dropAll();
      this.letGo();
      if (!open) for (const page of this.pages) page.close();
    });

    bus.on('paused', () => {
      this.pointers.dropAll();
      this.letGo();
    });

    const parent = this.game.canvas.parentElement!;
    this.pointers = new PointerInput(parent, this);
    // Only take note here. Resizing the canvas between frames would show a blank one.
    const onResize = () => {
      this.resized = true;
      this.steady.stop();
      this.releaseKey();
      if (this.snapshot.act) return this.pointers.letGo();
      const { whisking, pouringMilk, mix } = this.snapshot.bowl;
      if (!whisking && !pouringMilk && !mix?.held) return;
      // The bowl is about to move under the finger. That must not count as a stroke.
      // An apple goes on in the same ribbon.
      if (mix?.what === 'apple') this.day.cancel(performance.now());
      else this.day.release(performance.now());
      // Holding on again would squash the berries once more.
      this.regrip = mix?.what !== 'berry';
    };
    const observer = new ResizeObserver(onResize);
    observer.observe(parent);
    window.addEventListener('resize', onResize);
    // Another tab has played on: show that game before anybody plays on here.
    const onLeave = () => this.save(true);
    const onReturn = () => {
      if (document.hidden) {
        // Whoever comes back finds the day waiting, not running.
        this.pause(performance.now());
        onLeave();
      }
      if (!document.hidden && isBehind()) location.reload();
    };
    // Another tab that only noted a copy or turned off the sound has not played on.
    const onStorage = ({ key }: StorageEvent): void => { if (isSave(key) && !document.hidden && isBehind()) location.reload(); };
    document.addEventListener('visibilitychange', onReturn);
    window.addEventListener('storage', onStorage);
    window.addEventListener('pagehide', onLeave);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.releaseKey);
    window.addEventListener('blur', this.releaseKey);
    this.lastFrame = performance.now();
    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.background, this);
      this.finale?.close();
      this.pictures.stop();
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onReturn);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pagehide', onLeave);
      window.removeEventListener('keydown', this.onKey);
      window.removeEventListener('keyup', this.releaseKey);
      window.removeEventListener('blur', this.releaseKey);
      this.pointers.destroy();
      for (const view of this.dayViews) view.destroy();
      for (const presenter of this.bowlPresenters) presenter.destroy();
      bus.clear();
    });

    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.background, this);
    // A film restored mid-shot has no home page. Keep input covered through all of its dependencies.
    const film = !!this.snapshot.film;
    if (film) {
      showProgress(0);
      this.load.on('progress', showProgress);
    } else {
      this.loading = false;
      hideLoading();
      this.tellLoaded();
    }
    // Settings, backups and the sound switch work while the current stop loads.
    const service = () => this.fetchArt(picturesFor(this.snapshot.day, this.snapshot, this.morningOver), () => {
      this.makeService();
      if (film) {
        this.load.off('progress', showProgress);
        this.loading = false;
        hideLoading();
        this.tellLoaded();
      }
      this.resumeButton();
    });
    if (film || this.snapshot.day !== 1 || !this.snapshot.fresh) return service();
    this.opening = true;
    this.dayViews.unshift(this.story);
    if (this.place) this.story.layout(this.place);
    this.fetchArt(new Set(['intro-back', 'intro-truck', 'intro-cloth', 'intro-cloth-fly',
      'intro-two-asleep', 'intro-two-awake', 'grandma-idle-blink', 'grandma-happy']), () => {
      this.firstPages = true;
      if (this.requested === 'next') this.resumeButton();
      service();
    });
  }

  private resumeButton(): void {
    if (!this.requested) return;
    this.load.off('progress', showProgress);
    this.loading = false;
    hideLoading();
    const action = this.requested;
    this.requested = undefined;
    this.buttonTapped(action, performance.now());
  }

  private fetchArt(names: Set<ArtName>, ready: () => void): void {
    this.pictures.require(names, () => {}, () => {
      this.retryDay = undefined;
      ready();
    }, (lost, retry) => {
      const offer = () => showFailure(lost.flatMap(name => fileOf(name) ?? []), retry);
      this.retryDay = offer;
      if (this.loading) offer();
    });
  }

  private makeService(): void {
    const { bus, mute, day, speaker: sound } = this;
    const boom = (size: number) => sound.boom(size);

    this.finale = new FinaleView(this, this.pictures, this.director, sound, () => {
      const { made = {}, feats, gold } = day.progress;
      let bowls = 0;
      for (const item of Object.keys(made) as ItemId[]) if (isDrink(item)) bowls += made[item] ?? 0;
      return { bowls, peels: feats?.peel, golden: gold?.length ?? 0 };
    });
    this.stations = new StationsView(this, bus);
    const drawings = new Drawings(this);
    this.kitchen = new KitchenView(this, bus, drawings);
    this.tea = new PlantView(this, bus);
    this.evening = new DayEndView(this, bus, DAYS, (upgrade) => day.canBuy(upgrade), (one) => day.canVisit(one), (one) => day.wasGold(one));
    this.garden = new GardenView(this, bus, (piece, tonight) => day.canPlant(piece, tonight));
    this.book = new BookView(this);
    this.pairs = new PairsView(this);
    this.map = new FilmMap(this, { canOpen: (one) => day.canOpen(one), wasGold: (one) => day.wasGold(one), openDay: () => day.openDayNumber, fare: (one) => day.fareOf(one) });
    this.tasks = new TasksView(this);
    this.pages = [this.garden, this.book, this.pairs, this.map, this.tasks, this.settings, this.savePage];
    this.recipe = new RecipeView(this);
    this.dayViews = [
      drawings,
      new TruckView(this, bus),
      new SkyView(this, bus, boom),
      new AirView(this),
      new RainView(this),
      new HanaView(this, bus),
      new ContestView(this),
      new PonView(this, bus),
      (this.terrace = new TerraceView(this, bus, drawings)),
      new WaiterView(this, bus, drawings),
      this.kitchen,
      (this.keepsake = new KeepsakeView(this)),
      this.tea,
      new TalkView(this, bus),
      new PartyView(this, bus),
      this.stations,
      this.hud,
      new SpringView(this),
      new HandHint(this),
      (this.board = new MenuBoard(this)),
      this.recipe,
      this.story,
      this.finale,
      this.evening,
      this.home,
      ...this.pages,
      this.stop,
    ];
    this.prepareCrew();
    this.bowl = new BowlView(this, bus);
    this.tools = new ToolsView(this, bus);
    this.bowlViews = [this.bowl, this.tools, new EffectsView(this, bus)];
    this.bowlPresenters = [...this.bowlViews, sound, new VibrationPresenter(bus, mute)];
    this.place = null;
    this.fitScreen();
    this.serviceReady = true;
    this.lastFrame = performance.now();
    day.wake();
    this.pictures.after(this.snapshot.day, this.reached, TUNING.prefetch.days);
    keepOffline(offlinePictures(this.reached));
  }

  /** Only build portraits and measure poses once the hired cats have arrived. */
  private prepareCrew(): void {
    this.kitchen.prepareCrew(this.snapshot.upgrades);
    if (this.gameView || !this.snapshot.upgrades.couple) return;
    this.gameView = new GameView(this);
    this.dayViews.push(this.gameView);
    if (this.place) this.gameView.layout(this.place);
  }

  /** Keep the previous screen and save intact through slow loads and retries. */
  private enter(day: number, start: () => void, told = false): void {
    const before = this.snapshot.day;
    this.pictures.require(picturesFor(day, this.snapshot, told), () => {
      this.loading = true;
      this.pointers.dropAll();
      showLoading();
      this.load.on('progress', showProgress);
    }, () => {
      if (this.loading) {
        this.load.off('progress', showProgress);
        this.loading = false;
        this.lastFrame = performance.now();
        this.day.step(this.lastFrame);
        hideLoading();
      }
      start();
      this.prepareCrew();
      if (before !== this.snapshot.day) {
        this.pictures.after(this.snapshot.day, this.reached, TUNING.prefetch.days);
        if (before < beforeUji && this.snapshot.day >= beforeUji) keepOffline(offlinePictures(this.snapshot.day));
        // The terrace measures hanging decorations only at layout.
        if (this.place) this.terrace.layout(this.place);
      }
    }, (lost, retry) => showFailure(lost.flatMap((name) => fileOf(name) ?? []), retry));
  }

  override update(): void {
    if (this.loading) return;
    if (this.resized || (this.place && (this.place.pairs ?? 0) !== this.day.sharedPairs)) this.fitScreen();
    // A page can start out with no size at all.
    if (!this.place) return;
    const now = performance.now();
    const covered = isCovered();
    this.speaker.rest(covered);
    if (covered) return void (this.lastFrame = now);
    const dt = Math.min(LONGEST_FRAME_MS, now - this.lastFrame);
    this.lastFrame = now;
    const bowl = this.snapshot.bowl;
    if (!bowl.whisking || bowl.mix || bowl.phase !== 'whisk') this.steady.stop();
    const stroke = this.steady.stroke(now);
    if (stroke) this.day.move(stroke, now);
    this.day.step(now);
    if (!this.snapshot.paused && !this.snapshot.recipe) this.sinceSave += dt / 1000;
    // By the clock only while a day runs. Two open windows would otherwise take turns forever.
    const { screen, home } = this.snapshot;
    if (this.sinceSave > (screen === 'service' ? TUNING.save.every : Number.MAX_VALUE) && screen !== 'dayEnd' && !home) this.save();
    const { snapshot } = this;
    if (!this.serviceReady) {
      for (const view of this.dayViews) view.update(snapshot, dt);
      this.speaker.follow(snapshot, dt);
      return;
    }
    this.bowl.setLevel(snapshot.upgrades.bowls);
    this.tools.setTools(snapshot.upgrades);
    // Nothing below the home page can be seen, and all of it stands still.
    const resting = home && this.home.covers;
    // A stopped day keeps its last picture. After a turn of the phone everything has to find its new place once.
    const frozen = snapshot.paused && !this.moved;
    this.moved = false;
    if (resting || frozen) {
      this.hud.update(snapshot, dt);
      this.stop.update(snapshot, dt);
      if (resting) this.home.update(snapshot, dt);
      for (const page of this.pages) if (resting || page.visible) page.update(snapshot, dt);
    } else for (const view of this.dayViews) view.update(snapshot, dt);
    for (const presenter of this.bowlPresenters) if ((!resting && !frozen) || !this.bowlViews.includes(presenter as View)) presenter.update(snapshot.bowl, dt);
    this.speaker.follow(snapshot, dt);
  }

  private background(): void {
    if (!this.serviceReady || this.loading || isCovered() || !this.place || performance.now() - this.lastFrame >= 1000 / 60) return;
    const { whisking, mix, pouringMilk } = this.snapshot.bowl;
    if (!whisking && !mix?.held && !pouringMilk && !this.station) this.pictures.schedule();
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (this.loading || !this.place || event.defaultPrevented || event.repeat || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey || document.hidden || document.querySelector('.code-page')) return;
    const key = event.key.toLowerCase();
    if (this.brewKey(key)) return event.preventDefault();
    const button = this.shortcut(key);
    if (!button) return;
    event.preventDefault();
    this.greet();
    this.buttonTapped(button, performance.now());
  };

  private readonly releaseKey = (event?: Event): void => {
    if (!this.heldKey || (event instanceof KeyboardEvent && event.key.toLowerCase() !== this.heldKey)) return;
    this.up(performance.now());
  };

  private brewKey(key: string): boolean {
    const { snapshot, day } = this;
    if (!this.serviceReady || snapshot.screen !== 'service' || snapshot.home || snapshot.paused ||
        snapshot.recipe || this.covered || this.heldKey || this.pointers.touchingBowl || snapshot.tasting === 'sip') return false;
    const station = snapshot.stations[Number(key) - 1];
    if (key !== ' ' && !station) return false;
    const now = performance.now();
    this.greet();
    if (station) {
      if (!day.pressStation(station, now)) return true;
      this.stations.setHeld(station);
      this.station = station;
    } else {
      const at = { x: 0, y: 0 };
      if (snapshot.bowl.mix) return true;
      day.press(at, now);
      if (snapshot.bowl.whisking) this.steady.start(at, now);
    }
    this.heldKey = key;
    return true;
  }

  /** Only the front page responds. No shortcut accepts a purchase, reset or change of day. */
  private shortcut(key: string): ButtonName | null {
    const day = this.snapshot;
    const back = key === 'escape';
    if (key === 'm') return 'mute';
    if (this.savePage.visible) return back ? 'page-close' : null;
    if (day.paused) return back ? this.stop.backAction : null;
    if (this.stop?.visible || day.film) return null;
    const page = this.pages.find(one => one.visible);
    if (page) {
      if (!back) return null;
      if (page === this.map && this.map.asking) return 'stay';
      if (page === this.settings && this.settings.asking) return 'set-no';
      return 'page-close';
    }
    if (day.home) return key === 'enter' ? 'home-go' : null;
    if (this.home.visible || this.evening?.visible) return null;
    if (day.recipe || this.recipe?.visible) {
      if (!this.recipe.ready || !day.recipe) return null;
      if (back || key === 'enter') return 'recipe-close';
      if (day.recipe.more && key === 'arrowleft') return 'recipe-back';
      if (day.recipe.more && key === 'arrowright') return 'recipe-on';
      return null;
    }
    if (back && canPause(day)) return 'pause';
    if (day.screen === 'story' && !day.act && (key === 'enter' || key === ' ')) return 'next';
    if (day.screen !== 'service' || this.covered) return null;
    if (key === 'enter' && day.tasting !== 'sip' && !this.heldKey && !this.pointers.touchingBowl) return 'paw';
    if (!day.tasting && key === 'g') return 'goal';
    if (day.tasting !== 'sip' && (key === 'r' || key === '?')) return 'help';
    return null;
  }

  down(x: number, y: number, timeMs: number): boolean {
    if (this.loading) return false;
    this.greet();
    if (!this.serviceReady || this.heldKey) return false;
    if (this.resized) this.fitScreen();
    const { act, home, paused } = this.snapshot;
    if (act && !home && !paused && !this.home.visible && !this.stop.visible) {
      const at = this.story.action.point(act, x, y);
      if (!at || Math.hypot(at.x, at.y) > TUNING.act.reach) return false;
      this.day.press(at, timeMs);
      return true;
    }
    if (!this.place || this.snapshot.screen !== 'service' || this.covered) return false;
    const station = this.stations.stationAt(x, y);
    if (station) {
      // A station that is not needed now only wiggles, and leaves the bowl free for another finger.
      if (!this.day.pressStation(station, timeMs)) return false;
      this.stations?.setHeld(station);
      this.station = station;
      return true;
    }
    if (!inBox(this.place.touchArea, x, y)) {
      // Only spare counter space, after every button, station and bowl has had first choice.
      if (this.keepsake.tap(x, y)) this.speaker.button();
      return false;
    }
    const at = this.toBowl(x, y);
    this.day.press(at, timeMs);
    if (this.snapshot.bowl.whisking && !this.snapshot.bowl.mix) this.steady.start(at, timeMs);
    return true;
  }

  move(x: number, y: number, timeMs: number): void {
    if (this.resized) return;
    if (this.snapshot.act) {
      const at = this.story.action.point(this.snapshot.act, x, y);
      if (at) this.day.move(at, timeMs);
      return;
    }
    if (this.station) {
      if (this.day.dropTopping(this.station, this.toBowl(x, y), timeMs)) {
        this.letGo();
        return;
      }
      // Once the water is in, a finger can slide from the kettle straight into the bowl.
      if (this.station !== 'kettle' || this.snapshot.bowl.phase !== 'whisk' || !inBox(this.place!.touchArea, x, y)) return;
      this.letGo();
      this.day.press(this.toBowl(x, y), timeMs);
      return;
    }
    if (this.regrip && (this.snapshot.bowl.phase === 'whisk' || this.snapshot.bowl.peel)) this.day.press(this.toBowl(x, y), timeMs);
    else if (!this.steady.hand(this.toBowl(x, y))) this.day.move(this.finger, timeMs);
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
    if (this.loading) return null;
    if (this.hud.onMute(x, y)) return 'mute';
    const { snapshot, place } = this;
    const { screen, tables } = snapshot;
    if (this.savePage?.visible) return this.savePage.buttonAt(x, y) as PageButton | null;
    if (!this.serviceReady && !this.home.visible && this.snapshot.home) return null;
    if (this.stop?.visible) return this.stop.buttonAt(x, y) as StopButton | SettingsButton | null;
    // The pause page is only drawn with the next frame. Nothing behind it may be tapped before that.
    if (snapshot.paused) return null;
    if (this.home.visible) {
      const page = this.pages.find((one) => one.visible);
      return page ? (page.buttonAt(x, y) as PageButton | null) : this.home.buttonAt(x, y);
    }
    // The evening may still be closing. A second tap must not skip the next story.
    if (screen === 'story' && this.evening?.visible) return null;
    if (canPause(snapshot) && this.hud.onPause(x, y)) return 'pause';
    if (screen === 'board') return this.story.visible ? null : this.board.buttonAt(x, y);
    if (screen === 'film') return this.finale.onSkip(x,y) ? 'film-skip' : 'film';
    if (screen === 'story') return this.story.onSkip(x, y) ? 'skip' : snapshot.act ? null : 'next';
    if (screen === 'dayEnd') {
      const page = this.pages.find((one) => one.visible);
      return page ? (page.buttonAt(x, y) as PageButton | null) : this.evening.buttonAt(x, y);
    }
    if (this.recipe?.visible) return this.recipe.buttonAt(x, y);
    if (!place || this.covered) return null;
    if (snapshot.tasting !== 'sip' && this.hud.onHelp(x, y)) return 'help';
    if (!snapshot.tasting && this.hud.onGoal(x, y)) return 'goal';
    if (this.stations.cancelAt(x, y)) return 'cancelMix';
    if (this.tea.at(x, y)) return 'out';
    const kitchen = this.kitchen.buttonAt(x, y, snapshot);
    if (kitchen) return kitchen;
    // An order can hang over the next table on a small phone.
    const order = this.terrace.orderAt(x, y);
    if (order >= 0) return `table-${order}`;
    for (let i = 0; i < tables.length; i++) if (onButton(tableTouch(place, i, tables.length), x, y)) return `table-${i}`;
    return null;
  }

  buttonHeld(button: ButtonName | null): void {
    if (button !== null) this.greet();
    this.hud.setPressed(button === 'mute' || button === 'help' || button === 'pause' ? button : null);
    this.recipe?.setHeld(button);
    this.kitchen?.setHeld(button);
    this.tea?.setHeld(button);
    this.evening?.setHeld(button);
    this.home.setHeld(button);
    this.stop?.setHeld(button);
    for (const page of this.pages) page.setHeld(button);
  }

  /** Start the prologue while the kitchen loads. Never enter the first bowl without its tools. */
  private needsService(button: ButtonName): boolean {
    if (button === 'next') {
      const { day, ending, joins, storyLine } = this.snapshot;
      return !this.firstPages || !!linesOf({ day, ending, joins })[storyLine]?.bowl;
    }
    return (button.startsWith('home-') && button !== 'home-settings' && button !== 'home-save') ||
      button === 'watch' || button === 'skip' || button === 'stop-skip';
  }

  buttonTapped(button: ButtonName, timeMs: number): void {
    const { day } = this;
    if (!this.serviceReady && this.opening && button === 'home-go') {
      this.speaker.button();
      return day.goOn();
    }
    if (!this.serviceReady && this.needsService(button)) {
      this.requested = button;
      this.loading = true;
      showLoading();
      showProgress(this.load.progress);
      this.load.on('progress', showProgress);
      this.retryDay?.();
      return;
    }
    const [kind, what] = button.split('-') as [string, string | undefined];
    if (QUIET_BUTTONS.has(kind)) this.speaker.button();
    switch (kind) {
      case 'mute':
        this.mute.toggle();
        return this.speaker.obeyMute();
      case 'house': return this.leaveForHome(timeMs);
      case 'goal':
        this.pause(timeMs);
        return this.stop.showGoals(this.snapshot, true);
      case 'pause': return this.pause(timeMs);
      case 'stop': return this.afterPause(what!, timeMs);
      case 'home': return what === 'go' ? this.goOn() : this.turnTo(what!);
      case 'stay': return this.map.stay();
      case 'travel': return this.map.ask();
      case 'place': return this.map.choose(Number(what));
      case 'day': return this.map.pick(Number(what));
      case 'open': {
        const target = Number(what);
        if (day.canOpen(target)) this.enter(target, () => day.openDay(target) && this.speaker.drive(), target === day.openDayNumber && this.morningOver);
        return;
      }
      case 'task': return void day.collectTask(button.slice('task-'.length));
      case 'leaf': return this.tasks.flip(button === 'leaf-1' ? 1 : -1);
      case 'set': return this.change(what!);
      case 'help': return void day.openRecipes(timeMs);
      case 'recipe': return what === 'close' ? day.closeRecipe() : what === 'page' ? undefined : day.turnRecipe(what === 'on' ? 1 : -1);
      case 'bonus':
        if (day.switchBonus()) { this.speaker.button(); this.save(); }
        return;
      case 'suggest': return void day.chasensChoice();
      case 'taste': return void day.hangTaste(what as StationId);
      case 'startBoard': return void day.openBoard();
      case 'cancelMix': if (day.cancelMix()) this.save(); return;
      case 'watch':
        if (this.snapshot.painted) this.director.watchFilm();
        return;
      case 'film': return this.finale.tap(what === 'skip');
      case 'next': return this.story.finishLine(this.snapshot.storyLine) ? undefined : day.tellMore();
      case 'skip': return day.skipStory();
      case 'table': return void day.tapTable(Number(what), timeMs);
      case 'tray': return void day.tapTray(Number(what), timeMs);
      case 'paw': return void day.send(timeMs);
      case 'pair': return void day.sendPair(timeMs);
      case 'out': return void day.pourOut(timeMs);
      case 'grill':
      case 'iron': return void day.tapCooker(kind as CookerId, timeMs);
      case 'cake': return void day.tapCake(timeMs);
      case 'kitten': return void day.tapKitten(timeMs);
      case 'shelf': return this.evening.open(what as never);
      case 'flip': return this.evening.flip(button === 'flip-1' ? 1 : -1);
      case 'again': return this.enter(this.snapshot.day, () => day.playAgain(), true);
      case 'drive': {
        if (!this.snapshot.nextDay) return void day.openNext();
        const next = DAYS[DAYS.findIndex((plan) => plan.day === this.snapshot.day) + 1]!;
        return this.enter(next.day, () => day.openNext() && this.speaker.drive());
      }
      case 'visit': {
        const target = Number(what);
        if (day.canVisit(target)) this.enter(target, () => day.visit(target));
        return;
      }
      case 'buy':
        // The next price comes up under the same finger.
        if (timeMs - this.boughtAt < TUNING.ui.buyPause * 1000) return;
        if (day.buy(what as UpgradeId)) this.boughtAt = timeMs;
        return;
      case 'page': return this.turnTo(what!);
      case 'piece': return this.garden.choose(what!);
      case 'card': {
        const result = this.pairs.play(what!);
        if (result === 'tap') this.speaker.button();
        if (result === 'match' || result === 'win') this.speaker.pairChime(result === 'win');
        return;
      }
      case 'cat': return this.book.choose(what!);
      case 'friend':
        if (day.cuddle(what as GuestId)) this.garden.cuddle(what!);
        return;
      case 'paint': if (day.repaint(Number(what))) this.save(); return;
      case 'plant': return void day.plant(this.garden.piece);
    }
  }

  /** Opens the garden or the guest book over the evening, or goes back to it. */
  private turnTo(page: string): void {
    hideSign();
    if (page === 'save') return this.change('save');
    if (page === 'close' && this.savePage.visible) return this.savePage.close();
    if (page === 'turn') return this.book.turnPage();
    if (page === 'close') return this.pages.forEach((one) => one.close());
    if (page === 'pairs') {
      const progress = this.day.progress;
      this.pictures.preview(pairFaces(progress));
      return this.pairs.show(progress);
    }
    if (page !== 'garden' && page !== 'book' && page !== 'map' && page !== 'tasks' && page !== 'settings') return;
    if (page === 'book') this.pictures.preview(REGULARS.filter(guest => this.snapshot.friends[guest] !== undefined).map((guest) => `${guest}-happy` as const));
    if (page === 'map') this.pictures.preview(PLACES_ON_MAP.map(({ sign }) => sign));
    this[page].show();
    if (page === 'garden' || page === 'book') this.day.seen(page);
  }

  private leaveForHome(timeMs: number): void {
    this.day.goHome(timeMs);
    this.stop.hide();
    if (this.save()) showSaved(this.placeName);
  }

  /** Stops the day or the story, keeps it, and says so. */
  private pause(timeMs: number): void {
    if (!this.day.pause(timeMs)) return;
    const { day, stop } = this.snapshot;
    const place = PLACES[stop];
    const status = this.save() ? 'Saved' : testing() ? 'Practice · Not saved' : outdated ? 'Older copy, not saved' : 'Not saved in this browser';
    this.stop.tell(`${status} · Day ${day} · ${place[0]!.toUpperCase()}${place.slice(1)}`);
  }

  /** A button on the pause page. */
  private afterPause(what: string, timeMs: number): void {
    const { day } = this;
    switch (what) {
      case 'goals': return this.stop.showGoals(this.snapshot, false);
      case 'back': return this.stop.hideGoals();
      case 'home': return this.leaveForHome(timeMs);
      case 'again':
      case 'no': return this.stop.ask(what === 'again');
      case 'sure': return this.enter(this.snapshot.day, () => day.startAgain(), true);
    }
    day.resumePlay();
    this.lastFrame = performance.now();
    if (what === 'recipe') day.openRecipes(timeMs);
    if (what === 'skip') this.snapshot.screen === 'film' ? this.director.skipFilm() : day.skipStory();
  }

  /** A button on the settings page. */
  private change(what: string): void {
    const { mute, settings } = this;
    // What this older copy shows is not the player's game. It must not be copied, replaced or started over.
    if (outdated && what !== 'sound' && what !== 'music' && what !== 'shake' && what !== 'swipe' && what !== 'shared') return this.tellOutdated();
    if (testing() && (what === 'load' || what === 'open' || what === 'restore')) {
      return showNote('To load a copy, open the game without ?new.', TUNING.save.noteSeconds);
    }
    switch (what) {
      case 'sound':
        mute.toggle();
        return this.speaker.obeyMute();
      case 'shared':
        mute.turn(what);
        this.day.setShared(mute.shared);
        this.resized = true;
        return showNote(mute.shared ? 'Extra seats for up to six cats. Tap either guest.'
          : this.day.sharedPairs ? 'Guests keep their seats. Single tables next day.' : 'Each cat has a separate table.', TUNING.save.noteSeconds);
      case 'swipe':
        mute.turn(what);
        this.day.easyToppings = mute.swipe;
        return showNote(mute.swipe ? 'Swipe once across the bowl. Better whisks need less travel.' : 'Each topping now has its own gesture.', TUNING.save.noteSeconds);
      case 'music':
      case 'shake': return mute.turn(what);
      case 'save': return this.savePage.showGame(this.snapshot, lastCopy()?.day, !!previousGame(), this.warned, testing());
      case 'code':
      case 'file': {
        const progress = portableGame(this.day.progress);
        const code = toCode(progress);
        const copied = () => {
          rememberCopy(progress.day, progress.best);
          this.savePage.tellCopy(progress.day);
          this.home.copied();
        };
        if (what === 'code') return showCode(code, copied);
        return void saveFile(code, progress.day).then((saved) => saved && copied());
      }
      case 'load': return void askCode(this.snapshot).then((kept) => kept && this.changeGame(kept));
      case 'open': return void openFile(this.snapshot).then((kept) => kept && this.changeGame(kept));
      case 'restore': {
        const before = previousGame();
        if (before) void askRestore(this.snapshot, before).then((kept) => kept && this.changeGame(kept));
        return;
      }
      case 'over':
      case 'no': return settings.ask(what === 'over');
      case 'sure': return this.changeGame();
    }
  }

  /** Another game, or a new one. Everything is loaded again, so nothing of the old one is left. */
  private changeGame(kept?: object): void {
    // A file picker can stay open while another tab changes the game we compared against.
    if (isBehind()) return location.reload();
    if (!replaceGame(kept)) return showNote('There is no room to load this game here. Your game now is unchanged.', TUNING.save.noteSeconds);
    try {
      if (kept) sessionStorage.setItem(LOADED, '1');
    } catch {
      // Then the game comes without a word.
    }
    location.reload();
  }

  /** The first words after the page has loaded, when there is something to say. */
  private tellLoaded(): void {
    if (outdated) return this.tellOutdated();
    if (testing()) return showSign('Practice game · Autosave off', TUNING.save.noteSeconds);
    let loaded = false;
    try {
      loaded = sessionStorage.getItem(LOADED) !== null;
      sessionStorage.removeItem(LOADED);
    } catch {
      // Nothing was loaded then, as far as anybody knows.
    }
    const { noteSeconds } = TUNING.save;
    if (loaded) showSign(`Loaded · ${this.placeName}`, noteSeconds);
    else if (isHomeScreenApp() && !keptGame()) showSign('Played in Safari? Tap Load', noteSeconds);
  }

  /** Another screen still lies over the truck, so a tap meant for it must not work the bowl. */
  private get covered(): boolean {
    return this.story.visible || this.evening?.visible || this.recipe?.visible || this.home.visible || this.stop.visible;
  }

  private goOn(): void {
    this.enter(this.snapshot.day, () => {
      this.day.goOn();
      this.lastFrame = performance.now();
    }, this.morningOver);
  }

  /** Where the game stands, in a few words. */
  private get placeName(): string {
    const { day, stop } = this.snapshot;
    return `day ${day}, ${PLACES[stop]}`;
  }

  /** Returns whether the game is safe on this phone. */
  private save(leaving = false): boolean {
    this.sinceSave = 0;
    if (testing()) return false;
    // Another tab is further along: show that game instead of undoing it.
    const result = saveProgress(this.day.progress);
    if (result === 'old' && !leaving) location.reload();
    if (result === 'blocked' && !this.warned) this.warn();
    return result === 'saved' && !outdated;
  }

  /** The game was opened without a connection, in a version from before the save. */
  private tellOutdated(): void {
    showNote('This is an older copy of the game. Your saved game is safe. Go online, close the game and open it again.', TUNING.save.outdatedSeconds);
  }

  private warn(): void {
    this.warned = true;
    showNote('This browser does not keep your game. In a private window it is gone when you close it.', 7);
  }

  private letGo(): void {
    this.heldKey = '';
    this.steady.stop();
    this.regrip = false;
    this.station = null;
    this.stations?.setHeld(null);
  }

  private greet(): void {
    if (this.touched) return;
    this.touched = true;
    keepSave();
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
    const place = computeLayout(width, height, readSafeArea(), window.devicePixelRatio || 1, this.day.sharedPairs);
    if (JSON.stringify(this.place) === JSON.stringify(place)) return;
    this.place = place;
    this.moved = true;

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
