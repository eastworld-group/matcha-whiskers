import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import type { Living, LivingScene, Swinging } from '../config/scenes';
import { TUNING } from '../config/tuning';
import type { Speaker } from '../shared/types';
import { CALM, follow, smooth } from './motion';
import { grid } from './soft';
import { SHEET, type Side } from './storyLayout';

const { living, story9: { stars, cloth } } = TUNING;
const TAU = Math.PI * 2;
/** Phaser.CANVAS, without pulling Phaser into this module. */
const CANVAS = 1;
const { columns, rows } = living;
const NOTHING = '__DEFAULT';

/**
 * A story painting on a grid that bends softly: its cats breathe, the one who speaks nods, and lanterns swing.
 * It lies exactly on the still picture, so it can take over and let go without a jump.
 */
export class LivePainting {
  /** Null without WebGL. Then the still picture is all there is. */
  readonly mesh: Phaser.GameObjects.Mesh2D | null = null;
  name: ArtName | null = null;
  private host: Phaser.GameObjects.Image | null = null;
  private scene: LivingScene | null = null;
  /** Columns of corners left of the cats: the far edge of the scenery, when it is on that side. */
  private before = 0;
  private strength = 0;
  private clock = 0;
  private age = 0;
  /** How much each cat is speaking right now, 0 to 1. */
  private readonly voices: number[] = [];

  constructor(scene: Phaser.Scene) {
    if (scene.sys.renderer.type === CANVAS) return;
    const { vertices, indices } = grid(columns + 1, rows);
    this.mesh = scene.add.mesh2d(0, 0, NOTHING, vertices, indices).setVisible(false);
    this.mesh.buildOrderedIndices(1, true);
  }

  /** Starts to move the painting that `host` shows. */
  wake(host: Phaser.GameObjects.Image, name: ArtName, scene: LivingScene, side: Side): void {
    if (!this.mesh) return;
    this.mesh.setTexture(name).setVisible(true);
    Object.assign(this, { host, name, scene, strength: 0, age: 0, before: side === 'left' ? 1 : 0 });
    this.voices.length = 0;
    for (let i = 0; i < scene.cats.length; i++) this.voices.push(0);
  }

  /** Fast taps can bring the same picture back for the next scene. */
  moves(image: Phaser.GameObjects.Image): boolean {
    return this.host === image;
  }

  rest(): void {
    this.mesh?.setVisible(false).setTexture(NOTHING);
    this.host = this.scene = this.name = null;
  }

  update(dt: number, who: Speaker | null, talks: boolean): void {
    const { mesh, host, scene } = this;
    if (!mesh || !host || !scene) return;
    this.clock += dt;
    this.age += dt;
    this.strength = Math.min(1, this.strength + dt * living.wakeSpeed);
    for (let i = 0; i < scene.cats.length; i++) {
      this.voices[i] = follow(this.voices[i]!, talks && scene.cats[i]!.who === who ? 1 : 0, living.voiceLag, dt);
    }
    mesh.setPosition(host.x, host.y).setScale(host.scaleX, host.scaleY).setAlpha(host.alpha);
    this.bend(mesh.vertices, scene);
  }

  destroy(): void {
    this.mesh?.destroy();
  }

  private bend(vertices: number[], { cats, swings }: LivingScene): void {
    const { before } = this;
    const { w: whole, part: width, h: height } = SHEET;
    const from = before ? whole - width : 0;
    const strength = smooth(this.strength) * (CALM ? living.calm : 1);
    // In the last sky give each painted star a column of the same grid.
    const sky = this.name === 'story-lit';
    const across = sky ? columns - 2 : columns;
    const travel = sky ? stars.travel * smooth(this.age / stars.seconds) * strength : 0;
    const lift = this.name === 'story-covered' ? cloth.lift * (1 - Math.cos(TAU * this.age / cloth.seconds)) / 2 : 0;
    let i = 0;
    for (let row = 0; row <= rows; row++) {
      const y = row / rows;
      const approach = sky ? travel * smooth(1 - Math.abs(y * height - stars.y) / stars.height) : 0;
      for (let column = 0; column <= columns + 1; column++, i += 4) {
        if (sky && column > across && column <= columns) {
          const left = column === across + 1;
          const at = left ? stars.left : stars.right;
          vertices[i] = at - whole / 2 + (left ? approach : -approach);
          vertices[i + 1] = y * height;
          vertices[i + 2] = at / whole;
          continue;
        }
        // One wide column holds all of the scenery.
        const far = column === (before ? 0 : columns + 1);
        const x = far ? 1 - before : (column - before) / across;
        let dx = 0;
        let dy = 0;
        // The edge around the cats never moves, so the scenery goes on without a break.
        const inside = strength * smooth(Math.min(1, Math.min(x, 1 - x, y, 1 - y) * living.edge));
        if (inside > 0) {
          for (let k = 0; k < cats.length; k++) {
            const cat = cats[k]!;
            const up = (cat.foot - y) / (cat.foot - cat.top);
            const share = nearness((x - cat.x) / cat.w) * heightShare(up);
            if (share <= 0) continue;
            const tall = (cat.foot - cat.top) * height;
            dx += share * this.lean(cat, k) * up * tall;
            dy -= share * this.lift(cat, k) * up * tall;
          }
          if (swings) for (let k = 0; k < swings.length; k++) dx += this.swing(swings[k]!, k, x, y) * height;
          // The fold between the two right-hand knots lifts, leaving the ropes tied.
          if (lift) dy -= lift * smooth(1 - Math.abs(x - cloth.x) / cloth.width) * smooth(1 - Math.abs(y - cloth.y) / cloth.height);
        }
        const at = far ? x * whole : from + x * width;
        vertices[i] = at - whole / 2 + dx * inside;
        vertices[i + 1] = y * height + dy * inside;
        vertices[i + 2] = at / whole;
      }
    }
  }

  private lean(cat: Living, k: number): number {
    const calm = Math.sin(this.clock * living.swaySpeed + k * 2.1) * living.sway;
    if (cat.dances) return Math.sin((this.clock / living.beat) * Math.PI + k * 0.4) * living.dance;
    return calm + Math.sin(this.clock * living.talkSpeed * 0.5) * living.talkTilt * this.voices[k]!;
  }

  private lift(cat: Living, k: number): number {
    const breath = Math.sin(this.clock * living.breathSpeed + k * 1.7) * living.breath;
    if (cat.dances) return breath + Math.abs(Math.sin((this.clock / living.beat) * Math.PI + k * 0.4)) * living.hop;
    return breath + (0.5 - 0.5 * Math.cos(this.clock * living.talkSpeed)) * living.talk * this.voices[k]!;
  }

  private swing({ x: middle, top, end, w }: Swinging, k: number, x: number, y: number): number {
    const down = (y - top) / (end - top);
    if (down <= 0 || down > 1.3) return 0;
    const share = nearness((x - middle) / w) * Math.min(1, (1.3 - down) / 0.3);
    return share * down * Math.abs(end - top) * Math.sin((this.clock / living.swingSeconds) * TAU + k * 0.9) * living.swing;
  }
}

/** 1 inside a cat, softly 0 beside it. */
function nearness(across: number): number {
  return smooth(Math.min(1, Math.max(0, (0.85 - Math.abs(across)) / 0.4)));
}

/** 0 below the feet, 1 from the ears down, and softly 0 above them. */
function heightShare(up: number): number {
  return up <= 0 ? 0 : smooth(Math.min(1, Math.max(0, (1.35 - up) / 0.35)));
}
