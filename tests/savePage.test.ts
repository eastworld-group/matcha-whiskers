import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Box, computeLayout, PAGE, pagePlace } from '../src/config/layout';
import { askCode, askRestore, openFile, readFile, saveFile, showCode } from '../src/game/codePage';
import { DayScene } from '../src/game/DayScene';
import { fromCode, toCode } from '../src/game/saveCode';
import { CHAPTER_DAYS, copyDue } from '../src/view/homeLayout';
import { BACK } from '../src/view/pageLayout';
import { buttonsFor, ROWS } from '../src/view/pauseLayout';
import { SAVE_LINK } from '../src/view/PauseView';
import { BUTTONS, CARDS, FOOT, HEADING, PLACE, RESTORE, STATUS } from '../src/view/saveLayout';
import { SaveView } from '../src/view/SaveView';
import { ACTIONS, ANSWERS } from '../src/view/settingsLayout';
import { Robot } from './robot';

vi.mock('phaser', () => ({ Scene: class {} }));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const key = 'matcha-whiskers-progress-2';
const phone = { day: 3, stop: 'tokyo', coins: 40, record: { 1: 2, 2: 3 } } as const;
const game = { day: 27, coins: 900, best: Object.fromEntries(Array.from({ length: 19 }, (_, i) => [i + 1, 3])) };
const code = toCode(game);
function storage() {
  const db = new Map<string, string>();
  vi.stubGlobal('location', { search: '' });
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => db.get(k) ?? null,
    setItem: (k: string, value: string) => db.set(k, value),
    removeItem: (k: string) => db.delete(k),
  });
  return db;
}
async function reload() {
  vi.resetModules();
  return import('../src/game/save');
}

describe('the copy kept on this phone', () => {
  it('waits for day seven, then only lights up for newly finished chapters', () => {
    expect(copyDue({})).toBe(false);
    expect(copyDue({ 6: 2 })).toBe(false);
    expect(copyDue({ 7: 1 })).toBe(true);
    expect(copyDue({ 7: 1 }, 6)).toBe(false);
    for (const days of CHAPTER_DAYS.slice(1)) {
      const end = days.at(-1);
      if (!end) continue;
      expect(copyDue({ [end - 1]: 3 }, end - 2)).toBe(false);
      expect(copyDue({ [end]: 1 }, end - 1)).toBe(true);
      expect(copyDue({ [end]: 3 }, end)).toBe(false);
    }
  });

  it('keeps the copy day apart from progress, including during replays', async () => {
    const db = storage();
    const tab = await reload();
    const progress = { ...new Robot().run.progress, day: 3, best: { 12: 2 }, coins: 99 };
    const original = structuredClone(progress);
    tab.saveProgress(progress);
    const before = db.get(key);
    const text = toCode(tab.portableGame(progress));
    tab.rememberCopy(progress.day, progress.best);
    expect(progress).toEqual(original);
    expect(db.get(key)).toBe(before);
    expect(fromCode(text)).toEqual({ ...progress, road: 56, tale: 2 });
    const again = await reload();
    expect(again.lastCopy()).toEqual({ day: 3, through: 12 });
    expect(copyDue(progress.best, again.lastCopy()?.through)).toBe(false);
    again.rememberCopy(4, progress.best);
    expect(again.replaceGame(game)).toBe(true);
    expect((await reload()).lastCopy()).toBeUndefined();
    (await reload()).rememberCopy(game.day, game.best);
  });

  it('can swap back twice after a replacement or starting over, including the running day', async () => {
    storage();
    const tab = await reload();
    const robot = new Robot();
    robot.playDay(() => robot.now.served === 1);
    const running = robot.run.progress;
    expect(running.now).toBeDefined();
    tab.saveProgress(running);
    expect(tab.previousGame()).toBeUndefined();
    expect(tab.replaceGame(game)).toBe(true);
    const loaded = await reload();
    expect(loaded.previousGame()).toMatchObject(running);
    expect(loaded.replaceGame(loaded.previousGame())).toBe(true);
    const back = await reload();
    expect(back.loadProgress()).toMatchObject(running);
    expect(back.previousGame()).toMatchObject(game);
    expect(back.replaceGame(back.previousGame())).toBe(true);
    const undone = await reload();
    expect(undone.keptGame()).toMatchObject(game);
    expect(undone.replaceGame()).toBe(true);
    const reset = await reload();
    expect(reset.loadProgress()?.day).toBe(1);
    expect(reset.previousGame()).toMatchObject(game);
    expect(reset.replaceGame(reset.previousGame())).toBe(true);
    expect((await reload()).keptGame()).toMatchObject(game);
  });

  it('moves the days of a game from an early version once, and never again', async () => {
    const db = storage();
    // Kyoto's storm was day 20 before Nara was on the road. It is day 27 now.
    const early = { day: 20, coins: 5, best: { 19: 3 }, upgrades: { cake: 1, stove: 1, berry: 1, iron: 1, honey: 1, ube: 1, sieve: 0 }, gold: [], garden: [], told: 20, road: 28, tale: 2 };
    db.set(key, JSON.stringify(early));
    expect((await reload()).replaceGame(game)).toBe(true);
    const tab = await reload();
    expect(tab.previousGame()).toMatchObject({ day: 27, best: { 26: 3 }, told: 27, upgrades: { kiku: 1 } });
    expect(tab.replaceGame(tab.previousGame())).toBe(true);
    expect((await reload()).loadProgress()).toMatchObject({ day: 27, coins: 5, best: { 26: 3 }, told: 27 });
  });

  it('does not offer a game from before that only breaks when its days move', async () => {
    const db = storage();
    db.set(key, JSON.stringify(game));
    db.set(key + '-before', JSON.stringify({ day: 19, coins: 100, best: {}, upgrades: { cake: 1, stove: 1, berry: 1, iron: 1, ube: 0, sieve: 0 }, told: 19, road: 28, tale: 2, now: { earned: '45' } }));
    expect((await reload()).previousGame()).toBeUndefined();
  });

  it('keeps both games if the second write of a swap runs out of space', async () => {
    const db = storage();
    db.set(key, JSON.stringify(game));
    db.set(key + '-before', JSON.stringify(phone));
    const tab = await reload();
    vi.spyOn(localStorage, 'setItem').mockImplementation((k, v) => {
      if (k === key) throw new Error('full');
      db.set(k, v);
    });
    expect(tab.replaceGame(tab.previousGame())).toBe(false);
    expect(tab.keptGame()).toEqual(game);
    expect(tab.previousGame()).toMatchObject(phone);
  });

  it('can still copy when storage is blocked', async () => {
    const refuse = () => { throw Error('blocked'); };
    vi.stubGlobal('location', { search: '' });
    vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
    vi.stubGlobal('navigator', { get storage() { return refuse(); } });
    const tab = await reload();
    expect(tab.lastCopy()).toBeUndefined();
    expect(tab.previousGame()).toBeUndefined();
    tab.rememberCopy(game.day, game.best);
    expect(tab.lastCopy()?.day).toBe(game.day);
    expect(tab.replaceGame(game)).toBe(false);
  });
});

const apart = (a: Box, b: Box) => 2 * Math.abs(a.x - b.x) >= a.w + b.w || 2 * Math.abs(a.y - b.y) >= a.h + b.h;
it.each([[568, 320], [852, 393], [1180, 820]])('fits the save cards and pause link at %i × %i', (w, h) => {
  const layout = computeLayout(w, h, { top: 0, right: 0, left: 0, bottom: 0 }, 2);
  const { x, y, scale } = pagePlace(layout);
  for (const line of [PLACE, STATUS, HEADING, FOOT, ...BUTTONS]) expect(line.size * scale).toBeGreaterThanOrEqual(13);
  const back = { ...BACK, h: Math.max(BACK.h, 44 / scale) };
  const pause = [SAVE_LINK, ...ROWS, ...buttonsFor({ screen: 'service', tasting: null })];
  for (const group of [[back, ...BUTTONS], pause]) for (const [i, a] of group.entries()) {
    expect(Math.min(a.w, a.h) * scale).toBeGreaterThanOrEqual(44);
    expect(Math.abs(a.x) + a.w / 2).toBeLessThanOrEqual(PAGE.w / 2);
    expect(Math.abs(a.y) + a.h / 2).toBeLessThanOrEqual(PAGE.h / 2);
    expect(apart(layout.mute, { x: x + a.x * scale, y: y + a.y * scale, w: a.w * scale, h: a.h * scale })).toBe(true);
    for (const b of group.slice(i + 1)) expect(apart(a, b)).toBe(true);
  }
  expect(apart(CARDS[0], CARDS[1])).toBe(true);
  for (const button of BUTTONS) {
    const card = CARDS.find((c) => c.x === button.x)!;
    expect(button.w).toBeLessThanOrEqual(card.w);
    expect(Math.abs(button.y - card.y) + button.h / 2).toBeLessThanOrEqual(card.h / 2);
    expect(button.y - button.h / 2).toBeGreaterThan(HEADING.y + HEADING.size * 0.6);
  }
  expect(ACTIONS.map(({ word }) => word)).toEqual(['Save & load', 'Start over']);
  expect(ANSWERS.some(({ name }) => name === 'set-code')).toBe(true);
  expect(apart(ACTIONS[1], ANSWERS[2])).toBe(true);

  // Exercise the real Page coordinate conversion and the conditional restore target.
  const buttons = BUTTONS.map((place) => ({
    place, body: { visible: true, setVisible(on: boolean) { this.visible = on; } },
  }));
  const last = { setText: vi.fn() };
  const view: SaveView = Object.assign(Object.create(SaveView.prototype), {
    centreX: x, centreY: y, scale, shown: 1, buttons, last,
    hint: { setVisible: vi.fn() }, status: { setText: vi.fn() }, place: { setText: vi.fn() },
  });
  const tap = (at: Box) => view.buttonAt(x + at.x * scale, y + at.y * scale);
  const day = new Robot().now;
  view.showGame(day, undefined, false, false);
  expect(last.setText).toHaveBeenLastCalledWith('No copy yet');
  expect(tap(RESTORE)).toBeNull();
  view.showGame(day, 25, true, false);
  expect(last.setText).toHaveBeenLastCalledWith('Last copy: day 25');
  for (const button of BUTTONS) expect(tap(button)).toBe(button.name);
  expect(tap(BACK)).toBe('page-close');
});

/** Only the browser controls used by the card. append moves an existing button to the end. */
class Control {
  children: Control[] = [];
  textContent = '';
  className = '';
  value = '';
  hidden = false;
  isConnected = true;
  files: File[] = [];
  onclick?: () => void | Promise<void>;
  oninput?: () => void;
  onchange?: () => Promise<void>;
  oncancel?: () => void;
  click = vi.fn();
  focus = vi.fn();
  select = vi.fn();
  setSelectionRange = vi.fn();
  setAttribute = vi.fn();
  remove() { this.isConnected = false; }
  append(...items: Control[]) {
    this.children = this.children.filter((one) => !items.includes(one)).concat(items);
  }
}

function browser() {
  const frame = new Control();
  const all = new Map<string, Control>();
  vi.stubGlobal('document', {
    getElementById: () => frame,
    createElement: (tag: string) => {
      const element = new Control();
      all.set(tag, element);
      return element;
    },
  });
  vi.stubGlobal('history', { pushState: vi.fn(), back: vi.fn() });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', {});
  return {
    all, frame,
    get field() { return all.get('textarea')!; },
    get actions() { return all.get('section')!.children.at(-1)!.children; },
    get message() { return all.get('section')!.children[1]!.children[1]!.textContent; },
    get input() { return all.get('input')!; },
  };
}

describe('the phone card', () => {
  it('starts copying in the tap and records the copy only on success', async () => {
    const ui = browser();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const copied = vi.fn();
    showCode(code, copied);
    expect(writeText).toHaveBeenCalledWith(code);
    expect(copied).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(copied).toHaveBeenCalledOnce();
    expect(ui.message).toBe('Copied! Now paste it in your notes or send it to yourself.');
    ui.actions[0]!.onclick!();
    expect(history.back).toHaveBeenCalledOnce();
  });

  it('selects a blocked copy and offers manual paste when clipboard permission is refused', async () => {
    const ui = browser();
    const refuse = async () => { throw Error('blocked'); };
    vi.stubGlobal('navigator', { clipboard: { writeText: refuse, readText: refuse } });
    const copied = vi.fn();
    showCode(code, copied);
    await Promise.resolve();
    expect(ui.field.setSelectionRange).toHaveBeenCalledWith(0, code.length);
    expect(ui.message).toContain('choose Copy');
    expect(copied).not.toHaveBeenCalled();
    ui.actions[0]!.onclick!();
    const result = askCode(phone);
    const paste = ui.actions[1]!;
    expect(ui.field.value).toBe('');
    await paste.onclick!();
    expect(ui.field.focus).toHaveBeenCalled();
    expect(ui.message).toContain('Hold');
    ui.field.value = code.slice(0, -1);
    ui.field.oninput!();
    await paste.onclick!();
    expect(ui.field.hidden).toBe(false);
    ui.field.value = code;
    ui.field.oninput!();
    await paste.onclick!();
    expect(ui.message).toContain('On this phone: Tokyo · Day 3 · 40 coins · 5 stars');
    expect(ui.message).toContain('This copy: Osaka · Day 27 · 900 coins · 57 stars');
    expect(ui.actions.map((one) => one.textContent)).toEqual(['Yes, load it', 'No, go back']);
    ui.actions[1]!.onclick!();
    expect(await result).toBeNull();
  });

  it('only returns the pasted game after Yes, and phone Back cancels a restore', async () => {
    const ui = browser();
    vi.stubGlobal('navigator', { clipboard: { readText: async () => code } });
    const result = askCode(phone);
    await ui.actions[1]!.onclick!();
    expect(ui.actions[1]!.focus).toHaveBeenCalled();
    ui.actions[0]!.onclick!();
    expect(await result).toEqual(game);
    const restore = askRestore(phone, { ...game, now: { earned: 22 } });
    expect(ui.message).toContain('Before: Osaka');
    expect(ui.message).toContain('922 coins');
    window.dispatchEvent(new Event('popstate'));
    expect(await restore).toBeNull();
    expect(history.back).toHaveBeenCalledOnce();
  });

  it('shares a text file from the tap, accepts it through the picker and asks the same question', async () => {
    const ui = browser();
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { canShare: () => true, share });
    const saved = saveFile(code, 27);
    expect(share).toHaveBeenCalledOnce();
    const file: File = share.mock.calls[0]![0].files[0];
    expect(file.name).toBe('matcha-whiskers-day-27.txt');
    expect((await file.text()).trim().split('\n')).toEqual([expect.stringContaining('Matcha Whiskers'), code]);
    expect(await saved).toBe(true);
    const result = openFile(phone);
    expect(ui.input.click).toHaveBeenCalledOnce();
    ui.input.files = [file];
    await ui.input.onchange!();
    expect(ui.message).toContain('This copy: Osaka · Day 27 · 900 coins · 57 stars');
    ui.actions[0]!.onclick!();
    expect(await result).toEqual(game);
  });

  it('downloads a Blob when sharing is unavailable and never reads a file over 200 KB', async () => {
    const ui = browser();
    const url = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    expect(await saveFile(code, 27)).toBe(true);
    expect(url.mock.calls[0]![0]).toBeInstanceOf(Blob);
    expect(ui.all.get('a')?.click).toHaveBeenCalledOnce();
    const big = new File([' '.repeat(200_001)], 'large.txt');
    const read = vi.spyOn(big, 'text');
    expect(await readFile(big)).toBeNull();
    expect(read).not.toHaveBeenCalled();
    expect(await readFile(new File(['hello'], 'wrong.txt'))).toBeNull();
  });

  it('silently cancels a share or picker without a download or question', async () => {
    const ui = browser();
    const share = vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError'));
    vi.stubGlobal('navigator', { canShare: () => true, share });
    expect(await saveFile(code, 27)).toBe(false);
    expect(ui.all.has('a')).toBe(false);
    const result = openFile(phone);
    ui.input.oncancel!();
    expect(await result).toBeNull();
    expect(ui.frame.children).toHaveLength(0);
  });

  it('uses a real button for a picker outside an active gesture', async () => {
    const ui = browser();
    vi.stubGlobal('navigator', { userActivation: { isActive: false } });
    const result = openFile(phone);
    expect(ui.input.click).not.toHaveBeenCalled();
    ui.actions[1]!.onclick!();
    expect(ui.input.click).toHaveBeenCalledOnce();
    ui.input.oncancel!();
    expect(await result).toBeNull();
  });

  it('waits for a fresh tap to share if the browser has lost activation', async () => {
    const ui = browser();
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { userActivation: { isActive: false }, canShare: () => true, share });
    const result = saveFile(code, game.day);
    expect(share).not.toHaveBeenCalled();
    await ui.actions[1]!.onclick!();
    expect(share).toHaveBeenCalledOnce();
    expect(await result).toBe(true);
  });

  it('opens from home, settings and pause, and copying leaves the stored game byte for byte alone', async () => {
    const db = storage();
    const ui = browser();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const robot = new Robot();
    const savePage = { showGame: vi.fn(), tellCopy: vi.fn(), close: vi.fn(), visible: true };
    const home = { copied: vi.fn() };
    const scene: DayScene = Object.assign(Object.create(DayScene.prototype), {
      day: robot.run, speaker: { button: vi.fn() }, savePage, home,
    });
    const original = JSON.stringify({ ...robot.run.progress, saves: 11, by: 'here' });
    db.set(key, original);
    scene.buttonTapped('home-save', 1);
    scene.buttonTapped('page-close', 2);
    expect(savePage.close).toHaveBeenCalledOnce();
    scene.buttonTapped('set-save', 3);
    robot.run.pause(4);
    scene.buttonTapped('set-save', 5);
    expect(savePage.showGame).toHaveBeenCalledTimes(3);
    scene.buttonTapped('set-code', 6);
    await Promise.resolve();
    expect(ui.field.value).toBe(writeText.mock.calls[0]![0]);
    expect(savePage.tellCopy).toHaveBeenCalledWith(1);
    expect(home.copied).toHaveBeenCalledOnce();
    expect(db.get(key)).toBe(original);
  });
});
