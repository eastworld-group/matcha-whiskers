import type * as Phaser from 'phaser';
import type { Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';
import { CALM, lerp } from './motion';
import { picture } from './pictures';
import { DEPTH, type DayView } from './View';

const { shoots, fallSeconds, bend } = TUNING.mix.spring;
// Bottom centres of the transparent frames on the 520 by 300 branch.
const joints = [[109,196],[254,156],[400,181]] as const;
const unit = 96 / (400 - 109);

export class SpringView implements DayView {
  private readonly root;
  private readonly twig;
  private readonly buds;
  private picked = 0;
  private time = 1;

  constructor(scene: Phaser.Scene) {
    const wood = picture(scene, 'spring-branch').setOrigin(0).setScale(unit);
    this.twig = scene.add.container(0,0,[wood]);
    this.buds = joints.map(([x,y], i) => {
      const shoot = picture(scene,'spring-shoot').setPosition(x * unit,y * unit).setScale(unit);
      this.twig.add(shoot);
      const leaf = picture(scene,'spring-leaf').setScale(unit).setRotation(i - 1);
      return { shoot, leaf };
    });
    this.root = scene.add.container(0,0,[...this.buds.map(b => b.leaf), this.twig])
      .setDepth(DEPTH.tools + 1).setVisible(false);
  }

  layout({ bowl }: Layout): void {
    this.root.setPosition(bowl.x,bowl.y).setScale(bowl.rx / 100);
  }

  update({ bowl }: DaySnapshot, dt: number): void {
    const mix = bowl.mix?.what === 'spring' ? bowl.mix : null;
    const count = mix ? Math.round(mix.progress * shoots.length) : bowl.spring ? shoots.length : 0;
    this.root.setVisible(bowl.phase !== 'served' && (!!mix || count > 0));
    if (count === this.picked + 1 && !CALM) this.time = 0;
    this.picked = count;
    if (!this.root.visible) return;
    this.time = Math.min(1, this.time + dt / (1000 * fallSeconds));
    const recoil = Math.sin(Math.PI * this.time);
    this.twig.setVisible(!!mix || this.time < 1).setPosition(-254 * unit, -40)
      .setAlpha(mix ? 1 : 1 - this.time).setRotation(-bend * recoil);
    for (let i = 0; i < shoots.length; i++) {
      const { shoot, leaf } = this.buds[i]!;
      shoot.setVisible(i >= count).setAlpha(i === count ? 1 : 0.62);
      const t = i === count - 1 ? this.time : 1;
      const { tip } = shoots[i]!;
      leaf.setVisible(i < count).setPosition(lerp(100 * tip.x, (i - 1) * 32, t),
        lerp(66 * tip.y, i === 1 ? -6 : 19, t * t));
    }
  }

  destroy(): void { this.root.destroy(); }
}
