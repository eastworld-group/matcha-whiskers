import { afterEach, expect, it, vi } from 'vitest';
import { isFilm } from '../src/config/cast';
import { SIZES } from '../src/config/finale';
import { DAYS, PARTS } from '../src/config/content';
import { computeLayout, inBox } from '../src/config/layout';
import { SCENES } from '../src/config/scenes';
import { TUNING } from '../src/config/tuning';
import { fromCode, toCode } from '../src/game/saveCode';
import { loadProgress, portableGame } from '../src/game/save';
import { CHOICES, DRINKS } from '../src/logic/board';
import { boardScale, tiles, MenuBoard } from '../src/view/MenuBoard';
import { HABITS } from '../src/view/habitSigns';
import type * as Phaser from 'phaser';
import { loadPictures, rigPaint } from '../src/view/pictures';
import { picturesFor, scenesFor } from '../src/view/StoryView';
import { sideOf } from '../src/view/storyLayout';
import { backdropsFor, TruckView } from '../src/view/TruckView';
import { MENU, Robot } from './robot';
import { zigzag } from './helpers';

afterEach(() => vi.unstubAllGlobals());

function restore(game: object) {
  const db = new Map([['matcha-whiskers-progress-2', JSON.stringify(game)]]);
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('localStorage', { getItem: (key: string) => db.get(key) ?? null, setItem: (key: string, value: string) => db.set(key,value) });
  return new Robot(loadProgress());
}

const upgrades = Object.fromEntries(PARTS.map(({ id }) => [id, 1]));
const start = (day: number) => ({ day, upgrades, coins: 500, best: {}, evening: false, learned: MENU });
const profiles = [
  ['slow', 6, 1.2, 0.05], ['normal', 6, 0.5, 0.55], ['silky', 6, 0.25, 0.9],
  ['two strokes', 2, 0.85, 0.55], ['four strokes', 4, 0.35, 0.9], ['quick', 6, 0.13, 0.9],
] as const;

it.each(profiles)('serves three different porch menus as a %s player', (_, strokes, pause, foam) => {
  for (const chosen of [
    ['milk','roast','spring','chestnut','ice','berry'],
    ['soda','berry','sugar','ube','sesame','chestnut'],
    ['honey','lemon','spring','ube','roast','sugar'],
  ] as const) {
    for (const day of [68,69,70,75,76,77,78]) {
      const r = new Robot(start(day), foam, pause, DAYS, zigzag(0.5, strokes));
      r.usePairs = r.aimForSilkyGoal = true;
      r.run.skipStory();
      for (const station of chosen) expect(r.run.hangTaste(station)).toBe(true);
      expect(r.run.openBoard()).toBe(true);
      r.playDay();
      expect(r.now.served).toBe(r.now.totalGuests);
      expect(r.now.screen).toBe('dayEnd');
    }
  }
});

it.each([[568,320],[1133,744]])('hits every menu tile and all three actions at %i by %i', (width,height) => {
  const layout = computeLayout(width,height,{ top:0, left:0, bottom:0, right:0 },2);
  const scale = boardScale(layout.stage);
  const r = new Robot(start(68));
  r.run.skipStory();
  const panel = { x: width/2, y: height/2, scaleX: scale, scaleY: scale };
  const hit = (x: number, y: number) => MenuBoard.prototype.buttonAt.call(
    Object.assign(Object.create(MenuBoard.prototype), { panel, shown: r.now.board }),
    panel.x + x*scale, panel.y + y*scale);
  expect(tiles).toHaveLength(12);
  for (const { x,y,taste } of tiles) {
    for (const dx of [-22,22]) for (const dy of [-22,22]) expect(hit(x+dx/scale,y+dy/scale)).toBe('taste-'+taste);
  }
  expect(hit(-180,131)).toBe('suggest');
  expect(hit(12,131)).toBe('bonus');
  expect(hit(190,131)).toBeNull();
  expect(hit(-102,131)).toBeNull();
  expect(hit(130,131)).toBeNull();
  r.run.chasensChoice();
  expect(hit(190,131)).toBe('startBoard');
  expect(hit(12,131)).toBe('bonus');
  const { bowl, touchArea } = layout;
  for (const { foot, tip } of TUNING.mix.spring.shoots) for (const p of [foot,tip]) {
    expect(inBox(touchArea,bowl.x+p.x*bowl.rx,bowl.y+p.y*bowl.ry)).toBe(true);
  }
});

it('keeps every counter ready and the words on the quiet side', () => {
  expect(HABITS).toContain('same');
  expect(backdropsFor(66)).toContain('wide-uji-night');
  expect(backdropsFor(67)).toContain('wide-hill');
  expect(backdropsFor(68)).toContain('wide-porch-rain');
  expect(backdropsFor(69)).toContain('wide-porch');
  expect(backdropsFor(70)).toContain('wide-porch-night');
  for (const day of [68,69,70,75,76,77,78]) {
    const pictures = picturesFor(day, new Robot(start(day)).now);
    for (const station of CHOICES) expect(pictures.has(DRINKS[station])).toBe(true);
    expect(pictures.has('snowcheese')).toBe(false);
    expect([...pictures].some(isFilm)).toBe(false);
  }
  expect([...scenesFor(70)].filter(isFilm).sort()).toEqual(Object.keys(SIZES).sort());
  const all = new Set(DAYS.slice(63).flatMap(({day}) => [...scenesFor(day)]));
  for (const shot of ['rows','basket10','bush','night88','hilltop','rolling','clothagain','shed10','wetagain','gate10','porch10'] as const) {
    expect(all.has(`story-${shot}`)).toBe(true);
    expect(SCENES[shot]).toBeDefined();
    expect(sideOf(shot)).toBe(['basket10','night88','rolling','shed10','gate10'].includes(shot) ? 'right' : 'left');
  }
});

it('unlocks the three colours only with the print and saves them across a replay', () => {
  const r = new Robot(start(70));
  expect(r.run.repaint(2)).toBe(false);
  expect(r.run.watchFilm()).toBe(false);
  expect(rigPaint(r.now,'rig-8')).toBe('rig-8');
  r.playDay();
  expect(r.run.repaint(3)).toBe(false);
  for (const [i, name] of ['rig-new','rig-new-blue','rig-new-cherry'].entries()) {
    expect(r.run.repaint(i)).toBe(true);
    const back = restore(fromCode(toCode(portableGame(r.run.progress)))!);
    expect(back.run.watchFilm()).toBe(true);
    back.run.skipFilm();
    expect(rigPaint(back.now,'rig-8')).toBe(name);
  }
});

it.each([13,14,17,63])('resumes a road 63 tale 4 service on day %i', day => {
  const r = new Robot(start(day));
  r.playDay(() => r.now.served >= 2 && r.now.bowl.phase === 'whisk');
  const old = JSON.parse(JSON.stringify({ ...r.run.progress, road:63, tale:4, reserved:true },
    (key,value) => ['spring','paint','board','basket','ladder','doorbell'].includes(key) ? undefined : value));
  const back = restore(old);
  expect(back.run.resumed).toBe(true);
  expect(back.now.guests).toEqual(r.now.guests);
  expect(back.now.earned).toBe(r.now.earned);
  expect(back.now.trays).toEqual(r.now.trays);
  back.playDay();
  expect(back.now.served).toBe(r.now.totalGuests);
});

it.each([64,65,66,67,68,69,70,71,72,73,74,75,76,77,78])('can load every blocking picture for day %i before the painters finish', day => {
  const queued = new Set<string>();
  const scene = { load: { image(name: string, url: string) {
    expect(url.length).toBeGreaterThan(0);
    queued.add(name);
  } } } as unknown as Phaser.Scene;
  const names = picturesFor(day, new Robot(start(day)).now);
  loadPictures(scene,names);
  expect(queued).toEqual(names);
});

it('lights the eight shades and the ten panes in order, including a resumed count', () => {
  const lights = {
    clear: vi.fn().mockReturnThis(), fillStyle: vi.fn().mockReturnThis(), lineStyle: vi.fn().mockReturnThis(),
    lineBetween: vi.fn().mockReturnThis(), fillCircle: vi.fn().mockReturnThis(), fillRect: vi.fn().mockReturnThis(),
    fillRoundedRect: vi.fn().mockReturnThis(), strokeRoundedRect: vi.fn().mockReturnThis(),
  };
  const view = Object.assign(Object.create(TruckView.prototype), { lights, lastCount:-1 });
  view.lightHill(66,3);
  expect(lights.fillCircle).toHaveBeenCalledTimes(3);
  expect(lights.fillCircle).toHaveBeenNthCalledWith(1,463,344,48);
  view.lightHill(66,3);
  expect(lights.clear).toHaveBeenCalledTimes(1);
  lights.fillCircle.mockClear();
  view.lightHill(66,10);
  expect(lights.fillCircle).toHaveBeenCalledTimes(8);
  view.lightHill(67,10);
  expect(lights.fillRect).toHaveBeenCalledTimes(10);
  expect(lights.fillRect).toHaveBeenLastCalledWith(1112,288,20,16);
});
