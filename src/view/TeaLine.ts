import type * as Phaser from 'phaser';
import type { DaySnapshot } from '../shared/types';
import { TUNING } from '../config/tuning';

type Ink = Phaser.GameObjects.Graphics;
const BROWN = 0x623f30;
const SHADES = [0xff9987, 0xffdc80, 0x98cfad, 0xf8b6cb];

/** In Chapter 11 a letter gets a seal after each pair of deliveries. In the garden
 * the guests light the way to the porch. Keep a gap for a star on the last dusk. */
export function lineProgress({ stop, served, totalGuests, day }: Pick<DaySnapshot, 'stop' | 'served' | 'totalGuests' | 'day'>) {
  if (stop !== 'quay' && stop !== 'yard') return -1;
  const count = Math.max(1, Math.ceil(totalGuests / 2));
  const lit = Math.min(count, Math.ceil(served / 2));
  return day * 10000 + count * 100 + lit;
}

/** The cord sits behind the guests. The panorama and this drawing are both 2000 units across. */
export function drawTeaLine(g: Ink, day: number, totalGuests: number, served: number, mail: boolean, reveal = 1): void {
  const count = Math.max(1, Math.ceil(totalGuests / 2));
  const lit = Math.ceil(served / 2);
  const ink = mail ? BROWN : 0x503447;
  let prevX = 0, prevY = 120;
  for (let i = 0; i <= count; i++) {
    const x = i === count ? 2000 : 1000 + (i - (count - 1) / 2) * Math.min(170, 1280 / count);
    const y = 222 - 102 * ((x - 1000) / 1000) ** 2;
    g.lineStyle(5, ink).lineBetween(prevX, prevY, x, y);
    prevX = x;
    prevY = y;
    if (i === count) break;
    g.lineBetween(x, y, x, y + 20);
    const colour = SHADES[i % SHADES.length]!;
    const on = i < lit;
    const pulse = i === lit - 1 && reveal < 1 ? Math.sin(Math.PI * reveal) * (1 - reveal * reveal) : 0;
    const scale = 1 + pulse * TUNING.teaLine.bounce;
    if (pulse > 0) {
      g.fillStyle(0xfff3a8, TUNING.teaLine.glow * pulse).fillCircle(x, y + 42, 45 * scale);
      for (let ray = 0; ray < 6; ray++) {
        const angle = ray * Math.PI / 3;
        const radius = 42 * scale;
        g.fillStyle(0xfff6c9, pulse).fillCircle(x + radius * Math.cos(angle), y + 42 + radius * Math.sin(angle), 5 * pulse);
      }
    }
    if (mail) {
      g.fillStyle(on ? 0xfff2ca : 0xfffcf4).fillRoundedRect(x - 35, y + 16, 70, 46, 6);
      g.lineStyle(4, ink).strokeRoundedRect(x - 35, y + 16, 70, 46, 6);
      g.lineBetween(x - 32, y + 20, x, y + 42).lineBetween(x, y + 42, x + 32, y + 20);
      g.fillStyle(colour).fillRoundedRect(x - 5, y - 3, 10, 25, 4);
      if (on) {
        g.fillStyle(0xd75140).fillCircle(x, y + 42, 11 * scale);
        g.fillStyle(0xfff5cc).fillCircle(x, y + 42 + 2 * scale, 4 * scale);
        for (let j = -1; j <= 1; j++) g.fillCircle(x + j * 5 * scale, y + 42 + (Math.abs(j) - 5) * scale, 2 * scale);
      }
    } else if (day === 77 && i === Math.floor(count / 2)) {
      g.fillStyle(0xffe795).fillCircle(x, y + 40, 7 * scale);
      g.lineStyle(4, 0xffe795).lineBetween(x, y + 23, x, y + 57).lineBetween(x - 15, y + 40, x + 15, y + 40);
    } else {
      if (on) g.fillStyle(0xffec92, 0.22).fillCircle(x, y + 42, 55 * scale);
      g.fillStyle(ink).fillRoundedRect(x - 13, y + 9, 26, 68, 6);
      g.fillStyle(on ? 0xffdf7e : colour).fillRoundedRect(x - 23, y + 16, 46, 54, 17);
      g.lineStyle(4, ink).strokeRoundedRect(x - 23, y + 16, 46, 54, 17);
      g.lineStyle(3, ink, 0.38);
      for (let j = 0; j < 3; j++) g.lineBetween(x - 22, y + 31 + j * 12, x + 22, y + 31 + j * 12);
    }
  }
}
