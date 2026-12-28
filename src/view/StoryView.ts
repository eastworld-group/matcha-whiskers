import type * as Phaser from 'phaser';
import { ART, type ArtName } from '../config/art';
import { RIGS } from '../config/content';
import { type Box, type Layout, onButton } from '../config/layout';
import { SCENES } from '../config/scenes';
import { CAST, ENDINGS, STORY } from '../config/story';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, Mood, Shot, Speaker, StoryLine } from '../shared/types';
import { ArtSheet, box, ellipse, finish } from './ArtSheet';
import { Fireworks } from './Fireworks';
import { LivePainting } from './LivePainting';
import { CALM, follow, pop, smooth } from './motion';
import { COLOUR, INK, PAINT } from './palette';
import { blink, hasStray, keepScenes, picture, swap } from './pictures';
import { SoftCat, Spring } from './SoftCat';
import { drawFlake, drawMaple, drawPetal } from './falling';
import { label, sharpen } from './text';
import { backdropsFor } from './TruckView';
import { DEPTH, type DayView } from './View';

const { story } = TUNING;
const TAU = Math.PI * 2;
type Image = Phaser.GameObjects.Image;
type Text = Phaser.GameObjects.Text;

/** The painted layers around the truck all share this canvas. */
const CANVAS = { w: 1024, h: 1855, ground: 1215 };
/** Shots that are one painting. */
const PAINTED: Partial<Record<Shot, ArtName>> = {
  photo: 'story-photo', rain: 'story-rain', spill: 'story-spill', promise: 'story-promise', goodbye: 'story-goodbye',
  tokyo: 'story-tokyo', stall: 'story-stall', letter: 'story-letter', reunion: 'story-reunion', bowls: 'story-bowls',
  map: 'story-map', snow: 'story-snow', lodge: 'story-lodge', carver: 'story-carver', whisk: 'story-whisk', festival: 'story-festival',
  together: 'story-together', note: 'story-note', ferry: 'story-ferry',
  storm: 'story-storm', warm: 'story-warm', friends: 'story-friends', song: 'story-song', newphoto: 'story-newphoto',
  river: 'story-river', under: 'story-under', sparkler: 'story-sparkler',
  fog: 'story-fog', sunrise: 'story-sunrise', teahouse: 'story-teahouse', dance: 'story-dance',
};
/** The layers of the shots that are not one painting. */
const LAYERS: Partial<Record<Shot, readonly ArtName[]>> = {
  cloth: ['intro-back', 'intro-truck', 'intro-cloth'], gust: ['intro-cloth-fly'], asleep: ['intro-two-asleep'], awake: ['intro-two-awake'],
  home: ['intro-back'], open: ['intro-back', 'intro-inside', 'intro-shutter', 'intro-nose'],
};

/** Every painting that this day shows. Once its morning is told, only the place and the ending are left. */
export function scenesFor(day: number, told = false): Set<ArtName> {
  const scenes = new Set<ArtName>(backdropsFor(day));
  for (const { shot, who, mood } of [...(told ? [] : (STORY[day] ?? [])), ...(ENDINGS[day] ?? [])]) {
    if (who) for (const one of facesOf(who, mood ?? 'idle')) scenes.add(one);
    const painted = PAINTED[shot];
    if (painted) scenes.add(painted);
    for (const layer of LAYERS[shot] ?? []) scenes.add(layer);
  }
  return scenes;
}

/** The free part of the sky in the painting of the river, in shares of its height, and the width of a usual phone. */
const SKY = { top: 0.05, bottom: 0.34, wide: 393 };

type Air = 'petal' | 'drop' | 'light' | 'wisp' | 'snow' | 'maple';
const AIR: Partial<Record<Shot, Air>> = {
  title: 'petal', cloth: 'petal', gust: 'petal', asleep: 'petal', awake: 'petal', home: 'petal', goodbye: 'petal', reunion: 'petal',
  rain: 'drop', storm: 'drop', warm: 'drop', friends: 'drop', newphoto: 'petal', teahouse: 'petal', dance: 'light', fog: 'wisp', tokyo: 'light', stall: 'light', letter: 'light', bowls: 'wisp',
  snow: 'snow', carver: 'maple', whisk: 'maple', festival: 'light', together: 'light', ferry: 'petal', sparkler: 'light',
};
const MOTES = 16;
/** Phaser's own clear picture. */
const NOTHING = '__DEFAULT';

/** Animated scenes with chat boxes. The cat who speaks sits on the box. A tap anywhere goes on. */
export class StoryView implements DayView {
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
  private readonly shutter: Image;
  private readonly nose: Image;
  private readonly happy: Image;
  private readonly motes: readonly Image[];
  private readonly bubble: Image;
  private readonly page: Phaser.GameObjects.Graphics;
  /** A bowl of matcha above the name of a chapter. */
  private readonly crest: Image;
  private readonly title: Text;
  private readonly subtitle: Text;
  private readonly cat: SoftCat;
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
  private skipBox: Box = { x: 0, y: 0, w: 0, h: 0 };
  private chatBox: Box = { x: 0, y: 0, w: 0, h: 0 };
  private line: StoryLine | null = null;
  private shot: Shot | null = null;
  private who: Speaker | null = null;
  private at = -1;
  /** The whole sentence was asked for, and shows with the next frame. */
  private finishing = false;
  private told = 0;
  private lineAge = 0;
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
  private readonly arrived = () => {
    if (hasStray(this.scene, this.wanted)) this.tidied = 0;
  };

  constructor(private readonly scene: Phaser.Scene, bloomed: (size: number) => void) {
    const art = (this.art = new ArtSheet(scene));
    drawParts(art);
    const { add } = scene;
    scene.load.on('complete', this.arrived);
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
    this.stage = add.container(0, 0, [this.scenic('intro-back').setOrigin(0.5, 0), this.truck, this.sleepers, this.rig, this.cloth, this.flying]);
    this.shutter = this.scenic('intro-shutter').setOrigin(0.5, 0);
    this.nose = this.scenic('intro-nose').setOrigin(0.5, 0);
    this.happy = picture(scene, 'chasen-cheer');
    const behind = this.scenic('intro-back').setOrigin(0.5, 0).setScale(0.9).setPosition(0, 190);
    this.inside = add.container(0, 0, [behind, this.shutter, this.scenic('intro-inside').setOrigin(0.5, 0), this.nose, this.happy]);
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
    this.name = label(scene, 14);
    this.words = label(scene, 18, 'left').setLineSpacing(5).setOrigin(0, 0);
    this.next = art.image('next');
    this.replyBack = add.graphics();
    this.replyText = label(scene, 18);
    this.reply = add.container(0, 0, [this.replyBack, this.replyText]);
    this.chat = add.container(0, 0, [this.panel, this.tag, this.name, this.words, this.next, this.reply]);
    this.skipBack = add.graphics();
    this.skip = label(scene, 15).setText('Skip');
    this.space = add
      .container(0, 0, [
        this.back, this.before, this.painting, ...(this.alive.mesh ? [this.alive.mesh] : []), this.stage, this.inside, ...this.fireworks.images, this.page, ...this.motes, this.crest, this.title, this.subtitle,
        this.cat.mesh, this.chat, this.skipBack, this.skip,
      ])
      .setDepth(DEPTH.story)
      .setVisible(false);
  }

  layout(layout: Layout): void {
    this.place = layout;
    const { width, height, stage, safe, density, mute } = layout;
    this.art.paint(density);
    this.fireworks.paint(density);
    sharpen([this.words, this.skip, this.name, this.replyText, this.title, this.subtitle], density);
    this.back.clear().fillStyle(COLOUR.dawn).fillRect(0, 0, width, height);
    this.page.clear().fillStyle(COLOUR.dawn).fillRect(0, 0, width, height);
    this.crest.setPosition(width / 2, height * 0.42 - 34).setScale(story.crest / this.crest.width);
    this.title.setPosition(width / 2, height * 0.42);
    this.subtitle.setPosition(width / 2, height * 0.42 + 38);

    // The layers fill a phone, but never lose more than a little at the sides. The ground goes on below them.
    const across = Math.min(width, stage.w * 1.35) / CANVAS.w;
    this.stage.setScale(Math.max(across, Math.min(across * story.crop, height / CANVAS.h))).setPosition(width / 2, 0);
    this.inside.setScale(Math.max(across, height / CANVAS.h)).setPosition(width / 2, 0);

    const w = Math.min(width - 24, 440);
    const h = Math.max(w < 330 ? 128 : 112, Math.min(132, height * 0.17));
    this.chatBox = { x: width / 2, y: height - safe.bottom - 14 - h / 2, w, h };
    this.panel.clear();
    bubbleBox(this.panel, -w / 2, -h / 2, w, h, 20);
    this.words.setPosition(-w / 2 + 20, -h / 2 + 24).setWordWrapWidth(w - 40);
    this.next.setPosition(w / 2 - 24, h / 2 - 18);

    this.skipBox = { x: stage.x + 46, y: mute.y, w: 72, h: 44 };
    this.skipBack.clear();
    bubbleBox(this.skipBack, this.skipBox.x - 32, mute.y - 17, 64, 34, 17);
    this.skip.setPosition(this.skipBox.x, mute.y);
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
    return this.open && onButton(this.skipBox, x, y);
  }

  /** A first tap on a sentence that is still being written finishes it. */
  finishLine(now: number): boolean {
    // What the player has not even seen yet must not be skipped by a second fast tap.
    if (now !== this.at || this.finishing) return true;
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

  update({ screen, storyLine, ending, day, upgrades }: DaySnapshot, dtMs: number): void {
    const dt = dtMs / 1000;
    const opens = screen === 'story' && !this.open;
    this.open = screen === 'story';
    if (opens) {
      this.tidy(day, ending);
      this.start(upgrades, ending);
    }
    if (!this.open) {
      if (!this.space.visible) return this.tidy(day, true);
      this.space.setAlpha(this.space.alpha - dt * story.fade);
      if (this.space.alpha <= 0) this.space.setVisible(false);
      return;
    }
    this.clock += dt;
    if (this.space.alpha < 1) this.space.setAlpha(Math.min(1, this.space.alpha + dt * story.fade));
    if (storyLine !== this.at) {
      this.at = storyLine;
      const line = (ending ? ENDINGS : STORY)[day]?.[storyLine];
      if (line) this.tell(line);
    }
    if (this.holds) this.held += dt;
    else this.lineAge += dt;
    this.shotAge += dt;
    this.playShot(dt);
    this.playChat(dt);
  }

  destroy(): void {
    this.scene.load.off('complete', this.arrived);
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
    const { who, mood = 'idle' } = this.line ?? {};
    return this.waits || (!!who && !this.faceOf(who, mood) && this.held < story.loadPatience);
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
      } else if (one.name === 'intro-back') this.groundFor(this.shot ? groundOf(this.shot) : null);
    }
  }

  private show(image: Image, name: ArtName | null): void {
    const one = this.scenics.find((other) => other.image === image)!;
    one.name = name;
    if (!name || !this.scene.textures.exists(name)) image.setTexture(NOTHING);
  }

  /** Keeps the scenes that are left of this day, and lets go of the rest. Once the morning is told, the next day may come. */
  private tidy(day: number, told: boolean): void {
    const now = day * 2 + (told ? 1 : 0);
    if (this.tidied === now) return;
    this.tidied = now;
    const scenes = (this.wanted = new Set([...scenesFor(day, told), ...(told ? scenesFor(day + 1) : [])]));
    for (const { image, name } of this.scenics) if (name && !scenes.has(name)) image.setTexture(NOTHING);
    if (this.alive.name && !scenes.has(this.alive.name)) this.alive.rest();
    // The last speaker may be leaving, too.
    this.cat.show('grandma-idle');
    keepScenes(this.scene, scenes);
  }

  private start(upgrades: DaySnapshot['upgrades'], ending: boolean): void {
    // After a day the story comes up softly. Before one, the evening above it is what fades.
    this.space.setVisible(true).setAlpha(ending ? 0 : 1);
    this.at = -1;
    this.shot = null;
    this.who = null;
    this.alive.rest();
    this.before.setVisible(false);
    this.painting.setVisible(false);
    for (const { part, picture: name } of RIGS) if (!part || upgrades[part] > 0) swap(this.rig, name);
    this.rig.setScale(story.rigWidth / this.rig.width).setPosition(0, CANVAS.ground);
  }

  private tell(line: StoryLine): void {
    this.line = line;
    this.lineAge = this.told = this.held = 0;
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
    const name = PAINTED[shot];
    [this.before, this.painting] = [this.painting, this.before];
    this.space.moveBelow(this.before as never, this.painting as never);
    // What moved a moment ago goes on under the new painting until that one covers it.
    if (this.alive.moves(this.painting)) this.alive.rest();
    if (this.alive.mesh) this.space.moveBelow(this.alive.mesh as never, this.painting as never);
    this.painting.setVisible(!!name).setAlpha(0);
    this.show(this.painting, name ?? null);
    this.groundFor(groundOf(shot));
    const around = !name && shot !== 'title' && shot !== 'open';
    this.stage.setVisible(around);
    this.inside.setVisible(shot === 'open');
    if (around) {
      const home = shot === 'home';
      this.rig.setVisible(home);
      this.truck.setVisible(!home);
      this.sleepers.setVisible(shot === 'asleep' || shot === 'awake');
      this.cloth.setVisible(shot === 'cloth' || shot === 'gust');
      this.show(this.sleepers, shot === 'awake' ? 'intro-two-awake' : 'intro-two-asleep');
      if (shot === 'awake') this.truckHop.push(story.wakeHop);
    }
    this.flying.setVisible(false);
    const air = AIR[shot];
    for (const mote of this.motes) {
      mote.setVisible(!!air);
      if (air) this.art.use(mote, air);
    }
  }

  /** The floor of a painting goes on under the chat box, in the colour it has at its lower edge. */
  private groundFor(name: ArtName | null): void {
    const { width, height } = this.place;
    let colour: number = COLOUR.dawn;
    if (name && this.scene.textures.exists(name)) {
      const { width: w, height: h } = this.scene.textures.get(name).getSourceImage() as { width: number; height: number };
      colour = this.scene.textures.getPixel(Math.floor(w / 2), h - 6, name)?.color ?? colour;
    }
    this.back.clear().fillStyle(colour).fillRect(0, 0, width, height);
  }

  /** Fills the place above the chat box with a painting. */
  private frame(image: Image): void {
    const { width, stage } = this.place;
    const across = Math.min(width, stage.w * 1.35) / image.width;
    image.setData('size', Math.max(across, Math.min(across * story.crop, this.paintingRoom / image.height))).setOrigin(0.5, 0);
  }

  private get paintingRoom(): number {
    return this.chatBox.y - this.chatBox.h * story.overlap;
  }

  private write({ text, who, title, answer }: StoryLine): void {
    const page = title !== undefined;
    this.page.setVisible(page);
    this.crest.setVisible(page);
    this.title.setVisible(page).setText(title ?? '');
    this.subtitle.setVisible(page).setText(page ? text : '');
    this.chat.setVisible(!page);
    const { w, h } = this.chatBox;
    this.tag.clear();
    this.name.setText(who ? CAST[who] : '');
    if (who) {
      const wide = this.name.width + 28;
      const left = w / 2 - 22 - wide;
      this.tag.fillStyle(COLOUR.leaf).fillRoundedRect(left, -h / 2 - 14, wide, 28, 14).lineStyle(2.6, COLOUR.ink).strokeRoundedRect(left, -h / 2 - 14, wide, 28, 14);
      this.name.setPosition(left + wide / 2, -h / 2);
    }
    this.reply.setVisible(!!answer);
    if (!answer) return;
    this.replyText.setText(answer);
    const wide = this.replyText.width + 52;
    this.replyBack.clear().fillStyle(COLOUR.leaf).fillRoundedRect(-wide / 2, -22, wide, 44, 22).lineStyle(3, COLOUR.ink).strokeRoundedRect(-wide / 2, -22, wide, 44, 22);
    this.reply.setPosition(w / 2 - wide / 2 - 14, h / 2 - 12);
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
    if (PAINTED[shot]) painting.setAlpha(shows);
    if (before.visible && !this.waits && shotAge * story.cutSpeed > 1) before.setVisible(false);
    this.playPainting(shot, shows >= 1, dt);
    if (shot === 'title') {
      this.title.setAlpha(shows).setScale(0.92 + 0.08 * shows);
      this.crest.setAlpha(shows).setRotation(Math.sin(clock * story.nextBob * 0.5) * story.tilt * 2);
      this.subtitle.setAlpha(smooth(Math.min(1, Math.max(0, shotAge * story.cutSpeed - 0.6))));
    }
    if (this.stage.visible) this.playTruck(dt);
    if (this.inside.visible) this.playShutter();
    this.playAir(AIR[shot]);
    this.playSky(dt);
  }

  /** The first line of the river is still quiet. Then it blooms for as long as the player wants to look. */
  private playSky(dt: number): void {
    const { shot, at, painting } = this;
    if (shot !== 'river') return this.fireworks.clear();
    const { width, stage } = this.place;
    const wide = Math.min(width, stage.w * 1.35);
    const tall = painting.displayHeight;
    const sky = { x: (width - wide) / 2, y: tall * SKY.top, w: wide, h: tall * (SKY.bottom - SKY.top) };
    this.fireworks.update(dt, sky, at > 0 ? TUNING.fireworks.showEvery : 0, (TUNING.fireworks.showSize * wide) / SKY.wide);
  }

  /** The still painting fades in first. Then its cats start to breathe. */
  private playPainting(shot: Shot, full: boolean, dt: number): void {
    const { alive, painting, line } = this;
    if (!alive.mesh) return;
    const name = PAINTED[shot] ?? null;
    if (full && !this.waits && alive.name !== name) {
      alive.rest();
      const scene = SCENES[shot];
      if (name && scene && painting.texture.key === name) {
        alive.wake(painting, name, scene);
        this.space.moveAbove(alive.mesh as never, painting as never);
      }
    }
    alive.update(dt, line?.who ?? null, !!line && this.told < line.text.length);
  }

  private drift(image: Image): void {
    if (!image.visible) return;
    const clock = CALM ? 0 : this.clock;
    const size = image.getData('size') as number;
    image.setScale(size * (story.zoom + Math.sin(clock * story.driftSpeed) * story.breath)).setPosition(this.place.width / 2 + Math.sin(clock * story.driftSpeed * 0.7) * story.drift, 0);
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
    if (!cloth.visible && !flying.visible) return;
    if (shot === 'cloth') {
      const puff = Math.sin(clock * story.clothSpeed);
      cloth.setScale(1 + puff * story.clothPuff, 1 + puff * story.clothPuff * 1.4).setRotation(0);
      return;
    }
    // The gust: three stronger and stronger pulls, then it lets go.
    const t = Math.min(1, shotAge / story.gustSeconds);
    const pull = Math.sin(t * TAU * 2.5) * t;
    cloth.setScale(1 + Math.abs(pull) * 0.05, 1 + pull * 0.09).setRotation(pull * 0.04);
    const gone = Math.max(0, shotAge - story.gustSeconds);
    if (gone > 0 && cloth.visible) {
      cloth.setVisible(false);
      this.truckHop.push(story.gustHop);
    }
    flying.setVisible(gone > 0 && gone < story.flySeconds);
    if (gone <= 0) return;
    const f = gone / story.flySeconds;
    flying.setPosition(-20 + f * 1050, 640 - Math.sin(f * Math.PI * 0.8) * 520).setRotation(-0.35 + f * 1.3 + Math.sin(gone * 9) * 0.12).setScale(1 - f * 0.35, (1 - f * 0.35) * (0.85 + 0.2 * Math.sin(gone * 11)));
  }

  /** Chasen pushes the shutter up from below, climbs on the counter, and with one last push it snaps open. */
  private playShutter(): void {
    const t = Math.min(1, Math.max(0, (this.shotAge - story.shutterWait) / story.shutterSeconds));
    const climb = smooth(Math.min(1, t / 0.72));
    const snap = Math.max(0, (t - 0.72) / 0.28);
    const up = climb * 0.5 + (snap > 0 ? 0.5 * pop(snap) : 0);
    this.shutter.setPosition(0, 330 - up * 520);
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

  private playAir(air: Air | undefined): void {
    if (!air) return;
    const { place: { width }, clock } = this;
    const height = this.stage.visible ? this.place.height : this.paintingRoom;
    const gust = this.shot === 'gust' ? story.gustAir : 1;
    for (let i = 0; i < MOTES; i++) {
      const mote = this.motes[i]!;
      const own = (i * 0.618) % 1;
      if (air === 'drop') {
        const t = (clock * story.rainSpeed + own) % 1;
        mote.setPosition((((i * 0.37) % 1) * 1.15 - t * 0.08) * width, t * height * 0.94).setRotation(0.12).setAlpha(0.55).setScale(this.art.unit);
      } else if (air === 'petal' || air === 'maple' || air === 'snow') {
        const t = ((clock * gust) / (story.petalSeconds * (1 + (i % 3) * 0.25)) + own) % 1;
        mote.setPosition((1.1 - ((i * 0.37) % 0.8) - t * 0.6 * (gust > 1 ? -1.4 : 1) + Math.sin(t * TAU * 2 + i) * 0.04) * width, t * height);
        mote.setRotation(t * TAU * 2 + i).setAlpha(i < 9 || gust > 1 ? Math.min(1, t * 8, (1 - t) * 8) : 0).setScale(this.art.unit * (1 + (i % 3) * 0.25), this.art.unit * (0.5 + 0.6 * Math.abs(Math.cos(t * TAU * 3 + i))));
      } else if (air === 'light') {
        const t = clock / story.petalSeconds + own * 4;
        mote.setPosition((0.05 + own * 0.9 + Math.sin(t * TAU * 0.5) * 0.03) * width, (0.1 + ((i * 0.23) % 0.75) + Math.sin(t * TAU * 0.8) * 0.02) * height);
        mote.setRotation(0).setAlpha(i < 10 ? 0.3 + 0.5 * Math.max(0, Math.sin(t * TAU)) : 0).setScale(this.art.unit * (0.8 + (i % 3) * 0.25));
      } else {
        const t = (clock / story.steamSeconds + own) % 1;
        mote.setPosition((0.3 + (i % 2) * 0.4 + Math.sin(t * TAU + i) * 0.03) * width, (0.5 - t * 0.35) * height).setRotation(0).setAlpha(i < 6 ? Math.sin(t * Math.PI) * 0.6 : 0).setScale(this.art.unit * 1.6);
      }
    }
  }

  /** Breaks a sentence into lines. The type gets a little smaller until they all fit, also above an answer. */
  private wrap({ text, answer }: StoryLine): string {
    const room = this.chatBox.h - 24 - (answer ? 30 : 12);
    for (let size = story.type; ; size--) {
      this.words.setFontSize(size);
      const lines = this.words.getWrappedText(text);
      if (size <= story.smallType || lines.length * (size * 1.2 + 5) <= room) return lines.join('\n');
    }
  }

  private playChat(dt: number): void {
    const { line, cat, chat, chatBox, clock, words } = this;
    if (!line || line.title !== undefined) {
      cat.mesh.setVisible(false);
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
    if (words.getData('shown') !== shown) words.setData('shown', shown).setText(shown < line.text.length ? (words.getData('text') as string).slice(0, shown) : words.getData('text') as string);
    const done = shown >= line.text.length;
    this.finishing = false;
    this.next.setAlpha(follow(this.next.alpha, done && !line.answer ? 1 : 0, story.nextLag, dt));
    this.next.y = chatBox.h / 2 - 18 + Math.sin(clock * story.nextBob) * story.nextRise;
    if (line.answer) this.reply.setAlpha(follow(this.reply.alpha, done ? 1 : 0, story.nextLag, dt)).setScale(1 + Math.sin(clock * story.nextBob) * story.replyPulse);
    else this.reply.setAlpha(0);

    const face = line.who && this.faceOf(line.who, line.mood ?? 'idle');
    cat.mesh.setVisible(!!face);
    if (!face) return;
    const talks = !done && line.who !== 'chasen';
    cat.show(face);
    const rise = this.rise.to(1, dt);
    const size = (story.catHeight * Math.min(1.15, this.place.height / 800) * cat.even) / cat.height;
    cat.mesh.setScale(size, size * (0.6 + 0.4 * rise));
    cat.mesh.setPosition(chatBox.x - chatBox.w / 2 + 24 + (cat.width * size) / 2, chatBox.y - chatBox.h / 2 + 3).setAlpha(Math.min(1, rise * 1.5) * fresh);
    const sad = line.mood === 'sad';
    const beat = talks ? Math.sin(clock * story.talkSpeed) : 0;
    cat.pose.nod = (sad ? story.sadNod : 0) + beat * story.talkNod;
    cat.pose.tilt = Math.sin(clock * (sad ? 0.8 : 1.4)) * story.tilt + (talks ? Math.sin(clock * story.talkSpeed * 0.37) * story.tilt : 0);
    cat.pose.look = Math.sin(clock * 0.5) * 0.25;
    cat.pose.ear = sad ? story.sadEar : 0;
    cat.pose.breath = Math.sin(clock * 2.1) * story.bellyBreath;
    cat.settle(dt);
  }

  /** The face to show now. None while it is still on its way. */
  private faceOf(who: Speaker, mood: Mood): ArtName | undefined {
    const [wish, calm, closed] = facesOf(who, mood);
    const here = (name: ArtName) => this.scene.textures.exists(name);
    if (mood !== 'idle' && here(wish)) return wish;
    if (!here(calm)) return undefined;
    return here(closed) ? blink(calm, this.clock, 0.3) : calm;
  }
}

/** The pictures of a speaker: the one for this mood, the calm one, which also stands in for a missing mood, and its blink. */
function facesOf(who: Speaker, mood: Mood): readonly [ArtName, ArtName, ArtName] {
  const cat = `${who}-chat-idle` in ART ? `${who}-chat` : who;
  const calm = `${cat}-idle` as ArtName;
  const wish = `${cat}-${mood}`;
  return [wish in ART ? (wish as ArtName) : calm, calm, `${calm}-blink` as ArtName];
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

function drawParts(art: ArtSheet): void {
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
