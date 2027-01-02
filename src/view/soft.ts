import { lerp, smooth } from './motion';

/** The grid under a soft picture. More columns than rows would not show, and this keeps ten cats cheap. */
export const COLUMNS = 8;
export const ROWS = 12;
const PER_VERTEX = 4;

export interface Shape {
  /** Size of the picture in pixels, and its anchor as shares of it. */
  width: number;
  height: number;
  anchorX: number;
  anchorY: number;
  /** Where the head starts, as a share of the height above the feet. */
  neck: number;
}

export interface Pose {
  /** Leans the whole cat from the feet up, in cat heights at the ears. */
  sway: number;
  /** Tilts the head about the neck, in radians. */
  tilt: number;
  /** Turns the face to the side without moving its outline, -1 to 1. */
  look: number;
  /** Face down (positive) or up. */
  nod: number;
  /** Fills the belly. */
  breath: number;
  /** Bends the ear tips, in radians. */
  ear: number;
}

/** A flat grid: x, y, u, v for each corner, and two triangles for each cell. */
export function grid(columns = COLUMNS, rows = ROWS): { vertices: number[]; indices: number[] } {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) vertices.push(0, 0, column / columns, 1 - row / rows);
  }
  const at = (row: number, column: number): number => row * (columns + 1) + column;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      indices.push(at(row, column), at(row + 1, column), at(row, column + 1), 0);
      indices.push(at(row + 1, column), at(row, column + 1), at(row + 1, column + 1), 0);
    }
  }
  return { vertices, indices };
}

/** Writes the bent corners into the grid. Units are picture pixels from the anchor. */
export function bend(vertices: number[], { width, height, anchorX, anchorY, neck }: Shape, pose: Pose): void {
  const cos = Math.cos(pose.tilt);
  const sin = Math.sin(pose.tilt);
  const neckY = -(neck - (1 - anchorY)) * height;
  let i = 0;
  for (let row = 0; row <= ROWS; row++) {
    const up = 1 - row / ROWS;
    const head = smooth((up - neck + 0.05) / 0.16);
    const ear = smooth((up - 0.8) / 0.2);
    const belly = Math.sin(Math.PI * Math.min(1, up / Math.max(neck, 0.01))) * (up < neck ? 1 : 0);
    // Strongest in the middle of the face, nothing at its edge.
    const face = Math.max(0, 1 - ((up - (neck + 0.24)) / 0.3) ** 2);
    for (let column = 0; column <= COLUMNS; column++, i += PER_VERTEX) {
      const across = (column / COLUMNS - anchorX) * 2;
      let x = (column / COLUMNS - anchorX) * width * (1 + pose.breath * belly);
      let y = (row / ROWS - anchorY) * height - pose.breath * 0.35 * up * height;
      const dome = face * Math.max(0, 1 - across * across * 1.3);
      x += pose.look * dome * width * 0.075;
      y += pose.nod * dome * height * 0.05;
      const turnedX = x * cos - (y - neckY) * sin;
      const turnedY = x * sin + (y - neckY) * cos + neckY;
      x += (turnedX - x) * head;
      y += (turnedY - y) * head;
      x += pose.sway * up * up * height + pose.ear * ear * height * 0.2;
      vertices[i] = x;
      vertices[i + 1] = y;
    }
  }
}

/** Read a point inside a bent square of the cat's grid. Each corner holds x, y, u, v. */
export function onGrid(vertices: readonly number[], x: number, y: number, axis: 0 | 1): number {
  const col = x * COLUMNS;
  const row = y * ROWS;
  const stride = (COLUMNS + 1) * 4;
  const top = Math.floor(row) * stride + Math.floor(col) * 4 + axis;
  const bottom = top + stride;
  return lerp(lerp(vertices[top]!, vertices[top + 4]!, col % 1), lerp(vertices[bottom]!, vertices[bottom + 4]!, col % 1), row % 1);
}
