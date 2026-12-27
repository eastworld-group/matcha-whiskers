import type { DayPlan } from '../config/content';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { BowlPoint, DaySnapshot, GameEvents, GuestSnapshot, Paws, StationId, UpgradeId } from '../shared/types';
import { pawsFor } from './foam';
import { type Boost, Session } from './Session';

type Writable<T> = { -readonly [K in keyof T]: T[K] };
type Guest = Writable<GuestSnapshot> & { waited: number };
type State = Writable<Omit<DaySnapshot, 'guests' | 'upgrades'>> & {
  guests: Guest[];
  upgrades: Record<UpgradeId, number>;
};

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
  private arrived = 0;
  private bowlAway = 0;
  private pawSum = 0;

  constructor(private readonly bus: EventBus<GameEvents>, private readonly plan: DayPlan) {
    this.session = new Session(bus, this.boost);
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
      dayPaws: 0,
      upgrades: { whisk: 0, kettle: 0, cushions: 0 },
    };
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

  /** Gives the bowl to the guest in this seat. Works from the first stroke on, even with flat tea. */
  serve(seat: number, timeMs: number): boolean {
    this.step(timeMs);
    const guest = this.state.guests.find((one) => one.seat === seat);
    if (this.state.screen !== 'service' || !guest || guest.stage === 'enjoying' || guest.stage === 'leaving') return false;
    if (guest.stage !== 'waiting' || !this.session.serve(timeMs)) {
      this.bus.emit('notYet', { what: 'guest' });
      return false;
    }
    const paws = pawsFor(this.state.bowl.foamStage);
    const { base, foamTip, warmTip } = TUNING.coins;
    guest.paws = paws;
    guest.coins = base + foamTip[paws - 1]! + Math.round(warmTip * guest.warmth);
    guest.stage = 'enjoying';
    guest.progress = 0;
    this.bowlAway = TUNING.serve.clearSeconds;
    this.pawSum += paws;
    this.state.served += 1;
    this.state.coins += guest.coins;
    this.state.earned += guest.coins;
    this.bus.emit('guestServed', { seat, guest: guest.guest, paws, coins: guest.coins });
    return true;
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
    this.boost.foam = this.power('whisk');
    this.boost.pour = this.power('kettle');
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
    for (const guest of this.state.guests) this.live(guest, dt);
    this.seeOff();
    this.welcome(dt);
  }

  private get phase() {
    return this.session.snapshot.phase;
  }

  private canWork(): boolean {
    return this.state.screen === 'service' && this.phase !== 'served';
  }

  private power(upgrade: UpgradeId): number {
    return TUNING.upgrades[upgrade].power[this.state.upgrades[upgrade]]!;
  }

  private open(): void {
    const { state } = this;
    state.guests.length = 0;
    state.served = 0;
    state.earned = 0;
    state.dayPaws = 0;
    this.pawSum = 0;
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
        guest.warmth = Math.max(0, 1 - cooling / (patienceSeconds * this.power('cushions')));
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
      this.wait = this.arrived < this.plan.guests.length ? TUNING.day.guestGap : TUNING.day.endPause;
      this.bus.emit('guestLeft', { seat, guest });
    }
  }

  /** Lets the next guest in when a seat is free, and closes the day after the last one. */
  private welcome(dt: number): void {
    const { state, plan } = this;
    this.wait -= dt;
    if (this.wait > 0) return;
    const next = plan.guests[this.arrived];
    if (!next) {
      if (state.guests.length === 0) this.close();
      return;
    }
    const seat = this.freeSeat();
    if (seat === null) return;
    this.arrived += 1;
    this.wait = TUNING.day.guestGap;
    state.guests.push({ ...next, seat, stage: 'arriving', progress: 0, warmth: 1, paws: 0, coins: 0, waited: 0 });
    this.bus.emit('guestArrived', { seat, guest: next.guest });
  }

  private freeSeat(): number | null {
    for (let seat = 0; seat < this.plan.seats; seat++) {
      if (!this.state.guests.some((guest) => guest.seat === seat)) return seat;
    }
    return null;
  }

  private close(): void {
    this.state.dayPaws = Math.max(1, Math.round(this.pawSum / this.state.served)) as Paws;
    // Whatever was being prepared is put away, so nothing keeps pouring behind the evening screen.
    this.session.restart();
    this.show('dayEnd');
  }
}

const MIDDLE: BowlPoint = { x: 0, y: 0 };
