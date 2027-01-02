import { distance, homeSpot, serveSpot } from '../config/floor';
import { TUNING } from '../config/tuning';
import type { Parcel, Spot, WaiterSnapshot } from '../shared/types';

type Writable<T> = { -readonly [K in keyof T]: T[K] };

type Job = 'rest' | 'take' | 'go' | 'give' | 'back';

/** Where Chasen was and what he was doing, as it is saved. */
export interface KeptWaiter {
  readonly u: number;
  readonly v: number;
  readonly facing: 1 | -1;
  readonly walking: boolean;
  readonly job: Job;
  readonly busy: number;
  readonly rail: readonly Parcel[];
  /** First parcel of each double delivery still on the sill. */
  readonly pairs?: readonly number[];
  readonly carrying: readonly Parcel[];
}

/** Chasen's walk: take from the sill, carry to the tables, come back. He never needs to be told. */
export class Waiter {
  /** Parcels on the sill, first in line first. */
  readonly rail: Parcel[] = [];
  private readonly pairs: number[] = [];
  /** How much faster than normal he walks. */
  pace = 1;
  /** Parcels he can carry at once. */
  hands = 1;
  private readonly carrying: Parcel[] = [];
  private readonly state: Writable<Omit<WaiterSnapshot, 'carrying'>> & { readonly carrying: readonly Parcel[] } = {
    ...homeSpot(2), facing: 1, walking: false, carrying: this.carrying,
  };
  private tables = 2;
  private home: Spot = homeSpot(2);
  /** Seconds left of taking or giving. */
  private busy = 0;
  private job: Job = 'rest';

  constructor(private readonly give: (parcel: Parcel) => void, private readonly took: (count: number) => void) {}

  get snapshot(): WaiterSnapshot {
    return this.state;
  }

  resize(tables: number, shared = false): void {
    this.tables = tables;
    this.home = homeSpot(tables, shared);
    if (this.job === 'rest') Object.assign(this.state, this.home);
  }

  reset(tables: number, shared = false): void {
    this.rail.length = 0;
    this.pairs.length = 0;
    this.carrying.length = 0;
    this.job = 'rest';
    this.busy = 0;
    this.resize(tables, shared);
    this.state.walking = false;
  }

  get kept(): KeptWaiter {
    const { u, v, facing, walking } = this.state;
    return { u, v, facing, walking, job: this.job, busy: this.busy, rail: [...this.rail], carrying: [...this.carrying], pairs: [...this.pairs] };
  }

  bringBack({ job, busy, rail, carrying, pairs, ...place }: KeptWaiter): void {
    Object.assign(this.state, place);
    if (job === 'rest') Object.assign(this.state, this.home);
    this.job = job;
    this.busy = busy;
    this.rail.push(...rail);
    if (Array.isArray(pairs)) {
      for (let i = 0; i + 1 < rail.length; i++) {
        const id = rail[i]!.id;
        if (!pairs.includes(id)) continue;
        this.pairs.push(id);
        i++; // The next parcel is its partner.
      }
    }
    this.carrying.push(...carrying);
  }

  /** The two drinks just sent belong on the same trip, even if the party
   * ends or a single parcel is waiting ahead of them. */
  joinLastTwo(): void {
    this.pairs.push(this.rail[this.rail.length - 2]!.id);
  }

  step(dt: number): void {
    const { takeSeconds, pairSeconds, giveSeconds } = TUNING.waiter;
    switch (this.job) {
      case 'rest':
        if (this.rail.length === 0) return;
        this.job = 'take';
        // With room for two he looks over his shoulder for a moment.
        this.busy = this.hands > 1 && this.rail.length < 2 ? pairSeconds : takeSeconds;
        return;
      case 'take': {
        this.busy -= dt;
        if (this.hands > 1 && this.rail.length > 1) this.busy = Math.min(this.busy, takeSeconds);
        if (this.busy > 0) return;
        let take = this.hands;
        if (this.pairs.length && this.rail[0]!.id === this.pairs[0]) {
          this.pairs.shift();
          take = 2;
        } else if (this.pairs.length && this.rail[1]?.id === this.pairs[0]) take = 1;
        this.carrying.push(...this.rail.splice(0, take));
        this.took(this.carrying.length);
        this.job = 'go';
        return;
      }
      case 'go':
        if (!this.walk(serveSpot(this.carrying[0]!.table, this.tables), dt)) return;
        this.job = 'give';
        this.busy = giveSeconds;
        return;
      case 'give': {
        this.busy -= dt;
        if (this.busy > 0) return;
        const { table } = this.carrying[0]!;
        for (let i = this.carrying.length - 1; i >= 0; i--) {
          if (this.carrying[i]!.table === table) this.give(this.carrying.splice(i, 1)[0]!);
        }
        this.job = this.carrying.length > 0 ? 'go' : 'back';
        return;
      }
      case 'back':
        if (this.walk(this.home, dt)) this.job = 'rest';
    }
  }

  /** Returns true on arrival. */
  private walk(to: Spot, dt: number): boolean {
    const { state } = this;
    const left = distance(state, to);
    const step = (dt * this.pace) / TUNING.waiter.crossSeconds;
    if (Math.abs(to.u - state.u) > 0.01) state.facing = to.u > state.u ? 1 : -1;
    if (left <= step) {
      state.u = to.u;
      state.v = to.v;
      state.walking = false;
      return true;
    }
    state.u += ((to.u - state.u) / left) * step;
    state.v += ((to.v - state.v) / left) * step;
    state.walking = true;
    return false;
  }
}
