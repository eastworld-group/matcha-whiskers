import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import type { Box, Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import { VERSION_LINE } from '../config/version';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import { ArtSheet, box, drawPaw, ellipse, finish, line, type Pen } from './ArtSheet';
import { within } from './eveningLayout';
import {
  BOWL, CHASEN, COINS, continueAt, copyDue, GO, HANA, type HomeButton, homeButtons, homePlace, MENU, ready, rigOf, SIGN, STARS, starsOf, SUBTITLE, TILE, TRUCK, VERSION_AT,
} from './homeLayout';
import { CALM, follow, smooth } from './motion';
import { lampsLit, TruckParts } from './moments';
import { COLOUR, INK, PAINT } from './palette';
import { blink, Crisp, picture, rigPaint, swap } from './pictures';
import { LayeredCat } from './LayeredCat';
import { label, sharpen } from './text';
import { backdropsFor } from './TruckView';
import { DEPTH, type DayView } from './View';

export type { HomeButton } from './homeLayout';

const { home: feel, ui, acting } = TUNING;
const TAU = Math.PI * 2;
type Image = Phaser.GameObjects.Image;
type Text = Phaser.GameObjects.Text;
type Container = Phaser.GameObjects.Container;

/** The first thing to see: the truck, Chasen and Hana, and the way to everything else. */
export class HomeView implements DayView {
  private readonly art: ArtSheet;
  private readonly small: Crisp;
  private readonly sheet: Container;
  private readonly sky: Phaser.GameObjects.Graphics;
  private readonly veil: Phaser.GameObjects.Graphics;
  private readonly backdrop: Image;
  private readonly front: Container;
  private readonly truck: Image;
  private readonly fittings: TruckParts;
  private readonly shade: Image;
  private readonly chasen: LayeredCat;
  private readonly tail: Image;
  private readonly hana: LayeredCat;
  private readonly bowl: Image;
  private readonly steam: Image[];
  private readonly texts: Text[] = [];
  private readonly pills: Container;
  private readonly coins: Text;
  private readonly stars: Text;
  private readonly go: Text;
  private readonly play: Image;
  private readonly where: Text;
  private readonly buttons: { id: HomeButton; body: Container }[] = [];
  private readonly dot: Image;
  private readonly gardenDot: Image;
  private readonly saveDot: Image;
  private readonly saveWord: Text;
  private places = homeButtons(true, false);
  private place?: Layout;
  private wanted?: ArtName;
  private today = 0;
  private open = false;
  private shown = 0;
  private held: string | null = null;
  private clock = 0;
  private chasenGlad = 0;
  private hanaGlad = 0;
  private owned = -1;
  private tasks?: DaySnapshot['tasks'];

  constructor(private readonly scene: Phaser.Scene, _bus: EventBus<GameEvents>, private readonly copiedThrough: () => number | undefined) {
    const art = (this.art = new ArtSheet(scene));
    const small = (this.small = new Crisp(scene));
    drawParts(art);
    this.sky = scene.add.graphics();
    this.backdrop = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
    this.veil = scene.add.graphics();
    const front = (this.front = scene.add.container());
    this.sheet = scene.add.container(0, 0, [this.sky, this.backdrop, this.veil, front]).setDepth(DEPTH.home).setVisible(false);

    this.truck = picture(scene, 'rig-1').setPosition(TRUCK.x, TRUCK.y);
    this.shade = art.image('shade').setPosition(TRUCK.x, TRUCK.y - 6);
    this.chasen = new LayeredCat(scene, 'chasen');
    this.hana = new LayeredCat(scene, 'hana');
    this.fittings = new TruckParts(scene);
    front.add([this.shade, this.truck, ...this.fittings.images]);
    this.tail = picture(scene, 'chasen-tail-up');
    for (const [cat, at] of [[this.chasen, CHASEN], [this.hana, HANA]] as const) {
      const feet = at.y + at.h / 2;
      front.add(art.image('shade').setPosition(at.x, feet - 3));
      if (cat === this.chasen) front.add(this.tail);
      front.add(cat.root.setPosition(at.x, feet));
    }
    this.bowl = small.image('usucha', BOWL.w).setPosition(BOWL.x, BOWL.y);
    this.steam = [art.image('steam'), art.image('steam')];
    front.add([this.bowl, ...this.steam]);
    const title = this.write(33, SIGN.x + 15, SIGN.y, 'Matcha Whiskers');
    limit(title, SIGN.w - 68);
    front.add([art.image('board').setPosition(SIGN.x, SIGN.y), title]);

    const version = this.write(13, VERSION_AT.x, VERSION_AT.y, VERSION_LINE).setAlpha(feel.version);
    limit(version, VERSION_AT.w);
    front.add(version);

    this.coins = this.write(16, COINS.x + 11, COINS.y);
    this.stars = this.write(16, STARS.x + 12, STARS.y);
    this.pills = scene.add.container(0, 0, [
      art.image('coins').setPosition(COINS.x, COINS.y), small.image('coin', 24).setPosition(COINS.x - 32, COINS.y), this.coins,
      art.image('stars').setPosition(STARS.x, STARS.y), small.image('star', 25).setPosition(STARS.x - 38, STARS.y), this.stars,
    ]);
    front.add(this.pills);
    this.go = this.write(31, -12, 0);
    this.where = this.write(SUBTITLE.size, 0, 19);
    this.play = art.image('play');
    this.buttons.push({ id: 'home-go', body: scene.add.container(0, 0, [art.image('go'), this.go, this.play, this.where]) });
    this.dot = art.image('dot').setPosition(30, -29);
    this.gardenDot = art.image('dot').setPosition(30, -29);
    this.saveDot = art.image('dot').setPosition(30, -29);
    this.saveWord = this.write(16, 0, 18, 'Save');
    // Just Postie's face peeks over the words.
    const postie = scene.textures.get('postie-happy').getSourceImage() as HTMLImageElement;
    art.add('face', box(25, 18), (pen) => pen.drawImage(postie, -24, -17, 48, 48 * postie.height / postie.width));
    for (const { id, icon, name } of MENU) {
      const image = icon === 'tin' ? art.image('tin') : icon === 'postie-happy' ? art.image('face') : small.image(icon, icon === 'lantern' ? 20 : 39).setOrigin(0.5);
      const word = id === 'home-save' ? this.saveWord : this.write(16, 0, 18, name);
      limit(word, TILE.w - 10);
      const body = scene.add.container(0, 0, [art.image('tile'), image.setY(-11), word]);
      if (id === 'home-tasks') body.add(this.dot);
      if (id === 'home-garden') body.add(this.gardenDot);
      if (id === 'home-save') body.add(this.saveDot);
      this.buttons.push({ id, body });
    }
    art.add('pairs', box(26, 20), p => {
      for (const side of [-1, 1]) {
        p.save();
        p.translate(side * 7, 0);
        p.rotate(side * 0.23);
        p.beginPath();
        p.roundRect(-11, -14, 22, 28, 4);
        finish(p, side === 1 ? '#a6d3ab' : PAINT.gold, INK, 2);
        drawPaw(p, 0.75, INK);
        p.restore();
      }
    });
    this.buttons.push({ id: 'home-pairs', body: scene.add.container(0, 0, [
      art.image('tile'), art.image('pairs').setY(-12), this.write(16, 0, 18, 'Pairs'),
    ]) });
    for (const { body } of this.buttons) front.add(body);
  }

  get visible(): boolean {
    return this.shown > 0;
  }

  get covers(): boolean {
    return this.shown === 1;
  }

  layout(layout: Layout): void {
    this.place = layout;
    const { width, height, density } = layout;
    const { x, y, scale } = homePlace(layout);
    this.front.setPosition(x, y).setScale(scale);
    this.art.paint(scale * density);
    this.small.paint(scale * density);
    sharpen(this.texts, scale * density);
    this.sky.clear().fillStyle(COLOUR.sky).fillRect(0, 0, width, height)
      .fillStyle(COLOUR.woodLight).fillRect(0, height * 0.55, width, height);
    this.veil.clear().fillStyle(COLOUR.paper, feel.veil).fillRect(0, 0, width, height);
    this.fitSky();
  }

  buttonAt(x: number, y: number): HomeButton | null {
    if (!this.open || !this.covers) return null;
    const px = (x - this.front.x) / this.front.scaleX;
    const py = (y - this.front.y) / this.front.scaleY;
    for (const [id, at] of this.places) if (within(at, px, py)) return id;
    // A pat belongs to the picture. It never opens a page.
    if (within(CHASEN, px, py)) {
      this.chasenGlad = feel.petSeconds;
    }
    if (within(HANA, px, py)) {
      this.hanaGlad = feel.petSeconds;
    }
    return null;
  }

  setHeld(button: string | null): void {
    this.held = button;
  }

  copied(): void {
    this.saveDot.setVisible(false);
  }

  update(day: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    if (day.home && !this.open) this.arrive(day);
    this.open = day.home;
    if (!this.open && !this.visible) return;
    this.shown = this.open ? Math.min(1, this.shown + dt / feel.inSeconds) : Math.max(0, this.shown - dt / feel.outSeconds);
    this.sheet.setVisible(this.visible).setAlpha(smooth(this.shown));
    if (!this.visible) {
      this.backdrop.setTexture('__DEFAULT').setVisible(false);
      return;
    }
    if (this.today !== day.day) {
      this.today = day.day;
      this.wanted = backdropsFor(day.day)[0];
      this.backdrop.setTexture('__DEFAULT').setVisible(false);
    }
    if (!this.backdrop.visible && this.wanted && this.scene.textures.exists(this.wanted)) {
      swap(this.backdrop, this.wanted).setVisible(true).setAlpha(0);
      this.fitSky();
    }
    if (this.backdrop.visible) this.backdrop.setAlpha(Math.min(1, this.backdrop.alpha + dt / feel.skySeconds));
    if (this.owned !== day.coins) {
      this.owned = day.coins;
      this.coins.setText(String(day.coins));
      limit(this.coins, COINS.w - 38);
    }
    if (day.tasks !== this.tasks) {
      this.tasks = day.tasks;
      this.dot.setVisible(ready(day.tasks));
    }
    this.clock += dt;
    this.idle(dt, day, lampsLit(day));
    for (const { id, body } of this.buttons) {
      if (!body.visible) continue;
      if (id === 'home-garden') this.gardenDot.setVisible(day.news.garden);
      const breath = id === 'home-go' && !CALM ? Math.sin(this.clock * TAU / feel.pulseSeconds) * feel.pulse : 0;
      const scale = id === 'home-go' ? 1 : this.places.get(id)!.w / TILE.w;
      body.setScale(follow(body.scaleX, scale * (this.held === id ? 1 - ui.pressDepth : 1 + breath), ui.pressLag, dt));
    }
  }

  destroy(): void {
    this.chasen.destroy();
    this.hana.destroy();
    this.sheet.destroy();
    this.small.destroy();
    this.art.destroy();
  }

  private write(size: number, x: number, y: number, text = ''): Text {
    const made = label(this.scene, size).setPosition(x, y).setText(text);
    this.texts.push(made);
    return made;
  }

  private arrive({ fresh, gardenOpen, painted, stop, day, screen, record, upgrades }: DaySnapshot): void {
    this.places = homeButtons(fresh, gardenOpen, painted, Object.values(record).some(Boolean));
    if (painted && !this.buttons.some(b => b.id === 'watch')) {
      const body = this.scene.add.container(0,0,[
        this.art.image('tile'), this.art.image('play').setY(-12), this.write(18,0,16,'Film'),
      ]);
      this.front.add(body);
      this.buttons.push({ id:'watch', body });
    }
    this.saveWord.setText(fresh ? 'Load' : 'Save');
    this.saveDot.setVisible(!fresh && copyDue(record, this.copiedThrough()));
    for (const { id, body } of this.buttons) {
      const at = this.places.get(id);
      body.setVisible(!!at);
      if (at) body.setPosition(at.x, at.y).setScale(id === 'home-go' ? 1 : at.w / TILE.w);
    }
    this.pills.setVisible(!fresh);
    this.stars.setText(starsOf(record));
    limit(this.stars, STARS.w - 36);
    this.go.setText(fresh ? 'Start' : 'Continue').setY(fresh ? -2 : -11);
    this.play.setPosition(this.go.x + this.go.width / 2 + 23, this.go.y);
    this.where.setText(fresh ? '' : continueAt(stop, day, screen));
    limit(this.where, SUBTITLE.w);
    const rig = rigOf(upgrades);
    swap(this.truck, rig).setScale(TRUCK.h / this.truck.height);
    // The first van has a lot of air on either side of its wheels.
    this.shade.setScale((rig === 'rig-1' ? 1.9 : 2.7) * this.art.unit, this.art.unit);
  }

  private fitSky(): void {
    if (!this.place || !this.backdrop.visible) return;
    const { width, height } = this.place;
    const { width: w, height: h } = this.backdrop;
    const floor = height * 0.55;
    const scale = Math.max(width / w, floor / (h * 0.45), (height - floor) / (h * 0.55));
    this.backdrop.setScale(scale).setPosition(width / 2, floor - h * 0.45 * scale);
  }

  private idle(dt: number, day: DaySnapshot, lit: boolean): void {
    const { upgrades } = day;
    if (day.painted) {
      swap(this.truck, rigPaint(day, 'rig-8')).setScale(TRUCK.h / this.truck.height);
    }
    const { clock, truck, chasen, hana } = this;
    truck.scaleY = truck.scaleX * (1 + (CALM ? 0 : feel.idle * Math.sin(clock * TAU / feel.idleSeconds)));
    this.fittings.follow(truck, upgrades, lit);
    const turn = clock % feel.turnSeconds;
    const together = turn > feel.turnSeconds - feel.together;
    const smile = turn > feel.turnSeconds - feel.smile;
    const knit = turn > feel.together && turn < feel.together + feel.knitting;
    this.chasenGlad = Math.max(0, this.chasenGlad - dt);
    this.hanaGlad = Math.max(0, this.hanaGlad - dt);
    const serving = this.chasenGlad > 0 || smile;
    const waving = this.hanaGlad > 0 || smile;
    this.pose(chasen, CHASEN, together, serving, false, dt);
    this.pose(hana, HANA, together, waving, knit && !waving, dt);
    hana.hanaHands(knit && !waving, waving, Math.sin(clock * feel.stitch));
    const { x, y, scaleX, scaleY } = chasen.root;
    const wag = serving ? acting.tailHappy : acting.tail;
    this.tail.setPosition(x - 116 * scaleX, y - 146 * scaleY).setScale(scaleX, scaleY)
      .setRotation(CALM ? 0 : wag * Math.sin(clock * acting.wag));
    // Tray, tea and steam share the same moving anchor.
    this.bowl.setPosition(x + 142 * scaleX, y - 223 * scaleY);
    for (let i = 0; i < this.steam.length; i++) {
      const t = (clock / feel.steamSeconds + i / this.steam.length) % 1;
      const x = this.bowl.x + Math.sin(t * TAU) * feel.drift;
      this.steam[i]!.setVisible(this.bowl.visible && !CALM).setPosition(x, this.bowl.y - 18 - t * feel.rise)
        .setAlpha(Math.sin(Math.PI * t) * feel.steamAlpha);
    }
  }

  private pose(cat: LayeredCat, at: Box, together: boolean, happy: boolean, knit: boolean, dt: number): void {
    const first = cat === this.chasen;
    const phase = first ? feel.phase : 1 - feel.phase;
    const swing = Math.sin(TAU * (this.clock / feel.breathSeconds + phase));
    const shut = blink(first ? 'chasen-stand' : 'hana-sit', this.clock, phase).endsWith('-blink');
    const glance = together ? (first ? 1 : -1) : swing * feel.glance;
    const greeting = happy ? Math.sin(this.clock * feel.stitch) : 0;
    cat.pose(dt, shut, happy, swing * feel.tilt + greeting * acting.greeting, glance,
      knit ? Math.sin(this.clock * feel.stitch) : greeting);
    const scale = at.h / cat.height;
    const stretch = CALM ? 0 : swing * feel.breath + greeting * acting.lift;
    cat.root.setScale(scale * (1 - stretch / 2), scale * (1 + stretch));
  }
}

function limit(text: Text, width: number): void {
  text.setScale(Math.min(1, width / Math.max(1, text.width)), 1);
}

/** A soft edge under each button, like the painted edge of the counter. */
function drawParts(art: ArtSheet): void {
  const round = (pen: Pen, w: number, h: number, r: number, y: number, fill: string, stroke: number) => {
    pen.beginPath();
    pen.roundRect(-w / 2, y - h / 2, w, h, r);
    finish(pen, fill, INK, stroke);
  };
  const button = (id: string, { w, h }: Pick<Box, 'w' | 'h'>, radius: number, fill: string, edge: string, depth: number) =>
    art.add(id, box(w / 2 + 3, h / 2 + 4), (pen) => {
      round(pen, w, h - depth, radius, depth / 2, edge, 3);
      round(pen, w, h - depth, radius, -depth / 2, fill, 2.5);
    });
  button('tile', TILE, 17, PAINT.cream, PAINT.clayDark, 4);
  art.add('tin', box(21), (pen) => {
    round(pen, 31, 29, 6, 3, PAINT.foam, 2);
    round(pen, 35, 9, 4, -12, PAINT.matcha, 2);
    ellipse(pen, 0, 9, 6, 4.5);
    finish(pen, PAINT.blush, INK, 1.7);
    for (const x of [-8, 0, 8]) {
      ellipse(pen, x, x ? 2 : 0, 2.4, 2.8, x / 18);
      finish(pen, PAINT.blush, INK, 1.6);
    }
  });
  button('go', GO, 36, PAINT.matcha, PAINT.matchaDark, 6);
  button('coins', COINS, 17, PAINT.cream, PAINT.clayDark, 2);
  button('stars', STARS, 17, PAINT.cream, PAINT.clayDark, 2);
  art.add('board', box(186, 42), (pen) => {
    round(pen, SIGN.w, SIGN.h, 21, 4, PAINT.bambooShade, 3.5);
    round(pen, SIGN.w, SIGN.h, 21, 0, PAINT.bamboo, 3.5);
    round(pen, SIGN.w - 15, SIGN.h - 15, 15, 0, PAINT.cream, 1.7);
    for (const x of [-141, 141]) {
      ellipse(pen, x, -31, 3.4, 3.4);
      finish(pen, PAINT.clayDark, INK, 1.5);
    }
    // Two tea leaves at the end of the sign.
    for (const side of [-1, 1]) {
      pen.save();
      pen.translate(-149, 11);
      pen.rotate(side * 0.55);
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.quadraticCurveTo(-13, -12, 0, -25);
      pen.quadraticCurveTo(13, -12, 0, 0);
      finish(pen, side < 0 ? PAINT.matcha : PAINT.foam, INK, 2);
      line(pen, [0, 0, 0, -12], INK, 1.5);
      pen.restore();
    }
  });
  art.add('play', box(13), (pen) => {
    pen.beginPath();
    pen.moveTo(-6, -10);
    pen.lineTo(9, 0);
    pen.lineTo(-6, 10);
    pen.closePath();
    finish(pen, PAINT.cream, INK, 2.7);
  });
  art.add('shade', box(51, 12), (pen) => {
    pen.globalAlpha = 0.16;
    ellipse(pen, 0, 0, 49, 10);
    finish(pen, INK, null);
  });
  art.add('steam', box(5, 8), (pen) => {
    pen.beginPath();
    pen.moveTo(0, 6);
    pen.quadraticCurveTo(-4, 3, 0, 0);
    pen.quadraticCurveTo(4, -3, 0, -6);
    finish(pen, null, PAINT.cream, 2.6);
  });
  art.add('dot', box(9), (pen) => {
    ellipse(pen, 0, 0, 7, 7);
    finish(pen, PAINT.seal, INK, 2);
  });
}
