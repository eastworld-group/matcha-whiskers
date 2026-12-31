import { DAYS, type DayPlan, type Lesson, RECIPES, specialOn } from '../src/config/content';
import { canBecome, DayRun, isDrink, pourMatters, type Progress, spoiled, nextDrink } from '../src/logic/DayRun';
import { EventBus } from '../src/shared/events';
import type { DaySnapshot, DrawWish, DrinkId, GameEvents, ItemId } from '../src/shared/types';
import { circle, GOOD } from './helpers';

/** Everything there is, for somebody who needs no lessons. */
export const MENU: readonly Lesson[] = [...Object.keys(RECIPES) as ItemId[], 'readyPie', 'jar'];

/** Plays whole days through the same calls the screen uses. */
export class Robot {
  readonly bus = new EventBus<GameEvents>();
  readonly run: DayRun;
  ms = 1000;
  /** Everything the player had to do. */
  actions = 0;
  parties = 0;
  /** Opt in so the ordinary single-cup timing runs stay comparable. */
  usePairs = false;
  aimForSilkyGoal = false;
  pairs = 0;
  private parkedFor = -1;
  private lastDrink?: DrinkId;
  private whiskFrom: number | null = null;
  private peeling = 0;
  private spreading = 0;
  private readonly spatula = { x: 0, y: 0 };
  private readonly peelPath = circle(0.72, 1.25);
  private think = 0;
  /** The robot holds the kettle. */
  private pours = false;

  private readonly foam: number;

  constructor(kept?: Progress, foam = 0.55, private readonly pause = 0.35, days: readonly DayPlan[] = DAYS, private readonly stroke = GOOD) {
    // Nothing goes out before the tea is done.
    this.foam = Math.max(foam, 0.5);
    this.run = new DayRun(this.bus, days, kept);
    this.lastDrink = kept?.now?.lastDrink;
    this.bus.on('sent', ({ parcel }) => {
      if (isDrink(parcel.item)) this.lastDrink = parcel.item;
    });
    this.bus.on('screen', ({ screen }) => {
      if (screen === 'dayEnd') this.lastDrink = undefined;
    });
    this.bus.on('party', ({ on }) => on && (this.parties += 1));
    // A pause takes every finger off, like in the game.
    this.bus.on('paused', () => {
      this.pours = false;
      this.spreading = 0;
      this.peeling = 0;
      this.whiskFrom = null;
    });
  }

  get now(): DaySnapshot {
    return this.run.snapshot;
  }

  wait(seconds: number): this {
    const end = this.ms + seconds * 1000;
    while (this.ms < end - 1e-6) {
      this.ms = Math.min(end, this.ms + 1000 / 60);
      this.run.step(this.ms);
    }
    return this;
  }

  /** Plays until the evening, or until `enough`. Returns the seconds it took. */
  playDay(enough: () => boolean = () => false): number {
    const seconds = this.playService(enough);
    if (this.now.screen !== 'service') {
      this.run.skipStory();
      this.run.skipFilm();
    }
    return seconds;
  }

  /** Leave the evening story and the last bowl to the player. */
  playService(enough: () => boolean = () => false): number {
    this.run.skipStory();
    if (this.now.board) {
      this.run.chasensChoice();
      this.run.openBoard();
    }
    const start = this.ms;
    while (this.now.screen === 'service') {
      if (enough()) return (this.ms - start) / 1000;
      if (this.ms - start > 400_000) throw new Error(`day ${this.now.day} never ends`);
      this.ms += 1000 / 60;
      this.run.step(this.ms);
      this.act();
    }
    return (this.ms - start) / 1000;
  }

  /** One small thing at a time, like a thumb. */
  private act(): void {
    const { run, now, ms } = this;
    const { bowl } = now;
    if (this.spreading) {
      if (bowl.mix?.what === 'cheese' && bowl.mix.held) {
        // Slow, broad strokes across the bowl, moving down a little with each pass.
        const t = (ms - this.spreading) / 1000;
        this.spatula.x = 0.8 - Math.abs((t * 2) % 3.2 - 1.6);
        this.spatula.y = -0.35 + t * 0.24;
        run.move(this.spatula, ms);
        if (bowl.mix) return;
      }
      this.spreading = 0;
      run.release(ms);
      return this.did(true);
    }
    // Even a green-foam player can take a little longer for the last three silky bowls.
    const foam = this.aimForSilkyGoal && now.goal.feat === 'silky' && now.goal.have < now.goal.count ? Math.max(this.foam, 0.9) : this.foam;
    if (this.peeling) {
      if (bowl.mix?.what === 'apple' && bowl.mix.held) {
        run.move(this.peelPath(this.peeling++ / 60), ms);
        if (bowl.mix) return;
      }
      this.peeling = 0;
      run.release(ms);
      return this.did(true);
    }
    if (this.whiskFrom !== null) {
      const order = this.wanted();
      if (bowl.phase === 'whisk' && bowl.foam < foam && now.target >= 0) {
        run.move(this.stroke((ms - this.whiskFrom) / 1000), ms);
        return;
      }
      run.release(ms);
      this.whiskFrom = null;
      if ((order === 'latte' || bowl.roast) && bowl.phase === 'whisk') run.pressStation('milk', ms);
      if (order === 'chestnut' && now.guests.find(g => g.table === now.target)?.order.some(p => p.draw)) {
        run.pressStation(order, ms);
      }
      this.rest();
      return;
    }
    if ((this.think -= 1 / 60) > 0) return;
    // A page that opens, or a sip that ends the bowl, takes the kettle out of the paw.
    if (now.recipe || bowl.phase !== 'pour') this.pours = false;
    if (now.recipe) {
      run.closeRecipe();
      return this.did(true);
    }
    const { tables, guests, kitten } = now;
    if (this.usePairs && now.goal.feat === 'pair' && this.parkedFor >= 0) {
      if (now.pair && bowl.foam >= foam) {
        const sent = run.sendPair(ms);
        if (sent) {
          this.pairs++;
          this.parkedFor = -1;
        }
        return this.did(sent);
      }
      if (now.target === this.parkedFor && bowl.phase !== 'served') {
        const other = guests.find(g => g.table !== this.parkedFor && g.stage === 'waiting' && !g.thinking && nextDrink(g) &&
          (!run.today.board || canBecome(nextDrink(g)!, bowl)));
        if (other) return this.did(run.tapTable(other.table, ms));
      }
    }
    if (kitten?.stage === 'sneak') return this.did(run.tapKitten(ms));
    const dirty = tables.findIndex((table) => table.state === 'dirty');
    if (dirty >= 0) return this.did(run.tapTable(dirty, ms));
    // If Sasa just saw her drink, give a different one its turn first.
    if (bowl.phase === 'sift' && this.lastDrink && this.parkedFor < 0) {
      const next = guests.find(g => g.table === now.target);
      if (next?.habit === 'other' && nextDrink(next) === this.lastDrink) {
        const other = guests.find(g => g.stage === 'waiting' && !g.thinking && nextDrink(g) && nextDrink(g) !== this.lastDrink);
        if (other) return this.did(run.tapTable(other.table, ms));
      }
    }
    // Choose the powder before starting sides, so the helpers can sift the right tea.
    // With no table to aim at, the first slip in the queue can already be visible.
    if (!bowl.roast && canBecome('hojicha', bowl)) {
      const preview = now.target < 0 && !guests.some(g => g.stage === 'walking')
        ? guests.find(g => g.stage === 'line' && g.place === 0 && !g.thinking) : undefined;
      const drink = now.target < 0 ? nextDrink(preview) : this.wanted();
      if (drink === 'hojicha') {
        this.pours = false;
        run.pressStation('roast', ms);
        return this.did(true);
      }
    }
    // Keep Ringo's sweet ready until her drink is on the way.
    const together = guests.find(g => g.habit === 'atOnce' && g.stage === 'waiting' && !g.paws);
    const waitingSweet = together?.order.find(p => !isDrink(p.item) && !p.sent)?.item;
    for (const [on, item] of [['grill', 'dango'], ['iron', 'taiyaki']] as const) {
      const asked = guests.filter((guest) => guest.stage === 'waiting' && !guest.thinking && guest.order.some((part) => part.item === item && !part.sent)).length;
      const slots = now[on];
      if (!slots || asked === 0) continue;
      const cooking = slots.filter(({ stage }) => stage !== 'empty').length;
      const ready = slots.some(({ stage }) => stage === 'golden');
      if (ready && waitingSweet === item && asked === 1) continue;
      if (ready || cooking < Math.min(asked, slots.length)) return this.did(run.tapCooker(on, ms));
    }
    const { cake } = now;
    const asks = cake && guests.some(g => g.stage === 'waiting' && !g.thinking && g.order.some(part => part.item === cake.item && !part.sent));
    if (asks && cake.slices && waitingSweet !== cake.item) return this.did(run.tapCake(ms));
    if (asks && specialOn(now)?.made === 'peel' && !cake.slices && !cake.progress && !bowl.mix && !this.pours) {
      run.pressStation('apple', ms);
      this.actions++;
    }
    if (bowl.mix?.what === 'apple') {
      this.peeling = 1;
      run.press(this.peelPath(0), ms);
      return;
    }
    switch (bowl.phase) {
      case 'sift':
        if (!now.upgrades.soba && run.pressStation('sifter', ms)) this.did(true);
        break;
      case 'pour':
        if (now.upgrades.sumi && bowl.water === 0) {
          if (pourMatters(now)) {
            run.press({ x: 0, y: 0 }, ms);
            this.actions += 1;
          }
        } else if (!this.pours && bowl.water < 0.7) {
          // Also after the game was closed with a half full bowl.
          if (run.pressStation('kettle', ms)) {
            this.pours = true;
            this.actions += 1;
          }
        } else if (bowl.water >= 0.7 && (!now.upgrades.sumi || pourMatters(now))) {
          this.pours = false;
          run.release(ms);
          this.rest();
        }
        break;
      case 'whisk':
      case 'milk': {
        if (now.target < 0) break;
        if (bowl.phase === 'whisk' && bowl.foam < foam) {
          this.whiskFrom = ms;
          this.actions += 1;
          run.press(this.stroke(0), ms);
          break;
        }
        if (bowl.mix) {
          if (bowl.mix.what === 'cheese') {
            this.spreading = ms;
            run.press({ x: -0.8, y: -0.35 }, ms);
            return;
          }
          const draw = guests.find(g => g.table === now.target)?.order.find(p => !p.sent && p.item === 'chestnut')?.draw;
          if (bowl.mix.what === 'chestnut' && draw) return this.draw(draw);
          this.did(run.pressStation(bowl.mix.what, ms) || true);
          break;
        }
        const drink = this.wanted();
        if (bowl.phase === 'milk' && bowl.milk < 0.35) {
          if (!bowl.pouringMilk) run.press({ x: 0, y: 0 }, ms);
          break;
        }
        run.release(ms);
        if (spoiled(now)) return this.did(run.pourOut(ms));
        // A stroke in between points at that guest. What is in the bowl may still be for somebody else.
        if (drink && !canBecome(drink, bowl)) {
          const other = guests.find(({ stage, thinking, holds, order }) => stage === 'waiting' && !thinking && !holds && order.some(({ item, sent }) => !sent && isDrink(item) && canBecome(item, bowl)));
          if (other) return this.did(run.tapTable(other.table, ms));
        }
        if ((drink === 'latte' || bowl.roast) && bowl.phase === 'whisk') this.did(run.pressStation('milk', ms) || true);
        else if (drink === 'iced' && !bowl.ice) this.did(run.pressStation('ice', ms) || true);
        else if (drink === 'strawberry' && !bowl.berries) this.did(run.pressStation('berry', ms) || true);
        else if (drink === 'honey' && !bowl.honey) this.did(run.pressStation('honey', ms) || true);
        else if (drink === 'ube' && !bowl.ube) this.did(run.pressStation('ube', ms) || true);
        else if (drink === 'sugar' && !bowl.sugar) this.did(run.pressStation('sugar', ms) || true);
        else if (drink === 'sesame' && !bowl.sesame) this.did(run.pressStation('sesame', ms) || true);
        else if (drink === 'snowcheese' && !bowl.cheese) this.did(run.pressStation('cheese', ms) || true);
        else if (drink === 'chestnut' && !bowl.chestnut) this.did(run.pressStation('chestnut', ms) || true);
        else if (drink === 'spring' && !bowl.spring) this.did(run.pressStation('spring', ms) || true);
        else if (drink === 'lemon' && !bowl.lemon) this.did(run.pressStation('lemon', ms) || true);
        else if (drink === 'honeylemon' && !(bowl.honey && bowl.lemon)) this.did(run.pressStation(bowl.honey ? 'lemon' : 'honey', ms) || true);
        else if (drink === 'float' && !bowl.fizz) this.did(run.pressStation('soda', ms) || true);
        else if (this.usePairs && now.goal.feat === 'pair' && now.upgrades.yoke && this.parkedFor < 0 &&
          now.trays[0] === null && guests.some(g => g.table !== now.target && g.stage === 'waiting' && !g.thinking && nextDrink(g))) {
          const table = now.target;
          const parked = run.tapTray(0, ms);
          if (parked) this.parkedFor = table;
          this.did(parked);
        } else this.did(run.send(ms));
      }
    }
  }

  private draw(wish: DrawWish): void {
    const path = circle(0.7, 1);
    for (let i = -1; i <= 1 && this.now.bowl.mix; i++) {
      const y = i * 0.45;
      this.run.press(wish === 'ring' ? path(0) : { x: wish === 'dots' ? 0 : -0.7, y }, this.ms);
      if (wish === 'ring') for (let j = 1; j <= 60; j++) {
        this.wait(1 / 60);
        this.run.move(path(j / 60), this.ms);
      }
      if (wish === 'stripes') this.run.move({ x: 0.7, y }, this.ms);
      this.run.release(this.ms);
      this.wait(0.15);
      this.actions++;
    }
    this.rest();
  }

  private wanted() {
    return nextDrink(this.now.guests.find((guest) => guest.table === this.now.target), this.now.bowl);
  }

  private did(done: boolean): void {
    if (done) this.actions += 1;
    this.rest();
  }

  private rest(): void {
    this.think = this.pause;
  }
}
