import type * as Phaser from 'phaser';
import { ART, isTalking, type ArtName } from '../config/art';
import { EXTRAS } from '../config/content';
import { TASKS } from '../config/tasks';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, ItemId, ToolId } from '../shared/types';

const FILES = import.meta.glob<string>('../../assets/web/*.webp', { eager: true, query: '?url', import: 'default' });

/** The files of every picture, for playing without a connection. */
export const PICTURE_FILES: readonly string[] = Object.values(FILES);

/** Where the picture with this name is. */
export const fileOf = (name: ArtName): string | undefined => FILES[`../../assets/web/${name}.webp`];

/** Hana and Chasen speak every day. Everybody else brings a face for the days they speak on. */
const isFace = (name: ArtName): boolean => isTalking(name) && !/^(grandma|chasen)-/.test(name);

/** Large pictures need a lot of memory, so they come and go with their day. See `StoryView`. */
const isScene = (name: ArtName): boolean => /^(story|intro|bg|wide)-/.test(name) || isFace(name);

/** The task board needs its icons even before the first visit to the garden. */
const TASK_ICONS = new Set(TASKS.map(({ icon }) => icon));
const isGarden = (name: ArtName): boolean => !TASK_ICONS.has(name) && (name.startsWith('garden-') || name.startsWith('rest-') || name.startsWith('house-'));

/**
 * Queues every picture the game always needs, and the paintings in `scenes`. Call from a scene's preload.
 * Faces come later, with `keepScenes`: a line waits for its speaker, but the game does not.
 */
export function loadPictures(scene: Phaser.Scene, scenes: ReadonlySet<ArtName>): void {
  for (const name of Object.keys(ART) as ArtName[]) if (!isScene(name) && !isGarden(name)) queue(scene, name);
  for (const name of scenes) if (!isFace(name)) queue(scene, name);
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

/** The pictures without which nobody can play, and that are not here. */
export function missingPictures(scene: Phaser.Scene): readonly ArtName[] {
  return (Object.keys(ART) as ArtName[]).filter((name) => !isScene(name) && !isGarden(name) && !scene.textures.exists(name));
}

/** Fetches the garden in the background. Returns true once everything is there that will come. */
export function loadGarden(scene: Phaser.Scene): boolean {
  if (scene.load.isLoading()) return false;
  const missing = (Object.keys(ART) as ArtName[]).filter((name) => isGarden(name) && !scene.textures.exists(name) && (gardenTries.get(name) ?? 0) < GARDEN_TRIES);
  if (missing.length === 0) return true;
  for (const name of missing) {
    gardenTries.set(name, (gardenTries.get(name) ?? 0) + 1);
    queue(scene, name);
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
  const url = fileOf(name);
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

/** How something to eat looks once it is ready, by the level of its recipe. */
const SWEETS: Readonly<Partial<Record<ItemId, readonly ArtName[]>>> = {
  dango: ['dango-golden', 'dango-2', 'dango-3'],
  cake: ['cake-slice', 'cake-slice-2', 'cake-slice-3'],
  taiyaki: ['taiyaki-golden', 'taiyaki-2', 'taiyaki-3'],
};

/** How something to eat or drink looks once it is ready. A better recipe can be seen. */
export function served(item: ItemId, upgrades?: DaySnapshot['upgrades']): ArtName {
  if (item === 'usucha') return toolArt('bowls', upgrades);
  const looks = SWEETS[item];
  if (!looks) return item as Exclude<ItemId, 'dango' | 'cake' | 'taiyaki' | 'usucha'>;
  const level = item === 'dango' ? upgrades?.dangoTaste : item === 'cake' ? upgrades?.cakeTaste : upgrades?.taiyakiTaste;
  return looks[Math.min(level ?? 0, looks.length - 1)]!;
}

/** Tools with a picture for every step, by the name they have in recipes. */
const TOOLS: Readonly<Partial<Record<ArtName, ToolId>>> = { whisk: 'whisk', kettle: 'kettle', sifter: 'sieve', cushion: 'cushions', usucha: 'bowls' };

/** How a tool looks at the step it has now. */
export function toolArt(tool: ToolId, upgrades?: DaySnapshot['upgrades']): ArtName {
  const { icon, steps } = EXTRAS.find(({ id }) => id === tool)!;
  return steps ? steps[Math.min(upgrades?.[tool] ?? 0, steps.length - 1)]!.icon : icon;
}

/** The player's own tool in the place of the plain one. Every other picture stays. */
export function owned(name: ArtName, upgrades?: DaySnapshot['upgrades']): ArtName {
  const tool = TOOLS[name];
  return tool ? toolArt(tool, upgrades) : name;
}

/** The scale that shows a picture at this height. */
export function scaleFor(image: Phaser.GameObjects.Image, height: number): number {
  return height / image.height;
}

/** The scale that fits a picture into a box. */
export function fit(image: Phaser.GameObjects.Image, width: number, height: number): number {
  return Math.min(width / image.width, height / image.height);
}

/** Where the paint is inside a picture, in shares of its size. `foot` is the middle of its lowest part. */
export interface Paint {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly foot: number;
  readonly footWidth: number;
}

let crisps = 0;

/**
 * Pictures shown much smaller than they were painted. The screen would skip most of their pixels and leave rough
 * outlines, so each one is shrunk step by step, once, to exactly the size it is shown at.
 */
export class Crisp {
  private readonly prefix = `crisp${crisps++}-`;
  private readonly shown: { readonly image: Phaser.GameObjects.Image; readonly name: ArtName; readonly width: number }[] = [];
  private sharpness = 0;
  /** Scale that shows an image at the width it was given. */
  unit = 1;

  constructor(private readonly scene: Phaser.Scene) {}

  /** A picture of this width. Call `paint` before it is shown. */
  image(name: ArtName, width: number): Phaser.GameObjects.Image {
    const image = picture(this.scene, name);
    this.shown.push({ image, name, width });
    return image;
  }

  /** Repaints for `sharpness` canvas pixels per drawing unit. Returns whether anything changed. */
  paint(sharpness: number): boolean {
    if (Math.abs(sharpness / this.sharpness - 1) < 0.01) return false;
    this.sharpness = sharpness;
    this.unit = 1 / sharpness;
    this.shown.forEach(({ image, name, width }, i) => {
      const source = this.scene.textures.get(name).getSourceImage() as HTMLImageElement;
      const w = Math.max(1, Math.round(width * sharpness));
      const h = Math.max(1, Math.round((w * source.height) / source.width));
      const key = `${this.prefix}${i}`;
      const texture = (this.scene.textures.exists(key) ? this.scene.textures.get(key) : this.scene.textures.createCanvas(key, w, h)) as Phaser.Textures.CanvasTexture;
      texture.setSize(w, h);
      const pen = texture.context;
      pen.clearRect(0, 0, w, h);
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(halved(source, w * 2), 0, 0, w, h);
      texture.refresh();
      image.setTexture(key).setScale(this.unit);
    });
    return true;
  }

  /** Where the paint is in an image made here. Needs `paint` first. */
  measure(image: Phaser.GameObjects.Image): Paint {
    const { width, height, context } = this.scene.textures.get(image.texture.key) as Phaser.Textures.CanvasTexture;
    const { data } = context.getImageData(0, 0, width, height);
    const rows: (readonly [number, number] | null)[] = [];
    for (let y = 0; y < height; y++) {
      let from = -1;
      let to = -1;
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3]! < 128) continue;
        if (from < 0) from = x;
        to = x;
      }
      rows.push(from < 0 ? null : [from, to]);
    }
    const filled = rows.flatMap((row, y) => (row ? [{ y, from: row[0], to: row[1] }] : []));
    if (filled.length === 0) return { left: 0, right: 1, top: 0, bottom: 1, foot: 0.5, footWidth: 0 };
    const top = filled[0]!.y;
    const bottom = filled[filled.length - 1]!.y + 1;
    const low = filled.filter(({ y }) => y > bottom - (bottom - top) * 0.12);
    const [from, to] = [Math.min(...low.map((row) => row.from)), Math.max(...low.map((row) => row.to))];
    return {
      left: Math.min(...filled.map((row) => row.from)) / width, right: Math.max(...filled.map((row) => row.to)) / width,
      top: top / height, bottom: bottom / height, foot: (from + to) / 2 / width, footWidth: (to - from) / width,
    };
  }

  destroy(): void {
    this.shown.forEach((_, i) => this.scene.textures.remove(`${this.prefix}${i}`));
    this.shown.length = 0;
  }
}

/** Halves a picture until it is at most twice `width`, so no pixel is skipped. */
function halved(source: HTMLImageElement | HTMLCanvasElement, width: number): HTMLImageElement | HTMLCanvasElement {
  let now = source;
  while (now.width > width) {
    const next = document.createElement('canvas');
    next.width = Math.ceil(now.width / 2);
    next.height = Math.ceil(now.height / 2);
    const pen = next.getContext('2d')!;
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(now, 0, 0, next.width, next.height);
    now = next;
  }
  return now;
}
