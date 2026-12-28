import type * as Phaser from 'phaser';

export type Pen = CanvasRenderingContext2D;
type Image = Phaser.GameObjects.Image;

/** Edges of a drawing around its pivot point (0,0). */
interface Bounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

interface Drawing {
  readonly bounds: Bounds;
  readonly draw: (pen: Pen) => void;
}

let sheets = 0;

/**
 * Placeholder pictures drawn in code. Each is painted once into a texture at screen sharpness and
 * repainted only when that sharpness changes, so frames just move images around.
 */
export class ArtSheet {
  /** Scale that shows an image at its drawn size. Multiply by it when animating an image's scale. */
  unit = 1;
  private sharpness = 0;
  private readonly prefix = `art${sheets++}-`;
  private readonly drawings = new Map<string, Drawing>();
  private readonly images: Image[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  add(name: string, bounds: Bounds, draw: (pen: Pen) => void): this {
    this.drawings.set(name, { bounds, draw });
    this.scene.textures.createCanvas(this.prefix + name, 1, 1);
    return this;
  }

  image(name: string): Image {
    const { left, top, right, bottom } = this.drawings.get(name)!.bounds;
    const image = this.scene.add.image(0, 0, this.prefix + name);
    image.setOrigin(-left / (right - left), -top / (bottom - top)).setScale(this.unit);
    this.images.push(image);
    return image;
  }

  /** Shows another drawing on an image made by `image`. */
  use(image: Image, name: string): Image {
    const { left, top, right, bottom } = this.drawings.get(name)!.bounds;
    return image.setTexture(this.prefix + name).setOrigin(-left / (right - left), -top / (bottom - top));
  }

  /** Repaints for `sharpness` canvas pixels per drawing unit. */
  paint(sharpness: number): void {
    if (Math.abs(sharpness / this.sharpness - 1) < 0.01) return;
    this.sharpness = sharpness;
    const before = this.unit;
    this.unit = 1 / sharpness;
    for (const [name, { bounds, draw }] of this.drawings) {
      const texture = this.scene.textures.get(this.prefix + name) as Phaser.Textures.CanvasTexture;
      const width = Math.ceil((bounds.right - bounds.left) * sharpness);
      const height = Math.ceil((bounds.bottom - bounds.top) * sharpness);
      texture.setSize(width, height);
      const pen = texture.context;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, width, height);
      pen.setTransform(sharpness, 0, 0, sharpness, -bounds.left * sharpness, -bounds.top * sharpness);
      pen.lineJoin = pen.lineCap = 'round';
      draw(pen);
      texture.refresh();
    }
    const change = this.unit / before;
    for (const image of this.images) {
      image.setTexture(image.texture.key);
      image.setScale(image.scaleX * change, image.scaleY * change);
    }
  }

  /** Removes the textures. Images are removed with the containers that hold them. */
  destroy(): void {
    for (const name of this.drawings.keys()) this.scene.textures.remove(this.prefix + name);
    this.drawings.clear();
    this.images.length = 0;
  }
}

export function box(halfWidth: number, halfHeight = halfWidth): Bounds {
  return { left: -halfWidth, top: -halfHeight, right: halfWidth, bottom: halfHeight };
}

export function ellipse(pen: Pen, x: number, y: number, rx: number, ry: number, turn = 0): void {
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
}

/** Fills and outlines the current path. */
export function finish(pen: Pen, fill: string | null, ink: string | null, width = 2.4): void {
  if (fill) {
    pen.fillStyle = fill;
    pen.fill();
  }
  if (ink) {
    pen.strokeStyle = ink;
    pen.lineWidth = width;
    pen.stroke();
  }
}

/** Draws a line through points given as x, y, x, y... */
export function line(pen: Pen, points: readonly number[], ink: string, width: number): void {
  pen.beginPath();
  pen.moveTo(points[0]!, points[1]!);
  for (let i = 2; i < points.length; i += 2) pen.lineTo(points[i]!, points[i + 1]!);
  pen.strokeStyle = ink;
  pen.lineWidth = width;
  pen.stroke();
}

/** One bump-edged cloud shape, used for foam. */
export function cloud(pen: Pen, bumps: readonly (readonly [number, number, number])[], fill: string, ink: string): void {
  for (const [x, y, r] of bumps) {
    ellipse(pen, x, y, r, r * 0.9);
    finish(pen, null, ink, 3.6);
  }
  for (const [x, y, r] of bumps) {
    ellipse(pen, x, y, r, r * 0.9);
    finish(pen, fill, null);
  }
}

/** Our paw print, about 20 units wide at size 1. */
export function drawPaw(pen: Pen, size: number, colour: string): void {
  for (const [x, y, rx, ry] of [[0, 4.5, 7, 6], [-8.6, -2.5, 2.9, 3.7], [-3.2, -8.2, 2.9, 3.8], [3.2, -8.2, 2.9, 3.8], [8.6, -2.5, 2.9, 3.7]] as const) {
    ellipse(pen, x * size, y * size, rx * size, ry * size);
    finish(pen, colour, null);
  }
}
