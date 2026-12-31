import type * as Phaser from 'phaser';
import type { Box, Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { ActId, ActSnapshot, BowlPoint } from '../shared/types';
import { CALM, clamp01, mixColour, smooth } from './motion';
import { COLOUR } from './palette';
import { picture } from './pictures';
import type { StoryPlace } from './storyLayout';
import { label } from './text';

const { act } = TUNING;
const TAU = 2 * Math.PI;
const FRAME = { w: 300, h: 250 };
const PAIR = [{ x: -71, y: 20, r: 60 }, { x: 71, y: 20, r: 60 }];
const SINGLE = [{ x: 0, y: 13, r: 91 }];
const vessels = (what: ActId) => what === 'whisk' ? SINGLE : PAIR;
type Pen = Phaser.GameObjects.Graphics;

/** Includes the full rise, the tip of the whisk, both touch circles and the little reply. */
export function actPlace({ stage, mute, pause }: Layout, { box, skip }: StoryPlace): Box {
  const top = Math.max(skip.y + skip.h / 2, pause.y + pause.h / 2, mute.y + mute.h / 2);
  const room = stage.y + stage.h - top;
  const scale = Math.min(box.w / FRAME.w, room / (FRAME.h + act.lift));
  return { x: box.x, y: top + room / 2, w: FRAME.w * scale, h: (FRAME.h + act.lift) * scale };
}

/** The same coordinates for the ring and the finger, even on the way up. */
export function actPoint(state: ActSnapshot, x: number, y: number, out: { x: number; y: number }): BowlPoint {
  const cup = vessels(state.what)[state.piece]!;
  out.x = (x - cup.x) / cup.r;
  out.y = (y - cup.y) / cup.r;
  return out;
}

/** A low wooden tray in the quiet half of the picture. All drawing objects are reused. */
export class ActView {
  readonly space: Phaser.GameObjects.Container;
  private readonly tray: Pen;
  private readonly paint: Pen;
  private readonly front: Pen;
  private readonly bowls: Phaser.GameObjects.Image[];
  private readonly whisk: Phaser.GameObjects.Image;
  private readonly kettle: Phaser.GameObjects.Image;
  private readonly reply: Phaser.GameObjects.Text;
  private readonly finger = { x: 0, y: 0 };
  private age = 0;
  private centre = 0;
  private showing: ActSnapshot | null = null;

  constructor(scene: Phaser.Scene) {
    this.tray = scene.add.graphics();
    this.kettle = picture(scene, 'kettle-1');
    this.bowls = [picture(scene, 'usucha'), picture(scene, 'usucha')];
    this.paint = scene.add.graphics();
    this.whisk = picture(scene, 'whisk-1');
    this.front = scene.add.graphics();
    this.reply = label(scene, 19).setText('Mrrp').setPosition(0, -103);
    this.space = scene.add.container(0, 0, [this.tray, this.kettle, ...this.bowls, this.paint, this.whisk, this.front, this.reply]).setVisible(false);
  }

  layout(layout: Layout, spread: StoryPlace): void {
    const { x, y, w } = actPlace(layout, spread);
    this.centre = y;
    this.space.setPosition(x, y).setScale(w / FRAME.w);
    this.reply.setResolution(layout.density * this.space.scaleX);
  }

  point(state: ActSnapshot, x: number, y: number): BowlPoint | null {
    const { space } = this;
    if (state !== this.showing || state.done) return null;
    return actPoint(state, (x - space.x) / space.scaleX, (y - space.y) / space.scaleY, this.finger);
  }

  hide(): void {
    this.space.setVisible(false);
    this.showing = null;
  }

  update(state: ActSnapshot, quiet: boolean, dt: number, layout: Layout, spread: StoryPlace): void {
    if (this.showing !== state) {
      this.showing = state;
      this.age = 0;
      this.layout(layout, spread);
      this.space.setVisible(true);
    }
    this.age += dt;
    const rise = CALM ? 1 : smooth(this.age / act.rise);
    const { tray, paint, front, space, kettle, whisk } = this;
    space.setAlpha(rise);
    // The centre of the reserved height is fixed, even on a resize.
    space.y = this.centre + act.lift * (0.5 - rise) * space.scaleY;
    const { what, piece, progress, done, held, at } = state;
    const warm = what === 'warm';
    const tea = what === 'whisk';
    const cups = vessels(what);
    const clock = CALM ? 0 : this.age;
    const pulse = (1 + Math.cos(TAU * clock / act.pulse)) / 2;
    tray.clear().fillStyle(COLOUR.ink, 0.14).fillEllipse(0, 69, 285, 77);
    tray.fillStyle(COLOUR.woodDark).fillEllipse(0, 59, 289, 88).lineStyle(3, COLOUR.ink).strokeEllipse(0, 59, 289, 88);
    tray.fillStyle(COLOUR.woodLight).fillEllipse(0, 51, 289, 88).strokeEllipse(0, 51, 289, 88);
    tray.lineStyle(2, COLOUR.woodDark).strokeEllipse(0, 51, 264, 69);
    kettle.setVisible(warm && !done).setPosition(0, -41).setScale(99 / kettle.height);
    paint.clear();
    front.clear();
    this.bowls[1]!.setVisible(!tea);
    for (let i = 0; i < cups.length; i++) {
      const { x, y, r } = cups[i]!;
      const part = clamp01(progress * cups.length - i);
      const active = i === piece && !done;
      const width = warm ? 88 : r * 1.78;
      const height = warm ? 97 : width * 219 / 260;
      const lip = y - height * 0.17;
      tray.fillStyle(COLOUR.ink, 0.16).fillEllipse(x, y + height * 0.46, width * 0.87, 17);
      if (warm) tray.fillStyle(0xffdf85, part * (0.5 + pulse * 0.2)).fillCircle(x, y, r + 9);
      this.bowls[i]!.setPosition(x, y + height / 2).setDisplaySize(width, height).setAlpha(active || part > 0 ? 1 : 0.7);
      // Cover the painted tea just inside the cream rim, leaving the glaze intact.
      const colour = tea ? mixColour(COLOUR.teaFlat, COLOUR.teaFine, part)
        : warm ? mixColour(COLOUR.sky, 0xffdb92, part) : mixColour(COLOUR.sky, COLOUR.wallLight, part);
      paint.fillStyle(colour).fillEllipse(x, lip, width * 0.85, height * 0.437);
      if (tea) foam(paint, x, lip, width, part);
      if (what === 'wash' && part < 1) bubbles(paint, x, lip, clock, part);
      if (active || part === 1) {
        paint.lineStyle(9, COLOUR.ink, active ? 0.9 : 0.6).strokeCircle(x, y, r);
        paint.lineStyle(5, COLOUR.wallLight).strokeCircle(x, y, r);
        if (part > 0) paint.lineStyle(5, part === 1 ? 0xffd35e : COLOUR.teaBubbly)
          .beginPath().arc(x, y, r, -TAU / 4, TAU * (part - 0.25)).strokePath();
      }
      if ((warm && part > 0) || done) steam(front, x, lip, clock, part);
      if (part === 1) shine(front, x + r * 0.72, y - r * 0.69, clock);
    }

    const hint = !held && !progress && this.age < act.hint;
    const cup = cups[piece]!;
    const angle = TAU * clock / (tea ? act.stroke : act.circle);
    const dx = hint && !warm ? Math.cos(angle) * 0.6 : held ? at.x : 0;
    const dy = hint && what === 'wash' ? Math.sin(angle) * 0.6 : held ? at.y : 0;
    const x = cup.x + dx * cup.r * (tea ? 0.55 : 0.65);
    const y = what === 'wash' ? cup.y + dy * cup.r * 0.65 : cup.y - cup.r * 0.22 + dy * cup.r * 0.26;
    whisk.setVisible(tea && !done).setScale(88 / whisk.height).setPosition(x, y + 8).setRotation(dx * act.lean);
    if (hint || held) {
      const py = tea ? y - 49 : y;
      const opacity = held ? 1 : 0.68 + 0.23 * pulse;
      // The trail still shows the direction with reduced motion.
      if (hint && warm) front.lineStyle(3, COLOUR.wallLight, opacity).strokeCircle(x, py, 20 + pulse * 7);
      if (hint && !warm) {
        front.fillStyle(COLOUR.ink, 0.5);
        for (let i = 0; i < 12; i++) {
          const a = TAU * i / 12;
          if (tea) front.fillCircle(cup.x + (i - 5.5) * 7, py, 2);
          else front.fillCircle(cup.x + 23 * Math.cos(a), cup.y + 23 * Math.sin(a), 2);
        }
      }
      front.fillStyle(COLOUR.paper, opacity).fillEllipse(x, py, 36, 31)
        .lineStyle(3, COLOUR.ink, opacity).strokeEllipse(x, py, 36, 31);
      front.fillStyle(0xf7b9a6, opacity).fillEllipse(x, py + 3, 14, 10);
      for (let i = -1; i <= 1; i++) front.fillCircle(x + i * 8, py - 6 + Math.abs(i) * 2, 2.7);
    }
    this.reply.setVisible(done && !quiet);
    if (this.reply.visible) front.fillStyle(COLOUR.paper).fillRoundedRect(-43, -121, 86, 36, 18)
      .lineStyle(2.5, COLOUR.ink).strokeRoundedRect(-43, -121, 86, 36, 18);
  }
}

function bubbles(pen: Pen, x: number, y: number, clock: number, part: number): void {
  for (let i = 0; i < 8; i++) {
    const t = (clock / act.bubble + i * 0.37) % 1;
    const bx = x - 33 + (i * 29) % 67;
    const by = y + 9 - t * 42;
    const r = (4 + i % 4) * Math.sin(t * Math.PI);
    pen.fillStyle(0xffffff, 0.7).fillCircle(bx, by, r).lineStyle(1.5, 0x85bad0, 1 - part).strokeCircle(bx, by, r);
    pen.fillStyle(0xffffff).fillCircle(bx - r / 3, by - r / 3, r / 4);
  }
}

function foam(pen: Pen, x: number, y: number, width: number, part: number): void {
  pen.fillStyle(COLOUR.teaSilky, part).fillEllipse(x, y, width * 0.77 * part, width * 0.32 * part);
  for (let i = 0; i < part * 54; i++) {
    const a = i * 2.4;
    const radius = Math.sqrt(i / 54) * width;
    pen.fillStyle(0xf7ffe8, 0.85).fillCircle(x + Math.cos(a) * radius * 0.38, y + Math.sin(a) * radius * 0.15, 1.5 + i % 3);
  }
}

function steam(pen: Pen, x: number, y: number, clock: number, part: number): void {
  for (let i = -1; i <= 1; i++) {
    const t = (clock / act.steam + (i + 1) * 0.32) % 1;
    const left = x + i * 15;
    const top = y - 12 - t * 58;
    pen.lineStyle(4, 0xfffdf6, Math.sin(t * Math.PI) * part).beginPath().moveTo(left, top);
    for (let j = 1; j <= 12; j++) pen.lineTo(left + 3 * Math.sin(j * TAU / 12), top - j * 2);
    pen.strokePath();
  }
}

function shine(pen: Pen, x: number, y: number, clock: number): void {
  const r = 11 + 3 * Math.cos(TAU * clock / act.shine);
  pen.fillStyle(0xffed99).fillEllipse(x, y, r * 2, r * 0.65).fillEllipse(x, y, r * 0.65, r * 2);
  pen.fillStyle(0xffffff).fillCircle(x, y, r / 3);
}
