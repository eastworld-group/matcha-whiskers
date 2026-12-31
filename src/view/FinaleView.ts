import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { END_HOUSE, FILM, FINALE, filmPaintings, MOVE, PARADE, SIZES, type Cue, type Layer } from '../config/finale';
import { HOUSE } from '../config/garden';
import { GUESTS, REGULARS } from '../config/guests';
import { onButton, type Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';
import { ArtSheet, box, ellipse, finish, line, type Pen } from './ArtSheet';
import { drawGlint, drawPetal } from './falling';
import { cuffOffset, tie, FilmClock, framing, look, offsetX, offsetY, value, type Camera, type Frame } from './finaleLayout';
import { CALM, clamp01, smooth } from './motion';
import { COLOUR, INK, PAINT } from './palette';
import type { PictureQueue } from './pictures';
import { SoftCat } from './SoftCat';
import { label } from './text';
import { DEPTH, type DayView } from './View';

export interface FilmDirector {
  nextShot(): void;
  pressPaw(): void;
  skipFilm(): void;
  watchFilm(): void;
}
interface Score {
  film(shot: number, seconds: number): void;
  cue(sound: Cue): void;
}
export interface Trip { bowls: number; peels?: number; golden: number }
type State = Pick<DaySnapshot, 'film' | 'garden' | 'friends' | 'paused' | 'home'>;
type Image = Phaser.GameObjects.Image;
type Container = Phaser.GameObjects.Container;
type Text = Phaser.GameObjects.Text;
const END = FINALE.length;
const PAW = TUNING.film.paw;
const FILM_ART = FINALE.map(({ layers }, index) => {
  const names = filmPaintings(layers);
  for (const { picture } of layers) {
    if (picture === 'tetsu-happy') names.add(picture);
    if (picture === 'end-house') for (const part of HOUSE) names.add(part.picture);
  }
  if (index === 2) for (const [, ...friends] of PARADE) for (const cat of friends) {
    names.add(`${cat}-walk`);
    names.add(`${cat}-step`);
  }
  return names;
});
FILM_ART.push(new Set(REGULARS.map(id => `${id}-happy` as const)));

/** The two slots belong to the old and incoming frames during a dissolve.
 * Only after the old frame detaches may we read ahead again. */
export class FilmWindow {
  shown = -1;
  wanted = -1;
  fade = 0;
  private waiting = 0;
  constructor(private readonly pictures: PictureQueue, private readonly duration: number,
    private readonly show: (index: number) => void, private readonly detach: () => void) {}

  private keep(a: number, b: number): void {
    const names = new Set(FILM_ART[a]);
    if (FILM_ART[b]) for (const name of FILM_ART[b]) names.add(name);
    this.pictures.film(names);
  }

  update(index: number, dt: number): void {
    if (this.wanted !== index) {
      this.detach();
      this.fade = this.waiting = 0;
      this.wanted = index;
      this.keep(index, this.shown < 0 ? index + 1 : this.shown);
    }
    if (this.shown !== index) {
      this.waiting += dt;
      if (this.waiting < FILM.timeout && !this.pictures.filmReady(FILM_ART[index])) return;
      this.fade = this.shown < 0 ? 0 : this.duration;
      this.shown = index;
      this.show(index);
    }
    if (this.fade > 0 && (this.fade = Math.max(0, this.fade-dt)) === 0) {
      this.detach();
      this.keep(index, index+1);
    }
  }

  clear(): void {
    this.shown = this.wanted = -1;
    this.fade = 0;
    this.keep(-1, -1);
  }
}

export class FinaleView implements DayView {
  private readonly root: Container;
  private readonly skip: Text;
  private readonly skipBack: Phaser.GameObjects.Graphics;
  private readonly clock: FilmClock;
  private readonly window: FilmWindow;
  private readonly duration: number;
  private frame!: Frame;
  private front: Reel;
  private back: Reel;
  private state!: State;
  private cue = 0;
  private stamped = false;
  private elapsed = 0;

  constructor(scene: Phaser.Scene, pictures: PictureQueue, private readonly run: FilmDirector, private readonly sound: Score,
    private readonly trip: () => Trip, calm = CALM) {
    this.clock = new FilmClock(run, calm);
    this.duration = calm ? FILM.calmDissolve : FILM.dissolve;
    this.front = new Reel(scene);
    this.back = new Reel(scene);
    this.skip = label(scene, 15).setText('Skip');
    this.skipBack = scene.add.graphics();
    this.root = scene.add.container(0, 0, [scene.add.rectangle(0, 0, 1, 1, COLOUR.paper).setOrigin(0),
      this.front.body, this.back.body, this.skipBack, this.skip]).setDepth(DEPTH.dayEnd+1).setVisible(false);
    this.window = new FilmWindow(pictures, this.duration, index => {
      const old = this.front;
      this.front = this.back;
      this.back = old;
      this.root.moveAbove(this.front.body, this.back.body);
      this.front.show(index, this.frame, this.state, index === END ? this.trip() : null);
      if (index !== END) {
        this.stamped = index === PAW && !!this.state.film?.pressed;
        this.clock.start(index, this.stamped);
        this.cue = this.elapsed = 0;
      }
    }, () => {
      this.back.clear();
      this.front.body.setAlpha(1);
    });
  }

  layout(place: Layout): void {
    const { skip, ui } = this.frame = framing(place);
    (this.root.getAt(0) as Phaser.GameObjects.Rectangle).setDisplaySize(place.width, place.height);
    this.skip.setResolution(place.density).setPosition(skip.x, skip.y).setFontSize(Math.round(15*ui));
    const x = skip.x-32*ui, y = skip.y-17*ui;
    this.skipBack.clear().fillStyle(COLOUR.paper).fillRoundedRect(x,y,64*ui,34*ui,17*ui)
      .lineStyle(3, COLOUR.ink).strokeRoundedRect(x,y,64*ui,34*ui,17*ui);
    this.front.layout(this.frame);
    this.back.layout(this.frame);
  }

  onSkip(x: number, y: number): boolean {
    return this.skip.visible && onButton(this.frame.skip, x, y);
  }

  tap(skip = false): void {
    if (skip) this.run.skipFilm();
    else if (this.clock.calm && this.window.shown === END && this.front.moreCredits()) return;
    else if (this.window.shown === this.window.wanted && (!this.clock.closing || this.window.shown === END)) this.clock.tap();
  }

  update(day: State, dtMs: number): void {
    if (!day.film || day.home) return this.close();
    if (day.paused) return;
    this.state = day;
    this.root.setVisible(true);
    const { clock, window } = this;
    const index = clock.closing && day.film.shot === END-1 ? END : day.film.shot;
    const dt = Math.min(MOVE.maxFrame, dtMs/1000);
    window.update(index, dt);
    this.skip.setVisible(window.shown !== END);
    this.skipBack.setVisible(window.shown !== END);
    if (window.shown !== index) return;
    this.front.body.setAlpha(smooth(1-window.fade/this.duration));
    if (index === END) {
      this.front.roll(clock.calm, dt);
      this.sound.film(END, 0);
      return;
    }
    clock.tick(dt);
    if (!this.root.visible) return;
    const t = clock.time;
    const stamp = clock.pressed < 0 ? -1 : clock.calm ? MOVE.stamp : t-clock.pressed;
    this.front.draw(this.frame, t, stamp, clock.calm ? 0 : dt, dt);
    this.elapsed += dt;
    this.sound.film(index, this.elapsed);
    const sounds = FINALE[index].sounds;
    while (sounds && this.cue < sounds.length && this.elapsed >= sounds[this.cue][0]) this.sound.cue(sounds[this.cue++][1]);
    if (index === PAW && stamp >= FILM.contact && !this.stamped) {
      this.stamped = true;
      this.sound.cue('paw');
    }
  }

  close(): void {
    if (!this.root.visible) return;
    this.root.setVisible(false);
    this.front.clear();
    this.back.clear();
    this.window.clear();
    this.clock.shot = -1;
    this.clock.closing = false;
  }

  destroy(): void {
    this.close();
    this.front.destroy();
    this.back.destroy();
    this.root.destroy();
  }
}

function glow(pen: Pen): void {
  const g = pen.createRadialGradient(0,0,0,0,0,140);
  g.addColorStop(0, '#fff8bade');
  g.addColorStop(.35, '#ffd57966');
  g.addColorStop(1, '#ffe49100');
  pen.fillStyle = g;
  pen.fillRect(-140,-140,280,280);
}

function effects(art: ArtSheet): void {
  art.add('flash', box(1), p => {
    p.fillStyle = '#fffaea';
    p.fillRect(-1,-1,2,2);
  }).add('light', box(142), glow).add('shadow', box(112,26), p => {
    ellipse(p,0,0,106,22);
    finish(p,'#47354d44',null);
  }).add('lantern', box(142), p => {
    glow(p);
    line(p, [0,-57,0,-37], INK, 5);
    ellipse(p,0,0,33,40);
    finish(p,'#ffdf91',INK,4);
    for (let i=-2;i<=2;i++) line(p, [-26,i*12,26,i*12], '#d7805366',3);
    for (const y of [-40,34]) { p.fillStyle=INK; p.fillRect(-15,y,30,7); }
  }).add('steam', box(36,76), p => {
    p.beginPath(); p.moveTo(0,60); p.bezierCurveTo(66,8,-58,-12,0,-60); finish(p,null,'#fffaf0',12);
  }).add('petal', box(10), drawPetal).add('star', box(32), p => {
    p.scale(3,3); drawGlint(p);
  }).add('shutter', box(31,55), p => {
    p.fillStyle='#926248'; p.fillRect(-30,-55,60,110);
    for (let x=-24;x<30;x+=12) line(p,[x,-51,x,51], '#c99167',8);
  }).add('fish', box(50,32), p => {
    line(p,[-36,0,-46,-18,-46,18,-36,0],PAINT.seal,5);
    ellipse(p,0,0,37,16); finish(p, PAINT.blush,INK,3);
    ellipse(p,21,-3,4,4); finish(p,INK,null);
  });
  art.paint(1);
}

interface Walker {
  cat: SoftCat; walk: ArtName; step: ArtName; lamp: Image; shadow: Image;
  at: number; x: number; y: number; height: number; phase: number;
}
type Sprite = Image | Text | Phaser.GameObjects.Rectangle;
interface Element { spec: Layer; sprite: Sprite; base: number; shadow?: Image; next?: Image; waiting?: ArtName; latePose?: ArtName; poseFade?: number; fade?: number; width?: number }

/** Two permanent mounts. Images for small generated effects return to their
 * pool on detach. No tweens, timers or particles survive a change of shot. */
export class Reel {
  readonly body: Container;
  readonly art: ArtSheet;
  private readonly world: Container;
  private readonly camera: Camera = { x: 0, y: 0, tilt: 0, zoom: 1 };
  private readonly panel: Container;
  private readonly paper: Phaser.GameObjects.Graphics;
  private readonly words: Text;
  private readonly speaker: Text;
  private readonly layers: Element[] = [];
  private readonly walkers: Walker[] = [];
  private readonly names: Text[] = [];
  private readonly pool = new Map<string, Image[]>();
  private readonly friends: Container[] = [];
  private readonly closing: Container;
  private readonly tally: Text;
  private readonly title: Text;
  private readonly go: Container;
  private readonly wash: Phaser.GameObjects.Rectangle;
  private page = -1;
  private rollTime = 0;
  private creditPage = 0;
  private readonly goLabel: Text;
  private frame!: Frame;

  constructor(private readonly scene: Phaser.Scene) {
    this.art = new ArtSheet(scene);
    this.world = scene.add.container();
    this.words = label(scene, 16).setResolution(2);
    this.speaker = label(scene, 14).setResolution(2);
    this.paper = scene.add.graphics();
    this.panel = scene.add.container(0,0,[this.paper, this.words, this.speaker]);
    this.title = label(scene, 32).setText('The end').setResolution(2);
    this.tally = label(scene, 16).setResolution(2);
    const button = scene.add.graphics().fillStyle(COLOUR.teaSilky).fillRoundedRect(-72,-22,144,44,22)
      .lineStyle(2.5,COLOUR.ink).strokeRoundedRect(-72,-22,144,44,22);
    this.goLabel = label(scene,19).setResolution(2);
    this.go = scene.add.container(0,0,[button,this.goLabel]);
    this.wash = scene.add.rectangle(0,0,1,1,COLOUR.paper).setOrigin(0);
    this.closing = scene.add.container(0,0,[this.wash,this.title,this.tally,this.go]);
    this.body = scene.add.container(0,0,[this.world,this.panel,this.closing]).setVisible(false);
  }

  private effect(key: string): Image {
    if (!this.pool.size) effects(this.art);
    let list = this.pool.get(key);
    if (!list) this.pool.set(key, list = []);
    let image = list.find(one => !one.visible);
    if (!image) list.push(image = this.art.image(key));
    this.world.add(image);
    return image.setVisible(true).setAlpha(1).setAngle(0).setScale(1);
  }

  clear(): void {
    if (this.page < 0) return;
    for (const list of this.pool.values()) for (const image of list) {
      this.world.remove(image);
      image.setVisible(false);
    }
    this.world.removeAll(true);
    for (const friend of this.friends) friend.destroy();
    this.friends.length = this.walkers.length = this.names.length = this.layers.length = 0;
    this.page = -1;
    this.body.setVisible(false);
  }

  destroy(): void {
    this.clear();
    for (const list of this.pool.values()) for (const image of list) image.destroy();
    this.pool.clear();
    this.art.destroy();
  }

  show(page: number, frame: Frame, day: State, trip: Trip | null): void {
    this.page = page;
    this.body.setVisible(true).setAlpha(1);
    this.closing.setVisible(!!trip);
    this.panel.setVisible(false);
    if (trip) this.credits(day.friends, trip);
    else {
      const shot = FINALE[page];
      for (const item of shot.layers) this.add(item, day.garden);
      if (page === 2) this.parade();
      if (shot.words) {
        this.words.setText(shot.words.text);
        this.speaker.setText(shot.words.who ?? '');
      }
    }
    this.layout(frame);
  }

  private add(spec: Layer, garden: State['garden']): void {
    const { picture } = spec;
    const { scene } = this;
    let sprite: Sprite;
    let base = 1;
    let waiting: ArtName | undefined;
    if (picture.startsWith('end-') || picture === 'tetsu-happy') {
      if (!scene.textures.exists(picture)) waiting = picture as ArtName;
      // Reserve the depth even on timeout. Never reorder the painting on arrival.
      sprite = scene.add.image(0,0,waiting ? '__DEFAULT' : picture).setVisible(!waiting);
      if (spec.tint) sprite.setTint(spec.tint);
    } else if (picture === 'string') sprite = scene.add.rectangle(0,0,6,660,COLOUR.ink).setOrigin(.5,0);
    else if (picture === 'sign') sprite = label(scene,68).setText('Back for tea at four.');
    else if (picture === 'flash') {
      sprite = this.effect('flash');
      base = FILM.width;
    }
    else if (picture === 'hand') {
      // HandHint has already drawn this texture at the screen's density.
      const key = scene.textures.getTextureKeys().find(name => /^art\d+-hand$/.test(name));
      if (!key) return;
      sprite = scene.add.image(0,0,key).setOrigin(22/56,5/69);
      base = MOVE.finger/sprite.width;
    } else {
      sprite = this.effect(picture);
      if (picture === 'petal') base = MOVE.petalSize;
    }
    const shadow = spec.motion === 'walk' ? this.effect('shadow') : undefined;
    if (!sprite.parentContainer) this.world.add(sprite);
    if (picture === 'fish') sprite.setOrigin(.14,.5);
    const next = spec.changes ? scene.add.image(0,0,'__DEFAULT').setVisible(false) : undefined;
    if (next) this.world.add(next);
    this.layers.push({ spec, sprite, base, shadow, next, waiting });
    if (picture !== 'end-house') return;
    const [width,height] = SIZES[picture];
    const crop = END_HOUSE, w = width / crop.width, h = height / crop.height;
    for (const piece of HOUSE) {
      const ready = scene.textures.exists(piece.picture);
      const part = scene.add.image(0,0,ready ? piece.picture : '__DEFAULT').setOrigin(.5,1).setVisible(ready);
      if (spec.tint) part.setTint(spec.tint);
      this.world.add(part);
      this.layers.push({ sprite: part, waiting: ready ? undefined : piece.picture, width: w*piece.w, base: w*piece.w/part.width, spec: {
        ...spec, x: spec.x + ((piece.x-crop.left)*w-width/2)*spec.scale,
        y: spec.y + ((piece.y-crop.top)*h-height/2)*spec.scale,
        keys: { opacity: [[0, garden[piece.id] ? 1 : FILM.pale]] },
      } });
    }
  }

  layout(frame: Frame): void {
    this.frame = frame;
    if (this.page < 0) return;
    const { width, height, ui, words: box } = frame;
    const caption = FINALE[this.page]?.words;
    if (caption) {
      this.panel.setPosition(box.x, box.y).setScale(ui);
      const h = box.h/ui;
      this.words.setWordWrapWidth(box.w/ui-34).setY(caption.who ? 7 : 0);
      const w = Math.min(box.w/ui, this.words.width+62);
      this.words.setScale(Math.min(1,(caption.who ? h-24 : h-10)/this.words.height));
      this.speaker.setY(-15).setColor(PAINT.indigo);
      const p = this.paper.clear();
      if (caption.who) {
        p.fillStyle(COLOUR.ink,.15).fillRoundedRect(-w/2,-h/2+4,w,h,20)
          .fillStyle(COLOUR.paper).fillRoundedRect(-w/2,-h/2,w,h,20)
          .lineStyle(2.5,COLOUR.ink).strokeRoundedRect(-w/2,-h/2,w,h,20);
        p.lineStyle(1.5, COLOUR.wallShade);
        for (let x = 20-w/2; x < w/2-20; x+=16) {
          p.lineBetween(x,7-h/2,x+8,7-h/2).lineBetween(x,h/2-7,x+8,h/2-7);
        }
      } else {
        const paper = Math.min(w,this.words.width+36);
        p.fillStyle(COLOUR.paper,.92).fillRoundedRect(-paper/2,-h/2+5,paper,h-10,21);
      }
    }
    this.wash.setDisplaySize(width,height);
    this.title.setPosition(width/2,height*MOVE.titleY).setScale(ui);
    this.go.setPosition(width/2,height*MOVE.goY).setScale(ui);
    this.tally.setPosition(width/2,height*MOVE.tallyY).setScale(Math.min(ui,(width-32)/this.tally.width));
    if (this.page < END) this.world.setPosition(width/2,height/2).setAngle(this.camera.tilt).setScale(frame.scale*this.camera.zoom*(this.page === 6 ? frame.photo : 1));
  }

  private readonly knot = { x: 0, y: 0 };

  draw(frame: Frame, t: number, stamp: number, dt: number, fadeDt = dt): void {
    const shot = FINALE[this.page], c = this.camera;
    look(c,shot,t);
    this.world.setAngle(c.tilt).setScale(frame.scale*c.zoom*(this.page === 6 ? frame.photo : 1));
    for (let i=0;i<this.layers.length;i++) {
      const element = this.layers[i];
      if (element.waiting) {
        if (!this.scene.textures.exists(element.waiting)) {
          element.shadow?.setVisible(false);
          continue;
        }
        const image = element.sprite as Image;
        image.setTexture(element.waiting).setVisible(true);
        if (element.width) element.base = element.width/image.width;
        element.waiting = undefined;
        element.fade = 0;
      }
      const { spec, sprite, base, shadow, next } = element;
      const { picture, keys, changes, motion } = spec;
      const age = spec.pressing ? Math.max(0,stamp) : t;
      let blend = 0;
      if (changes && next) {
        let name = picture;
        for (let j=0;j<changes.length;j++) {
          const at = changes[j][0], into = changes[j][1];
          if (age < at-FILM.melt) break;
          if (!this.scene.textures.exists(into)) {
            element.latePose = into;
            continue;
          }
          if (element.latePose === into) {
            // Only catch up if this pose is still due, including on a still frame.
            if (j+1 < changes.length && age >= changes[j+1][0]-FILM.melt) {
              element.latePose = element.poseFade = undefined;
              continue;
            }
            element.poseFade = Math.min(1,(element.poseFade ?? 0) + fadeDt/FILM.melt);
            if (element.poseFade < 1) {
              if (next.texture.key !== into) next.setTexture(into);
              blend = smooth(element.poseFade);
              break;
            }
            element.latePose = element.poseFade = undefined;
          }
          if (age < at) {
            if (next.texture.key !== into) next.setTexture(into);
            blend = smooth(1+(age-at)/FILM.melt);
            break;
          }
          name = into;
        }
        const image = sprite as Image;
        if (image.texture.key !== name) image.setTexture(name);
      }
      let alpha = value(keys?.opacity, age, 1);
      if (element.fade !== undefined) {
        element.fade = Math.min(1,element.fade + fadeDt/FILM.dissolve);
        alpha *= smooth(element.fade);
        shadow?.setVisible(true).setAlpha(alpha);
        if (element.fade === 1) element.fade = undefined;
      }
      let x = offsetX(spec,c,age), y = offsetY(spec,c,age);
      let angle = value(keys?.angle,age,0);
      const size = base*value(keys?.scale,age,spec.scale);
      const wave = Math.sin(t*FILM.rate + i);
      let sy = 1;
      switch (motion) {
        case 'breath': sy += wave*FILM.breath; y -= sprite.height*size*(sy-1)/2; break;
        case 'walk':
          shadow?.setPosition(x,y+sprite.height*size*MOVE.sole).setScale(size*MOVE.shadow);
          if (t < MOVE.runUntil) {
            const hop = Math.sin(t*MOVE.trot);
            y -= Math.abs(hop)*MOVE.bounce;
            angle += hop*MOVE.rock;
          }
          break;
        case 'sway': angle += wave*FILM.sway; break;
        case 'billow': sy += wave*FILM.billow; break;
        case 'flicker': alpha *= 1 - FILM.flicker*(1+wave); break;
        case 'steam': {
          const u = (t/FILM.rise+i/3)%1;
          x += wave*MOVE.wispDrift; y -= u*FILM.steam; alpha *= Math.sin(u*Math.PI)*MOVE.wispAlpha;
          break;
        }
        case 'petal':
          x += t*FILM.drift/FILM.fall + wave*FILM.curl;
          y = (y+600+t*1200/FILM.fall)%1200-600;
          angle += t*MOVE.petalTurn;
          break;
      }
      if (picture === 'hand') {
        if (stamp >= 0) alpha = 0;
        y += wave*MOVE.tip;
      }
      if (picture === 'end-paw-5' || picture === 'end-paw-6') x = cuffOffset(frame,x);
      if (picture === 'fish') {
        tie(this.knot,angle,size);
        x += this.knot.x;
        y += this.knot.y;
        angle += MOVE.swing*Math.sin(t*MOVE.wave);
      }
      if (next) {
        next.setVisible(blend > 0);
        if (blend) next.setPosition(x,y).setScale(size,size*sy).setAngle(angle).setAlpha(alpha*blend);
        alpha *= 1-blend;
      }
      sprite.setPosition(x,y).setScale(size,size*sy).setAngle(angle).setAlpha(alpha);
    }
    if (this.page === 2) this.walk(t,dt);
    if (shot.words) this.panel.setVisible(t>=shot.words.at).setAlpha(smooth((t-shot.words.at)/FILM.wordsFade));
  }

  private parade(): void {
    const { scene } = this;
    // The farther member of each pair goes first in the draw order.
    for (const side of [1,0]) PARADE.forEach(([place,...group], i) => {
      if (!side) {
        const text = label(scene, 52).setColor('#fff6cd').setStroke('#53495b',7).setText(place);
        this.world.add(text);
        this.names.push(text);
      }
      const id = group[side];
      if (!id) return;
      const walk = `${id}-walk` as const, step = `${id}-step` as const;
      if (!scene.textures.exists(walk)) return;
      const phase = this.walkers.length * MOVE.lampLag;
      const shadow = this.effect('shadow');
      const cat = new SoftCat(scene,walk,phase);
      this.world.add(cat.mesh);
      const lamp = this.effect('lantern');
      const height = FILM.heightCat * (side ? MOVE.smaller : 1) * (id==='yama' ? MOVE.big : 1);
      this.walkers.push({ cat, walk, step: scene.textures.exists(step) ? step : walk, phase, shadow, lamp, height,
        at: (i+.5)*FILM.company, x: group.length===1 ? 0 : (side-.5)*FILM.gap, y: FILM.feet-side*MOVE.behind });
    });
  }

  private walk(t: number, dt: number): void {
    for (let i=0;i<this.names.length;i++) {
      const age = t - i*FILM.company;
      this.names[i].setPosition(0,MOVE.placeY).setAlpha(smooth(Math.min(age,FILM.company-age)/MOVE.groupFade));
    }
    for (let i=0;i<this.walkers.length;i++) {
      const { cat, shadow, lamp, at, x, y, phase, height, walk, step } = this.walkers[i];
      const across = x + (t-at)*FILM.stride;
      const visible = Math.abs(across) < FILM.width/2 + height;
      cat.mesh.setVisible(visible);
      shadow.setVisible(visible);
      lamp.setVisible(visible);
      if (!visible) continue;
      const beat = t*FILM.step + phase, lift = Math.abs(Math.sin(Math.PI*beat));
      const sway = Math.sin(Math.PI*2*beat);
      const secret = walk==='goma-walk' ? Math.sin(Math.PI*clamp01((t-MOVE.whisper)/FILM.secret)) : 0;
      cat.show(Math.floor(beat*2)%2 ? step : walk);
      const scale = height*cat.even/cat.height;
      cat.pose.sway = FILM.lean*sway;
      cat.pose.look = secret*MOVE.turn;
      cat.pose.tilt = secret*MOVE.tilt;
      cat.pose.nod = FILM.nod*lift;
      cat.pose.breath = FILM.breath*sway;
      const foot = y-this.camera.y;
      cat.mesh.setPosition(across,foot-FILM.hop*lift).setScale(scale);
      cat.settle(dt);
      shadow.setPosition(across,foot).setScale(height/FILM.heightCat);
      lamp.setPosition(across+FILM.lampX,foot-FILM.lampY-lift*FILM.hop).setAngle(sway*MOVE.lampTurn)
        .setScale(FILM.lampSize).setAlpha(1-MOVE.lampGlow*lift);
    }
  }

  private credits(hearts: State['friends'], { bowls, peels, golden }: Trip): void {
    this.rollTime = this.creditPage = 0;
    this.goLabel.setText('Go on');
    this.tally.setText(`${bowls} bowls   ·   ${peels === undefined ? '' : peels+' whole peels   ·   '}${golden} golden days`);
    for (const id of REGULARS) {
      const group = this.scene.add.container();
      const name = `${id}-happy`;
      if (this.scene.textures.exists(name)) {
        const head = this.scene.add.image(0,-20,name);
        group.add(head.setScale(FILM.credits.size/head.height));
      }
      group.add([label(this.scene,15).setResolution(2).setY(29).setText(GUESTS[id].name),
        label(this.scene,14).setResolution(2).setY(48).setColor('#ae5149').setText('♥ '+(hearts[id] ?? 0))]);
      this.closing.add(group);
      this.friends.push(group);
    }
  }

  moreCredits(): boolean {
    if ((this.creditPage+1)*FILM.credits.perPage >= this.friends.length) return false;
    this.creditPage++;
    this.roll(true,0);
    return true;
  }

  roll(calm: boolean, dt: number): void {
    const { width, height, ui } = this.frame, { perPage, speed, gap } = FILM.credits;
    const span = this.friends.length*gap;
    const first = this.creditPage*perPage;
    const count = Math.min(perPage,this.friends.length-first);
    const scale = calm ? Math.min(ui,width/(gap*perPage)) : ui;
    if (!calm) this.rollTime += dt;
    else this.goLabel.setText(first+count < this.friends.length ? 'Next' : 'Go on');
    for (let i=0;i<this.friends.length;i++) {
      const group = this.friends[i];
      group.setVisible(!calm || (i>=first && i<first+count));
      if (!group.visible) continue;
      const x = calm ? width/2 + (i-first+.5-count/2)*gap*scale :
        (((i+1)*gap+span-(this.rollTime*speed)%span)%span-gap/2)*scale;
      group.setScale(scale).setPosition(x,height*MOVE.creditsY);
    }
  }
}
