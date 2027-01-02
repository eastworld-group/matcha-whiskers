import { drawPaw } from './ArtSheet';
import type * as Phaser from 'phaser';
import { ART, UJI_ART, type ArtName } from '../config/art';
import { DAYS, EXTRAS } from '../config/content';
import { castFor, isFilm, isGarden, isScene, NAMES, SWEETS } from '../config/cast';
import { TUNING } from '../config/tuning';
import type { DaySnapshot, DrinkId, ItemId, ToolId } from '../shared/types';

const FILES = import.meta.glob<string>('../../assets/web/*.webp', { eager: true, query: '?url', import: 'default' });

/** The files of every picture the game shows, for playing without a connection. Some others wait for a later chapter. */
export const PICTURE_FILES: readonly string[] = NAMES.flatMap((name) => FILES[`../../assets/web/${name}.webp`] ?? []);

/** Where the picture with this name is. */
export const fileOf = (name: ArtName): string | undefined => FILES[`../../assets/web/${name}.webp`];

/** The last stop of chapter nine is the first time we need tomorrow's Uji art.
 * Already seen optional assets can stay on disk across visits. */
export const beforeUji = 63;
const later = (name: ArtName, reached: number) =>
  reached < beforeUji && (name in UJI_ART || name === 'place-uji');
export function offlinePictures(day: number) {
  const files: string[] = [], optional: string[] = [];
  for (const name of NAMES) {
    const url = fileOf(name);
    if (url) (isFilm(name) || later(name,day) ? optional : files).push(url);
  }
  return { files, optional };
}

const SCENES = NAMES.filter(name => isScene(name) && !isFilm(name));
const GARDEN = NAMES.filter((name) => isGarden(name) || name.startsWith('house-'));

/** Queue the opening pictures in preload, or the missing ones for a later day. */
export function loadPictures(scene: Phaser.Scene, names: Iterable<ArtName>): void {
  for (const name of names) if (!isFilm(name)) queue(scene, name);
}

export function missingPictures(scene: Phaser.Scene, names: Iterable<ArtName> = NAMES.filter((name) => !isScene(name) && !isGarden(name) && !isFilm(name))): ArtName[] {
  return Array.from(names).filter((name) => !isFilm(name) && !scene.textures.exists(name));
}

/** Build just one day's list at a time, away from Start and the frame that opens a day.
 * Wrap around for old saves. Yield even on an empty day to bound the work per idle turn. */
function* roadAfter(day: number, reached: number, ahead: number): Generator<ArtName | null> {
  const seen = new Set<ArtName>();
  const start = DAYS.findIndex((plan) => plan.day === day);
  for (let i = 1; i <= Math.min(ahead, DAYS.length); i++) {
    for (const name of castFor(DAYS[(start + i) % DAYS.length]!)) {
      if (isFilm(name) || later(name,reached) || seen.has(name)) continue;
      seen.add(name);
      yield name;
    }
    yield null;
  }
  if (ahead >= DAYS.length) yield* GARDEN;
}

/** A selected day takes priority over the road, even in the middle of a background request. */
export class PictureQueue {
  private road?: Generator<ArtName | null>;
  private tomorrow = true;
  private paintings: ArtName[] = [];
  private page: ArtName[] = [];
  private pending = false;
  private scheduled = false;
  private stopped = false;

  constructor(private readonly scene: Phaser.Scene, private readonly filmFile = fileOf) {}

  after(day: number, reached = day, ahead = DAYS.length): void {
    this.road = roadAfter(day, reached, ahead);
    this.tomorrow = true;
    this.paintings = [];
    this.page = [];
  }

  private filmSet = new Set<ArtName>();
  private readonly requests = new Map<ArtName, HTMLImageElement>();
  private readonly shared = new Set<ArtName>();

  /** Decode outside the day loader. A skipped picture can never block a day
   * or enter the texture manager after its last user has detached. */
  film(names: Set<ArtName>): void {
    const { scene, filmSet, requests } = this;
    this.filmSet = names;
    for (const name of filmSet) {
      if (names.has(name) || !isFilm(name)) continue;
      const pending = requests.get(name);
      if (pending) {
        pending.onload = pending.onerror = null;
        pending.removeAttribute('src');
        requests.delete(name);
      }
      if (scene.textures.exists(name)) scene.textures.remove(name);
    }
    for (const name of names) {
      if (scene.textures.exists(name) || requests.has(name)) continue;
      const url = this.filmFile(name);
      if (!url) continue;
      if (!isFilm(name)) {
        // Existing cast pictures are shared with the day, book and garden.
        this.shared.add(name);
        continue;
      }
      const image = new Image();
      requests.set(name, image);
      image.onload = () => {
        if (requests.get(name) !== image) return;
        requests.delete(name);
        if (!this.stopped && this.filmSet.has(name)) scene.textures.addImage(name, image);
      };
      image.onerror = () => { if (requests.get(name) === image) requests.delete(name); };
      image.src = url;
    }
    this.loadShared();
  }

  private readonly loadShared = (): void => {
    const { scene, shared } = this;
    if (!this.filmSet.size && shared.size) shared.clear();
    if (this.stopped || !shared.size) return;
    if (scene.load.isLoading()) {
      scene.load.off('complete', this.loadShared);
      scene.load.once('complete', this.loadShared);
      return;
    }
    let queued = false;
    for (const name of shared) {
      if (this.filmSet.has(name) && !scene.textures.exists(name) && queue(scene, name)) queued = true;
    }
    shared.clear();
    if (queued) scene.load.start();
  };

  filmReady(names: ReadonlySet<ArtName>): boolean {
    for (const name of names) {
      if (!this.scene.textures.exists(name) && (this.requests.has(name) || (!isFilm(name) && this.filmFile(name)))) return false;
    }
    return true;
  }

  /** An open page should not have to wait for the last stop of the road. */
  preview(names: readonly ArtName[]): void {
    this.page = missingPictures(this.scene, names);
  }

  /** Called after StoryView has detached the paintings that are leaving. */
  keep(scenes: ReadonlySet<ArtName>): void {
    const { textures } = this.scene;
    for (const name of SCENES) if (!this.filmSet.has(name) && !scenes.has(name) && textures.exists(name)) textures.remove(name);
    this.paintings = missingPictures(this.scene, scenes);
  }

  /** Safari without idle callbacks gets the same one-file limit. */
  schedule(): void {
    if (this.filmSet.size || this.stopped || this.scheduled || this.pending || (!this.road && !this.paintings.length && !this.page.length) || this.scene.load.isLoading()) return;
    this.scheduled = true;
    if (typeof requestIdleCallback === 'function') requestIdleCallback(this.idle);
    else requestAnimationFrame(this.idle);
  }

  stop(): void {
    this.stopped = true;
    this.film(new Set());
  }

  private readonly idle = (): void => {
    this.scheduled = false;
    if (this.filmSet.size || this.stopped || this.pending || this.scene.load.isLoading()) return;
    let name = this.page.shift() ?? (this.tomorrow ? undefined : this.paintings.shift());
    while (!name && this.road) {
      const next = this.road.next();
      if (next.done) {
        this.road = undefined;
        return;
      }
      if (!next.value) {
        this.tomorrow = false;
        return;
      }
      if (!this.scene.textures.exists(next.value)) name = next.value;
    }
    if (name && !this.scene.textures.exists(name) && queue(this.scene, name)) this.scene.load.start();
  };

  /** Nothing changes in DayRun until every required texture has actually been installed. */
  require(names: ReadonlySet<ArtName>, waiting: () => void, ready: () => void, failed: (lost: ArtName[], retry: () => void) => void): void {
    const { scene } = this;
    if (this.pending || this.stopped) return;
    if (!missingPictures(scene, names).length) return ready();
    this.pending = true;
    waiting();
    const check = () => {
      if (this.stopped) return;
      const lost = missingPictures(scene, names);
      if (lost.length) return failed(lost, run);
      this.pending = false;
      ready();
    };
    const run = () => {
      if (this.stopped) return;
      if (scene.load.isLoading()) return void scene.load.once('complete', run);
      const lost = missingPictures(scene, names);
      if (!lost.length) return check();
      loadPictures(scene, lost);
      scene.load.once('complete', check);
      scene.load.start();
    };
    run();
  }
}

/** Fetches the garden in the background. Returns true once everything is there that will come. */
export function loadGarden(scene: Phaser.Scene): boolean {
  if (scene.load.isLoading()) return false;
  const missing = GARDEN.filter((name) => !scene.textures.exists(name) && (gardenTries.get(name) ?? 0) < GARDEN_TRIES);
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

function queue(scene: Phaser.Scene, name: ArtName): boolean {
  const url = fileOf(name);
  if (url) scene.load.image(name, url, { responseType: 'blob', timeout: 30000 });
  else console.warn(`Missing picture: ${name}`);
  return !!url;
}

type Image = Phaser.GameObjects.Image;
interface Waiting { name: ArtName; width?: number; height?: number }
const waiting = new WeakMap<Image, Waiting>();

/** Preserve the origin and sizing a view gives a hidden image before its day.
 * A swap cancels any earlier request, so a late icon cannot overwrite a newer one. */
function defer(image: Image, name: ArtName, width?: number): void {
  const request: Waiting = { name, width };
  waiting.set(image, request);
  image.scene.textures.once(`addtexture-${name}`, () => {
    if (!image.scene || waiting.get(image) !== request) return;
    waiting.delete(image);
    const { originX, originY } = image;
    image.setTexture(name).setOrigin(originX, originY);
    if (request.width) image.setScale(request.height ? fit(image, request.width, request.height) : request.width / image.width);
  });
}

export function picture(scene: Phaser.Scene, name: ArtName, width?: number): Image {
  const { x, y } = ART[name];
  const late = scene.textures.exists?.(name) === false;
  const image = scene.add.image(0, 0, late ? '__DEFAULT' : name).setOrigin(x, y);
  if (late) defer(image, name, width);
  return image;
}

export const PAINTED_RIGS = ['rig-new', 'rig-new-blue', 'rig-new-cherry'] as const;
export const rigPaint = (day: Pick<DaySnapshot, 'painted' | 'paint'>, old: ArtName): ArtName =>
  day.painted ? PAINTED_RIGS[day.paint] : old;

// Only compose once per colour. The tiny indigo patch travels with the truck, even when it bounces.
function printed(image: Image, name: ArtName): Image {
  const textures = image.scene.textures;
  const key = name + '-prints';
  if (image.texture.key === key) return image;
  if (!textures.exists(key)) {
    const canvas = textures.createCanvas(key, 900, 620)!;
    const pen = canvas.getContext();
    pen.drawImage(textures.get(name).getSourceImage() as HTMLImageElement, 0, 0, 900, 620);
    for (const [x,y,size] of [[391,476,0.94],[424,478,0.72],[457,476,0.9]] as const) {
      pen.save();
      pen.translate(x,y);
      drawPaw(pen,size,x === 457 ? '#fff8d8' : '#ced0c0');
      pen.restore();
    }
    canvas.refresh();
  }
  return image.setTexture(key).setOrigin(0.5,1);
}

/** Shows another picture on the same image, with its own anchor. */
export function swap(image: Image, name: ArtName): Image {
  if (name.startsWith('rig-new') && image.scene?.textures.exists(name)) return printed(image, name);
  if (image.texture.key === name || waiting.get(image)?.name === name) return image;
  waiting.delete(image);
  const { x, y } = ART[name];
  if (image.scene?.textures.exists(name) === false) {
    defer(image, name);
    return image.setTexture('__DEFAULT').setOrigin(x, y);
  }
  return image.setTexture(name).setOrigin(x, y);
}

/** The same picture with its eyes closed for a moment, now and then. `phase` keeps cats from blinking together. */
export function blink(name: ArtName, seconds: number, phase: number): ArtName {
  const { every, closed } = TUNING.blink;
  const closedEyes = `${name}-blink`;
  return (seconds + phase * every) % every < closed && closedEyes in ART ? (closedEyes as ArtName) : name;
}

/** How something to eat or drink looks once it is ready. A better recipe can be seen. */
export function served(item: ItemId, upgrades?: DaySnapshot['upgrades']): ArtName {
  if (item === 'usucha') return toolArt('bowls', upgrades);
  const looks = SWEETS[item];
  if (!looks) return item as Exclude<DrinkId, 'usucha'>;
  if (looks.length === 1) return looks[0]!;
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
  const request = waiting.get(image);
  if (request) {
    request.width = width;
    request.height = height;
  }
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
  private readonly shown: { readonly image: Phaser.GameObjects.Image; readonly name: ArtName; readonly width: number; readonly height?: number }[] = [];
  private arrived = false;
  private sharpness = 0;
  /** Scale that shows an image at the width it was given. */
  unit = 1;

  constructor(private readonly scene: Phaser.Scene) {}

  /** Fit within width and optional height, once the source dimensions are known. */
  image(name: ArtName, width: number, height?: number): Image {
    const { x, y } = ART[name];
    const late = this.scene.textures.exists?.(name) === false;
    const image = this.scene.add.image(0, 0, late ? '__DEFAULT' : name).setOrigin(x, y);
    const i = this.shown.push({ image, name, width, height }) - 1;
    if (late) this.scene.textures.once(`addtexture-${name}`, () => {
      if (!this.sharpness || !this.shown[i]) return;
      this.draw(i);
      this.arrived = true;
    });
    return image;
  }

  /** Repaint for a new density. Late portraits are painted individually on arrival. */
  paint(sharpness: number): boolean {
    const arrived = this.arrived;
    this.arrived = false;
    if (Math.abs(sharpness / this.sharpness - 1) < 0.01) return arrived;
    this.sharpness = sharpness;
    this.unit = 1 / sharpness;
    this.shown.forEach(({ name }, i) => {
      if (this.scene.textures.exists(name)) this.draw(i);
    });
    return true;
  }

  private draw(i: number): void {
    const { image, name, width, height } = this.shown[i]!;
    const { sharpness } = this;
    const source = this.scene.textures.get(name).getSourceImage() as HTMLImageElement;
    const w = Math.max(1, Math.round((height ? Math.min(width, height * source.width / source.height) : width) * sharpness));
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
    this.shown.forEach((_, i) => {
      const key = `${this.prefix}${i}`;
      if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    });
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
