import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { GameEvents, GameSnapshot, Presenter } from '../shared/types';
import type { MuteSwitch } from './MuteSwitch';

const { sound } = TUNING;
/** Seconds between changes to the running sounds. Glides fill the gaps. */
const REFRESH = 0.03;
/** iOS only starts sound when the finger lifts, others already when it lands. */
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
/** Notes that sit well together in any order (C major pentatonic, in Hz). */
const NOTES = [523.25, 659.25, 783.99, 1046.5] as const;

/** The running sounds: one bed of noise shaped into swishes and a trickle. */
interface Voices {
  readonly context: AudioContext;
  readonly master: GainNode;
  readonly noise: AudioBuffer;
  readonly swishTone: BiquadFilterNode;
  readonly swishTop: BiquadFilterNode;
  readonly swish: GainNode;
  readonly stroke: GainNode;
  readonly pourTone: BiquadFilterNode;
  readonly pour: GainNode;
}

/** All sound, made in code. Nothing is created before the player's first touch. */
export class SoundPresenter implements Presenter {
  private voices: Voices | null = null;
  private readonly offs: (() => void)[];
  private pouring = false;
  private foam = 0;
  private speed = 0;
  private sinceRefresh = 0;
  /** One sound may wait for the audio to start. More would all play at once. */
  private queued = false;
  /** Alternates so back and forth strokes sound slightly different, like a real whisk. */
  private forth = false;

  constructor(bus: EventBus<GameEvents>, private readonly mute: MuteSwitch) {
    this.offs = [
      bus.on('sift', () => this.puff()),
      bus.on('pourStart', () => (this.pouring = true)),
      bus.on('pourEnd', ({ nearLine }) => {
        this.pouring = false;
        if (nearLine) this.chime([1, 2], 0.09, 0.5);
      }),
      bus.on('stroke', ({ speed }) => this.accent(speed)),
      bus.on('splash', ({ strength }) => this.plip(320 + 120 * Math.random(), 0.05 + 0.04 * strength, 0.12)),
      bus.on('foamStage', ({ stage }) => {
        if (stage === 3) this.chime([0, 1, 2, 3], 0.11, 1.1);
      }),
      bus.on('served', ({ paws }) => this.chime([0, 1, 2, 3].slice(0, paws + 1), TUNING.effects.pawGap, 1.2, TUNING.effects.pawGap)),
      bus.on('replay', () => this.plip(520, 0.05, 0.09)),
      bus.on('guestArrived', () => this.bells(sound.door)),
      bus.on('guestServed', ({ paws, coins, flow }) => this.rewards(paws, coins, flow)),
      bus.on('setAside', () => this.plip(330, 0.07, 0.1)),
      bus.on('upgraded', () => this.bells(sound.upgrade)),
      bus.on('notYet', () => {
        const voices = this.ready();
        const tap = sound.wood;
        if (voices) playNote(voices, tap.from, tap.to, tap.volume, tap.attack, tap.decay, 0);
      }),
    ];
    for (const name of GESTURES) window.addEventListener(name, this.wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  update(snapshot: GameSnapshot, dtMs: number): void {
    // Silence scheduled stamps and coins on the mute frame, even between sound refreshes.
    if (this.mute.muted && this.voices && this.voices.master.gain.value !== 0) {
      this.voices.master.gain.setValueAtTime(0, this.voices.context.currentTime);
    }
    this.foam = snapshot.foam;
    this.speed = snapshot.strokeSpeed;
    this.sinceRefresh += dtMs / 1000;
    if (this.sinceRefresh < REFRESH) return;
    const passed = this.sinceRefresh;
    this.sinceRefresh = 0;
    const { voices } = this;
    if (!voices || voices.context.state !== 'running') return;

    glide(voices.context, voices.master.gain, this.mute.muted ? 0 : sound.volume, 0.03);
    this.shapeSwish(voices);
    this.shapePour(voices, snapshot.water, passed);
    const bubbly = Math.min(1, this.foam * 6) * (1 - this.foam);
    if (this.speed > TUNING.stroke.idleBelow && Math.random() < sound.popsPerSecond * bubbly * passed) {
      this.plip(620 + Math.random() * 520, sound.popVolume * (0.5 + Math.random() * 0.5), 0.035);
    }
  }

  destroy(): void {
    for (const off of this.offs) off();
    for (const name of GESTURES) window.removeEventListener(name, this.wake, { capture: true });
    document.removeEventListener('visibilitychange', this.onVisibility);
    void this.voices?.context.close().catch(ignore);
    this.voices = null;
  }

  /** Runs inside every touch, because iOS can stop the sound at any time and only a touch restarts it. */
  private readonly wake = (): void => {
    if (this.voices?.context.state === 'running') return;
    if (!this.voices || this.voices.context.state === 'closed') {
      this.queued = false;
      this.voices = createVoices(this.mute.muted ? 0 : sound.volume);
    }
    void this.voices?.context.resume().catch(ignore);
  };

  private readonly onVisibility = (): void => {
    const context = this.voices?.context;
    if (!context || context.state === 'closed') return;
    // Coming back may be refused until the next touch. Then `wake` takes over.
    void (document.hidden ? context.suspend() : context.resume()).catch(ignore);
  };

  /** Ready for a short sound? The very first one may queue up while the sound is still starting. */
  private ready(): Voices | null {
    const { voices } = this;
    if (!voices || this.mute.muted) return null;
    const { state, currentTime } = voices.context;
    if (state === 'running') return voices;
    if (currentTime > 0 || this.queued) return null;
    this.queued = true;
    return voices;
  }

  /** Louder and brighter with speed, softer and creamier with foam. */
  private shapeSwish({ context, swish, swishTone, swishTop }: Voices): void {
    const energy = this.energy();
    const [low, high] = sound.swishTone;
    const [thin, silky] = sound.swishTop;
    glide(context, swish.gain, sound.swish * energy * this.creamy(), 0.04);
    glide(context, swishTone.frequency, (low + (high - low) * energy) * (this.forth ? 1.12 : 0.94), 0.04);
    glide(context, swishTop.frequency, thin + (silky - thin) * this.foam, 0.1);
  }

  private shapePour({ context, pour, pourTone }: Voices, water: number, passed: number): void {
    glide(context, pour.gain, this.pouring ? sound.pour : 0, 0.05);
    if (!this.pouring) return;
    const [empty, full] = sound.pourTone;
    const pitch = empty + (full - empty) * water;
    glide(context, pourTone.frequency, pitch, 0.05);
    // Little gurgles on top of the steady trickle.
    if (Math.random() < sound.gurglesPerSecond * passed) this.plip(pitch * (0.8 + Math.random() * 0.5), 0.035, 0.05);
  }

  /** The push of one stroke: a quick swell that fades by itself. */
  private accent(speed: number): void {
    this.forth = !this.forth;
    this.speed = speed;
    const voices = this.ready();
    if (!voices) return;
    const now = voices.context.currentTime;
    const { gain } = voices.stroke;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(sound.stroke * this.energy() * this.creamy(), now, 0.012);
    gain.setTargetAtTime(0, now + 0.045, 0.05);
  }

  private energy(): number {
    const { idleBelow, splashAbove } = TUNING.stroke;
    return this.speed < idleBelow ? 0 : Math.min(1, Math.pow(this.speed / splashAbove, 0.65));
  }

  private creamy(): number {
    return 1 - (1 - sound.creamyShare) * this.foam;
  }

  /** Soft burst of falling powder. */
  private puff(): void {
    const voices = this.ready();
    if (!voices) return;
    const { context, master, noise } = voices;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;
    const gain = envelope(context, 0.22, 0.02, 0.16);
    source.connect(filter).connect(gain).connect(master);
    source.start(context.currentTime, Math.random());
    source.stop(context.currentTime + 0.5);
    source.onended = () => gain.disconnect();
  }

  private bells(cue: typeof sound.door | typeof sound.upgrade): void {
    const voices = this.ready();
    if (!voices) return;
    for (let i = 0; i < cue.notes.length; i++) {
      const pitch = cue.notes[i]!;
      playNote(voices, pitch, pitch, cue.volume, cue.attack, cue.decay, i * cue.gap);
    }
  }

  /** One cue for the audio startup gate. Clinks land as each picture reaches the purse. */
  private rewards(paws: number, coins: number, flow: number): void {
    const voices = this.ready();
    if (!voices) return;
    const { effects } = TUNING;
    const { paw, coin } = sound;
    for (let i = 0; i < paws; i++) {
      playNote(voices, paw.from, paw.to, paw.volume, paw.attack, paw.decay, effects.pawAt(i));
    }
    const { semitones, tips } = TUNING.flow;
    const climb = 2 ** ((semitones * (Math.min(flow, tips.length) - 1)) / 12);
    const count = effects.coinCount(coins);
    for (let i = 0; i < count; i++) {
      const pitch = coin.notes[i % coin.notes.length]! * climb;
      const at = effects.coinAt(paws, i) + effects.coinSeconds;
      playNote(voices, pitch, pitch, coin.volume, coin.attack, coin.decay, at);
    }
  }

  /** One small round drop or bubble. */
  private plip(pitch: number, volume: number, seconds: number): void {
    const voices = this.ready();
    if (voices) playNote(voices, pitch, pitch * 1.5, volume, 0.006, seconds, 0);
  }

  private chime(notes: readonly number[], gap: number, seconds: number, wait = 0): void {
    const voices = this.ready();
    if (!voices) return;
    notes.forEach((note, i) => {
      const pitch = NOTES[note]!;
      playNote(voices, pitch, pitch, sound.chimeVolume, 0.012, seconds, wait + i * gap);
      playNote(voices, pitch * 2, pitch * 2, sound.chimeVolume * 0.18, 0.012, seconds * 0.5, wait + i * gap);
    });
  }
}

function createVoices(volume: number): Voices | null {
  if (typeof AudioContext === 'undefined') return null;
  let context: AudioContext;
  try {
    context = new AudioContext({ latencyHint: 'interactive' });
  } catch {
    return null;
  }
  const master = context.createGain();
  master.gain.value = volume;
  const limiter = context.createDynamicsCompressor();
  master.connect(limiter).connect(context.destination);

  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const bed = context.createBufferSource();
  bed.buffer = noise;
  bed.loop = true;

  const swishTone = filterAt(context, 'bandpass', sound.swishTone[0], 0.7);
  const swishTop = filterAt(context, 'lowpass', sound.swishTop[0], 0.4);
  const swish = silent(context);
  const stroke = silent(context);
  bed.connect(swishTone).connect(swishTop);
  swishTop.connect(swish).connect(master);
  swishTop.connect(stroke).connect(master);

  const pourTone = filterAt(context, 'bandpass', sound.pourTone[0], 2.2);
  const pour = silent(context);
  bed.connect(pourTone).connect(pour).connect(master);
  bed.start();
  return { context, master, noise, swishTone, swishTop, swish, stroke, pourTone, pour };
}

function filterAt(context: AudioContext, type: BiquadFilterType, frequency: number, q: number): BiquadFilterNode {
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  return filter;
}

function silent(context: AudioContext): GainNode {
  const gain = context.createGain();
  gain.gain.value = 0;
  return gain;
}

/** Slides a setting to its new value, so nothing ever clicks. */
function glide(context: AudioContext, param: AudioParam, value: number, lag: number): void {
  param.setTargetAtTime(value, context.currentTime, lag);
}

/** A gain that swells in and fades to silence. `fade` is how quickly it falls, in seconds. */
function envelope(context: AudioContext, volume: number, attack: number, fade: number, wait = 0): GainNode {
  const node = silent(context);
  const start = context.currentTime + wait;
  node.gain.setValueAtTime(0, start);
  node.gain.linearRampToValueAtTime(volume, start + attack);
  node.gain.setTargetAtTime(0, start + attack, fade / 3);
  return node;
}

function playNote(
  { context, master }: Voices,
  from: number,
  to: number,
  volume: number,
  attack: number,
  seconds: number,
  wait: number,
): void {
  const start = context.currentTime + wait;
  const end = start + attack + seconds * 2.5;
  const tone = context.createOscillator();
  tone.frequency.setValueAtTime(from, start);
  if (to !== from) tone.frequency.exponentialRampToValueAtTime(to, start + attack + seconds);
  const gain = envelope(context, volume, attack, seconds, wait);
  tone.connect(gain).connect(master);
  tone.start(start);
  tone.stop(end);
  tone.onended = () => gain.disconnect();
}

function ignore(): void {
  // Browsers may refuse to start or stop sound. The next touch tries again.
}
