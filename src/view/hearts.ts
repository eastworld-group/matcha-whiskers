import { finish, type Pen } from './ArtSheet';
import { INK } from './palette';

/** A round heart, about twice `r` wide. */
export function drawHeart(pen: Pen, r: number, fill: string, ink: string | null = INK): void {
  pen.beginPath();
  pen.moveTo(0, r);
  pen.bezierCurveTo(-2 * r, -r / 2, -r / 2, -1.35 * r, 0, -r / 2);
  pen.bezierCurveTo(r / 2, -1.35 * r, 2 * r, -r / 2, 0, r);
  finish(pen, fill, ink, r * 0.24);
}
