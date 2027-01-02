import type * as Phaser from 'phaser';
import { ART, type ArtName, evenHead, isTalking } from '../config/art';
import { TUNING } from '../config/tuning';
import { bend, grid, type Pose, type Shape } from './soft';

const { soft } = TUNING;
/** Phaser.CANVAS, without pulling Phaser into this module. */
const CANVAS = 1;
let portraitId = 0;

/** Settles like something soft on a spring: it lags behind, swings past and comes to rest. */
export class Spring {
  value = 0;
  private speed = 0;

  constructor(private readonly stiffness: number, private readonly damping: number) {}

  to(target: number, dt: number): number {
    // Small steps keep it calm after a slow frame.
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const step = Math.min(left, 1 / 120);
      this.speed += ((target - this.value) * this.stiffness - this.speed * this.damping) * step;
      this.value += this.speed * step;
    }
    return this.value;
  }

  push(speed: number): void {
    this.speed += speed;
  }

  reset(): void {
    this.value = this.speed = 0;
  }
}

/**
 * One painted cat on a grid that can bend. The feet stay where they are, while head, belly and ears move by themselves.
 * The views set a pose each frame, and the springs add the follow-through.
 */
export class SoftCat {
  readonly mesh: Phaser.GameObjects.Mesh2D;
  /** What the cat does right now. Set by the views, never kept by them. */
  readonly pose: Pose = { sway: 0, tilt: 0, look: 0, nod: 0, breath: 0, ear: 0 };
  private readonly shape: Shape = { width: 1, height: 1, anchorX: 0.5, anchorY: 1, neck: 0.45 };
  private readonly head = new Spring(soft.stiffness, soft.damping);
  private readonly ears = new Spring(soft.stiffness * 1.8, soft.damping * 0.8);
  private readonly bent: Pose = { sway: 0, tilt: 0, look: 0, nod: 0, breath: 0, ear: 0 };
  private readonly bends: boolean;
  /** Multiply the size by this, and its head is as big as everybody's. */
  even = 1;
  private name: ArtName;
  private portrait?: Phaser.Textures.CanvasTexture;
  private painted?: ArtName;
  private direction = 0;
  private lastX = Number.NaN;
  private clock = 0;

  constructor(scene: Phaser.Scene, name: ArtName, private readonly phase = 0) {
    const { vertices, indices } = grid();
    this.name = name;
    // Phaser draws meshes only with WebGL. Without it the cat is a plain picture that cannot bend.
    this.bends = scene.sys.renderer.type !== CANVAS;
    if (this.bends) {
      this.mesh = scene.add.mesh2d(0, 0, name, vertices, indices);
      // The triangles never change, so they are paired into quads once.
      this.mesh.buildOrderedIndices(1, true);
    } else this.mesh = scene.add.image(0, 0, name) as unknown as Phaser.GameObjects.Mesh2D;
    this.measure(name);
  }

  /** Shows another drawing. The movement goes on, so frames melt into each other. */
  show(name: ArtName): this {
    if (name === this.name) return this;
    this.name = name;
    this.mesh.setTexture(name);
    this.measure(name);
    return this;
  }

  get height(): number {
    return this.shape.height;
  }

  get width(): number {
    return this.shape.width;
  }

  get tall(): number {
    return this.shape.height * Math.abs(this.mesh.scaleY);
  }

  /** Bends the grid. Call once per frame, after the position and size are set. */
  settle(dt: number, direction = 0): void {
    const { mesh, pose, bent } = this;
    this.clock += dt;
    const size = Math.max(1, this.tall);
    // How fast the cat moves sideways, in cat heights per second. A jump to a new place is not a movement.
    const pace = Number.isNaN(this.lastX) || dt <= 0 ? 0 : (mesh.x - this.lastX) / size / dt;
    this.lastX = mesh.x;
    const drag = Math.abs(pace) > soft.jump ? 0 : pace * Math.sign(mesh.scaleX || 1);
    const twitch = (this.clock + this.phase * soft.twitchEvery) % soft.twitchEvery;
    const flick = twitch < soft.twitchSeconds ? Math.sin((twitch / soft.twitchSeconds) * Math.PI * 2) * soft.twitch : 0;
    bent.tilt = this.head.to(pose.tilt - drag * soft.drag, dt);
    bent.ear = this.ears.to(pose.ear + flick - drag * soft.drag * 0.6, dt);
    bent.sway = pose.sway;
    bent.look = pose.look;
    bent.nod = pose.nod;
    bent.breath = pose.breath;
    if (this.bends) bend(mesh.vertices, this.shape, bent);
    else {
      if (direction || this.direction) this.turnPortrait(direction);
      mesh.setRotation(bent.sway);
    }
  }

  /** Canvas lacks the WebGL face mesh. Project the drawing onto the curve of
   * the head once per pose change, reusing one texture per seated actor. */
  private turnPortrait(direction: number): void {
    if (direction === this.direction && this.painted === this.name && this.portrait) {
      // A blink or gesture may already have rebound the source drawing this frame.
      if (this.mesh.texture !== this.portrait) this.mesh.setTexture(this.portrait.key);
      return;
    }
    this.direction = direction;
    const { mesh, name, width, height } = this;
    if (!direction) {
      mesh.setTexture(name);
      return;
    }
    const textures = mesh.scene.textures;
    const source = textures.get(name).getSourceImage() as HTMLImageElement;
    const portrait = this.portrait ??= textures.createCanvas(`seated-${++portraitId}`, width, height)!;
    if (portrait.width !== width || portrait.height !== height) portrait.setSize(width, height);
    const pen = portrait.context;
    pen.clearRect(0, 0, width, height);
    let start = 0;
    for (let i = 1; i <= 64; i++) {
      const t = i / 64;
      const end = Math.round(width * (t + direction * TUNING.acting.projection * t * (1 - t)));
      pen.drawImage(source, width * (i - 1) / 64, 0, width / 64, height, start, 0, end - start, height);
      start = end;
    }
    portrait.refresh();
    this.painted = name;
    mesh.setTexture(portrait.key);
  }

  /** A little knock, for landing or being surprised. */
  knock(strength: number): void {
    this.head.push(strength);
    this.ears.push(strength * 1.5);
  }

  /** Forgets the last place, so a cat that appears somewhere else does not swing. */
  rest(): void {
    this.lastX = Number.NaN;
  }

  /** Another cat takes over this mesh: nothing of the last one may still swing. */
  calm(): void {
    this.rest();
    this.head.reset();
    this.ears.reset();
  }

  destroy(): void {
    if (this.portrait) this.mesh.scene.textures.remove(this.portrait.key);
    this.mesh.destroy();
  }

  private measure(name: ArtName): void {
    const { width, height } = this.mesh.texture.getSourceImage() as { width: number; height: number };
    const { x, y } = ART[name];
    const standing = name.includes('-walk') || name.includes('-step');
    const talking = isTalking(name);
    this.even = talking ? 1 : evenHead(name.slice(0, name.indexOf('-')), standing);
    const neck = talking ? soft.neck.talking : name.startsWith('chasen') ? soft.neck.chasen : standing ? soft.neck.standing : soft.neck.seated;
    if (!this.bends) (this.mesh as unknown as Phaser.GameObjects.Image).setOrigin(x, y);
    Object.assign(this.shape, { width, height, anchorX: x, anchorY: y, neck });
  }
}

