import { FINALE, FILM, MOVE, type FilmShot, type Layer, type Track } from '../config/finale';
import type { Box, Layout } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { FilmDirector } from './FinaleView';
import { lerp, smooth } from './motion';
import { storyPlace } from './storyLayout';

export function framing(place: Layout) {
  const { width, height, stage, ui } = place;
  const scale = Math.max(width / FILM.width, height / FILM.height);
  const words = { x: stage.x + stage.w/2, y: stage.y + stage.h - 40*ui, w: Math.min(stage.w-24, 540*ui), h: 66*ui };
  const photo = Math.min(1, width / (FILM.photoWidth * scale));
  return { width, height, scale, photo, words, skip: storyPlace(place, 'right').skip, ui };
}

export type Frame = ReturnType<typeof framing>;
export interface Camera { x: number; y: number; zoom: number; tilt: number }

/** World units and clockwise degrees. The scroll has a constant walking speed. */
export function look(out: Camera, shot: FilmShot, t: number): void {
  const k = shot.camera;
  let i = 1;
  while (i < k.length-1 && t > k[i][0]) i++;
  const a = k[i-1], b = k[i];
  const f = Math.max(0, Math.min(1, (t-a[0])/(b[0]-a[0])));
  const u = shot === FINALE[2] ? f : smooth(f);
  out.x = lerp(a[1], b[1], u);
  out.y = lerp(a[2], b[2], u);
  out.zoom = lerp(a[3], b[3], u);
  out.tilt = lerp(a[4], b[4], u);
}

export function value(track: Track | undefined, t: number, fallback: number): number {
  if (!track) return fallback;
  for (let i = 1; i < track.length; i++) {
    const a = track[i-1], b = track[i];
    if (t <= b[0]) return lerp(a[1], b[1], smooth((t-a[0])/(b[0]-a[0])));
  }
  return track[track.length-1][1];
}

/** Position relative to the camera. The parent applies zoom and roll just once. */
export function offsetX(layer: Layer, camera: Camera, t: number): number {
  return value(layer.keys?.x, t, layer.x) - 1000 - (camera.x-1000)*layer.depth;
}
export function offsetY(layer: Layer, camera: Camera, t: number): number {
  return value(layer.keys?.y, t, layer.y) - 500 - (camera.y-500)*layer.depth;
}

/** Keep side cuffs just beyond the edge on both tablet and phone. */
export function cuffOffset(frame: Frame, x: number): number {
  return x + Math.sign(x)*(frame.width/frame.scale - FILM.width)/2;
}

/** Rotate the roof attachment with the truck before swinging the fish around its tail. */
export function tie(out: { x: number; y: number }, degrees: number, size: number): void {
  const a = degrees*Math.PI/180;
  out.x = size*(MOVE.fishX*Math.cos(a) - MOVE.fishY*Math.sin(a));
  out.y = size*(MOVE.fishX*Math.sin(a) + MOVE.fishY*Math.cos(a));
}

export function project(frame: Frame, camera: Camera, x: number, y: number, w: number, h: number): Box {
  const r = camera.tilt*Math.PI/180, z = frame.scale*camera.zoom;
  const c = z*Math.cos(r), s = z*Math.sin(r);
  return { x: frame.width/2 + c*(x-camera.x) - s*(y-camera.y), y: frame.height/2 + s*(x-camera.x) + c*(y-camera.y),
    w: Math.abs(c)*w + Math.abs(s)*h, h: Math.abs(c)*h + Math.abs(s)*w };
}

/** The director owns the shot, including shot ten while the credits are open.
 * An unanswered request never turns into a second request on a slow frame. */
export class FilmClock {
  shot = -1;
  time = 0;
  pressed = -1;
  closing = false;
  asked = false;
  constructor(private readonly run: FilmDirector, readonly calm: boolean) {}

  start(index: number, stamped = false): void {
    this.shot = index;
    this.time = this.calm ? FINALE[index].still : stamped ? FILM.press + FILM.lifted : 0;
    this.pressed = stamped ? this.time - FILM.lifted : -1;
    this.asked = this.closing = false;
  }

  tick(dt: number): void {
    if (this.calm || this.asked || this.closing || this.shot < 0) return;
    this.time += dt;
    if (this.shot === TUNING.film.paw && this.time >= FILM.press && this.pressed < 0) this.tap();
    if (this.time >= FINALE[this.shot].seconds) this.tap();
  }

  tap(): void {
    if (this.asked || this.shot < 0) return;
    if (this.shot === TUNING.film.paw && this.pressed < 0) {
      this.pressed = this.time;
      this.run.pressPaw();
    } else if (this.shot === FINALE.length-1 && !this.closing) this.closing = true;
    else {
      this.asked = true;
      this.run.nextShot();
    }
  }
}
