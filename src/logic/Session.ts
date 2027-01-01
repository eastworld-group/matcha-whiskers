import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { BowlPoint, DrawWish, FoamStage, GameEvents, GameSnapshot, MixId, Pour } from '../shared/types';
import { canSwipe } from '../config/toppings';
import { fits, validStarts } from './drawWish';
import { foamRate, pawsFor, qualityOf, splashLimit, stageOf } from './foam';
import { StrokeTracker } from './StrokeTracker';

type Writable<T> = { -readonly [K in keyof T]: T[K] };
type Peel = Writable<NonNullable<GameSnapshot['peel']>>;
type State = Writable<Omit<GameSnapshot, 'whisk' | 'mix' | 'peel'>> & { peel: Peel | null; whisk: Writable<BowlPoint>; mix: Writable<NonNullable<GameSnapshot['mix']>> | null };

/** What the tools bought with coins do. */
export interface Boost {
  /** Party and humming bonuses shared by both whisks. */
  foam: number;
  /** Tool levels. */
  kettle: number;
  sieve: number;
}

/** A bowl that is not finished yet, as it is saved. */
export interface KeptBowl extends Pick<GameSnapshot, 'phase' | 'powder' | 'water' | 'foam' | 'foamStage' | 'milk' | 'ice' | 'fizz' | 'berries' | 'honey' | 'roast' | 'ube' | 'sugar' | 'sesame' | 'lemon' | 'helped' | 'pour'> {
  /** A repeat viewing also preserves the resting whisk, down to its position. */
  readonly pose?: Pick<GameSnapshot, 'whisk' | 'strokeSpeed' | 'strokeQuality' | 'steadiness' | 'cracked'>;
  readonly taps: number;
  /** Where the milk went: x, y, x, y... */
  readonly dabs: readonly number[];
  /** A drawing stays, even with some cream still in the bag. */
  readonly chestnut?: boolean;
  readonly spring?: boolean;
  readonly cheese?: boolean;
  readonly cream?: readonly number[];
  readonly drawn?: number;
  readonly starts?: readonly number[];
  readonly peel?: Readonly<Peel> & { readonly direction: number; readonly back: number };
  /** Enough to continue a hand move with the finger lifted. Piping still uses drawn and cream. */
  readonly mixing?: {
    readonly what: MixId;
    readonly origin?: BowlPoint;
    readonly progress: number;
    readonly stripe: number;
    readonly cracked: number;
    readonly twist: number;
    readonly twisted: number;
  };
}

const HAND_MOVES: ReadonlySet<string> = new Set<MixId>(['spring', 'cheese', 'honey', 'ube', 'soda', 'berry', 'sugar', 'sesame', 'lemon', 'apple']);
const isShare = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= 1;

/** A flattened stroke, including a little room for rounding at the rim. */
export function validCream(points: unknown, limit: number): points is number[] {
  if (!Array.isArray(points) || points.length % 2 || points.length > limit * 2) return false;
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i], y = points[i + 1];
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.hypot(x, y) > 1.01) return false;
  }
  return true;
}

/** A damaged save loses the hand move at most, never the game. */
const canGoOn = ({ what, progress, stripe, cracked, twist, twisted }: NonNullable<KeptBowl['mixing']>): boolean =>
  HAND_MOVES.has(what) && isShare(progress) &&
  (what !== 'spring' || progress < 1) &&
  isShare(stripe) && Number.isInteger(cracked) && cracked >= 0 && Number.isFinite(twist) && Number.isFinite(twisted);

/**
 * One bowl of matcha, from sifting to serving. Owns the snapshot and sends every game event.
 * Times are in milliseconds on one shared clock (performance.now). Late or repeated times are fine.
 */
export class Session {
  /** Follows the current order, even if the player changes tables mid-stroke. */
  wish: DrawWish | null = null;
  private readonly tracker = new StrokeTracker();
  private readonly state: State = {
    phase: 'sift',
    powder: 0,
    water: 0,
    foam: 0,
    foamStage: 0,
    whiskLevel: 0,
    easyToppings: false,
    oldFoam: null,
    whisk: { x: 0, y: 0 },
    whisking: false,
    strokeSpeed: 0,
    strokeQuality: 'idle',
    steadiness: 0,
    milk: 0,
    pouringMilk: false,
    ice: 0,
    fizz: false,
    berries: 0,
    honey: false,
    roast: false,
    ube: false,
    sugar: false,
    sesame: false,
    cracked: 0,
    lemon: false,
    chestnut: false,
    spring: false,
    cheese: false,
    peel: null,
    helped: false,
    pour: 0,
    band: 0,
    mix: null,
  };
  /** Where the last dab of milk landed. */
  private readonly dab = { x: 0, y: 0 };
  private readonly dabs: number[] = [];
  private readonly cream: number[] = [];
  private readonly starts: number[] = [];
  private strokeStart = 0;
  private swipeStart = 0;
  /** Peeling borrows the pointer, leaving the position of the tea tool alone. */
  private readonly restingWhisk = { x: 0, y: 0 };
  private direction = 0;
  private back = 0;
  private clock: number | null = null;
  /** Time of the last finger reading. Kept apart from frames, so frame timing never changes a stroke. */
  private reading = 0;
  private held = false;
  private pouring = false;
  /** A helper pours and stops by itself: how fast, and how far below the fill line. */
  private helped = false;
  private helpSpeed = 1;
  private helpShort = 0;
  /** Way of the finger on this stripe of syrup, in half bowls, and whether it counts already. */
  private shootFrom: BowlPoint | null = null;
  private stripe = 0;
  /** Way of the finger since the lemon last turned the other way, and which way counted last. */
  private twist = 0;
  private twisted = 0;
  private taps = 0;
  private servedAt = 0;
  private lastSplash = -Infinity;

  constructor(
    private readonly bus: EventBus<GameEvents>,
    private readonly boost: Readonly<Boost> = { foam: 1, kettle: 0, sieve: 0 },
    private readonly bakePies?: (flower: boolean) => void,
  ) {
    this.fresh();
  }

  get snapshot(): GameSnapshot {
    return this.state;
  }

  /** A helper must leave the apple crate alone while the player is working. */
  get busy(): boolean {
    return this.held || !!this.state.mix || this.state.pouringMilk || this.state.whisking;
  }

  set easyToppings(on: boolean) {
    const { mix } = this.state;
    this.state.easyToppings = on;
    // The classic mode expects a whole number of picked leaves.
    if (!on && mix?.what === 'spring') {
      const count = TUNING.mix.spring.shoots.length;
      mix.progress = Math.min(count - 1, Math.floor(mix.progress * count + NEARLY)) / count;
    }
  }

  /** The station can be dragged straight into the bowl, or tapped a second time. */
  finishSwipe(): boolean {
    const { mix, easyToppings } = this.state;
    if (!easyToppings || !mix || !canSwipe(mix.what)) return false;
    this.swipe(1);
    return true;
  }

  private swipe(share: number): void {
    const { mix } = this.state;
    if (!mix || share <= 0) return;
    if (mix.what === 'chestnut') {
      const to = mix.progress + share;
      if (to >= 1 - NEARLY && this.wish) {
        // A partial spiral may have come from a save. Stamp only the current order.
        this.cream.length = this.starts.length = this.strokeStart = 0;
        this.bus.emit('clearCream', undefined);
        this.helpDraw(this.wish);
      } else this.spiral(to);
    }
    this.mixOn(share);
  }

  equipWhisk(level: number, oldFoam: number | null = null): void {
    this.tracker.level = this.state.whiskLevel = level;
    this.state.oldFoam = level > 0 && oldFoam !== null ? Math.min(this.state.foam, Math.max(0, oldFoam)) : null;
  }

  /** Finger down on the bowl area. `at` may lie outside the bowl. */
  press(at: BowlPoint, timeMs: number): void {
    this.step(timeMs);
    this.held = true;
    if (this.state.mix) {
      if (this.state.mix.what === 'cheese') this.reading = timeMs;
      return this.beginMix(at);
    }
    switch (this.state.phase) {
      case 'sift':
        this.sift();
        break;
      case 'pour':
        this.helped = false;
        if (this.pouring) break;
        this.pouring = true;
        this.bus.emit('pourStart', undefined);
        break;
      case 'whisk':
        this.beginWhisking(at, timeMs);
        break;
      case 'milk':
        this.pourMilk(at);
        break;
      case 'served':
        if (timeMs - this.servedAt >= TUNING.serve.replayDelay * 1000) this.replay();
        break;
    }
  }

  /** Swaps the whisk for the milk jug. Works from the first stroke on. */
  takeMilk(timeMs: number): boolean {
    this.step(timeMs);
    // The jug also takes the place of a taste that was tapped by mistake.
    if (this.state.peel || (this.state.phase !== 'whisk' && !(this.state.phase === 'milk' && this.state.mix))) return false;
    this.tracker.reset();
    this.held = false;
    this.readTracker();
    this.state.whisking = false;
    this.undoMix();
    this.state.phase = 'milk';
    return true;
  }

  dropIce(timeMs: number): boolean {
    this.step(timeMs);
    const { state } = this;
    if (state.roast || state.peel || (state.phase !== 'whisk' && state.phase !== 'milk')) return false;
    const undone = state.mix !== null;
    if (undone) {
      this.undoMix();
      this.held = false;
    }
    if (state.ice >= TUNING.ice.most) return undone;
    state.ice += 1;
    this.bus.emit('ice', { count: state.ice });
    return true;
  }

  /** Starts a hand move over the bowl. The same button again helps along. */
  startMix(what: MixId, timeMs: number): boolean {
    this.step(timeMs);
    const { state } = this;
    if (what === 'apple') {
      if (state.mix && !state.peel) return false;
      if (!state.peel) {
        Object.assign(this.restingWhisk, state.whisk);
        state.mix = { what, progress: 0, held: false };
        state.peel = { turn: 0, ribbon: 0, cut: 0 };
        this.direction = this.back = 0;
        this.bus.emit('mix', { what, progress: 0 });
        return true;
      }
    } else if (!this.takes(what)) return false;
    if (state.mix?.what === what) {
      if (this.finishSwipe()) return true;
      const share = 1 / (what === 'spring' ? TUNING.mix.spring.shoots.length : TUNING.mix.buttonTaps);
      if (what === 'spring') this.shootFrom = null;
      if (what === 'apple') {
        this.dropRibbon();
        state.peel!.ribbon = share;
        this.dropRibbon();
      }
      if (what === 'chestnut') this.spiral(state.mix.progress + share);
      this.mixOn(share);
      return true;
    }
    this.undoMix();
    this.tracker.reset();
    this.held = false;
    this.readTracker();
    state.whisking = state.pouringMilk = false;
    state.whisk.x = state.whisk.y = 0;
    state.mix = { what, progress: 0, held: false };
    state.cracked = 0;
    this.stripe = this.twist = this.twisted = 0;
    this.bus.emit('mix', { what, progress: 0 });
    return true;
  }

  /** Puts something in at once, the way a helping cat does. */
  add(what: Exclude<MixId, 'apple'>, timeMs: number, draw?: DrawWish): boolean {
    this.step(timeMs);
    if (!this.takes(what)) return false;
    if (what !== 'chestnut' || this.state.mix?.what !== 'chestnut') this.undoMix();
    if (what === 'chestnut') {
      if (draw) this.helpDraw(draw);
      else this.spiral(1);
    }
    this.bus.emit('mix', { what, progress: 1 });
    this.state.helped = true;
    this.putIn(what);
    return true;
  }

  cancelMix(): boolean {
    if (!this.state.mix || this.state.peel) return false;
    this.held = false;
    this.undoMix();
    return true;
  }

  /** Changing tools takes an unfinished drawing off the tea. */
  private undoMix(): void {
    if (this.state.mix?.what === 'chestnut') this.strokeStart = this.starts.length = this.cream.length = 0;
    this.state.peel = null;
    this.state.mix = null;
  }

  private takes(what: Exclude<MixId, 'apple'>): boolean {
    const { state } = this;
    if (state.roast || state.peel) return false;
    if (state.phase !== 'whisk' && state.phase !== 'milk') return false;
    return what === 'soda' ? !state.fizz : what === 'berry' ? state.berries === 0 : !state[what];
  }

  private putIn(what: MixId): void {
    const { state } = this;
    state.mix = null;
    this.held = false;
    if (what === 'apple') {
      const peel = state.peel!;
      const whole = peel.cut === 0 && peel.ribbon >= 1 - NEARLY;
      state.peel = null;
      Object.assign(state.whisk, this.restingWhisk);
      if (peel.ribbon) this.bus.emit('peeled', { whole });
      this.bakePies?.(whole);
      return;
    }
    if (what === 'soda') {
      state.fizz = true;
      this.bus.emit('fizz', undefined);
    } else if (what === 'berry') {
      state.berries = TUNING.berries.most;
      this.bus.emit('berry', { count: state.berries });
    } else {
      state[what] = true;
      this.bus.emit(what, undefined);
    }
  }

  private beginMix(at: BowlPoint): void {
    const mix = this.state.mix!;
    mix.held = true;
    this.placeWhisk(at);
    if (this.state.easyToppings && canSwipe(mix.what)) {
      this.swipeStart = mix.progress;
      return;
    }
    // A saved partial stripe can still be finished. A full one needs a new touch.
    if (this.stripe === 1) this.stripe = 0;
    if (mix.what === 'cheese' && !mix.origin && !mix.progress) mix.origin = { ...this.state.whisk };
    if (mix.what === 'chestnut') this.strokeStart = this.cream.length;
    if (mix.what === 'spring') {
      const { shoots, reach } = TUNING.mix.spring;
      const { foot } = shoots[Math.round(mix.progress * shoots.length)]!;
      this.shootFrom = Math.hypot(at.x - foot.x, at.y - foot.y) <= reach ? { ...at } : null;
    }
    if (mix.what === 'berry') this.mixOn(1 / TUNING.mix.berry.taps);
    if (mix.what === 'sesame') this.crack(this.state.whisk, this.state.whisk);
  }

  /** Every hand move is a different way of the finger. */
  private workMix(at: BowlPoint, timeMs: number): void {
    const { mix, whisk } = this.state;
    const { x, y } = whisk;
    this.placeWhisk(at);
    if (mix && this.state.easyToppings && canSwipe(mix.what)) {
      const travel = Math.hypot(whisk.x - x, whisk.y - y);
      return this.swipe(travel / TUNING.mix.swipe.distance[this.state.whiskLevel]!);
    }
    if (mix?.what === 'spring') {
      if (!this.shootFrom) return;
      const { shoots, reach, travel } = TUNING.mix.spring;
      const { foot, tip } = shoots[Math.round(mix.progress * shoots.length)]!;
      const dx = tip.x - foot.x, dy = tip.y - foot.y;
      const sx = at.x - this.shootFrom.x, sy = at.y - this.shootFrom.y;
      // Project the stroke along the stem. Even a fast swipe past the tip counts.
      const along = (sx * dx + sy * dy) / (dx * dx + dy * dy);
      if (along >= travel && Math.abs(sx * dy - sy * dx) <= reach * Math.hypot(dx, dy)) {
        this.shootFrom = null;
        this.mixOn(1 / shoots.length);
      }
      return;
    }
    if (mix!.what === 'cheese') {
      const { speed, gap, way } = TUNING.mix.cheese;
      const travel = Math.hypot(whisk.x - x, whisk.y - y);
      return this.mixOn(Math.min(travel, speed * Math.min(gap, this.sinceReading(timeMs))) / way);
    }
    if (mix!.what === 'apple') return this.peelApple(x, y);
    if (mix!.what === 'chestnut') return this.pipe(x, y);
    if (mix!.what === 'sesame') return this.crack({ x, y }, whisk);
    if (mix!.what === 'lemon') return this.turnLemon(whisk.x - x);
    const dx = Math.abs(whisk.x - x);
    const dy = Math.abs(whisk.y - y);
    const { honey, soda, sugar, across } = TUNING.mix;
    if (mix!.what === 'sugar') return this.drawStripe(Math.hypot(dx, dy) / sugar.way);
    if (mix!.what === 'soda') this.mixOn((dy + dx * across) / soda.way);
    if (mix!.what !== 'honey' || Math.min(Math.hypot(x, y), Math.hypot(whisk.x, whisk.y)) < honey.inner) return;
    const turn = Math.abs(Math.atan2(x * whisk.y - y * whisk.x, x * whisk.x + y * whisk.y));
    this.mixOn(turn / (honey.turns * Math.PI * 2));
  }

  private dropRibbon(): void {
    const peel = this.state.peel!;
    if (!peel.ribbon) return;
    peel.cut++;
    peel.ribbon = this.direction = this.back = 0;
    this.bus.emit('peeled', { whole: false });
  }

  private peelApple(x: number, y: number): void {
    const { peel, whisk } = this.state;
    const { inner, wobble, turns } = TUNING.mix.apple;
    if (Math.min(Math.hypot(x, y), Math.hypot(whisk.x, whisk.y)) < inner) return;
    const turn = Math.atan2(x * whisk.y - y * whisk.x, x * whisk.x + y * whisk.y) / (Math.PI * 2);
    if (!turn) return;
    peel!.turn += turn;
    if (!this.direction) this.direction = Math.sign(turn);
    // Returning over the same piece neither shortens it nor peels it twice.
    let advance = turn * this.direction - this.back;
    if (advance < -wobble) {
      this.dropRibbon();
      this.direction = Math.sign(turn);
      advance = -advance;
    }
    this.back = Math.max(0, -advance);
    if (advance <= 0) return;
    const share = advance / turns;
    peel!.ribbon = Math.min(1, peel!.ribbon + share);
    this.mixOn(share);
  }

  /** Dabs at equal distances along the stroke, even if the finger was read very often or hardly at all. */
  private pipe(x: number, y: number): void {
    const { mix, whisk } = this.state;
    const { way, dabs } = TUNING.mix.chestnut;
    const dx = whisk.x - x;
    const dy = whisk.y - y;
    const share = Math.hypot(dx, dy) / way;
    if (!share) return;
    const from = mix!.progress;
    const end = Math.min(1, from + share);
    for (let i = this.cream.length / 2 + 1; i <= end * dabs + NEARLY; i++) {
      const t = Math.min(1, (i / dabs - from) / share);
      this.dabCream(x + dx * t, y + dy * t);
    }
    this.mixOn(share);
  }

  /** The button and Sumi draw the same spiral, a little at a time or all at once. */
  private spiral(to: number): void {
    const { dabs, reach, turns } = TUNING.mix.chestnut;
    for (let i = this.cream.length / 2 + 1; i <= Math.min(1, to) * dabs + NEARLY; i++) {
      const radius = reach * i / dabs;
      const turn = turns * Math.PI * 2 * i / dabs;
      this.dabCream(Math.cos(turn) * radius, Math.sin(turn) * radius);
    }
  }

  private dabCream(x: number, y: number): void {
    if (this.cream.length === this.strokeStart) this.starts.push(this.strokeStart / 2);
    this.cream.push(x, y);
    this.bus.emit('cream', { at: { x, y } });
  }

  /** A tap leaves a dot. Only this guest's wish can finish a bag early. */
  private endStroke(wish: DrawWish): void {
    const { whisk } = this.state;
    if (this.cream.length === this.strokeStart) {
      this.dabCream(whisk.x, whisk.y);
      this.mixOn(1 / TUNING.mix.chestnut.dabs);
    }
    if (this.state.mix && fits(this.cream, this.starts, wish)) this.mixOn(1);
  }

  /** Sumi uses the same cream and the same test as the player. */
  private helpDraw(what: DrawWish): void {
    const { strokes, helperRadius } = TUNING.mix.drawing;
    const { dabs } = TUNING.mix.chestnut;
    const count = what === 'ring' ? 1 : strokes;
    for (let s = 0; s < count; s++) {
      this.strokeStart = this.cream.length;
      const y = count === 1 ? 0 : helperRadius * (s / (count - 1) - 0.5);
      if (what === 'dots') this.dabCream(0, y);
      else for (let i = 0; i < dabs / count; i++) {
        const t = i / (dabs / count - 1);
        if (what === 'stripes') this.dabCream(helperRadius * (2 * t - 1), y);
        else this.dabCream(helperRadius * Math.cos(t * Math.PI * 2), helperRadius * Math.sin(t * Math.PI * 2));
      }
    }
  }

  /** Keep every dab when another guest may ask for this drawing. Sampling
   * could lose a dot or move an endpoint across the threshold for a stripe. */
  drawing(keepStrokes: boolean): Pick<KeptBowl, 'cream' | 'starts'> {
    const count = this.cream.length / 2;
    if (!this.state.chestnut || !count) return {};
    if (keepStrokes) return { cream: [...this.cream], starts: [...this.starts] };
    // Ordinary bowls keep the smaller picture, rounded to a hundredth of the radius.
    const n = Math.min(count, TUNING.mix.chestnut.kept);
    const points: number[] = [];
    for (let i = 0; i < n; i++) {
      const at = 2 * (Math.floor((i + 1) * count / n) - 1);
      // JSON has only one zero, so don't carry a negative zero on the phone.
      points.push(Math.round(this.cream[at]! * 100) / 100 || 0, Math.round(this.cream[at + 1]! * 100) / 100 || 0);
    }
    return { cream: points };
  }

  /** One long stroke is one stripe, however long it gets. The next one needs a new touch. */
  private drawStripe(share: number): void {
    const before = this.stripe;
    this.stripe = Math.min(1, before + share);
    this.mixOn((this.stripe - before) / TUNING.mix.sugar.stripes);
  }

  /** Back and forth: only a turn the other way brings more juice. */
  private turnLemon(way: number): void {
    const { sweep, turns } = TUNING.mix.lemon;
    if (way * this.twist < 0) this.twist = 0;
    this.twist += way;
    const side = Math.sign(this.twist);
    if (Math.abs(this.twist) < sweep || side === this.twisted) return;
    this.twisted = side;
    this.mixOn(1 / turns);
  }

  /** Every seed the finger passes on its way cracks. */
  private crack(from: BowlPoint, to: BowlPoint): void {
    const { seeds, reach } = TUNING.mix.sesame;
    const { state } = this;
    const [wx, wy] = [to.x - from.x, to.y - from.y];
    const long = wx * wx + wy * wy;
    let hits = 0;
    for (let i = 0; i < seeds.length; i++) {
      if (state.cracked & (1 << i)) continue;
      const { x, y } = seeds[i]!;
      const t = long > 0 ? Math.min(1, Math.max(0, ((x - from.x) * wx + (y - from.y) * wy) / long)) : 0;
      if (Math.hypot(from.x + wx * t - x, from.y + wy * t - y) > reach) continue;
      state.cracked |= 1 << i;
      hits += 1;
    }
    if (hits) this.mixOn(hits / seeds.length);
  }

  /** The button cracks some as well, so that the seeds on the tea always tell how far it is. */
  private crackAlong(): void {
    const { seeds } = TUNING.mix.sesame;
    const { state } = this;
    let done = 0;
    for (let i = 0; i < seeds.length; i++) if (state.cracked & (1 << i)) done += 1;
    // A partial swipe must leave at least one seed for a return to manual grinding.
    const target = Math.floor(state.mix!.progress * seeds.length + NEARLY);
    for (let i = 0; i < seeds.length && done < target; i++) {
      if (state.cracked & (1 << i)) continue;
      state.cracked |= 1 << i;
      done += 1;
    }
  }

  private mixOn(share: number): void {
    const mix = this.state.mix!;
    const { steps } = TUNING.mix;
    const before = Math.floor(mix.progress * steps + NEARLY);
    mix.progress = mix.progress + share > 1 - NEARLY ? 1 : mix.progress + share;
    const { what, progress } = mix;
    if (what === 'sesame') this.crackAlong();
    if (Math.floor(progress * steps + NEARLY) > before) this.bus.emit('mix', { what, progress });
    if (progress > 1 - NEARLY) this.putIn(what);
  }

  /** The bowl as it is now, for saving. A bowl that is on its way out is not kept. */
  get kept(): KeptBowl | null {
    return this.state.phase === 'served' ? null : this.keepBowl(false);
  }

  /** Keep even a bowl on its way out while the player watches the film again. */
  keepBowl(forFilm: boolean): KeptBowl {
    const { whisk, strokeSpeed, strokeQuality, steadiness, cracked } = this.state;
    const { phase, powder, water, foam, foamStage, milk, ice, fizz, berries, honey, roast, ube, sugar, sesame, lemon, chestnut, mix, helped, pour } = this.state;
    return {
      phase, powder, water, foam, foamStage, milk, ice, fizz, berries, honey, roast, ube, sugar, sesame, lemon, helped, pour, taps: this.taps, dabs: [...this.dabs],
      ...(forFilm && { pose: { whisk: { ...whisk }, strokeSpeed, strokeQuality, steadiness, cracked } }),
      ...(this.state.spring && { spring: true }),
      cheese: this.state.cheese, chestnut, cream: [...this.cream], starts: [...this.starts],
      ...(this.state.peel && { peel: { ...this.state.peel, direction: this.direction, back: this.back } }),
      ...(mix && (mix.what === 'chestnut' ? { drawn: mix.progress } : {
        mixing: { what: mix.what, origin: mix.origin, progress: mix.progress, stripe: this.stripe, cracked: this.state.cracked, twist: this.twist, twisted: this.twisted },
      })),
    };
  }

  /** Puts a saved bowl back on the counter. */
  bringBack({ taps, dabs, pose, cream = [], starts, drawn, mixing, peel, ...bowl }: KeptBowl): void {
    this.fresh();
    // Which whisk it is, the shop knows.
    const { whiskLevel, oldFoam, easyToppings } = this.state;
    Object.assign(this.state, bowl, { whiskLevel, oldFoam, easyToppings });
    if (pose && [pose.whisk?.x, pose.whisk?.y, pose.strokeSpeed, pose.steadiness, pose.cracked].every(Number.isFinite)
        && ['idle', 'slow', 'good', 'wild'].includes(pose.strokeQuality)) {
      this.state.whisk.x = pose.whisk.x;
      this.state.whisk.y = pose.whisk.y;
      this.state.strokeSpeed = pose.strokeSpeed;
      this.state.strokeQuality = pose.strokeQuality;
      this.state.steadiness = pose.steadiness;
      this.state.cracked = pose.cracked;
    }
    if (bowl.roast && (bowl.fizz || bowl.berries > 0 || bowl.ube || bowl.lemon || bowl.chestnut || bowl.sesame || bowl.sugar)) {
      // In older versions these were stronger than the roast. What the player made stays what it was.
      this.state.roast = false;
    }
    if (this.state.roast) {
      // Milder tastes could lie under the roast. Keep the tea, foam and milk.
      this.state.ice = this.state.berries = 0;
      this.state.fizz = this.state.honey = this.state.ube = this.state.sugar = false;
      this.state.sesame = this.state.lemon = this.state.chestnut = this.state.cheese = false;
      // A helper may have shaken the old pan. Only help with milk counts now.
      if (!bowl.milk) this.state.helped = false;
    }
    this.taps = taps;
    this.dabs.push(...dabs);
    const { dabs: limit } = TUNING.mix.chestnut;
    if (!this.state.roast && validCream(cream, limit)) {
      if (validStarts(starts, cream)) {
        this.starts.push(...starts);
      }
      if (bowl.chestnut) this.cream.push(...cream);
      else if (isShare(drawn) && drawn < 1 && cream.length === 2 * Math.floor(drawn * limit + NEARLY)) {
        this.cream.push(...cream);
        this.state.mix = { what: 'chestnut', progress: drawn, held: false };
        return;
      }
    }
    if (!this.cream.length) this.starts.length = 0;
    if (mixing && canGoOn(mixing) && (!bowl.roast || mixing.what === 'apple')) {
      if (mixing.what === 'apple') {
        if (mixing.progress >= 1) return;
        Object.assign(this.restingWhisk, this.state.whisk);
        const { progress } = mixing;
        const { turns, wobble: slip } = TUNING.mix.apple;
        if (peel && Number.isFinite(peel.turn) && Math.abs(peel.turn) <= turns + slip &&
            Number.isSafeInteger(peel.cut) && peel.cut >= 0 && peel.back <= slip &&
            isShare(peel.ribbon) && peel.ribbon <= progress + NEARLY && isShare(peel.back) &&
            (peel.direction === 1 || peel.direction === -1 || peel.direction === 0)) {
          this.state.peel = { turn: peel.turn, ribbon: peel.ribbon, cut: peel.cut };
          this.direction = peel.direction;
          this.back = peel.back;
        } else {
          // Keep the peeled share even if the hanging ribbon was damaged.
          this.state.peel = { turn: 0, ribbon: 0, cut: Number(progress > 0) };
          this.direction = this.back = 0;
        }
      }
      this.state.mix = { what: mixing.what, progress: mixing.progress, held: false };
      if (mixing.what === 'spring') this.easyToppings = easyToppings;
      const origin = mixing.origin;
      if (mixing.what === 'cheese' && origin && Number.isFinite(origin.x) && Number.isFinite(origin.y)
          && Math.hypot(origin.x, origin.y) <= 1 + NEARLY) this.state.mix.origin = origin;
      this.state.cracked = mixing.cracked;
      this.stripe = mixing.stripe;
      this.twist = mixing.twist;
      this.twisted = mixing.twisted;
    }
  }

  /** Tells about the milk and cream already on the tea, for a view that was not here before. */
  retellMilk(): void {
    for (let i = 0; i + 1 < this.dabs.length; i += 2) this.bus.emit('milk', { at: { x: this.dabs[i]!, y: this.dabs[i + 1]! } });
    for (let i = 0; i + 1 < this.cream.length; i += 2) this.bus.emit('cream', { at: { x: this.cream[i]!, y: this.cream[i + 1]! } });
  }

  /** A helping cat whisks until the tea is done. The silky part is left to the player. */
  helpWhisk(foam: number): void {
    const { state } = this;
    if (state.phase !== 'whisk' || this.held || state.foamStage >= TUNING.serve.done) return;
    state.foam = Math.min(1, state.foam + foam);
    // Soba contributes the same work to both bowls, independent of the player's whisk.
    if (state.oldFoam !== null) state.oldFoam = Math.min(state.foam, state.oldFoam + foam);
    this.reachStage();
  }

  /** A helping cat pours the milk in a little spiral. `share` is how much of the jug. */
  helpMilk(share: number): void {
    const { state } = this;
    if (state.phase !== 'milk' || this.held) return;
    state.helped = true;
    const from = state.milk;
    state.milk = Math.min(TUNING.art.least + 0.1, from + share);
    for (let at = Math.ceil(from * HELP_DABS) / HELP_DABS; at < state.milk; at += 1 / HELP_DABS) {
      const turn = at * 40;
      this.land(Math.cos(turn) * at * 1.1, Math.sin(turn) * at * 1.1);
    }
  }

  /** A helping cat does one shake of the sifter. */
  helpSift(): void {
    if (this.state.phase === 'sift') this.sift();
  }

  /** A helping cat pours, at her own speed, and stops this far below the fill line. */
  helpPour(speed: number, short: number): void {
    if (this.state.phase !== 'pour' || this.pouring) return;
    this.pouring = true;
    this.helped = true;
    this.helpSpeed = speed;
    this.helpShort = short;
    this.bus.emit('pourStart', undefined);
  }

  move(at: BowlPoint, timeMs: number): void {
    if (this.held && this.state.mix) {
      this.step(timeMs);
      if (this.state.mix) this.workMix(at, timeMs);
      return;
    }
    if (this.held && this.state.phase === 'milk') {
      this.step(timeMs);
      this.pourMilk(at);
      return;
    }
    if (!this.held || this.state.phase !== 'whisk') return;
    // A finger still down when the bowl fills up can go straight on to whisking.
    if (!this.tracker.touching) {
      this.step(timeMs);
      this.beginWhisking(at, timeMs);
      return;
    }
    const dt = this.sinceReading(timeMs);
    this.elapse(timeMs);
    const { x, y } = this.state.whisk;
    this.placeWhisk(at);
    const turned = this.tracker.move(this.state.whisk, dt);
    this.readTracker();
    if (this.state.whisk.x !== x || this.state.whisk.y !== y) this.growFoam(dt);
    if (turned) {
      this.bus.emit('stroke', {
        at: { x: this.tracker.turnX, y: this.tracker.turnY },
        speed: this.state.strokeSpeed,
        quality: this.state.strokeQuality,
      });
    }
    if (this.state.strokeQuality === 'wild') this.splash();
  }

  /** The player lifted the finger. */
  release(timeMs: number): void {
    this.letGo(timeMs, true);
  }

  /** The phone took the finger away (a call, a gesture, a hidden page). A pour can go on afterwards. */
  cancel(timeMs: number): void {
    this.letGo(timeMs, false);
    // Nothing moves any more, so nothing is heard either.
    this.state.strokeSpeed = 0;
  }

  /** Lets time pass without anything happening. */
  skip(timeMs: number): void {
    this.elapse(timeMs);
  }

  /** Call once per frame. */
  step(timeMs: number): void {
    const dt = this.elapse(timeMs);
    if (dt === 0) return;
    if (this.state.peel) {
      this.reading += dt * 1000;
      return;
    }
    if (this.state.mix?.held && this.state.mix.what === 'ube') {
      this.mixOn(growthTime(dt) / TUNING.mix.ube.seconds);
    } else if (this.pouring) {
      const { secondsToFull, fillLine, slow, slowFrom } = TUNING.pour;
      const { water } = this.state;
      const top = this.helped ? Math.max(fillLine - this.helpShort, water) : 1;
      const speed = this.helped ? this.helpSpeed : Math.abs(water - fillLine) < slowFrom ? slow[this.boost.kettle]! : 1;
      this.state.water = Math.min(top, water + (growthTime(dt) * speed) / secondsToFull);
      if (this.state.water >= top) this.endPour();
    } else if (this.state.pouringMilk) {
      this.state.milk = Math.min(1, this.state.milk + dt / TUNING.milk.secondsToEmpty);
      if (this.state.milk === 1) this.state.pouringMilk = false;
    } else if (this.state.phase === 'whisk') {
      const quiet = Math.max(0, timeMs - this.reading) / 1000;
      this.state.strokeSpeed = this.tracker.speedAfter(quiet);
      this.state.strokeQuality = qualityOf(this.state.strokeSpeed, this.state.whiskLevel);
    }
  }

  /** Takes the bowl away. Whether the tea is done is up to `DayRun`. */
  serve(timeMs: number): boolean {
    this.step(timeMs);
    const { state } = this;
    if (state.phase !== 'whisk' && state.phase !== 'milk') return false;
    this.tracker.reset();
    state.phase = 'served';
    state.oldFoam = null;
    this.undoMix();
    state.pouringMilk = false;
    state.whisking = false;
    this.readTracker();
    this.servedAt = timeMs;
    this.bus.emit('served', { paws: pawsFor(state.foamStage), foamStage: state.foamStage });
    return true;
  }

  /** Throws away the bowl, whatever is in it, and starts with a clean one. */
  restart(roast = false): void {
    if (this.pouring) this.endPour(false);
    this.fresh();
    this.state.roast = roast;
    this.bus.emit('replay', undefined);
    if (roast) this.bus.emit('roast', undefined);
  }

  replay(): void {
    if (this.state.phase !== 'served') return;
    this.fresh();
    this.bus.emit('replay', undefined);
  }

  private fresh(): void {
    const { state } = this;
    this.tracker.reset();
    this.held = false;
    this.pouring = false;
    this.helped = false;
    this.taps = 0;
    this.lastSplash = -Infinity;
    state.phase = 'sift';
    state.powder = 0;
    state.water = 0;
    state.foam = 0;
    state.oldFoam = null;
    state.foamStage = 0;
    state.whisk.x = 0;
    state.whisk.y = 0;
    state.whisking = false;
    state.milk = 0;
    state.pouringMilk = false;
    state.ice = 0;
    state.fizz = false;
    state.berries = 0;
    state.honey = false;
    state.roast = false;
    state.ube = false;
    state.sugar = false;
    state.sesame = false;
    state.cracked = 0;
    state.lemon = false;
    state.chestnut = false;
    state.spring = false;
    this.shootFrom = null;
    state.cheese = false;
    state.peel = null;
    this.starts.length = this.strokeStart = 0;
    state.helped = false;
    state.pour = 0;
    state.band = TUNING.pour.band[this.boost.kettle]!;
    state.mix = null;
    this.dabs.length = 0;
    this.cream.length = 0;
    this.readTracker();
  }

  /** Milk lands where the finger is, in dabs that touch each other. */
  private pourMilk(at: BowlPoint): void {
    const { state, dab } = this;
    if (state.milk >= 1) return;
    const first = !state.pouringMilk;
    state.pouringMilk = true;
    this.placeWhisk(at);
    const { x, y } = state.whisk;
    const way = Math.hypot(x - dab.x, y - dab.y);
    const steps = first ? 1 : Math.floor(way / TUNING.milk.dabEvery);
    const { x: fromX, y: fromY } = dab;
    for (let i = 1; i <= steps; i++) {
      dab.x = first ? x : fromX + ((x - fromX) * i) / steps;
      dab.y = first ? y : fromY + ((y - fromY) * i) / steps;
      this.land(dab.x, dab.y);
    }
  }

  private land(x: number, y: number): void {
    // More than this is never shown.
    if (this.dabs.length >= TUNING.bowl.dabs * 2) this.dabs.splice(0, 2);
    this.dabs.push(Math.round(x * 100) / 100, Math.round(y * 100) / 100);
    this.bus.emit('milk', { at: { x, y } });
  }

  private letGo(timeMs: number, onPurpose: boolean): void {
    this.step(timeMs);
    this.held = false;
    if (this.state.mix?.what === 'apple') {
      if (onPurpose && this.state.mix.held) this.dropRibbon();
      this.state.mix.held = false;
      return;
    }
    if (this.pouring && !this.helped) this.endPour(onPurpose);
    this.tracker.end();
    this.state.whisking = false;
    this.state.pouringMilk = false;
    if (this.state.mix) {
      const { mix } = this.state;
      if (onPurpose && mix.held) {
        this.stripe = 0;
        if (!this.state.easyToppings && mix.what === 'chestnut' && this.wish) this.endStroke(this.wish);
        // Returning players can still tap out the three dots or squash berries.
        if (this.state.easyToppings && mix.progress === this.swipeStart) {
          if (mix.what === 'berry') this.swipe(1 / TUNING.mix.berry.taps);
          if (mix.what === 'chestnut' && this.wish === 'dots') this.swipe(1 / TUNING.mix.drawing.strokes);
        }
      }
      mix.held = false;
    }
  }

  /** Seconds since the last finger reading. Zero for repeated or late ones. */
  private sinceReading(timeMs: number): number {
    const dt = Math.max(0, timeMs - this.reading) / 1000;
    this.reading = Math.max(this.reading, timeMs);
    return dt;
  }

  /** Seconds since the last call. Never negative, and zero for repeated or late times. */
  private elapse(timeMs: number): number {
    if (this.clock === null) this.clock = timeMs;
    const dt = Math.max(0, timeMs - this.clock) / 1000;
    this.clock = Math.max(this.clock, timeMs);
    return dt;
  }

  private sift(): void {
    this.taps += 1;
    const taps = TUNING.sift.taps[this.boost.sieve]!;
    this.state.powder = Math.min(1, this.taps / taps);
    if (this.taps >= taps) this.state.phase = 'pour';
    this.bus.emit('sift', { powder: this.state.powder });
  }

  private endPour(onPurpose = true): void {
    const { water, band } = this.state;
    const { fillLine, nearRange, minimum } = TUNING.pour;
    const { helped } = this;
    this.pouring = false;
    this.helped = false;
    const done = onPurpose && water >= minimum;
    const far = Math.abs(water - fillLine) - NEARLY;
    const pour: Pour = !done || far > nearRange ? 0 : far > band ? 1 : 2;
    if (done) {
      this.state.phase = 'whisk';
      this.state.pour = pour;
    }
    this.bus.emit('pourEnd', { water, nearLine: pour > 0, helped, pour });
  }

  private beginWhisking(at: BowlPoint, timeMs: number): void {
    this.tracker.wait(this.sinceReading(timeMs));
    this.placeWhisk(at);
    this.tracker.begin(this.state.whisk);
    this.state.whisking = true;
  }

  /** Under the finger, or at the rim when the finger is outside the bowl. */
  private placeWhisk(at: BowlPoint): void {
    const pull = Math.max(1, Math.hypot(at.x, at.y));
    this.state.whisk.x = at.x / pull;
    this.state.whisk.y = at.y / pull;
  }

  /** Foam only grows with movement, over the time that movement took. */
  private growFoam(dt: number): void {
    const { state } = this;
    const { whiskLevel, strokeSpeed, steadiness, oldFoam } = state;
    const { power } = TUNING.upgrades.whisk;
    const time = growthTime(dt) * this.boost.foam;
    const rate = foamRate(strokeSpeed, steadiness, whiskLevel) * power[whiskLevel]!;
    state.foam = Math.min(1, state.foam + rate * time);
    if (oldFoam !== null) {
      const previous = whiskLevel - 1;
      const oldRate = foamRate(strokeSpeed, this.tracker.previousSteadiness, previous) * power[previous]!;
      state.oldFoam = Math.min(state.foam, oldFoam + oldRate * time);
    }
    this.reachStage();
  }

  private reachStage(): void {
    const { state } = this;
    const reached = stageOf(state.foam);
    while (state.foamStage < reached) {
      state.foamStage = (state.foamStage + 1) as FoamStage;
      this.bus.emit('foamStage', { stage: state.foamStage });
    }
  }

  private splash(): void {
    const now = this.reading;
    const { cooldown, minimumStrength } = TUNING.splash;
    if (now - this.lastSplash < cooldown * 1000) return;
    this.lastSplash = now;
    const over = this.state.strokeSpeed / splashLimit(this.state.whiskLevel) - 1;
    this.bus.emit('splash', {
      at: { x: this.state.whisk.x, y: this.state.whisk.y },
      strength: Math.min(1, minimumStrength + over),
    });
  }

  private readTracker(): void {
    this.state.strokeSpeed = this.tracker.speed;
    this.state.strokeQuality = qualityOf(this.tracker.speed, this.state.whiskLevel);
    this.state.steadiness = this.tracker.steadiness;
  }
}

/** Dabs in a jug that a helping cat pours. */
const HELP_DABS = 60;
/** Thirds and quarters do not add up to exactly one. */
const NEARLY = 1e-6;

function growthTime(dt: number): number {
  return Math.min(dt, TUNING.time.longestStep);
}
