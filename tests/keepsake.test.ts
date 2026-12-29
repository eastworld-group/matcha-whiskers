import type * as Phaser from 'phaser';
import { expect, it, vi } from 'vitest';
import { ART } from '../src/config/art';
import { castFor } from '../src/config/cast';
import { DAYS, stationsFor } from '../src/config/content';
import {
  type Box, computeLayout, foodPlace, guestPlace, kittenPlace, menderPlace, pawPlace, plantPlace, staffPlace, stationPlace, tableTouch, trayPlace,
} from '../src/config/layout';
import { TUNING } from '../src/config/tuning';
import { keepsakePlace, KeepsakeView } from '../src/view/KeepsakeView';
import { pairPlace } from '../src/view/KitchenView';
import { Crisp, fileOf, PICTURE_FILES } from '../src/view/pictures';
import { picturesFor } from '../src/view/StoryView';
import { DEPTH } from '../src/view/View';
import { Robot } from './robot';

const SMALL_WHISK = 'small-whisk';
const screens = [[568, 320], [667, 375], [852, 393], [1133, 744], [1180, 820]] as const;
const plain = { left: 0, right: 0, top: 0, bottom: 0 };
const apart = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 > a.w + b.w || Math.abs(a.y - b.y) * 2 > a.h + b.h;

it('loads the small whisk on its first morning and on every later direct entry, even offline', () => {
  const { now } = new Robot();
  expect(ART[SMALL_WHISK]).toEqual({ x: 0.5, y: 0.5 });
  expect(fileOf(SMALL_WHISK)).toBeTruthy();
  expect(PICTURE_FILES).toContain(fileOf(SMALL_WHISK));
  for (const plan of DAYS) {
    expect(castFor(plan).has(SMALL_WHISK)).toBe(plan.day >= 19);
    expect(picturesFor(plan.day, now, true).has(SMALL_WHISK)).toBe(plan.day >= 19);
  }
});

it.each(screens)('keeps even the wiggling cloth clear of every day’s counter and tables at %i × %i', (w, h) => {
  for (const safe of [plain, { left: 44, right: 44, top: 0, bottom: 21 }]) {
    const l = computeLayout(w, h, safe, 2);
    const menus = [['cake'], ['grill'], ['iron'], ['cake', 'grill'], ['cake', 'iron'], ['grill', 'iron'], ['cake', 'grill', 'iron']] as const;
    const cats = [staffPlace(l, 0), staffPlace(l, 1), menderPlace(l)];
    const fixed: Box[] = [pawPlace(l), plantPlace(l), l.help, l.mute, l.pause, l.purse];
    for (const n of [3, 4, 5]) for (let i = 0; i < n; i++) {
      fixed.push(tableTouch(l, i, n));
      cats.push(guestPlace(l, i, n));
    }
    for (const { x, y, height } of cats) fixed.push({ x, y: y - height / 2, h: height, w: 1.4 * height });
    for (const plan of DAYS.slice(18)) {
      const pair = plan.goal.feat === 'pair';
      const obstacles = fixed.slice();
      if (pair) obstacles.push(pairPlace(l));
      const stations = stationsFor(plan, { soba: 1, sumi: 1 });
      stations.forEach((_, i) => {
        const box = stationPlace(l, i, stations.length);
        obstacles.push({ ...box, w: Math.max(44, box.w), h: Math.max(44, box.h) });
      });
      for (const foods of menus) {
        const { x, y, height } = kittenPlace(l, foods, pair);
        obstacles.push({ x, y: y - height / 2, h: height, w: 1.4 * height });
        for (const id of foods) {
          // Include the plates and timers in the cell and the garnish below it.
          const food = foodPlace(l, id, foods, pair);
          obstacles.push({ ...food, y: food.y + 2.25, h: food.h + 4.5 });
          if (id !== 'cake') {
            // Lowest of three slots, including the timer stroke. Iron timers sit
            // above the slot centre, so use the centre as a lower bound.
            const radius = Math.max(6, food.w * 0.12) + 0.9;
            obstacles.push({ x: food.x + food.w * 0.4, y: food.y + food.h * (id === 'iron' ? 1 / 3 : 0.09),
              w: 2 * radius, h: 2 * radius });
          }
        }
      }
      for (const n of [2, 3]) {
        const spot = keepsakePlace(l, n, pair);
        const bounds = { ...spot, w: spot.w * (1 + 2 * TUNING.keepsake.wiggle) };
        expect(spot.w).toBeGreaterThanOrEqual(w < 1000 ? 26 : 40);
        expect(spot.x - bounds.w / 2).toBeGreaterThan(l.touchArea.x + l.touchArea.w);
        expect(spot.x + bounds.w / 2).toBeLessThan(l.stage.x + l.stage.w);
        expect(spot.y - spot.h / 2).toBeGreaterThan(l.kitchenY);
        expect(spot.y + spot.h / 2).toBeLessThan(l.stage.y + l.stage.h);
        expect(obstacles.filter(other => !apart(bounds, other)), 'day ' + plan.day).toEqual([]);
        // The painted tray tilts inside a larger tap target. Drinks sit in front.
        for (let i = 0; i < n; i++) {
          const cell = trayPlace(l, i, n, pair);
          const height = Math.min(cell.w * 190 / 420, cell.h * 0.8);
          const tilt = Math.sin(TUNING.ui.wiggleSway / 2);
          expect(apart(bounds, { x: cell.x, y: cell.y + cell.h * 0.16,
            w: cell.w + height * tilt, h: height + cell.w * tilt })).toBe(true);
        }
      }
    }
  }
});

it('only responds on the cloth in service after the gift, including after resizing', () => {
  const whisk = {
    width: 300, visible: false, setOrigin() { return this; }, setDepth: vi.fn().mockReturnThis(),
    setVisible(on: boolean) { this.visible = on; return this; }, setPosition: vi.fn().mockReturnThis(),
    setScale: vi.fn(), setX: vi.fn(),
  };
  vi.spyOn(Crisp.prototype, 'paint').mockReturnValue(true);
  try {
    const scene = { textures: { exists: () => true }, add: { image: () => whisk } } as unknown as Phaser.Scene;
    const view = new KeepsakeView(scene);
    expect(whisk.setDepth.mock.calls[0]![0]).toBeGreaterThan(DEPTH.sill);
    expect(whisk.setDepth.mock.calls[0]![0]).toBeLessThan(Math.min(DEPTH.sill + 0.4, DEPTH.trays - 0.1, DEPTH.kitchen - 0.5));
    const { now } = new Robot();
    for (const [w, h] of screens) {
      const l = computeLayout(w, h, plain, 2);
      view.layout(l);
      const stations = stationsFor(DAYS[18]!, { soba: 1, sumi: 1 });
      const day = { ...now, day: 19, screen: 'service', stations, trays: [null, null] } as const;
      const spot = keepsakePlace(l, day.trays.length);
      const { x, y } = spot;
      view.update({ ...day, day: 18 }, 16);
      expect(view.tap(x, y)).toBe(false);
      view.update(day, 16);
      expect(whisk.setPosition).toHaveBeenLastCalledWith(x, y);
      expect(whisk.setScale).toHaveBeenLastCalledWith(spot.w / whisk.width);
      whisk.setPosition.mockClear();
      view.update({ ...day, rush: { count: 5, have: 2 } }, 16);
      expect(whisk.setPosition).not.toHaveBeenCalled();
      expect(view.tap(l.bowl.x, l.bowl.y)).toBe(false);
      expect(view.tap(x, y)).toBe(true);
      view.update(day, 60);
      expect(whisk.setX.mock.calls.at(-1)![0]).not.toBe(x);
      view.update(day, 1000);
      expect(whisk.setX).toHaveBeenLastCalledWith(x);
      view.update({ ...day, screen: 'story' }, 16);
      expect(view.tap(x, y)).toBe(false);
    }
  } finally {
    vi.restoreAllMocks();
  }
});
