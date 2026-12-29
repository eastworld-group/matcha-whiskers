import { ellipse, finish, type Pen } from './ArtSheet';

/** What falls from the sky at the stops of the tour. */
export function drawPetal(pen: Pen): void {
  ellipse(pen, 0, 0, 7.5, 4.3);
  finish(pen, '#ffc9d2', '#e79aa8', 1.2);
}

/** A single crystal catching the light between snowfalls. */
export function drawGlint(pen: Pen): void {
  pen.beginPath();
  pen.moveTo(0, -8);
  pen.quadraticCurveTo(1, -1, 7, 0);
  pen.quadraticCurveTo(1, 1, 0, 8);
  pen.quadraticCurveTo(-1, 1, -7, 0);
  pen.quadraticCurveTo(-1, -1, 0, -8);
  finish(pen, '#ffffff', '#bbd5f4', 1.2);
}

export function drawFlake(pen: Pen): void {
  ellipse(pen, 0, 0, 5, 5);
  finish(pen, '#ffffff', '#cfe0f2', 1.4);
}

/** A little five-pointed maple leaf. */
export function drawMaple(pen: Pen): void {
  pen.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const reach = i % 2 ? 3.6 : i === 0 ? 9 : 7.8;
    pen.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
  }
  pen.closePath();
  finish(pen, '#f59a78', '#c9654a', 1.3);
}
