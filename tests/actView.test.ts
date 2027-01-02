import { SteadyWhisk } from '../src/logic/SteadyWhisk';
import type * as Phaser from 'phaser';
import { afterEach, expect, it, vi } from 'vitest';
import { SoundPresenter } from '../src/audio/SoundPresenter';
import type { MuteSwitch } from '../src/audio/MuteSwitch';
import { PARTS } from '../src/config/content';
import { computeLayout } from '../src/config/layout';
import { SCENES } from '../src/config/scenes';
import { ENDINGS, STORY } from '../src/config/story';
import { TUNING } from '../src/config/tuning';
import { DayScene } from '../src/game/DayScene';
import { PointerInput } from '../src/game/PointerInput';
import type { ActSnapshot } from '../src/shared/types';
import { ActView, actPlace } from '../src/view/ActView';
import { LivePainting } from '../src/view/LivePainting';
import { coverScale, SHEET, sideOf, storyPlace } from '../src/view/storyLayout';
import { picturesFor } from '../src/view/StoryView';
import { Robot } from './robot';

vi.mock('phaser', () => ({ Scene: class {} }));
afterEach(() => vi.unstubAllGlobals());

const none = { left: 0, right: 0, top: 0, bottom: 0 };
const screens = [[568, 320], [667, 375], [852, 393], [1133, 744], [1180, 820]] as const;

// Only the transforms are needed to play the views without a canvas.
class Drawing {
  x = 0;
  y = 0;
  height = 420;
  scaleX = 1;
  scaleY = 1;
  visible = true;
  setScale(scale: number) { this.scaleX = this.scaleY = scale; return this; }
  setPosition(x: number, y: number) { this.x = x; this.y = y; return this; }
  setVisible(show: boolean) { this.visible = show; return this; }
}

function view(): ActView {
  const drawing = () => new Proxy(new Drawing(), {
    get: (obj, key, self) => Reflect.get(obj, key, self) ?? (() => self),
  });
  return new ActView({ textures: {}, add: { image: drawing, text: drawing, graphics: drawing, container: drawing } } as unknown as Phaser.Scene);
}

it.each(screens)('keeps both sides clear of the cats and buttons at %i × %i', (width, height) => {
  const safe = width === 852 ? { ...none, left: 59, right: 59, bottom: 21 } : none;
  const layout = computeLayout(width, height, safe, 3);
  for (const side of ['left', 'right'] as const) {
    const spread = storyPlace(layout, side);
    const frame = actPlace(layout, spread);
    const cats = SHEET.part * coverScale(spread.picture, SHEET.w, SHEET.h) * (TUNING.story.zoom + TUNING.story.breath);
    expect(frame.x - frame.w / 2).toBeGreaterThanOrEqual(side === 'right' ? cats : layout.stage.x);
    expect(frame.x + frame.w / 2).toBeLessThanOrEqual(side === 'left' ? width - cats : layout.stage.x + layout.stage.w);
    expect(frame.y + frame.h / 2).toBeLessThanOrEqual(layout.stage.y + layout.stage.h);
    for (const button of [spread.skip, layout.pause, layout.mute]) {
      expect(frame.y - frame.h / 2).toBeGreaterThanOrEqual(button.y + button.h / 2);
    }
    const action = view();
    for (const what of ['wash', 'warm', 'whisk'] as const) {
      const state: ActSnapshot = { what, progress: 0, held: false, done: false, piece: 0, at: { x: 0, y: 0 } };
      for (const dt of [0, 0.18, 0.2]) {
        action.update(state, false, dt, layout, spread);
        const { x, y, scaleX: scale } = action.space;
        const pair = what !== 'whisk';
        const radius = (pair ? 60 : 91) * scale * TUNING.act.reach;
        const cx = x - (pair ? 71 * scale : 0);
        const cy = y + (pair ? 20 : 13) * scale;
        expect(radius).toBeGreaterThan(44);
        expect(cx - radius).toBeGreaterThan(frame.x - frame.w / 2);
        expect(cy + radius).toBeLessThan(frame.y + frame.h / 2);
        expect(cy - radius).toBeGreaterThan(frame.y - frame.h / 2);
        expect(action.point(state, cx, cy)?.x).toBeCloseTo(0);
        expect(action.point(state, cx, cy)?.y).toBeCloseTo(0);
        if (pair) expect(cx + radius).toBeLessThan(x);
      }
      for (const quiet of [true, false]) {
        action.update({ ...state, progress: 1, done: true }, quiet, 0.1, layout, spread);
        expect(action['reply'].visible).toBe(!quiet);
      }
    }
  }
});

const evening = (day: number, line: number, lines: number) => new Robot({
  day, evening: true, best: { [day]: 3 }, coins: 342, unread: true, line, lines,
  upgrades: Object.fromEntries(PARTS.map(({ id }) => [id, 1])),
});

it('has the tray art even if the morning was already told', () => {
  for (const day of [11, 12, 14, 16]) {
    const names = picturesFor(day, evening(day, 0, 1).now, day !== 11);
    for (const name of ['usucha', 'whisk-1', 'kettle-1'] as const) expect(names.has(name)).toBe(true);
  }
});

it('keeps the moving paintings of days 1–16 stitched together through a full swing', () => {
  const shots = new Set(Array.from({ length: 16 }, (_, i) =>
    [...STORY[i + 1]!, ...ENDINGS[i + 1] ?? []].map(line => line.shot)).flat());
  const vertices: number[] = [];
  const mesh = { vertices, buildOrderedIndices() {}, setVisible() { return this; }, setTexture() { return this; },
    setPosition() { return this; }, setScale() { return this; }, setAlpha() { return this; } };
  const live = new LivePainting({ sys: { renderer: { type: 2 } }, add: { mesh2d: () => mesh } } as unknown as Phaser.Scene);
  const { columns, rows, swingSeconds } = TUNING.living;
  const stride = 4 * (columns + 2);
  // Both triangles of every cell must retain their winding, including cells on the boundary.
  const area = (i: number, a: number, b: number) =>
    (vertices[i + a]! - vertices[i]!) * (vertices[i + b + 1]! - vertices[i + 1]!)
    - (vertices[i + a + 1]! - vertices[i + 1]!) * (vertices[i + b]! - vertices[i]!);
  for (const shot of shots) {
    const data = SCENES[shot];
    if (!data) continue;
    const name = shot === 'along' ? 'story-tokyo-two' : `story-${shot}` as const;
    live.wake(new Drawing() as unknown as Phaser.GameObjects.Image, name as Parameters<LivePainting['wake']>[1], data, sideOf(shot));
    let least = Infinity;
    for (let frame = 0; frame < 48; frame++) {
      live.update(swingSeconds / 48, data.cats[0]?.who ?? null, true);
      for (let row = 0; row < rows; row++) for (let col = 0; col <= columns; col++) {
        const corner = row * stride + col * 4;
        least = Math.min(least, area(corner, 4, stride), area(corner + stride + 4, -4, -stride));
      }
    }
    expect(least, shot).toBeGreaterThan(0);
  }
});

it('routes the first tap to the words alone and keeps Skip, mute and pause available', () => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  const r = evening(14, 2, 3);
  const action = view();
  const layout = computeLayout(568, 320, none, 2);
  const spread = storyPlace(layout, 'right');
  const scene: DayScene = Object.assign(Object.create(DayScene.prototype), {
    day: r.run, serviceReady: true, steady: new SteadyWhisk(), touched: true, home: {}, stop: {}, evening: {}, buttonHeld() {}, stations: { setHeld() {} },
    hud: { onPause: (x: number) => x === layout.pause.x, onMute: (x: number) => x === layout.mute.x },
    story: { action, finishLine: () => false, onSkip: (x: number) => x === spread.skip.x },
  });
  const target = new EventTarget();
  const pointers = new PointerInput(target as HTMLElement, scene);
  const tap = (x: number, y: number) => {
    for (const type of ['pointerdown', 'pointerup']) {
      target.dispatchEvent(Object.assign(new Event(type), { pointerId: 1, clientX: x, clientY: y, pointerType: 'touch' }));
    }
  };
  tap(10, 10);
  expect(r.now.act).toMatchObject({ held: false, progress: 0 });
  action.update(r.now.act!, false, 1, layout, spread);
  expect(scene.buttonAt(layout.mute.x, layout.mute.y)).toBe('mute');
  expect(scene.buttonAt(layout.pause.x, layout.pause.y)).toBe('pause');
  expect(scene.buttonAt(spread.skip.x, spread.skip.y)).toBe('skip');
  const { x, y, scaleX } = action.space;
  tap(x + 71 * scaleX, y);
  expect(r.now.act!.progress).toBe(0);
  tap(x - 71 * scaleX, y);
  expect(r.now.act!.progress).toBeCloseTo(1 / TUNING.act.taps);
  pointers.destroy();
});

it('plays soft working sounds only when allowed and leaves the fog wordless', () => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  const r = evening(16, 0, 6);
  const mute = { muted: false };
  const speaker = new SoundPresenter(r.bus, mute as MuteSwitch);
  const plip = vi.fn(), accent = vi.fn(), air = vi.fn(), chime = vi.fn(), speak = vi.fn();
  Object.assign(speaker, { plip, accent, air, chime, speak });
  r.run.tellMore();
  speaker.follow(r.now, 16);
  const sound = (what: ActSnapshot['what'], progress = 0.25) => r.bus.emit('act', { what, progress, piece: 0 });
  sound('wash');
  sound('warm');
  sound('whisk');
  expect([plip, air, accent].map(fn => fn.mock.calls.length)).toEqual([1, 1, 1]);
  mute.muted = true;
  sound('whisk', 1);
  mute.muted = false;
  r.run.pause(r.ms);
  sound('wash', 1);
  expect(chime).not.toHaveBeenCalled();
  r.run.resumePlay();
  sound('whisk', 1);
  expect(chime).toHaveBeenCalledOnce();
  expect(speak).not.toHaveBeenCalled();
  const hana = evening(12, 5, 7);
  speaker.follow(hana.now, 16);
  hana.run.tellMore();
  speaker.follow(hana.now, 16);
  sound('whisk', 1);
  expect(speak).toHaveBeenCalledWith('chasen');
  speaker.destroy();
});

it('keeps the film score and every film cue quiet with sound off', () => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  const mute = { muted: true };
  const speaker = new SoundPresenter(evening(14,2,3).bus, mute as MuteSwitch);
  const music = { film: vi.fn(), holdFilm: vi.fn() };
  const tap = vi.fn(), air = vi.fn(), bells = vi.fn();
  Object.assign(speaker, { tap, air, bells, voices: { context: { state: 'running' }, music } });
  speaker.film(2,1);
  for (const cue of ['cloth','paw','shutter','cup','bell'] as const) speaker.cue(cue);
  expect(music.holdFilm).toHaveBeenCalledOnce();
  for (const sound of [tap, air, bells, music.film]) expect(sound).not.toHaveBeenCalled();
  mute.muted = false;
  speaker.cue('bell');
  expect(bells).toHaveBeenCalledOnce();
});
