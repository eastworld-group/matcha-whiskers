import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { tableSpot } from '../config/floor';
import { type Layout, walkerHeight } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { Drawings } from './drawing';
import { CALM, follow, lerp, smooth } from './motion';
import { bowAt, farewellAge, farewellTurn, lastGuest } from './moments';
import { INK } from './palette';
import { blink, fit, picture } from './pictures';
import { onGrid } from './soft';
import { SoftCat } from './SoftCat';
import { DEPTH, floorDepth, type DayView } from './View';

const { chasen: motion } = TUNING;
const { farewell } = motion;
/** The tray in his paws, as shares of the picture from its bottom middle. */
const TRAY = { x: 0.29, y: 0.425 };
// The tray itself changes drawing during a turn. These are centres on its top surface.
const SIDE = [383, 295] as const;
const TURN = [333, 315] as const;
const FRONT = [245, 327] as const;
const GIVE = [361, 326] as const;
const TRAY_BOX = box(24, 6);
/** The root of his tail, in pixels of the picture from its bottom middle. */
const TAIL = { x: -133, y: -160 };
const PUFFS = 5;
const STEPS: readonly ArtName[] = ['chasen-walk-1', 'chasen-walk-3', 'chasen-walk-2', 'chasen-walk-4'];

/** All three heads share the standing canvas. Below the chin, mirror the free
 * mitten from the yawn instead of showing a second tray during the bow. */
const HEADS = ['chasen-front', 'chasen-stand', 'chasen-stand-blink'] as const;
function emptyPaws(scene: Phaser.Scene, head: typeof HEADS[number]): void {
  const face = scene.textures.get(head).getSourceImage() as HTMLImageElement;
  const body = scene.textures.get('chasen-yawn').getSourceImage() as HTMLImageElement;
  const { width, height } = face;
  const chin = 270;
  const middle = 238;
  const texture = scene.textures.createCanvas(`empty-${head}`, width, height)!;
  const pen = texture.context;
  pen.drawImage(face, 0, 0, width, chin, 0, 0, width, chin);
  pen.save();
  for (let i = 0; i < 2; i++) {
    pen.drawImage(body, 0, chin, middle, height - chin, 0, chin, middle, height - chin);
    pen.translate(middle * 2, 0);
    pen.scale(-1, 1);
  }
  pen.restore();
  texture.refresh();
}

/** Chasen the waiter: he steps, bobs and leans, and the cups on his tray trail a little behind. */
export class WaiterView implements DayView {
  private readonly art: ArtSheet;
  private readonly cat: SoftCat;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly tail: Phaser.GameObjects.Image;
  private readonly tray: Phaser.GameObjects.Image;
  private lower = 0;
  private facing = 1;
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

  constructor(private readonly scene: Phaser.Scene, bus: EventBus<GameEvents>, private readonly drawings = new Drawings(scene)) {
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
    for (const head of HEADS) emptyPaws(scene, head);
    this.art.add('tray', TRAY_BOX, pen => {
      ellipse(pen, 0, 0, 22, 5);
      finish(pen, '#57517c', INK, 1.4);
      ellipse(pen, 0, 1, 20, 2);
      finish(pen, '#474163', INK, 0.8);
    });
    this.tray = this.art.image('tray').setVisible(false);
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

  update(day: DaySnapshot, dtMs: number): void {
    const { waiter, party, tables, upgrades } = day;
    const dt = day.paused || day.home || day.recipe ? 0 : dtMs / 1000;
    this.clock += dt;
    const { cat } = this;
    const { mesh, pose } = cat;
    const { view } = this.place;
    const x = view.x + waiter.u * view.w;
    const { walking, carrying } = waiter;
    const busy = walking || carrying.length > 0;
    const last = lastGuest(day);
    // Finish the ordinary walk back to the sill, even after a window delivery.
    const closing = !busy && this.give <= 0 && (last !== undefined || (day.ending && this.lower === 1));
    // Step back out of the counter lane during the final handoff, before setting down the tray.
    const back = closing || last !== undefined ? smooth(1 - this.give / motion.giveSeconds) : 0;
    const v = lerp(waiter.v, 1 - farewell.footGap, back);
    const y = view.y + v * view.h;
    const height = walkerHeight(this.place, v, tables.length, true);
    const tall = lerp(height, Math.min(height, view.h * farewell.height), back);
    const bow = closing ? bowAt(farewellAge(last)) : 0;
    const turn = closing ? farewellTurn(last ?? null, waiter.u, tables.length) : 0;
    if (closing) this.facing = turn > 0 ? 1 : -1;
    this.lower = !closing ? 0 : last?.stage === 'eating' ? Math.min(1, this.lower + dt / farewell.lower) : 1;
    const dancing = party > 0 && !busy && !closing;
    this.quiet = busy || dancing || closing || this.give > 0 ? 0 : this.quiet + dt;
    const act = this.act();
    const looks = Math.floor(this.clock / motion.lookSeconds) % 2 ? 1 : -1;
    const idle = dancing || act === 'chasen-yawn' ? 0 : act ? Math.sign(this.turn) || 1 : looks;
    const goal = closing ? (this.lower < 1 ? 0 : this.facing) : busy || this.give > 0 ? waiter.facing : idle;
    const most = (dt / (closing ? farewell.turn : motion.turnSeconds)) * 2;
    if (closing && last?.stage !== 'eating') this.turn = turn;
    else this.turn += Math.max(-most, Math.min(most, goal - this.turn));
    const step = this.clock / motion.stepSeconds;
    const frame = closing ? 'chasen-stand' : this.frame(walking, dancing, act, Math.floor(step));
    cat.show(frame);
    // SoftCat keeps the standing grid. Only the paint on it changes.
    let texture: string = frame;
    if (closing) {
      const face = Math.abs(this.turn) < 0.5 ? 'chasen-front' : bow > farewell.closeEyes ? 'chasen-stand-blink' : blink('chasen-stand', this.clock, 0.4);
      texture = `empty-${face}`;
    }
    if (mesh.texture.key !== texture) mesh.setTexture(texture);

    this.give = Math.max(0, this.give - dt);
    this.joy = Math.max(0, this.joy - dt);
    // He comes to a stop like something soft: down a little, up again, still.
    this.still = walking ? 0 : this.still + dt;
    const stop = Math.min(1, this.still / motion.stopSeconds);
    const sink = walking ? 0 : Math.sin(stop * Math.PI * 2) * (1 - stop) * motion.stop;
    const glad = this.joy > 0 && !walking && !closing ? Math.abs(Math.sin((this.joy / motion.joySeconds) * Math.PI * 2)) * motion.joy : 0;
    this.nod = Math.max(0, this.nod - dt / motion.nodSeconds);
    const breath = Math.sin((this.clock / motion.breathSeconds) * Math.PI * 2) * motion.breath;
    const nod = Math.sin(this.nod * Math.PI) * motion.nod;
    const dance = dancing ? Math.abs(Math.sin(this.clock * motion.danceSpeed)) * motion.dance : 0;
    // Two bobs for four steps: he is highest when a leg passes by.
    const bob = walking ? Math.abs(Math.sin((step * Math.PI) / 2)) * motion.bob * (carrying.length ? motion.careful : 1) : dance + glad;
    const rock = Math.sin((this.clock / motion.rockSeconds) * Math.PI * 2);
    this.lean = follow(this.lean, walking ? motion.lean : rock * motion.rock, motion.leanLag, dt);
    const side = Math.sign(this.turn) || (closing ? this.facing : 1);
    pose.sway = this.lean + (dancing ? Math.sin(this.clock * motion.danceSpeed) * motion.dance : 0);
    pose.tilt = act ? Math.sin(this.clock * motion.actBeat) * motion.headTilt * 0.6 : walking ? 0 : Math.sin((this.clock / motion.rockSeconds) * Math.PI) * motion.headTilt;
    pose.look = act || walking ? 0 : rock * motion.look;
    pose.nod = act === 'chasen-wash' ? Math.sin(this.clock * motion.actBeat) : 0;
    pose.breath = breath;
    // Ears follow his steps, half a beat late.
    pose.ear = walking ? Math.sin(step * Math.PI - 0.9) * motion.ear : -glad * 2;
    if (closing) {
      const lean = bow * Math.abs(this.turn);
      pose.sway = lean * farewell.lean * (mesh.vertices ? 1 : side);
      pose.tilt = lean * farewell.tilt;
      pose.nod = bow * farewell.dip;
      pose.look = motion.look * Math.abs(this.turn);
    }

    // Even at five tables his bow and tail must pass behind any uncollected coins.
    const depth = closing || last !== undefined ? floorDepth(tableSpot(0, tables.length).v, -2) : floorDepth(waiter.v, 2);
    const scale = tall / cat.height;
    mesh.setPosition(x, y - bob * tall).setDepth(depth).setScale(scale * side * (1 + nod + sink), scale * (1 - nod - sink - bow * farewell.lowerBody));
    this.tray.setVisible(closing);
    if (closing) {
      // Clear his apron sideways first. Keep the tray opposite the exit, unless
      // the helper sits there. It stays put as he turns through the bow.
      const across = smooth(this.lower / farewell.slide);
      const down = smooth((this.lower - farewell.slide) / (1 - farewell.slide));
      const beside = tall * farewell.beside * (upgrades.kitty ? -1 : 1);
      const rest = this.place.kitchenY - view.h * farewell.trayGap - tall * TRAY_BOX.bottom / 100;
      this.tray.setScale(tall / 100 * this.art.unit).setDepth(down ? DEPTH.terrace : depth + 0.001)
        .setPosition(x + lerp(TRAY.x * this.turn * cat.width * scale, beside, across),
          lerp(y - tall * TRAY.y, rest, down));
    }
    cat.settle(dt);
    this.showTail(busy || dancing, dt);
    this.showDust(walking, Math.floor(step / 2), tall, dt);
    this.shadow.setPosition(x, y).setScale((tall / 110) * this.art.unit).setDepth(depth - 0.001);

    this.trail = follow(this.trail, bob, motion.cupLag, dt);
    const tray = frame === 'chasen-front' ? FRONT : frame === 'chasen-turn' ? TURN : frame === 'chasen-give' ? GIVE : SIDE;
    const u = tray[0] / cat.width;
    const vTop = tray[1] / cat.height;
    const rotation = mesh.rotation || 0;
    const cos = Math.cos(rotation), sin = Math.sin(rotation);
    for (let i = 0; i < this.cups.length; i++) {
      const cup = this.cups[i]!;
      const parcel = carrying[i];
      cup.setVisible(!!parcel);
      if (!parcel) continue;
      const dango = parcel.item === 'dango';
      this.drawings.showParcel(cup, parcel, upgrades);
      const offset = carrying.length === 1 ? 0 : i === 0 ? -0.09 : 0.1;
      // Follow the tray through a step, a nod and both turn frames. Only the
      // contents rock. The cup's foot stays in contact with the painted tray.
      const across = u + offset * side;
      const px = (mesh.vertices ? onGrid(mesh.vertices, across, vTop, 0) : (across - 0.5) * cat.width) * mesh.scaleX;
      const py = (mesh.vertices ? onGrid(mesh.vertices, across, vTop, 1) : (vTop - 1) * cat.height) * mesh.scaleY;
      cup.setPosition(mesh.x + px * cos - py * sin, mesh.y + px * sin + py * cos - (dango ? tall * 0.05 : 0));
      const rock = CALM ? 0 : (bob - this.trail - this.lean) * side;
      cup.setRotation(dango ? 1.3 : rock).setDepth(depth + 0.001 * (i + 1));
      cup.setScale(fit(cup, tall * (dango ? 1 : 0.27), tall * (dango ? 0.34 : 0.25)));
    }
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
    tail.setRotation(CALM ? 0 : (pose.sway + Math.sin(this.wag) * (busy ? motion.tailBusy : motion.tail)) * side);
  }

  /** Every step leaves one small puff. */
  private showDust(walking: boolean, step: number, tall: number, dt: number): void {
    if (!CALM && walking && step !== this.foot) {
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
    this.tray.destroy();
    for (const head of HEADS) this.scene.textures.remove(`empty-${head}`);
    for (const image of [this.tail, this.shadow, ...this.dust, ...this.cups]) image.destroy();
    this.art.destroy();
  }
}
