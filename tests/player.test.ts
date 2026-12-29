import { describe, expect, it } from 'vitest';
import { MusicPlayer } from '../src/audio/MusicPlayer';
import type { TuneId } from '../src/config/music';

interface Fake { t: number; end: number; to: unknown; buffer?: { duration: number }; [key: string]: unknown }

/** A sound card that only takes notes. */
function studio() {
  const sources: Fake[] = [];
  const gains: Fake[] = [];
  const param = () => ({ value: 1, set: [] as number[], setTargetAtTime(this: { set: number[] }, value: number) { this.set.push(value); }, linearRampToValueAtTime() {}, setValueAtTime() {}, cancelScheduledValues() {} });
  const node = (list?: Fake[]) => () => {
    const made: Fake = {
      t: Infinity, end: Infinity, to: null, gain: param(), delayTime: param(), frequency: param(), offset: param(), playbackRate: { value: 1 }, onended: null,
      connect(to: Fake) { made.to ??= to; return to; }, disconnect() {},
      start(at: number) { made.t = at; }, stop(at = 0) { made.end = at; },
    };
    list?.push(made);
    return made;
  };
  const context = {
    currentTime: 0, createGain: node(gains), createBiquadFilter: node(), createDelay: node(), createConstantSource: node(), createBufferSource: node(sources),
    createBuffer: (_: number, length: number, rate: number) => ({ duration: length / rate, getChannelData: () => new Float32Array(length) }),
  };
  const player = new MusicPlayer(context as unknown as BaseAudioContext, node()() as unknown as AudioNode);
  const play = (seconds: number, tune: TuneId, feast = false) => {
    for (const end = context.currentTime + seconds; context.currentTime < end;) {
      context.currentTime += 1 / 60;
      player.update(tune, false, feast);
    }
  };
  return { context, sources, gains, play };
}

describe('the music player', () => {
  it('plays on without gaps, and never plans far ahead', () => {
    const { context, sources, play } = studio();
    play(90, 'hills');
    const times = sources.map(({ t }) => t).sort((a, b) => a - b);
    expect(Math.max(...times)).toBeLessThan(context.currentTime + 0.5);
    for (let i = 1; i < times.length; i++) expect(times[i]! - times[i - 1]!).toBeLessThan(1.6);
  });

  it('plays nothing of the old tune once another one begins', () => {
    const { context, sources, play } = studio();
    for (let i = 0; i < 40; i++) {
      play(2 + i * 0.05, i % 2 ? 'story' : 'tokyo');
      const now = context.currentTime;
      const waiting = sources.filter(({ t, end }) => t > now + 1 / 60 && end > t);
      sources.length = 0;
      play(1 / 60, i % 2 ? 'tokyo' : 'story');
      for (const source of waiting) expect(source.end).toBeLessThan(source.t);
    }
  });

  it('leaves out what was missed after a long pause', () => {
    const { context, sources, play } = studio();
    play(5, 'osaka', true);
    sources.length = 0;
    context.currentTime += 3600;
    play(1 / 60, 'osaka', true);
    expect(sources.length).toBeLessThan(20);
  });

  it('opens and closes the drums at once', () => {
    const { gains, play } = studio();
    play(3, 'osaka');
    // Made after the room: out, echo and its way back.
    const { set } = gains[3]!.gain as { set: number[] };
    play(1 / 60, 'osaka', true);
    play(1 / 60, 'osaka', false);
    expect(set).toEqual([1, 0]);
  });
});
