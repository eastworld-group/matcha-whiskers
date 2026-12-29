import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { type Layout, spotPlace, walkerHeight } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { follow } from './motion';
import { INK } from './palette';
import { blink, fit, picture, served, swap } from './pictures';
import { SoftCat } from './SoftCat';
import { floorDepth, type DayView } from './View';

const { chasen: motion } = TUNING;
/** The tray in his paws, as shares of the picture from its bottom middle. */
const TRAY = { x: 0.29, y: 0.425, lower: 0.03 };
/** The root of his tail, in pixels of the picture from its bottom middle. */
const TAIL = { x: -133, y: -160 };
const PUFFS = 5;
const STEPS: readonly ArtName[] = ['chasen-walk-1', 'chasen-walk-3', 'chasen-walk-2', 'chasen-walk-4'];

/** Chasen the waiter: he steps, bobs and leans, and the cups on his tray trail a little behind. */
export class WaiterView implements DayView {
  private readonly art: ArtSheet;
  private readonly cat: SoftCat;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly tail: Phaser.GameObjects.Image;
  private readonly dust: readonly Phaser.GameObjects.Image[];
  private readonly ages: number[] = Array.from({ length: PUFFS }, () => 1);
  private puff = 0;
  private foot = 0;
  private wag = 0;
  private readonly cups: readonly Phaser.GameObjects.Image[];
  private readonly offs: (() => void)[];
  private place!: Layout;
  private clock = 0;
  private lean = 0;
  private turn = 1;
  private trail = 0;
  private nod = 0;
  private give = 0;
  private quiet = 0;
  /** Seconds since he stopped walking, and seconds of joy left. */
  private still = Infinity;
  private joy = 0;

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>) {
    this.art = new ArtSheet(scene).add('shadow', box(52, 12), (pen) => {
      pen.globalAlpha = 0.16;
      ellipse(pen, 0, 0, 44, 9);
      finish(pen, INK, null);
      pen.globalAlpha = 1;
    });
    this.art.add('dust', box(9), (pen) => {
      ellipse(pen, 0, 0, 8, 7);
      finish(pen, '#fff6e6', null);
    });
    this.shadow = this.art.image('shadow');
    this.dust = Array.from({ length: PUFFS }, () => this.art.image('dust').setVisible(false));
    this.tail = picture(scene, 'chasen-tail-up');
    this.cat = new SoftCat(scene, 'chasen-stand', 0.3);
    this.cups = [picture(scene, 'usucha'), picture(scene, 'usucha')];
    this.offs = [bus.on('pickedUp', () => (this.nod = 1)), bus.on('guestServed', () => (this.give = motion.giveSeconds)), bus.on('heart', () => (this.joy = motion.joySeconds))];
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.art.paint(layout.density);
  }

  update({ waiter, party, tables, upgrades }: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    this.clock += dt;
    const { cat } = this;
    const { mesh, pose } = cat;
    const tall = walkerHeight(this.place, waiter.v, tables.length, true);
    const { x, y } = spotPlace(this.place, waiter);
    const { walking, carrying } = waiter;
    const busy = walking || carrying.length > 0;
    const dancing = party > 0 && !busy;
    this.quiet = busy || dancing || this.give > 0 ? 0 : this.quiet + dt;
    const act = this.act();
    const looks = Math.floor(this.clock / motion.lookSeconds) % 2 ? 1 : -1;
    const goal = busy || this.give > 0 ? waiter.facing : dancing || act === 'chasen-yawn' ? 0 : act ? Math.sign(this.turn) || 1 : looks;
    const most = (dt / motion.turnSeconds) * 2;
    this.turn += Math.max(-most, Math.min(most, goal - this.turn));
    const step = this.clock / motion.stepSeconds;
    cat.show(this.frame(walking, dancing, act, Math.floor(step)));

    this.give = Math.max(0, this.give - dt);
    this.joy = Math.max(0, this.joy - dt);
    // He comes to a stop like something soft: down a little, up again, still.
    this.still = walking ? 0 : this.still + dt;
    const stop = Math.min(1, this.still / motion.stopSeconds);
    const sink = walking ? 0 : Math.sin(stop * Math.PI * 2) * (1 - stop) * motion.stop;
    const glad = this.joy > 0 && !walking ? Math.abs(Math.sin((this.joy / motion.joySeconds) * Math.PI * 2)) * motion.joy : 0;
    this.nod = Math.max(0, this.nod - dt / motion.nodSeconds);
    const breath = Math.sin((this.clock / motion.breathSeconds) * Math.PI * 2) * motion.breath;
    const nod = Math.sin(this.nod * Math.PI) * motion.nod;
    const dance = dancing ? Math.abs(Math.sin(this.clock * motion.danceSpeed)) * motion.dance : 0;
    // Two bobs for four steps: he is highest when a leg passes by.
    const bob = walking ? Math.abs(Math.sin((step * Math.PI) / 2)) * motion.bob * (carrying.length ? motion.careful : 1) : dance + glad;
    const rock = Math.sin((this.clock / motion.rockSeconds) * Math.PI * 2);
    this.lean = follow(this.lean, walking ? motion.lean : rock * motion.rock, motion.leanLag, dt);
    const side = this.turn < 0 ? -1 : 1;
    pose.sway = this.lean + (dancing ? Math.sin(this.clock * motion.danceSpeed) * motion.dance : 0);
    pose.tilt = act ? Math.sin(this.clock * motion.actBeat) * motion.headTilt * 0.6 : walking ? 0 : Math.sin((this.clock / motion.rockSeconds) * Math.PI) * motion.headTilt;
    pose.look = act || walking ? 0 : rock * motion.look;
    pose.nod = act === 'chasen-wash' ? Math.sin(this.clock * motion.actBeat) : 0;
    pose.breath = breath;
    // Ears follow his steps, half a beat late.
    pose.ear = walking ? Math.sin(step * Math.PI - 0.9) * motion.ear : -glad * 2;

    const depth = floorDepth(waiter.v, 2);
    const scale = tall / cat.height;
    mesh.setPosition(x, y - bob * tall).setDepth(depth).setScale(scale * side * (1 + nod + sink), scale * (1 - nod - sink));
    cat.settle(dt);
    this.showTail(busy || party > 0, dt);
    this.showDust(walking, Math.floor(step / 2), tall, dt);
    this.shadow.setPosition(x, y).setScale((tall / 110) * this.art.unit).setDepth(depth - 0.001);

    this.trail = follow(this.trail, bob, motion.cupLag, dt);
    const front = 1 - Math.abs(this.turn);
    this.cups.forEach((cup, i) => {
      const parcel = carrying[i];
      cup.setVisible(!!parcel);
      if (!parcel) return;
      const dango = parcel.item === 'dango';
      swap(cup, served(parcel.item, upgrades));
      const width = tall * (cat.width / cat.height);
      const beside = carrying.length > 1 ? (i === 0 ? -0.09 : 0.1) : 0;
      const sway = pose.sway * TRAY.y * TRAY.y * tall * side;
      cup.setPosition(x + (TRAY.x * this.turn + beside) * width + sway, y - (TRAY.y - front * TRAY.lower + this.trail) * tall - (dango ? tall * 0.05 : 0));
      cup.setRotation(dango ? 1.3 : -this.lean * side).setDepth(depth + 0.001 * (i + 1));
      cup.setScale(fit(cup, tall * (dango ? 1 : 0.27), tall * (dango ? 0.34 : 0.25)));
    });
  }

  /** What he does when nobody needs him. */
  private act(): ArtName | null {
    const { actEvery, actSeconds } = motion;
    const turn = this.quiet / actEvery;
    if (turn < 1 || (turn % 1) * actEvery > actSeconds) return null;
    return Math.floor(turn) % 2 ? 'chasen-wash' : 'chasen-yawn';
  }

  /** The drawing for this moment. Turning always passes through the ones in between. */
  private frame(walking: boolean, dancing: boolean, act: ArtName | null, step: number): ArtName {
    const side = Math.abs(this.turn);
    if (side < 0.34) return dancing ? (Math.sin(this.clock * motion.danceSpeed * 0.5) > 0 ? 'chasen-cheer' : 'chasen-front') : act === 'chasen-yawn' ? act : 'chasen-front';
    if (side < 0.8) return 'chasen-turn';
    if (this.give > 0 && !walking) return 'chasen-give';
    if (walking) return STEPS[step % STEPS.length]!;
    return act === 'chasen-wash' ? act : blink('chasen-stand', this.clock, 0.4);
  }

  /** Hangs the tail on his back and wags it from the root. */
  private showTail(busy: boolean, dt: number): void {
    const { mesh, pose } = this.cat;
    const { tail } = this;
    this.wag += (dt / (busy ? motion.tailBusySeconds : motion.tailSeconds)) * Math.PI * 2;
    const side = Math.sign(mesh.scaleX);
    // Seen from the front it comes out from behind his back.
    const x = TAIL.x * Math.abs(mesh.scaleX) * (this.turn || 0.01);
    tail.setPosition(mesh.x + x, mesh.y + TAIL.y * mesh.scaleY).setScale(mesh.scaleX, mesh.scaleY).setDepth(mesh.depth - 0.0005);
    tail.setRotation((pose.sway + Math.sin(this.wag) * (busy ? motion.tailBusy : motion.tail)) * side);
  }

  /** Every step leaves one small puff. */
  private showDust(walking: boolean, step: number, tall: number, dt: number): void {
    if (walking && step !== this.foot) {
      this.foot = step;
      this.puff = (this.puff + 1) % PUFFS;
      this.ages[this.puff] = 0;
      this.dust[this.puff]!.setPosition(this.shadow.x, this.shadow.y).setDepth(this.shadow.depth);
    }
    for (let i = 0; i < PUFFS; i++) {
      const image = this.dust[i]!;
      const age = (this.ages[i] = Math.min(1, this.ages[i]! + dt / motion.dustSeconds));
      image.setVisible(age < 1).setAlpha((1 - age) * 0.8).setScale((tall / 130) * this.art.unit * (0.5 + age));
      image.y -= dt * tall * 0.12;
    }
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.cat.destroy();
    for (const image of [this.tail, this.shadow, ...this.dust, ...this.cups]) image.destroy();
    this.art.destroy();
  }
}
