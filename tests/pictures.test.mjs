import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ART } from '../src/config/art';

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
