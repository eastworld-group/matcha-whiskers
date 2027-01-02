import { expect, it } from 'vitest';
import { SteadyWhisk } from '../src/logic/SteadyWhisk';
import { Player } from './helpers';

it('ignores a short touch, accepts tremor and yields to a hand stroke until lifted', () => {
  const hold = new SteadyWhisk();
  hold.start({ x: 0, y: 0 }, 500);
  expect(hold.stroke(810)).toBeNull();
  expect(hold.hand({ x: 0.02, y: -0.06 })).toBe(true);
  expect(hold.stroke(1300)).toBeTruthy();
  expect(hold.hand({ x: 0.3, y: -0.06 })).toBe(false);
  expect(hold.stroke(1800)).toBeNull();
});

it.each([20, 30, 60, 120])('lets a held bowl reach silky foam at %i frames per second', hz => {
  const p = new Player().toWhisk();
  const hold = new SteadyWhisk();
  const at = { x: 0, y: 0 };
  hold.start(at, p.ms);
  p.session.press(at, p.ms);
  for (let i = 0; i < 20 * hz && p.now.foamStage < 3; ++i) {
    p.ms += 1000 / hz;
    const stroke = hold.stroke(p.ms);
    if (stroke) p.session.move(stroke, p.ms);
    p.session.step(p.ms);
  }
  expect(p.now.foamStage).toBe(3);
  expect(p.events('splash')).toHaveLength(0);
  hold.stop();
  expect(hold.stroke(p.ms + 100)).toBeNull();
});
