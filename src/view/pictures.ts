import type * as Phaser from 'phaser';
import { ART, type ArtName } from '../config/art';
import { TUNING } from '../config/tuning';
import type { ItemId } from '../shared/types';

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

/** The same picture with its eyes closed for a moment, now and then. `phase` keeps cats from blinking together. */
export function blink(name: ArtName, seconds: number, phase: number): ArtName {
  const { every, closed } = TUNING.blink;
  const closedEyes = `${name}-blink`;
  return (seconds + phase * every) % every < closed && closedEyes in ART ? (closedEyes as ArtName) : name;
}

/** How something to eat or drink looks once it is ready. */
export function served(item: ItemId): ArtName {
  return item === 'dango' ? 'dango-golden' : item === 'cake' ? 'cake-slice' : item;
}

/** The scale that shows a picture at this height. */
export function scaleFor(image: Phaser.GameObjects.Image, height: number): number {
  return height / image.height;
}

/** The scale that fits a picture into a box. */
export function fit(image: Phaser.GameObjects.Image, width: number, height: number): number {
  return Math.min(width / image.width, height / image.height);
}
