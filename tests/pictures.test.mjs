import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ART, isTalking } from '../src/config/art';
import { DAYS } from '../src/config/content';
import { TASKS } from '../src/config/tasks';
import { EventBus } from '../src/shared/events';
import { DayRun } from '../src/logic/DayRun';
import { fileOf, loadPictures, PICTURE_FILES } from '../src/view/pictures';
import { picturesFor, scenesFor } from '../src/view/StoryView';

const painted = readdirSync('assets/game').filter((file) => file.endsWith('.png')).map((file) => file.slice(0, -4));

it('has a painting for every name in the game', () => {
  for (const name of Object.keys(ART)) expect(painted, name).toContain(name);
});

it('loads copies that were made from the paintings of today', () => {
  const index = JSON.parse(readFileSync('assets/web/index.json', 'utf8'));
  for (const name of painted) {
    const now = createHash('sha1').update(readFileSync(`assets/game/${name}.png`)).digest('hex');
    expect(index[name], `${name} has changed: run python3 tools/web-pictures.py`).toBe(now);
    expect(existsSync(`assets/web/${name}.webp`), name).toBe(true);
  }
});

it('measures unique blocking WebPs for a fresh game and saved mornings, keeping all files offline', () => {
  const bytes = new Map();
  // Vite emits identical pictures (usucha and bowl-2) under one hashed URL.
  const size = (names) => {
    const files = new Map();
    for (const name of names) {
      if (!bytes.has(name)) {
        const data = readFileSync(`assets/web/${name}.webp`);
        bytes.set(name, [createHash('sha256').update(data).digest('hex'), data.length]);
      }
      files.set(...bytes.get(name));
    }
    return [...files.values()].reduce((a, b) => a + b, 0);
  };
  const face = (name) => isTalking(name) && !/^(grandma|chasen)-/.test(name);
  const old = Object.keys(ART).filter((name) => !face(name) && !/^(story|intro|bg|wide)-/.test(name)
    && (!/^(garden|rest|house)-/.test(name) || TASKS.some(({ icon }) => icon === name)));
  const offline = new Set(PICTURE_FILES);
  for (const name of Object.keys(ART)) expect(offline.has(fileOf(name)), name).toBe(true);
  for (const day of [1, 7, 29, 56]) {
    const best = Object.fromEntries(DAYS.filter((one) => one.day < day).map((one) => [one.day, 1]));
    const upgrades = Object.fromEntries(DAYS.filter((one) => one.day <= day && one.needs).map((one) => [one.needs, 1]));
    const { snapshot } = new DayRun(new EventBus(), DAYS, day === 1 ? undefined : { day, best, upgrades, coins: 0, evening: false });
    expect(snapshot.day).toBe(day);
    const before = size([...old, ...[...scenesFor(day)].filter((name) => !face(name))]);
    const queued = [];
    loadPictures({ load: { image: (name) => queued.push(name) } }, picturesFor(day, snapshot));
    const after = size(queued);
    console.log(`Day ${day}: ${before} -> ${after} blocking bytes`);
    expect(after).toBeLessThan(before);
    if (day === 1) expect(after).toBeLessThan(5_600_000);
  }
});
