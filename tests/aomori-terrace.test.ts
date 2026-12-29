import type * as Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GUESTS } from '../src/config/guests';
import {
  type Box, computeLayout, goalPlace, guestPlace, pagePlace, slipPlace, tablePlace, tableTouch, walkerHeight,
} from '../src/config/layout';
import { TUNING } from '../src/config/tuning';
import type { DaySnapshot, GuestSnapshot } from '../src/shared/types';
import { AirView } from '../src/view/AirView';
import { ArtSheet } from '../src/view/ArtSheet';
import { BranchView } from '../src/view/BranchView';
import { AGAIN, TRUCK as SHOP } from '../src/view/eveningLayout';
import { HABITS } from '../src/view/habitSigns';
import { homeButtons, homePlace, TRUCK as HOME } from '../src/view/homeLayout';
import { PartyView } from '../src/view/PartyView';
import { StreetView } from '../src/view/StreetView';
import { branchPlace, callPlace, festivalSlip, gateNote, lightPlace, streetPlaces, stripPlace, TWIGS, yamaSlip } from '../src/view/streetLayout';
import { TalkView } from '../src/view/TalkView';
import { DEPTH } from '../src/view/View';
import { TerraceView } from '../src/view/TerraceView';
import { backdropsFor, TruckView } from '../src/view/TruckView';
import { Robot } from './robot';

const screens = [[568, 320], [852, 393], [1024, 768], [1133, 744]] as const;
const layout = (w: number, h: number) => computeLayout(w, h, { left: 0, top: 0, right: 0, bottom: 0 }, 2);

function apart(a: Box, b: Box) {
  return Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 1e-6 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 - 1e-6;
}

describe.each(screens)('summer terrace at %i × %i', (width, height) => {
  const room = layout(width, height);
  const buttons = [room.purse, goalPlace(room), room.help, room.pause, room.mute];
  const inside = (b: Box) => b.x >= b.w / 2 && b.x <= width - b.w / 2 && b.y >= b.h / 2 && b.y <= room.kitchenY - b.h / 2;

  it.each([2, 3, 4, 5])('keeps both ends of the roll and the entire branch clear of %i tables', count => {
    const avoid = [...buttons, gateNote(room, count)];
    for (let i = 0; i < count; i++) {
      avoid.push(tableTouch(room, i, count));
      for (const parts of [1, 2]) {
        avoid.push(slipPlace(room, i, count, parts), festivalSlip(room, i, count, parts), yamaSlip(room, i, count, parts));
      }
    }
    const branch = branchPlace(room, count);
    expect(branch.h).toBeGreaterThan(60);
    for (const bamboo of [true, false]) {
      const { left, right, fish, drum, travel } = streetPlaces(room, count, bamboo);
      expect(fish.w).toBeGreaterThan(12);
      for (const roll of [-travel, travel]) {
        const pieces = [left, right, { ...fish, x: fish.x + roll }, { ...drum, x: drum.x + roll }, callPlace(room, count)];
        if (bamboo) pieces.push(branch);
        for (const [i, piece] of pieces.entries()) {
          expect(inside(piece)).toBe(true);
          for (const other of [...avoid, ...pieces.slice(i + 1)]) expect(apart(piece, other)).toBe(true);
        }
      }
    }
    for (const [i, [u, v]] of TWIGS.entries()) {
      const knot = stripPlace(branch, i);
      expect((knot.x - branch.x) / branch.w + 0.5).toBeCloseTo(u);
      expect((knot.y - branch.y) / branch.h + 0.5).toBeCloseTo(v);
      expect(Math.abs(knot.x - branch.x) + knot.w / 2 + knot.h * TUNING.street9.bamboo.sway).toBeLessThan(branch.w / 2);
      expect(knot.y + knot.h).toBeLessThan(branch.y + branch.h / 2);
    }
  });

  it.each([3, 4, 5])('fits even a two-part order above Yama at all %i seats', count => {
    for (let i = 0; i < count; i++) for (const parts of [1, 2]) {
      const seat = guestPlace(room, i, count);
      const note = yamaSlip(room, i, count, parts);
      expect(inside(note)).toBe(true);
      expect(note.h).toBeGreaterThanOrEqual(30);
      expect(note.y + note.h / 2).toBeLessThan(seat.y - seat.height * 4 / 3);
      for (const button of buttons) expect(apart(note, button)).toBe(true);
      for (let j = 0; j < count; j++) {
        if (i === j) continue;
        const other = festivalSlip(room, j, count, 2);
        expect(apart(note, other), `seat ${i} and neighbour ${j}`).toBe(true);
        const table = tablePlace(room, j, count);
        expect(note.y + note.h / 2).toBeLessThan(table.y - table.h);
      }
    }
  });

  it('keeps the light on the cab inside both pages, clear of page actions', () => {
    for (const [truck, page, controls] of [
      [HOME, homePlace(room), [...homeButtons(false, true).values()]], [SHOP, pagePlace(room), [AGAIN]],
    ] as const) {
      const light = lightPlace(truck.x, truck.y, truck.h * 900 / 620);
      for (const control of controls) expect(apart(light, control)).toBe(true);
      const x = page.x + light.x * page.scale, y = page.y + light.y * page.scale;
      const half = light.w * page.scale / 2;
      expect(Math.min(x, y, width - x, height - y)).toBeGreaterThan(half);
      expect(apart({ x, y, w: half * 2, h: half * 2 }, room.mute)).toBe(true);
    }
  });
});

it('uses the two evening paintings, all three habit signs and the measured roof stand', () => {
  expect(backdropsFor(60)).toEqual(['wide-aomori']);
  expect(backdropsFor(61)).toEqual(['wide-aomori-night']);
  expect(backdropsFor(62)).toEqual(['wide-sendai']);
  expect(backdropsFor(63)).toEqual(['wide-sendai-night']);
  expect(HABITS).toEqual(expect.arrayContaining(['room', 'atOnce', 'other']));
  expect(lightPlace(150, 620 / 3, 300)).toEqual({ x: 48, y: 46, w: 58, h: 58 });
});

/** A small display list to exercise the real presenters, including reuse. */
class Image {
  type = 'Image';
  visible = true;
  x = 0; y = 0; depth = 0; originY = 1; scaleX = 1; scaleY = 1;
  width = 529; height = 560;
  texture = { key: '', getSourceImage: () => this };
  get displayWidth() { return this.width * this.scaleX; }
  get displayHeight() { return this.height * this.scaleY; }
  setTexture(key: string) { this.texture.key = key; return this; }
  setPosition(x: number, y: number) { this.x = x; this.y = y; return this; }
  setOrigin(_x: number, y: number) { this.originY = y; return this; }
  setVisible(value: boolean) { this.visible = value; return this; }
  setScale(x: number, y = x) { this.scaleX = x; this.scaleY = y; return this; }
  setDisplaySize(w: number, h: number) { return this.setScale(w / this.width, h / this.height); }
  setDepth(depth: number) { this.depth = depth; return this; }
  text = '';
  setText(text: string) { this.text = text; this.width = 82; return this; }
  add() { return this; }
  setResolution() { return this; }
  setRotation() { return this; }
  setAlpha() { return this; }
  setTint() { return this; }
  setData() { return this; }
  getData() { return 0; }
  clear() { return this; }
  fillStyle() { return this; }
  fillRect() { return this; }
  lineStyle() { return this; }
  lineBetween() { return this; }
  fillRoundedRect() { return this; }
  strokeRoundedRect() { return this; }
}

function stage() {
  vi.spyOn(ArtSheet.prototype, 'paint').mockImplementation(() => {});
  const image = (x: number, y: number, key: string) => new Image().setTexture(key).setPosition(x, y);
  const scene = {
    sys: { renderer: { type: 1 } }, add: { image, container: image, graphics: image, text: image, rectangle: image },
    textures: { exists: () => true, createCanvas() {} }, events: { on: vi.fn() }, children: { list: [] },
  } as unknown as Phaser.Scene;
  const robot = new Robot();
  const now: DaySnapshot = { ...robot.now, day: 62, stop: 'sendai', screen: 'service', home: false, tasting: null,
    tables: Array.from({ length: 5 }, () => ({ state: 'free', coins: 0 })),
    upgrades: { ...robot.now.upgrades, street: 3, bigLight: 1 } };
  return { scene, bus: robot.bus, now, room: layout(568, 320) };
}
afterEach(() => vi.restoreAllMocks());

it('restores zero, one or twelve strips, cycles colours and flies only newly earned wishes', () => {
  const { scene, bus, room, now } = stage();
  const view = new BranchView(scene, bus);
  view.layout(room);
  const strips = view['strips'];
  const frame = (count: number, ms = 0) => view.update({ ...now, wishes: { count, most: 12 } }, ms);
  for (const count of [0, 1, 12]) {
    frame(count);
    expect(view['branch'].visible).toBe(true);
    expect(strips.filter(s => s.image.visible)).toHaveLength(count);
    for (let i = 0; i < count; i++) {
      const { image, knot } = strips[i]!;
      expect(image.texture.key).toBe('wish-' + (1 + i % 5));
      expect(image.originY).toBeCloseTo(13 / 150);
      expect(image.x).toBe(knot!.x);
      expect(image.y).toBe(knot!.y);
    }
  }
  frame(0);
  bus.emit('wish', { table: 4, count: 1 });
  frame(1);
  const first = strips[0]!;
  const table = tablePlace(room, 4, 5);
  expect(first.image.x).toBe(table.x);
  frame(1, 550);
  expect(first.image.x).toBeLessThan(table.x);
  expect(first.image.x).toBeGreaterThan(first.knot!.x);
  frame(1, 600);
  expect(first.image.x).toBeCloseTo(first.knot!.x);
  view.update({ ...now, wishes: null }, 0);
  expect(view['branch'].visible).toBe(false);
  expect(first.image.visible).toBe(false);
});

it('adds two lamps, fish, drum in order and rolls only when lit', () => {
  const { scene, bus, now, room } = stage();
  const truck = new TruckView(scene, bus);
  const view: StreetView = truck['street'];
  truck.layout(room);
  for (const street of [0, 1, 2, 3]) {
    truck.update({ ...now, upgrades: { ...now.upgrades, street, bigLight: 0 } }, 0);
    expect(view['lamps'].filter(l => l.image.visible)).toHaveLength(street ? 2 : 0);
    expect(view['fish'].visible).toBe(street >= 2);
    expect(view['drum'].visible).toBe(street >= 3);
  }
  const x = view['fish'].x;
  view.update(now, 500);
  expect(view['fish'].x).toBe(x);
  view.update({ ...now, party: 1 }, 500);
  expect(view['fish'].x).not.toBe(x);
});

it('keeps the foot and seat fixed, the other tables tappable and the drawing visible until sent', () => {
  const { scene, room, bus, now } = stage();
  const view = new TerraceView(scene, bus);
  view.layout(room);
  const guest: GuestSnapshot = {
    id: 1, guest: 'yama', stage: 'line', place: 0, table: -1, progress: 0, warmth: 1, paws: 0,
    order: [{ item: 'chestnut', draw: 'ring', served: false, sent: false }], habit: 'room',
    asleep: false, thinking: false, glad: false, friend: false, holds: false, more: false,
  };
  view.update({ ...now, guests: [guest] }, 10000);
  const { cat, slip } = view['actors'][0]!;
  expect(cat.tall).toBeCloseTo(walkerHeight(room, 0.86, 5) * GUESTS.yama.size!);
  view.update({ ...now, guests: [{ ...guest, stage: 'walking', table: 4, place: -1, progress: 1 }] }, 16);
  expect(cat.tall).toBeCloseTo(guestPlace(room, 4, 5).height * 4 / 3);
  const seated = { ...guest, place: -1, table: 4, stage: 'waiting' as const };
  view.update({ ...now, guests: [seated] }, 500);
  const seat = guestPlace(room, 4, 5);
  expect(cat.mesh.y).toBeCloseTo(seat.y);
  expect(cat.tall).toBeCloseTo(seat.height * 4 / 3);
  expect(view.orderAt(slip.body.x, slip.body.y)).toBe(4);
  for (let i = 0; i < 4; i++) {
    const table = tablePlace(room, i, 5);
    expect(view.orderAt(table.x, table.y - table.h / 2)).toBe(-1);
  }
  const { wish } = slip.parts[0]!;
  expect(wish.texture.key).toBe('icon-ring');
  expect(wish.visible).toBe(true);
  expect(wish.displayWidth * slip.body.scaleX).toBeCloseTo(18);
  view.update({ ...now, guests: [{ ...seated, order: [{ ...guest.order[0]!, sent: true }] }] }, 16);
  expect(wish.visible).toBe(false);
  const party = new PartyView(scene, bus);
  party.layout(room);
  party.update({ ...now, guests: [seated] }, 5000);
  const header = party['header'];
  const last = party['lanterns'].at(-1)!.place!;
  expect(header.x + (last.x + last.height / 2) * header.scaleX).toBeLessThan(slip.body.x - 15);
  bus.emit('spark', { why: 'drawing', table: 4 });
  bus.emit('spark', { why: 'peel', table: 4 });

  // No regional sweet is needed to check how the garnish follows a piece.
  const actor = view['actors'][0]!;
  for (const whole of [true, undefined] as const) {
    const sweet = { item: 'cake', sent: true, served: true, whole } as const;
    view.update({ ...now, guests: [{ ...seated, order: [guest.order[0]!, sweet] }] }, 500);
    expect(actor.flower.visible).toBe(!!whole);
    if (whole) expect(actor.flower.displayWidth).toBeCloseTo(actor.items[1].displayWidth / 2);
  }
});

it('tracks the moving cab on both screens, keeps the whisk and leaves shop icons alone', () => {
  const { scene, bus, now, room } = stage();
  const home = new Image().setTexture('rig-8').setPosition(HOME.x, HOME.y);
  const shop = new Image().setTexture('rig-8').setPosition(SHOP.x - 12, SHOP.y);
  const icon = new Image().setTexture('rig-8').setOrigin(0.5, 0.5);
  function layer(depth: number, ...list: unknown[]) {
    return { type: 'Container', depth, list, addAt(child: Image, index: number) { list.splice(index, 0, child); } };
  }
  const front = layer(0, home);
  const evening = layer(DEPTH.dayEnd + 1, shop, icon);
  scene.children.list.push(...[layer(DEPTH.home, front), evening] as unknown as Phaser.GameObjects.Container[]);
  const view = new TruckView(scene, bus);
  view.layout(room);
  view.update({ ...now, day: 60 }, 16);
  expect(front.list).toHaveLength(1);
  view.update(now, 16);
  expect(front.list).toHaveLength(2);
  expect(evening.list).toHaveLength(3);
  const move = vi.mocked(scene.events.on).mock.calls.find(args => args[0] === 'postupdate')!;
  shop.setPosition(120, 130).setScale(1 / 3);
  move[1].call(move[2]);
  const light = evening.list[1] as Image;
  expect(light.texture.key).toBe('big-light');
  expect(light.x).toBeCloseTo(18);
  expect(light.displayWidth).toBeCloseTo(58);
  expect(light.y + light.displayHeight / 2).toBeCloseTo(130 - 395 / 3);
  view.update({ ...now, party: 1 }, 16);
  expect((front.list[1] as Image).texture.key).toBe('big-light-on');
  view.update({ ...now, screen: 'dayEnd' }, 16);
  expect(light.texture.key).toBe('big-light-on');
  expect(evening.list).toHaveLength(3);
});

it('calls from the edge for two seconds just once per party', () => {
  const { scene, bus, now, room } = stage();
  const talk = new TalkView(scene, bus);
  vi.spyOn(talk as unknown as { draw(tail: number): void }, 'draw').mockImplementation(() => {});
  talk.layout(room);
  const party = { ...now, party: 1 };
  bus.emit('party', { on: true });
  talk.update(party, 500);
  expect(talk['words'].text).toBe('HANA! LOOK!');
  expect(talk['bubble'].visible).toBe(true);
  expect(talk['bubble'].x).toBeCloseTo(callPlace(room, 5).x);
  talk.update(party, 1400);
  expect(talk['bubble'].visible).toBe(true);
  talk.update(party, 300);
  expect(talk['bubble'].visible).toBe(false);
  talk.update(party, 300);
  expect(talk['bubble'].visible).toBe(false);
});

it('leaves the summer seeds in Aomori and the stars for the last night in Sendai', () => {
  const { scene, now, room } = stage();
  const air = new AirView(scene);
  air.layout(room);
  air.update({ ...now, stop: 'aomori', day: 57 }, 500);
  expect(air['seeds'].some(s => s.visible)).toBe(true);
  expect(air['streamers'].some(s => s.visible)).toBe(false);
  air.update(now, 500);
  expect(air['seeds'].some(s => s.visible)).toBe(false);
  expect(air['streamers'].every(s => s.visible && s.y === room.view.y)).toBe(true);
  expect(air['stars'].some(s => s.visible)).toBe(false);
  air.update({ ...now, day: 63 }, 500);
  expect(air['stars'].every(s => s.visible)).toBe(true);
  air.update({ ...now, stop: 'nagano', day: 55 }, 500);
  expect([...air['seeds'], ...air['streamers'], ...air['stars']].some(s => s.visible)).toBe(false);
});
