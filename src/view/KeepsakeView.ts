import type * as Phaser from 'phaser';
import { type Box, inside, type Layout, trayPlace } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { DaySnapshot } from '../shared/types';
import { CALM } from './motion';
import { Crisp } from './pictures';
import { DEPTH, type DayView } from './View';

const { keepsake, ui } = TUNING;

/** The tray art sits low in its touch cell. Centre the cloth over the first seam.
 * On two-cup days use the bowl end of the extra lane, clear of the link button. */
export function keepsakePlace(layout: Layout, trays: number, pairDay = false): Box {
  const { right } = layout;
  const middle = right.y + right.h / 2;
  const size = layout.ui > 1 ? keepsake.tablet : keepsake.phone;
  if (pairDay) return { x: right.x + 2 + size / 2, y: middle, w: size, h: size };
  const first = trayPlace(layout, 0, trays);
  const second = trayPlace(layout, 1, trays);
  // KitchenView centres the 420 × 190 tray 16% below its cell centre.
  // Allow for its tilt and the garnish dots below the cake stand.
  const top = middle + 1;
  const bottom = first.y + first.h * 0.16 - first.w * (190 / 840 + ui.wiggleSway / 4);
  return { x: (first.x + second.x) / 2, y: (top + bottom) / 2, w: size, h: size };
}

/** Take's gift stays on its folded cloth, even after Chasen buys a bigger whisk. */
export class KeepsakeView implements DayView {
  private readonly small: Crisp;
  private readonly whisk: Phaser.GameObjects.Image;
  private place?: Layout;
  private spot?: Box;
  private count = 0;
  private pairDay = false;
  private wiggle = 0;

  constructor(scene: Phaser.Scene) {
    this.small = new Crisp(scene);
    // Just above the wood, behind the mender, Kitten, every plate, tray and drink.
    this.whisk = this.small.image('small-whisk', keepsake.phone).setDepth(DEPTH.sill + 0.1).setVisible(false);
  }

  layout(layout: Layout): void {
    this.place = layout;
    this.spot = undefined;
  }

  tap(x: number, y: number): boolean {
    if (!this.whisk.visible || !this.spot || !inside(this.spot, x, y)) return false;
    this.wiggle = CALM ? 0 : 1;
    return true;
  }

  update(day: DaySnapshot, dtMs: number): void {
    const { place, whisk } = this;
    whisk.setVisible(day.screen === 'service' && day.day >= keepsake.from && !day.tasting);
    if (!place || !whisk.visible) return;
    const pairDay = day.goal.feat === 'pair';
    if (!this.spot || this.count !== day.trays.length || this.pairDay !== pairDay) {
      this.count = day.trays.length;
      this.pairDay = pairDay;
      this.spot = keepsakePlace(place, this.count, pairDay);
      this.small.paint(place.density * this.spot.w / keepsake.phone);
      whisk.setPosition(this.spot.x, this.spot.y).setScale(this.spot.w / whisk.width);
    }
    if (this.wiggle > 0) {
      this.wiggle = Math.max(0, this.wiggle - dtMs / 1000 * ui.wiggleSpeed);
      whisk.setX(this.spot.x + Math.sin(this.wiggle * Math.PI * ui.wiggleTurns) * this.wiggle * keepsake.wiggle * this.spot.w);
    }
  }

  destroy(): void {
    this.whisk.destroy();
    this.small.destroy();
  }
}
