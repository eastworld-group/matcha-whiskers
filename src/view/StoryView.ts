import { CHOICES } from '../logic/board';
import type * as Phaser from 'phaser';
import { ART, type ArtName } from '../config/art';
import { FINALE, filmPaintings } from '../config/finale';
import { castFor, isFilm, isScene } from '../config/cast';
import { DAYS, RIGS } from '../config/content';
import { type Layout, onButton } from '../config/layout';
import { SCENES, speaksThere } from '../config/scenes';
import { CAST, linesOf } from '../config/story';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, Mood, Shot, Speaker, StoryLine } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { ActView } from './ActView';
import { AOMORI_START } from './eveningLayout';
import { Fireworks } from './Fireworks';
import { LivePainting } from './LivePainting';
import { CALM, follow, lerp, pop, smooth } from './motion';
import { COLOUR, INK, PAINT } from './palette';
import { blink, type PictureQueue, picture, rigPaint, swap } from './pictures';
import { SoftCat, Spring } from './SoftCat';
import { drawFlake, drawMaple, drawPetal } from './falling';
import { CANVAS, coverScale, focusOf, HALF, layersMiddle, layersScale, layersTop, LOOKS, paintingHeight, paintingLeft, paintingScaleX, paintingSway, paintingTop, SHEET, type Side, sideOf, type StoryPlace, storyPlace } from './storyLayout';
import { label, sharpen } from './text';
import { backdropsFor } from './TruckView';
import { DEPTH, type DayView } from './View';

const { story, story9 } = TUNING;
const TAU = Math.PI * 2;
type Image = Phaser.GameObjects.Image;
type Text = Phaser.GameObjects.Text;

/** Shots that are one painting. */
const PAINTED: Partial<Record<Shot, ArtName>> = {
  rows: 'story-rows',
  basket10: 'story-basket10',
  bush: 'story-bush',
  night88: 'story-night88',
  hilltop: 'story-hilltop',
  rolling: 'story-rolling',
  clothagain: 'story-clothagain',
  shed10: 'story-shed10',
  wetagain: 'story-wetagain',
  gate10: 'story-gate10',
  porch10: 'story-porch10',
  photo: 'story-photo', rain: 'story-rain', spill: 'story-spill', promise: 'story-promise', goodbye: 'story-goodbye',
  tokyo: 'story-tokyo', stall: 'story-stall', letter: 'story-letter', reunion: 'story-reunion', bowls: 'story-bowls',
  map: 'story-map', snow: 'story-snow', snowcheese: 'story-snowcheese', lodge: 'story-lodge', carver: 'story-carver', whisk: 'story-whisk', festival: 'story-festival',
  together: 'story-together', note: 'story-note', ferry: 'story-ferry',
  storm: 'story-storm', warm: 'story-warm', friends: 'story-friends', song: 'story-song', newphoto: 'story-newphoto',
  ceiling: 'story-ceiling', crossedout: 'story-crossedout', kitchendance: 'story-kitchendance', wave: 'story-wave',
  river: 'story-river', under: 'story-under', sparkler: 'story-sparkler',
  fog: 'story-fog', sunrise: 'story-sunrise', teahouse: 'story-teahouse', dance: 'story-dance',
  winter: 'story-winter', nighttrain: 'story-nighttrain', coin: 'story-coin', tin: 'story-tin', gold: 'story-gold', maples: 'story-maples',
  nara: 'story-nara', pillar: 'story-pillar', goldcup: 'story-goldcup',
  aboard: 'story-aboard', over: 'story-over', along: 'story-tokyo-two', shopping: 'story-shopping',
  shelter: 'story-shelter', wheel: 'story-wheel', mend: 'story-mend', plank: 'story-plank', button: 'story-button',
  sea: 'story-sea', beach: 'story-beach', gate: 'story-gate', boat: 'story-boat', paw: 'story-paw', cross: 'story-cross', sail: 'story-sail', towel: 'story-towel',
  shade: 'story-shade', drizzle: 'story-drizzle', towelback: 'story-towelback', sheet: 'story-sheet', alone: 'story-alone', lend: 'story-lend', contest: 'story-contest', swap: 'story-swap', ribbon: 'story-ribbon', farewell: 'story-farewell',
  harbour: 'story-harbour', bag: 'story-bag', lemonface: 'story-lemonface', ferrygate: 'story-ferrygate', workshop: 'story-workshop', paddles: 'story-paddles', mrrp: 'story-mrrp', pier: 'story-pier', late: 'story-late', lantern: 'story-lantern', stand: 'story-stand', kept: 'story-kept',
  inn: 'story-inn', footbath: 'story-footbath', slippers: 'story-slippers', stove: 'story-stove', basket: 'story-basket', guestbook: 'story-guestbook', coldpaws: 'story-coldpaws', woodgame: 'story-woodgame', deepsnow: 'story-deepsnow', carried: 'story-carried', forty: 'story-forty', nightstop: 'story-nightstop', wetslippers: 'story-wetslippers', blank: 'story-blank',
  shed: 'story-shed', bones: 'story-bones', peel: 'story-peel', shoulders: 'story-shoulders', paste: 'story-paste', eleven: 'story-eleven', colours: 'story-colours',
  torn: 'story-torn', covered: 'story-covered', walk: 'story-walk', calling: 'story-calling', streamers: 'story-streamers', wishes: 'story-wishes', draw: 'story-draw', lit: 'story-lit',
};
/** The layers of the shots that are not one painting. */
const LAYERS: Partial<Record<Shot, readonly ArtName[]>> = {
  cloth: ['intro-back', 'intro-truck', 'intro-cloth'], gust: ['intro-cloth-fly'], asleep: ['intro-two-asleep'], awake: ['intro-two-awake'],
  home: ['intro-back'], open: ['intro-back', 'intro-inside', 'intro-shutter', 'intro-nose'],
};

const closingPictures = filmPaintings(FINALE.flatMap(shot => shot.layers));

/** Every painting that this day shows. Once its morning is told, only the place and the ending are left. */
export function scenesFor(day: number, told = false, joins = false): Set<ArtName> {
  const scenes = new Set<ArtName>(backdropsFor(day));
  for (const { shot, who, mood } of [...(told ? [] : linesOf({ day, ending: false, joins })), ...linesOf({ day, ending: true, joins })]) {
    if (who) for (const one of facesOf(who, mood ?? 'idle')) scenes.add(one);
    const painted = PAINTED[shot];
    if (painted) scenes.add(painted);
    for (const layer of LAYERS[shot] ?? []) scenes.add(layer);
  }
  if (DAYS[day - 1]?.finale) for (const name of closingPictures) scenes.add(name);
  return scenes;
}

/** Opening and travel use the same list. A resumed service has already told its morning. */
export function picturesFor(day: number, { upgrades, friends, record, joins, painted }: DaySnapshot, told = false): Set<ArtName> {
  const reached = Math.max(day, painted ? 70 : 0, ...Object.keys(record).map(Number));
  const plan = DAYS.find(p => p.day === day)!;
  // Preload the whole board so the first stroke after Start never waits for a picture.
  const names = castFor(plan.board ? { ...plan, stations: CHOICES } : plan, upgrades, friends, reached);
  for (const name of scenesFor(day, told, joins)) if (!isFilm(name)) names.add(name);
  return names;
}

/** The free part of the sky in the painting of the river, in shares of its height, and the width of its cats for which the fireworks were made. */
const SKY = { top: 0.05, bottom: 0.34, wide: 393 };
/** Inside the chat box, on a phone: air at the sides, above and below the words, the room an answer needs, and the name tag. */
const CHAT = { side: 18, top: 20, bottom: 18, answer: 30, tail: { at: 0.3, half: 9, out: 16 }, tag: 26, tagSide: 11, tagEnd: 5, radius: 20 };

/** The box: its shadow, and a hem of stitches like the one on Chasen's apron. */
const HEM = { drop: 5, shade: 0.16, inset: 8, stitch: 9, gap: 7 };
/** Two paws on the edge of the box, in pixels of the painted cat, where its picture has their colour, and how close to the lower edge of the box a cat may come. */
const PAWS = { apart: 98, wide: 112, high: 84, line: 10, ink: 0x5b2c1a, colour: { x: 276, y: 705 }, rest: 4 };

type Air = 'petal' | 'drop' | 'light' | 'wisp' | 'snow' | 'maple';
const AIR: Partial<Record<Shot, Air>> = {
  wetagain: 'drop', night88: 'light', porch10: 'petal',
  open: 'petal', photo: 'light', spill: 'light', promise: 'light', nighttrain: 'light',
  map: 'light', lodge: 'snow', note: 'wisp', sunrise: 'light',
  title: 'petal', cloth: 'petal', gust: 'petal', asleep: 'petal', awake: 'petal', home: 'petal', goodbye: 'petal', reunion: 'petal',
  rain: 'drop', drizzle: 'drop', storm: 'drop', warm: 'drop', friends: 'drop', newphoto: 'petal', teahouse: 'petal', dance: 'light', fog: 'wisp', tokyo: 'light', stall: 'light', letter: 'light', bowls: 'wisp',
  ceiling: 'light', crossedout: 'light', kitchendance: 'light', wave: 'wisp',
  snow: 'snow', carver: 'maple', whisk: 'maple', festival: 'light', together: 'light', ferry: 'petal', sparkler: 'light', gate: 'drop', boat: 'light', aboard: 'petal', over: 'petal', along: 'light', shopping: 'light', shelter: 'drop', wheel: 'drop', mend: 'light', plank: 'light', button: 'light',
  winter: 'snow', coin: 'light', tin: 'maple', gold: 'light', maples: 'maple', nara: 'maple', pillar: 'light', goldcup: 'light',
  towelback: 'drop', alone: 'wisp', lend: 'drop', contest: 'petal', swap: 'light', ribbon: 'petal', farewell: 'light',
  bag: 'light', workshop: 'light', paddles: 'light', pier: 'light', late: 'drop', lantern: 'light', kept: 'light',
  inn: 'snow', footbath: 'snow', stove: 'light', guestbook: 'light', coldpaws: 'snow', deepsnow: 'snow', forty: 'light', nightstop: 'light', blank: 'light',
};
/** Petals, rain or lights, and how many of each fly when there is no gust. */
const MOTES = 34;
const FEW: Readonly<Partial<Record<Air, number>>> = { petal: 18, maple: 18, light: 20, wisp: 6 };
/** The middle of the layers, as a share of the scenery that goes on beside them. */
const WIDE = CANVAS.w / 2 / CANVAS.wide;
/** Phaser's own clear picture. */
const NOTHING = '__DEFAULT';
const lamps: Partial<Record<Shot, { x: number; y: number; radius: number }>> = {
  ...story9.lamps,
  snowcheese: story.lodge.stove,
  photo: { x: 515, y: 545, radius: 300 },
  crossedout: { x: 1484, y: 274, radius: 260 },
  lodge: { x: 122, y: 547, radius: 217 },
  sunrise: { x: 2008, y: 301, radius: 495 },
};
const streetCall = (line: StoryLine) => line.shot === 'calling' && line.text.includes('HANA! HANA! LOOK!');

/** Animated scenes that fill the whole screen. The cat who speaks looks over a chat box on the quiet side of the picture. A tap anywhere goes on. */
export class StoryView implements DayView {
  readonly action: ActView;
  private readonly art: ArtSheet;
  private readonly space: Phaser.GameObjects.Container;
  private readonly back: Phaser.GameObjects.Graphics;
  /** The painting on show, and the one that is fading away. */
  private readonly scenics: { readonly image: Image; name: ArtName | null }[] = [];
  private painting: Image;
  private before: Image;
  /** Lies on the painting and moves it. */
  private readonly alive: LivePainting;
  private readonly stage: Phaser.GameObjects.Container;
  private readonly truck: Image;
  private readonly sleepers: Image;
  private readonly cloth: Image;
  private readonly flying: Image;
  private readonly rig: Image;
  private readonly inside: Phaser.GameObjects.Container;
  private readonly layers: readonly Phaser.GameObjects.Container[];
  private readonly shutter: Image;
  private readonly nose: Image;
  private readonly happy: Image;
  private readonly motes: readonly Image[];
  private readonly bubble: Image;
  /** The page of a chapter. */
  private readonly page: Phaser.GameObjects.Graphics;
  /** A bowl of matcha above the name of a chapter. */
  private readonly crest: Image;
  private readonly title: Text;
  private readonly subtitle: Text;
  private readonly cat: SoftCat;
  private readonly paws: Phaser.GameObjects.Graphics;
  private dressed: Speaker | null = null;
  /** Seconds the cloth has been in the air. Below zero it is not. */
  private flown = -1;
  private readonly chat: Phaser.GameObjects.Container;
  private readonly panel: Phaser.GameObjects.Graphics;
  private readonly tag: Phaser.GameObjects.Graphics;
  private readonly name: Text;
  private readonly words: Text;
  private readonly next: Image;
  private readonly reply: Phaser.GameObjects.Container;
  private readonly replyBack: Phaser.GameObjects.Graphics;
  private readonly replyText: Text;
  private readonly skipBack: Phaser.GameObjects.Graphics;
  private readonly skip: Text;
  private readonly fireworks: Fireworks;
  private readonly truckHop = new Spring(story.hopStiffness, story.hopDamping);
  private readonly rise = new Spring(story.riseStiffness, story.riseDamping);
  private place!: Layout;
  private spread!: StoryPlace;
  /** The same screen for scenes that open to the left and to the right. */
  private sides!: Readonly<Record<Side, StoryPlace>>;
  /** Where the inside of the truck hangs while Chasen pushes, and when the window is open. */
  private pushY = 0;
  private openY = 0;
  private readonly sky = { x: 0, y: 0, w: 0, h: 0 };
  private line: StoryLine | null = null;
  private shot: Shot | null = null;
  private who: Speaker | null = null;
  private at = -1;
  /** The whole sentence was asked for, and shows with the next frame. */
  private finishing = false;
  private told = 0;
  /** Which story is open. */
  private tale = -1;
  private lineAge = 0;
  private rest = 0;
  private shotAge = 0;
  private clock = 0;
  private open = false;
  /** Whether this line comes with a new picture. */
  private opening = false;
  /** Seconds this line has waited for its picture or its speaker. */
  private held = 0;
  private tidied = 0;
  private wanted: ReadonlySet<ArtName> = new Set();
  /** A painting can arrive after its day is over. Then the next quiet moment tidies up again. */
  private readonly arrived = (name: ArtName) => {
    if (isScene(name) && !this.wanted.has(name)) this.tidied = 0;
  };

  constructor(private readonly scene: Phaser.Scene, bloomed: (size: number) => void, private readonly pictures: PictureQueue) {
    const art = (this.art = new ArtSheet(scene));
    drawParts(art);
    const { add } = scene;
    scene.textures.on('addtexture', this.arrived);
    this.back = add.graphics();
    this.before = this.scenic();
    this.painting = this.scenic();
    this.alive = new LivePainting(scene);
    this.truck = this.scenic('intro-truck');
    this.sleepers = this.scenic('intro-two-asleep');
    this.cloth = this.scenic('intro-cloth');
    this.flying = this.scenic('intro-cloth-fly');
    this.rig = picture(scene, 'rig-1');
    for (const layer of [this.truck, this.sleepers, this.cloth]) layer.setOrigin(0.5, CANVAS.ground / CANVAS.h).setPosition(0, CANVAS.ground);
    this.stage = add.container(0, 0, [this.scenic('intro-back').setOrigin(WIDE, 0), this.truck, this.sleepers, this.rig, this.cloth, this.flying]);
    this.shutter = this.scenic('intro-shutter').setOrigin(0.5, 0);
    this.nose = this.scenic('intro-nose').setOrigin(0.5, 0);
    this.happy = picture(scene, 'chasen-cheer');
    const behind = this.scenic('intro-back').setOrigin(WIDE, 0).setScale(0.9).setPosition(0, 190);
    this.inside = add.container(0, 0, [behind, this.shutter, this.scenic('intro-inside').setOrigin(WIDE, 0), this.nose, this.happy]);
    this.layers = [this.stage, this.inside];
    this.motes = Array.from({ length: MOTES }, () => art.image('petal').setVisible(false));
    this.bubble = art.image('snore').setVisible(false);
    this.stage.add(this.bubble);

    this.fireworks = new Fireworks(scene, bloomed);
    this.page = add.graphics();
    this.crest = picture(scene, 'usucha');
    this.title = label(scene, 30);
    this.subtitle = label(scene, 19);
    this.cat = new SoftCat(scene, 'grandma-idle');
    this.panel = add.graphics();
    this.tag = add.graphics();
    this.paws = add.graphics();
    this.name = label(scene, 14);
    this.words = label(scene, 18, 'left').setLineSpacing(5).setOrigin(0, 0);
    this.next = art.image('next');
    this.replyBack = add.graphics();
    this.replyText = label(scene, 18);
    this.reply = add.container(0, 0, [this.replyBack, this.replyText]);
    this.chat = add.container(0, 0, [this.panel, this.tag, this.name, this.words, this.next, this.reply]);
    this.action = new ActView(scene);
    this.skipBack = add.graphics();
    this.skip = label(scene, 15).setText('Skip');
    this.space = add
      .container(0, 0, [
        this.back, this.before, this.painting, ...(this.alive.mesh ? [this.alive.mesh] : []), this.stage, this.inside, ...this.fireworks.images, this.page, ...this.motes, this.crest, this.title, this.subtitle,
        this.cat.mesh, this.chat, this.paws, this.action.space, this.skipBack, this.skip,
      ])
      .setDepth(DEPTH.story)
      .setVisible(false);
  }

  layout(layout: Layout): void {
    this.place = layout;
    const { width, height, density, ui } = layout;
    this.sides = { left: storyPlace(layout, 'left'), right: storyPlace(layout, 'right') };
    const { unit, picture: frame, box: chatBox, skip } = (this.spread = this.sides[this.shot ? sideOf(this.shot) : 'right']);
    this.art.paint(density);
    this.action.layout(layout, this.spread);
    this.fireworks.paint(density);
    sharpen([this.words, this.skip, this.name, this.replyText, this.title, this.subtitle], density);
    this.page.clear().fillStyle(COLOUR.dawn).fillRect(0, 0, width, height);
    this.crest.setPosition(width / 2, height * 0.42 - 34).setScale(story.crest / this.crest.width);
    this.title.setPosition(width / 2, height * 0.42);
    this.subtitle.setPosition(width / 2, height * 0.42 + 38);

    this.lookAround();
    this.inside.setScale(layersScale(frame, LOOKS.open)).setX(layersMiddle(frame, LOOKS.open));
    this.pushY = layersTop(frame, LOOKS.push);
    this.openY = layersTop(frame, LOOKS.open);

    const { w, h } = chatBox;
    this.panel.clear();
    this.panel.fillStyle(COLOUR.ink, HEM.shade).fillRoundedRect(-w / 2, -h / 2 + HEM.drop * unit, w, h, CHAT.radius * unit);
    bubbleBox(this.panel, -w / 2, -h / 2, w, h, CHAT.radius * unit);
    hem(this.panel, w - 2 * HEM.inset * unit, h - 2 * HEM.inset * unit, (CHAT.radius - HEM.inset) * unit, unit);
    this.words.setPosition(-w / 2 + CHAT.side * unit, -h / 2 + CHAT.top * unit).setWordWrapWidth(w - 2 * CHAT.side * unit);
    this.name.setFontSize(Math.round(14 * unit));
    this.next.setPosition(w / 2 - 22 * unit, h / 2 - 17 * unit);

    this.skipBack.clear();
    bubbleBox(this.skipBack, skip.x - 32 * ui, skip.y - 17 * ui, 64 * ui, 34 * ui, 17 * ui);
    this.skip.setPosition(skip.x, skip.y).setFontSize(Math.round(15 * ui));
    if (this.line) this.write(this.line);
    this.frame(this.painting);
    this.frame(this.before);
    if (this.shot) this.groundFor(groundOf(this.shot));
  }

  /** Lies over the truck, even if it is just fading out. */
  get visible(): boolean {
    return this.space.visible;
  }

  onSkip(x: number, y: number): boolean {
    return this.open && onButton(this.spread.skip, x, y);
  }

  /** A first tap on a sentence that is still being written finishes it. */
  finishLine(now: number): boolean {
    // What the player has not even seen yet must not be skipped by a second fast tap.
    if (now !== this.at || this.finishing || this.rest > 0) return true;
    if (!this.line || this.shot === 'title' || this.told >= this.line.text.length) return false;
    if (this.holds) return true;
    const wait = waitOf(this.line);
    if (this.lineAge < wait) {
      // An impatient tap brings the end of the gust, never a sentence about something that is still covered.
      this.lineAge = wait;
      this.shotAge = Math.max(this.shotAge, story.gustSeconds);
      return true;
    }
    this.told = this.line.text.length;
    this.finishing = true;
    this.lineAge = Math.max(this.lineAge, wait + 1 / story.chatSpeed);
    return true;
  }

  update(snapshot: DaySnapshot, dtMs: number): void {
    const { screen, storyLine, ending, joins, day, upgrades, tasting, act } = snapshot;
    const dt = dtMs / 1000;
    // From the map another story can open in the same moment.
    const scene = day * 2 + Number(ending);
    const opens = screen === 'story' && (!this.open || scene !== this.tale);
    this.open = screen === 'story';
    if (opens) {
      this.tale = scene;
      this.tidy(day, ending, joins);
      this.start(upgrades, ending);
      if (snapshot.painted) swap(this.rig, rigPaint(snapshot, 'rig-8')).setScale(story.rigWidth / this.rig.width);
    }
    if (!this.open) {
      // Grandma's first bowl is in the middle of the story: its pictures are needed again soon.
      if (!this.space.visible) return tasting || snapshot.film?.again ? undefined : this.tidy(day, true, joins);
      this.space.setAlpha(this.space.alpha - dt * story.fade);
      this.cat.mesh.setAlpha(Math.min(this.cat.mesh.alpha, solid(this.space.alpha)));
      this.paws.setAlpha(Math.min(this.paws.alpha, solid(this.space.alpha)));
      if (this.space.alpha <= 0) this.space.setVisible(false);
      return;
    }
    this.clock += dt;
    if (this.space.alpha < 1) this.space.setAlpha(Math.min(1, this.space.alpha + dt * story.fade));
    if (storyLine !== this.at) {
      this.at = storyLine;
      const line = linesOf({ day, ending, joins })[storyLine];
      if (line) this.tell(line);
    }
    if (this.holds) this.held += dt;
    else this.lineAge += dt;
    this.shotAge += dt;
    this.playShot(dt);
    if (act) {
      this.chat.setVisible(false);
      this.cat.mesh.setVisible(false);
      this.paws.setVisible(false);
      return this.action.update(act, this.shot === 'fog', dt, this.place, this.spread);
    }
    this.playChat(dt);
  }

  destroy(): void {
    this.scene.textures.off('addtexture', this.arrived);
    this.cat.destroy();
    this.fireworks.destroy();
    this.space.destroy();
    this.art.destroy();
  }

  /** A picture whose painting may still be on its way. It stays clear until then. */
  private scenic(name: ArtName | null = null): Image {
    const image = this.scene.add.image(0, 0, NOTHING);
    this.scenics.push({ image, name });
    return image;
  }

  /** The words wait for a painting on a slow connection, but not for ever. */
  private get waits(): boolean {
    const name = this.shot && PAINTED[this.shot];
    return !!name && !this.scene.textures.exists(name) && this.shotAge < story.loadPatience;
  }

  /** Nobody speaks before they can be seen, but this does not wait for ever either. */
  private get holds(): boolean {
    const { shot, who, mood = 'idle' } = this.line ?? {};
    return this.waits || (!!shot && !!who && !this.speaksInside(shot, who) && !this.faceOf(who, mood) && this.held < story.loadPatience);
  }

  /** Gives every scenic picture its painting as soon as that is loaded. */
  private hang(): void {
    for (const one of this.scenics) {
      if (!one.name || one.image.texture.key === one.name || !this.scene.textures.exists(one.name)) continue;
      const { originX, originY } = one.image;
      one.image.setTexture(one.name).setOrigin(originX, originY);
      if (one.image === this.painting) {
        this.frame(one.image);
        this.groundFor(one.name);
        this.shotAge = 0;
        one.image.setData('born', this.clock);
        // The speaker may be in it: then the box points there now.
        if (this.line) this.write(this.line);
      } else if (one.name === 'intro-back') this.groundFor(this.shot ? groundOf(this.shot) : null);
    }
  }

  private show(image: Image, name: ArtName | null): void {
    const one = this.scenics.find((other) => other.image === image)!;
    one.name = name;
    if (!name || !this.scene.textures.exists(name)) image.setTexture(NOTHING);
  }

  /** Keeps the scenes that are left of this day, and lets go of the rest. Once the morning is told, the next day may come. */
  private tidy(day: number, told: boolean, joins: boolean): void {
    const now = day * 2 + (told ? 1 : 0);
    if (this.tidied === now) return;
    this.tidied = now;
    // Keep the festival paintings for their own day, including the reveal after the cloth.
    const preview = told && day + 1 < AOMORI_START;
    const scenes = (this.wanted = new Set([...scenesFor(day, told, joins), ...(preview ? scenesFor(day + 1, false, joins) : [])]));
    for (const { image, name } of this.scenics) if (name && !scenes.has(name)) image.setTexture(NOTHING);
    if (this.alive.name && !scenes.has(this.alive.name)) this.alive.rest();
    // The last speaker may be leaving, too.
    this.cat.show('grandma-idle');
    this.pictures.keep(scenes);
  }

  private start(upgrades: DaySnapshot['upgrades'], ending: boolean): void {
    // After a day the story comes up softly. Before one, the evening above it is what fades.
    this.space.setVisible(true).setAlpha(ending ? 0 : 1);
    this.at = -1;
    this.shot = null;
    this.who = null;
    this.alive.rest();
    for (const old of [this.before, this.painting, this.stage, this.inside]) old.setVisible(false);
    for (const { part, picture: name } of RIGS) if (!part || upgrades[part] > 0) swap(this.rig, name);
    this.rig.setScale(story.rigWidth / this.rig.width).setPosition(0, CANVAS.ground);
  }

  private tell(line: StoryLine): void {
    this.action.hide();
    this.line = line;
    this.lineAge = this.told = this.held = 0;
    this.rest = 0;
    this.opening = this.at === 0 || line.shot !== this.shot;
    if (line.shot !== this.shot) this.cutTo(line.shot);
    const who = line.who ?? null;
    if (who !== this.who) {
      this.who = who;
      this.rise.reset();
      this.cat.calm();
    } else if (who) this.cat.knock(story.talkKnock);
    this.write(line);
  }

  private cutTo(shot: Shot): void {
    this.shot = shot;
    this.shotAge = 0;
    const side = sideOf(shot);
    this.spread = this.sides[side];
    const name = PAINTED[shot];
    [this.before, this.painting] = [this.painting, this.before];
    this.space.moveBelow(this.before as never, this.painting as never);
    // What moved a moment ago goes on under the new painting until that one covers it.
    if (this.alive.moves(this.painting)) this.alive.rest();
    if (this.alive.mesh) this.space.moveBelow(this.alive.mesh as never, this.painting as never);
    this.painting.setVisible(!!name).setAlpha(0);
    this.painting.setData('shot', shot).setData('side', side).setData('born', this.clock);
    this.show(this.painting, name ?? null);
    this.groundFor(groundOf(shot));
    const around = !name && shot !== 'title' && shot !== 'open';
    // What was there before melts away in `playLayers`.
    for (const [part, here] of [[this.stage, around], [this.inside, shot === 'open']] as const) {
      part.setData('here', here).setData('melts', here && !part.visible);
      if (here) part.setVisible(true).setAlpha(1);
    }
    if (around) {
      const home = shot === 'home';
      this.lookAround();
      this.rig.setVisible(home);
      this.truck.setVisible(!home);
      this.sleepers.setVisible(shot === 'asleep' || shot === 'awake');
      this.cloth.setVisible(shot === 'cloth' || shot === 'gust');
      this.show(this.sleepers, shot === 'awake' ? 'intro-two-awake' : 'intro-two-asleep');
      if (shot === 'awake') this.truckHop.push(story.wakeHop);
    }
    // Someone who taps early still sees the cloth fly out of the picture.
    if (shot !== 'asleep') this.flown = -1;
    this.flying.setVisible(this.flown >= 0);
    const air = AIR[shot];
    for (const mote of this.motes) {
      mote.setVisible(!!air);
      if (air) this.art.use(mote, air);
    }
    if (shot === 'snowcheese' && !CALM) {
      const { flakes, steam } = story.lodge;
      for (let i = 0; i < flakes.length + steam.length; i++) this.art.use(this.motes[i + 1]!, i < flakes.length ? 'snow' : 'wisp');
    }
    if (lamps[shot] || shot === 'torn') this.art.use(this.motes[0]!, shot === 'torn' ? 'lastDrop' : 'glow');
    if (SCENES[shot]?.steam) {
      for (let i = 0; i < FEW.wisp!; i++) this.art.use(this.motes[i]!, 'wisp');
    }
  }

  /** While a painting is still on its way, its frame has the colour of its floor. */
  private groundFor(name: ArtName | null): void {
    const { x, y, w, h } = this.spread.picture;
    let colour: number = COLOUR.dawn;
    if (name && this.scene.textures.exists(name)) {
      const { width, height } = this.scene.textures.get(name).getSourceImage() as { width: number; height: number };
      colour = this.scene.textures.getPixel(Math.floor(width / 2), height - 6, name)?.color ?? colour;
    }
    this.back.clear().fillStyle(colour).fillRect(x - w / 2, y - h / 2, w, h);
  }

  /** Fills the screen with a painting. */
  private frame(image: Image): void {
    image.setData('size', coverScale(this.spread.picture, SHEET.w, SHEET.h)).setOrigin(0.5, 0);
  }

  /** The small truck at home is seen from closer than the big one under its cloth. */
  private lookAround(): void {
    const { picture: frame } = this.spread;
    const look = this.shot === 'home' ? LOOKS.home : LOOKS.around;
    this.stage.setScale(layersScale(frame, look)).setPosition(layersMiddle(frame, look), layersTop(frame, look));
  }

  private write({ shot, text, who, title, answer }: StoryLine): void {
    const page = title !== undefined;
    this.page.setVisible(page);
    this.crest.setVisible(page);
    this.title.setVisible(page).setText(title ?? '');
    this.subtitle.setVisible(page).setText(page ? text : '');
    this.chat.setVisible(!page);
    const { unit, box: { w, h } } = this.spread;
    this.tag.clear();
    this.name.setText(who ? CAST[who] : '');
    if (who && this.speaksInside(shot, who)) {
      // The box points at the painting.
      const { at, half, out } = CHAT.tail;
      const way = sideOf(shot) === 'right' ? -1 : 1;
      const [edge, y, tip] = [(way * w) / 2, (at - 0.5) * h, half * unit];
      this.tag.fillStyle(COLOUR.paper).fillTriangle(edge - way * 3, y - tip, edge - way * 3, y + tip, edge + way * out * unit, y);
      this.tag.lineStyle(3, COLOUR.ink).beginPath().moveTo(edge, y - tip).lineTo(edge + way * out * unit, y).lineTo(edge, y + tip).strokePath();
    }
    if (who) {
      const wide = this.name.width + 2 * CHAT.tagSide * unit;
      const left = w / 2 - CHAT.tagEnd * unit - wide;
      const tall = CHAT.tag * unit;
      this.tag.fillStyle(COLOUR.leaf).fillRoundedRect(left, -h / 2 - tall / 2, wide, tall, tall / 2).lineStyle(2.6, COLOUR.ink).strokeRoundedRect(left, -h / 2 - tall / 2, wide, tall, tall / 2);
      this.name.setPosition(left + wide / 2, -h / 2);
    }
    this.reply.setVisible(!!answer);
    if (!answer) return;
    this.replyText.setFontSize(Math.round(18 * unit)).setText(answer);
    const wide = this.replyText.width + 52 * unit;
    const tall = 44 * unit;
    this.replyBack.clear().fillStyle(COLOUR.leaf).fillRoundedRect(-wide / 2, -tall / 2, wide, tall, tall / 2).lineStyle(3, COLOUR.ink).strokeRoundedRect(-wide / 2, -tall / 2, wide, tall, tall / 2);
    this.reply.setPosition(w / 2 - wide / 2 - 14 * unit, h / 2 - 12 * unit);
  }

  private playShot(dt: number): void {
    // A painting that arrives now starts its time again.
    this.hang();
    const { shot, clock, shotAge, painting, before } = this;
    if (!shot) return;
    const shows = smooth(Math.min(1, shotAge * story.cutSpeed));
    // A slow drift keeps a painting alive.
    this.drift(painting);
    this.drift(before);
    // A painting lies below the layers of the opening: they melt away from it.
    if (PAINTED[shot]) painting.setAlpha(this.stage.visible || this.inside.visible ? 1 : shows);
    this.playLayers(this.waits ? 0 : shows);
    if (before.visible && !this.waits && shotAge * story.cutSpeed > 1) before.setVisible(false);
    this.playPainting(shot, shows >= 1, dt);
    if (shot === 'title') {
      this.title.setAlpha(shows).setScale(0.92 + 0.08 * shows);
      this.crest.setAlpha(shows).setRotation(Math.sin(clock * story.nextBob * 0.5) * story.tilt * 2);
      this.subtitle.setAlpha(smooth(Math.min(1, Math.max(0, shotAge * story.cutSpeed - 0.6))));
    }
    if (this.stage.getData('here')) this.playTruck(dt);
    if (this.inside.getData('here')) this.playShutter();
    this.playAir(AIR[shot]);
    if (lamps[shot] || shot === 'torn') this.playLight(shot);
    if (shot === 'snowcheese' && !CALM) this.playLodge();
    this.playSky(dt);
  }

  /** The layers of the opening melt in and out like the paintings. The inside of the truck covers its outside. */
  private playLayers(shows: number): void {
    for (const part of this.layers) {
      if (!part.visible) continue;
      if (part.getData('here')) part.setAlpha(part.getData('melts') ? shows : 1);
      else if (shows >= 1) part.setVisible(false);
      else if (part === this.inside || !this.inside.getData('here')) part.setAlpha(Math.min(part.alpha, 1 - shows));
    }
  }

  /** The first line of the river is still quiet. Then it blooms for as long as the player wants to look. */
  private playSky(dt: number): void {
    const { shot, at, painting } = this;
    if (shot !== 'river') return this.fireworks.clear();
    const { sky, spread: { picture: frame } } = this;
    const tall = painting.displayHeight;
    // The sky of the painting, as far as the screen shows it.
    sky.x = frame.x - frame.w / 2;
    sky.w = frame.w;
    sky.y = Math.max(frame.y - frame.h / 2, painting.y + tall * SKY.top);
    sky.h = painting.y + tall * SKY.bottom - sky.y;
    this.fireworks.update(dt, sky, at > 0 ? TUNING.fireworks.showEvery : 0, (TUNING.fireworks.showSize * this.catsWide) / SKY.wide);
  }

  /** The still painting fades in first. Then its cats start to breathe. */
  private playPainting(shot: Shot, full: boolean, dt: number): void {
    const { alive, painting, line } = this;
    if (!alive.mesh) return;
    const name = PAINTED[shot] ?? null;
    if (full && !this.waits && alive.name !== name) {
      alive.rest();
      const scene = SCENES[shot];
      if (name && scene && (scene.cats.length || scene.swings) && painting.texture.key === name) {
        alive.wake(painting, name, scene, sideOf(shot));
        this.space.moveAbove(alive.mesh as never, painting as never);
      }
    }
    alive.update(dt, line?.who ?? null, !!line && this.told < line.text.length);
  }

  private drift(image: Image): void {
    if (!image.visible) return;
    const shot = image.getData('shot') as Shot;
    const still = CALM || shot === 'draw';
    const clock = still ? 0 : this.clock;
    const { picture: frame } = this.spread;
    // The camera comes a little closer in the first seconds of a scene, and then it only breathes.
    const arrives = still ? 0 : 1 - smooth(Math.min(1, (this.clock - (image.getData('born') as number)) / story.arriveSeconds));
    const scale = (image.getData('size') as number) * (story.zoom - arrives * story.arrive + Math.sin(clock * story.driftSpeed) * story.breath);
    image.setScale(paintingScaleX(shot, frame, scale), paintingHeight(shot, frame, SHEET.h * scale) / SHEET.h);
    const sway = paintingSway(shot, image.scaleX, story.drift * (1 + Math.sin(clock * story.driftSpeed * 0.7)));
    image.setPosition(
      paintingLeft(frame, image.displayWidth, image.getData('side') as Side, sway) + image.displayWidth / 2,
      paintingTop(frame, image.displayHeight, focusOf(shot)),
    );
  }

  /** The first mote lights the stove. The others stay in the coordinates of the painting as it drifts. */
  private playLodge(): void {
    const { painting, clock } = this;
    const { flakes, steam, top, fall, drift, seconds, tea, rise, curl, scale, alpha } = story.lodge;
    for (let i = 0; i < flakes.length + steam.length; i++) {
      const mote = this.motes[i + 1]!;
      const snow = i < flakes.length;
      const t = (clock / (snow ? seconds : story.steamSeconds) + (snow ? i / flakes.length : (i - flakes.length) / steam.length)) % 1;
      const x = (snow ? flakes[i]! : steam[i - flakes.length]!) + Math.sin(t * TAU) * (snow ? drift : curl);
      const y = snow ? top + fall * t : tea - rise * t;
      const size = scale * this.art.unit;
      mote.setVisible(painting.texture.key === PAINTED.snowcheese)
        .setPosition(painting.x + (x - SHEET.w / 2) * painting.scaleX, painting.y + y * painting.scaleY)
        .setScale(size * painting.scaleX, size * painting.scaleY).setRotation(0).setAlpha(Math.sin(t * Math.PI) * alpha * painting.alpha);
    }
  }

  /** Reuse one of the rain sprites. The drop falls just once, even across several taps. */
  private playLight(shot: Shot): void {
    const { painting, shotAge } = this;
    const mote = this.motes[0]!;
    const lamp = lamps[shot];
    const { candle, drop } = story9;
    const t = (shotAge - drop.wait) / drop.seconds;
    const show = painting.texture.key === PAINTED[shot] && (lamp || (!CALM && t >= 0 && t < 1));
    mote.setVisible(!!show);
    if (!show) return;
    const x = lamp ? lamp.x : drop.x;
    const y = lamp ? lamp.y : lerp(drop.y, drop.ground, t * t);
    const alpha = lamp ? candle.light + (CALM ? 0 : candle.breath * Math.sin(TAU * this.clock / candle.seconds)) : Math.sin(Math.PI * t);
    const size = 2 * (lamp ? lamp.radius : drop.radius) / mote.width;
    mote.setPosition(painting.x + (x - SHEET.w / 2) * painting.scaleX, painting.y + y * painting.scaleY)
      .setScale(size * painting.scaleX, size * painting.scaleY).setRotation(0).setAlpha(alpha * painting.alpha);
  }

  private playTruck(dt: number): void {
    const { clock, shot, shotAge, cloth, flying, truck, sleepers } = this;
    const hop = this.truckHop.to(0, dt);
    truck.setScale(1 - hop * 0.4, 1 + hop);
    // Two sleepers breathe behind the glass.
    const breath = shot === 'asleep' ? Math.sin(clock * story.sleepSpeed) * story.sleepBreath : 0;
    sleepers.setScale(1 - hop * 0.4, 1 + hop + breath);
    this.bubble.setVisible(shot === 'asleep');
    if (shot === 'asleep') this.bubble.setPosition(story.bubble.x, story.bubble.y).setScale((0.55 + 0.45 * Math.sin(clock * story.sleepSpeed)) * story.bubble.size * this.art.unit);
    if (flying.visible) this.fly(dt);
    if (!cloth.visible) return;
    if (shot === 'cloth') {
      const puff = Math.sin(clock * story.clothSpeed);
      cloth.setScale(1 + puff * story.clothPuff, 1 + puff * story.clothPuff * 1.4).setRotation(0);
      return;
    }
    // The gust: three stronger and stronger pulls, then it lets go.
    const t = Math.min(1, shotAge / story.gustSeconds);
    const pull = Math.sin(t * TAU * 2.5) * t;
    cloth.setScale(1 + Math.abs(pull) * 0.05, 1 + pull * 0.09).setRotation(pull * 0.04);
    if (t < 1) return;
    cloth.setVisible(false);
    this.truckHop.push(story.gustHop);
    this.flown = 0;
    this.flying.setVisible(true);
    this.fly(0);
  }

  private fly(dt: number): void {
    this.flown += dt;
    const { flown } = this;
    const f = flown / story.flySeconds;
    if (f >= 1) {
      this.flown = -1;
      this.flying.setVisible(false);
      return;
    }
    this.flying.setPosition(-20 + f * story.flyFar, 640 - Math.sin(f * Math.PI * 0.8) * 520).setRotation(-0.35 + f * 1.3 + Math.sin(flown * 9) * 0.12).setScale(1 - f * 0.35, (1 - f * 0.35) * (0.85 + 0.2 * Math.sin(flown * 11)));
  }

  /** Chasen pushes the shutter up from below, climbs on the counter, and with one last push it snaps open. */
  private playShutter(): void {
    const t = Math.min(1, Math.max(0, (this.shotAge - story.shutterWait) / story.shutterSeconds));
    const climb = smooth(Math.min(1, t / 0.72));
    const snap = Math.max(0, (t - 0.72) / 0.28);
    const up = climb * 0.5 + (snap > 0 ? 0.5 * pop(snap) : 0);
    this.shutter.setPosition(0, 330 - up * 520);
    // The view follows him up: first his feet are seen, then the whole window.
    this.inside.setY(lerp(this.pushY, this.openY, climb));
    const strain = t > 0 && snap === 0 ? Math.sin(this.clock * 26) * 0.008 : 0;
    const edge = 330 + 544 - climb * 260;
    const hop = Math.abs(Math.sin(Math.min(1, snap) * Math.PI)) * 40;
    this.happy.setVisible(false);
    if (snap < 1) {
      this.nose.setVisible(true).setPosition(0, edge - 16 - hop).setScale(1.06 + strain, 1.06 - strain);
      return;
    }
    // Done! He cheers on the counter.
    const cheer = Math.abs(Math.sin(this.clock * story.cheerSpeed));
    this.nose.setVisible(false);
    this.happy.setVisible(true).setPosition(0, 1160 - cheer * 34).setScale(1.02 - cheer * 0.03, 0.97 + cheer * 0.06);
  }

  /** How much of the screen's width the cats of a painting take. The rest is quiet scenery. */
  private get catsWide(): number {
    return SHEET.part * coverScale(this.spread.picture, SHEET.w, SHEET.h);
  }

  private playAir(air: Air | undefined): void {
    if (!air) return;
    const { place, painting } = this;
    const clock = CALM ? 0 : this.clock;
    const { width, height } = place;
    const few = FEW[air] ?? MOTES;
    const scene = this.shot && SCENES[this.shot];
    // Steam rises where the cats are.
    const cats = this.catsWide;
    const from = this.shot && sideOf(this.shot) === 'left' ? width - cats : 0;
    const gust = this.shot === 'gust' ? story.gustAir : 1;
    for (let i = 0; i < MOTES; i++) {
      const mote = this.motes[i]!;
      const own = (i * 0.618) % 1;
      if (scene?.steam && i < FEW.wisp!) {
        const [x, y, rise] = scene.steam[i % scene.steam.length]!;
        const t = (clock / story.steamSeconds + own) % 1;
        mote.setPosition(painting.x + (x - SHEET.w / 2 + 24 * Math.sin(t * TAU + i)) * painting.scaleX,
          painting.y + (y - t * rise) * painting.scaleY).setRotation(0).setScale(this.art.unit * 1.2)
          .setAlpha(Math.sin(t * Math.PI) * 0.7 * painting.alpha);
      } else if (scene?.window) {
        // All the falling snow stays outdoors, behind the stove.
        const pane = scene.window;
        const t = (clock / story.steamSeconds + own) % 1;
        mote.setPosition(painting.x + (pane.x + own * pane.w - SHEET.w / 2) * painting.scaleX,
          painting.y + (pane.y + t * pane.h) * painting.scaleY).setRotation(0).setScale(this.art.unit * 0.48)
          .setAlpha(i < FEW.petal! ? Math.sin(t * Math.PI) * painting.alpha : 0);
      } else if (this.shot === 'snow' && i === 0) {
        // One flake comes to rest between Chasen's ears.
        const landed = CALM ? 1 : smooth(this.shotAge / story.steamSeconds);
        mote.setPosition(painting.x + (2015 - SHEET.w / 2) * painting.scaleX,
          painting.y + (160 + 305 * landed) * painting.scaleY).setRotation(0).setScale(this.art.unit).setAlpha(painting.alpha);
      } else if (air === 'drop') {
        const t = (clock * story.rainSpeed + own) % 1;
        mote.setPosition((((i * 0.37) % 1) * 1.15 - t * 0.08) * width, t * height * 0.94).setRotation(0.12).setAlpha(0.55).setScale(this.art.unit);
      } else if (air === 'petal' || air === 'maple' || air === 'snow') {
        const t = ((clock * gust) / (story.petalSeconds * (1 + (i % 3) * 0.25)) + own) % 1;
        mote.setPosition((1.1 - ((i * 0.37) % 0.8) - t * 0.6 * (gust > 1 ? -1.4 : 1) + Math.sin(t * TAU * 2 + i) * 0.04) * width, t * height);
        mote.setRotation(t * TAU * 2 + i).setAlpha(i < few || gust > 1 ? Math.min(1, t * 8, (1 - t) * 8) : 0).setScale(this.art.unit * (1 + (i % 3) * 0.25), this.art.unit * (0.5 + 0.6 * Math.abs(Math.cos(t * TAU * 3 + i))));
      } else if (air === 'light') {
        const t = clock / story.petalSeconds + own * 4;
        mote.setPosition((0.05 + own * 0.9 + Math.sin(t * TAU * 0.5) * 0.03) * width, (0.1 + ((i * 0.23) % 0.75) + Math.sin(t * TAU * 0.8) * 0.02) * height);
        mote.setRotation(0).setAlpha(i < few ? 0.3 + 0.5 * Math.max(0, Math.sin(t * TAU)) : 0).setScale(this.art.unit * (0.8 + (i % 3) * 0.25));
      } else {
        const t = (clock / story.steamSeconds + own) % 1;
        mote.setPosition(from + (0.3 + (i % 2) * 0.4 + Math.sin(t * TAU + i) * 0.03) * cats, (0.5 - t * 0.35) * height).setRotation(0).setAlpha(i < few ? Math.sin(t * Math.PI) * 0.6 : 0).setScale(this.art.unit * 1.6);
      }
    }
  }

  /** Breaks a sentence into lines. The type gets a little smaller until they all fit, also above an answer. */
  private wrap(line: StoryLine): string {
    const { text, answer } = line;
    const { unit, box: { h } } = this.spread;
    const room = h - (CHAT.top + (answer ? CHAT.answer : CHAT.bottom)) * unit;
    for (let size = Math.round((streetCall(line) ? story9.call.type : story.type) * unit); ; size--) {
      this.words.setFontSize(size);
      const lines = this.words.getWrappedText(text);
      if (size <= story.smallType || lines.length * (size * 1.2 + 5) <= room) return lines.join('\n');
    }
  }

  private playChat(dt: number): void {
    const { line, cat, chat, paws, clock, words, spread: { unit, box: chatBox, cat: seat } } = this;
    if (!line || line.title !== undefined) {
      cat.mesh.setVisible(false);
      paws.setVisible(false);
      return;
    }
    // The chat box fades in with a new picture, and after waiting for a speaker.
    const wait = waitOf(line);
    const up = smooth(Math.min(1, Math.max(0, this.lineAge - wait) * story.chatSpeed));
    const fresh = this.opening || this.held > 0 ? up : 1;
    chat.setPosition(chatBox.x, chatBox.y + (1 - fresh) * 30).setAlpha(fresh);
    if (this.lineAge > wait) this.told = Math.min(line.text.length, this.told + dt * story.letters);
    const shown = Math.floor(this.told);
    // Whole words keep their place, because the text wraps once and is only cut short.
    if (words.getData('line') !== line || words.getData('wide') !== chatBox.w || words.getData('high') !== chatBox.h) {
      words.setData('line', line).setData('wide', chatBox.w).setData('high', chatBox.h).setData('text', this.wrap(line)).setData('shown', -1);
    }
    const done = shown >= line.text.length;
    if (words.getData('shown') !== shown) {
      words.setData('shown', shown).setText(done ? words.getData('text') as string : (words.getData('text') as string).slice(0, shown));
      if (done && streetCall(line)) this.rest = story9.call.rest;
    } else if (this.rest > 0) this.rest = Math.max(0, this.rest - dt);
    this.finishing = false;
    this.next.setAlpha(follow(this.next.alpha, done && !line.answer && !this.rest ? 1 : 0, story.nextLag, dt));
    this.next.y = chatBox.h / 2 - 17 * unit + Math.sin(clock * story.nextBob) * story.nextRise;
    if (line.answer) this.reply.setAlpha(follow(this.reply.alpha, done ? 1 : 0, story.nextLag, dt)).setScale(1 + Math.sin(clock * story.nextBob) * story.replyPulse);
    else this.reply.setAlpha(0);

    const face = line.who && !this.speaksInside(line.shot, line.who) && this.faceOf(line.who, line.mood ?? 'idle');
    cat.mesh.setVisible(!!face);
    paws.setVisible(!!face);
    if (!face) return;
    const talks = !done && line.who !== 'chasen';
    cat.show(face);
    // It comes up when the box can hide its lower half.
    const hides = solid(Math.min(fresh, this.space.alpha));
    const rise = this.rise.to(hides > 0 ? 1 : 0, dt);
    // Never under the skip button, however wide the cat is.
    const size = Math.min((seat.h * cat.even) / HALF / cat.height, seat.w / cat.width);
    const middle = seat.x + (cat.width * size) / 2;
    // The lower half is behind the box, and the cat comes up from there without showing below it.
    const hidden = cat.height * size * (1 - HALF);
    const seen = Math.min(1, Math.max(0, rise) * 1.5) * hides;
    cat.mesh.setScale(size).setPosition(middle, chat.y - chatBox.h / 2 + hidden + (1 - rise) * Math.max(0, chatBox.h - hidden - PAWS.rest)).setAlpha(seen);
    if (line.who) this.dressPaws(line.who, face);
    paws.setPosition(middle, chat.y - chatBox.h / 2).setScale(size, size * Math.min(1.1, rise)).setAlpha(seen);
    const sad = line.mood === 'sad';
    const beat = talks ? Math.sin(clock * story.talkSpeed) : 0;
    cat.pose.nod = (sad ? story.sadNod : 0) + beat * story.talkNod;
    cat.pose.tilt = Math.sin(clock * (sad ? 0.8 : 1.4)) * story.tilt + (talks ? Math.sin(clock * story.talkSpeed * 0.37) * story.tilt : 0);
    cat.pose.look = Math.sin(clock * 0.5) * 0.25;
    cat.pose.ear = sad ? story.sadEar : 0;
    cat.pose.breath = Math.sin(clock * 2.1) * story.bellyBreath;
    cat.settle(dt);
  }

  /** Whether the speaker is seen big in the painting. While that is missing, the cat looks over the box after all. */
  private speaksInside(shot: Shot, who: Speaker): boolean {
    const name = PAINTED[shot];
    return !!name && this.scene.textures.exists(name) && speaksThere(shot, who);
  }

  /** Two paws on the edge of the box, in the colour of the feet that are hidden behind it. Drawn in the size of the painted cat. */
  private dressPaws(who: Speaker, face: ArtName): void {
    if (this.dressed === who) return;
    this.dressed = who;
    const { x, y } = PAWS.colour;
    const { apart, wide, high, line } = PAWS;
    const colour = this.scene.textures.getPixel(Math.round(x * this.cat.width / 640), Math.round(y * this.cat.height / 760), face);
    this.paws.clear().fillStyle(colour?.color ?? COLOUR.paper).lineStyle(line, PAWS.ink);
    for (const side of [-1, 1]) this.paws.fillEllipse(side * apart, 0, wide, high).strokeEllipse(side * apart, 0, wide, high);
  }

  /** The face to show now. None while it is still on its way. */
  private faceOf(who: Speaker, mood: Mood): ArtName | undefined {
    const [wish, calm, closed] = facesOf(who, mood);
    const { textures } = this.scene;
    if (mood !== 'idle' && textures.exists(wish)) return wish;
    if (!textures.exists(calm)) return undefined;
    return textures.exists(closed) ? blink(calm, this.clock, 0.3) : calm;
  }
}

/** The pictures of a speaker: the one for this mood, the calm one, which also stands in for a missing mood, and its blink. */
function facesOf(who: Speaker, mood: Mood): Faces {
  const moods = (FACES[who] ??= {});
  return (moods[mood] ??= namesOf(who, mood));
}

/** How much of something behind the chat box may be seen while the box fades: nothing until the box is nearly solid. */
const solid = (alpha: number): number => Math.max(0, 3 * alpha - 2);

type Faces = readonly [ArtName, ArtName, ArtName];
/** Asked for in every frame, so each answer is kept. */
const FACES: Partial<Record<Speaker, Partial<Record<Mood, Faces>>>> = {};

function namesOf(who: Speaker, mood: Mood): Faces {
  const cat = `${who}-chat-idle` in ART ? `${who}-chat` : who;
  // Postie and the twins have seated expressions but no separate chat sheet.
  const calm = (`${cat}-idle` in ART ? `${cat}-idle` : `${cat}-wait`) as ArtName;
  const wish = `${cat}-${mood}`;
  const closed = `${calm}-blink`;
  return [wish in ART ? (wish as ArtName) : calm, calm, closed in ART ? closed as ArtName : calm];
}

/** Seconds until the words of a line begin. The wind blows first. */
function waitOf({ shot }: StoryLine): number {
  return shot === 'gust' ? story.gustSeconds + story.gustPause : 0;
}

/** The picture whose ground goes on below. */
function groundOf(shot: Shot): ArtName | null {
  return PAINTED[shot] ?? (shot === 'title' ? null : 'intro-back');
}

function bubbleBox(pen: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, radius: number): void {
  pen.fillStyle(COLOUR.paper).fillRoundedRect(x, y, w, h, radius).lineStyle(3, COLOUR.ink).strokeRoundedRect(x, y, w, h, radius);
}

/** A row of stitches along a round box, by its middle. */
function hem(pen: Phaser.GameObjects.Graphics, w: number, h: number, radius: number, unit: number): void {
  const [dash, step] = [HEM.stitch * unit, (HEM.stitch + HEM.gap) * unit];
  pen.lineStyle(2 * unit, COLOUR.wallShade);
  const across = w - 2 * radius;
  const down = h - 2 * radius;
  for (const [long, side, lies] of [[across, h / 2, true], [down, w / 2, false]] as const) {
    const many = Math.max(1, Math.round((long + step - dash) / step));
    for (let i = 0; i < many; i++) {
      const from = (i - (many - 1) / 2) * step - dash / 2;
      for (const at of [-side, side]) lies ? pen.lineBetween(from, at, from + dash, at) : pen.lineBetween(at, from, at, from + dash);
    }
  }
}

function drawParts(art: ArtSheet): void {
  art.add('glow', box(96), (pen) => {
    const warm = pen.createRadialGradient(0, 0, 0, 0, 0, 96);
    warm.addColorStop(0, '#fff6ab');
    warm.addColorStop(1, 'rgba(255,203,110,0)');
    pen.fillStyle = warm;
    pen.fillRect(-96, -96, 192, 192);
  });
  art.add('lastDrop', box(10, 16), (pen) => {
    ellipse(pen, 0, 0, 9, 14);
    finish(pen, '#79afce', null);
    ellipse(pen, -3, -3, 2, 4);
    finish(pen, '#fffdf6', null);
  });
  art.add('next', box(12), (pen) => {
    pen.beginPath();
    pen.moveTo(-7, -4);
    pen.lineTo(7, -4);
    pen.lineTo(0, 6);
    pen.closePath();
    finish(pen, INK, INK, 3);
  });
  art.add('petal', box(11, 8), drawPetal);
  art.add('snow', box(9), drawFlake);
  art.add('maple', box(12), drawMaple);
  art.add('drop', box(3, 16), (pen) => {
    pen.beginPath();
    pen.moveTo(0, -13);
    pen.lineTo(0, 13);
    finish(pen, null, '#dfe8ff', 2);
  });
  art.add('light', box(11), (pen) => {
    pen.globalAlpha = 0.35;
    ellipse(pen, 0, 0, 10, 10);
    finish(pen, PAINT.gold, null);
    pen.globalAlpha = 1;
    ellipse(pen, 0, 0, 3.6, 3.6);
    finish(pen, '#fff3c4', null);
  });
  art.add('wisp', box(10, 14), (pen) => {
    pen.beginPath();
    pen.moveTo(0, 11);
    pen.bezierCurveTo(-8, 4, 8, -3, 0, -11);
    finish(pen, null, '#fffdf6', 4.5);
  });
  art.add('snore', box(20), (pen) => {
    pen.globalAlpha = 0.85;
    ellipse(pen, 0, 0, 16, 16);
    finish(pen, '#e6f4ff', '#8fb8d8', 2);
    pen.globalAlpha = 1;
    ellipse(pen, -5, -6, 4, 3);
    finish(pen, '#ffffff', null);
  });
}
