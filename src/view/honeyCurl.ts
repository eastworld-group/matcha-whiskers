import { finish, type Pen } from './ArtSheet';

/** A thread of honey on the tea, wound up from the middle. */
export function drawCurl(pen: Pen): void {
  for (const [colour, width] of [['#c98a2b', 8], ['#f3b545', 5.4], ['#ffe08a', 1.8]] as const) {
    pen.beginPath();
    for (let i = 0; i <= 90; i++) {
      const turn = (i / 90) * Math.PI * 4.6;
      const away = 4 + (i / 90) * 48;
      pen.lineTo(Math.cos(turn) * away, Math.sin(turn) * away * 0.6);
    }
    finish(pen, null, colour, width);
  }
}

/** Tea in another colour, with a soft lighter swirl in it. */
export function drawBlend(pen: Pen, rx: number, ry: number, colour: string, light: string): void {
  pen.beginPath();
  pen.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  finish(pen, colour, colour, 1);
  pen.beginPath();
  for (let i = 0; i <= 70; i++) {
    const turn = (i / 70) * Math.PI * 3.6;
    const away = 0.12 + (i / 70) * 0.62;
    pen.lineTo(Math.cos(turn) * away * rx, Math.sin(turn) * away * ry);
  }
  finish(pen, null, light, 5);
}
