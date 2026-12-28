import type * as Phaser from 'phaser';
import { ART, type ArtName } from '../config/art';
import { TUNING } from '../config/tuning';
import type { ItemId } from '../shared/types';

const FILES = import.meta.glob<string>('../../assets/game/*.png', { eager: true, query: '?url', import: 'default' });

/** Story paintings fill the screen and need a lot of memory, so they come and go with their day. See `StoryView`. */
const isScene = (name: ArtName): boolean => name.startsWith('story-') || name.startsWith('intro-');

/** The garden is only seen in the evening, so its pictures wait until somebody can go there. */
const isGarden = (name: ArtName): boolean => name.startsWith('garden-') || name.endsWith('-sit');

/** Queues every picture the game always needs, and the scenes in `scenes`. Call from a scene's preload. */
export function loadPictures(scene: Phaser.Scene, scenes: ReadonlySet<ArtName>): void {
  for (const name of Object.keys(ART) as ArtName[]) if (!isScene(name) && !isGarden(name)) queue(scene, name);
  for (const name of scenes) queue(scene, name);
}

/** Fetches these scenes in the background and forgets all others. Nothing on show may still use one of those. */
export function keepScenes(scene: Phaser.Scene, scenes: ReadonlySet<ArtName>): void {
  let news = false;
  for (const name of Object.keys(ART) as ArtName[]) {
    if (!isScene(name)) continue;
    const here = scene.textures.exists(name);
    if (here && !scenes.has(name)) scene.textures.remove(name);
    if (!here && scenes.has(name)) news = queue(scene, name) || news;
  }
  if (news) scene.load.start();
}

/** Fetches the garden in the background. Returns true once everything is there. */
export function loadGarden(scene: Phaser.Scene): boolean {
  const missing = (Object.keys(ART) as ArtName[]).filter((name) => isGarden(name) && !scene.textures.exists(name));
  if (missing.length === 0) return true;
  if (scene.load.isLoading()) return false;
  for (const name of missing) {
    const tries = (gardenTries.get(name) ?? 0) + 1;
    gardenTries.set(name, tries);
    // A picture that will not come leaves an empty spot. Everything else still shows.
    if (tries > GARDEN_TRIES) scene.textures.createCanvas(name, 8, 8);
    else queue(scene, name);
  }
  scene.load.start();
  return false;
}

const GARDEN_TRIES = 3;
const gardenTries = new Map<ArtName, number>();

/** Whether a painting that nobody needs any more has arrived late. */
export function hasStray(scene: Phaser.Scene, scenes: ReadonlySet<ArtName>): boolean {
  return (Object.keys(ART) as ArtName[]).some((name) => isScene(name) && !scenes.has(name) && scene.textures.exists(name));
}

function queue(scene: Phaser.Scene, name: ArtName): boolean {
  const url = FILES[`../../assets/game/${name}.png`];
  if (url) scene.load.image(name, url);
  else console.warn(`Missing picture: ${name}`);
  return !!url;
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
