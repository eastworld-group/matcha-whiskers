import { afterEach, expect, it, vi } from 'vitest';
import { MuteSwitch } from '../src/audio/MuteSwitch';
import { SoundPresenter } from '../src/audio/SoundPresenter';
import { MENU, Robot } from './robot';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function listen(robot: Robot, beforeVoices?: () => void) {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', new EventTarget());
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  const speaker = new SoundPresenter(robot.bus, new MuteSwitch());
  beforeVoices?.();
  const node = () => ({
    gain: { setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn(), setValueAtTime: vi.fn() },
    frequency: { setTargetAtTime: vi.fn() },
  });
  const voices = {
    context: { state: 'running', currentTime: 1, close: async () => {} },
    master: node(), stroke: node(), milk: node(), pour: node(), swish: node(),
    pourTone: node(), swishTone: node(), swishTop: node(), place: node(), placeTone: node(),
    music: { listen() {}, update() {} },
  };
  Object.assign(speaker, { voices });
  const frame = () => {
    speaker.update(robot.now.bowl, 40);
    speaker.follow(robot.now, 40);
    return voices.pour.gain.setTargetAtTime.mock.calls.at(-1)![0];
  };
  return { speaker, voices, frame };
}

it.each(['pause', 'home'])('silences every held sound before the next frame on %s', page => {
  const r = new Robot();
  while (r.now.screen === 'story') r.run.tellMore();
  expect(r.now.tasting).toBe('make');
  for (let i = 0; i < 3; i++) {
    r.run.pressStation('sifter', r.ms);
    r.run.release(r.ms);
    r.wait(0.2);
  }
  const { speaker, voices, frame } = listen(r);
  expect(r.run.pressStation('kettle', r.ms)).toBe(true);
  r.wait(0.25);
  expect(frame()).toBeGreaterThan(0);
  if (page === 'pause') r.run.pause(r.ms);
  else r.run.goHome(r.ms);
  for (const { gain } of [voices.stroke, voices.pour, voices.swish, voices.milk]) {
    expect(gain.cancelScheduledValues).toHaveBeenCalled();
    expect(gain.setValueAtTime).toHaveBeenLastCalledWith(0, voices.context.currentTime);
  }
  const water = r.now.bowl.water;
  r.wait(2);
  expect(frame()).toBe(0);
  if (page === 'pause') r.run.resumePlay();
  else r.run.goOn();
  frame();
  r.wait(0.3);
  expect(frame()).toBe(0);
  expect(r.now.bowl.water).toBe(water);
  r.run.pressStation('kettle', r.ms);
  r.wait(0.1);
  expect(r.now.bowl.water).toBeGreaterThan(water);
  expect(frame()).toBeGreaterThan(0);
  speaker.destroy();
});

it('waits for actual water after a helper held the kettle through a pause', () => {
  const r = new Robot({ day: 1, told: 1, evening: false, coins: 0, best: {}, upgrades: { soba: 1, sumi: 1 }, learned: MENU });
  const { speaker, frame } = listen(r, () => {
    for (let i = 0; i < 150 && !r.now.bowl.water; i++) r.wait(0.1);
  });
  expect(r.now.bowl.phase).toBe('pour');
  expect(r.now.bowl.water).toBeGreaterThan(0);
  expect(frame()).toBeGreaterThan(0);
  r.run.pause(r.ms);
  expect(frame()).toBe(0);
  r.run.goHome(r.ms);
  r.wait(1);
  expect(frame()).toBe(0);
  r.run.goOn();
  frame();
  expect(frame()).toBe(0);
  r.wait(0.1);
  expect(frame()).toBeGreaterThan(0);
  speaker.destroy();
});
