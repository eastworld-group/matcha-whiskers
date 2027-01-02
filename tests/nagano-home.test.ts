import type * as Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MuteSwitch } from '../src/audio/MuteSwitch';
import { SoundPresenter } from '../src/audio/SoundPresenter';
import { VibrationPresenter } from '../src/audio/VibrationPresenter';
import { CHAPTERS, DAYS, EXTRAS, NIGHT, PARTS, RECIPES, SNOW } from '../src/config/content';
import { GARDEN, HOUSE } from '../src/config/garden';
import { REGULARS } from '../src/config/guests';
import { type Box, computeLayout, pagePlace } from '../src/config/layout';
import { TUNES } from '../src/config/music';
import { DAY_SOUND, SURROUNDINGS } from '../src/config/partyTuning';
import { TASKS } from '../src/config/tasks';
import { TUNING } from '../src/config/tuning';
import { readLine } from '../src/logic/Score';
import type { DaySnapshot, GuestSnapshot } from '../src/shared/types';
import { beadPlace, CREW, nameOf, onShelf, TRUCK } from '../src/view/eveningLayout';
import { GardenView } from '../src/view/GardenView';
import { CHAPTER_DAYS, dayPlace, SIGNS } from '../src/view/homeLayout';
import { bookCards, CHOSEN_TEXT, GARDEN_TABS, GRID, houseOpen, leaves, lovedBy, SHOP, sitting, slots, UNDER_PURSE } from '../src/view/pageLayout';
import { Crisp, missingPictures, served, toolArt } from '../src/view/pictures';
import { Robot } from './robot';

describe('at home after the climb', () => {
  const upgrades = Object.fromEntries(DAYS.filter(({ day, needs }) => day <= 50 && needs).map(({ needs }) => [needs!, 1]));
  it('opens on finishing day 39 and stays open on a replay, including a sparse record', () => {
    const robot = new Robot({ day: 39, evening: false, coins: 1000, best: { 38: 3 }, upgrades });
    const { run, now } = robot;
    expect(houseOpen(now.record)).toBe(false);
    expect(houseOpen({ 56: 2 })).toBe(true);
    expect(houseOpen({ 39: 0 })).toBe(false);
    run.seen('garden');
    robot.playDay();
    expect(houseOpen(now.record)).toBe(true);
    expect(now.news.garden).toBe(true);
    expect(run.canPlant('porch')).toBe(true);
    run.seen('garden');
    expect(now.news.garden).toBe(false);
  });

  it('puts only the painted friends on their seat, even with other admirers', () => {
    const tea = GARDEN.find(({ id }) => id === 'tea')!;
    const swing = GARDEN.find(({ id }) => id === 'swing')!;
    const garden = { tea: true, swing: true } as const;
    const friends = { kasa: 3, goya: 0, fuku: 0, kaede: 0, kuri: 3, goma: 2 };
    expect(sitting(tea, { garden, friends })).toBe(true);
    expect(sitting(tea, { garden: {}, friends })).toBe(false);
    expect(sitting(swing, { garden, friends })).toBe(false);
    expect(sitting(swing, { garden, friends: { ...friends, goma: 3 } })).toBe(true);
    expect(lovedBy(tea, friends)).toBe('Kasa, Goya and others love this');
    expect(lovedBy(tea, { goya: 0, fuku: 1, kaede: 0 })).toBe('Goya, Fuku and Kaede love this');
    expect(lovedBy(tea, { goya: 0 })).toBe('Goya loves this');
    for (const { name, about } of HOUSE) {
      expect(name.length * 18 * 0.59).toBeLessThan(CHOSEN_TEXT.w);
      expect(about.length * 13 * 0.59).toBeLessThan(CHOSEN_TEXT.w * 2);
    }
  });

  function gardenScene() {
    // Stand in for the canvas only. Use the real page, button routing and purchase events.
    class Drawing {
      visible = true;
      alpha = 1;
      scaleX = 1;
      width = 50;
      height = 50;
      add() { return this; }
      setVisible(v: boolean) { this.visible = v; return this; }
      setAlpha(v: number) { this.alpha = v; return this; }
      setScale(v: number) { this.scaleX = v; return this; }
      setPosition() { return this; }
      setOrigin() { return this; }
      setRotation() { return this; }
      setDepth() { return this; }
      setY() { return this; }
      text = '';
      setText(t: string) { this.text = t; return this; }
      setWordWrapWidth() { return this; }
      setLineSpacing() { return this; }
      destroy() {}
    }
    const draw = () => new Drawing();
    const words: Drawing[] = [];
    const lamps: Drawing[] = [];
    const glows: Drawing[] = [];
    const scene = {
      add: { graphics: draw, container: draw, text: () => { const label = draw(); words.push(label); return label; }, image: (_x: number, _y: number, name: string) => {
        const image = draw();
        if (name === 'house-lamps') lamps.push(image);
        if (name.endsWith('-glow')) glows.push(image);
        return image;
      } },
      textures: { createCanvas: draw, get: () => ({ getSourceImage: draw }), exists: () => true, remove: vi.fn() },
      load: { isLoading: () => false },
    } as unknown as Phaser.Scene;
    vi.spyOn(Crisp.prototype, 'paint').mockReturnValue(false);
    return { scene, words, lamps, glows };
  }

  it('only promises a piece tonight when the road money will be left over', () => {
    const { scene, words } = gardenScene();
    const robot = new Robot({ day: 50, evening: false, best: { 49: 3 }, coins: 0, upgrades }, 0.9);
    const { run, now, bus } = robot;
    const page = new GardenView(scene, bus, (piece, tonight) => run.canPlant(piece, tonight));
    const hint = words.find(({ text }) => text === 'You can buy this tonight')!;
    const cost = TUNING.garden.costs.stones;
    for (const reserve of [0, 618]) {
      robot.playDay(() => now.earned >= cost + reserve);
      run.goHome(robot.ms);
      page.show();
      page.update(now, 1000);
      expect(page.piece).toBe('stones');
      expect(hint.visible).toBe(reserve > 0);
      run.goOn();
    }
    page.destroy();
  });

  it('previews a piece, pops it in and keeps it moving across both leaves', () => {
    const { scene, words, lamps, glows } = gardenScene();
    const { run, bus, now } = new Robot({ day: 50, evening: true, best: { 50: 1 }, coins: 5000, upgrades });
    const page = new GardenView(scene, bus, (piece) => run.canPlant(piece));
    const tap = ({ x, y }: Box) => page.buttonAt(x, y);
    page.show();
    page.update({ ...now, record: { 38: 3 } }, 1000);
    expect(tap(GARDEN_TABS[1])).toBeNull();
    page.show();
    page.update(now, 1000);
    expect(tap(GARDEN_TABS[1])).toBe('piece-house');
    page.choose('house');
    page.update(now, 16);
    for (const [i, box] of slots(true).entries()) expect(tap(box)).toBe(`piece-${HOUSE[i]!.id}`);
    page.choose('eaves');
    page.update({ ...now, record: { 39: 3 } }, 16);
    expect(words.some(({ text }) => text === 'Day 42')).toBe(true);
    expect(lamps[0]!.visible).toBe(true);
    page.show();
    page.update(now, 16);
    expect(words.some(({ text }) => text === 'Day 42')).toBe(false);
    expect(lamps[0]!.alpha).toBeLessThan(0.5);
    expect(glows.every((one) => !one.visible)).toBe(true);
    expect(tap(UNDER_PURSE)).toBe('plant');
    expect(run.plant(page.piece)).toBe(true);
    page.update(now, 16);
    expect(lamps[0]!.scaleX).toBeLessThan(1);
    expect(tap(UNDER_PURSE)).toBeNull();
    page.choose('garden');
    page.update(now, 500);
    expect(lamps[0]).toMatchObject({ visible: true, alpha: 1, scaleX: 1 });
    expect(glows).toHaveLength(2);
    expect(glows.every((one) => one.visible)).toBe(true);
    const first = glows[0]!.alpha;
    page.update(now, TUNING.garden.lamps.seconds * 500);
    expect(glows[1]!.alpha).toBeCloseTo(first);
    page.destroy();
  });

  it('centres every row and fits 50 guests on four leaves', () => {
    const rows = (boxes: readonly Box[], middle: number) => [...new Set(boxes.map(({ y }) => y))].map((y) => {
      const row = boxes.filter((b) => b.y === y);
      expect(row[0]!.x + row.at(-1)!.x).toBeCloseTo(2 * middle);
      return row.length;
    });
    expect(slots(true)).toHaveLength(HOUSE.length);
    expect(rows(slots(true), SHOP.x)).toEqual([4, 3]);
    expect(rows(slots(), SHOP.x)).toEqual([6, 6]);
    expect(leaves()).toBe(4);
    expect(rows(bookCards(0), GRID.x)).toEqual([5, 5, 5]);
    expect(rows(bookCards(1), GRID.x)).toEqual([5, 5, 5]);
    expect(rows(bookCards(2), GRID.x)).toEqual([5, 5, 5]);
    expect(rows(bookCards(3), GRID.x)).toEqual([2, 2, 1]);
    expect(REGULARS.slice(22, 28)).toEqual(['yone', 'haru', 'natsu', 'yama', 'ringo', 'sasa']);
  });

  it('loads task art before the first garden visit, leaving the rest of the painting for later', () => {
    const missing = missingPictures({ textures: { exists: () => false } } as unknown as Phaser.Scene);
    for (const { icon } of TASKS) expect(missing).toContain(icon);
    expect(missing).not.toContain('house-tree');
    expect(missing).not.toContain('garden-back');
  });

  it('keeps all seven days within reach on the map and the evening road', () => {
    const chapter = CHAPTERS.findIndex(({ sign }) => sign === 'place-nagano');
    const days = CHAPTER_DAYS[chapter]!;
    expect(days).toEqual([50, 51, 52, 53, 54, 55, 56]);
    const { scale } = pagePlace(computeLayout(640, 360, { top: 0, right: 0, bottom: 0, left: 0 }, 2));
    for (const hit of [...SIGNS, ...days.map((_, i) => dayPlace(i, days.length)), ...days.map((_, i) => beadPlace(i, days.length))]) {
      expect(Math.min(hit.w, hit.h) * scale).toBeGreaterThanOrEqual(44);
    }
  });

  it('fits the two new seats beside Pon and shows both with one hire', () => {
    const row = [...CREW].sort((a, b) => a.x - b.x);
    expect(row.map(({ part }) => part)).toEqual(['soba', 'kiku', 'pon', 'couple', 'couple', 'sumi']);
    for (const [i, cat] of row.entries()) {
      expect(Math.abs(cat.x - TRUCK.x) + cat.w / 2).toBeLessThanOrEqual(TRUCK.cats + TRUCK.cat / 2);
      if (i) expect(cat.x - row[i - 1]!.x).toBeGreaterThanOrEqual(cat.w);
    }
  });

  it('offers the bath and the game in steps, and the four pictures for the new tea', () => {
    expect(onShelf('room', 49, {}).some(({ id }) => id === 'footbath')).toBe(false);
    expect(onShelf('room', 50, {}).some(({ id }) => id === 'footbath')).toBe(true);
    expect(onShelf('crew', 55, {}).some(({ id }) => id === 'gameSkill')).toBe(false);
    expect(onShelf('crew', 55, { couple: 1 }).some(({ id }) => id === 'gameSkill')).toBe(true);
    for (const id of ['gameSkill', 'footbath'] as const) {
      const extra = EXTRAS.find((one) => one.id === id)!;
      for (let level = 0; level <= 3; level++) {
        expect(toolArt(id, { [id]: level } as DaySnapshot['upgrades'])).toBe(
          id === 'gameSkill' ? `wood-game-${level + 1}` : level ? `foot-bath-${level}` : 'up-tables');
        expect(nameOf(extra, level)).toBe(extra.steps![Math.min(3, level + 1)]!.name);
      }
    }
    expect(PARTS.slice(-6, -3).map(({ icon }) => icon)).toEqual(['chestnut-basket', 'snow-lamps', 'haru-happy']);
    expect(served('chestnut')).toBe(RECIPES.chestnut.picture);
    expect(RECIPES.chestnut.steps.map(({ icon }) => icon)).toEqual(['usucha', 'chestnut-basket', 'piping-bag', 'paw-button']);
  });
});

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

/** Record what reaches Web Audio, including the time of each tap. */
function listen() {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  const vibrate = vi.fn();
  vi.stubGlobal('navigator', { vibrate });
  const { bus, now } = new Robot();
  const mute = new MuteSwitch();
  const speaker = new SoundPresenter(bus, mute);
  const pulses = new VibrationPresenter(bus, mute);
  const tones = vi.fn();
  const noise = vi.fn();
  const param = () => ({ setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  const node = (start = vi.fn()) => ({ gain: param(), frequency: param(), Q: {}, connect: (target: unknown) => target, start, stop: vi.fn() });
  const context = { currentTime: 0, state: 'running', close: async () => {}, createGain: node, createBiquadFilter: node,
    createOscillator: () => node(tones), createBufferSource: () => node(noise) };
  const music = { listen: vi.fn(), update: vi.fn() };
  const placeTone = node();
  Object.assign(speaker, { voices: { context, music, place: node(), placeTone } });
  const service = { ...now, home: false, screen: 'service', stop: 'nagano', party: 1 } as const;
  return { bus, speaker, mute, service, music, placeTone, tones, noise, vibrate, close() { speaker.destroy(); pulses.destroy(); } };
}

describe('the light at the station', () => {
  it('leaves long rests in the music box line and brings back the theme in the middle', () => {
    const { parts, own, steps, bpm, picks } = TUNES.nagano;
    expect(bpm).toBeGreaterThanOrEqual(60);
    expect(bpm).toBeLessThanOrEqual(64);
    expect(picks).toBe('koto');
    expect(parts[0]).toMatchObject({ phrase: 'own', lead: 'box' });
    expect(parts[Math.floor(parts.length / 2)]!.phrase).toBe('theme');
    expect(parts.every(({ beat }) => !beat)).toBe(true);
    expect(readLine(own!.line, steps).reduce((sum, note) => sum + note.length, 0)).toBeLessThan(steps * 6);
    expect(own!.chords.at(-1)).toBe('C');
  });

  it('darkens heavy snow and plays the same tune softly without drums on lantern night', () => {
    const { speaker, music, service, placeTone, close } = listen();
    for (const { day } of DAYS.filter(({ stop }) => stop === 'nagano')) {
      speaker.follow({ ...service, day }, 16);
      expect(music.update).toHaveBeenLastCalledWith('nagano', NIGHT.has(day), !NIGHT.has(day));
      const air = SNOW[day] === 'heavy' ? SURROUNDINGS.snow.air : SURROUNDINGS.nagano.air;
      expect(placeTone.frequency.setTargetAtTime.mock.calls.at(-1)![0]).toBe(air[1]);
    }
    expect(SURROUNDINGS.snow.air[0]).toBeLessThan(SURROUNDINGS.nagano.air[0] / 4);
    expect(SURROUNDINGS.snow.air[1]).toBeLessThan(SURROUNDINGS.nagano.air[1]);
    close();
  });

  it('shares a squeeze across dabs, finishes with one tock and mutes even the wooden game', () => {
    const { bus, speaker, service, mute, noise, tones, vibrate, close } = listen();
    const dab = () => bus.emit('cream', { at: { x: 0, y: 0 } });
    for (let i = 0; i < TUNING.mix.chestnut.dabs; i++) dab();
    expect(noise).toHaveBeenCalledTimes(1);
    speaker.follow(service, DAY_SOUND.squeezeGap * 1000);
    dab();
    expect(noise).toHaveBeenCalledTimes(2);
    bus.emit('mix', { what: 'chestnut', progress: 1 });
    bus.emit('chestnut', undefined);
    expect(tones).toHaveBeenCalledTimes(1);
    expect(vibrate).toHaveBeenCalledTimes(1);
    tones.mockClear();
    bus.emit('play', { on: true, tables: [0, 1] });
    expect(tones.mock.calls.flat()).toEqual(DAY_SOUND.play.map(([at]) => at));
    bus.emit('play', { on: false, tables: [0, 1] });
    expect(tones).toHaveBeenCalledTimes(4);
    mute.muted = true;
    vibrate.mockClear();
    bus.emit('play', { on: true, tables: [0, 1] });
    bus.emit('holds', { table: 0 });
    expect(tones).toHaveBeenCalledTimes(4);
    expect(vibrate).not.toHaveBeenCalled();
    close();
  });

  it('sets down a single cup and waits to sip until the guest actually drinks', () => {
    const { speaker, bus, service, tones, noise, close } = listen();
    const guest = { id: 1, habit: 'couple', guest: 'haru', stage: 'waiting', holds: true } as GuestSnapshot;
    speaker.follow({ ...service, guests: [guest] }, 16);
    bus.emit('guestServed', { id: 1, table: 0, item: 'usucha', paws: 2 });
    bus.emit('holds', { table: 0 });
    speaker.follow({ ...service, guests: [guest] }, 16);
    expect(tones).toHaveBeenCalledTimes(1);
    expect(noise).not.toHaveBeenCalled();
    speaker.follow({ ...service, guests: [{ ...guest, holds: false, stage: 'eating' }] }, 16);
    expect(noise).toHaveBeenCalledTimes(DAY_SOUND.sips.length);
    close();
  });
});
