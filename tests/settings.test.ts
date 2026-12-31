import { afterEach, describe, expect, it, vi } from 'vitest';
import { MusicPlayer } from '../src/audio/MusicPlayer';
import { MuteSwitch } from '../src/audio/MuteSwitch';
import { SoundPresenter } from '../src/audio/SoundPresenter';
import { VibrationPresenter } from '../src/audio/VibrationPresenter';
import { PARTS } from '../src/config/content';
import { type Box, computeLayout, onButton, PAGE, PAGE_CORNER, pagePlace } from '../src/config/layout';
import { TASKS } from '../src/config/tasks';
import { TUNING } from '../src/config/tuning';
import { fromCode, toCode } from '../src/game/saveCode';
import type { Progress } from '../src/logic/DayRun';
import { BACK } from '../src/view/pageLayout';
import { ACTIONS, ANSWERS, ROWS } from '../src/view/settingsLayout';
import { ARROWS, BAR, CARD, cardPlace, COLLECT, collectPlace, ICON, LEAF, orderOf, WORDS } from '../src/view/tasksLayout';
import { MENU, Robot } from './robot';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function storage() {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
  });
}

describe('taking a game along', () => {
  const rich = {
    day: 47, road: 49, tale: 2, evening: true, told: 47, coins: 3417,
    tonight: { earned: 150, seals: 3, have: 3, foam: 12, hearts: 4 },
    best: Object.fromEntries(Array.from({ length: 47 }, (_, i) => [i + 1, 3])),
    upgrades: { ...Object.fromEntries(PARTS.slice(0, 27).map(({ id }) => [id, 1])), sieve: 2, whisk: 3 },
    gold: [5, 11, 47], friends: { kasa: 8, mochi: 3 }, garden: ['stones', 'bath'], plant: 35,
    learned: MENU.filter(item => item !== 'spring' && item !== 'teadumpling'), made: { lemon: 17, dango: 120 }, feats: { silky: 89 }, guests: 402, rewards: ['guests-10', 'dango-15'],
  };
  const code = toCode({ ...rich, saves: 30, by: 'old tab' });

  it('still reads a code written by the original MW1 encoder', () => {
    const old = 'MW1.eyJkYXkiOjMsImNvaW5zIjo0MCwiYmVzdCI6eyIxIjoyfSwidXBncmFkZXMiOnt9LCJyb2FkIjo1NiwidGFsZSI6Mn0947f4d91';
    expect(fromCode(old)).toEqual({ day: 3, coins: 40, best: { 1: 2 }, upgrades: {}, road: 56, tale: 2 });
  });

  it('keeps MW2 dictionary positions stable when the menu or the road grows', () => {
    expect(fromCode('MW2.ewEyNywGOTD5D3vKM30sFVvqLOldLBB7hjJ9fQ65257330')).toEqual({
      day: 27, coins: 900, best: { 26: 3 }, learned: ['latte', 'usucha'], upgrades: { sumi: 2 },
    });
  });

  it('keeps a fresh start, the last evening and varied saves on the road', () => {
    const fresh = new Robot().run.progress;
    expect(fromCode(toCode(fresh))).toEqual(fresh);
    let seed = 52;
    const roll = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let i = 0; i < 120; i++) {
      const day = i === 0 ? 56 : 1 + roll(56);
      const game = {
        ...rich, day, road: 56, told: day, coins: roll(1_000_000), evening: i === 0 || !!roll(2),
        best: Object.fromEntries(Array.from({ length: day }, (_, j) => [j + 1, 1 + roll(3)])),
        learned: MENU.filter(() => roll(2)), garden: ['お茶', 'a,"b"', '\u0000', '🍵'],
        upgrades: Object.fromEntries(PARTS.map(({ id }) => [id, roll(2)])),
        extra: { newer: [roll(10), false, null, 0.25] },
      };
      expect(fromCode(toCode(game))).toEqual(game);
    }
  });

  it('checks every character including the version and checksum', () => {
    for (let i = 0; i < code.length; i++) {
      const other = i === 2 ? '1' : code[i] === 'A' ? 'B' : 'A';
      expect(fromCode(code.slice(0, i) + other + code.slice(i + 1)), String(i)).toBeNull();
    }
  });

  it('bounds expansion even for a short, correctly checksummed code', () => {
    const bomb = toCode({ day: 1, learned: Array(15_000).fill('strawberry') });
    expect(bomb.length).toBeLessThan(50_000);
    expect(fromCode(bomb)).toBeNull();
    for (const junk of ['MW2.' + 'A'.repeat(199_996), '🍵'.repeat(60_000), 'MW2.!!!', code + ' '.repeat(200_000)]) {
      expect(fromCode(junk)).toBeNull();
    }
  }, 1000);

  it('brings the evening of day 47 through the save loader on another phone', async () => {
    expect(code).toMatch(/^MW2\.[A-Za-z0-9_-]+$/);
    expect(code.length).toBeLessThanOrEqual(600);
    const game = fromCode(code);
    expect(game).toEqual(rich);
    storage();
    vi.stubGlobal('location', { search: '' });
    vi.resetModules();
    expect((await import('../src/game/save')).replaceGame(game!)).toBe(true);
    vi.resetModules();
    const robot = new Robot((await import('../src/game/save')).loadProgress());
    expect(robot.now).toMatchObject({ day: 47, coins: rich.coins, screen: 'dayEnd', stars: 3 });
  });

  it('goes on in the middle of a day, with the same guests, tables, bowl and coins', () => {
    const lengths: number[] = [];
    const upgrades = Object.fromEntries(Object.keys(rich.upgrades).map((id) => [id, 1]));
    for (const day of [1, 2, 7, 18, 26, 33, 41, 48, 56]) for (const enough of [1, 4]) {
      const best = Object.fromEntries(Array.from({ length: day - 1 }, (_, i) => [i + 1, 3]));
      const robot = new Robot({ day, best, coins: 70, evening: false, told: day, upgrades, learned: MENU, friends: rich.friends } as unknown as Progress);
      robot.playDay(() => robot.now.served >= enough);
      robot.run.goHome(robot.ms);
      const kept = robot.run.progress;
      expect(kept.now, `day ${day}`).toBeDefined();
      const text = toCode(kept);
      lengths.push(text.length);
      const again = new Robot(fromCode(text) as unknown as Progress);
      again.run.openDay(day);
      const { served, earned, coins, guests, tables, bowl } = robot.now;
      expect(again.now, `day ${day}`).toMatchObject({ screen: 'service', day, served, earned, coins, tables });
      expect(again.now.guests.map(({ guest, table, stage }) => [guest, table, stage])).toEqual(guests.map(({ guest, table, stage }) => [guest, table, stage]));
      // A bowl that is just on its way to a table leaves a clean one behind.
      expect(again.now.bowl.foam).toBeCloseTo(bowl.phase === 'served' ? 0 : bowl.foam, 2);
      // And the day can be played to its end.
      again.playDay();
      expect(again.now.screen, `day ${day}`).not.toBe('service');
    }
    expect(Math.max(...lengths)).toBeLessThan(16_000);
  });

  it('starts the day again when a running day in a copy cannot be read', () => {
    const base = { day: 2, best: { 1: 3 }, coins: 70, evening: false, told: 2, upgrades: { tyres: 1 }, learned: MENU };
    expect(fromCode(toCode({ ...base, now: { earned: '45' } }))).toBeNull();
    const strange = fromCode(toCode({ ...base, now: { plan: 'another day', earned: 9, guests: [], tables: [] } }));
    expect(new Robot(strange as unknown as Progress).now).toMatchObject({ day: 2, served: 0, earned: 0, coins: 70 });
    expect(fromCode(toCode({ ...base, now: { earned: -10, guests: [], tables: [] } }))).toBeNull();
    // Half of a day that cannot go on must leave nothing behind.
    const fresh = new Robot(base as unknown as Progress);
    fresh.wait(6);
    for (const spoil of [
      (now: any) => { now.waiter.job = 'go'; now.waiter.carrying = []; },
      (now: any) => { now.waiter.job = 'take'; now.waiter.rail = []; },
      (now: any) => { now.tables[0] = null; },
      (now: any) => { now.twins = null; },
      (now: any) => { now.numbers.visits = 92; now.numbers.state = null; now.bowl = { dabs: null }; },
    ]) {
      const robot = new Robot(base as unknown as Progress);
      robot.playDay(() => robot.now.earned > 0);
      const kept = JSON.parse(JSON.stringify(robot.run.progress));
      spoil(kept.now);
      const again = new Robot(fromCode(toCode(kept)) as unknown as Progress);
      again.wait(6);
      expect(again.run.resumed).toBe(false);
      expect(again.now).toMatchObject({ served: 0, earned: 0, coins: 70 });
      expect(again.now.guests.map(({ id }) => id)).toEqual(fresh.now.guests.map(({ id }) => id));
    }
  });

  it('never takes the whisk from a running day', () => {
    const robot = new Robot({ day: 2, best: { 1: 3 }, coins: 70, evening: false, told: 2, upgrades: { tyres: 1, whisk: 2 }, learned: MENU } as unknown as Progress);
    robot.playDay(() => robot.now.earned > 0);
    const kept = JSON.parse(JSON.stringify(robot.run.progress));
    if (!kept.now.bowl) kept.now.bowl = { phase: 'empty', powder: 0, water: 0, foam: 0, foamStage: 0, taps: 0, dabs: [] };
    kept.now.bowl.whiskLevel = 7;
    expect(new Robot(fromCode(toCode(kept)) as unknown as Progress).now.bowl.whiskLevel).toBe(2);
  });

  it('keeps every number of a running day exactly, so no drink or drawing changes', () => {
    const now = { earned: 3, guests: [], tables: [], bowl: { milk: 0.29975, drawn: 0.08333333333333333 } };
    expect(fromCode(toCode({ day: 2, best: {}, coins: 1, upgrades: {}, now }))).toMatchObject({ now });
  });

  it('forgives spaces, quotes, line breaks and keeps words in any language', () => {
    const save = { ...rich, words: 'お茶 🍵' };
    const letters = toCode(save);
    expect(fromCode(`“${letters.slice(0, 2)} \n\t"${letters.slice(2, 17)}'\r\n${letters.slice(17)}”`)).toEqual(save);
  });

  it('finds the code between other words, in lines, and after a phone or a chat app has touched it', () => {
    const dashed = code;
    expect(dashed).toContain('-');
    const saved = fromCode(dashed);
    expect(saved).not.toBeNull();
    const lines = (size: number) => dashed.match(new RegExp(`.{1,${size}}`, 'g'))!;
    const ways: Record<string, string> = {
      file: `Open this file in Matcha Whiskers to load your game.\n${dashed}\n`,
      chat: `[30/12, 9:14] Me: here is my game ${dashed} have fun!`,
      dot: `My code is ${dashed}.`,
      lines: lines(76).join('\r\n') + '\r\nSent from my phone',
      mail: 'Hello\n> ' + lines(60).join('\n> ') + '\n\nBye',
      unseen: '\ufeff' + lines(40).join('\u200b') + '\u2069',
      stars: `*${dashed}*`,
      long: dashed.replaceAll('-', '—'),
      short: dashed.replaceAll('-', '–'),
      broken: `MW2.abc ${dashed}`,
      twice: `${dashed}\n${dashed}`,
    };
    for (const [way, text] of Object.entries(ways)) expect(fromCode(text), way).toEqual(saved);
    expect(fromCode(`Mon: ${toCode({ ...rich, day: 5 })}\nTue: ${toCode({ ...rich, day: 20 })}`)).toMatchObject({ day: 20 });
  });

  it('refuses a missing, substituted or swapped letter, a cut end and a changed checksum', () => {
    const cut = code.slice(0, 12);
    const other = code[12] === 'A' ? 'B' : 'A';
    const changed = [cut + code.slice(13), cut + other + code.slice(13), code.slice(0, 4) + code[5] + code[4] + code.slice(6),
      code.slice(0, -1), code.slice(0, -1) + (code.endsWith('1') ? '2' : '1')];
    for (const text of changed) expect(fromCode(text)).toBeNull();
  });

  it('refuses empty, foreign, oversized and ill-shaped saves', () => {
    for (const text of ['', 'another game', code.replace('MW2', 'Tea'), 'MW1.' + 'a'.repeat(250_000),
      toCode({ day: 2, extra: 'a'.repeat(155_000) }), toCode({}), toCode({ day: '47' }), toCode({ day: Infinity }), toCode([])]) {
      expect(fromCode(text)).toBeNull();
    }
  });
});

describe('three switches', () => {
  it('remembers each choice separately while sound is off', () => {
    storage();
    const mute = new MuteSwitch();
    expect(mute).toMatchObject({ muted: false, music: true, shake: true });
    mute.toggle();
    mute.turn('music');
    const again = new MuteSwitch();
    expect(again).toMatchObject({ muted: true, music: false, shake: true });
    again.turn('shake');
    again.toggle();
    expect(new MuteSwitch()).toMatchObject({ muted: false, music: false, shake: false });
  });

  it('works for this visit when the browser refuses reads and writes', () => {
    const refuse = () => { throw new Error('private'); };
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
    const mute = new MuteSwitch();
    mute.toggle();
    mute.turn('music');
    mute.turn('shake');
    expect(mute).toMatchObject({ muted: true, music: false, shake: false });
    expect(new MuteSwitch()).toMatchObject({ muted: false, music: true, shake: true });
  });

  it('vibrates only with both vibration and sound on', () => {
    storage();
    const { bus } = new Robot();
    const mute = new MuteSwitch();
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', { vibrate });
    const presenter = new VibrationPresenter(bus, mute);
    const pulse = () => bus.emit('foamStage', { stage: 3 });
    pulse();
    mute.turn('shake');
    pulse();
    mute.toggle();
    mute.turn('shake');
    pulse();
    expect(vibrate).toHaveBeenCalledTimes(1);
    mute.toggle();
    pulse();
    expect(vibrate).toHaveBeenCalledTimes(2);
    vi.stubGlobal('navigator', {});
    pulse();
    presenter.destroy();
  });

  it('fades the tune and its echo together, leaving the master alone', () => {
    const node = () => ({
      gain: { value: 1, setTargetAtTime: vi.fn() }, delayTime: { value: 0 }, frequency: { value: 0 },
      connect: vi.fn((next: unknown) => next),
    });
    const gains: ReturnType<typeof node>[] = [];
    const context = { currentTime: 3, createDelay: node, createBiquadFilter: node, createGain: () => {
      const gain = node();
      gains.push(gain);
      return gain;
    } };
    const master = node();
    const player = new MusicPlayer(context as unknown as BaseAudioContext, master as unknown as AudioNode);
    player.listen(false);
    player.listen(false);
    context.currentTime++;
    player.listen(true);
    const volume = gains.find(({ connect }) => connect.mock.calls.some(([to]) => to === master))!;
    expect(gains.filter(({ connect }) => connect.mock.calls.some(([to]) => to === volume))).toHaveLength(2);
    expect(volume.gain.setTargetAtTime.mock.calls).toEqual([[0, 3, TUNING.board.musicLag], [1, 4, TUNING.board.musicLag]]);
    expect(master.gain.setTargetAtTime).not.toHaveBeenCalled();
  });

  it('follows the switch at home, with the hills and birds but no work, party or steps', () => {
    storage();
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', new EventTarget());
    const { bus, now } = new Robot();
    const mute = new MuteSwitch();
    const speaker = new SoundPresenter(bus, mute);
    const music = { listen: vi.fn(), update: vi.fn() };
    const air = { setTargetAtTime: vi.fn() };
    const context = { state: 'running', currentTime: 1, close: async () => {} };
    Object.assign(speaker, { voices: { context, music, place: { gain: air }, placeTone: { frequency: air } } });
    const home = { ...now, home: true, screen: 'service', stop: 'tokyo', party: 1,
      waiter: { ...now.waiter, walking: true }, bowl: { ...now.bowl, whisking: true } } as const;
    mute.turn('music');
    speaker.follow(home, 1000);
    expect(music.listen).toHaveBeenLastCalledWith(false);
    expect(music.update).toHaveBeenLastCalledWith('hills', false, false);
    expect(air.setTargetAtTime.mock.calls[0]![0]).toBeGreaterThan(0);
    mute.turn('music');
    speaker.follow(home, 1000);
    expect(music.listen).toHaveBeenLastCalledWith(true);
    speaker.destroy();
  });
});

const apart = (a: Box, b: Box) => 2 * Math.abs(a.x - b.x) >= a.w + b.w || 2 * Math.abs(a.y - b.y) >= a.h + b.h;
const inside = (a: Box, b: Box) => 2 * Math.abs(a.x - b.x) + a.w <= b.w && 2 * Math.abs(a.y - b.y) + a.h <= b.h;

describe('the pages', () => {
  const sheet = { x: 0, y: 0, ...PAGE };
  const corner = { x: (PAGE.w - PAGE_CORNER.w) / 2, y: (PAGE_CORNER.h - PAGE.h) / 2, ...PAGE_CORNER };
  const board = [BACK, ...ARROWS, ...Array.from({ length: LEAF }, (_, i) => collectPlace(i))];
  const settings = [BACK, ...ROWS, ...ACTIONS];
  it.each([[568, 320], [852, 393], [1180, 820]])('keeps every finger clear on %d by %d', (width, height) => {
    const layout = computeLayout(width, height, { left: 0, right: 0, top: 0, bottom: 0 }, 2);
    const { x, y, scale } = pagePlace(layout);
    for (const buttons of [board, settings, [BACK, ...ANSWERS]]) {
      const areas = buttons.map((box) => ({ ...box, w: Math.max(box.w, 44 / scale), h: Math.max(box.h, 44 / scale) }));
      for (const [i, area] of areas.entries()) {
        expect(inside(area, sheet)).toBe(true);
        expect(apart(area, corner)).toBe(true);
        const real = { x: x + area.x * scale, y: y + area.y * scale, w: area.w * scale, h: area.h * scale };
        expect(apart(real, layout.mute)).toBe(true);
        expect(Math.min(real.w, real.h)).toBeGreaterThanOrEqual(44);
        for (const other of areas.slice(i + 1)) expect(apart(area, other)).toBe(true);
        for (const dx of [-22, 22]) for (const dy of [-22, 22]) {
          expect(onButton(buttons[i]!, area.x + dx / scale, area.y + dy / scale, scale)).toBe(true);
        }
      }
    }
  });

  it('gives every task two lines above its count and beside its picture and reward', () => {
    expect(LEAF).toBe(6);
    const cards = Array.from({ length: LEAF }, (_, i) => cardPlace(i));
    for (const [i, card] of cards.entries()) {
      expect(inside(card, sheet) && apart(card, corner)).toBe(true);
      for (const other of cards.slice(i + 1)) expect(apart(card, other)).toBe(true);
    }
    const words = { ...WORDS, x: WORDS.x + WORDS.w / 2, h: WORDS.lines * WORDS.size * 1.2 };
    expect(WORDS.size).toBeGreaterThanOrEqual(12);
    expect(inside(words, { ...CARD, x: 0, y: 0 })).toBe(true);
    for (const other of [BAR, COLLECT, ICON]) expect(apart(words, other)).toBe(true);
    // Same generous width per letter as the shop.
    const room = Math.floor(WORDS.w / (WORDS.size * 0.56));
    for (const { text } of TASKS) {
      let lines = 1;
      let used = 0;
      for (const word of text.split(' ')) {
        expect(word.length).toBeLessThanOrEqual(room);
        if (used + word.length > room) {
          lines++;
          used = 0;
        }
        used += word.length + 1;
      }
      expect(lines, text).toBeLessThanOrEqual(WORDS.lines);
    }
  });

  it('sorts by share finished, holds that order through a reward and sorts anew next time', () => {
    const tasks = [
      { id: 'taken', have: 4, count: 4, got: true }, { id: 'half', have: 10, count: 20, got: false },
      { id: 'ready', have: 5, count: 5, got: false }, { id: 'near', have: 4, count: 5, got: false },
    ];
    const order = orderOf(tasks);
    tasks[2]!.got = true;
    expect(order).toEqual(['ready', 'near', 'half', 'taken']);
    expect(orderOf(tasks)).toEqual(['near', 'half', 'taken', 'ready']);
  });
});
