import { afterEach, expect, it, vi } from 'vitest';
import { DayScene } from '../src/game/DayScene';
import { MapView } from '../src/view/MapView';
import { OPEN, STAY, TRAVEL } from '../src/view/homeLayout';
import { BACK } from '../src/view/pageLayout';

vi.mock('phaser', () => ({ Scene: class {} }));
afterEach(() => vi.unstubAllGlobals());

function controls() {
  const state = { screen: 'service', home: false, paused: false, recipe: null as null | { more: boolean } };
  const map = { visible: false, asking: false };
  const settings = { visible: false, asking: false };
  const scene = Object.assign(Object.create(DayScene.prototype), {
    day: { snapshot: state }, map, settings, pages: [map, settings],
    savePage: {}, home: {}, evening: {}, story: {}, recipe: {}, stop: { backAction: 'stop-no' },
  });
  return { state, scene, map, settings, key: (key: string) => scene.shortcut(key) };
}

it('keeps keyboard shortcuts on the top page, including confirmations', () => {
  const { state, scene, map, settings, key } = controls();
  expect(key('g')).toBe('goal');
  expect(key('r')).toBe('help');
  expect(key('escape')).toBe('pause');
  state.recipe = { more: true };
  expect(key('enter')).toBeNull();
  scene.recipe.ready = true;
  expect(key('arrowright')).toBe('recipe-on');
  expect(key('escape')).toBe('recipe-close');
  state.paused = true;
  expect(key('escape')).toBe('stop-no');
  expect(key('enter')).toBeNull();
  scene.savePage.visible = true;
  expect(key('escape')).toBe('page-close');
  scene.savePage.visible = state.paused = false;
  state.home = true;
  map.visible = map.asking = true;
  expect(key('escape')).toBe('stay');
  expect(key('enter')).toBeNull();
  map.visible = false;
  settings.visible = settings.asking = true;
  expect(key('escape')).toBe('set-no');
  expect(key('enter')).toBeNull();
  settings.visible = false;
  expect(key('enter')).toBe('home-go');
});

it('a double tap on Play again cannot leave an unfinished day', () => {
  const panel = { visible: false, setVisible(on: boolean) { this.visible = on; } };
  const label = { setText: vi.fn() };
  const map: MapView = Object.assign(Object.create(MapView.prototype), {
    open: true, shown: 1, centreX: 0, centreY: 0, scale: 0.8, selected: 1, start: 'open-1',
    tickets: [], button: { visible: true }, road: { openDay: () => 3, fare: () => null },
    panel: { bringToTop: vi.fn() }, confirmation: { panel, title: label, cost: label, detail: label, go: label },
  });
  const tap = ({ x, y }: typeof OPEN) => map.buttonAt(x * 0.8, y * 0.8);
  expect(tap(OPEN)).toBe('travel');
  map.ask();
  expect(tap(OPEN)).toBeNull();
  expect(tap(BACK)).toBe('stay');
  expect(tap(STAY)).toBe('stay');
  expect(tap(TRAVEL)).toBe('open-1');
  map.stay();
  expect(tap(OPEN)).toBe('travel');
});

it('practice games do not report a successful autosave', () => {
  vi.stubGlobal('location', { search: '?new' });
  const { scene } = controls();
  expect(scene.save()).toBe(false);
});
