import type * as Phaser from 'phaser';
import type { Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import { FONT, INK } from './palette';

/** Real type in the game's round font. Kept sharp by `sharpen` when the screen changes. */
export function label(scene: Phaser.Scene, size: number, align: 'left' | 'center' = 'center'): Phaser.GameObjects.Text {
  return scene.add
    .text(0, 0, '', { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color: INK, align })
    .setOrigin(align === 'left' ? 0 : 0.5, 0.5);
}

export function sharpen(texts: readonly Phaser.GameObjects.Text[], density: number): void {
  for (const text of texts) text.setResolution(density);
}

/** How much bigger the small words beside the cats are than on a phone. On a tablet the cats grow, so the words do, too. */
export function textScale({ stage }: Layout): number {
  const { phone, most } = TUNING.talk;
  return Math.min(most, Math.max(1, stage.h / phone));
}
