import { canSwipe } from '../config/toppings';
import { beforeCheese, CHAPTERS, type DayPlan, EXTRAS, type Lesson, lessonOf, menuOf, opensOn, OVEN_FROM, PARTS, RAIN, SNOW, SPECIALS, specialOn, stationsFor, type Visitor } from '../config/content';
import { capacity, savedCapacity } from '../config/floor';
import { GARDEN, HOUSE } from '../config/garden';
import { GUESTS, REGULARS } from '../config/guests';
import { ENDINGS, linesOf } from '../config/story';
import { stampsOf, trailAt } from '../config/trails';
import { TASKS } from '../config/tasks';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type {
  BowlPoint, CookerId, CookSlot, DaySnapshot, DrinkId, Feat, GameEvents, GardenId, GuestId, HabitId, GameSnapshot, GuestSnapshot, ItemId, KittenStage, MixId,
  OrderPart, Parcel, PartId, Paws, Pour, Source, StationId, StoryLine, SweetId, TableSnapshot, TaskSnapshot, ToolId, TrayItem, UpgradeId,
} from '../shared/types';
import { CHOICES, isTaste, resolveBoard, validBoard, type BoardChoice, type TasteStation } from './board';
import { fits, validStarts } from './drawWish';
import { pawsFor } from './foam';
import { type Boost, type KeptBowl, Session, validCream } from './Session';
import { StoryAct } from './StoryAct';
import { haveOf } from './tasks';
import { type KeptWaiter, Waiter } from './Waiter';

type Writable<T> = { -readonly [K in keyof T]: T[K] };
type Guest = Writable<Omit<GuestSnapshot, 'order'>> & {
  order: Writable<OrderPart>[];
  /** Everything about the coming coins that is already decided. */
  tip: number;
  times: number;
  /** Steam left when the drink was sent. */
  steam: number;
  /** Ate the sweet before the tea was sent. */
  sweetFirst: boolean;
  /** Nodded off at some time during this visit. */
  slept: boolean;
  petted: boolean;
  /** How well the water for the drink was poured. */
  pour: Pour;
  /** Somebody else was served while this guest waited. */
  letOthers: boolean;
  /** Somebody who came later got tea first. */
  passed: boolean;
  /** Another cat put the taste into the tea. */
  helped: boolean;
  /** When the order could first be read. */
  orderedAt: number;
  /** The other visit of this pair, or zero when there is none. */
  partner: number;
  /** Has already earned the extra coins for playing this visit. */
  played: boolean;
  /** When the tea came. */
  teaAt: number;
  sweetAt?: number;
  room?: boolean;
  different?: boolean;
  /** Seconds until this guest has chosen. */
  choosing: number;
  /** Coins already earned for playing, or for the first of two bowls. */
  paid: number;
};
type Drawing = Pick<KeptBowl, 'cream' | 'starts'>;
type Parked = TrayItem & Drawing;
type Slot = Writable<CookSlot>;

/** Only the drawing is optional. Keep the drink and its place in line. */
function checkDrawing(drink: Writable<Pick<OrderPart, 'item' | 'whole'> & Drawing>): void {
  // A parked answer from an earlier build cannot decide a new guest's wish.
  if ('shape' in drink) delete drink.shape;
  if (drink.item !== 'pie' || drink.whole !== true) delete drink.whole;
  if (drink.item !== 'chestnut' || !validCream(drink.cream, TUNING.mix.chestnut.dabs) || !drink.cream.length) delete drink.cream;
  if (!drink.cream || !validStarts(drink.starts, drink.cream)) delete drink.starts;
}
type Twin = Pick<Guest, 'id' | 'guest' | 'table' | 'teaAt'>;
type State = Writable<Omit<DaySnapshot, 'guests' | 'tables' | 'rail' | 'trays' | 'grill' | 'iron' | 'cake' | 'kitten' | 'helper' | 'game' | 'practice' | 'goal' | 'upgrades' | 'foam' | 'hearts' | 'friends' | 'garden' | 'news' | 'rush' | 'wishes'>> & {
  wishes: { count: number; most: number } | null;
  rush: { count: number; have: number } | null;
  guests: Guest[];
  tables: Writable<TableSnapshot>[];
  rail: Parcel[];
  trays: (Parked | null)[];
  grill: Slot[] | null;
  iron: Slot[] | null;
  cake: (Writable<NonNullable<DaySnapshot['cake']>> & { batch?: 'plain' | 'flower' }) | null;
  kitten: { stage: KittenStage; progress: number } | null;
  helper: { table: number; progress: number } | null;
  game: Writable<NonNullable<DaySnapshot['game']>> | null;
  water: { table: number; progress: number } | null;
  practice: ItemId[];
  goal: { feat: Feat; count: number; have: number };
  foam: { count: number; have: number };
  hearts: { count: number; have: number };
  friends: Partial<Record<GuestId, number>>;
  garden: Partial<Record<GardenId, true>>;
  news: { book: boolean; garden: boolean };
  upgrades: Record<UpgradeId, number>;
};

/** A day in the middle, exactly as it was left. */
interface Moment extends Pick<State, 'earned' | 'served' | 'flow' | 'lanterns' | 'guests' | 'tables' | 'trays' | 'grill' | 'iron' | 'cake' | 'kitten' | 'helper' | 'practice' | 'news'>, Partial<Pick<State, 'rush' | 'water'>> {
  /** The plan it belongs to. Another plan cannot go on with it. */
  readonly plan: string;
  /** Automatic aim can differ from the table explicitly picked in numbers.chosen. */
  readonly target?: number;
  readonly lastDrink?: DrinkId;
  /** Seconds since Pon last went out with lemon water. */
  readonly waterWait?: number;
  /** Good things so far: for the challenge, the foam and the hearts. */
  readonly have: readonly [number, number, number];
  readonly numbers: Readonly<Record<Counter, number>>;
  readonly twins: Twin[];
  readonly window: { parcel: Parcel; time: number }[];
  readonly waiter: KeptWaiter;
  readonly bowl: KeptBowl | null;
}
/** Plain numbers that tell where a day is. */
const COUNTERS = ['wait', 'arrived', 'visits', 'things', 'flowTime', 'partyTime', 'time', 'chosen', 'kittens', 'kittenWait'] as const;
type Counter = (typeof COUNTERS)[number];

/** What is kept between visits. */
interface FilmSave {
  readonly shot: number;
  readonly again: boolean;
  readonly pressed: boolean;
  readonly home?: boolean;
  readonly paused?: boolean;
  readonly recipe?: DaySnapshot['recipe'];
  /** Timers that would normally start afresh on a return to service. */
  readonly service?: { ready: Readonly<Record<string, number>>; game: State['game']; confirmPour: number; bowlAway: number };
  /** A repeat may cover a story bowl. A normal reload still starts at its line. */
  readonly tasting?: { stage: 'make' | 'sip'; left: number; waiter: KeptWaiter; bowl: KeptBowl };
}

export interface Progress {
  readonly board?: BoardChoice;
  readonly film?: FilmSave;
  readonly painted?: boolean;
  readonly paint?: 0 | 1 | 2;
  readonly day: number;
  /** The day is over and the shop is open. */
  readonly evening: boolean;
  /** What that evening showed. */
  readonly tonight?: { readonly earned: number; readonly seals: number; readonly have: number; readonly foam?: number; readonly hearts?: number; /** What was asked for on that day. A table bought in the evening must not ask for more. */ readonly foamOf?: number; readonly heartsOf?: number };
  readonly coins: number;
  /** The save loader marks an old purse that was free to spend the road money. */
  readonly reserved?: boolean;
  /** Most stars on each day, by day number. They were called seals once, and still are in `tonight`. */
  readonly best: Readonly<Record<number, number>>;
  readonly upgrades: Readonly<Partial<Record<UpgradeId, number>>>;
  /** Zero from purchase until service, then the old whisk's progress on this bowl. */
  readonly oldFoam?: number;
  /** Days that were golden. */
  readonly gold?: readonly number[];
  readonly stamps?: readonly number[];
  /** Hearts from each guest, and what stands in the garden. */
  readonly friends?: Readonly<Partial<Record<GuestId, number>>>;
  readonly garden?: readonly GardenId[];
  /** Water the little tea plant got. */
  readonly plant?: number;
  /** The day whose opening story has been told, so it does not come again when that day starts over. */
  readonly told?: number;
  /** The story was still on show: before the day, or after it when `evening` is set. It starts again from its first line. */
  readonly unread?: boolean;
  /** This day was opened from the road, so it tells its story once more. */
  readonly retell?: boolean;
  /** The line of that story that was on show. */
  readonly line?: number;
  /** How many lines that story had. When a new version tells it differently, it starts again from its first line. */
  readonly lines?: number;
  /** The day that is running, to go on with it. */
  readonly now?: Moment;
  /** Everything the player was shown how to make. */
  readonly learned?: readonly Lesson[];
  /** Left home without Hana, in an older version. She still has to catch up. */
  readonly joins?: boolean;
  /** Counted for the board at home: everything served, things done well, and guests looked after. */
  readonly made?: Readonly<Partial<Record<ItemId, number>>>;
  readonly feats?: Readonly<Partial<Record<Feat, number>>>;
  readonly guests?: number;
  /** Tasks whose coins were collected. */
  readonly rewards?: readonly string[];
  /** Finished days whose ending was never heard. Each tells its whole story the next time it is played. */
  readonly untold?: number | readonly number[];
}

/**
 * The matcha truck, one day after another: story, guests, kitchen, Chasen's walks, coins and the evening shop.
 * It runs the bowl too, so the scene talks only to this. Times are performance.now() milliseconds.
 */
export class DayRun {
  private readonly boost: Boost = { foam: 1, kettle: 0, sieve: 0 };
  private readonly session: Session;
  private pendingWhisk = false;
  private readonly waiter: Waiter;
  private readonly match = { tray: 0, tables: [0, 0] as [number, number] };
  private readonly state: State;
  private told = 0;
  /** A day opened from the road tells its story once more. */
  private retell = false;
  private readonly untold = new Set<number>();
  private readonly best: Record<number, number> = {};
  private plan: DayPlan;
  private aside = 0;
  private clock: number | null = null;
  /** Seconds until the next guest, or until the day is counted. */
  private wait = 0;
  private arrived = 0;
  private visits = 0;
  private things = 0;
  private bowlAway = 0;
  private flowTime = 0;
  private partyTime = 0;
  private readonly golden = new Set<number>();
  /** Seconds of this day so far, and when each twin got the tea and where. */
  private time = 0;
  private twins: Twin[] = [];
  /** The table the player pointed at, or -1. */
  private chosen = -1;
  /** Dango on its way through the truck's second window. */
  private readonly window: { parcel: Parcel; time: number }[] = [];
  /** How far the hand move was a moment ago. */
  private mixing: MixId | null = null;
  private kittens = 0;
  private kittenWait = 0;
  /** Seconds each helping cat has been ready to act. */
  private readonly ready = { sift: 0, pour: 0, whisk: 0, add: 0, peel: 0, bake: 0, seat: 0, collect: 0, water: 0, game: 0 };
  /** Everybody who comes today. More tables bring more guests. */
  private visitors: readonly Visitor[] = [];
  /** Where two visits belong together, by their place in the line for today. */
  private partners: number[] = [];
  private readonly learned = new Set<Lesson>();
  /** What the board at home counts, and which of its tasks were collected. */
  private readonly made: Partial<Record<ItemId, number>> = {};
  private readonly feats: Partial<Record<Feat, number>> = {};
  private looked = 0;
  private readonly rewards = new Set<string>();
  /** Which of today's guests come together. */
  private groups: Group[] = [];
  private board?: BoardChoice;
  private behindFilm?: Pick<State, 'screen' | 'home' | 'paused' | 'recipe' | 'board' | 'tasting'>;
  private eveningCounter?: Pick<State, 'stations' | 'tables' | 'trays' | 'grill' | 'iron' | 'cake' | 'lanterns' | 'target'>;
  private lastDrink?: DrinkId;
  /** Seconds left of Grandma's first sips. */
  private sipping = 0;
  /** Pages with something new that are still to be shown. */
  private lessons: ItemId[] = [];
  /** The day was left in the middle and goes on now. */
  readonly resumed: boolean;

  constructor(private readonly bus: EventBus<GameEvents>, private readonly days: readonly DayPlan[], kept?: Progress, easyToppings = false, private shared = false) {
    this.session = new Session(bus, this.boost, flower => this.bakePies(flower));
    this.session.easyToppings = easyToppings;
    this.plan = days[0]!;
    this.waiter = new Waiter((parcel) => this.deliver(parcel), (count) => this.pickedUp(count));
    const run = this;
    this.state = {
      screen: 'story', board: null, film: null, painted: kept?.painted === true,
      paint: kept?.painted && (kept.paint === 1 || kept.paint === 2) ? kept.paint : 0,
      day: this.plan.day,
      stop: this.plan.stop,
      storyLine: 0, joins: false,
      ending: false,
      bowl: this.session.snapshot,
      stations: this.plan.stations,
      tables: [],
      guests: [],
      waiter: this.waiter.snapshot,
      rail: this.waiter.rail,
      trays: [],
      get pair() { return run.findPair(); },
      grill: null,
      iron: null,
      cake: null,
      kitten: null,
      recipe: null,
      practice: [],
      helper: null,
      water: null,
      game: null,
      plant: 0, confirmPour: 0,
      target: -1,
      served: 0,
      totalGuests: 0,
      coins: 0,
      earned: 0,
      goal: { feat: this.plan.goal.feat, count: this.plan.goal.count, have: 0 },
      foam: { count: 0, have: 0 },
      hearts: { count: 0, have: 0 },
      gold: false,
      bestGold: false,
      friends: {},
      garden: {},
      gardenOpen: false,
      news: { book: false, garden: false },
      stars: 0,
      home: false,
      paused: false,
      fresh: false,
      record: this.best, stamps: [],
      tasks: [],
      best: 0,
      rush: null,
      wishes: null,
      tasting: null,
      get act() { return run.state.film ? null : run.action?.snapshot ?? null; },
      get picked() { return run.chosen >= 0 && run.chosen === run.state.target; },
      flow: 0,
      flowLeft: 0,
      lanterns: null,
      party: 0,
      nextDay: false,
      nextPart: null,
      laterPart: null,
      upgrades: {
        tyres: 0, grill: 0, soba: 0, cake: 0, icebox: 0, soda: 0, sumi: 0, yoke: 0, iron: 0, longTruck: 0, stove: 0, berry: 0, teaJar: 0, honey: 0, drum: 0, ube: 0, sugar: 0, sail: 0, mill: 0, lemons: 0, pon: 0, kiku: 0, chestnuts: 0, lamps: 0, couple: 0, bigLight: 0, branch: 0, board: 0, basket: 0, doorbell: 0, ladder: 0, post: 0, glow: 0,
        whisk: 0, kettle: 0, sieve: 0, trays: 0, grillUp: 0, ironUp: 0, cakeUp: 0, bowls: 0, dangoTaste: 0, cakeTaste: 0, taiyakiTaste: 0,
        cushions: 0, tables: 0, lights: 0, flowers: 0, chime: 0, shoes: 0, sobaSkill: 0, sumiSkill: 0, kikuSkill: 0, ponSkill: 0, kitty: 0, footbath: 0, gameSkill: 0, oven: 0, brush: 0, street: 0,
      },
    };
    const evening = kept ? this.bringBack(kept) : false;
    if (this.plan.board && validBoard(kept?.board, this.plan.day)) {
      this.board = kept.board;
      if (this.board.open) this.plan = resolveBoard(this.plan, this.board.chosen);
    }
    this.pendingWhisk = this.state.upgrades.whisk > 0 && Number.isFinite(kept?.oldFoam);
    this.prepare(kept?.now);
    let resumed = false;
    if (evening) {
      this.retell = kept?.retell === true;
      this.state.screen = 'dayEnd';
      this.state.earned = whole(kept?.tonight?.earned);
      this.state.goal.have = whole(kept?.tonight?.have);
      this.state.stars = Math.max(1, Math.min(3, whole(kept?.tonight?.seals))) as Paws;
      // An evening from before the foam was counted: its stars tell whether it was enough. Goals were smaller then, too.
      const { foam, goal, stars, hearts } = this.state;
      if (kept?.tonight?.foam === undefined && stars === 3) goal.have = Math.max(goal.have, goal.count);
      const enough = stars - 1 - Number(goal.have >= goal.count) > 0;
      foam.have = kept?.tonight?.foam === undefined ? (enough ? foam.count : 0) : whole(kept.tonight.foam);
      hearts.have = whole(kept?.tonight?.hearts);
      if (this.state.wishes) this.state.wishes.count = Math.min(hearts.have, this.state.wishes.most);
      if (kept?.tonight?.foamOf) foam.count = whole(kept.tonight.foamOf);
      if (kept?.tonight?.heartsOf) hearts.count = whole(kept.tonight.heartsOf);
      if (this.plan.finale) {
        this.state.served = this.state.totalGuests;
        this.state.ending = true;
      }
      this.countGold();
      if ((kept?.unread || (this.plan.finale && !this.state.painted && !kept?.film)) && ENDINGS[this.plan.day]) {
        this.state.screen = 'story';
        this.state.ending = true;
      }
    } else {
      this.retell = kept?.retell === true && this.state.best > 0;
      const known = (this.state.best > 0 && !this.untold.has(this.plan.day)) || this.told === this.plan.day;
      if (this.lines.length === 0 || (known && !(this.retell && kept?.unread))) this.state.screen = 'service';
      if (this.state.screen === 'service' && this.plan.board && !this.board?.open) {
        this.choose(this.board?.chosen ?? []);
        this.state.screen = 'board';
      }
      if (this.state.screen === 'service') {
        const away = kept?.painted && kept.film?.again ? kept.film.service?.bowlAway : undefined;
        if (kept?.now?.bowl?.phase === 'served' && away && Number.isFinite(away) && away > 0) {
          this.bowlAway = Math.min(away, TUNING.serve.clearSeconds);
        }
        resumed = this.resume(kept?.now);
        this.startWhisk(resumed ? kept?.oldFoam : 0);
        this.teach(!resumed);
      }
    }
    if (this.state.screen === 'story') this.state.storyLine = kept?.lines === this.lines.length ? Math.min(whole(kept.line), this.lines.length - 1) : 0;
    this.setShared(this.shared);
    this.resumed = resumed;
    this.lookAhead(kept?.reserved === false);
    const film = kept?.film;
    if (film && Number.isInteger(film.shot) && film.shot >= 0 && film.shot < TUNING.film.shots &&
        (film.again === true ? this.state.painted : film.again === false && evening && this.plan.finale)) {
      if (film.again) this.restoreBehindFilm(film);
      this.startFilm(film.again, film.shot, film.pressed === true);
    }
  }

  /** The actual orders, also for callers preparing the cast. */
  get today(): DayPlan { return this.plan; }

  get snapshot(): DaySnapshot {
    return this.state;
  }

  /** A copy of everything worth saving, also in the middle of a day. `coins` leaves out what today brought: that is part of `now`. */
  get progress(): Progress {
    const { day, coins, earned, stars, goal, upgrades, foam, hearts, friends, garden, plant, film, painted } = this.state;
    const { screen, tasting, home, paused, recipe } = this.behindFilm ?? this.state;
    const oldFoam = this.pendingWhisk ? 0 : this.state.bowl.oldFoam;
    // The story after a day belongs to its evening.
    const evening = screen === 'dayEnd' || this.state.ending;
    return {
      ...(this.board && { board: this.board }),
      ...(painted && { painted, paint: this.state.paint }),
      ...(film && { film: {
        ...film, pressed: !!film.pressed, ...(film.again && { home, paused, recipe }),
        ...(film.again && screen === 'service' && !tasting && { service: {
          ready: { ...this.ready }, game: copy(this.state.game), confirmPour: this.state.confirmPour, bowlAway: this.bowlAway,
        } }),
        ...(tasting && { tasting: { stage: tasting, left: this.sipping, waiter: this.waiter.kept, bowl: this.session.keepBowl(true) } }),
      } }),
      day, evening, coins: evening ? coins : coins - earned, ...(evening && { tonight: { earned, seals: stars, have: goal.have, foam: foam.have, hearts: hearts.have, foamOf: foam.count, heartsOf: hearts.count } }), best: { ...this.best }, upgrades: { ...upgrades }, told: this.told,
      ...(this.state.stamps.length && { stamps: [...this.state.stamps] }),
      gold: [...this.golden], friends: { ...friends }, garden: Object.keys(garden) as GardenId[], plant,
      ...(oldFoam !== null && { oldFoam }),
      learned: [...this.learned],
      made: { ...this.made }, feats: { ...this.feats }, guests: this.looked, rewards: [...this.rewards],
      ...(screen === 'service' && !tasting && { now: this.moment }),
      // Both the first bowl and a story act restart at their cue. An act stays on that line.
      ...((screen === 'story' || tasting) && { unread: true, line: this.state.storyLine, lines: this.lines.length }), ...(this.retell && { retell: true }), ...(this.untold.size > 0 && { untold: [...this.untold] }), ...(this.state.joins && { joins: true }),
    };
  }

  private get moment(): Moment {
    const { earned, served, flow, lanterns, guests, tables, trays, grill, iron, cake, kitten, helper, practice, news, goal, foam, hearts, rush, water } = this.state;
    const numbers = Object.fromEntries(COUNTERS.map((name) => [name, this[name]])) as Record<Counter, number>;
    return copy({
      plan: this.signature(), target: this.state.target, lastDrink: this.lastDrink, earned, served, flow, lanterns, guests, tables, trays, grill, iron, cake, kitten, helper, practice, news, rush, water, waterWait: this.ready.water,
      have: [goal.have, foam.have, hearts.have] as const, numbers, twins: this.twins, window: this.window, waiter: this.waiter.kept, bowl: this.behindFilm ? this.session.keepBowl(true) : this.session.kept,
    });
  }

  /** Changes when the day itself changes, in a newer version of the game. */
  private signature(visitors = this.visitors, seats = this.state.tables.length): string {
    const signature = `${this.plan.day}:${seats}:${visitors.map(({ guest, drink, sweet = '', second = '', draw = '' }) => guest + drink + sweet + second + draw).join()}`;
    return this.board?.open ? signature + ':' + this.board.chosen.join() : signature;
  }

  /** The same guests with the same drinks, saved when cake still stood where the food of the place stands now. */
  private onlyFoodChanged(plan: string, visitors = this.visitors, seats = this.state.tables.length): boolean {
    if (typeof plan !== 'string' || !specialOn(this.plan)) return false;
    const start = `${this.plan.day}:${seats}:`;
    const kept = plan.slice(start.length).split(',');
    const foods = ['', 'cake', 'dango', 'taiyaki'];
    return plan.startsWith(start) && kept.length === visitors.length && visitors.every(({ guest, drink, second = '', draw = '' }, i) =>
      foods.some((food) => kept[i] === guest + drink + food + second + draw));
  }

  /** Goes on with a day that was left in the middle. Returns false, with the day ready to start over, when that is not possible. */
  private resume(kept: Moment | undefined): boolean {
    const { state } = this;
    if (!kept) return false;
    const current = this.signature();
    if (kept.plan !== current && this.plan.stop === 'hokkaido') {
      // Keep every old slip, including future guests and the extra seats, so a parked cup still has its owner.
      const previous = withMore(beforeCheese(this.plan), this.power('tables') * MORE_GUESTS);
      if (kept.plan !== this.signature(previous)) return false;
      this.visitors = previous;
    } else if (kept.plan !== current) {
      if (!this.onlyFoodChanged(kept.plan)) return false;
      // Whoever asked for cake now gets what the place is known for. Everything else goes on as it was.
      const food = specialOn(this.plan)!.item;
      kept = JSON.parse(JSON.stringify(kept), (key, value) => (key === 'item' && value === 'cake' ? food
        : key === 'practice' && Array.isArray(value) ? value.map((item) => (item === 'cake' ? food : item)) : value)) as Moment;
    }
    const before = state.coins;
    const counted = COUNTERS.map((name) => this[name]);
    try {
      const { have, numbers, twins, window, waiter, bowl, plan: _, target, lastDrink, waterWait, ...rest } = copy(kept);
      if (!COUNTERS.every((name) => Number.isFinite(numbers[name])) || !have.every(Number.isFinite) || rest.tables.length !== state.tables.length) throw new Error('not a day');
      if (!rest.guests.every((guest) => guest.guest in GUESTS && guest.order.length > 0)) throw new Error('not a day');
      if (!Array.isArray(twins) || !rest.tables.every((table) => table && Number.isFinite(table.coins))) throw new Error('not a day');
      const hands = waiter.job === 'take' ? waiter.rail : waiter.job === 'go' || waiter.job === 'give' ? waiter.carrying : null;
      if (hands?.length === 0) throw new Error('not a day');
      COUNTERS.forEach((name) => (this[name] = numbers[name]));
      // Guests from before Nagano were already waiting without a foot bath.
      for (const guest of rest.guests) {
        guest.order.forEach(checkDrawing);
        guest.holds ??= false;
        guest.orderedAt ??= 0;
        guest.partner ??= 0;
        guest.played ??= false;
      }
      this.twins = twins;
      this.lastDrink = lastDrink;
      for (const tray of rest.trays) if (tray) checkDrawing(tray);
      waiter.rail.forEach(checkDrawing);
      waiter.carrying.forEach(checkDrawing);
      for (const { parcel } of window) checkDrawing(parcel);
      this.window.push(...window);
      this.waiter.bringBack(waiter);
      // The plan supplies the stand, including its capacity. The save supplies its contents.
      const stand = state.cake;
      const saved = rest.cake;
      if (stand && saved && (saved.item ?? 'cake') === stand.item) {
        stand.slices = Math.min(stand.most, whole(saved.slices));
        const peel = SPECIALS[state.stop]?.made === 'peel';
        if (peel) {
          stand.flowers = Math.min(stand.slices, whole(saved.flowers));
          if (stand.slices < stand.most && (saved.batch === 'plain' || saved.batch === 'flower')) stand.batch = saved.batch;
        }
        if ((peel ? stand.batch : !stand.slices) && Number.isFinite(saved.progress)) {
          stand.progress = Math.max(0, Math.min(1, saved.progress));
        }
      }
      rest.cake = stand;
      if (bowl && (bowl.phase !== 'served' || this.bowlAway > 0)) {
        // A damaged save must not put an apple over a full stand or the wrong day's bowl.
        const stray = bowl.mixing?.what === 'apple' && !this.canPeel;
        this.session.bringBack(stray ? { ...bowl, mixing: undefined, peel: undefined } : bowl);
      }
      // An older save, or a table that is not there: Pon simply sets out again.
      const { water } = rest;
      rest.water = water && state.upgrades.pon && Number.isFinite(water.progress) && water.progress >= 0 && water.progress <= 1 && state.tables[water.table] ? water : null;
      this.ready.water = waterWait !== undefined && Number.isFinite(waterWait) ? Math.max(0, waterWait) : 0;
      Object.assign(state, rest);
      state.confirmPour = 0;
      state.coins = before + whole(rest.earned);
      [state.goal.have, state.foam.have, state.hearts.have] = have;
      if (state.wishes) state.wishes.count = Math.min(state.hearts.have, state.wishes.most);
      // Twins who arrived before they had a wish left no book entry. Their hearts cannot be earned today.
      if (state.day === GUESTS.kuri.from && this.visitors.slice(0, this.arrived).some(({ guest }) =>
        GUESTS[guest].habit === 'twins' && state.friends[guest] === undefined)) {
        const wishes = this.visitors.filter((one) => GUESTS[one.guest].habit !== 'twins' && (this.habitOf(one) || state.friends[one.guest] !== undefined));
        state.hearts.count = Math.max(1, Math.round(wishes.length * TUNING.stars.hearts));
      }
      state.flowLeft = this.flowTime / this.flowSeconds;
      state.party = this.partyTime / (TUNING.party.seconds * this.power('drum'));
      this.countStars(false);
      this.aim(target);
      return true;
    } catch {
      COUNTERS.forEach((name, i) => (this[name] = counted[i]!));
      this.prepare();
      state.coins = before;
      return false;
    }
  }

  /** Call once when the views are ready, so they can catch up with a day that goes on. */
  wake(): void {
    this.session.retellMilk();
  }

  /** The story on show, or the next one. */
  private get lines(): readonly StoryLine[] {
    return linesOf({ day: this.plan.day, ending: this.state.ending, joins: this.state.joins });
  }

  private action: StoryAct | null = null;

  /** Shows the next line of the story, or goes on after the last one. */
  tellMore(): void {
    if (this.state.screen !== 'story' || this.state.paused || this.state.home || this.action) return;
    const line = this.lines[this.state.storyLine];
    if (line?.act) {
      this.action = new StoryAct(line.act, this.bus);
      return this.bus.emit('act', { what: line.act, progress: 0, piece: 0 });
    }
    if (line?.bowl) return this.firstBowl();
    this.nextLine();
  }

  private nextLine(): void {
    this.action = null;
    if (this.state.storyLine + 1 >= this.lines.length) return this.skipStory();
    this.state.storyLine += 1;
    this.speak();
  }

  /** In the middle of the story the player makes a bowl for Grandma. Only she is here, and nothing can go wrong. */
  private firstBowl(): void {
    const { state } = this;
    if (state.ending) {
      const { stations, tables, trays, grill, iron, cake, lanterns, target } = state;
      this.eveningCounter = { stations, tables, trays, grill, iron, cake, lanterns, target };
    }
    state.tasting = 'make';
    state.stations = TASTING_STATIONS;
    state.tables = [{ state: 'taken', coins: 0 }];
    state.trays = [];
    state.grill = state.iron = state.cake = state.lanterns = null;
    state.target = 0;
    this.waiter.reset(1);
    this.session.restart();
    this.show('service');
  }

  private stepTasting(dt: number): void {
    this.waiter.pace = this.waiter.hands = 1;
    this.waiter.step(dt);
    if (this.state.tasting !== 'sip') return;
    this.sipping -= dt;
    if (this.sipping > 0) return;
    const { storyLine } = this.state;
    const { retell } = this;
    if (this.eveningCounter) {
      Object.assign(this.state, this.eveningCounter);
      this.eveningCounter = undefined;
      this.state.tasting = null;
      this.waiter.reset(this.state.tables.length, this.sharedPairs > 0);
      this.session.restart();
    } else {
      this.learned.add('usucha');
      this.prepare();
      this.retell = retell;
    }
    this.state.storyLine = storyLine + 1;
    this.show('story');
  }

  skipStory(): void {
    if (this.state.screen !== 'story') return;
    this.action = null;
    if (!this.state.ending) this.told = this.plan.day;
    if (!this.state.ending && this.plan.day > 7) this.state.joins = false;
    // Only the evening scene was still open, not the one of the morning.
    if (this.state.ending) this.untold.delete(this.plan.day);
    if (this.state.ending && this.plan.finale) return this.startFilm(false);
    this.show(this.state.ending ? 'dayEnd' : 'service');
  }

  switchBonus(): boolean {
    const board = this.board;
    if (!board || this.state.screen !== 'board' || this.state.home || this.state.paused) return false;
    this.choose(board.chosen, board.bonus === 'hearts' ? 'foam' : 'hearts');
    return true;
  }

  private choose(chosen: readonly TasteStation[], bonus: 'foam' | 'hearts' = this.board?.bonus === 'hearts' ? 'hearts' : 'foam'): void {
    this.board = { day: this.plan.day, chosen, open: false, bonus };
    const { most } = TUNING.menuBoard;
    const { goal } = chosen.length === most ? resolveBoard(this.plan, chosen) : this.plan;
    const previous = this.state.board;
    this.state.board = { choices: CHOICES, chosen, most, goal, bonus };
    if (previous) {
      for (const station of previous.chosen) if (!chosen.includes(station as TasteStation)) this.bus.emit('board', { station, on: false });
      for (const station of chosen) if (!previous.chosen.includes(station)) this.bus.emit('board', { station, on: true });
    }
  }

  hangTaste(station: StationId): boolean {
    if (this.state.screen !== 'board' || this.state.home || this.state.paused || !this.board || !isTaste(station)) return false;
    const { chosen } = this.board;
    if (chosen.includes(station)) this.choose(chosen.filter(one => one !== station));
    else if (chosen.length < TUNING.menuBoard.most) this.choose([...chosen, station]);
    else return false;
    return true;
  }

  chasensChoice(): boolean {
    if (this.state.screen !== 'board' || this.state.home || this.state.paused) return false;
    this.choose(this.plan.stations.filter(isTaste));
    return true;
  }

  openBoard(): boolean {
    if (this.state.screen !== 'board' || this.state.home || this.state.paused || this.board?.chosen.length !== TUNING.menuBoard.most) return false;
    this.board = { ...this.board, open: true };
    this.plan = resolveBoard(this.plan, this.board.chosen);
    const { retell } = this;
    this.prepare();
    this.retell = retell;
    this.show('service');
    return true;
  }

  cancelMix(): boolean {
    if (!this.open || !this.session.cancelMix()) return false;
    this.aim();
    return true;
  }

  repaint(colour: number): boolean {
    if (!this.state.painted || this.state.film || (colour !== 0 && colour !== 1 && colour !== 2)) return false;
    this.state.paint = colour;
    return true;
  }

  /** A repeat covers the current day. Its progress is still saved underneath. */
  watchFilm(): boolean {
    if (!this.state.painted || this.state.film) return false;
    this.startFilm(true);
    return true;
  }

  private restoreBehindFilm(film: FilmSave): void {
    const tea = film.tasting;
    if (tea && this.state.screen === 'story' && this.lines[this.state.storyLine]?.bowl &&
        (tea.stage === 'make' || tea.stage === 'sip') && Number.isFinite(tea.left) &&
        Array.isArray(tea.bowl?.dabs) && Array.isArray(tea.waiter?.rail) && Array.isArray(tea.waiter.carrying)) {
      this.firstBowl();
      this.session.bringBack(tea.bowl);
      this.waiter.bringBack(tea.waiter);
      this.state.tasting = tea.stage;
      this.sipping = tea.left;
      if (tea.bowl.phase === 'served') this.state.target = -1;
    }
    if (this.resumed && film.service) {
      const { ready, game, confirmPour } = film.service;
      for (const key of Object.keys(this.ready) as (keyof DayRun['ready'])[]) {
        if (Number.isFinite(ready?.[key])) this.ready[key] = ready[key]!;
      }
      if (game && Array.isArray(game.tables) && game.tables.length === 2 && game.tables.every(t => this.state.tables[t]) &&
          Number.isFinite(game.progress) && game.progress >= 0 && game.progress < 1) this.state.game = copy(game);
      if (Number.isFinite(confirmPour)) this.state.confirmPour = confirmPour;
    }
    if (film.home) this.goHome();
    this.state.paused = film.paused === true;
    if (film.recipe && menuOf(this.plan).includes(film.recipe.item)) this.state.recipe = film.recipe;
  }

  private startFilm(again: boolean, shot = 0, pressed = false): void {
    const { state } = this;
    if (again) {
      const { screen, home, paused, recipe, board, tasting } = state;
      this.behindFilm = { screen, home, paused, recipe, board, tasting };
      state.home = state.paused = false;
      state.recipe = state.board = state.tasting = null;
    }
    state.film = { shot, again, ...(pressed && shot === TUNING.film.paw && { pressed: true }) };
    this.show('film');
    this.bus.emit('film', { shot });
  }

  pressPaw(): boolean {
    if (this.state.film?.shot !== TUNING.film.paw || this.state.film.pressed) return false;
    this.state.film = { ...this.state.film, pressed: true };
    this.bus.emit('pawPrint', undefined);
    return true;
  }

  nextShot(): boolean {
    const { film } = this.state;
    if (!film) return false;
    this.pressPaw();
    if (film.shot + 1 >= TUNING.film.shots) return this.skipFilm();
    this.state.film = { again: film.again, shot: film.shot + 1 };
    this.bus.emit('film', { shot: this.state.film.shot });
    return true;
  }

  skipFilm(): boolean {
    if (!this.state.film) return false;
    this.state.film = null;
    this.state.painted = true;
    if (this.behindFilm) {
      Object.assign(this.state, this.behindFilm);
      this.behindFilm = undefined;
      // A normal screen transition would teach recipes again.
      this.bus.emit('screen', { screen: this.state.screen });
    } else this.show('dayEnd');
    return true;
  }

  private speak(): void {
    const line = this.state.storyLine;
    this.bus.emit('storyLine', { line, who: this.lines[line]?.who ?? null });
  }

  /** The same day once more. Coins and parts stay. */
  playAgain(): void {
    if (this.state.screen !== 'dayEnd') return;
    this.resetBoard();
    this.prepare();
    this.show('service');
  }

  /** Drives on. Chasen fits a part the new day needs, when it is paid for but still on the shelf. */
  openNext(): boolean {
    const next = this.following;
    if (this.state.screen !== 'dayEnd' || !next || !this.state.nextDay || (this.plan.finale && !this.state.painted)) {
      this.bus.emit('notYet', { what: 'upgrade' });
      return false;
    }
    this.begin(next);
    return true;
  }

  private begin(plan: DayPlan): void {
    if (plan.needs && !this.state.upgrades[plan.needs]) {
      if (plan.needs === 'board' && !this.canBuy('board')) this.state.upgrades.board = 1;
      else this.buy(plan.needs);
    }
    this.leave();
    this.plan = plan;
    this.prepare();
    this.show(this.lines.length > 0 && (!this.best[plan.day] || this.untold.has(plan.day)) ? 'story' : 'service');
  }

  /** Before another day opens. An evening story that was not heard to its end comes again when its day is played once more. */
  private leave(): void {
    const { state } = this;
    this.action = null;
    if ((state.screen === 'story' || state.tasting) && state.ending) this.untold.add(this.plan.day);
    this.board = undefined;
    this.eveningCounter = undefined;
    this.goOn();
  }

  /** Everything stands still until `resumePlay`. Whatever the finger holds is put down first. In the evening and at home nothing runs anyway. */
  pause(timeMs: number): boolean {
    const { state } = this;
    if (state.home || state.paused || state.film || state.screen === 'dayEnd') return false;
    this.action?.cancel();
    if (state.screen === 'service') this.cancel(timeMs);
    state.confirmPour = 0;
    state.paused = true;
    this.bus.emit('paused', { on: true });
    return true;
  }

  resumePlay(): void {
    if (!this.state.paused) return;
    this.state.paused = false;
    this.bus.emit('paused', { on: false });
  }

  /** From the pause page: the same day from its first guest. Coins stay, as they do for any day that is played again. */
  startAgain(): boolean {
    const { state } = this;
    if (!state.paused || state.screen !== 'service' || state.tasting) return false;
    const { retell } = this;
    this.resumePlay();
    this.resetBoard();
    this.prepare();
    // A day opened from the map still ends with its scene.
    this.retell = retell;
    this.show('service');
    return true;
  }

  /** Opens the home page over whatever is on. Nothing is lost, and time stands still. */
  goHome(timeMs?: number): void {
    const { state } = this;
    if (state.home || state.film) return;
    this.action?.cancel();
    // The rest of a pause is over in no time.
    if (state.paused && timeMs !== undefined) this.session.skip(timeMs);
    this.resumePlay();
    if (timeMs !== undefined && state.screen === 'service') this.cancel(timeMs);
    state.fresh = this.farthest === 0 && this.told === 0 && state.screen === 'story' && state.storyLine === 0;
    state.confirmPour = 0;
    state.home = true;
    this.lookAhead();
    this.bus.emit('home', { open: true });
  }

  /** The day goes on where it was. */
  goOn(): void {
    if (!this.state.home) return;
    this.state.home = false;
    this.bus.emit('home', { open: false });
  }

  /** The first day that was never finished, if its part is there or can be paid. */
  private get newest(): DayPlan | undefined {
    const next = this.days.find(({ day }) => day > this.farthest);
    // The last star is saved before Hana's bowl. A detour to an older day
    // must not let the map bypass the film and its paint unlock.
    if (next && !this.state.painted && this.days.some(plan => plan.finale && plan.day < next.day)) return undefined;
    if (!next || !next.needs || next.needs === 'board' || this.state.upgrades[next.needs] > 0) return next;
    return this.state.nextPart === next.needs && this.purse >= this.costOf(next.needs)! ? next : undefined;
  }

  /** A pending finale resumes from the map, even after the last order. */
  get openDayNumber(): number | null {
    const { screen, ending, day } = this.state;
    if (this.plan.finale && ending && !this.state.painted) return day;
    return screen === 'dayEnd' || ending ? null : day;
  }

  /** Can this day be opened from the map? Finished ones can, and so can the one the road has come to. */
  canOpen(day: number): boolean {
    return day === this.openDayNumber || this.canVisit(day) || this.newest?.day === day;
  }

  /** What the road still needs for this day, when driving there buys it. */
  fareOf(day: number): { part: UpgradeId; coins: number } | null {
    const plan = this.canVisit(day) || day === this.openDayNumber ? undefined : this.newest;
    if (!plan?.needs || plan.day !== day || this.state.upgrades[plan.needs] > 0) return null;
    if (plan.needs === 'board' && !this.canBuy('board')) return null;
    return { part: plan.needs, coins: this.costOf(plan.needs)! };
  }

  /** From the map at home. The day that is open goes on. Any other one starts from its beginning, and coins stay. */
  openDay(day: number): boolean {
    if (!this.state.home || !this.canOpen(day)) return false;
    if (day === this.openDayNumber) this.goOn();
    else if (this.canVisit(day)) return this.visit(day);
    else this.begin(this.newest!);
    return true;
  }

  /** Even a full board pays out with one chime and one save. */
  collectTask(id: string): boolean {
    if (this.state.film) return false;
    const ready = this.state.tasks.filter(one => (id === 'all' || one.id === id) && !this.rewards.has(one.id) && one.have >= one.count);
    if (ready.length < (id === 'all' ? 2 : 1)) return false;
    let coins = 0;
    for (const task of ready) {
      this.rewards.add(task.id);
      coins += TASKS.find(one => one.id === task.id)!.coins;
    }
    this.state.coins += coins;
    this.lookAhead();
    this.bus.emit('rewarded', { task: id, coins });
    return true;
  }

  private countTasks(): void {
    const { state } = this;
    const { made, looked: guests } = this;
    // Whoever hired the kitten has caught it for good.
    const feats = state.upgrades.kitty > 0 ? { ...this.feats, kitten: Infinity } : this.feats;
    const known = { ...state, golden: this.golden.size };
    const daysOf = (chapter: number) => this.days.filter(({ stop }) => CHAPTERS[chapter]?.stops.includes(stop)).map(({ day }) => day);
    state.tasks = TASKS.filter(({ from }) => from <= this.farthest + 1).map((task): TaskSnapshot => ({ id: task.id, count: task.count, have: haveOf(task, { made, feats, guests }, known, daysOf), got: this.rewards.has(task.id) }));
  }

  /** Most stars on a day so far. 0 when it was never finished. */
  bestOf(day: number): number {
    return this.best[day] ?? 0;
  }

  wasGold(day: number): boolean {
    return this.golden.has(day);
  }

  /** A day that was finished before, with every part it needs still on the truck. */
  /** Also a day that a longer road has put behind the player. */
  canVisit(day: number): boolean {
    return (this.bestOf(day) > 0 || day < this.farthest) && day < this.blockedFrom();
  }

  /** Opens a day that has been played before, from its first picture to its last. */
  visit(day: number): boolean {
    const plan = this.days.find((one) => one.day === day);
    if (!this.atRest || !plan || !this.canVisit(day)) return false;
    this.leave();
    this.plan = plan;
    this.prepare();
    this.retell = true;
    this.show(this.lines.length > 0 ? 'story' : 'service');
    return true;
  }

  /** Shows how to make what is new today. From the start of a day those things also wait patiently until they were made once. */
  private teach(start: boolean): void {
    // Finish a pre-crock queue without interrupting service. Teach the new drink on its first actual visit.
    const menu = !start && this.plan.stop === 'hokkaido' ? menuOf({ ...this.plan, guests: this.visitors }) : menuOf(this.plan);
    const news = menu.filter((item) => !this.learned.has(lessonOf(item, this.plan.stop)));
    if (start) this.state.practice = [...news];
    this.lessons = news;
    this.nextLesson();
  }

  private nextLesson(): void {
    const item = this.lessons.shift();
    this.state.recipe = item ? { item, fresh: true, more: false } : null;
    if (item) {
      this.state.confirmPour = 0;
      this.session.cancel(this.clock ?? 0);
    }
    this.bus.emit('recipe', { item: item ?? null });
  }

  /** The page with today's recipes. It opens at what the next guest wants. */
  openRecipes(timeMs: number): boolean {
    this.step(timeMs);
    const { state } = this;
    if (state.screen !== 'service' || state.recipe || state.tasting === 'sip') return false;
    const menu: readonly ItemId[] = state.tasting ? ['usucha'] : menuOf(this.plan);
    const guest = this.at(state.target);
    const wanted = nextDrink(guest, state.bowl) ?? guest?.order.find((part) => !part.sent)?.item;
    const item = wanted && menu.includes(wanted) ? wanted : menu[0]!;
    this.cancel(timeMs);
    state.confirmPour = 0;
    state.recipe = { item, fresh: false, more: menu.length > 1 };
    this.bus.emit('recipe', { item });
    return true;
  }

  /** Another page of the recipes. */
  turnRecipe(by: 1 | -1): void {
    const { recipe } = this.state;
    if (!recipe?.more) return;
    const menu = menuOf(this.plan);
    const item = menu[(menu.indexOf(recipe.item) + by + menu.length) % menu.length]!;
    this.state.recipe = { ...recipe, item };
    this.bus.emit('recipe', { item });
  }

  /** Closes the page. Another new thing may follow. */
  closeRecipe(): void {
    const { recipe } = this.state;
    if (!recipe) return;
    if (recipe.fresh) this.learned.add(lessonOf(recipe.item, this.plan.stop));
    this.nextLesson();
  }

  /** Finger down on the bowl. */
  press(at: BowlPoint, timeMs: number): void {
    this.step(timeMs);
    if (this.action && !this.state.film && !this.state.home && !this.state.paused) return this.action.press(at, timeMs);
    if (this.canWork) {
      this.state.confirmPour = 0;
      this.session.press(at, timeMs);
    }
  }

  move(at: BowlPoint, timeMs: number): void {
    if (this.state.film) return;
    if (this.action) return this.action.move(at, timeMs);
    if (this.canWork) this.session.move(at, timeMs);
  }

  release(timeMs: number): void {
    if (this.action) return this.action.release(timeMs);
    if (this.open) this.session.release(timeMs);
    else this.session.skip(timeMs);
  }

  cancel(timeMs: number): void {
    if (this.action) return this.action.cancel();
    if (this.open) this.session.cancel(timeMs);
    else this.session.skip(timeMs);
  }

  set easyToppings(on: boolean) {
    this.session.easyToppings = on;
    if (this.state.bowl.mix?.what === 'chestnut') this.aim();
  }

  dropTopping(station: StationId, at: BowlPoint, timeMs: number): boolean {
    if (!this.canWork || this.state.bowl.mix?.what !== station ||
        Math.hypot(at.x, at.y) > TUNING.mix.swipe.dropRadius) return false;
    this.step(timeMs);
    return this.session.finishSwipe();
  }

  /** Finger down on a station. The wrong one only wiggles. Returns true when the finger should stay on it. */
  pressStation(station: StationId, timeMs: number): boolean {
    this.step(timeMs);
    const { session, state } = this;
    if (!this.open || !state.stations.includes(station)) return false;
    if (station === 'apple') {
      if (this.canPeel) {
        if (state.bowl.phase === 'served') {
          this.bowlAway = 0;
          session.replay();
        }
        if (session.startMix('apple', timeMs)) {
          state.confirmPour = 0;
          return false;
        }
      }
      this.bus.emit('notYet', { what: 'station', index: state.stations.indexOf(station) });
      return false;
    }
    if (station === 'roast') {
      if (!this.state.stations.includes('milk')) return false;
      const { bowl } = state;
      if (!this.canWork || bowl.peel) {
        this.bus.emit('notYet', { what: 'station', index: state.stations.indexOf(station) });
      } else if (freshPowder(bowl)) {
        state.confirmPour = 0;
        // Keep the first-use comparison for a new whisk until a bowl is worked.
        const { oldFoam, whiskLevel } = bowl;
        session.restart(!bowl.roast);
        if (oldFoam !== null) session.equipWhisk(whiskLevel, oldFoam);
        this.aim();
      } else if (!tapAgain(state)) {
        this.askToPour();
      } else {
        this.feedPlant(-1, !bowl.roast);
      }
      return false;
    }
    if (!this.canWork || state.bowl.peel) return false;
    const { phase, foamStage } = this.state.bowl;
    if ((station === 'sifter' && phase === 'sift') || (station === 'kettle' && phase === 'pour')) {
      session.press(MIDDLE, timeMs);
      return true;
    }
    // Everything else goes on tea that is done.
    const added = foamStage >= TUNING.serve.done && (
      (station === 'milk' && session.takeMilk(timeMs)) ||
      (station === 'ice' && session.dropIce(timeMs)) ||
      (station !== 'milk' && station !== 'ice' && station !== 'sifter' && station !== 'kettle' && session.startMix(station, timeMs)));
    if (added) {
      this.state.confirmPour = 0;
      this.aim();
      const { easyToppings, mix } = state.bowl;
      return easyToppings && mix?.what === station && canSwipe(mix.what);
    } else this.bus.emit('notYet', { what: 'station', index: this.state.stations.indexOf(station) });
    return false;
  }

  /** The one tap on a table does what it needs: seat a guest, choose who is served next, or clear it. */
  tapTable(table: number, timeMs: number): boolean {
    this.step(timeMs);
    if (this.state.tasting) return this.send(timeMs);
    const place = this.state.tables[table];
    if (!this.open || !place) return false;
    if (place.state === 'dirty') {
      this.collect(table);
      return true;
    }
    if (place.state === 'free') {
      const front = this.state.guests.find((guest) => guest.place === 0);
      if (front && this.seat(front, table)) return true;
    } else {
      const guest = this.state.guests.find((one) => one.table === table && (one.stage === 'waiting' || one.stage === 'eating'));
      if (guest) {
        if (guest.holds) return false;
        if (this.wants(guest, isAny)) this.chosen = table;
        this.aim();
        this.pet(guest);
        return true;
      }
    }
    this.bus.emit('notYet', { what: 'table', index: table });
    return false;
  }

  /** Strokes a friend who sits in the garden. */
  cuddle(guest: GuestId): boolean {
    if (!this.atRest || (this.state.friends[guest] ?? 0) < TUNING.habits.friend) return false;
    this.bus.emit('pet', { table: -1 });
    return true;
  }

  /** Everybody likes to be stroked. The first time in a visit it also warms the heart, so waiting feels shorter. */
  private pet(guest: Guest): void {
    if (guest.stage === 'waiting' && guest.paws === 0 && !guest.petted) {
      guest.warmth = Math.min(1, guest.warmth + TUNING.habits.petWarms);
      guest.petted = true;
    }
    this.bus.emit('pet', { table: guest.table });
  }

  /** Until the last stroke, the bowl can still look like somebody else's plain tea. */
  private mixingByHand(): boolean {
    const { mix } = this.state.bowl;
    if (!mix) return false;
    this.bus.emit('notYet', { what: 'mix' });
    return true;
  }

  /**
   * The paw button. Once the drink is finished the bowl goes to the guest it is aimed at.
   * With nobody to serve it waits on a tray.
   */
  send(timeMs: number): boolean {
    this.step(timeMs);
    if (!this.open || this.mixingByHand()) return false;
    const { bowl } = this.state;
    if (!finished(bowl)) {
      this.bus.emit('notYet', { what: 'paw' });
      return false;
    }
    if (this.state.tasting) {
      if (this.state.tasting !== 'make') return false;
      const paws = pawsFor(bowl.foamStage);
      if (!this.session.serve(timeMs)) return false;
      this.state.target = -1;
      const parcel: Parcel = { id: ++this.things, item: 'usucha', paws, table: 0 };
      this.waiter.rail.push(parcel);
      this.bus.emit('sent', { parcel, from: 'bowl', last: true });
      return true;
    }
    const made = kindOf(bowl);
    const exactly: Kind = (item) => item === made;
    const aimed = this.at(this.state.target);
    // Without a word from the player it goes to whoever ordered it.
    const guest = this.wants(aimed, exactly) || (aimed && aimed.table === this.chosen) ? aimed : (this.oldest(exactly) ?? aimed);
    if (!guest) {
      const tray = this.state.trays.indexOf(null);
      if (tray >= 0) return this.park(tray, timeMs);
      this.bus.emit('notYet', { what: 'table', index: this.state.tables.findIndex((table) => table.state !== 'taken') });
      return false;
    }
    // Another drink than the one on the slip stays here. Nothing is lost: something is missing, or it goes to the plant.
    if (!this.wants(guest, exactly)) {
      this.bus.emit('notYet', { what: 'wrong', index: guest.table });
      return false;
    }
    return this.sendBowl(guest, timeMs);
  }

  private sendBowl(guest: Guest, timeMs: number): boolean {
    const { bowl } = this.state;
    const made = kindOf(bowl);
    const drawing = this.drawingFor(made);
    if (!this.session.serve(timeMs)) return false;
    this.bowlAway = TUNING.serve.clearSeconds;
    this.sendDrink(guest, made, pawsFor(bowl.foamStage), bowl.pour, bowl.helped, 'bowl', drawing);
    return true;
  }

  /** The aimed-at guest gets first choice, unless that would leave the
   * parked drink without a recipient (one guest can order two bowls). */
  private findPair(): DaySnapshot['pair'] {
    const { goal, upgrades, bowl, guests, trays, target } = this.state;
    if (goal.feat !== 'pair' || (!upgrades.yoke && this.partyTime <= 0) || !finished(bowl)) return null;
    const made = kindOf(bowl);
    for (let tray = 0; tray < trays.length; tray++) {
      const parked = trays[tray];
      if (!parked) continue;
      let found = false;
      for (const first of guests) {
        if ((found && first.table !== target) || !asksFor(first, made)) continue;
        for (const second of guests) {
          if (first.table === second.table || !asksFor(second, parked.item)) continue;
          this.match.tray = tray;
          this.match.tables[0] = first.table;
          this.match.tables[1] = second.table;
          if (first.table === target) return this.match;
          found = true;
          break;
        }
      }
      if (found) return this.match;
    }
    return null;
  }

  sendPair(timeMs: number): boolean {
    this.step(timeMs);
    const pair = this.state.pair;
    if (!this.open || !pair) return false;
    const { tray, tables: [first, second] } = pair;
    const other = this.at(second)!;
    if (!this.sendBowl(this.at(first)!, timeMs)) return false;
    this.sendTray(tray, other);
    this.waiter.joinLastTwo();
    return true;
  }

  /**
   * Gives a drink that went wrong to the little tea plant. It costs nothing, and the plant grows.
   * First the bowl the player worked on, then a tray with something nobody here asked for, then any bowl with water in it.
   */
  pourOut(timeMs: number): boolean {
    this.step(timeMs);
    const { state } = this;
    if (!this.open || state.tasting || state.bowl.peel) return false;
    const { phase, water, foam, mix } = state.bowl;
    const full = phase !== 'served' && water > 0;
    const worked = full && (foam > 0 || mix !== null || kindOf(state.bowl) !== 'usucha');
    // Whoever is first in line may want just this.
    const useless = spoiled(state) && !queueWants(state);
    // A good bowl stays while there is something on a tray that nobody will ever ask for.
    const tray = worked && (useless || tapAgain(state)) ? -1 : this.unwantedTray(worked);
    if (!full && tray < 0) {
      this.bus.emit('notYet', { what: 'out' });
      return false;
    }
    // A thumb that slips must not cost a good bowl. A spoiled one goes at once.
    if (tray < 0 && worked && !useless && !tapAgain(state)) {
      this.askToPour();
      return false;
    }
    this.feedPlant(tray);
    return true;
  }

  private askToPour(): void {
    this.state.confirmPour = TUNING.plant.sure;
    this.bus.emit('notYet', { what: 'out', index: 1 });
  }

  private feedPlant(tray: number, roast = false): void {
    const { state } = this;
    state.confirmPour = 0;
    const item = tray >= 0 ? state.trays[tray]!.item : kindOf(state.bowl);
    if (tray >= 0) state.trays[tray] = null;
    else this.session.restart(roast);
    state.plant += 1;
    this.aim();
    this.bus.emit('pouredOut', { tray, item });
  }

  /** A tray with a drink that nobody at the tables waits for, best one that nobody will order later either. With `sure` only such a one. -1 when there is none. */
  private unwantedTray(sure: boolean): number {
    const { trays } = this.state;
    const now = (item: DrinkId) => this.state.guests.some(({ stage, order, more }) => stage !== 'leaving' && order.some((part) => part.item === item && (more || (stage !== 'eating' && !part.sent))));
    const later = (item: DrinkId) => this.visitors.some(({ drink, second }, i) => i >= this.arrived && (drink === item || second === item));
    const useless = trays.findIndex((one) => one && !now(one.item) && !later(one.item));
    return useless >= 0 || sure ? useless : trays.findIndex((one) => one && !now(one.item));
  }

  /** An empty tray takes the bowl. A full one sends its drink. */
  tapTray(tray: number, timeMs: number): boolean {
    this.step(timeMs);
    const { trays } = this.state;
    if (!this.open || tray < 0 || tray >= trays.length) return false;
    const kept = trays[tray];
    if (kept) {
      const guest = this.whoTakes(kept.item);
      if (guest) {
        this.sendTray(tray, guest);
        return true;
      }
    } else return this.park(tray, timeMs);
    this.bus.emit('notYet', { what: 'tray', index: tray });
    return false;
  }

  /** Sends what is golden to whoever asked for it, or starts another one. Nothing ever burns. */
  tapCooker(on: CookerId, timeMs: number): boolean {
    this.step(timeMs);
    const slots = this.state[on];
    if (!this.open || !slots) return false;
    const { item } = COOKERS[on];
    const wanted: Kind = (one) => one === item;
    const aimed = this.at(this.chosen);
    const guest = this.wants(aimed, wanted) ? aimed : this.first(wanted);
    // The one that is about to lose its shine goes first.
    let ready: Slot | undefined;
    for (const one of slots) if (one.stage === 'golden' && (!ready || (one.fresh > 0 && one.fresh < ready.fresh) || ready.fresh === 0)) ready = one;
    if (ready && guest) {
      const fresh = ready.fresh > 0;
      Object.assign(ready, { stage: 'empty', progress: 0, fresh: 0 });
      this.dispatch(guest, wanted, item, 3, on);
      if (fresh) this.spark('golden', guest.table);
      this.bus.emit('grill', { stage: 'empty', slot: slots.indexOf(ready), on });
      return true;
    }
    const empty = slots.findIndex(({ stage }) => stage === 'empty');
    if (empty < 0) {
      this.bus.emit('notYet', { what: on });
      return false;
    }
    this.startCooking(on, empty);
    return true;
  }

  private get canPeel(): boolean {
    const { cake, stop } = this.state;
    return !!cake && SPECIALS[stop]?.made === 'peel' && cake.slices < cake.most && !cake.batch;
  }

  /** The ribbon belongs to this batch. Pieces already waiting on the stand keep their flowers. */
  private bakePies(flower: boolean): void {
    const cake = this.state.cake!;
    cake.batch = flower ? 'flower' : 'plain';
    cake.progress = 0;
    if (flower) this.spark('peel', -1);
  }

  /** The chosen guest, or the first waiting for today's sweet, gets the next piece. */
  tapCake(timeMs: number): boolean {
    this.step(timeMs);
    const { cake } = this.state;
    if (!this.open || !cake) return false;
    const aimed = this.at(this.chosen);
    const wantsPiece: Kind = item => item === cake.item;
    const guest = this.wants(aimed, wantsPiece) ? aimed : this.first(wantsPiece);
    if (cake.slices === 0 || !guest) {
      this.bus.emit('notYet', { what: 'cake' });
      return false;
    }
    cake.slices--;
    const flower = cake.flowers > 0;
    if (flower) cake.flowers--;
    this.dispatch(guest, wantsPiece, cake.item, 3, 'cake', undefined, flower);
    this.spark(cake.item === 'cake' ? 'cake' : 'special', guest.table);
    return true;
  }

  /** Catches the kitten at the grill. */
  tapKitten(timeMs: number): boolean {
    this.step(timeMs);
    const { kitten } = this.state;
    if (!this.open || kitten?.stage !== 'sneak') return false;
    this.setKitten('caught');
    this.earn(TUNING.coins.kitten);
    this.spark('kitten', -1);
    return true;
  }

  /** What the next level costs, or null when there is none left. */
  costOf(upgrade: UpgradeId): number | null {
    return TUNING.upgrades[upgrade].costs[this.state.upgrades[upgrade]] ?? null;
  }

  /** Coins for the part that tomorrow needs are kept aside, so an extra never blocks the road. */
  canBuy(upgrade: UpgradeId): boolean {
    const cost = this.costOf(upgrade);
    if (!this.atRest || cost === null) return false;
    if (isPart(upgrade)) return upgrade === this.state.nextPart && this.purse >= cost;
    const extra = EXTRAS.find(({ id }) => id === upgrade);
    if (!extra || (extra.with && !this.state.upgrades[extra.with])) return false;
    return this.farthest >= opensOn(extra, this.state.upgrades[upgrade]) && this.purse - this.aside >= cost;
  }

  /** Keep just enough to pay for each part, even when several are due in a row. */
  private roadMoney(): number {
    const reached = Math.max(this.plan.day, this.farthest);
    const more = this.power('tables');
    const { order, foamTip } = TUNING.coins;
    let cup = order + foamTip[pawsFor(TUNING.serve.done) - 1]! + this.power('bowls') + this.power('teaJar');
    let seat = this.power('lights') + this.power('sail') + this.power('lamps');
    let shortfall = 0;
    let most = 0;
    for (const { day, needs, guests, tables } of this.days) {
      if (needs && !this.state.upgrades[needs]) {
        shortfall += this.costOf(needs)!;
        most = Math.max(most, shortfall);
        if (needs === 'teaJar') cup += TUNING.upgrades.teaJar.power[1];
        if (needs === 'sail' || needs === 'lamps') seat += TUNING.upgrades[needs].power[1];
      }
      if (day <= reached) continue;
      // Green tea, cold, without a party or any wishes. The friends always pay together.
      const visitors = withMore(guests, more * MORE_GUESTS);
      shortfall -= (friendsIn(visitors, tables + more)?.count ?? 0) * TUNING.rush.coins;
      for (const { guest, drink, second, sweet } of visitors) {
        const first = seat + cup + drinkExtra(drink);
        shortfall -= first;
        if (GUESTS[guest].habit === 'encore' && day >= GUESTS[guest].from) shortfall -= first;
        if (second) shortfall -= cup + drinkExtra(second);
        if (sweet) shortfall -= this.sweetPrice(sweet, day);
      }
    }
    return most;
  }

  canPlant(piece: GardenId, tonight = false): boolean {
    const { garden, gardenOpen } = this.state;
    const house = HOUSE.find(({ id }) => id === piece);
    if (house && this.farthest < house.from) return false;
    const purse = tonight ? this.state.coins : this.purse;
    return this.atRest && gardenOpen && !garden[piece] && purse - this.aside >= TUNING.garden.costs[piece];
  }

  /** Time to buy something: in the evening, and at home. */
  private get atRest(): boolean {
    return this.state.screen === 'dayEnd' || this.state.home;
  }

  /** Coins that can be spent. What an open day has brought so far belongs to that day until it is over. */
  get purse(): number {
    const { screen, coins, earned } = this.state;
    return screen === 'service' && !this.state.ending ? coins - earned : coins;
  }

  /** Puts something new into the garden at home. */
  plant(piece: GardenId): boolean {
    if (!this.canPlant(piece)) {
      this.bus.emit('notYet', { what: 'upgrade' });
      return false;
    }
    this.state.coins -= TUNING.garden.costs[piece];
    this.state.garden[piece] = true;
    this.lookAhead();
    this.bus.emit('planted', { piece });
    return true;
  }

  /** The player has looked at the guest book or the garden. */
  seen(page: 'book' | 'garden'): void {
    this.state.news[page] = false;
  }

  buy(upgrade: UpgradeId): boolean {
    if (!this.canBuy(upgrade)) {
      this.bus.emit('notYet', { what: 'upgrade' });
      return false;
    }
    this.state.coins -= this.costOf(upgrade)!;
    this.state.upgrades[upgrade] += 1;
    if (upgrade === 'whisk') {
      const { screen, tasting, bowl, upgrades } = this.state;
      this.pendingWhisk = screen !== 'service' || !!tasting || bowl.phase === 'served';
      this.session.equipWhisk(upgrades.whisk, this.pendingWhisk ? null : bowl.foam);
    }
    // Whoever travels along is a friend. As crew these two are no guests any more, so they could not become one later.
    if (upgrade === 'couple') for (const guest of ['haru', 'natsu'] as const) this.state.friends[guest] = Math.max(this.state.friends[guest] ?? 0, TUNING.habits.friend);
    this.lookAhead();
    this.bus.emit('upgraded', { upgrade, level: this.state.upgrades[upgrade] });
    return true;
  }

  /** Call once per frame. */
  step(timeMs: number): void {
    if (this.clock === null) this.clock = timeMs;
    const passed = Math.max(0, timeMs - this.clock) / 1000;
    this.clock = Math.max(this.clock, timeMs);
    // Recipes cover the bowl just like a pause. Even a helping paw waits.
    if (this.state.film || this.state.home || this.state.paused || this.state.recipe) return this.session.skip(timeMs);
    // A hidden page must not cool anybody's tea.
    const dt = Math.min(passed, TUNING.time.longestStep);
    if (this.action) {
      if (this.action.step(dt)) this.nextLine();
      return;
    }
    this.session.step(timeMs);
    if (dt === 0 || !this.open) return;
    if (this.state.tasting) return this.stepTasting(dt);
    this.time += dt;
    this.state.confirmPour = Math.max(0, this.state.confirmPour - passed);
    this.clearBowl(dt);
    this.keepFlow(dt);
    this.toast(dt);
    this.play(dt);
    const party = this.partyTime > 0;
    this.waiter.pace = this.power('shoes') * (party ? TUNING.party.walk : 1);
    this.waiter.hands = party || this.state.upgrades.yoke ? 2 : 1;
    this.waiter.step(dt);
    this.useWindow(dt);
    for (const guest of this.state.guests) this.live(guest, dt);
    this.seeOff();
    this.welcome(dt);
    this.help(dt);
    this.collectForYou(dt);
    this.bringWater(dt);
    this.playGame(dt);
    const hums = this.state.guests.some((guest) => guest.habit === 'hum' && guest.stage === 'waiting' && guest.paws === 0);
    this.boost.foam = (party ? TUNING.party.foam : 1) * (hums ? TUNING.habits.hum : 1);
    this.aim();
  }

  /** The truck is open and no page lies over it. At home everything waits. */
  private get open(): boolean {
    return this.state.screen === 'service' && !this.state.recipe && !this.state.home && !this.state.paused;
  }

  private get canWork(): boolean {
    return this.open && this.state.bowl.phase !== 'served' && this.state.tasting !== 'sip';
  }

  private get following(): DayPlan | undefined {
    return this.days[this.days.findIndex(day => day.day === this.plan.day) + 1];
  }

  private power(upgrade: UpgradeId): number {
    return TUNING.upgrades[upgrade].power[this.state.upgrades[upgrade]]!;
  }

  private at(table: number): Guest | undefined {
    return table < 0 ? undefined : this.state.guests.find((guest) => guest.table === table && guest.stage === 'waiting');
  }

  private wants(guest: Guest | undefined, what: Kind): boolean {
    return guest?.stage === 'waiting' && !guest.thinking && guest.order.some((part) => !part.sent && what(part.item));
  }

  /** Guests are kept in the order they came. */
  private first(what: Kind): Guest | undefined {
    for (const guest of this.state.guests) if (this.wants(guest, what)) return guest;
    return undefined;
  }

  /** Whoever has waited longest. */
  private oldest(what: Kind): Guest | undefined {
    let first: Guest | undefined;
    for (const guest of this.state.guests) if (this.wants(guest, what) && (!first || guest.warmth < first.warmth)) first = guest;
    // Water from Pon makes nobody a later guest: whoever minds being passed still goes first.
    const proud = this.state.guests.find((guest) => guest.habit === 'first' && !guest.passed && guest.paws === 0 && this.wants(guest, what));
    return proud && first && proud.id < first.id ? proud : first;
  }

  /**
   * Who gets a kept drink: the chosen guest, then whoever ordered exactly this and waits the longest.
   * A drink that nobody orders any more can be poured out.
   */
  private whoTakes(item: DrinkId): Guest | undefined {
    const same: Kind = (wanted) => wanted === item;
    const aimed = this.at(this.chosen);
    return this.wants(aimed, same) ? aimed : this.oldest(same);
  }

  private readonly canMake: Kind = item => isDrink(item) && canBecome(item, this.state.bowl);

  /** Points the paw button: at the chosen guest, else at whoever ordered what is in the bowl, else at whom it can still be made for, else at the longest waiting. */
  private aim(restored?: number): void {
    const { state } = this;
    if (!this.at(this.chosen)) this.chosen = -1;
    const made = kindOf(state.bowl);
    const aimed = this.at(this.chosen);
    const saved = restored !== undefined && Number.isInteger(restored) ? this.at(restored) : undefined;
    const now = this.at(state.target);
    // Honey lemon takes two steps. After the first one it is still meant for the same guest.
    const half = (made === 'honey' || made === 'lemon') && nextDrink(now) === 'honeylemon' && this.wants(now, isDrink);
    const keep = saved && this.wants(saved, this.canMake);
    let guest = this.wants(aimed, isDrink) ? aimed : keep ? saved : half ? now : undefined;
    // The second step has begun, but an older save does not say for whom.
    const next = state.bowl.mix?.what;
    // Choose the design before the swipe lands, even if an earlier order is for plain tea.
    if (next === 'chestnut' && state.bowl.easyToppings && !this.wants(aimed, isDrink)) {
      guest = this.oldest(item => item === 'chestnut') ?? guest;
    }
    if (!guest && ((made === 'honey' && next === 'lemon') || (made === 'lemon' && next === 'honey'))) guest = this.oldest(item => item === 'honeylemon');
    if (!guest && made !== 'usucha') guest = this.oldest(item => item === made);
    if (!guest && (made !== 'usucha' || (state.stations.includes('roast') && !freshPowder(state.bowl)))) {
      guest = this.oldest(this.canMake);
    }
    guest ??= this.oldest(isDrink);
    state.target = guest?.table ?? -1;
    this.session.wish = guest?.order.find(wantsDrawing)?.draw ?? null;
  }

  private drawingFor(item: DrinkId): Drawing | undefined {
    return item === 'chestnut' ? this.session.drawing(this.visitors.some(one => one.draw)) : undefined;
  }

  private park(tray: number, timeMs: number): boolean {
    const { bowl, trays } = this.state;
    if (this.mixingByHand()) return false;
    if (!finished(bowl)) {
      this.bus.emit('notYet', { what: 'tray', index: tray });
      return false;
    }
    const item = kindOf(bowl);
    const kept: Parked = { id: ++this.things, item, paws: pawsFor(bowl.foamStage), pour: bowl.pour, ...(bowl.helped && { helped: true }), ...this.drawingFor(item) };
    if (!this.session.serve(timeMs)) return false;
    this.bowlAway = TUNING.serve.clearSeconds;
    trays[tray] = kept;
    this.state.confirmPour = 0;
    this.bus.emit('parked', { tray, item: kept.item });
    return true;
  }

  private sendTray(tray: number, guest: Guest): void {
    const kept = this.state.trays[tray]!;
    this.state.trays[tray] = null;
    this.sendDrink(guest, kept.item, kept.paws, kept.pour ?? 0, kept.helped ?? false, 'tray', kept);
  }

  private sendDrink(guest: Guest, made: DrinkId, paws: Paws, pour: Pour, helped: boolean, from: 'bowl' | 'tray', { cream, starts }: Drawing = {}): void {
    const { foamTip, pourTip, warmTip } = TUNING.coins;
    const feat = made === 'usucha' ? null : BY_HAND[made];
    // The second of two bowls comes on top of the first.
    const before = guest.paws ? guest.tip + TUNING.coins.order : 0;
    guest.paws = Math.max(guest.paws, paws) as Paws;
    guest.pour = pour;
    guest.helped = helped;
    if (guest.habit === 'other' || guest.habit === 'same') guest.different = made !== this.lastDrink;
    this.lastDrink = made;
    const cold = RAIN.has(this.state.day) || SNOW[this.state.day] === 'heavy';
    guest.tip = before + foamTip[paws - 1]! + pourTip[pour]! + this.power('bowls') + this.power('teaJar') + warmTip[guest.warmth > 0.5 ? 0 : guest.warmth > 0 ? 1 : 2]! + drinkExtra(made) + (cold && HOT.has(made) ? TUNING.rain.hot : 0);
    if (guest.warmth > 0) guest.tip += this.power('glow');
    if (made === 'spring') guest.tip += this.power('basket');
    if (paws === 3 && this.board?.open && this.board.bonus === 'foam') this.earn(TUNING.menuBoard.foam);
    if (this.plan.board && made !== 'usucha') guest.tip += this.power('ladder');
    guest.steam = guest.warmth;
    guest.sweetFirst = guest.order.some((part) => !isDrink(part.item) && part.sent);
    if (paws === 3) this.state.foam.have += 1;
    if (this.state.goal.feat === 'paws') this.state.goal.have += paws;
    this.countStars(false);
    if (this.chosen === guest.table) this.chosen = -1;
    const others = this.state.guests.filter((other) => other !== guest && other.stage === 'waiting' && other.paws === 0);
    for (const other of others) {
      other.letOthers = true;
      if (other.id < guest.id) other.passed = true;
    }
    // Alone in the end: nobody was kept waiting.
    if (others.length === 0) guest.letOthers = true;
    const wish = guest.order.find(part => !part.sent && part.item === made)?.draw;
    const matches = made === 'chestnut' && cream && starts && wish && fits(cream, starts, wish);
    if (made === 'chestnut' && cream) guest.tip += this.power('brush');
    this.dispatch(guest, (item) => item === made, made, paws, from, cream && { cream, ...(starts && { starts }) });
    if (matches) {
      this.spark('drawing', guest.table);
      // Just what was wished for: a heart of its own, besides the one for the guest's habit.
      this.please(guest.id, guest.guest, guest.table);
    }
    if (feat && (feat !== 'roast' || !helped)) this.spark(feat, guest.table);
    if (pour === 2) this.spark('pour', guest.table);
    if (paws === 3) this.spark('silky', guest.table);
  }

  /** Puts something on the sill for Chasen, or through the second window. */
  private dispatch(guest: Guest, what: Kind, item: ItemId, paws: Paws, from: Source, drawing?: Drawing, flower = false): void {
    const { state } = this;
    guest.order.find((part) => !part.sent && what(part.item))!.sent = true;
    const last = guest.order.every((part) => part.sent);
    const parcel: Parcel & Drawing = { id: ++this.things, item, paws, table: guest.table, ...drawing, ...(flower && { whole: true }) };
    if (state.practice.includes(item)) state.practice = state.practice.filter((one) => one !== item);
    if (last) guest.times = this.partyTime > 0 ? TUNING.coins.party : 1;
    // A save taken by a sent listener must already point to the next order.
    if (isDrink(item)) this.aim();
    state.confirmPour = 0;
    this.bus.emit('sent', { parcel, from, last });
    if ((from === 'grill' || from === 'iron') && state.upgrades.longTruck) this.window.push({ parcel, time: TUNING.waiter.windowSeconds });
    else this.waiter.rail.push(parcel);
    if (!last) return;
    state.flow = this.flowTime > 0 ? state.flow + 1 : 1;
    this.flowTime = this.flowSeconds;
    state.flowLeft = 1;
    if (state.flow < 2) return;
    this.bus.emit('flow', { count: state.flow });
    this.spark('flow', guest.table);
  }

  private get flowSeconds(): number {
    return TUNING.flow.seconds * this.power('chime');
  }

  private pickedUp(count: number): void {
    this.bus.emit('pickedUp', { count });
    if (count > 1) this.spark('pair', -1);
  }

  private useWindow(dt: number): void {
    for (const one of this.window) one.time -= dt;
    while (this.window[0] && this.window[0].time <= 0) this.deliver(this.window.shift()!.parcel);
  }

  private deliver({ table, item, paws, cream, whole }: Parcel): void {
    if (this.state.tasting) {
      this.state.tasting = 'sip';
      this.sipping = TUNING.tasting.sipSeconds;
      this.bus.emit('tasted', undefined);
      return;
    }
    const guest = this.at(table);
    const part = guest?.order.find((one) => one.sent && !one.served && one.item === item);
    if (!guest || !part) return;
    part.served = true;
    if (cream) part.cream = cream;
    if (whole) part.whole = true;
    if (guest.habit === 'atOnce' && !isDrink(item)) guest.sweetAt = this.time;
    if (guest.habit === 'room' && isDrink(item)) {
      guest.room = !this.state.tables.some((place, i) => Math.abs(table - i) === 1 && place.state === 'dirty');
    }
    this.made[item] = (this.made[item] ?? 0) + 1;
    if (isDrink(item)) {
      if (this.state.game?.tables.includes(table)) this.endGame();
      if (guest.habit !== 'two' || !guest.teaAt) guest.teaAt = this.time;
    }
    this.bus.emit('guestServed', { id: guest.id, table, item, paws });
    if (isDrink(item) && guest.habit === 'couple') this.shareTea(guest);
    this.sitDownToEat(guest);
  }

  /** Only the two who came together can share this tea. The same two might come again later. */
  private shareTea(guest: Guest): void {
    if (!guest.partner) return;
    const other = this.state.guests.find((one) => one.id === guest.partner);
    if (other?.holds && this.time - other.teaAt < TUNING.habits.holdSeconds) {
      other.holds = false;
      this.please(other.id, other.guest, other.table);
      this.please(guest.id, guest.guest, guest.table);
      this.sitDownToEat(other);
    } else if (guest.partner > this.visits || (other && !other.teaAt)) {
      guest.holds = true;
      this.bus.emit('holds', { table: guest.table });
    }
  }

  /** A sweet may still be coming, even after the two bowls met. */
  private sitDownToEat(guest: Guest): void {
    if (guest.holds || !guest.order.every((one) => one.served)) {
      // Something sweet makes up for the cold.
      if (guest.habit === 'chilly' && guest.paws === 0) guest.warmth = 1;
      return;
    }
    guest.stage = 'eating';
    guest.progress = 0;
    guest.asleep = false;
    this.taste(guest);
  }

  /** The guest has everything. Was it the way this guest likes it? */
  private taste(guest: Guest): void {
    if (guest.habit === null || guest.habit === 'couple') return;
    if (guest.habit === 'twins') return this.tasteTogether(guest);
    const steams = guest.steam > 0.5;
    const met: Record<Exclude<HabitId, 'twins' | 'couple'>, boolean> = {
      room: guest.room === true,
      atOnce: guest.sweetAt !== undefined && Math.abs(guest.teaAt - guest.sweetAt) <= TUNING.habits.atOnceSeconds,
      other: guest.different === true,
      same: guest.different === false,
      late: guest.teaAt - guest.orderedAt >= TUNING.habits.lateSeconds,
      patient: guest.paws >= 2,
      hum: guest.paws === 3,
      gourmet: guest.paws === 3,
      hurry: steams,
      chilly: steams,
      dreamy: steams,
      cheer: guest.paws === 3,
      nap: !guest.slept || guest.paws === 3,
      sweet: guest.sweetFirst,
      encore: !guest.more && guest.steam > 0,
      giving: guest.letOthers,
      grumpy: guest.pour === 2,
      impatient: steams || guest.petted,
      rain: guest.paws === 3,
      bow: guest.petted,
      exact: guest.pour === 2 && guest.paws === 3,
      first: !guest.passed,
      byHand: !guest.helped,
      two: this.time - guest.teaAt <= TUNING.habits.twoSeconds,
      chat: this.state.guests.some((other) => other !== guest && (other.stage === 'waiting' || other.stage === 'eating')),
    };
    if (met[guest.habit]) this.please(guest.id, guest.guest, guest.table);
  }

  /** The twins look at the tea only: a sweet may come later. */
  private tasteTogether({ id, guest, table, teaAt }: Guest): void {
    const other = this.twins.findIndex((one) => one.guest !== guest && Math.abs(teaAt - one.teaAt) <= TUNING.habits.twinSeconds);
    if (other < 0) {
      this.twins.push({ id, guest, table, teaAt });
      return;
    }
    const [first] = this.twins.splice(other, 1);
    // The first one may be gone, and somebody else on that seat. Then the heart rises here.
    const stays = this.state.guests.some((one) => one.id === first!.id && one.stage === 'eating');
    this.please(first!.id, first!.guest, stays ? first!.table : table);
    this.please(id, guest, table);
  }

  /** A heart for the guest book, and a few coins more. */
  private please(id: number, guest: GuestId, table: number): void {
    const { state } = this;
    const hearts = (state.friends[guest] = (state.friends[guest] ?? 0) + 1);
    if (hearts === TUNING.habits.friend) state.news.book = state.news.garden = true;
    state.hearts.have += 1;
    if (state.wishes && state.wishes.count < state.wishes.most) {
      this.bus.emit('wish', { table, count: ++state.wishes.count });
    }
    this.countGold();
    const here = state.guests.find((one) => one.id === id && (one.stage === 'eating' || one.stage === 'waiting'));
    if (here) here.glad = true;
    const tip = TUNING.habits.tip + this.power('flowers') + this.power('post');
    if (this.board?.open && this.board.bonus === 'hearts') this.earn(TUNING.menuBoard.hearts);
    if (here) here.tip += tip;
    else this.earn(tip);
    this.bus.emit('heart', { guest, table, hearts });
    if (state.goal.feat === 'heart') state.goal.have += 1;
    if (GUESTS[guest].habit === 'cheer') this.lightUp('heart', table);
  }

  /** Something done well. It counts for the day's challenge and lights a lantern. */
  private spark(why: Feat, table: number): void {
    const { state } = this;
    this.feats[why] = (this.feats[why] ?? 0) + 1;
    if (state.goal.feat === why) state.goal.have += 1;
    this.countStars(false);
    this.lightUp(why, table);
  }

  private lightUp(why: Feat, table: number): void {
    const { state } = this;
    if (state.lanterns === null) return;
    this.bus.emit('spark', { why, table });
    const { seconds } = TUNING.party;
    const lanterns = TUNING.party.lanterns - this.power('bigLight');
    if (this.partyTime > 0) {
      // The next party starts lighting up during this one, but never cuts it short.
      state.lanterns = Math.min(lanterns - 1, state.lanterns + 1);
      return;
    }
    state.lanterns += 1;
    if (state.lanterns < lanterns) return;
    state.lanterns = 0;
    this.partyTime = seconds * this.power('drum');
    state.party = 1;
    this.bus.emit('party', { on: true });
  }

  private toast(dt: number): void {
    if (this.partyTime <= 0) return;
    this.partyTime = Math.max(0, this.partyTime - dt);
    this.state.party = this.partyTime / (TUNING.party.seconds * this.power('drum'));
    if (this.partyTime === 0) this.bus.emit('party', { on: false });
  }

  /** Flow never costs anything: when it runs out, the next order simply starts a new one. */
  private keepFlow(dt: number): void {
    const { state } = this;
    if (!state.flow) return;
    this.flowTime = Math.max(0, this.flowTime - dt);
    state.flowLeft = this.flowTime / this.flowSeconds;
    if (this.flowTime === 0) state.flow = 0;
  }

  /** What cooks by itself, and the kitten who loves it. */
  private play(dt: number): void {
    const { grill, cake, kitten, upgrades } = this.state;
    if (cake && (cake.batch || (!cake.slices && SPECIALS[this.state.stop]?.made !== 'peel'))) {
      const { pies, bakeSeconds } = TUNING.cake;
      const seconds = (cake.batch ? pies.bakeSeconds : bakeSeconds)[upgrades.cakeUp]!;
      cake.progress = Math.min(1, cake.progress + dt / seconds);
      if (cake.progress === 1) {
        const count = cake.batch ? Math.min(pies.batch, cake.most - cake.slices) : cake.most;
        cake.slices += count;
        if (cake.batch === 'flower') cake.flowers += count;
        delete cake.batch;
        cake.progress = 0;
        this.bus.emit('cake', { slices: cake.slices });
      }
    }
    this.cook('grill', dt);
    this.cook('iron', dt);

    const { sneakSeconds, caughtSeconds, runSeconds, gapSeconds } = TUNING.kitten;
    if (!kitten) {
      if (!grill || this.kittens === 0) return;
      this.kittenWait -= dt;
      if (this.kittenWait > 0 || this.state.served === this.state.totalGuests) return;
      this.kittens -= 1;
      this.kittenWait = gapSeconds;
      this.setKitten('sneak');
      return;
    }
    kitten.progress = Math.min(1, kitten.progress + dt / { sneak: sneakSeconds, caught: caughtSeconds, run: runSeconds }[kitten.stage]);
    if (kitten.progress < 1) return;
    if (kitten.stage === 'sneak') this.setKitten('run');
    else this.state.kitten = null;
  }

  private cook(on: CookerId, dt: number): void {
    const slots = this.state[on];
    if (!slots) return;
    const { seconds, freshSeconds, speed, keeps } = TUNING.grill;
    const level = this.state.upgrades[COOKERS[on].level];
    const { keeps: hers, turns } = TUNING.staff;
    const kiku = this.kiku;
    slots.forEach((one, slot) => {
      if (one.stage === 'golden') one.fresh = Math.max(0, one.fresh - dt / (freshSeconds * keeps[level]! * hers[kiku]!));
      if (one.stage !== 'raw') return;
      one.progress = Math.min(1, one.progress + (dt * speed[level]! * turns[kiku]!) / seconds);
      if (one.progress < 1) return;
      one.stage = 'golden';
      one.fresh = 1;
      this.bus.emit('grill', { stage: 'golden', slot, on });
    });
  }

  /** Not on the truck, or how much she has learned, counted from 1. */
  private get kiku(): number {
    const { kiku, kikuSkill } = this.state.upgrades;
    return kiku ? 1 + kikuSkill : 0;
  }

  private startCooking(on: CookerId, slot: number): void {
    Object.assign(this.state[on]![slot]!, { stage: 'raw', progress: 0, fresh: 0 });
    this.bus.emit('grill', { stage: 'raw', slot, on });
  }

  private setKitten(stage: KittenStage): void {
    this.state.kitten = { stage, progress: 0 };
    this.bus.emit('kitten', { stage });
  }

  /** Kiku learns to see that somebody waits for something sweet, and that no hot plate is busy with it. */
  private bake(dt: number): void {
    const { state, ready } = this;
    const { bakesFrom, bakeDelay } = TUNING.staff;
    let next: CookerId | null = null;
    if (this.kiku >= bakesFrom) for (const on of BOTH) if (!next && state[on]?.every(isEmpty) && this.first(COOKERS[on].wanted)) next = on;
    ready.bake = next ? ready.bake + dt : 0;
    if (!next || ready.bake < bakeDelay) return;
    ready.bake = 0;
    this.startCooking(next, 0);
  }

  /** Hired cats do the chores around the whisking. */
  private help(dt: number): void {
    const { ready, state, session } = this;
    this.bake(dt);
    if (state.bowl.peel) {
      ready.peel = 0;
      return;
    }
    const { sobaSkill, sumiSkill } = state.upgrades;
    const { siftEvery, whiskDelay, pourDelay, pourWaits, pourSpeed, pourShort, addsFrom, addDelay, latteDelay, milkSeconds } = TUNING.staff;
    const { cake } = state;
    const canPeel = cake && !cake.slices && this.canPeel &&
      state.upgrades.sumi && sumiSkill >= addsFrom && !session.busy && this.first(item => item === cake.item);
    ready.peel = canPeel ? ready.peel + dt : 0;
    if (ready.peel >= TUNING.staff.peelDelay) {
      ready.peel = 0;
      this.bus.emit('peeled', { whole: false });
      this.bakePies(false);
    }
    const sifting = state.upgrades.soba > 0 && state.bowl.phase === 'sift';
    ready.sift = sifting ? ready.sift + dt : 0;
    if (ready.sift >= siftEvery[sobaSkill]!) {
      ready.sift = 0;
      session.helpSift();
    }
    const pouring = state.upgrades.sumi > 0 && state.bowl.phase === 'pour';
    ready.pour = pouring ? ready.pour + dt : 0;
    if (ready.pour >= (pourMatters(state) ? pourWaits : pourDelay)) session.helpPour(pourSpeed[sumiSkill]!, pourShort[sumiSkill]!);
    // Whoever has learned more goes on where the player left off.
    const { mix } = state.bowl;
    // Even one stroke commits the powder. Leave the choice open for the player.
    let rests = this.power('sobaSkill') > 0 && state.bowl.phase === 'whisk' && !state.bowl.whisking;
    if (rests && state.stations.includes('roast')) {
      const order = nextDrink(this.at(state.target), state.bowl);
      rests = order !== null && (order === 'hojicha') === state.bowl.roast;
    }
    ready.whisk = rests ? ready.whisk + dt : 0;
    if (ready.whisk >= whiskDelay) {
      // Soba never takes back the first of two taps on the tea plant.
      session.helpWhisk(this.power('sobaSkill') * dt);
    }
    // Whoever works with their own hands is never interrupted.
    const working = !!mix && (mix.held || mix.progress > 0 || mix.what !== this.mixing);
    this.mixing = mix?.what ?? null;
    const missing = sumiSkill >= addsFrom && whisked(state.bowl) && !state.bowl.whisking && !state.bowl.pouringMilk && !working && !state.pair ? this.missing() : null;
    ready.add = missing ? ready.add + dt : 0;
    // Milk ends the whisking, so she waits until the foam is silky or the player has clearly stopped.
    const delay = Math.max(pourDelay, addDelay - state.bowl.whiskLevel * TUNING.staff.addSoonerPerWhisk);
    const patience = mix || (missing === 'latte' && state.bowl.phase === 'whisk' && state.bowl.foamStage < 3) ? latteDelay : delay;
    // Keep the bowl as it is while the player decides whether to give it to the plant.
    if (!missing || ready.add < patience || this.clock === null || tapAgain(state)) return;
    if (missing === 'latte' && state.bowl.phase === 'milk') session.helpMilk((TUNING.art.least / milkSeconds) * dt);
    else if (missing === 'chestnut' && state.upgrades.brush >= TUNING.mix.drawing.helpFrom) {
      session.add('chestnut', this.clock, session.wish ?? undefined);
    } else if (missing !== 'hojicha') ADD[missing](session, this.clock);
  }

  /** What still has to go into the bowl for the guest it is meant for. */
  private missing(): Taste | null {
    const { bowl } = this.state;
    const guest = this.at(this.state.target);
    // Some want nobody's paws but the player's.
    if (guest?.habit === 'byHand') return null;
    const wanted = nextDrink(guest, bowl);
    const made = kindOf(bowl);
    return made === 'usucha' || bowl.roast || (wanted === 'honeylemon' && (made === 'honey' || made === 'lemon')) ? nextTaste(wanted, bowl) : null;
  }

  /** Pon brings lemon water to whoever has waited longest. The wait feels shorter afterwards. */
  private bringWater(dt: number): void {
    const { state, ready } = this;
    if (!state.upgrades.pon) return;
    const { every, walk, warms, below } = TUNING.staff.water;
    const level = state.upgrades.ponSkill;
    if (state.water) {
      const { water } = state;
      const guest = this.at(water.table);
      const thirsty = guest?.stage === 'waiting' && guest.paws === 0;
      water.progress = Math.min(1, water.progress + dt / walk[level]!);
      if (thirsty && water.progress < 1) return;
      state.water = null;
      if (!thirsty) return;
      guest.warmth = Math.min(1, guest.warmth + warms[level]!);
      this.bus.emit('water', { table: water.table });
      return;
    }
    ready.water += dt;
    if (ready.water < every[level]!) return;
    let longest: Guest | null = null;
    for (const guest of state.guests) {
      if (!waitingForTea(guest) || state.game?.tables.includes(guest.table) || guest.warmth >= below[level]!) continue;
      if (!longest || guest.warmth < longest.warmth) longest = guest;
    }
    if (!longest) return;
    ready.water = 0;
    state.water = { table: longest.table, progress: 0 };
  }

  /** Haru needs two players. Pon can still take a glass to a third table. */
  private playGame(dt: number): void {
    const { state, ready } = this;
    const { couple, gameSkill } = state.upgrades;
    if (!couple) return;
    const { every, rounds, below } = TUNING.staff.game;
    if (state.game) {
      state.game.progress += dt / rounds[gameSkill]!;
      if (state.game.progress >= 1) this.endGame();
      return;
    }
    ready.game += dt;
    if (ready.game < every[gameSkill]!) return;
    let first: Guest | undefined;
    let second: Guest | undefined;
    for (const guest of state.guests) {
      if (!waitingForTea(guest) || guest.warmth >= below || state.water?.table === guest.table) continue;
      if (!first || guest.orderedAt < first.orderedAt) {
        second = first;
        first = guest;
      } else if (!second || guest.orderedAt < second.orderedAt) second = guest;
    }
    if (!first || !second) return;
    const tables = [first.table, second.table] as const;
    state.game = { tables, progress: 0 };
    for (const guest of [first, second]) {
      if (!guest.played) guest.paid += this.power('gameSkill');
      guest.played = true;
    }
    this.bus.emit('play', { tables, on: true });
  }

  private endGame(): void {
    const { tables } = this.state.game!;
    this.state.game = null;
    this.ready.game = 0;
    this.bus.emit('play', { tables, on: false });
  }

  /** The hired kitten runs to a table with coins and brings them. */
  private collectForYou(dt: number): void {
    const { state, ready } = this;
    if (!state.upgrades.kitty) return;
    if (state.helper) {
      const { helper } = state;
      helper.progress = Math.min(1, helper.progress + dt / this.power('kitty'));
      const dirty = state.tables[helper.table]?.state === 'dirty';
      if (dirty && helper.progress < 1) return;
      state.helper = null;
      if (dirty) this.collect(helper.table);
      return;
    }
    const table = state.tables.findIndex((one) => one.state === 'dirty');
    ready.collect = table >= 0 ? ready.collect + dt : 0;
    if (ready.collect < TUNING.staff.kittyWait) return;
    ready.collect = 0;
    state.helper = { table, progress: 0 };
  }

  private live(guest: Guest, dt: number): void {
    const { walkSeconds, eatSeconds, leaveSeconds, warmSeconds } = TUNING.day;
    const { cooling, eating, napBelow, chat } = TUNING.habits;
    switch (guest.stage) {
      case 'line':
        break;
      case 'walking':
        guest.progress = Math.min(1, guest.progress + dt / walkSeconds);
        if (guest.progress < 1) break;
        guest.stage = 'waiting';
        guest.progress = 0;
        if (!guest.thinking) this.order(guest);
        break;
      case 'waiting': {
        if (guest.thinking) {
          guest.choosing -= dt;
          if (guest.choosing > 0) break;
          guest.thinking = false;
          this.order(guest);
          break;
        }
        if (guest.holds) {
          if (this.time - guest.teaAt >= TUNING.habits.holdSeconds) {
            guest.holds = false;
            this.sitDownToEat(guest);
          }
          break;
        }
        // Once the drink is on its way, Chasen's walk costs nothing.
        if (guest.paws !== 0 || guest.asleep || this.state.game?.tables.includes(guest.table)) break;
        if (this.time - guest.orderedAt <= this.power('footbath')) break;
        // Nobody minds waiting for something that is made for the first time.
        if (guest.order.some((part) => !part.sent && this.state.practice.includes(part.item))) break;
        const stories = this.state.guests.some((other) => other !== guest && other.habit === 'chat' && (other.stage === 'waiting' || other.stage === 'eating'));
        const pace = (guest.habit && guest.habit in cooling ? cooling[guest.habit as keyof typeof cooling] : 1) * (stories ? chat : 1) * (this.state.rush ? TUNING.rush.cooling : 1) * (RAIN.has(this.state.day) ? TUNING.rain.cooling : 1);
        guest.warmth = Math.max(0, guest.warmth - (dt * pace) / (warmSeconds * this.power('cushions') * this.power('stove') * (this.plan.board ? this.power('doorbell') : 1)));
        if (guest.habit === 'nap' && guest.warmth < napBelow) guest.asleep = guest.slept = true;
        break;
      }
      case 'eating':
        guest.progress = Math.min(1, guest.progress + dt / (eatSeconds * (guest.habit && guest.habit in eating ? eating[guest.habit as keyof typeof eating] : 1)));
        if (guest.progress === 1) this.finish(guest);
        break;
      case 'leaving':
        guest.progress = Math.min(1, guest.progress + dt / leaveSeconds);
        break;
    }
  }

  private order(guest: Guest): void {
    guest.orderedAt = this.time;
    this.bus.emit('ordered', { id: guest.id, table: guest.table });
  }

  private sweetPrice(item: SweetId, day = this.state.day): number {
    // On the road before the oven, the food of a place brings what a slice of cake would bring there.
    const more = this.power(TASTES[item]) + (TASTES[item] === 'oven' && day < OVEN_FROM ? this.power('cakeTaste') : 0);
    return (item === 'taiyaki' ? TUNING.coins.taiyaki : TUNING.coins.sweet) + more;
  }

  private finish(guest: Guest): void {
    const { order } = TUNING.coins;
    let sweets = 0;
    for (const { item, whole } of guest.order) {
      if (!isDrink(item)) sweets += this.sweetPrice(item) + (whole ? TUNING.coins.flower : 0);
    }
    const subtotal = guest.paid + (order + sweets + guest.tip + this.power('lights') + this.power('sail') + this.power('lamps')) * guest.times;
    const { id, table } = guest;
    if (guest.more) {
      // The same again, please.
      const { item, draw } = guest.order.find((part) => isDrink(part.item))!;
      const sweet = guest.habit === 'atOnce' && guest.order.find(part => !isDrink(part.item));
      Object.assign(guest, { stage: 'waiting', progress: 0, warmth: 1, paws: 0, tip: 0, times: 1, more: false, paid: subtotal });
      guest.order = [{ item, ...(draw && { draw }), sent: false, served: false }];
      if (sweet) {
        guest.sweetAt = undefined;
        guest.order.push({ item: sweet.item, sent: false, served: false });
      }
      this.order(guest);
      return;
    }
    // A strip pays once per guest, even during a party or a second round.
    const coins = subtotal + (this.state.wishes?.count ?? 0) * this.power('branch');
    guest.stage = 'leaving';
    guest.progress = 0;
    this.state.served += 1;
    this.looked += 1;
    this.state.tables[table] = { state: 'dirty', coins };
    this.earn(coins);
    this.countStars(false);
    this.bus.emit('guestDone', { id, table, paws: guest.paws || 1, coins });
    this.countFriend(guest);
  }

  /** When the last of the friends has had tea, all of them say thank you. */
  private countFriend({ friend }: Guest): void {
    const { rush } = this.state;
    if (!friend || !rush) return;
    rush.have += 1;
    if (rush.have < rush.count) return;
    const { street, coins: each } = TUNING.rush;
    const coins = rush.count * each + (this.power('street') >= street.paidFrom ? street.coins : 0);
    this.state.rush = null;
    this.earn(coins);
    this.bus.emit('rush', { on: false, count: rush.count, coins });
  }

  private earn(coins: number): void {
    this.state.coins += coins;
    this.state.earned += coins;
  }

  private collect(table: number): void {
    const { coins } = this.state.tables[table]!;
    this.state.tables[table] = { state: 'free', coins: 0 };
    this.bus.emit('collected', { table, coins });
  }

  private seat(guest: Guest, table: number): boolean {
    const { guests, tables } = this.state;
    // Let a solo visitor take a free single when the twins or a couple are
    // next in line. Never hold a place at the cost of making somebody wait.
    if (this.sharedPairs && table === 0 && tables[1]?.state === 'free' && guest.habit !== 'twins' && guest.habit !== 'couple') {
      const next = guests.find(one => one.stage === 'line' && one.place === 1)?.habit ??
        (this.visitors[this.arrived] && this.habitOf(this.visitors[this.arrived]!));
      if (next === 'twins' || next === 'couple') {
        const single = tables.findIndex((place, i) => i > 1 && place.state === 'free');
        if (single >= 0) table = single;
      }
    }
    // Yama never sits beside the gate. He rather waits for another seat.
    if (guest.habit === 'room' && table === 0 && tables.length > 1) {
      table = tables.findIndex((place, i) => i > 0 && place.state === 'free');
      if (table < 0) return false;
    }
    // On their first visit the twins wait for two seats, then follow one another a second apart.
    if (guest.habit === 'twins' && this.plan.day === GUESTS[guest.guest].from) {
      const other = guests.find((one) => one !== guest && one.habit === 'twins');
      const next = this.visitors[this.arrived];
      if (!other && next && GUESTS[next.guest].habit === 'twins') return false;
      if (other?.stage === 'line' && !tables.some((one, i) => i !== table && one.state === 'free')) return false;
      if (other?.stage === 'walking' && other.progress * TUNING.day.walkSeconds < TUNING.habits.twinGap) return false;
    }
    guest.stage = 'walking';
    guest.progress = 0;
    guest.table = table;
    guest.place = -1;
    tables[table] = { state: 'taken', coins: 0 };
    for (const other of guests) if (other.place > 0) other.place -= 1;
    this.bus.emit('seated', { id: guest.id, table });
    return true;
  }

  private seeOff(): void {
    const { guests } = this.state;
    for (let i = guests.length - 1; i >= 0; i--) {
      if (guests[i]!.stage === 'leaving' && guests[i]!.progress === 1) guests.splice(i, 1);
    }
  }

  /** As soon as a table is free the first in line goes there. Nobody has to be told. */
  private seatNext(dt: number): void {
    const { tables, guests } = this.state;
    const table = tables.findIndex(({ state }) => state === 'free');
    const front = table < 0 ? undefined : guests.find((guest) => guest.place === 0 && guest.stage === 'line');
    this.ready.seat = front ? this.ready.seat + dt : 0;
    if (!front || this.ready.seat < TUNING.day.seatDelay) return;
    if (this.seat(front, table)) this.ready.seat = 0;
  }

  /** Lets the next guest join the line, and closes the day after the last one. */
  private welcome(dt: number): void {
    const { state } = this;
    this.seatNext(dt);
    const { emptyGap, quietGap, endPause, line, arrivalGap, calm } = TUNING.day;
    this.wait -= dt;
    const next = this.visitors[this.arrived];
    if (!next) {
      if (state.guests.length > 0) this.wait = endPause;
      else if (this.wait <= 0) this.close();
      return;
    }
    if (this.arrived > 0 && !state.guests.some((guest) => guest.stage !== 'leaving')) this.wait = Math.min(this.wait, emptyGap);
    // Everybody has their tea: time for somebody new. So the day goes as fast as its player.
    else if (!state.guests.some(({ stage, paws }) => stage === 'line' || stage === 'walking' || (stage === 'waiting' && paws === 0))) this.wait = Math.min(this.wait, quietGap);
    // The friends have the terrace to themselves.
    let current: Group | undefined;
    for (const nextGroup of this.groups) {
      if (nextGroup.from > this.arrived) break;
      current = nextGroup;
    }
    const group = current;
    if (state.rush && group && this.arrived >= group.from + group.count) return;
    let waiting = 0;
    for (const guest of state.guests) if (guest.stage === 'line') waiting += 1;
    // Somebody who is still here cannot come in again.
    if (this.wait > 0 || waiting >= line || state.guests.some(({ guest }) => guest === next.guest)) return;
    const friend = !!group && this.arrived >= group.from && this.arrived < group.from + group.count;
    if (friend && this.arrived === group.from) {
      state.rush = { count: group.count, have: 0 };
      this.bus.emit('rush', { on: true, count: group.count, coins: 0 });
    }
    this.arrived += 1;
    // More tables, more life.
    this.wait = ((this.visitors[this.arrived]?.after ?? arrivalGap) * calm * this.plan.tables) / this.furniture;
    if (friend && this.arrived < group.from + group.count) this.wait = TUNING.rush.gap;
    const order: Writable<OrderPart>[] = [{ item: next.drink, sent: false, served: false }];
    if (next.draw && next.drink === 'chestnut') order[0]!.draw = next.draw;
    if (next.sweet) order.push({ item: next.sweet, sent: false, served: false });
    if (next.second) order.push({ item: next.second, sent: false, served: false });
    const habit = this.habitOf(next);
    const index = this.arrived - 1;
    const partner = this.partners[index];
    const again = friend && (this.plan.secondRound || index === group.extraTea);
    const id = ++this.visits;
    const guest: Guest = {
      id, guest: next.guest, stage: 'line', progress: 0, place: waiting, table: -1, warmth: 1, order, paws: 0, tip: 0, times: 1,
      holds: false, orderedAt: 0, played: false, partner: partner === undefined ? 0 : id + partner - index,
      habit, asleep: false, thinking: habit === 'dreamy', glad: false, friend,
      steam: 1, sweetFirst: false, slept: false, petted: false, pour: 0, letOthers: false, passed: false, helped: false, teaAt: 0, choosing: TUNING.habits.thinkSeconds, more: habit === 'encore' || again, paid: 0,
    };
    if (habit && state.friends[guest.guest] === undefined) {
      state.friends[guest.guest] = 0;
      state.news.book = true;
    }
    state.guests.push(guest);
    this.bus.emit('guestArrived', { id: guest.id, guest: guest.guest });
  }

  private clearBowl(dt: number): void {
    if (this.bowlAway <= 0) return;
    this.bowlAway -= dt;
    if (this.bowlAway <= 0) {
      this.session.replay();
      this.startWhisk();
    }
  }

  private countStars(over: boolean): void {
    const { state } = this;
    const good = state.foam.have >= state.foam.count;
    const won = state.goal.have >= state.goal.count;
    state.stars = (Number(over) + Number(good) + Number(won)) as 0 | Paws;
    this.countGold();
  }

  private countGold(): void {
    const { stars, hearts } = this.state;
    this.state.gold = stars === 3 && hearts.have >= hearts.count;
  }

  /** A habit shows from its own day on, and then also on days that are played again. */
  private habitOf({ guest }: Visitor): HabitId | null {
    const { habit, from } = GUESTS[guest];
    return Math.max(this.plan.day, this.farthest) >= from ? habit : null;
  }

  /** The last day that was finished. */
  private get farthest(): number {
    return Math.max(0, ...Object.keys(this.best).map(Number));
  }

  private close(): void {
    const { state } = this;
    state.tables.forEach((table, i) => table.state === 'dirty' && this.collect(i));
    this.countStars(true);
    const first = !this.best[state.day];
    if (!first && state.stars >= 2 && trailAt(state.day) && !state.stamps.includes(state.day)) {
      state.stamps = [...state.stamps, state.day];
      this.bus.emit('stamped', { day: state.day });
    }
    this.best[state.day] = Math.max(this.best[state.day] ?? 0, state.stars);
    if (state.gold) this.golden.add(state.day);
    // The evening dew.
    state.plant += 1;
    const wasOpen = state.gardenOpen;
    this.partyTime = 0;
    state.party = 0;
    state.rush = null;
    state.kitten = null;
    // Whatever was being prepared is put away, so nothing keeps pouring behind the evening screen.
    this.session.restart();
    this.lookAhead();
    if ((state.gardenOpen && !wasOpen) || (first && state.day === TUNING.garden.house)) state.news.garden = true;
    state.ending = true;
    state.storyLine = 0;
    this.show((first || this.retell || (this.plan.finale && !state.painted) || this.untold.has(state.day)) && this.lines.length > 0 ? 'story' : 'dayEnd');
  }

  private resetBoard(): void {
    if (!this.plan.board) return;
    this.plan = this.days.find(day => day.day === this.plan.day)!;
    this.board = undefined;
  }

  /** Sets the truck up for `plan`, ready to open. */
  private furniture = 0;

  get sharedPairs(): number {
    // If an old save still needs more seats, give those guests temporary
    // single tables until closing. Their orders and seat numbers stay put.
    return Number(this.state.tables.length > this.furniture);
  }

  /** Keep saved seat numbers stable, even on a device with different preferences.
   * Wait for the next day before removing any occupied place or unclaimed bill. */
  setShared(on: boolean): void {
    this.shared = on;
    const { tables, guests, tasting } = this.state;
    if (tasting) return;
    const seats = capacity(this.furniture, on);
    if (seats === tables.length) return;
    if (tables.slice(seats).some(t => t.state !== 'free') || guests.some(g => g.table >= seats)) return;
    while (tables.length < seats) tables.push({ state: 'free', coins: 0 });
    tables.length = seats;
    this.waiter.resize(seats, this.sharedPairs > 0);
  }

  private prepare(saved?: Moment): void {
    const { state, plan } = this;
    state.board = null;
    state.day = plan.day;
    state.stop = plan.stop;
    state.storyLine = 0;
    state.ending = false;
    this.retell = false;
    state.stations = stationsFor(plan, state.upgrades);
    const savedSeats = saved?.tables?.length;
    let more = this.power('tables');
    let guests = state.upgrades.couple ? plan.guests.filter(({ guest }) => GUESTS[guest].habit !== 'couple') : plan.guests;
    // A table bought while visiting home takes effect next day. A shared
    // terrace can have six seats at several upgrade levels, so match the orders too.
    if (saved && savedSeats) {
      // A returning player may still be serving the previous cast. Keep those
      // exact orders until tomorrow, even after a second mid-day save.
      const previous = guests.some(v => v.prior) ? guests.map(v => v.prior ? { ...v, guest: v.prior } : v) : undefined;
      for (let level = more; level >= 0; level--) {
        const n = plan.tables + level;
        if (!savedCapacity(n, savedSeats)) continue;
        const prior = previous && withMore(previous, level * MORE_GUESTS);
        if (previous && prior && (saved.plan === this.signature(prior, savedSeats) || this.onlyFoodChanged(saved.plan, prior, savedSeats))) {
          guests = previous;
          more = level;
          break;
        }
        if (saved.plan === this.signature(withMore(guests, level * MORE_GUESTS), savedSeats)) {
          more = level;
          break;
        }
      }
    }
    this.visitors = withMore(guests, more * MORE_GUESTS);
    const { visitors } = this;
    this.partners = partnersIn(visitors);
    const extra = Number(this.power('street') >= TUNING.rush.street.extraFrom);
    // Extra chairs give the queue room without speeding up arrivals or changing the day's groups.
    const seats = this.furniture = plan.tables + more;
    this.groups = [];
    const rushes = plan.rushes ?? 1;
    for (let i = 0; i < rushes; i++) {
      const start = Math.floor(i * visitors.length / rushes);
      const end = Math.floor((i + 1) * visitors.length / rushes);
      const group = friendsIn(visitors, seats, this.partners, extra, start, end);
      if (group) this.groups.push(group);
    }
    if (this.power('street') >= TUNING.rush.street.roundFrom) {
      for (const group of this.groups) {
        // Choose someone who wasn't already going to ask for seconds.
        for (let i = group.from; i < group.from + group.count; i++) {
          const habit = GUESTS[visitors[i]!.guest].habit;
          if (habit === 'encore' || habit === 'couple' || habit === 'twins' || habit === 'two' || habit === 'atOnce') continue;
          group.extraTea = i;
          break;
        }
      }
    }
    this.lastDrink = undefined;
    state.wishes = state.upgrades.branch ? { count: 0, most: TUNING.habits.strips } : null;
    state.rush = null;
    state.tasting = null;
    const length = savedSeats && savedCapacity(seats, savedSeats) ? savedSeats : capacity(seats, this.shared);
    state.tables = Array.from({ length }, () => ({ state: 'free' as const, coins: 0 }));
    state.guests.length = 0;
    state.trays = Array.from({ length: 1 + this.power('tyres') + this.power('trays') }, () => null);
    const { upgrades } = state;
    const asked = (sweet: SweetId) => visitors.some((guest) => guest.sweet === sweet);
    const cooker = (on: CookerId): Slot[] | null =>
      upgrades[on] > 0 && asked(COOKERS[on].item) ? Array.from({ length: TUNING.grill.slots[upgrades[COOKERS[on].level]]! }, () => ({ stage: 'empty', progress: 0, fresh: 0 })) : null;
    state.grill = cooker('grill');
    state.iron = cooker('iron');
    const special = specialOn(plan);
    const item = special?.item ?? 'cake';
    const most = TUNING.cake.slices[upgrades.cakeUp]! + Number(!!special && upgrades.oven >= TUNING.cake.extraFromOven);
    state.cake = upgrades.cake && asked(item) ? {
      item, slices: special?.made === 'peel' ? 0 : most, most, progress: 0, flowers: 0,
    } : null;
    this.ready.peel = 0;
    state.helper = state.game = state.water = null;
    this.ready.game = this.ready.water = 0;
    state.recipe = null;
    state.practice = [];
    this.lessons = [];
    state.kitten = null;
    state.target = -1;
    state.served = 0;
    state.totalGuests = visitors.length;
    state.earned = 0;
    const wishes = visitors.map((guest) => this.habitOf(guest));
    const additional = (group: Group) => plan.secondRound ? group.count : Number(group.extraTea !== undefined);
    const drinks = visitors.length + visitors.filter(({ second }) => second).length + wishes.filter((habit) => habit === 'encore').length +
      this.groups.reduce((total, group) => total + additional(group), 0);
    const { feat, count } = plan.goal;
    const hearts = wishes.filter((habit) => habit !== null).length;
    const available = guests.length === plan.guests.length ? count : possible(feat, visitors, drinks, hearts);
    state.goal = { feat, count: Math.min(count, available), have: 0 };
    state.foam = { count: Math.ceil(drinks * TUNING.stars.foam[plan.stop]), have: 0 };
    state.hearts = { count: Math.max(1, Math.round(hearts * TUNING.stars.hearts)), have: 0 };
    state.gold = false;
    state.bestGold = this.golden.has(plan.day);
    state.stars = 0;
    state.best = (this.best[plan.day] ?? 0) as 0 | Paws;
    state.flow = 0;
    state.flowLeft = 0;
    state.lanterns = plan.lanterns ? 0 : null;
    state.party = 0;
    this.waiter.reset(state.tables.length, this.sharedPairs > 0);
    this.window.length = 0;
    this.wait = TUNING.day.firstGuest;
    this.arrived = 0;
    this.bowlAway = 0;
    this.flowTime = 0;
    this.partyTime = 0;
    this.time = 0;
    this.twins.length = 0;
    this.chosen = -1;
    // Once she is hired she has better things to do than to steal dango.
    this.kittens = state.upgrades.kitty ? 0 : plan.kitten;
    this.boost.foam = 1;
    this.session.equipWhisk(state.upgrades.whisk);
    this.boost.kettle = state.upgrades.kettle;
    this.boost.sieve = state.upgrades.sieve;
    state.confirmPour = 0;
    this.session.wish = null;
    this.kittenWait = TUNING.kitten.gapSeconds;
    this.session.restart();
  }

  /** A story bowl leaves the purchase waiting for real service. */
  private startWhisk(oldFoam = 0): void {
    if (!this.pendingWhisk) return;
    this.session.equipWhisk(this.state.upgrades.whisk, oldFoam);
    this.pendingWhisk = false;
  }

  private show(screen: DaySnapshot['screen']): void {
    if (screen === 'service' && !this.state.tasting && this.plan.board && !this.board?.open) {
      this.choose([]);
      screen = 'board';
    }
    if (screen === 'service' && !this.state.tasting) this.startWhisk();
    this.state.screen = screen;
    this.bus.emit('screen', { screen });
    if (screen === 'story') this.speak();
    if (screen === 'service' && !this.state.tasting) this.teach(true);
  }

  /** What to buy next, and whether the road is free. */
  private lookAhead(fillPurse = false): void {
    const { state } = this;
    if (state.home) this.countTasks();
    state.gardenOpen = this.farthest >= TUNING.garden.from;
    const part = PARTS.find(({ id }) => state.upgrades[id] === 0);
    // All the cards share one calculation until a purchase or a new evening changes it.
    this.aside = part ? this.roadMoney() : 0;
    // Today's earnings belong to the open day and may be left behind on the map. Before the first evening nothing was for sale.
    if (fillPurse && this.farthest > 0) state.coins += Math.max(0, this.aside - this.purse);
    // The story comes first: a part is sold on the evening before the first day that needs it.
    const opens = (this.days.find(({ needs }) => needs === part?.id)?.day ?? 1) - 1;
    state.nextPart = part && opens <= this.farthest ? part.id : null;
    state.laterPart = part && opens > this.farthest ? { id: part.id, day: opens } : null;
    const next = this.following;
    state.nextDay = !!next && (!next.needs || next.needs === 'board' || state.upgrades[next.needs] > 0 || (state.nextPart === next.needs && state.coins >= this.costOf(next.needs)!));
  }

  /** Saved numbers can come from an older version, so each one is checked. Returns whether the shop was open. */
  private bringBack({ stamps: dayStamps, day, evening, coins, best, upgrades, told, gold, friends, garden, untold, learned, plant, joins, made, feats, guests, rewards }: Progress): boolean {
    const { state } = this;
    for (const [mine, theirs] of [[this.made, made], [this.feats, feats]] as const) for (const [name, count] of Object.entries(theirs ?? {})) (mine as Record<string, number>)[name] = whole(count);
    this.looked = whole(guests);
    if (Array.isArray(rewards)) for (const { id } of TASKS) if (rewards.includes(id)) this.rewards.add(id);
    this.told = whole(told);
    for (const one of Array.isArray(untold) ? untold : [untold]) if (whole(one)) this.untold.add(whole(one));
    this.state.joins = joins === true;
    state.coins = whole(coins);
    state.plant = whole(plant);
    for (const plan of this.days) {
      const stars = Math.min(3, whole(best?.[plan.day]));
      if (stars) this.best[plan.day] = stars;
    }
    this.state.stamps = stampsOf(dayStamps, this.best);
    if (Array.isArray(gold)) for (const one of gold) if (Number.isInteger(one) && this.best[one] === 3) this.golden.add(one);
    if (Array.isArray(garden)) for (const { id } of [...GARDEN, ...HOUSE]) if (garden.includes(id)) state.garden[id] = true;
    for (const guest of REGULARS) {
      // Whoever came by before there was a guest book has a page in it, too.
      const known = friends ? friends[guest] !== undefined : GUESTS[guest].from <= this.farthest;
      if (known) state.friends[guest] = whole(friends?.[guest]);
    }
    for (const id of Object.keys(state.upgrades) as UpgradeId[]) {
      state.upgrades[id] = Math.min(TUNING.upgrades[id].costs.length, whole(upgrades?.[id]));
    }
    // Tetsu lends the board if the player reached the porch without buying it.
    if (this.days.some(plan => plan.board && plan.day === day)) state.upgrades.board = 1;
    // Whoever has played before there were lessons knows everything there was at that time.
    const known = learned ?? this.days.filter(plan => plan.day <= this.farthest)
      .flatMap(plan => menuOf(plan).map(item => lessonOf(item, plan.stop)))
      .filter(lesson => !NEWER.has(lesson));
    if (Array.isArray(known)) for (const item of known) this.learned.add(item);
    const kept = this.days.find((plan) => plan.day === day);
    // Without all the parts up to a day, its guests could wait forever. Then the last day that can be played opens, with everything else kept.
    const blocked = this.blockedFrom();
    const open = !!kept && kept.day < blocked;
    this.plan = open ? kept : [...this.days].reverse().find(({ day: one }) => one < blocked && this.bestOf(one) > 0) ?? this.days[0]!;
    return open && evening === true && this.bestOf(kept.day) > 0;
  }

  /** The first day that lacks its part. This one and all later ones stay closed. */
  private blockedFrom(): number {
    return this.days.find(({ needs }) => needs && this.state.upgrades[needs] === 0)?.day ?? Infinity;
  }
}

type Kind = (item: ItemId) => boolean;
const waitingForTea = (guest: Guest): boolean => guest.stage === 'waiting' && !guest.thinking && !guest.asleep && !guest.holds && guest.paws === 0;
const wantsDrawing = (part: OrderPart): boolean => !part.sent && part.item === 'chestnut' && !!part.draw;
export const isDrink = (item: ItemId): item is DrinkId => !(item in TASTES);
const isAny: Kind = () => true;
const isPart = (upgrade: UpgradeId): upgrade is PartId => PARTS.some(({ id }) => id === upgrade);

/** What came to the menu after the first players were on the road. */
const NEWER: ReadonlySet<Lesson> = new Set(['taiyaki', 'honey', 'jar', 'ube', 'sugar', 'sesame', 'chestnut', 'snowcheese', 'lemon', 'honeylemon', 'ricecake', 'takoyaki', 'maplecake', 'pie', 'readyPie', 'zunda', 'spring', 'teadumpling']);
const MIDDLE: BowlPoint = { x: 0, y: 0 };
const BY_HAND: Readonly<Record<Exclude<DrinkId, 'usucha'>, Feat>> = { spring: 'spring', snowcheese: 'cheese', latte: 'art', iced: 'ice', float: 'fizz', strawberry: 'berry', honey: 'honey', hojicha: 'roast', ube: 'ube', sugar: 'sugar', sesame: 'sesame', chestnut: 'chestnut', lemon: 'lemon', honeylemon: 'lemon' };
/** What each hot plate makes, and what improves it. */
const COOKERS: Readonly<Record<CookerId, { readonly item: SweetId; readonly level: 'grillUp' | 'ironUp'; readonly wanted: Kind }>> = {
  grill: { item: 'dango', level: 'grillUp', wanted: (item) => item === 'dango' }, iron: { item: 'taiyaki', level: 'ironUp', wanted: (item) => item === 'taiyaki' },
};
const BOTH: readonly CookerId[] = ['grill', 'iron'];
const isEmpty = ({ stage }: CookSlot): boolean => stage === 'empty';
const TASTES: Readonly<Record<SweetId, ToolId>> = { dango: 'dangoTaste', cake: 'cakeTaste', taiyaki: 'taiyakiTaste', ricecake: 'oven', takoyaki: 'oven', maplecake: 'oven', pie: 'oven', zunda: 'oven', teadumpling: 'oven' };
/** How a helping cat finishes each drink. */
const ADD: Readonly<Record<Exclude<Taste, 'hojicha'>, (session: Session, timeMs: number) => boolean>> = {
  latte: (session, ms) => session.takeMilk(ms), iced: (session, ms) => session.dropIce(ms), float: (session, ms) => session.add('soda', ms),
  strawberry: (session, ms) => session.add('berry', ms), honey: (session, ms) => session.add('honey', ms), ube: (session, ms) => session.add('ube', ms),
  snowcheese: (session, ms) => session.add('cheese', ms),
  spring: (session, ms) => session.add('spring', ms),
  chestnut: (session, ms) => session.add('chestnut', ms),
  sugar: (session, ms) => session.add('sugar', ms), sesame: (session, ms) => session.add('sesame', ms), lemon: (session, ms) => session.add('lemon', ms),
};
/** No helper sifts or pours the first bowl. */
const TASTING_STATIONS: readonly StationId[] = ['sifter', 'kettle'];
/** Guests who come on top for each table on top. */
const MORE_GUESTS = 2;

/** What the bowl has become. */
export function kindOf({ milk, ice, fizz, berries, honey, roast, ube, sugar, sesame, chestnut, cheese, spring, lemon }: GameSnapshot): DrinkId {
  if (roast) return 'hojicha';
  if (spring) return 'spring';
  if (fizz) return 'float';
  if (berries > 0) return 'strawberry';
  if (ube) return 'ube';
  if (lemon) return honey ? 'honeylemon' : 'lemon';
  if (cheese) return 'snowcheese';
  if (chestnut) return 'chestnut';
  if (sesame) return 'sesame';
  if (sugar) return 'sugar';
  if (honey) return 'honey';
  if (ice > 0) return 'iced';
  return milk >= TUNING.art.least ? 'latte' : 'usucha';
}

function whisked({ phase, foamStage }: GameSnapshot): boolean {
  return (phase === 'whisk' || phase === 'milk') && foamStage >= TUNING.serve.done;
}

/** The ring may be full before the milk cat or a hand move is finished. */
export function finished(bowl: GameSnapshot): boolean {
  return whisked(bowl) && !bowl.mix && (!bowl.roast || bowl.milk >= TUNING.art.least);
}

/** Until the first stroke the jar can replace the powder for free. */
export function freshPowder(bowl: GameSnapshot): boolean {
  return bowl.phase === 'sift' || bowl.phase === 'pour' ||
    (bowl.phase === 'whisk' && bowl.foam === 0 && !bowl.milk && !bowl.mix && (bowl.roast || kindOf(bowl) === 'usucha'));
}

/** Matcha only, from the mildest to the strongest taste. The strongest one in the bowl names the drink, see `kindOf`. */
export const STRENGTH: readonly DrinkId[] = ['usucha', 'latte', 'iced', 'honey', 'sugar', 'sesame', 'chestnut', 'snowcheese', 'lemon', 'honeylemon', 'ube', 'strawberry', 'float', 'spring'];

/** A drink that is made with one step. */
export type Taste = Exclude<DrinkId, 'usucha' | 'honeylemon'>;

/** Can what is in the bowl still become this drink? A stronger taste wins over a milder one, but lemon on honey is a third drink. */
export function canBecome(drink: DrinkId, bowl: GameSnapshot): boolean {
  if (bowl.roast) return drink === 'hojicha';
  if (drink === 'hojicha') return freshPowder(bowl);
  return STRENGTH.indexOf(drink) >= STRENGTH.indexOf(kindOf(bowl)) && !(drink === 'lemon' && bowl.honey);
}

/** What has to go into the bowl next for this drink, or null when it is only tea or cannot become it any more. */
export function nextTaste(drink: DrinkId | null, bowl: GameSnapshot): Taste | null {
  if (drink === 'hojicha' && bowl.roast) return bowl.milk < TUNING.art.least ? 'latte' : null;
  if (!drink || drink === 'usucha' || kindOf(bowl) === drink || !canBecome(drink, bowl)) return null;
  return drink === 'honeylemon' ? (bowl.honey ? 'lemon' : 'honey') : drink;
}

function drinkExtra(drink: DrinkId): number {
  if (drink === 'usucha') return 0;
  return TUNING.coins.handmade + (drink === 'snowcheese' ? TUNING.coins.snowcheese : 0);
}

/** What warms the paws. */
const HOT: ReadonlySet<DrinkId> = new Set<DrinkId>(['usucha', 'latte', 'honey', 'hojicha', 'sesame', 'chestnut', 'snowcheese', 'spring', 'lemon', 'honeylemon']);

/** The plant's sign and the next tap use the same countdown. */
export const tapAgain = (day: DaySnapshot): boolean => day.confirmPour > 0;

/** Whether there is anything to stop: a day or a story, with no other page over it. */
export const canPause = ({ screen, home, paused, recipe }: Pick<DaySnapshot, 'screen' | 'home' | 'paused' | 'recipe'>): boolean => screen !== 'dayEnd' && screen !== 'film' && !home && !paused && !recipe;

/** What a guest still waits for to drink. Some have ordered two bowls. */
export function nextDrink(guest: Pick<GuestSnapshot, 'order'> | null | undefined, bowl?: GameSnapshot): DrinkId | null {
  if (!guest) return null;
  let first: DrinkId | null = null;
  for (const { item, sent } of guest.order) {
    if (sent || !isDrink(item)) continue;
    first ??= item;
    if (!bowl || canBecome(item, bowl)) return item;
  }
  return first;
}

function asksFor(guest: GuestSnapshot, made: DrinkId): boolean {
  if (guest.stage !== 'waiting' || guest.thinking) return false;
  for (const part of guest.order) if (!part.sent && part.item === made) return true;
  return false;
}

/** What is in the bowl right now is on a slip, so the paw button can send it. Only the one at a table the player pointed at counts then. */
export function wantedNow({ bowl, guests, target, picked }: Pick<DaySnapshot, 'bowl' | 'guests' | 'target' | 'picked'>): boolean {
  if (!finished(bowl)) return false;
  const made = kindOf(bowl);
  return guests.some((guest) => (!picked || guest.table === target) && asksFor(guest, made));
}

/** The first one in line wants just this. A tray keeps it until then. */
export function queueWants({ bowl, guests }: Pick<DaySnapshot, 'bowl' | 'guests'>): boolean {
  const made = kindOf(bowl);
  return guests.some(({ stage, place, thinking, order }) => stage === 'line' && place === 0 && !thinking && order.some(({ item, sent }) => !sent && item === made));
}

/** Only the plant still has a use for the bowl. */
export const forPlant = (day: Pick<DaySnapshot, 'bowl' | 'guests' | 'trays'>): boolean =>
  spoiled(day) && !(day.trays.includes(null) && queueWants(day));

/** What is in the bowl can no longer become a drink that anybody here waits for. */
export function spoiled({ bowl, guests }: Pick<DaySnapshot, 'bowl' | 'guests'>): boolean {
  if (freshPowder(bowl) || bowl.mix || bowl.phase === 'served') return false;
  let waits = false;
  for (const { stage, thinking, order, more } of guests) {
    // Whoever never has enough will want the same once more.
    if (more && stage === 'eating' && order.some(({ item }) => isDrink(item) && canBecome(item, bowl))) return false;
    if (stage !== 'waiting' || thinking) continue;
    for (const { item, sent } of order) {
      if (sent || !isDrink(item)) continue;
      if (canBecome(item, bowl)) return false;
      waits = true;
    }
  }
  return waits;
}

/** Today somebody looks closely at the water, and Sumi cannot pour that well yet. So she leaves the kettle to the player a little longer. */
export function pourMatters({ goal, guests, upgrades, bowl }: Pick<DaySnapshot, 'goal' | 'guests' | 'upgrades' | 'bowl'>): boolean {
  if (!upgrades.sumi || TUNING.staff.pourShort[upgrades.sumiSkill]! <= bowl.band) return false;
  return (goal.feat === 'pour' && goal.have < goal.count) || guests.some(({ habit, stage, paws }) => (habit === 'grumpy' || habit === 'exact') && stage !== 'eating' && stage !== 'leaving' && paws === 0);
}

/** On a return trip, guests who joined the crew take their orders off the day's challenge too. */
function possible(feat: Feat, visitors: readonly Visitor[], drinks: number, hearts: number): number {
  if (feat === 'heart') return hearts;
  if (feat === 'silky') return drinks;
  if (!Object.values(BY_HAND).includes(feat)) return Infinity;
  const counts = (drink: DrinkId) => drink !== 'usucha' && BY_HAND[drink] === feat;
  let most = 0;
  for (const { guest, drink, second } of visitors) {
    if (counts(drink)) most += GUESTS[guest].habit === 'encore' ? 2 : 1;
    if (second && counts(second)) most++;
  }
  return most;
}

/** Two visits side by side. A later visit of the same couple gets a pair of its own. */
function partnersIn(visitors: readonly Visitor[]): number[] {
  const partners: number[] = [];
  for (let i = 0; i + 1 < visitors.length; i++) {
    const a = visitors[i]!.guest;
    const b = visitors[i + 1]!.guest;
    if (a === b || GUESTS[a].habit !== 'couple' || GUESTS[b].habit !== 'couple') continue;
    partners[i] = i + 1;
    partners[i + 1] = i;
    i++;
  }
  return partners;
}

/** A few guests come once more in the middle. Pairs only come as often as planned. */
function withMore(guests: readonly Visitor[], more: number): readonly Visitor[] {
  if (more === 0) return guests;
  const alone = ({ guest }: Visitor) => GUESTS[guest].habit !== 'twins' && GUESTS[guest].habit !== 'couple';
  let half = Math.ceil(guests.length / 2);
  while (half < guests.length && !alone(guests[half - 1]!) && !alone(guests[half]!)) half++;
  const again = guests.filter(alone).slice(0, more).map(({ guest, drink, second, sweet, draw }): Visitor => ({ guest, drink, ...(draw && { draw }), ...(second && { second }), ...(sweet && { sweet }) }));
  return [...guests.slice(0, half), ...again, ...guests.slice(half)];
}

interface Group { readonly from: number; readonly count: number; extraTea?: number }

/** The guests of a day who come in together: all different, and never only half of a pair. Null when there are too few. */
export function friendsIn(visitors: readonly Visitor[], tables: number, partners = partnersIn(visitors), extra = 0, start = 0, end = visitors.length): Group | null {
  const { more, most, least, at } = TUNING.rush;
  const middle = start + (end - start) * at;
  for (let count = Math.min(tables + more + extra, most + extra, end - start - 1); count >= least; count--) {
    let best: Group | null = null;
    for (let from = start + 1; from + count <= end; from++) {
      if (partners[from] === from - 1 || partners[from + count - 1] === from + count) continue;
      const group = visitors.slice(from, from + count).map(({ guest }) => guest);
      const twins = group.filter((guest) => GUESTS[guest].habit === 'twins').length;
      const couple = group.filter((guest) => GUESTS[guest].habit === 'couple').length;
      if (new Set(group).size < count || twins === 1 || couple === 1 || group.includes(visitors[from - 1]!.guest)) continue;
      if (!best || Math.abs(from - middle) < Math.abs(best.from - middle)) best = { from, count };
    }
    if (best) return best;
  }
  return null;
}

function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function whole(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
