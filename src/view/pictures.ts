import type * as Phaser from 'phaser';
import { ART, type ArtName } from '../config/art';

const FILES = import.meta.glob<string>('../../assets/game/*.png', { eager: true, query: '?url', import: 'default' });

/** Queues every painted picture. Call from a scene's preload. */
export function loadPictures(scene: Phaser.Scene): void {
  for (const name of Object.keys(ART) as ArtName[]) {
    const url = FILES[`../../assets/game/${name}.png`];
    if (url) scene.load.image(name, url);
    else console.warn(`Missing picture: ${name}`);
  }
}

/** One painted picture, held at the anchor given in ART. */
export function picture(scene: Phaser.Scene, name: ArtName): Phaser.GameObjects.Image {
  const { x, y } = ART[name];
  return scene.add.image(0, 0, name).setOrigin(x, y);
}

/** Shows another picture on the same image, with its own anchor. */
export function swap(image: Phaser.GameObjects.Image, name: ArtName): Phaser.GameObjects.Image {
  if (image.texture.key === name) return image;
  const { x, y } = ART[name];
  return image.setTexture(name).setOrigin(x, y);
}

/** The scale that shows a picture at this height. */
export function scaleFor(image: Phaser.GameObjects.Image, height: number): number {
  return height / image.height;
}

/** The scale that fits a picture into a box. */
export function fit(image: Phaser.GameObjects.Image, width: number, height: number): number {
  return Math.min(width / image.width, height / image.height);
}
