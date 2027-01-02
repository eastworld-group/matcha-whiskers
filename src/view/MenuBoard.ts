import type * as Phaser from 'phaser';
import type { DaySnapshot } from '../shared/types';
import type { Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import { CHOICES, DRINKS, type TasteStation } from '../logic/board';
import { picture, fit } from './pictures';
import { label } from './text';
import { DEPTH, type DayView } from './View';

const names: Record<TasteStation, string> = {
  milk: 'Milk', ice: 'Ice', soda: 'Soda', berry: 'Strawberry', roast: 'Hojicha', honey: 'Honey',
  ube: 'Purple yam', sugar: 'Brown sugar', sesame: 'Sesame', lemon: 'Lemon', chestnut: 'Chestnut', spring: 'Spring',
};
export type MenuButton = `taste-${TasteStation}` | 'bonus' | 'suggest' | 'startBoard';
export const tiles = CHOICES.map((taste, i) => ({
  taste, x: (i % 4 - 1.5) * 120, y: Math.floor(i / 4) * 63 - 77,
}));
export const boardScale = ({ w, h }: Layout['stage']) => Math.min(w / 568, h / 320);

export class MenuBoard implements DayView {
  private readonly panel;
  private readonly cards;
  private readonly heading;
  private readonly start;
  private readonly bonus;
  private readonly note;
  private shown: DaySnapshot['board'] = null;

  constructor(scene: Phaser.Scene) {
    const panel = this.panel = scene.add.container().setDepth(DEPTH.story - 1).setVisible(false);
    panel.add(scene.add.rectangle(0, 0, 4000, 1800, 0xf8eed8));
    const word = (size: number, x: number, y: number, text: string) =>
      label(scene, size).setText(text).setResolution(2).setPosition(x, y);
    this.heading = word(20, 0, -135, '');
    panel.add(this.heading);
    this.cards = tiles.map(({ taste, x, y }) => {
      const base = scene.add.graphics();
      const icon = picture(scene, DRINKS[taste]).setOrigin(0.5).setPosition(0, -8);
      const rank = word(14, -42, -15, '');
      const body = scene.add.container(x, y, [base, icon, rank, word(15, 0, 18, names[taste])]);
      panel.add(body);
      return { base, icon, rank };
    });
    this.note = word(15, 0, 95, '');
    panel.add(this.note);
    const action = (x: number, name: string, w: number, colour: number) => scene.add.container(x, 131, [
      scene.add.graphics().fillStyle(colour).fillRoundedRect(-w/2,-22,w,44,18)
        .lineStyle(2,0x674531).strokeRoundedRect(-w/2,-22,w,44,18), word(16,0,0,name),
    ]);
    this.start = action(190, 'Start', 108, 0xb7da95);
    const switcher = action(12, '', 218, 0xffe4ac);
    this.bonus = word(16,0,8,'');
    switcher.add([word(13,0,-10,'Tap to switch bonus'), this.bonus]);
    panel.add([action(-180, "Chasen’s picks", 146, 0xfffcf3), switcher, this.start]);
  }

  layout({ stage }: Layout): void {
    this.panel.setPosition(stage.x + stage.w / 2, stage.y + stage.h / 2).setScale(boardScale(stage));
  }

  update({ board }: DaySnapshot): void {
    if (board === this.shown) return;
    this.shown = board;
    this.panel.setVisible(!!board);
    if (!board) return;
    const { chosen, most, bonus } = board;
    this.bonus.setText(bonus === 'hearts' ? `+${TUNING.menuBoard.hearts} coins per heart` : `+${TUNING.menuBoard.foam} coins per silky bowl`);
    this.heading.setText(`Choose six tastes   ${chosen.length} / ${most}`);
    const noMilk = chosen.includes('roast') && !chosen.includes('milk');
    this.note.setText(noMilk ? 'Add milk to serve hojicha. Without it the jar stays shut.' :
      'Plain matcha is always here. Hojicha needs milk.');
    this.start.setAlpha(chosen.length === most ? 1 : 0.45);
    for (let i = 0; i < tiles.length; i++) {
      const { base, rank, icon } = this.cards[i]!;
      const n = chosen.indexOf(tiles[i]!.taste);
      rank.setText(n < 0 ? '' : String(n + 1));
      icon.setScale(fit(icon, 55, 34)).setAlpha(noMilk && tiles[i]!.taste === 'roast' ? 0.45 : 1);
      base.clear().fillStyle(n < 0 ? 0xfffcf3 : 0xdcecc1).fillRoundedRect(-56,-29,112,58,13)
        .lineStyle(n < 0 ? 1 : 3, n < 0 ? 0xcab99e : 0x47724b).strokeRoundedRect(-56,-29,112,58,13);
    }
  }

  buttonAt(px: number, py: number): MenuButton | null {
    if (!this.shown) return null;
    const x = (px - this.panel.x) / this.panel.scaleX, y = (py - this.panel.y) / this.panel.scaleY;
    for (const tile of tiles) if (Math.abs(x - tile.x) <= 56 && Math.abs(y - tile.y) <= 29) return `taste-${tile.taste}`;
    if (Math.abs(y - 131) > 23) return null;
    if (Math.abs(x + 180) <= 73) return 'suggest';
    if (Math.abs(x - 12) <= 109) return 'bonus';
    return Math.abs(x - 190) <= 54 && this.shown.chosen.length === this.shown.most ? 'startBoard' : null;
  }

  destroy(): void { this.panel.destroy(); }
}
