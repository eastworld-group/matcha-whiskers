import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { TUNING } from '../config/tuning';
import { ArtSheet, box, ellipse, finish, line, type Pen } from './ArtSheet';
import { CALM, follow } from './motion';
import { Spring } from './SoftCat';

export type Cook = 'soba' | 'sumi' | 'kiku';
type Cat = Cook | 'chasen' | 'hana';
type Image = Phaser.GameObjects.Image;
const { soft, acting } = TUNING;

// Registration marks in the original drawings. Each bib extends under the chin.
// The two edges overlap so a nod never reveals the background between them.
const PARTS = {
  chasen: {
    w: 490, h: 520, chin: 265, from: 240,
    face: 'M0 235 L115 235 Q143 271 236 271 Q325 271 358 235 H490',
    chest: 'M0 278 H131 L162 243 H304 L337 270 H490',
    eyes: ['chasen-stand', 'chasen-stand-blink', 'chasen-give'],
  },
  hana: {
    w: 529, h: 560, chin: 337, from: 290,
    face: 'M0 273 H94 Q135 347 264 347 Q393 347 435 273 H529',
    chest: 'M0 350 H103 L140 296 H389 L426 350 H529',
    eyes: ['hana-sit', 'hana-sit-blink', 'hana-happy'],
  },
  soba: {
    w: 540, h: 560, chin: 388, from: 354,
    face: 'M0 356 H117 Q175 405 285 405 Q395 405 455 356 H540',
    chest: 'M0 415 H108 L160 361 H406 L455 415 H540',
    eyes: ['soba-wait', 'soba-wait-blink', 'soba-happy'],
  },
  sumi: {
    w: 521, h: 560, chin: 375, from: 336,
    face: 'M0 331 H80 Q130 384 261 384 Q393 384 442 331 H521',
    chest: 'M0 394 H101 L139 343 H390 L423 374 H521',
    eyes: ['sumi-wait', 'sumi-wait-blink', 'sumi-happy'],
  },
  kiku: {
    w: 521, h: 560, chin: 375, from: 336,
    face: 'M0 331 H80 Q130 384 261 384 Q393 384 442 331 H521',
    chest: 'M0 394 H101 L139 343 H390 L423 374 H521',
    eyes: ['kiku-wait', 'kiku-wait-blink', 'kiku-happy'],
  },
} as const;

/** Local coordinates are source pixels, measured from the middle of the feet.
 * Cut each layer once, including blinks. No per-frame canvas painting or masks. */
export class LayeredCat {
  readonly root: Phaser.GameObjects.Container;
  readonly height: number;
  private readonly art: ArtSheet;
  private readonly heads: Image[];
  private readonly body: Image;
  private readonly tilt = new Spring(soft.stiffness, soft.damping);
  private gaze = 0;
  private readonly knit?: Image;
  private readonly wave?: Image;
  private readonly sticks: Image[] = [];

  constructor(private readonly scene: Phaser.Scene, readonly name: Cat) {
    const { w, h, chin, from, eyes, face, chest } = PARTS[name];
    this.height = h;
    this.root = scene.add.container();
    const art = this.art = new ArtSheet(scene);
    const torso = (texture: ArtName) => {
      art.add(texture, { left: -w / 2, top: from - h, right: w / 2, bottom: 0 }, p => {
        p.translate(-w / 2, -h);
        p.clip(new Path2D(chest + ' V' + h + ' H0 Z'));
        p.drawImage(this.source(texture), 0, 0);
        // Cover the painted needles below the moving pair, keeping the blue yarn.
        if (texture === 'hana-knit' && !CALM) {
          for (const side of [-1, 1]) {
            const x = 264 + side * 112;
            ellipse(p, x, 375, 19, 14);
            finish(p, '#be899e', null);
            line(p, [x, 375, 264 + side * 72, 391], '#be899e', 15);
          }
          p.fillStyle = '#a3d8ef';
          p.fillRect(230, 410, 69, 28);
        }
      });
      const layer = art.image(texture);
      this.root.add(layer);
      return layer;
    };
    this.body = torso(eyes[0]);
    if (name === 'hana') {
      this.knit = torso('hana-knit').setVisible(false);
      this.wave = torso('hana-happy').setVisible(false);
    }
    this.heads = eyes.map((texture, i) => {
      const id = 'head' + i;
      art.add(id, { left: -w / 2, top: -chin, right: w / 2, bottom: 20 }, p => {
        p.translate(-w / 2, -chin);
        const path = new Path2D(face);
        path.lineTo(w, 0);
        path.lineTo(0, 0);
        path.closePath();
        p.clip(path);
        // The smiling waiter leans six pixels lower in the handoff drawing.
        p.drawImage(this.source(texture), 0, texture === 'chasen-give' ? -6 : 0);
      });
      const layer = art.image(id).setVisible(i === 0).setY(chin - h);
      this.root.add(layer);
      return layer;
    });
    if (name === 'hana') this.hanaPaws();
    art.paint(acting.resolution);
  }

  private source(texture: ArtName): HTMLImageElement {
    return this.scene.textures.get(texture).getSourceImage() as HTMLImageElement;
  }

  /** The mittens sit over the needles and bonnet, so the gesture reads at phone size. */
  private hanaPaws(): void {
    const { art } = this;
    art.add('stitch', box(91, 45), p => {
      for (const [ink, width] of [['#562e1e', 14], ['#ffd48b', 7]] as const) {
        line(p, [-80, -32, 65, 27], ink, width);
      }
      ellipse(p, -78, -32, 10, 10);
      finish(p, '#ffd48b', '#562e1e', 5);
      mitten(p, -34, 10, 34);
    });
    art.add('wave', box(52, 90), p => {
      ellipse(p, 0, 34, 34, 43);
      finish(p, '#c28ea3', '#562e1e', 10);
      mitten(p, 0, -13, 38);
    });
    for (const key of ['stitch', 'stitch', 'wave']) {
      const layer = art.image(key).setVisible(false);
      this.root.add(layer);
      this.sticks.push(layer);
    }
  }

  /** Faces look a little before the head follows. The feet stay on their mark. */
  pose(dt: number, shut: boolean, smile: boolean, lean: number, look: number, dip: number): void {
    const which = smile ? 2 : shut ? 1 : 0;
    const { chin, h } = PARTS[this.name];
    this.gaze = CALM ? 0 : follow(this.gaze, look, acting.gazeLag, dt);
    const turn = CALM ? 0 : this.tilt.to(lean, dt);
    for (let i = 0; i < this.heads.length; i++) this.heads[i]!.setVisible(i === which);
    this.heads[which]!.setPosition(this.gaze * acting.glance, chin - h + (CALM ? 0 : dip * acting.dip)).setRotation(turn);
  }

  hanaHands(knit: boolean, happy: boolean, beat: number): void {
    this.body.setVisible(!knit && !happy);
    this.knit!.setVisible(knit);
    this.wave!.setVisible(happy);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      this.sticks[i]!.setVisible(knit && !CALM).setScale(-side * this.art.unit, this.art.unit)
        .setPosition(side * 39, -148 + side * beat * acting.stitch).setRotation(beat * acting.cross);
    }
    this.sticks[2]!.setVisible(happy && !CALM).setPosition(170 + beat * acting.wave, -228)
      .setRotation(beat * acting.waveAngle);
  }

  destroy(): void {
    this.root.destroy();
    this.art.destroy();
  }
}

function mitten(p: Pen, x: number, y: number, r: number): void {
  ellipse(p, x, y, r, r);
  finish(p, '#ffeada', '#562e1e', 10);
}
