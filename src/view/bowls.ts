import { BOWL_TILT, BOWL_UNITS, teaDepth, teaSize } from '../config/layout';
import { TUNING } from '../config/tuning';
import { ellipse, finish, line, type Pen } from './ArtSheet';
import { INK, PAINT } from './palette';

type Motif = 'chip' | 'glaze' | 'waves' | 'leaves' | 'seams' | 'moon' | 'straw';
export interface BowlLook {
  readonly fill: string;
  readonly shade: string;
  readonly foot: string;
  readonly motif: Motif;
}

/** The big bowl at every step, in the same colours as the small pictures `bowl-1` to `bowl-7`. */
export const BOWLS: readonly BowlLook[] = [
  { fill: '#e6b592', shade: '#d49e7a', foot: '#d49e7a', motif: 'chip' },
  { fill: PAINT.cream, shade: PAINT.creamShade, foot: PAINT.creamShade, motif: 'glaze' },
  { fill: '#fff8ea', shade: '#eadfd0', foot: '#eadfd0', motif: 'waves' },
  { fill: '#a8d77c', shade: '#8fc265', foot: '#8fc265', motif: 'leaves' },
  { fill: '#d9c1ec', shade: '#c4a8de', foot: '#c4a8de', motif: 'seams' },
  { fill: '#4a62b4', shade: '#3c5199', foot: '#3c5199', motif: 'moon' },
  { fill: '#3c7d62', shade: '#316a53', foot: '#316a53', motif: 'straw' },
];

/** The cut half on the chestnut bowl, with a strip of shell and a glossy yellow centre. */
export function drawChestnut(pen: Pen): void {
  pen.beginPath();
  pen.moveTo(1, -13);
  pen.bezierCurveTo(4, -6, 15, -5, 15, 4);
  pen.bezierCurveTo(15, 16, -16, 15, -15, 3);
  pen.quadraticCurveTo(-15, -4, 1, -13);
  finish(pen, '#e8a65e', INK, 2.4);
  pen.beginPath();
  pen.moveTo(1, -12);
  pen.bezierCurveTo(6, -5, 13, -4, 12, 2);
  pen.bezierCurveTo(10, 11, -15, 7, -12, -1);
  pen.quadraticCurveTo(-10, -6, 1, -12);
  finish(pen, '#ffda80', '#8f4829', 2.2);
  line(pen, [-7, -1, -4, -4], '#fff7ca', 2);
}

const STEPS = 72;
/** The lower edge of the lip at `x`, from where the outside of the bowl can be seen. */
const lipAt = (x: number): number => -4 + 78 * Math.sqrt(Math.max(0, 1 - (x / 114) ** 2));

export function drawBowl(pen: Pen, look: BowlLook): void {
  pen.globalAlpha = 0.17;
  ellipse(pen, 3, 94, 94, 14);
  finish(pen, INK, null);
  pen.globalAlpha = 1;
  // Low foot, tucked underneath the bowl.
  ellipse(pen, 0, 90, 48, 14);
  finish(pen, look.foot, INK, 3);
  const side = () => {
    pen.beginPath();
    pen.moveTo(-114, -4);
    pen.bezierCurveTo(-114, 53, -72, 94, 0, 94);
    pen.bezierCurveTo(72, 94, 114, 53, 114, -4);
    pen.closePath();
  };
  side();
  finish(pen, look.fill, null);
  pen.save();
  pen.clip();
  // One soft shadow on the right.
  pen.beginPath();
  pen.moveTo(100, 9);
  pen.quadraticCurveTo(82, 87, -20, 94);
  pen.lineTo(120, 100);
  pen.lineTo(120, 0);
  finish(pen, look.shade, null);
  MOTIFS[look.motif](pen);
  pen.restore();
  side();
  finish(pen, null, INK, 3);

  // The near lip stays cream, continuous with the outside.
  ellipse(pen, 0, -4, 114, 78);
  finish(pen, PAINT.cream, null);
  pen.beginPath();
  pen.ellipse(0, -4, 114, 78, 0, Math.PI, Math.PI * 2);
  finish(pen, null, INK, 3);
  ellipse(pen, 0, -4, 106, 72);
  finish(pen, PAINT.creamShade, null);
  // Fill line on the far wall, where a surface at that level will touch it.
  const level = TUNING.pour.fillLine;
  const size = teaSize(level);
  pen.beginPath();
  pen.ellipse(0, teaDepth(level), BOWL_UNITS * size, BOWL_UNITS * BOWL_TILT * size, 0, Math.PI * 1.2, Math.PI * 1.8);
  pen.setLineDash([7, 7]);
  finish(pen, null, PAINT.matchaDark, 3);
  pen.setLineDash([]);
}

/** Only a narrow crescent of the outside is seen from above, so every pattern runs along it. */
const MOTIFS: Readonly<Record<Motif, (pen: Pen) => void>> = {
  chip(pen) {
    for (const [x, turn] of [[-62, 0.4], [-54, -0.5]] as const) {
      const y = lipAt(x) + 5;
      line(pen, [x, y - 5, x + 4 * turn, y, x - 3 * turn, y + 6], '#a9714e', 2.4);
    }
  },
  glaze(pen) {
    pen.beginPath();
    pen.moveTo(-120, -4);
    for (let i = 0; i <= STEPS; i++) {
      const turn = Math.PI * (1 - i / STEPS);
      const run = 8 + 7 * Math.sin(i * 0.52) + 4 * Math.sin(i * 0.23 + 1);
      pen.lineTo(Math.cos(turn) * 120, -4 + Math.sin(turn) * 78 + run * (0.4 + 0.6 * Math.sin(turn)));
    }
    pen.lineTo(120, -4);
    finish(pen, PAINT.glaze, null);
  },
  waves(pen) {
    for (let x = -96; x <= 96; x += 16) {
      for (const r of [8, 4]) {
        pen.beginPath();
        pen.arc(x, lipAt(x) + 14, r, Math.PI, Math.PI * 2);
        finish(pen, null, '#7f9be0', 2.4);
      }
    }
  },
  leaves(pen) {
    for (const x of [-78, -40, 0, 40, 78]) {
      const y = lipAt(x) + 11;
      for (const turn of [-0.9, 0, 0.9]) {
        ellipse(pen, x + Math.sin(turn) * 6, y - Math.cos(turn) * 3 + 2, 2.8, 6, turn);
        finish(pen, '#f1f8cf', null);
      }
    }
  },
  seams(pen) {
    for (const [x, bend] of [[-74, 1], [-30, -1], [16, 1], [58, -1]] as const) {
      const y = lipAt(x);
      line(pen, [x, y - 3, x + 6 * bend, y + 7, x - 2 * bend, y + 13, x + 5 * bend, y + 26], '#e8b53c', 3.4);
      line(pen, [x + 6 * bend, y + 7, x + 15 * bend, y + 9], '#e8b53c', 2.6);
    }
  },
  straw(pen) {
    for (let x = -96; x <= 96; x += 12) {
      const y = lipAt(x) + 10;
      line(pen, [x - 3, y - 5, x + 3, y, x - 3, y + 5], '#f4e3a0', 2.4);
    }
    ellipse(pen, 0, lipAt(0) + 10, 9, 5, -0.6);
    finish(pen, '#cfe78c', '#316a53', 1.6);
  },
  moon(pen) {
    ellipse(pen, 0, lipAt(0) + 10, 8, 7);
    finish(pen, '#fbe48f', null);
    for (const x of [-84, -58, -32, 32, 58, 84]) {
      const y = lipAt(x) + 9 + (Math.abs(x) === 58 ? 4 : 0);
      pen.beginPath();
      for (let k = 0; k < 8; k++) {
        const reach = k % 2 ? 1.6 : 4.8;
        pen.lineTo(x + Math.cos((k * Math.PI) / 4) * reach, y + Math.sin((k * Math.PI) / 4) * reach);
      }
      pen.closePath();
      finish(pen, '#fbe48f', null);
    }
  },
};
