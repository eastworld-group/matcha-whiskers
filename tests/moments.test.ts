import type * as Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DAYS, PARTS } from '../src/config/content';
import { homeSpot, MOST_TABLES, tableSpot } from '../src/config/floor';
import { MANNERS, REGULARS } from '../src/config/guests';
import { computeLayout, pagePlace, tablePlace } from '../src/config/layout';
import { PARTY_LOOK } from '../src/config/partyTuning';
import { TUNING } from '../src/config/tuning';
import type { DaySnapshot } from '../src/shared/types';
import { ArtSheet } from '../src/view/ArtSheet';
import { DayEndView } from '../src/view/DayEndView';
import { PAGE_FACE, PAGES, STAR_WORDS, STAR_Y } from '../src/view/eveningLayout';
import { HandHint } from '../src/view/HandHint';
import { bowAt, earnedSeal, farewellAge, Greeting, Greetings, lastGuest, newFriend, PortraitPath, sealAt, sipTime } from '../src/view/moments';
import { PartyView } from '../src/view/PartyView';
import { Crisp } from '../src/view/pictures';
import { TerraceView } from '../src/view/TerraceView';
import { DEPTH, floorDepth } from '../src/view/View';
import { WaiterView } from '../src/view/WaiterView';
import { GOOD } from './helpers';
import { MENU, Robot } from './robot';

const screens = [[568, 320], [852, 393], [1024, 768]] as const;
const layout = (w: number, h: number) => computeLayout(w, h, { top: 0, bottom: 0, left: 0, right: 0 }, 2);
const phone = layout(568, 320);

function play(day: number) {
  const parts = PARTS.map(part => part.id);
  const last = Math.max(...DAYS.slice(0, day).map(plan => plan.needs ? parts.indexOf(plan.needs) : -1));
  const upgrades = Object.fromEntries(parts.slice(0, last + 1).map(id => [id, 1]));
  return new Robot({ day, upgrades, evening: false, coins: 0, best: {}, learned: MENU }, 0.93);
}

function resume(robot: Robot) {
  return new Robot(JSON.parse(JSON.stringify(robot.run.progress)));
}

function age(now: DaySnapshot) {
  return farewellAge(lastGuest(now));
}

/** Record the real views' transforms, without a browser or a canvas. */
function scene(bend = false) {
  class Picture {
    x = 0;
    y = 0;
    width = 490;
    height = 520;
    scaleX = 1;
    scaleY = 1;
    visible = true;
    depth = 0;
    texture = { key: '', getSourceImage: () => this };
    setTexture(key: string) { this.texture.key = key; return this; }
    setPosition(x: number, y: number) { this.x = x; this.y = y; return this; }
    setX(x: number) { this.x = x; return this; }
    setY(y: number) { this.y = y; return this; }
    setVisible(on: boolean) { this.visible = on; return this; }
    setScale(x: number, y = x) { this.scaleX = x; this.scaleY = y; return this; }
    setDepth(d: number) { this.depth = d; return this; }
    setAlpha() { return this; }
    setOrigin() { return this; }
    setRotation() { return this; }
    setDisplaySize() { return this; }
    setFlipX() { return this; }
    setText() { return this; }
    setFontSize() { return this; }
    setWordWrapWidth() { return this; }
    setResolution() { return this; }
    setData() { return this; }
    getData() { return 0; }
    setTint() { return this; }
    clear() { return this; }
    fillStyle() { return this; }
    fillRect() { return this; }
    add() { return this; }
  }
  const draw = () => new Picture();
  const mesh2d = (_x: number, _y: number, _key: string, vertices: number[]) =>
    Object.assign(draw(), { vertices, buildOrderedIndices() {} });
  const context = { drawImage() {}, save() {}, restore() {}, translate() {}, scale() {} };
  vi.spyOn(ArtSheet.prototype, 'paint').mockImplementation(() => {});
  vi.spyOn(Crisp.prototype, 'paint').mockReturnValue(false);
  return {
    sys: { renderer: { type: bend ? 2 : 1 } },
    add: { container: draw, graphics: draw, rectangle: draw, image: draw, text: draw, mesh2d },
    textures: { get: () => ({ getSourceImage: draw }), createCanvas: () => ({ context, refresh() {} }) },
  } as unknown as Phaser.Scene;
}
afterEach(() => vi.restoreAllMocks());

function evening(robot: Robot) {
  const view = new DayEndView(scene(), robot.bus, DAYS, () => false, () => false, () => false);
  view.layout(phone);
  return view;
}

describe('the last sip', () => {
  it.each(screens)('rests the tray clear of the bent body, tables and counter at %i × %i', (w, h) => {
    const robot = play(5);
    robot.playDay(() => lastGuest(robot.now)?.stage === 'leaving');
    const { now } = robot;
    const room = layout(w, h);
    const view = new WaiterView(scene(true), robot.bus);
    view.layout(room);
    const tray = view['tray'];
    const bounds = view['art']['drawings'].get('tray')!.bounds;
    const mesh = view['cat'].mesh;
    const frames = Math.ceil(TUNING.day.leaveSeconds * 60);
    for (let count = 2; count <= MOST_TABLES; count++) {
      const tables = Array.from({ length: count }, () => now.tables[0]!);
      const lowest = Math.max(...tables.map((_, i) => tablePlace(room, i, count).y));
      const waiter = { ...now.waiter, ...homeSpot(count) };
      for (const kitty of [0, 1]) {
        const day = { ...now, tables, waiter, upgrades: { ...now.upgrades, kitty } };
        const guest = { ...lastGuest(now)!, table: count - 1 };
        // From the first pause on the cushion through the whole walk and the empty terrace.
        for (let frame = 0; frame <= frames; frame++) {
          const guests = frame === frames ? [] : [{ ...guest, progress: frame / frames }];
          view.update({ ...day, guests }, 1000 / 60);
          expect(tray.visible).toBe(true);
          const left = tray.x + bounds.left * tray.scaleX;
          const right = tray.x + bounds.right * tray.scaleX;
          expect(left).toBeGreaterThan(0);
          expect(right).toBeLessThan(w);
          expect(tray.y + bounds.top * tray.scaleY).toBeGreaterThan(lowest);
          expect(tray.y + bounds.bottom * tray.scaleY).toBeLessThan(room.kitchenY);
          let min = Infinity, max = -Infinity, bottom = -Infinity;
          for (let i = 0; i < mesh.vertices.length; i += 4) {
            const x = mesh.x + mesh.vertices[i]! * mesh.scaleX;
            min = Math.min(min, x);
            max = Math.max(max, x);
            bottom = Math.max(bottom, mesh.y + mesh.vertices[i + 1]! * mesh.scaleY);
          }
          expect(bottom).toBeLessThan(room.kitchenY);
          expect(Math.max(min - right, left - max)).toBeGreaterThan(0);
        }
      }
    }
  });

  it('turns once through the front to follow a passing guest, even when reloaded mid-turn', () => {
    const robot = play(5);
    robot.playDay(() => lastGuest(robot.now)?.stage === 'leaving');
    const { now } = robot;
    const guest = { ...lastGuest(now)!, table: now.tables.length - 1 };
    const waiter = new WaiterView(scene(), robot.bus);
    const terrace = new TerraceView(scene(), robot.bus);
    waiter.layout(phone);
    terrace.layout(phone);
    let side = 1;
    let changes = 0;
    let front = false;
    const frames = Math.ceil(TUNING.chasen.farewell.seconds * 60);
    for (let i = 0; i <= frames; i++) {
      const progress = TUNING.terrace.bow + i / (60 * TUNING.day.leaveSeconds);
      const day = { ...now, guests: [{ ...guest, progress }] };
      terrace.update(day, 1000 / 60);
      waiter.update(day, 1000 / 60);
      const cat = waiter['cat'].mesh;
      const walker = terrace['actors'][0]!.cat.mesh;
      const expected = Math.sign(walker.x - cat.x);
      if (i === 0) expect(expected).toBe(1);
      expect(waiter['facing']).toBe(expected);
      expect(Math.sign(cat.scaleX)).toBe(expected);
      if (cat.texture.key === 'empty-chasen-front') front = true;
      if (side !== expected) {
        changes++;
        expect(front).toBe(true);
        const restored = new WaiterView(scene(), robot.bus);
        restored.layout(phone);
        restored.update(day, 0);
        expect(restored['turn']).toBe(waiter['turn']);
        expect(restored['facing']).toBe(expected);
        side = expected;
      }
    }
    expect(changes).toBe(1);
    waiter.update({ ...now, guests: [] }, 1000 / 60);
    expect(waiter['facing']).toBe(-1);
  });

  it('points from the empty stand to the crate, then to the baked pies', () => {
    const robot = play(57);
    const { run, now } = robot;
    const hand = new HandHint(scene());
    run.skipStory();
    for (let i = 0; i < 200 && now.target < 0; i++) robot.wait(0.1);
    if (now.kitten?.stage === 'sneak') run.tapKitten(robot.ms);
    expect(run.tapCake(robot.ms)).toBe(false);
    expect(hand['lessonFor'](now)).toBe('apple');
    expect(hand['index']).toBe(now.stations.indexOf('apple'));
    run.pressStation('apple', robot.ms);
    for (let i = 0; i < TUNING.mix.buttonTaps; i++) run.pressStation('apple', robot.ms);
    robot.wait(0.1);
    expect(hand['lessonFor'](now)).not.toBe('apple');
    robot.wait(TUNING.cake.pies.bakeSeconds[0]);
    expect(hand['lessonFor'](now)).toBe('cake');
  });

  it('points to the ice after milk was poured into an iced order', () => {
    const robot = play(6);
    robot.playDay(() => robot.now.target >= 0 && robot.now.bowl.foamStage >= TUNING.serve.done);
    const { run, now } = robot;
    run.pressStation('milk', robot.ms);
    run.press({ x: 0, y: 0 }, robot.ms);
    robot.wait(2);
    run.release(robot.ms);
    expect(now.bowl.milk).toBeGreaterThanOrEqual(TUNING.art.least);
    if (now.kitten?.stage === 'sneak') run.tapKitten(robot.ms);
    const hand = new HandHint(scene());
    expect(hand['lessonFor'](now)).toBe('ice');
    expect(hand['index']).toBe(now.stations.indexOf('ice'));
    run.pressStation('ice', robot.ms);
    expect(hand['lessonFor'](now)).toBe('paw');
    expect(run.send(robot.ms)).toBe(true);
  });

  it('drops every lesson after the last delivery, but teaches while waiting for another guest', () => {
    const robot = play(1);
    const hand = new HandHint(scene());
    hand.layout(phone);
    const delay = (TUNING.hint.laterDelay + TUNING.hint.firstDelay) * 1000;
    robot.playDay(() => robot.now.guests.some(guest => guest.stage === 'waiting'));
    const bowl = { ...robot.now.bowl, phase: 'whisk', foamStage: 0, whisking: false } as const;
    hand.update({ ...robot.now, bowl }, delay);
    expect(hand['lesson']).toBe('whisk');
    expect(hand['space'].visible).toBe(true);
    for (const stage of ['eating', 'leaving', null]) {
      robot.playDay(() => {
        const last = lastGuest(robot.now);
        return stage === null ? last === null : last?.stage === stage;
      });
      expect(robot.now.screen).toBe('service');
      hand.update({ ...robot.now, bowl }, 16);
      expect(hand['lesson']).toBeNull();
      expect(hand['space'].visible).toBe(false);
      hand.update({ ...robot.now, bowl, kitten: { stage: 'sneak', progress: 0 } }, delay);
      expect(hand['lesson']).toBeNull();
    }
    hand.update({ ...robot.now, bowl, totalGuests: robot.now.served + 1 }, delay);
    expect(hand['lesson']).toBe('whisk');
    expect(hand['space'].visible).toBe(true);
  });

  // Baseline frames at 60 Hz, with the same equipment and the brown jar from Kyoto on.
  it.each([[1, 3348], [5, 6365], [11, 9240], [17, 9741], [51, 11552], [56, 14788]])(
    'bows and stamps once on day %i without adding a frame', (day, frames) => {
      const robot = play(day);
      const waiter = new WaiterView(scene(), robot.bus);
      waiter.layout(phone);
      const stamps = [0, 0, 0];
      let bows = 0;
      let was = -Infinity;
      let lowered = false;
      let result = 0;
      const seconds = robot.playDay(() => {
        const { now } = robot;
        waiter.update(now, 1000 / 60);
        const t = age(now);
        if (waiter['tray'].visible) {
          if (!lowered) expect(lastGuest(now)?.stage).toBe('eating');
          lowered = true;
        }
        if (bowAt(t) && !bowAt(was)) {
          bows++;
          expect(lowered).toBe(true);
          expect(now.waiter.carrying).toHaveLength(0);
          expect(now.rail).toHaveLength(0);
          expect(now.served).toBe(now.totalGuests);
          expect(waiter['cat'].mesh.texture.key).toContain('empty-');
          expect(waiter['cat'].pose.nod).toBeGreaterThan(0);
          for (let i = 0; i < now.tables.length; i++) {
            const table = floorDepth(tableSpot(i, now.tables.length).v);
            expect(waiter['cat'].mesh.depth).toBeLessThan(table);
            expect(waiter['tray'].depth).toBeLessThan(table);
          }
        }
        for (let i = 0; i < stamps.length; i++) {
          if (sealAt(t, i) && !sealAt(was, i)) {
            stamps[i]++;
            if (earnedSeal(now, i)) result++;
          }
        }
        was = t;
        return false;
      });
      expect(seconds * 60).toBeCloseTo(frames);
      expect(bows).toBe(1);
      expect(stamps).toEqual([1, 1, 1]);
      expect(result).toBe(robot.now.stars);
      expect(bowAt(was)).toBe(0);
    },
  );

  it('does not close over an encore, future guest, held bowl, late window sweet or parcel', () => {
    const robot = play(5);
    robot.playDay(() => lastGuest(robot.now)?.stage === 'eating');
    const { now } = robot;
    const cat = lastGuest(now)!;
    const parcel = { id: 1, table: cat.table, item: 'dango', paws: 1 } as const;
    const late = { item: 'dango', sent: true, served: false } as const;
    const one = { ...now, guests: [cat], totalGuests: now.served + 1 };
    for (const open of [
      { ...one, guests: [{ ...cat, more: true }] },
      { ...one, totalGuests: one.totalGuests + 1 },
      { ...one, guests: [{ ...cat, holds: true }] },
      { ...one, guests: [{ ...cat, order: [...cat.order, late] }] },
      { ...one, rail: [parcel] },
      { ...one, waiter: { ...now.waiter, carrying: [parcel] } },
    ]) {
      expect(lastGuest(open)).toBeUndefined();
      expect(bowAt(age(open))).toBe(0);
      expect(sealAt(age(open), 0)).toBe(0);
    }
    const quick = { ...cat, habit: 'hurry', progress: 0 } as const;
    const slow = { ...cat, habit: 'rain', progress: 0.2 } as const;
    expect(lastGuest({ ...one, totalGuests: one.totalGuests + 1, guests: [slow, quick] })).toBe(slow);
  });

  it('waits for the second window after a reload, then for Ohagi’s encore', () => {
    const plan = { ...DAYS[10]!, guests: [{ guest: 'ohagi', drink: 'usucha', sweet: 'dango' }] } as const;
    const robot = new Robot(play(11).run.progress, 0.93, 0.35, [plan]);
    // Leave the grill alone until tea arrives.
    robot.run.skipStory();
    robot.wait(10);
    const start = robot.ms;
    robot.run.press(GOOD(0), start);
    for (let frame = 1; frame <= 240; frame++) {
      robot.wait(1 / 60);
      robot.run.move(GOOD(frame / 60), robot.ms);
    }
    robot.run.release(robot.ms);
    expect(robot.run.send(robot.ms)).toBe(true);
    robot.wait(5);
    expect(robot.now.guests[0]!.order[0]!.served).toBe(true);
    expect(robot.run.tapCooker('grill', robot.ms)).toBe(true);
    robot.wait(TUNING.grill.seconds + 1);
    expect(robot.run.tapCooker('grill', robot.ms)).toBe(true);
    robot.wait(TUNING.waiter.windowSeconds / 2);
    const loaded = new Robot(robot.run.progress, 0.93, 0.35, [plan]);
    expect(loaded.now.waiter.carrying).toHaveLength(0);
    expect(loaded.now.rail).toHaveLength(0);
    expect(loaded.now.guests[0]!.order[1]).toMatchObject({ sent: true, served: false });
    expect(lastGuest(loaded.now)).toBeUndefined();
    loaded.wait(TUNING.waiter.windowSeconds);
    expect(loaded.now.guests[0]).toMatchObject({ stage: 'eating', more: true });
    expect(lastGuest(loaded.now)).toBeUndefined();
    loaded.wait(TUNING.day.eatSeconds);
    expect(loaded.now.guests[0]).toMatchObject({ stage: 'waiting', more: false });
    expect(lastGuest(loaded.now)).toBeUndefined();
    loaded.playDay(() => !!lastGuest(loaded.now));
    expect(lastGuest(loaded.now)).toMatchObject({ stage: 'eating', more: false });
  });

  it('keeps coins tappable and restores the bow and each impression at their saved positions', () => {
    const robot = play(1);
    robot.playDay(() => lastGuest(robot.now)?.stage === 'eating');
    for (let frame = 0; frame < 600 && age(robot.now) < 0.1; frame++) robot.wait(1 / 60);
    const table = lastGuest(robot.now)!.table;
    expect(robot.run.tapTable(table, robot.ms)).toBe(true);
    expect(robot.now.tables[table]!.state).toBe('free');
    const before = evening(robot);
    for (const wait of [0, 0.6, 0.3, 0.3, 0.3, 0.3]) {
      robot.wait(wait);
      const restored = resume(robot);
      const after = evening(restored);
      const waiter = new WaiterView(scene(), restored.bus);
      waiter.layout(phone);
      waiter.update(restored.now, 16);
      expect(restored.now.screen).toBe('service');
      expect(bowAt(age(restored.now))).toBe(bowAt(age(robot.now)));
      expect(waiter['cat'].pose.nod).toBeCloseTo(bowAt(age(robot.now)) * TUNING.chasen.farewell.dip);
      before.update(robot.now, 16);
      after.update(restored.now, 16);
      expect(before.visible || after.visible).toBe(false);
      for (let i = 0; i < 3; i++) {
        const body = before['stars'][i]!.body;
        expect(body.visible).toBe(sealAt(age(robot.now), i) > 0);
        expect(after['stars'][i]!.body).toMatchObject({ visible: body.visible, scaleX: body.scaleX });
      }
    }
    expect(age(robot.now)).toBe(Infinity);
  });

  it.each([1, 4])('carries the same seals onto evening %i including the story and reopens at full size', day => {
    const robot = play(day);
    robot.playDay(() => age(robot.now) === Infinity);
    const view = evening(robot);
    view.update(robot.now, 16);
    const seals = view['stars'].map(star => star.body);
    expect(seals.every(body => body.visible)).toBe(true);
    robot.wait(TUNING.day.endPause + 0.1);
    if (day === 4) {
      expect(robot.now.screen).toBe('story');
      view.update(robot.now, 16);
      expect(seals.every(body => !body.visible)).toBe(true);
      const inStory = resume(robot);
      expect(inStory.now.screen).toBe('story');
      const reopened = evening(inStory);
      reopened.update(inStory.now, 16);
      inStory.run.skipStory();
      reopened.update(inStory.now, 16);
      for (const star of reopened['stars']) expect(star.body.scaleX).toBeCloseTo(pagePlace(phone).scale);
      robot.run.skipStory();
    }
    const restored = resume(robot);
    const direct = evening(restored);
    const page = pagePlace(phone);
    for (let frame = 0; frame < 36; frame++) {
      view.update(robot.now, 16);
      direct.update(restored.now, 16);
      seals.forEach((body, i) => {
        expect(view['stars'][i]!.body).toBe(body);
        expect(body.visible).toBe(true);
        expect(body.scaleX).toBeGreaterThanOrEqual(view['stampSize']);
        expect(direct['stars'][i]!.body.scaleX).toBeCloseTo(page.scale);
      });
    }
    seals.forEach((body, i) => {
      expect(body.x).toBeCloseTo(page.x + STAR_WORDS[i]!.x * page.scale);
      expect(body.y).toBeCloseTo(page.y + STAR_Y * page.scale);
    });
    robot.run.playAgain();
    view.update(robot.now, 1000);
    expect(seals.every(body => !body.visible)).toBe(true);
  });
});

describe('recognition', () => {
  it('uses book hearts, independent of the group visit flag, and lets the gesture rest', () => {
    const robot = play(1);
    robot.playDay(() => robot.now.guests[0]?.stage === 'waiting');
    const guest = robot.now.guests[0]!;
    expect(guest.guest).toBe('kasa');
    const terrace = new TerraceView(scene(), robot.bus);
    terrace.layout(phone);
    const rush = { ...robot.now, guests: [{ ...guest, friend: true }], friends: { kasa: 2 } };
    const friend = { ...robot.now, guests: [{ ...guest, friend: false }], friends: { kasa: 3 } };
    terrace.update(rush, 1000);
    const actor = terrace['actors'][0]!;
    expect(actor.greeting.start).toBe(-Infinity);
    terrace.update(friend, 16);
    const start = actor.greeting.start;
    expect(start).toBeGreaterThan(0);
    terrace.update(friend, MANNERS.kasa.seconds * 250);
    expect(actor.cat.mesh.texture.key).toBe('kasa-wait-blink');
    terrace.update(friend, MANNERS.kasa.seconds * 1000);
    expect(actor.greeting.start).toBe(start);
    terrace.update(friend, TUNING.terrace.greeting.rest * 1000);
    expect(actor.greeting.start).toBeGreaterThan(start);
  });

  it('folds only the third heart, including two portraits at once, then leaves no badge', () => {
    const robot = play(5);
    robot.run.skipStory();
    const view = new PartyView(scene(), robot.bus);
    view.layout(phone);
    view.update(robot.now, 0);
    const cards = view['portraits'].items;
    for (const hearts of [1, 2, 4, 7]) {
      expect(newFriend(hearts)).toBe(false);
      robot.bus.emit('heart', { table: 0, guest: 'kasa', hearts });
      view.update(robot.now, 16);
      expect(cards.some(card => card.body.visible)).toBe(false);
    }
    robot.bus.emit('heart', { table: 0, guest: 'kuri', hearts: 3 });
    robot.bus.emit('heart', { table: 1, guest: 'goma', hearts: 3 });
    const { heart, hold, fold, fly, across } = PARTY_LOOK.portrait;
    view.update(robot.now, heart * 1000);
    expect(cards.filter(card => card.heart.visible && card.body.visible)).toHaveLength(2);
    view.update(robot.now, fold * 1000);
    expect(cards[0]!.body.scaleX).toBeCloseTo(0);
    view.update(robot.now, (fold + hold / 2) * 1000);
    expect(cards.filter(card => card.face.visible && card.body.visible).map(card => card.face.texture.key))
      .toEqual(['kuri-happy', 'goma-happy']);
    expect(cards[0]!.body.depth).toBeLessThan(DEPTH.slips);
    view.update(robot.now, (hold / 2 + fly * across / 2) * 1000);
    expect(cards[0]!.body.depth).toBeLessThan(DEPTH.slips);
    view.update(robot.now, fly * 1000);
    expect(cards.some(card => card.body.visible)).toBe(false);
  });

  it('gives every regular a visible gesture, with distinct blink, glance and interrupted nod', () => {
    const pose = new Greeting();
    const signatures = new Set<string>();
    for (const id of REGULARS) {
      const manner = MANNERS[id];
      expect(manner, id).toBeDefined();
      pose.sample(manner, manner.seconds / (4 * manner.beats));
      expect(Math.abs(pose.look) + Math.abs(pose.nod) + Math.abs(pose.hop), id).toBeGreaterThan(0);
      signatures.add([manner.move, manner.beats, manner.strength, manner.seconds].join());
      expect(sipTime(manner.sip, manner.sip)).toBe(0);
      expect(sipTime(2 * TUNING.terrace.sipSeconds, manner.sip)).toBe(2 * TUNING.terrace.sipSeconds);
    }
    expect(signatures.size).toBe(REGULARS.length);
    const { kasa, postie, mochi } = MANNERS;
    expect(postie.sip).toBeLessThan(kasa.sip);
    expect(kasa.sip).toBeLessThan(mochi.sip);
    for (const t of [0.25, 0.5, 0.75]) {
      pose.sample(kasa, kasa.seconds * t);
      expect(pose.blink).toBe(t !== 0.5);
    }
    pose.sample(postie, postie.seconds / 2);
    expect(pose.look).toBeLessThan(0);
    expect(pose.nod).toBeGreaterThan(1);
    pose.sample(mochi, mochi.seconds / 2);
    const dip = pose.nod;
    expect(dip).toBeGreaterThan(0);
    expect(dip).toBeLessThan(1);
    pose.sample(mochi, mochi.seconds * 0.7);
    expect(pose.nod).toBe(dip);
  });

  it('waits out both neighbours, including simultaneous requests and overlapping turns', () => {
    const seats = new Greetings();
    expect(seats.start(2, 0, MANNERS.tako)).toBe(true);
    expect(seats.start(1, 0, MANNERS.nami)).toBe(false);
    expect(seats.start(3, 0, MANNERS.ohagi)).toBe(false);
    expect(seats.start(0, 0, MANNERS.yuzu)).toBe(true);
    expect(seats.start(1, MANNERS.tako.seconds, MANNERS.nami)).toBe(false);
    expect(seats.start(1, MANNERS.yuzu.seconds + TUNING.terrace.greeting.gap, MANNERS.nami)).toBe(true);
  });

  it.each(screens)('keeps the flight and stamps clear at %i × %i', (w, h) => {
    const room = layout(w, h);
    const page = pagePlace(room);
    const destination = PAGES.find(one => one.id === 'book')!.place;
    const { portrait, evening } = PARTY_LOOK;
    const path = new PortraitPath();
    for (let count = 2; count <= 5; count++) {
      const tables = Array.from({ length: count }, (_, i) => tablePlace(room, i, count));
      const edge = room.view.h * (evening.y + evening.width * 0.56);
      for (const table of tables) expect(edge).toBeLessThan(table.y - table.h);
      for (let i = 0; i < count; i++) {
        path.layout(room, i, count);
        for (let frame = 0; frame <= 100; frame++) {
          const flight = frame / 100;
          path.trace(portrait.heart + portrait.hold, flight);
          const radius = portrait.half * path.scale * portrait.margin * (1 - portrait.shrink * flight);
          if (path.y + radius >= room.kitchenY) expect(path.x + radius).toBeLessThan(room.touchArea.x);
          if (Math.abs(path.x - room.pause.x) < radius + room.pause.w / 2) {
            expect(path.y - radius).toBeGreaterThanOrEqual(room.pause.y + room.pause.h / 2 - 0.001);
          }
          for (const table of tables) {
            if (Math.abs(path.x - table.x) <= radius + table.w / 2) expect(path.y + radius).toBeLessThan(table.y - table.h);
          }
        }
        expect(path.x).toBeCloseTo(page.x + (destination.x + PAGE_FACE.round) * page.scale);
        expect(path.y).toBeCloseTo(page.y + destination.y * page.scale);
      }
    }
  });
});

it.each([false, true])('turns tablemates towards one another and lifts the served cup with a paw (mesh %s)', bend => {
  const robot = play(9);
  robot.run.setShared(true);
  robot.run.skipStory();
  robot.wait(44);
  const terrace = new TerraceView(scene(bend), robot.bus);
  terrace.layout({ ...phone, pairs: 3 });
  terrace.update(robot.now, 1000);
  const actors = terrace['actors'];
  const left = actors.find(a => a.seat === 0)!;
  const right = actors.find(a => a.seat === 1)!;
  const a = left.profile!, b = right.profile!;
  expect(left.cat.mesh.visible).toBe(false);
  expect(a['head'].scaleX).toBeGreaterThan(0);
  expect(b['head'].scaleX).toBeLessThan(0);
  expect(a.eyeX).toBeGreaterThan(a['head'].x);
  expect(b.eyeX).toBeLessThan(b['head'].x);
  expect(b.eyeX).toBeGreaterThan(a.eyeX);
  const cup = Object.assign(left.items[0]!, { displayWidth: 14, displayHeight: 10 });
  const rest = a['paw'].y;
  a.drink(cup, 1, true);
  expect(cup.y).toBeLessThan(rest);
  expect(a['paw'].y).toBeLessThan(rest);
  expect(a['paw'].depth).toBeGreaterThan(cup.depth);
  expect(cup.x).toBeGreaterThan(a.eyeX);
  expect(cup.x).toBeLessThan(b.eyeX);
  terrace.update({ ...robot.now, guests: [] }, 16);
  expect(a['head'].visible).toBe(false);
  expect(b['tail'].visible).toBe(false);
});
