import type * as Phaser from 'phaser';
import { canSwipe } from '../config/toppings';
import { SPECIALS } from '../config/content';
import { GUESTS } from '../config/guests';
import {
  BOWL_UNITS, type FoodId, foodPlace, foodsOf, guestPlace, kittenPlace, type Layout, pawPlace, plantPlace, stationPlace, trayPlace,
} from '../config/layout';
import { TUNING } from '../config/tuning';
import { finished, forPlant, kindOf, nextDrink, nextTaste, pourMatters, queueWants, wantedNow } from '../logic/DayRun';
import type { CookerId, DaySnapshot, GameSnapshot, ItemId, MixId, StationId } from '../shared/types';
import { ArtSheet, box, ellipse, finish, line, type Pen } from './ArtSheet';
import { drawingWish, peelEdge } from './applePeel';
import { pairPlace } from './KitchenView';
import { lastGuest } from './moments';
import { clamp01, lerp, smooth } from './motion';
import { INK, PAINT } from './palette';
import { neededStation } from './StationsView';
import { DEPTH, type DayView } from './View';

type Lesson = StationId | 'clear' | 'whisk' | 'pour' | 'paw' | 'pair' | 'cake' | 'kitten' | 'tray' | 'park' | 'release' | 'out' | 'hold' | 'swipe' | `mix-${MixId}` | `start-${CookerId}` | `take-${CookerId}`;
const MIX_HINT: Readonly<Record<MixId, Lesson>> = {
  apple: 'mix-apple', honey: 'mix-honey', ube: 'mix-ube', soda: 'mix-soda', berry: 'mix-berry',
  cheese: 'mix-cheese', sugar: 'mix-sugar', sesame: 'mix-sesame', lemon: 'mix-lemon', chestnut: 'mix-chestnut',
  spring: 'mix-spring',
};
const COOKS: readonly (readonly [CookerId, ItemId])[] = [['grill', 'dango'], ['iron', 'taiyaki']];

/** The first tea can wait for a twin. The second can go out in either order. */
export function twinTray({ day, record, guests, trays, bowl }: DaySnapshot): number {
  if (day !== 2 || record[day] || bowl.mix || bowl.whisking) return -1;
  let seated = 0;
  let coming = 0;
  let sent = 0;
  for (const guest of guests) {
    if (guest.stage === 'leaving' || guest.thinking) continue;
    if (GUESTS[guest.guest].habit !== 'twins') {
      if (guest.stage === 'waiting' && nextDrink(guest) === 'usucha') return -1;
      continue;
    }
    if (guest.stage === 'walking' || guest.stage === 'line') coming++;
    else seated++;
    if (guest.order.some((part) => part.item === 'usucha' && part.sent)) sent++;
    else if (nextDrink(guest) !== 'usucha') return -1;
  }
  if (!seated || seated + coming !== 2 || sent === 2) return -1;
  const ready = bowl.phase === 'whisk' && finished(bowl) && kindOf(bowl) === 'usucha';
  const full = trays.findIndex((tray) => tray?.item === 'usucha');
  if (full >= 0) return seated === 2 && (ready || sent === 1) ? full : -1;
  return ready && !sent ? trays.indexOf(null) : -1;
}

/** One small hand that shows what to do after a quiet moment, and leaves when the player acts. */
export class HandHint implements DayView {
  private readonly art: ArtSheet;
  private readonly space: Phaser.GameObjects.Container;
  private readonly hand: Phaser.GameObjects.Image;
  private readonly ring: Phaser.GameObjects.Image;
  private readonly learned = new Set<Lesson>();

  private peeling = false;
  private apples = 0;
  private repeat = false;
  private circle = false;
  private lesson: Lesson | null = null;
  private screen: Layout | null = null;
  private scale = 1;
  /** The table, tray or station the lesson points at. */
  private index = 0;
  private progress = 0;
  private parked = 0;
  private quiet = 0;
  private clock = 0;
  private shown = 0;

  constructor(scene: Phaser.Scene) {
    this.art = new ArtSheet(scene);
    this.art.add('hand', { left: -22, top: -5, right: 34, bottom: 64 }, drawHand);
    this.art.add('ring', box(24, 18), (pen) => {
      ellipse(pen, 0, 0, 21, 15);
      finish(pen, 'rgba(255, 252, 240, 0.35)', INK, 2.2);
    });
    this.ring = this.art.image('ring');
    this.hand = this.art.image('hand');
    this.space = scene.add.container(0, 0, [this.ring, this.hand]).setDepth(DEPTH.hint).setVisible(false);
  }

  layout(layout: Layout): void {
    this.screen = layout;
    this.scale = Math.max(0.85, layout.bowl.rx / BOWL_UNITS);
    this.art.paint(this.scale * layout.density);
    this.space.setScale(this.scale);
  }

  update(day: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    const { firstDelay, holdDelay, laterDelay, fadeSeconds, trayDelay } = TUNING.hint;
    const acted = this.playerActed(day.bowl);
    if (day.day === 2) {
      const count = day.trays.reduce((n, tray) => n + Number(!!tray), 0);
      if (count > 0) this.learned.add('park');
      if (count < this.parked) this.learned.add('release');
      this.parked = count;
    }
    const { peel } = day.bowl;
    if (peel && !this.peeling) {
      this.apples++;
      this.circle = this.apples === 1 || this.repeat;
      this.repeat = false;
    }
    this.peeling = !!peel;
    if (peel) {
      if (this.apples === 1 && peel.cut >= TUNING.applePeel.hint.breaks) this.repeat = true;
      if (day.bowl.mix?.held || peel.ribbon > 0) this.circle = false;
    }
    const lesson = this.lessonFor(day);
    if (lesson !== this.lesson) {
      // The action that ended a step belongs to that step, not to the new one.
      if (this.lesson) this.learned.add(this.lesson);
      this.lesson = lesson;
      this.quiet = 0;
      this.shown = 0;
    } else if (acted) {
      if (lesson) this.learned.add(lesson);
      this.quiet = 0;
    }
    this.quiet += dt;

    const tray = lesson === 'park' || lesson === 'release' || lesson === 'pair';
    const delay = lesson === 'mix-apple' || lesson === 'apple' ? firstDelay : tray ? trayDelay : lesson === 'hold' ? holdDelay : lesson && this.learned.has(lesson) ? laterDelay : firstDelay;
    const wanted = lesson !== null && this.quiet > delay;
    if (wanted && this.shown === 0) this.clock = 0;
    this.shown = clamp01(this.shown + (wanted ? dt : -dt) / fadeSeconds);
    this.space.setVisible(this.shown > 0).setAlpha(this.shown);
    if (this.shown === 0 || !lesson || !this.screen) return;
    this.clock += dt;
    this.point(lesson, this.screen, day);
    this.animate(lesson, day.bowl.mix?.progress ?? 0);
    if (lesson === 'mix-apple' && this.clock >= TUNING.applePeel.hint.seconds) this.circle = false;
    if (tray && this.clock >= TUNING.hint.tapLoop) this.learned.add(lesson);
  }

  destroy(): void {
    this.space.destroy();
    this.art.destroy();
  }

  private playerActed({ powder, water, whisking, milk, ice, fizz, berries, honey, roast, ube, sugar, sesame, lemon, chestnut, cheese, mix }: GameSnapshot): boolean {
    const progress = (mix?.progress ?? 0) + powder + water + milk + ice + Number(fizz) + berries + Number(honey) + Number(roast) + Number(ube) + Number(sugar) + Number(sesame) + Number(lemon) + Number(chestnut) + Number(cheese);
    const acted = whisking || progress > this.progress;
    this.progress = progress;
    return acted;
  }

  /** What the player could do next, or null when there is nothing to teach. New things come before known ones. */
  private lessonFor(day: DaySnapshot): Lesson | null {
    const { screen, bowl, guests, tables, trays, cake, kitten, target, upgrades } = day;
    if (screen !== 'service' || day.recipe || lastGuest(day) !== undefined) return null;
    if (bowl.peel) return this.circle ? 'mix-apple' : null;
    if (bowl.easyToppings && bowl.mix && canSwipe(bowl.mix.what)) return 'swipe';
    if (bowl.mix?.what === 'chestnut' && drawingWish(day)) return null;
    if (kitten?.stage === 'sneak' && !this.learned.has('kitten')) return 'kitten';
    if (bowl.mix) return MIX_HINT[bowl.mix.what];
    if (day.pair && !bowl.whisking && !bowl.pouringMilk && !this.learned.has('pair')) return 'pair';
    if (forPlant(day)) return 'out';
    const twin = twinTray(day);
    if (twin >= 0) {
      const lesson = trays[twin] ? 'release' : 'park';
      if (!this.learned.has(lesson)) return this.at(lesson, twin);
    }
    const dirty = tables.findIndex((table) => table.state === 'dirty');
    if (dirty >= 0 && !upgrades.kitty && (!this.learned.has('clear') || guests.some((guest) => guest.stage === 'line'))) return this.at('clear', dirty);
    const asks = (item: ItemId) => guests.some((guest) => guest.stage === 'waiting' && !guest.thinking && guest.order.some((part) => part.item === item && !part.sent));
    for (const [id, item] of COOKS) {
      const slots = day[id];
      if (!slots || !asks(item)) continue;
      if (slots.some(({ stage }) => stage === 'golden')) return `take-${id}`;
      // Kiku puts one on by herself once she has learned it.
      const alone = upgrades.kiku + upgrades.kikuSkill >= TUNING.staff.bakesFrom && upgrades.kiku > 0;
      if (!alone && slots.every(({ stage }) => stage === 'empty')) return `start-${id}`;
    }
    if (cake && asks(cake.item)) {
      if (cake.slices > 0) return 'cake';
      if ((!this.apples || this.repeat) && !cake.progress && SPECIALS[day.stop]?.made === 'peel') return this.at('apple', day.stations.indexOf('apple'));
    }
    const station = neededStation(day);
    if (station === 'roast') return this.at(station, day.stations.indexOf(station));
    if (bowl.phase === 'pour' && pourMatters(day)) return 'hold';
    if (bowl.phase === 'served' || (!day.tasting && ((bowl.phase === 'sift' && upgrades.soba) || (bowl.phase === 'pour' && upgrades.sumi)))) return null;
    if (station === 'sifter' || station === 'kettle') return this.at(station, day.stations.indexOf(station));
    if (station === 'cheese') return this.at(station, day.stations.indexOf(station));
    if (bowl.phase === 'milk' && !bowl.chestnut && !bowl.cheese) {
      const missing = nextTaste(nextDrink(guests.find(guest => guest.table === target)), bowl);
      if (missing === 'iced') return this.at('ice', day.stations.indexOf('ice'));
      if (bowl.milk < TUNING.art.least) return 'pour';
    }
    if (bowl.foamStage < TUNING.serve.done) return 'whisk';
    if (station) return this.at(station, day.stations.indexOf(station));
    if (!finished(bowl)) return null;
    if (target >= 0 && (day.tasting || wantedNow(day))) return 'paw';
    // Nobody to give it to yet: a tray keeps it warm.
    const tray = trays.indexOf(null);
    return tray >= 0 && (target < 0 ? guests.length > 0 : queueWants(day)) ? this.at('tray', tray) : null;
  }

  private at(lesson: Lesson, index: number): Lesson {
    this.index = index;
    return lesson;
  }

  private point(lesson: Lesson, screen: Layout, day: DaySnapshot): void {
    const { tables, trays, stations } = day;
    const { index, space } = this;
    const food = (id: FoodId) => {
      const { x, y } = foodPlace(screen, id, foodsOf(day), day.goal.feat === 'pair');
      space.setPosition(x, y);
    };
    switch (lesson) {
      case 'clear': {
        const { x, y } = guestPlace(screen, index, tables.length);
        return void space.setPosition(x, y + 8);
      }
      case 'whisk':
      case 'pour':
      case 'hold':
      case 'swipe':
      case 'mix-apple':
      case 'mix-honey':
      case 'mix-ube':
      case 'mix-soda':
      case 'mix-berry':
      case 'mix-sugar':
      case 'mix-sesame':
      case 'mix-spring':
      case 'mix-cheese':
      case 'mix-chestnut':
      case 'mix-lemon':
        return void space.setPosition(screen.bowl.x, screen.bowl.y);
      case 'paw':
        return void space.setPosition(pawPlace(screen).x, pawPlace(screen).y);
      case 'pair': {
        const { x, y } = pairPlace(screen);
        return void space.setPosition(x, y);
      }
      case 'out':
        return void space.setPosition(plantPlace(screen).x, plantPlace(screen).y);
      case 'start-grill':
      case 'take-grill':
        return food('grill');
      case 'start-iron':
      case 'take-iron':
        return food('iron');
      case 'cake':
        return food('cake');
      case 'kitten': {
        const { x, y, height } = kittenPlace(screen, foodsOf(day), day.goal.feat === 'pair');
        return void space.setPosition(x, y - height * 0.45);
      }
      case 'park':
      case 'release':
      case 'tray': {
        const { x, y } = trayPlace(screen, index, trays.length, day.goal.feat === 'pair');
        return void space.setPosition(x, y);
      }
      default: {
        const { x, y } = stationPlace(screen, stations.indexOf(lesson as StationId), stations.length);
        // The hand hangs below the finger, so it points at the upper part of a low button.
        space.setPosition(x, y - 6);
      }
    }
  }

  private animate(lesson: Lesson, progress: number): void {
    const { tapLoop, holdLoop, zigzagLoop } = TUNING.hint;
    if (lesson === 'swipe') {
      const t = (this.clock / holdLoop) % 1;
      const span = this.screen!.bowl.rx * TUNING.mix.swipe.hintSpan / this.scale;
      const press = Math.min(smooth(t / 0.12), 1 - smooth((t - 0.74) / 0.16));
      this.hand.setAlpha(press);
      this.press(lerp(-span, span, smooth((t - 0.12) / 0.62)), 0, press, press, 0.8);
      return;
    }
    this.hand.setAlpha(1);
    if (lesson === 'kettle' || lesson === 'hold') {
      const t = (this.clock / holdLoop) % 1;
      const press = Math.min(smooth(t / 0.12), 1 - smooth((t - 0.85) / 0.12));
      this.press(0, 0, press, press, 0.7 + t * 0.9);
    } else if (lesson === 'mix-spring') {
      const { shoots } = TUNING.mix.spring;
      const { foot, tip } = shoots[Math.round(progress * shoots.length)]!;
      const t = (this.clock / holdLoop) % 1;
      const { rx, ry } = this.screen!.bowl;
      this.press(lerp(foot.x, tip.x, t) * rx / this.scale, lerp(foot.y, tip.y, t) * ry / this.scale, 1, 1 - t, t);
    } else if (lesson === 'mix-ube') {
      const t = (this.clock / holdLoop) % 1;
      const press = Math.min(smooth(t / 0.12), 1 - smooth((t - 0.85) / 0.12));
      this.press(0, 0, press, press, 0.7 + t * 0.9);
    } else if (lesson === 'mix-apple') {
      const { ring, y, hint } = TUNING.applePeel;
      const angle = peelEdge(clamp01(this.clock / hint.seconds));
      const unit = this.screen!.bowl.rx / BOWL_UNITS / this.scale;
      this.press(Math.cos(angle) * ring.radius * unit, (y + Math.sin(angle) * ring.radius) * unit, 1, 0, 1);
    } else if (lesson === 'mix-honey') {
      const t = this.clock / (zigzagLoop * 1.3);
      this.press(Math.cos(t * Math.PI * 2) * 44, Math.sin(t * Math.PI * 2) * 28, 1, 0, 1);
    } else if (lesson === 'mix-lemon') {
      this.press(Math.cos((this.clock / zigzagLoop) * Math.PI * 2) * 48, 0, 1, 0, 1);
    } else if (lesson === 'mix-soda') {
      this.press(0, Math.cos((this.clock / zigzagLoop) * Math.PI * 2) * 32, 1, 0, 1);
    } else if (lesson === 'mix-cheese') {
      const { seconds, across, high } = TUNING.mix.cheese.hint;
      const turn = this.clock * Math.PI * 2 / seconds;
      this.press(-across * Math.cos(turn), -high * Math.cos(turn / 2), 1, 0, 1);
    } else if (lesson === 'mix-chestnut') {
      const { seconds, across, high, waves } = TUNING.hint.piping;
      const t = -Math.cos(this.clock * Math.PI * 2 / seconds);
      this.press(across * t, high * Math.sin(t * Math.PI * waves), 1, 0, 1);
    } else if (lesson === 'mix-sugar') {
      // One stripe after the other, each with a touch of its own.
      const t = (this.clock / tapLoop) % 1;
      const press = Math.min(smooth(t / 0.15), 1 - smooth((t - 0.75) / 0.2));
      this.press((Math.floor(this.clock / tapLoop) % 3 - 1) * 34, lerp(-30, 30, smooth(t / 0.8)), press, 0, 1);
    } else if (lesson === 'mix-sesame') {
      // From seed to seed.
      const { seeds } = TUNING.mix.sesame;
      const t = (this.clock / tapLoop) * 1.6;
      const [from, to] = [seeds[Math.floor(t) % seeds.length]!, seeds[(Math.floor(t) + 1) % seeds.length]!];
      const way = smooth(t % 1);
      this.press(lerp(from.x, to.x, way) * 72, lerp(from.y, to.y, way) * 44, 1, 0, 1);
    } else if (lesson === 'whisk') {
      // Side to side, drifting slowly up and down.
      const t = this.clock / zigzagLoop;
      this.press(Math.cos(t * Math.PI * 2) * 44, 6 + Math.sin(t * Math.PI * 0.5) * 18, 1, 0, 1);
    } else if (lesson === 'pour') {
      // A slow curl.
      const t = this.clock / holdLoop;
      this.press(Math.cos(t * Math.PI * 2) * 34, Math.sin(t * Math.PI * 2) * 20, 1, 0, 1);
    } else {
      const t = (this.clock / tapLoop) % 1;
      const press = t < 0.25 ? smooth(t / 0.25) : 1 - smooth((t - 0.35) / 0.25);
      this.press(0, 0, press, t < 0.25 ? 0 : 1 - clamp01((t - 0.25) / 0.45), 1 + t * 0.5);
    }
  }

  private press(x: number, y: number, down: number, ringAlpha: number, ringSize: number): void {
    const { unit } = this.art;
    this.hand.setPosition(x, y + lerp(-14, 0, down)).setScale(unit * lerp(1.08, 1, down));
    this.ring.setPosition(x, y).setAlpha(ringAlpha).setScale(unit * ringSize);
  }
}

/** A pointing hand. The fingertip is at (0,0). */
function drawHand(pen: Pen): void {
  const shape = () => {
    pen.beginPath();
    pen.moveTo(-6, 6);
    pen.bezierCurveTo(-6, -3, 6, -3, 6, 6);
    pen.lineTo(7, 24);
    pen.bezierCurveTo(12, 19, 16, 21, 17, 26);
    pen.bezierCurveTo(22, 22, 26, 25, 26, 31);
    pen.bezierCurveTo(31, 30, 32, 40, 29, 48);
    pen.quadraticCurveTo(26, 60, 12, 61);
    pen.quadraticCurveTo(-2, 61, -8, 49);
    pen.lineTo(-18, 36);
    pen.bezierCurveTo(-20, 29, -12, 27, -6, 34);
    pen.closePath();
  };
  shape();
  finish(pen, '#fffaf0', INK, 2.8);
  line(pen, [17, 28, 17, 36], PAINT.creamShade, 2.2);
  line(pen, [7, 26, 7, 36], PAINT.creamShade, 2.2);
}
