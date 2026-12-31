import type { HabitId } from '../shared/types';
import { drawPaw, ellipse, finish, line, type Pen } from './ArtSheet';
import { drawHeart } from './hearts';
import { INK, PAINT } from './palette';

export const HABITS = ['same', 'patient', 'hurry', 'nap', 'twins', 'encore', 'sweet', 'hum', 'chat', 'chilly', 'dreamy', 'gourmet', 'cheer', 'giving', 'grumpy', 'impatient', 'rain', 'bow', 'exact', 'two', 'first', 'byHand', 'late', 'couple', 'room', 'atOnce', 'other'] as const satisfies readonly HabitId[];

/** The small round sign that tells what a guest is like. `r` is its radius. */
export function drawHabit(pen: Pen, habit: HabitId, r: number): void {
  ellipse(pen, 0, 0, r, r);
  finish(pen, FILL[habit], INK, r * 0.18);
  const u = r / 10;
  const w = 1.7 * u;
  const stroke = (points: readonly number[], ink: string = INK, width = w) => line(pen, points.map((p) => p * u), ink, width);
  switch (habit) {
    case 'same':
      stroke([-5, -2.5, 5, -2.5], PAINT.indigo, 2.5 * u);
      stroke([-5, 2.5, 5, 2.5], PAINT.indigo, 2.5 * u);
      break;
    case 'room':
      // Empty space between each post and the low table.
      for (const side of [-1, 1]) {
        stroke([side * 7, -3, side * 7, 3], PAINT.indigo, w * 0.8);
        stroke([side * 2.6, -1, side * 2.6, 4]);
      }
      stroke([-4, -2, 4, -2], INK, w * 1.6);
      break;
    case 'atOnce':
      pen.beginPath();
      pen.arc(-3 * u, -2 * u, 3.5 * u, 0, Math.PI);
      pen.closePath();
      finish(pen, PAINT.matcha, INK, w * 0.8);
      stroke([4, -5, 4, 2]);
      for (const y of [-4.7, -2, 0.7]) {
        ellipse(pen, 4 * u, y * u, 1.55 * u, 1.55 * u);
        finish(pen, PAINT.gold, INK, u);
      }
      stroke([-5.5, 4.2, 5.5, 4.2]);
      break;
    case 'other':
      pen.beginPath();
      pen.arc(-5 * u, 0, 2.6 * u, 0, Math.PI);
      pen.closePath();
      finish(pen, PAINT.matcha, INK, w * 0.8);
      pen.beginPath();
      pen.rect(4 * u, -4 * u, 3.2 * u, 7 * u);
      finish(pen, PAINT.blush, INK, w * 0.8);
      stroke([-2, -1, 2, -1]);
      stroke([0, -3.5, 2.2, -1, 0, 1.5]);
      break;
    case 'late':
      // The sand has settled along the bottom of both halves.
      for (const side of [-1, 1]) {
        pen.beginPath();
        pen.moveTo(0, 0);
        pen.lineTo(side * 5.6 * u, -4 * u);
        pen.lineTo(side * 5.6 * u, 4 * u);
        pen.closePath();
        finish(pen, PAINT.gold, INK, w * 0.8);
        stroke([side * 5.8, -5, side * 5.8, 5]);
      }
      break;
    case 'patient':
      // A sprout: good things take time.
      stroke([0, 6, 0, -1]);
      for (const side of [-1, 1]) {
        ellipse(pen, side * 3 * u, -2.6 * u, 3.3 * u, 1.9 * u, side * -0.6);
        finish(pen, PAINT.matcha, INK, w * 0.6);
      }
      break;
    case 'hurry':
      // A letter on its way.
      pen.beginPath();
      pen.rect(-2.6 * u, -3.4 * u, 8 * u, 6.4 * u);
      finish(pen, '#fffdf6', INK, w * 0.8);
      stroke([-2.6, -3.2, 1.4, 0.4, 5.4, -3.2], INK, w * 0.8);
      stroke([-7, -1.6, -4.6, -1.6]);
      stroke([-6.4, 1.6, -4.6, 1.6]);
      break;
    case 'nap':
      drawZ(pen, -1.6 * u, 1.6 * u, 3 * u, w);
      drawZ(pen, 3.6 * u, -3.8 * u, 1.9 * u, w * 0.8);
      break;
    case 'couple':
      for (const side of [-1, 1]) {
        pen.save();
        pen.translate(side * 3.6 * u, 0);
        pen.rotate(-side * 0.24);
        pen.beginPath();
        pen.roundRect(-3 * u, -3 * u, 6 * u, 7 * u, 1.6 * u);
        finish(pen, side < 0 ? PAINT.glaze : '#fffdf6', INK, w * 0.82);
        stroke([-3, -2.8, 3, -2.8]);
        pen.restore();
      }
      break;
    case 'twins':
      for (const side of [-1, 1]) {
        ellipse(pen, side * 3.1 * u, u, 2.8 * u, 2.6 * u);
        finish(pen, PAINT.glaze, INK, w * 0.7);
        stroke([side * 3.1 - 2.2, -0.6, side * 3.1 - 1.8, -3.6, side * 3.1, -1.5, side * 3.1 + 1.8, -3.6, side * 3.1 + 2.2, -0.6], INK, w * 0.7);
      }
      break;
    case 'encore':
      // Two bowls, one on the other.
      for (const y of [-3.4, 2]) {
        pen.beginPath();
        pen.arc(0, y * u, 4.4 * u, 0, Math.PI);
        pen.closePath();
        finish(pen, PAINT.matcha, INK, w * 0.8);
      }
      break;
    case 'sweet':
      stroke([-5, 5, 5, -5], PAINT.bambooShade, w * 1.1);
      for (const [d, fill] of [[-3.2, PAINT.matcha], [0, '#fffdf6'], [3.2, PAINT.blush]] as const) {
        ellipse(pen, d * u, -d * u, 2.4 * u, 2.4 * u);
        finish(pen, fill, INK, w * 0.7);
      }
      break;
    case 'hum':
      drawNote(pen, u);
      break;
    case 'chat':
      drawTalk(pen, u);
      break;
    case 'chilly':
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        stroke([Math.cos(a) * 5.4, Math.sin(a) * 5.4, -Math.cos(a) * 5.4, -Math.sin(a) * 5.4], PAINT.indigo, w);
      }
      break;
    case 'dreamy':
      for (const [x, y, s] of [[-2.8, 0.8, 3], [2.6, 0.8, 3.2], [0, -1.8, 3.6]] as const) {
        ellipse(pen, x * u, y * u, s * u, s * u * 0.9);
        finish(pen, null, INK, w * 1.4);
      }
      for (const [x, y, s] of [[-2.8, 0.8, 3], [2.6, 0.8, 3.2], [0, -1.8, 3.6]] as const) {
        ellipse(pen, x * u, y * u, s * u, s * u * 0.9);
        finish(pen, '#ffffff', null);
      }
      break;
    case 'gourmet':
      pen.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * (i / 5 - 0.5);
        const reach = (i % 2 ? 2.9 : 6) * u;
        pen.lineTo(Math.cos(a) * reach, Math.sin(a) * reach);
      }
      pen.closePath();
      finish(pen, PAINT.gold, INK, w * 0.8);
      break;
    case 'cheer':
      ellipse(pen, 0, 0, 4.4 * u, 4.8 * u);
      finish(pen, PAINT.heart, INK, w * 0.8);
      stroke([-2.4, -5, 2.4, -5]);
      stroke([-2.4, 5, 2.4, 5]);
      break;
    case 'giving':
      // A present.
      pen.beginPath();
      pen.rect(-4.6 * u, -1.6 * u, 9.2 * u, 6.8 * u);
      finish(pen, PAINT.blush, INK, w * 0.8);
      stroke([0, -1.6, 0, 5.2], PAINT.gold, w * 1.2);
      for (const side of [-1, 1]) {
        ellipse(pen, side * 2.3 * u, -3.8 * u, 2.3 * u, 1.6 * u, side * 0.5);
        finish(pen, PAINT.gold, INK, w * 0.7);
      }
      break;
    case 'grumpy':
      // His own little rain cloud.
      for (const fill of [null, '#9aa3bd']) {
        for (const [x, y, s] of [[-3, -0.6, 2.6], [2.8, -0.6, 2.8], [0, -2.8, 3.2]] as const) {
          ellipse(pen, x * u, y * u, s * u, s * u * 0.9);
          finish(pen, fill, fill ? null : INK, w * 1.4);
        }
      }
      for (const x of [-3, 0.2, 3.4]) stroke([x, 3.4, x - 1, 6], PAINT.indigo, w * 0.9);
      break;
    case 'exact':
      // Water, just to the line.
      pen.beginPath();
      pen.arc(0, -1.4 * u, 5 * u, 0, Math.PI);
      pen.closePath();
      finish(pen, '#7ea6c4', INK, w * 0.8);
      stroke([-6.6, -1.4, 6.6, -1.4], PAINT.matcha, w * 1.2);
      break;
    case 'two':
      // Two bowls, side by side.
      for (const side of [-1, 1]) {
        pen.beginPath();
        pen.arc(side * 3.3 * u, -1 * u, 3 * u, 0, Math.PI);
        pen.closePath();
        finish(pen, side < 0 ? PAINT.matcha : PAINT.glaze, INK, w * 0.8);
      }
      break;
    case 'bow':
      // Two little paper antlers on a headband.
      line(pen, [-5 * u, 6.2 * u, -2 * u, 5.2 * u, 2 * u, 5.2 * u, 5 * u, 6.2 * u], INK, w);
      for (const side of [-1, 1]) line(pen, [side * 1.2 * u, 5.4 * u, side * 2.6 * u, 0.6 * u, side * 5.6 * u, -4.4 * u], INK, w), line(pen, [side * 2.6 * u, 0.6 * u, side * 1.2 * u, -4.8 * u], INK, w);
      break;
    case 'first':
      // A little anchor: here I am, and here I stay.
      ellipse(pen, 0, -4.6 * u, 1.5 * u, 1.5 * u);
      finish(pen, null, INK, w);
      stroke([0, -3, 0, 5.4], INK, w * 1.1);
      stroke([-2.6, -1, 2.6, -1], INK, w * 1.1);
      line(pen, [-5 * u, 1.8 * u, -3.6 * u, 4.6 * u, 0, 5.8 * u, 3.6 * u, 4.6 * u, 5 * u, 1.8 * u], INK, w * 1.1);
      break;
    case 'byHand':
      // A paw.
      drawPaw(pen, u * 0.36, INK);
      break;
    case 'rain':
      // One drop.
      pen.beginPath();
      pen.moveTo(0, -6 * u);
      pen.bezierCurveTo(1.5 * u, -2.4 * u, 4.6 * u, -0.4 * u, 4.6 * u, 2 * u);
      pen.bezierCurveTo(4.6 * u, 6.8 * u, -4.6 * u, 6.8 * u, -4.6 * u, 2 * u);
      pen.bezierCurveTo(-4.6 * u, -0.4 * u, -1.5 * u, -2.4 * u, 0, -6 * u);
      finish(pen, '#7ea6c4', INK, w * 0.8);
      break;
    case 'impatient':
      // Two marks: now, now!
      for (const x of [-2.4, 2.4]) {
        stroke([x, -5.4, x, 1], PAINT.seal, w * 1.7);
        ellipse(pen, x * u, 4.6 * u, 1.4 * u, 1.4 * u);
        finish(pen, PAINT.seal, null);
      }
      break;
  }
}

const FILL: Readonly<Record<HabitId, string>> = {
  room: '#e2f3fb', atOnce: '#fbe1e4', other: '#e6efc8',
  same: '#e6efc8',
  patient: '#f4fae3', hurry: '#fbd9cf', nap: '#dfe6fa', twins: '#fff1dc', encore: '#f4fae3', sweet: '#fff6e6',
  hum: '#fdf0b9', chat: '#fbe3cf', chilly: '#e2f3fb', dreamy: '#cfe3f5', gourmet: '#fbe1e4', cheer: '#fdf0b9', giving: '#d8f1e6', grumpy: '#dcdde8', impatient: '#d9ecfb', rain: '#cfe0ea', bow: '#e6efc8', exact: '#e3e6ee', two: '#eef4d6', first: '#dfe7f4', byHand: '#fbe8c4', late: '#e2f3fb', couple: '#fbe1e4',
};

export function drawZ(pen: Pen, x: number, y: number, size: number, width: number, ink: string = PAINT.indigo): void {
  line(pen, [x - size, y - size, x + size, y - size, x - size, y + size, x + size, y + size], ink, width);
}

/** A music note, around (0,0), for `u` a tenth of its room. */
export function drawNote(pen: Pen, u: number): void {
  line(pen, [2.2 * u, 3 * u, 2.2 * u, -5 * u, 5 * u, -3 * u], INK, 1.7 * u);
  ellipse(pen, -0.2 * u, 3.4 * u, 2.7 * u, 2.1 * u, -0.3);
  finish(pen, INK, null);
}

/** A little speech bubble with a heart in it. */
export function drawTalk(pen: Pen, u: number): void {
  pen.beginPath();
  pen.roundRect(-5.6 * u, -5.2 * u, 11.2 * u, 8.6 * u, 3.4 * u);
  finish(pen, '#fffdf6', INK, 1.3 * u);
  pen.beginPath();
  pen.moveTo(-3 * u, 3 * u);
  pen.lineTo(-3.4 * u, 6.2 * u);
  pen.lineTo(0.4 * u, 3 * u);
  finish(pen, '#fffdf6', INK, 1.3 * u);
  line(pen, [-2.6 * u, 2.6 * u, 0, 2.6 * u], '#fffdf6', 1.7 * u);
  pen.save();
  pen.translate(0, -0.8 * u);
  drawHeart(pen, 2.2 * u, PAINT.heart, null);
  pen.restore();
}
