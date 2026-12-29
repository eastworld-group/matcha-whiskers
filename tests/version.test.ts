import { expect, it } from 'vitest';
import { version } from '../package.json';
import { VERSION, VERSION_LINE } from '../src/config/version';

it('shows the number of this very version and its date', () => {
  expect(VERSION).toBe(version);
  expect(VERSION_LINE).toMatch(/^Version \d+\.\d+\.\d+ · \d{1,2} [A-Z][a-z]+ \d{4}$/);
});
