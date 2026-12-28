import { type DayPlan, PARTS, type Visitor } from '../config/content';
import { GARDEN } from '../config/garden';
import { GUESTS, REGULARS } from '../config/guests';
import { ENDINGS, STORY } from '../config/story';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type {
  BowlPoint, DaySnapshot, DrinkId, Feat, GameEvents, GardenId, GuestId, HabitId, GameSnapshot, GrillStage, GuestSnapshot, ItemId, KittenStage, OrderPart,
  Parcel, PartId, Paws, StationId, StoryLine, TableSnapshot, TrayItem, UpgradeId,
} from '../shared/types';
import { pawsFor } from './foam';
import { type Boost, Session } from './Session';
import { Waiter } from './Waiter';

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
  /** When the tea came. */
  teaAt: number;
  /** Seconds until this guest has chosen. */
  choosing: number;
  /** One more bowl is still to come, and what the first one paid. */
  more: boolean;
  paid: number;
};
type State = Writable<Omit<DaySnapshot, 'guests' | 'tables' | 'rail' | 'trays' | 'grill' | 'cake' | 'kitten' | 'goal' | 'upgrades' | 'foam' | 'hearts' | 'friends' | 'garden' | 'news'>> & {
  guests: Guest[];
  tables: Writable<TableSnapshot>[];
  rail: Parcel[];
  trays: (TrayItem | null)[];
  grill: { stage: GrillStage; progress: number; fresh: number } | null;
  cake: { slices: number; progress: number } | null;
  kitten: { stage: KittenStage; progress: number } | null;
  goal: { feat: Feat; count: number; have: number };
  foam: { count: number; have: number };
  hearts: { count: number; have: number };
  friends: Partial<Record<GuestId, number>>;
  garden: Partial<Record<GardenId, true>>;
  news: { book: boolean; garden: boolean };
  upgrades: Record<UpgradeId, number>;
};

/** What is kept between visits. */
export interface Progress {
  readonly day: number;
  /** The day is over and the shop is open. */
  readonly evening: boolean;
  /** What that evening showed. */
  readonly tonight?: { readonly earned: number; readonly seals: number; readonly have: number; readonly foam?: number; readonly hearts?: number };
  readonly coins: number;
  /** Most seals on each day, by day number. */
  readonly best: Readonly<Record<number, number>>;
  readonly upgrades: Readonly<Partial<Record<UpgradeId, number>>>;
  /** Days that were golden. */
  readonly gold?: readonly number[];
  /** Hearts from each guest, and what stands in the garden. */
  readonly friends?: Readonly<Partial<Record<GuestId, number>>>;
  readonly garden?: readonly GardenId[];
  /** The day whose opening story has been told, so it does not come again when that day starts over. */
  readonly told?: number;
  /** The story was still on show: before the day, or after it when `evening` is set. It starts again from its first line. */
  readonly unread?: boolean;
  /** This day was opened from the road, so it tells its story once more. */
  readonly retell?: boolean;
  /** A finished day whose ending was never heard. It tells its whole story the next time it is played. */
  readonly untold?: number;
}

/**
 * The matcha truck, one day after another: story, guests, kitchen, Chasen's walks, coins and the evening shop.
 * It runs the bowl too, so the scene talks only to this. Times are performance.now() milliseconds.
 */
export class DayRun {
  private readonly boost: Boost = { foam: 1, pour: 1 };
  private readonly session: Session;
  private readonly waiter: Waiter;
  private readonly state: State;
  private told = 0;
  /** A day opened from the road tells its story once more. */
  private retell = false;
  private untold = 0;
  private readonly best: Record<number, number> = {};
  private plan: DayPlan;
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
  private twins: Pick<Guest, 'id' | 'guest' | 'table' | 'teaAt'>[] = [];
  /** The table the player pointed at, or -1. */
  private chosen = -1;
  /** Dango on its way through the truck's second window. */
  private readonly window: { parcel: Parcel; time: number }[] = [];
  private kittens = 0;
  private kittenWait = 0;
  /** Seconds each helping cat has been ready to act. */
  private readonly ready = { sift: 0, pour: 0 };

  constructor(private readonly bus: EventBus<GameEvents>, private readonly days: readonly DayPlan[], kept?: Progress) {
    this.session = new Session(bus, this.boost);
    this.plan = days[0]!;
    this.waiter = new Waiter((parcel) => this.deliver(parcel), (count) => this.pickedUp(count));
    this.state = {
      screen: 'story',
      day: this.plan.day,
      stop: this.plan.stop,
      storyLine: 0,
      ending: false,
      bowl: this.session.snapshot,
      stations: this.plan.stations,
      tables: [],
      guests: [],
      waiter: this.waiter.snapshot,
      rail: this.waiter.rail,
      trays: [],
      grill: null,
      cake: null,
      kitten: null,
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
      seals: 0,
      best: 0,
      flow: 0,
      flowLeft: 0,
      lanterns: null,
      party: 0,
      nextDay: false,
      nextPart: null,
      upgrades: {
        tyres: 0, grill: 0, soba: 0, cake: 0, icebox: 0, soda: 0, sumi: 0, yoke: 0, longTruck: 0, stove: 0, berry: 0, teaJar: 0, drum: 0, whisk: 0, bowls: 0, shoes: 0, cushions: 0,
      },
    };
    const evening = kept ? this.bringBack(kept) : false;
    this.prepare();
    if (evening) {
      this.state.screen = 'dayEnd';
      this.state.earned = whole(kept?.tonight?.earned);
      this.state.goal.have = whole(kept?.tonight?.have);
      this.state.seals = Math.max(1, Math.min(3, whole(kept?.tonight?.seals))) as Paws;
      // An evening from before the foam was counted: its seals tell whether it was enough. Goals were smaller then, too.
      const { foam, goal, seals, hearts } = this.state;
      if (kept?.tonight?.foam === undefined && seals === 3) goal.have = Math.max(goal.have, goal.count);
      const enough = seals - 1 - Number(goal.have >= goal.count) > 0;
      foam.have = kept?.tonight?.foam === undefined ? (enough ? foam.count : 0) : whole(kept.tonight.foam);
      hearts.have = whole(kept?.tonight?.hearts);
      this.countGold();
      if (kept?.unread && ENDINGS[this.plan.day]) {
        this.state.screen = 'story';
        this.state.ending = true;
      }
    } else {
      this.retell = kept?.retell === true && this.state.best > 0;
      const known = (this.state.best > 0 && this.untold !== this.plan.day) || this.told === this.plan.day;
      if (this.lines.length === 0 || (known && !(this.retell && kept?.unread))) this.state.screen = 'service';
    }
    this.lookAhead();
  }

  get snapshot(): DaySnapshot {
    return this.state;
  }

  /** A copy of everything worth saving. A day that is still running starts over, so its coins do not count yet. */
  get progress(): Progress {
    const { day, screen, coins, earned, seals, goal, upgrades, foam, hearts, friends, garden } = this.state;
    // The story after a day belongs to its evening.
    const evening = screen === 'dayEnd' || (screen === 'story' && this.state.ending);
    return {
      day, evening, coins: evening ? coins : coins - earned, ...(evening && { tonight: { earned, seals, have: goal.have, foam: foam.have, hearts: hearts.have } }), best: { ...this.best }, upgrades: { ...upgrades }, told: this.told,
      gold: [...this.golden], friends: { ...friends }, garden: Object.keys(garden) as GardenId[],
      ...(screen === 'story' && { unread: true }), ...(this.retell && { retell: true }), ...(this.untold && { untold: this.untold }),
    };
  }

  /** The story on show, or the next one. */
  private get lines(): readonly StoryLine[] {
    return (this.state.ending ? ENDINGS : STORY)[this.plan.day] ?? [];
  }

  /** Shows the next line of the story, or goes on after the last one. */
  tellMore(): void {
    if (this.state.screen !== 'story') return;
    if (this.state.storyLine + 1 >= this.lines.length) return this.skipStory();
    this.state.storyLine += 1;
    this.speak();
  }

  skipStory(): void {
    if (this.state.screen !== 'story') return;
    if (!this.state.ending) this.told = this.plan.day;
    else if (this.untold === this.plan.day) this.untold = 0;
    this.show(this.state.ending ? 'dayEnd' : 'service');
  }

  private speak(): void {
    const line = this.state.storyLine;
    this.bus.emit('storyLine', { line, who: this.lines[line]?.who ?? null });
  }

  /** The same day once more. Coins and parts stay. */
  playAgain(): void {
    if (this.state.screen !== 'dayEnd') return;
    this.prepare();
    this.show('service');
  }

  /** Drives on. Chasen fits a part the new day needs, when it is paid for but still on the shelf. */
  openNext(): boolean {
    const next = this.following;
    if (this.state.screen !== 'dayEnd' || !next || !this.state.nextDay) {
      this.bus.emit('notYet', { what: 'upgrade' });
      return false;
    }
    if (next.needs && !this.state.upgrades[next.needs]) this.buy(next.needs);
    this.plan = next;
    this.prepare();
    this.show(this.lines.length > 0 && (!this.best[next.day] || this.untold === next.day) ? 'story' : 'service');
    return true;
  }

  /** Most seals on a day so far. 0 when it was never finished. */
  bestOf(day: number): number {
    return this.best[day] ?? 0;
  }

  wasGold(day: number): boolean {
    return this.golden.has(day);
  }

  /** A day that was finished before, with every part it needs still on the truck. */
  canVisit(day: number): boolean {
    return this.bestOf(day) > 0 && day < this.blockedFrom();
  }

  /** Opens a day that has been played before, from its first picture to its last. */
  visit(day: number): boolean {
    const plan = this.days.find((one) => one.day === day);
    if (this.state.screen !== 'dayEnd' || !plan || !this.canVisit(day)) return false;
    this.plan = plan;
    this.prepare();
    this.retell = true;
    this.show(this.lines.length > 0 ? 'story' : 'service');
    return true;
  }

  /** Finger down on the bowl. */
  press(at: BowlPoint, timeMs: number): void {
    this.step(timeMs);
    if (this.canWork) this.session.press(at, timeMs);
  }

  move(at: BowlPoint, timeMs: number): void {
    if (this.canWork) this.session.move(at, timeMs);
  }

  release(timeMs: number): void {
    this.session.release(timeMs);
  }

  cancel(timeMs: number): void {
    this.session.cancel(timeMs);
  }

  /** Finger down on a station. The wrong one only wiggles. Returns true when the finger should stay on it. */
  pressStation(station: StationId, timeMs: number): boolean {
    this.step(timeMs);
    if (!this.canWork || !this.state.stations.includes(station)) return false;
    const { session } = this;
    const { phase } = this.state.bowl;
    if ((station === 'sifter' && phase === 'sift') || (station === 'kettle' && phase === 'pour')) {
      session.press(MIDDLE, timeMs);
      return true;
    }
    const added =
      (station === 'milk' && session.takeMilk(timeMs)) ||
      (station === 'ice' && session.dropIce(timeMs)) ||
      (station === 'soda' && session.addFizz(timeMs)) ||
      (station === 'berry' && session.dropBerry(timeMs));
    if (added) this.aim();
    else this.bus.emit('notYet', { what: 'station', index: this.state.stations.indexOf(station) });
    return false;
  }

  /** The one tap on a table does what it needs: seat a guest, choose who is served next, or clear it. */
  tapTable(table: number, timeMs: number): boolean {
    this.step(timeMs);
    const place = this.state.tables[table];
    if (this.state.screen !== 'service' || !place) return false;
    if (place.state === 'dirty') {
      this.collect(table);
      return true;
    }
    if (place.state === 'free') {
      const front = this.state.guests.find((guest) => guest.place === 0);
      if (front) {
        this.seat(front, table);
        return true;
      }
    } else {
      const guest = this.state.guests.find((one) => one.table === table && (one.stage === 'waiting' || one.stage === 'eating'));
      if (guest) {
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
    if (this.state.screen !== 'dayEnd' || (this.state.friends[guest] ?? 0) < TUNING.habits.friend) return false;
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

  /**
   * The paw button. The bowl goes to the guest it is aimed at, from the first stroke on, and Chasen adds what is missing.
   * With nobody to serve it waits on a tray.
   */
  send(timeMs: number): boolean {
    this.step(timeMs);
    if (this.state.screen !== 'service') return false;
    const { bowl } = this.state;
    if (bowl.phase !== 'whisk' && bowl.phase !== 'milk') {
      this.bus.emit('notYet', { what: 'paw' });
      return false;
    }
    const guest = this.at(this.state.target);
    if (!guest) {
      const tray = this.state.trays.indexOf(null);
      if (tray >= 0) return this.park(tray, timeMs);
      this.bus.emit('notYet', { what: 'table', index: this.state.tables.findIndex((table) => table.state !== 'taken') });
      return false;
    }
    const made = kindOf(bowl);
    const paws = pawsFor(bowl.foamStage);
    if (!this.session.serve(timeMs)) return false;
    this.bowlAway = TUNING.serve.clearSeconds;
    this.sendDrink(guest, made, paws, 'bowl');
    return true;
  }

  /** An empty tray takes the bowl. A full one sends its drink. */
  tapTray(tray: number, timeMs: number): boolean {
    this.step(timeMs);
    const { trays, bowl } = this.state;
    if (this.state.screen !== 'service' || tray < 0 || tray >= trays.length) return false;
    const kept = trays[tray];
    if (kept) {
      const guest = this.whoTakes(kept.item);
      if (guest) {
        trays[tray] = null;
        this.sendDrink(guest, kept.item, kept.paws, 'tray');
        return true;
      }
    } else if (bowl.phase === 'whisk' || bowl.phase === 'milk') {
      return this.park(tray, timeMs);
    }
    this.bus.emit('notYet', { what: 'tray', index: tray });
    return false;
  }

  /** Starts a skewer, or sends the golden one. It never burns. */
  tapGrill(timeMs: number): boolean {
    this.step(timeMs);
    const { grill } = this.state;
    if (this.state.screen !== 'service' || !grill) return false;
    if (grill.stage === 'empty') {
      grill.stage = 'raw';
      grill.progress = 0;
      this.bus.emit('grill', { stage: 'raw' });
      return true;
    }
    const aimed = this.at(this.chosen);
    const guest = this.wants(aimed, isDango) ? aimed : this.first(isDango);
    if (grill.stage === 'raw' || !guest) {
      this.bus.emit('notYet', { what: 'grill' });
      return false;
    }
    const fresh = grill.fresh > 0;
    grill.stage = 'empty';
    grill.progress = 0;
    grill.fresh = 0;
    this.dispatch(guest, isDango, 'dango', 3, 'grill');
    if (fresh) this.spark('golden', guest.table);
    this.bus.emit('grill', { stage: 'empty' });
    return true;
  }

  /** One slice from the stand goes to whoever asked for cake first. */
  tapCake(timeMs: number): boolean {
    this.step(timeMs);
    const { cake } = this.state;
    if (this.state.screen !== 'service' || !cake) return false;
    const aimed = this.at(this.chosen);
    const guest = this.wants(aimed, isCake) ? aimed : this.first(isCake);
    if (cake.slices === 0 || !guest) {
      this.bus.emit('notYet', { what: 'cake' });
      return false;
    }
    cake.slices -= 1;
    cake.progress = 0;
    this.dispatch(guest, isCake, 'cake', 3, 'cake');
    this.spark('cake', guest.table);
    return true;
  }

  /** Catches the kitten at the grill. */
  tapKitten(timeMs: number): boolean {
    this.step(timeMs);
    const { kitten } = this.state;
    if (kitten?.stage !== 'sneak') return false;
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
    const { screen, coins, nextPart } = this.state;
    if (screen !== 'dayEnd' || cost === null) return false;
    if (isPart(upgrade)) return upgrade === nextPart && coins >= cost;
    return coins - this.aside >= cost;
  }

  /** Coins for the part that the first new day needs, also while the player is back on an old one. */
  private get aside(): number {
    const blocked = this.days.find(({ needs }) => needs && this.state.upgrades[needs] === 0);
    const reached = Math.max(this.plan.day, this.farthest) + 1;
    return blocked && blocked.day <= reached ? this.costOf(blocked.needs!)! : 0;
  }

  canPlant(piece: GardenId): boolean {
    const { screen, coins, garden, gardenOpen } = this.state;
    return screen === 'dayEnd' && gardenOpen && !garden[piece] && coins - this.aside >= TUNING.garden.costs[piece];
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
    this.lookAhead();
    this.bus.emit('upgraded', { upgrade, level: this.state.upgrades[upgrade] });
    return true;
  }

  /** Call once per frame. */
  step(timeMs: number): void {
    if (this.clock === null) this.clock = timeMs;
    const passed = Math.max(0, timeMs - this.clock) / 1000;
    this.clock = Math.max(this.clock, timeMs);
    this.session.step(timeMs);
    // A hidden page must not cool anybody's tea.
    const dt = Math.min(passed, TUNING.time.longestStep);
    if (dt === 0 || this.state.screen !== 'service') return;
    this.time += dt;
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
    const hums = this.state.guests.some((guest) => guest.habit === 'hum' && guest.stage === 'waiting' && guest.paws === 0);
    this.boost.foam = this.power('whisk') * (party ? TUNING.party.foam : 1) * (hums ? TUNING.habits.hum : 1);
    this.aim();
  }

  private get canWork(): boolean {
    return this.state.screen === 'service' && this.state.bowl.phase !== 'served';
  }

  private get following(): DayPlan | undefined {
    return this.days[this.days.indexOf(this.plan) + 1];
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
    return first;
  }

  /**
   * Who gets a kept drink: the chosen guest, then whoever ordered exactly this. Plain tea can still become anything.
   * A drink that nobody will order any more pleases anybody, so no tray stays full for good.
   */
  private whoTakes(item: DrinkId): Guest | undefined {
    const same: Kind = (wanted) => wanted === item;
    const suits: Kind = item === 'usucha' ? isDrink : same;
    const aimed = this.at(this.chosen);
    if (this.wants(aimed, suits)) return aimed;
    const wished = this.oldest(same) ?? this.oldest(suits);
    if (wished || this.plan.guests.some(({ drink }, i) => i >= this.arrived && drink === item)) return wished;
    if (this.state.guests.some((guest) => guest.order.some((part) => !part.sent && part.item === item))) return undefined;
    return this.wants(aimed, isDrink) ? aimed : this.oldest(isDrink);
  }

  /** Points the paw button: at the chosen guest, else at whoever ordered what is in the bowl, else at the longest waiting. */
  private aim(): void {
    const { state } = this;
    if (!this.at(this.chosen)) this.chosen = -1;
    const made = kindOf(state.bowl);
    const aimed = this.at(this.chosen);
    const guest = this.wants(aimed, isDrink) ? aimed : (made !== 'usucha' && this.oldest((item) => item === made)) || this.oldest(isDrink);
    state.target = guest?.table ?? -1;
  }

  private park(tray: number, timeMs: number): boolean {
    const { bowl, trays } = this.state;
    const kept: TrayItem = { id: ++this.things, item: kindOf(bowl), paws: pawsFor(bowl.foamStage) };
    if (!this.session.serve(timeMs)) return false;
    this.bowlAway = TUNING.serve.clearSeconds;
    trays[tray] = kept;
    this.bus.emit('parked', { tray, item: kept.item });
    return true;
  }

  private sendDrink(guest: Guest, made: DrinkId, paws: Paws, from: 'bowl' | 'tray'): void {
    const wanted = guest.order.find((part) => isDrink(part.item))!.item as DrinkId;
    const { foamTip, warmTip, handmade } = TUNING.coins;
    const byHand = made === wanted && made !== 'usucha';
    guest.paws = paws;
    guest.tip = foamTip[paws - 1]! + this.power('bowls') + this.power('teaJar') + warmTip[guest.warmth > 0.5 ? 0 : guest.warmth > 0 ? 1 : 2]! + (byHand ? handmade : 0);
    guest.steam = guest.warmth;
    guest.sweetFirst = guest.order.some((part) => !isDrink(part.item) && part.sent);
    if (paws >= 2) this.state.foam.have += 1;
    if (this.chosen === guest.table) this.chosen = -1;
    this.dispatch(guest, isDrink, wanted, paws, from);
    if (byHand) this.spark(BY_HAND[made]!, guest.table);
    if (paws === 3) this.spark('silky', guest.table);
    this.aim();
  }

  /** Puts something on the sill for Chasen, or through the second window. */
  private dispatch(guest: Guest, what: Kind, item: ItemId, paws: Paws, from: 'bowl' | 'tray' | 'grill' | 'cake'): void {
    const { state } = this;
    guest.order.find((part) => !part.sent && what(part.item))!.sent = true;
    const last = guest.order.every((part) => part.sent);
    const parcel: Parcel = { id: ++this.things, item, paws, table: guest.table };
    if (last) guest.times = this.partyTime > 0 ? TUNING.coins.party : 1;
    this.bus.emit('sent', { parcel, from, last });
    if (from === 'grill' && state.upgrades.longTruck) this.window.push({ parcel, time: TUNING.waiter.windowSeconds });
    else this.waiter.rail.push(parcel);
    if (!last) return;
    state.flow = this.flowTime > 0 ? state.flow + 1 : 1;
    this.flowTime = TUNING.flow.seconds;
    state.flowLeft = 1;
    if (state.flow < 2) return;
    this.bus.emit('flow', { count: state.flow });
    this.spark('flow', guest.table);
  }

  private pickedUp(count: number): void {
    this.bus.emit('pickedUp', { count });
    if (count > 1) this.spark('pair', -1);
  }

  private useWindow(dt: number): void {
    for (const one of this.window) one.time -= dt;
    while (this.window[0] && this.window[0].time <= 0) this.deliver(this.window.shift()!.parcel);
  }

  private deliver({ table, item, paws }: Parcel): void {
    const guest = this.at(table);
    const part = guest?.order.find((one) => one.sent && !one.served && one.item === item);
    if (!guest || !part) return;
    part.served = true;
    if (isDrink(item)) guest.teaAt = this.time;
    this.bus.emit('guestServed', { id: guest.id, table, item, paws });
    if (!guest.order.every((one) => one.served)) {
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
    if (guest.habit === null) return;
    if (guest.habit === 'twins') return this.tasteTogether(guest);
    const steams = guest.steam > 0.5;
    const met: Record<Exclude<HabitId, 'twins'>, boolean> = {
      patient: guest.paws >= 2,
      hum: guest.paws >= 2,
      gourmet: guest.paws === 3,
      hurry: steams,
      chilly: steams,
      dreamy: steams,
      cheer: guest.paws >= 2,
      nap: !guest.slept || guest.paws === 3,
      sweet: guest.sweetFirst,
      encore: !guest.more && guest.steam > 0,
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
    this.countGold();
    const here = state.guests.find((one) => one.id === id && one.stage === 'eating');
    if (here) here.glad = true;
    if (here) here.tip += TUNING.habits.tip;
    else this.earn(TUNING.habits.tip);
    this.bus.emit('heart', { guest, table, hearts });
    if (state.goal.feat === 'heart') state.goal.have += 1;
    if (GUESTS[guest].habit === 'cheer') this.lightUp('heart', table);
  }

  /** Something done well. It counts for the day's challenge and lights a lantern. */
  private spark(why: Feat, table: number): void {
    const { state } = this;
    if (state.goal.feat === why) state.goal.have += 1;
    this.countSeals(false);
    this.lightUp(why, table);
  }

  private lightUp(why: Feat, table: number): void {
    const { state } = this;
    if (state.lanterns === null) return;
    this.bus.emit('spark', { why, table });
    const { lanterns, seconds } = TUNING.party;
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
    state.flowLeft = this.flowTime / TUNING.flow.seconds;
    if (this.flowTime === 0) state.flow = 0;
  }

  /** The grill and the kitten who loves it. */
  private play(dt: number): void {
    const { grill, cake, kitten } = this.state;
    if (cake?.slices === 0) {
      cake.progress = Math.min(1, cake.progress + dt / TUNING.cake.bakeSeconds);
      if (cake.progress === 1) {
        cake.slices = TUNING.cake.slices;
        cake.progress = 0;
        this.bus.emit('cake', { slices: cake.slices });
      }
    }
    const { seconds, freshSeconds } = TUNING.grill;
    if (grill?.stage === 'raw') {
      grill.progress = Math.min(1, grill.progress + dt / seconds);
      if (grill.progress === 1) {
        grill.stage = 'golden';
        grill.fresh = 1;
        this.bus.emit('grill', { stage: 'golden' });
      }
    } else if (grill?.stage === 'golden') grill.fresh = Math.max(0, grill.fresh - dt / freshSeconds);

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

  private setKitten(stage: KittenStage): void {
    this.state.kitten = { stage, progress: 0 };
    this.bus.emit('kitten', { stage });
  }

  /** Hired cats do the chores around the whisking. */
  private help(dt: number): void {
    const { ready, state, session } = this;
    const sifting = state.upgrades.soba > 0 && state.bowl.phase === 'sift';
    ready.sift = sifting ? ready.sift + dt : 0;
    if (ready.sift >= TUNING.staff.siftDelay) {
      ready.sift = 0;
      session.helpSift();
    }
    const pouring = state.upgrades.sumi > 0 && state.bowl.phase === 'pour';
    ready.pour = pouring ? ready.pour + dt : 0;
    if (ready.pour >= TUNING.staff.pourDelay) session.helpPour();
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
        if (!guest.thinking) this.bus.emit('ordered', { id: guest.id, table: guest.table });
        break;
      case 'waiting': {
        if (guest.thinking) {
          guest.choosing -= dt;
          if (guest.choosing > 0) break;
          guest.thinking = false;
          this.bus.emit('ordered', { id: guest.id, table: guest.table });
        }
        // Once the drink is on its way, Chasen's walk costs nothing.
        if (guest.paws !== 0 || guest.asleep) break;
        const stories = this.state.guests.some((other) => other !== guest && other.habit === 'chat' && (other.stage === 'waiting' || other.stage === 'eating'));
        const pace = (guest.habit && guest.habit in cooling ? cooling[guest.habit as keyof typeof cooling] : 1) * (stories ? chat : 1);
        guest.warmth = Math.max(0, guest.warmth - (dt * pace) / (warmSeconds * this.power('cushions') * this.power('stove')));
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

  private finish(guest: Guest): void {
    const { order, sweet } = TUNING.coins;
    const coins = guest.paid + (order + (guest.order.length > 1 ? sweet : 0) + guest.tip) * guest.times;
    const { id, table } = guest;
    if (guest.more) {
      // The same again, please.
      const drink = guest.order.find((part) => isDrink(part.item))!.item;
      Object.assign(guest, { stage: 'waiting', progress: 0, warmth: 1, paws: 0, tip: 0, times: 1, more: false, paid: coins });
      guest.order = [{ item: drink, sent: false, served: false }];
      this.bus.emit('ordered', { id, table });
      return;
    }
    guest.stage = 'leaving';
    guest.progress = 0;
    this.state.served += 1;
    this.state.tables[table] = { state: 'dirty', coins };
    this.earn(coins);
    this.countSeals(false);
    this.bus.emit('guestDone', { id, table, paws: guest.paws || 1, coins });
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

  private seat(guest: Guest, table: number): void {
    guest.stage = 'walking';
    guest.progress = 0;
    guest.table = table;
    guest.place = -1;
    this.state.tables[table] = { state: 'taken', coins: 0 };
    for (const other of this.state.guests) if (other.place > 0) other.place -= 1;
    this.bus.emit('seated', { id: guest.id, table });
  }

  private seeOff(): void {
    const { guests } = this.state;
    for (let i = guests.length - 1; i >= 0; i--) {
      if (guests[i]!.stage === 'leaving' && guests[i]!.progress === 1) guests.splice(i, 1);
    }
  }

  /** Lets the next guest join the line, and closes the day after the last one. */
  private welcome(dt: number): void {
    const { state } = this;
    const { emptyGap, endPause, line, arrivalGap, calm } = TUNING.day;
    this.wait -= dt;
    const next = this.plan.guests[this.arrived];
    if (!next) {
      if (state.guests.length > 0) this.wait = endPause;
      else if (this.wait <= 0) this.close();
      return;
    }
    if (this.arrived > 0 && !state.guests.some((guest) => guest.stage !== 'leaving')) this.wait = Math.min(this.wait, emptyGap);
    let waiting = 0;
    for (const guest of state.guests) if (guest.stage === 'line') waiting += 1;
    // Somebody who is still here cannot come in again.
    if (this.wait > 0 || waiting >= line || state.guests.some(({ guest }) => guest === next.guest)) return;
    this.arrived += 1;
    this.wait = (this.plan.guests[this.arrived]?.after ?? arrivalGap) * calm;
    const order: Writable<OrderPart>[] = [{ item: next.drink, sent: false, served: false }];
    if (next.sweet) order.push({ item: next.sweet, sent: false, served: false });
    const habit = this.habitOf(next);
    const guest: Guest = {
      id: ++this.visits, guest: next.guest, stage: 'line', progress: 0, place: waiting, table: -1, warmth: 1, order, paws: 0, tip: 0, times: 1,
      habit, asleep: false, thinking: habit === 'dreamy', glad: false,
      steam: 1, sweetFirst: false, slept: false, petted: false, teaAt: 0, choosing: TUNING.habits.thinkSeconds, more: habit === 'encore', paid: 0,
    };
    if (habit && state.friends[guest.guest] === undefined) {
      state.friends[guest.guest] = 0;
      state.news.book = true;
    }
    state.guests.push(guest);
    this.bus.emit('guestArrived', { id: guest.id, guest: guest.guest });
    // The first one knows the way.
    if (this.arrived === 1) this.seat(guest, 0);
  }

  private clearBowl(dt: number): void {
    if (this.bowlAway <= 0) return;
    this.bowlAway -= dt;
    if (this.bowlAway <= 0) this.session.replay();
  }

  private countSeals(over: boolean): void {
    const { state } = this;
    const good = state.foam.have >= state.foam.count;
    const won = state.goal.have >= state.goal.count;
    state.seals = (Number(over) + Number(good) + Number(won)) as 0 | Paws;
    this.countGold();
  }

  private countGold(): void {
    const { seals, hearts } = this.state;
    this.state.gold = seals === 3 && hearts.have >= hearts.count;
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
    this.countSeals(true);
    const first = !this.best[state.day];
    this.best[state.day] = Math.max(this.best[state.day] ?? 0, state.seals);
    if (state.gold) this.golden.add(state.day);
    const wasOpen = state.gardenOpen;
    this.partyTime = 0;
    state.party = 0;
    state.kitten = null;
    // Whatever was being prepared is put away, so nothing keeps pouring behind the evening screen.
    this.session.restart();
    this.lookAhead();
    if (state.gardenOpen && !wasOpen) state.news.garden = true;
    state.ending = true;
    state.storyLine = 0;
    this.show((first || this.retell || this.untold === state.day) && this.lines.length > 0 ? 'story' : 'dayEnd');
  }

  /** Sets the truck up for `plan`, ready to open. */
  private prepare(): void {
    const { state, plan } = this;
    state.day = plan.day;
    state.stop = plan.stop;
    state.storyLine = 0;
    state.ending = false;
    this.retell = false;
    state.stations = plan.stations;
    state.tables = Array.from({ length: plan.tables }, () => ({ state: 'free' as const, coins: 0 }));
    state.guests.length = 0;
    state.trays = Array.from({ length: 1 + this.power('tyres') }, () => null);
    const sweets = state.upgrades.grill > 0 && plan.guests.some((guest) => guest.sweet === 'dango');
    state.grill = sweets ? { stage: 'empty', progress: 0, fresh: 0 } : null;
    const cakes = state.upgrades.cake > 0 && plan.guests.some((guest) => guest.sweet === 'cake');
    state.cake = cakes ? { slices: TUNING.cake.slices, progress: 0 } : null;
    state.kitten = null;
    state.target = -1;
    state.served = 0;
    state.totalGuests = plan.guests.length;
    state.earned = 0;
    state.goal = { feat: plan.goal.feat, count: plan.goal.count, have: 0 };
    const wishes = plan.guests.map((guest) => this.habitOf(guest));
    const drinks = plan.guests.length + wishes.filter((habit) => habit === 'encore').length;
    state.foam = { count: Math.ceil(drinks * TUNING.seals.foam[plan.stop]), have: 0 };
    state.hearts = { count: Math.max(1, Math.round(wishes.filter((habit) => habit !== null).length * TUNING.seals.hearts)), have: 0 };
    state.gold = false;
    state.bestGold = this.golden.has(plan.day);
    state.seals = 0;
    state.best = (this.best[plan.day] ?? 0) as 0 | Paws;
    state.flow = 0;
    state.flowLeft = 0;
    state.lanterns = plan.lanterns ? 0 : null;
    state.party = 0;
    this.waiter.reset(plan.tables);
    this.window.length = 0;
    this.wait = TUNING.day.firstGuest;
    this.arrived = 0;
    this.bowlAway = 0;
    this.flowTime = 0;
    this.partyTime = 0;
    this.time = 0;
    this.twins.length = 0;
    this.chosen = -1;
    this.kittens = plan.kitten;
    this.kittenWait = TUNING.kitten.gapSeconds;
    this.session.restart();
  }

  private show(screen: DaySnapshot['screen']): void {
    this.state.screen = screen;
    this.bus.emit('screen', { screen });
    if (screen === 'story') this.speak();
  }

  /** What to buy next, and whether the road is free. */
  private lookAhead(): void {
    const { state } = this;
    state.gardenOpen = this.farthest >= TUNING.garden.from;
    state.nextPart = PARTS.find(({ id }) => state.upgrades[id] === 0)?.id ?? null;
    const next = this.following;
    state.nextDay = !!next && (!next.needs || state.upgrades[next.needs] > 0 || (state.nextPart === next.needs && state.coins >= this.costOf(next.needs)!));
  }

  /** Saved numbers can come from an older version, so each one is checked. Returns whether the shop was open. */
  private bringBack({ day, evening, coins, best, upgrades, told, gold, friends, garden, untold }: Progress): boolean {
    const { state } = this;
    this.told = whole(told);
    this.untold = whole(untold);
    state.coins = whole(coins);
    for (const plan of this.days) {
      const seals = Math.min(3, whole(best?.[plan.day]));
      if (seals) this.best[plan.day] = seals;
    }
    if (Array.isArray(gold)) for (const one of gold) if (Number.isInteger(one) && this.best[one] === 3) this.golden.add(one);
    if (Array.isArray(garden)) for (const { id } of GARDEN) if (garden.includes(id)) state.garden[id] = true;
    for (const guest of REGULARS) {
      // Whoever came by before there was a guest book has a page in it, too.
      const known = friends?.[guest] !== undefined || GUESTS[guest].from <= this.farthest;
      if (known) state.friends[guest] = whole(friends?.[guest]);
    }
    for (const id of Object.keys(state.upgrades) as UpgradeId[]) {
      state.upgrades[id] = Math.min(TUNING.upgrades[id].costs.length, whole(upgrades?.[id]));
    }
    const kept = this.days.find((plan) => plan.day === day);
    // Without all the parts up to a day, its guests could wait forever. Then the road starts over, with everything else kept.
    const open = !!kept && kept.day < this.blockedFrom();
    this.plan = open ? kept : this.days[0]!;
    return open && evening === true && this.bestOf(kept.day) > 0;
  }

  /** The first day that lacks its part. This one and all later ones stay closed. */
  private blockedFrom(): number {
    return this.days.find(({ needs }) => needs && this.state.upgrades[needs] === 0)?.day ?? Infinity;
  }
}

type Kind = (item: ItemId) => boolean;
const isDango: Kind = (item) => item === 'dango';
const isCake: Kind = (item) => item === 'cake';
const isDrink: Kind = (item) => !isDango(item) && !isCake(item);
const isAny: Kind = () => true;
const isPart = (upgrade: UpgradeId): upgrade is PartId => PARTS.some(({ id }) => id === upgrade);

const MIDDLE: BowlPoint = { x: 0, y: 0 };
const BY_HAND: Partial<Record<DrinkId, Feat>> = { latte: 'art', iced: 'ice', float: 'fizz', strawberry: 'berry' };

/** What the bowl has become. */
export function kindOf({ milk, ice, fizz, berries }: GameSnapshot): DrinkId {
  if (fizz) return 'float';
  if (berries > 0) return 'strawberry';
  if (ice > 0) return 'iced';
  return milk >= TUNING.art.least ? 'latte' : 'usucha';
}

function whole(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
