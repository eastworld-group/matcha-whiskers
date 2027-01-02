import type * as Phaser from 'phaser';
import type { DaySnapshot } from '../shared/types';
import { TUNING } from '../config/tuning';
import { box, ellipse, finish, line, type ArtSheet } from './ArtSheet';
import { workStroke, workWeight } from './crewMotion';
import { LayeredCat, type Cook } from './LayeredCat';
import { CALM } from './motion';
import { blink, fit, picture, swap, toolArt } from './pictures';

const { acting, staff } = TUNING;
const PAWS = { soba: '#baafa8', sumi: '#79676c', kiku: '#fffbee' };

/** Equipment sits between apron and mitten. Kiku fans the sweets to keep them fresh. */
export function cookArt(art: ArtSheet): void {
  art.add('fan', { left: -95, top: -209, right: 95, bottom: 12 }, p => {
    line(p, [0, 0, 0, -116], '#633319', 21);
    line(p, [0, 0, 0, -116], '#f4c77c', 9);
    ellipse(p, 0, -125, 85, 77);
    finish(p, '#fff4ce', '#633319', 11);
    for (const x of [-46, 0, 46]) line(p, [0, -52, x, -134], '#d29b56', 6);
    ellipse(p, 0, -137, 32, 32);
    finish(p, '#df7860', null);
  });
  for (const [name, colour] of Object.entries(PAWS)) art.add('grip-' + name, box(67), p => {
    ellipse(p, 0, 0, 56, 49);
    finish(p, colour, '#412113', 14);
  });
}

export class CookView {
  readonly cat: LayeredCat;
  private readonly tool: Phaser.GameObjects.Image;
  private readonly grip: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, private readonly art: ArtSheet, name: Cook, depth: number) {
    const cat = this.cat = new LayeredCat(scene, name);
    cat.root.setDepth(depth);
    this.tool = name === 'kiku' ? art.image('fan') : picture(scene, name === 'soba' ? 'sifter' : 'kettle');
    this.grip = art.image('grip-' + name);
    cat.root.add([this.tool, this.grip]);
  }

  update(name: Cook, side: number, clock: number, dt: number, happy: number, work: number, upgrades: DaySnapshot['upgrades']): void {
    const { cat, tool, grip, art } = this;
    const beat = Math.PI * 2 * (clock / staff.swingSeconds + side * acting.offset);
    const swing = Math.sin(beat);
    const stroke = CALM ? 0 : workStroke(name, work);
    const lift = CALM ? 0 : workWeight(work);
    const right = name === 'kiku' ? -1 : 1;
    const lean = swing * staff.tilt + right * stroke * acting.bow;
    const shut = blink(`${name}-wait`, clock, side * acting.offset).endsWith('-blink');
    cat.pose(dt, shut, happy > 0, lean, right * staff.look + swing * staff.tilt, (lift + swing) * staff.nod);
    tool.setVisible(lift > 0);
    grip.setVisible(lift > 0);
    if (!lift) return;
    const scale = Math.sqrt(lift);
    // Stay inside the helper's silhouette, clear of neighbouring station targets.
    if (name === 'soba') {
      swap(tool, toolArt('sieve', upgrades));
      tool.setScale(fit(tool, 241, 130) * scale).setPosition(21 + stroke * acting.shake, -124).setRotation(stroke * acting.roll);
    } else if (name === 'sumi') {
      swap(tool, toolArt('kettle', upgrades));
      const size = fit(tool, 190, 188) * scale;
      tool.setScale(-size, size).setPosition(40, -132).setRotation(stroke * acting.pour);
    } else {
      tool.setScale(art.unit * scale).setPosition(-98, -60).setRotation(stroke * acting.fan);
    }
    grip.setScale(art.unit).setPosition(right * (name === 'soba' ? 126 : 94), -54 - lift * acting.paw)
      .setAlpha(lift);
  }

  destroy(): void {
    this.cat.destroy();
  }
}
