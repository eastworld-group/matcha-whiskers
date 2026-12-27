import type { DayPlan, Visitor } from '../config/content';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { BowlPoint, DaySnapshot, GameEvents, GuestSnapshot, Paws, StationId, UpgradeId } from '../shared/types';
import { pawsFor } from './foam';
import { type Boost, Session } from './Session';

type Writable<T> = { -readonly [K in keyof T]: T[K] };
type Guest = Writable<GuestSnapshot> & { waited: number; patience: number };
type State = Writable<Omit<DaySnapshot, 'guests' | 'upgrades'>> & {
  guests: Guest[];
  upgrades: Record<UpgradeId, number>;
};

/** What is kept between visits. */
export interface Progress {
  readonly coins: number;
  readonly best: number;
  readonly visits: number;
  readonly upgrades: Readonly<Partial<Record<UpgradeId, number>>>;
}

/**
 * One day in the tea house: the story, the guests, the coins and the evening's upgrade.
 * It runs the bowl too, so the scene talks only to this. Times are performance.now() milliseconds.
 */
export class DayRun {
  private readonly boost: Boost = { foam: 1, pour: 1 };
  private readonly session: Session;
  private readonly state: State;
  private clock: number | null = null;
  /** Seconds until the next guest may come in. */
  private wait = 0;
  /** Everybody who comes today, in order. */
  private today: readonly Visitor[];
  private arrived = 0;
  private bowlAway = 0;
  private flowTime = 0;
  /** The player's finger is on a guest. */
  private reaching = false;
  /** Seconds each helping cat has been ready to act. */
  private readonly ready = { sift: 0, pour: 0, carry: 0 };

  constructor(private readonly bus: EventBus<GameEvents>, private readonly plan: DayPlan, kept?: Progress) {
    this.session = new Session(bus, this.boost);
    this.today = plan.guests;
    this.state = {
      screen: 'story',
      day: plan.day,
      storyLine: 0,
      bowl: this.session.snapshot,
      seats: plan.seats,
      guests: [],
      served: 0,
      totalGuests: plan.guests.length,
      coins: 0,
      earned: 0,
      visits: 0,
      goals: plan.goals,
      dayPaws: 0,
      best: 0,
      tray: 0,
      flow: 0,
      flowLeft: 0,
      upgrades: { whisk: 0, kettle: 0, bowls: 0, cushions: 0, soba: 0, sumi: 0, chasen: 0, truck: 0 },
    };
    if (kept) this.bringBack(kept);
  }

  /** A copy of everything worth saving. */
  get progress(): Progress {
    const { coins, best, earned, visits, upgrades } = this.state;
    // Coins count at once, a record only when the day is over.
    return { coins, visits, best: this.state.screen === 'dayEnd' ? Math.max(best, earned) : best, upgrades: { ...upgrades } };
  }

  get snapshot(): DaySnapshot {
    return this.state;
  }

  /** Shows the next line of the story, or opens the doors after the last one. */
  tellMore(): void {
    if (this.state.screen !== 'story') return;
    if (this.state.storyLine + 1 >= this.plan.story.length) {
      this.open();
      return;
    }
    this.state.storyLine += 1;
    this.bus.emit('storyLine', { line: this.state.storyLine });
  }

  skipStory(): void {
    if (this.state.screen === 'story') this.open();
  }

  /** Plays the same day once more. Coins and upgrades stay. */
  playAgain(): void {
    if (this.state.screen === 'dayEnd') this.open();
  }

  /** Finger down on the bowl. */
  press(at: BowlPoint, timeMs: number): void {
    this.step(timeMs);
    if (this.canWork()) this.session.press(at, timeMs);
  }

  /** Finger down on a station. The wrong one only wiggles. */
  pressStation(station: StationId, timeMs: number): boolean {
    this.step(timeMs);
    if (!this.canWork()) return false;
    const wanted: StationId | null = this.phase === 'sift' ? 'sifter' : this.phase === 'pour' ? 'kettle' : null;
    if (station !== wanted) {
      this.bus.emit('notYet', { what: 'station' });
      return false;
    }
    this.session.press(MIDDLE, timeMs);
    return true;
  }

  move(at: BowlPoint, timeMs: number): void {
    if (this.canWork()) this.session.move(at, timeMs);
  }

  release(timeMs: number): void {
    this.session.release(timeMs);
  }

  cancel(timeMs: number): void {
    this.session.cancel(timeMs);
  }

  /** The player is about to serve somebody, so Chasen waits instead of getting in the way. */
  reachFor(guest: boolean): void {
    this.reaching = guest;
  }

  /** Puts the drink on the tray for a later guest, so the next one can be started. */
  setAside(timeMs: number): boolean {
    this.step(timeMs);
    if (this.state.screen !== 'service' || this.allServed) return false;
    if (this.state.tray || this.phase !== 'whisk') {
      this.bus.emit('notYet', { what: 'tray' });
      return false;
    }
    const paws = pawsFor(this.state.bowl.foamStage);
    this.state.tray = paws;
    this.session.restart();
    this.bus.emit('setAside', { paws });
    return true;
  }

  /**
   * Gives a drink to the guest in this seat: the one on the tray if there is one, otherwise the bowl.
   * The bowl works from the first stroke on, even with flat tea.
   */
  serve(seat: number, timeMs: number): boolean {
    this.step(timeMs);
    const guest = this.state.guests.find((one) => one.seat === seat);
    if (this.state.screen !== 'service' || !guest || guest.stage === 'enjoying' || guest.stage === 'leaving') return false;
    const paws = guest.stage === 'waiting' ? this.takeDrink(timeMs) : 0;
    if (!paws) {
      this.bus.emit('notYet', { what: 'guest' });
      return false;
    }
    const { state } = this;
    state.flow += 1;
    this.flowTime = TUNING.flow.seconds;
    state.flowLeft = 1;
    const { tips, pawShare } = TUNING.flow;
    const { base, foamTip, warmTip } = TUNING.coins;
    guest.paws = paws;
    guest.coins = base + this.power('bowls') + foamTip[paws - 1]! + Math.round(warmTip * guest.warmth)
      + Math.round(tips[Math.min(state.flow, tips.length) - 1]! * pawShare[paws - 1]!);
    guest.stage = 'enjoying';
    guest.progress = 0;
    state.served += 1;
    state.coins += guest.coins;
    state.earned += guest.coins;
    state.dayPaws = state.goals.filter((goal) => state.earned >= goal).length as 0 | Paws;
    this.bus.emit('guestServed', { seat, guest: guest.guest, paws, coins: guest.coins, flow: state.flow });
    // Nobody is left to pour for.
    if (this.allServed && this.phase === 'pour') this.session.restart();
    return true;
  }

  private takeDrink(timeMs: number): 0 | Paws {
    const { tray, bowl } = this.state;
    if (tray) {
      this.state.tray = 0;
      return tray;
    }
    if (!this.session.serve(timeMs)) return 0;
    this.bowlAway = TUNING.serve.clearSeconds;
    return pawsFor(bowl.foamStage);
  }

  /** What the next level costs, or null when there is none left. */
  costOf(upgrade: UpgradeId): number | null {
    return TUNING.upgrades[upgrade].costs[this.state.upgrades[upgrade]] ?? null;
  }

  buy(upgrade: UpgradeId): boolean {
    const cost = this.costOf(upgrade);
    if (this.state.screen !== 'dayEnd' || cost === null || cost > this.state.coins) {
      this.bus.emit('notYet', { what: 'upgrade' });
      return false;
    }
    this.state.coins -= cost;
    this.state.upgrades[upgrade] += 1;
    this.useTools();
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
    this.clearBowl(dt);
    this.keepFlow(dt);
    for (const guest of this.state.guests) this.live(guest, dt);
    this.seeOff();
    this.welcome(dt);
    this.help(dt, timeMs);
  }

  private get phase() {
    return this.session.snapshot.phase;
  }

  /** Nobody is left to make tea for. */
  private get allServed(): boolean {
    return this.state.served === this.state.totalGuests;
  }

  private canWork(): boolean {
    return this.state.screen === 'service' && this.phase !== 'served' && !this.allServed;
  }

  private power(upgrade: UpgradeId): number {
    return TUNING.upgrades[upgrade].power[this.state.upgrades[upgrade]]!;
  }

  private useTools(): void {
    this.boost.foam = this.power('whisk');
    this.boost.pour = this.power('kettle');
  }

  /** Saved numbers can come from an older version, so each one is checked. */
  private bringBack({ coins, best, visits, upgrades }: Progress): void {
    const { state } = this;
    state.coins = whole(coins);
    state.best = whole(best);
    state.visits = whole(visits);
    for (const id of Object.keys(state.upgrades) as UpgradeId[]) {
      state.upgrades[id] = Math.min(TUNING.upgrades[id].costs.length, whole(upgrades?.[id]));
    }
    this.useTools();
  }

  /** Hired cats do the chores around the whisking. */
  private help(dt: number, timeMs: number): void {
    const { ready, state, session } = this;
    const { siftDelay, siftGap, pourDelay, carryDelay } = TUNING.staff;
    const working = this.canWork();
    const sifting = working && state.upgrades.soba > 0 && this.phase === 'sift';
    ready.sift = sifting ? ready.sift + dt : 0;
    if (ready.sift >= siftDelay) {
      ready.sift = siftDelay - siftGap;
      session.helpSift();
    }
    const pouring = working && state.upgrades.sumi > 0 && this.phase === 'pour';
    ready.pour = pouring ? ready.pour + dt : 0;
    if (ready.pour >= pourDelay) session.helpPour();

    const guest = state.tray && state.upgrades.chasen > 0 && !this.reaching ? this.longestWaiting() : undefined;
    ready.carry = guest ? ready.carry + dt : 0;
    if (guest && ready.carry >= carryDelay) this.serve(guest.seat, timeMs);
  }

  private longestWaiting(): Guest | undefined {
    let longest: Guest | undefined;
    for (const guest of this.state.guests) {
      if (guest.stage === 'waiting' && (!longest || guest.waited > longest.waited)) longest = guest;
    }
    return longest;
  }

  private open(): void {
    const { state, plan } = this;
    this.today = [...plan.guests, ...plan.regulars.slice(0, state.visits)];
    const crowd = this.today.length / plan.guests.length;
    state.totalGuests = this.today.length;
    state.goals = plan.goals.map((goal) => Math.round((goal * crowd) / 5) * 5) as [number, number, number];
    state.guests.length = 0;
    state.best = Math.max(state.best, state.earned);
    state.served = 0;
    state.earned = 0;
    state.dayPaws = 0;
    state.tray = 0;
    state.flow = 0;
    state.flowLeft = 0;
    this.arrived = 0;
    this.bowlAway = 0;
    this.wait = TUNING.day.firstGuest;
    this.session.restart();
    this.show('service');
  }

  private show(screen: DaySnapshot['screen']): void {
    this.state.screen = screen;
    this.bus.emit('screen', { screen });
  }

  private clearBowl(dt: number): void {
    if (this.bowlAway <= 0) return;
    this.bowlAway -= dt;
    if (this.bowlAway <= 0) this.session.replay();
  }

  /** Flow never costs anything: when it runs out, the next guest simply starts a new one. */
  private keepFlow(dt: number): void {
    const { state } = this;
    if (!state.flow) return;
    this.flowTime = Math.max(0, this.flowTime - dt);
    state.flowLeft = this.flowTime / TUNING.flow.seconds;
    if (this.flowTime === 0) state.flow = 0;
  }

  private live(guest: Guest, dt: number): void {
    const { arriveSeconds, enjoySeconds, leaveSeconds, patienceGrace, patienceSeconds } = TUNING.day;
    switch (guest.stage) {
      case 'arriving':
        guest.progress = Math.min(1, guest.progress + dt / arriveSeconds);
        if (guest.progress === 1) {
          guest.stage = 'waiting';
          guest.progress = 0;
        }
        break;
      case 'waiting': {
        guest.waited += dt;
        const cooling = Math.max(0, guest.waited - patienceGrace);
        guest.warmth = Math.max(0, 1 - cooling / (patienceSeconds * guest.patience * this.power('cushions')));
        break;
      }
      case 'enjoying':
        guest.progress = Math.min(1, guest.progress + dt / enjoySeconds);
        if (guest.progress === 1) {
          guest.stage = 'leaving';
          guest.progress = 0;
        }
        break;
      case 'leaving':
        guest.progress = Math.min(1, guest.progress + dt / leaveSeconds);
        break;
    }
  }

  private seeOff(): void {
    const { guests } = this.state;
    for (let i = guests.length - 1; i >= 0; i--) {
      const { stage, progress, seat, guest } = guests[i]!;
      if (stage !== 'leaving' || progress < 1) continue;
      guests.splice(i, 1);
      this.wait = this.arrived < this.today.length ? Math.max(this.wait, TUNING.day.guestGap) : TUNING.day.endPause;
      this.bus.emit('guestLeft', { seat, guest });
    }
  }

  /** Lets the next guest in when a seat is free, and closes the day after the last one. */
  private welcome(dt: number): void {
    const { state, today } = this;
    this.wait -= dt;
    if (this.wait > 0) return;
    const next = today[this.arrived];
    if (!next) {
      if (state.guests.length === 0) this.close();
      return;
    }
    // A regular who is still here cannot come in again.
    if (state.guests.some((one) => one.guest === next.guest)) return;
    const seat = this.freeSeat();
    if (seat === null) return;
    const { guestGap, patienceDrop, patienceFloor } = TUNING.day;
    const { guest, drink } = next;
    const patience = Math.max(patienceFloor, 1 - patienceDrop * this.arrived);
    this.arrived += 1;
    this.wait = today[this.arrived]?.after ?? guestGap;
    state.guests.push({ guest, drink, patience, seat, stage: 'arriving', progress: 0, warmth: 1, paws: 0, coins: 0, waited: 0 });
    this.bus.emit('guestArrived', { seat, guest });
  }

  private freeSeat(): number | null {
    for (let seat = 0; seat < this.plan.seats; seat++) {
      if (!this.state.guests.some((guest) => guest.seat === seat)) return seat;
    }
    return null;
  }

  private close(): void {
    this.state.tray = 0;
    this.state.visits += 1;
    this.state.dayPaws = Math.max(1, this.state.dayPaws) as Paws;
    // Whatever was being prepared is put away, so nothing keeps pouring behind the evening screen.
    this.session.restart();
    this.show('dayEnd');
  }
}

const MIDDLE: BowlPoint = { x: 0, y: 0 };

function whole(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}
