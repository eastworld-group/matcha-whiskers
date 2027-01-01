import { FILM, type Cue as FilmCue } from '../config/finale';
import { DAY_SOUND as day, PARTY_LOOK as look, SURROUNDINGS, coinCount, lanternCount, lanternTarget, stagger } from '../config/partyTuning';
import { linesOf } from '../config/story';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents, GameSnapshot, MixId, Presenter, Shot, Speaker } from '../shared/types';
import { NIGHT, RAIN, SNOW } from '../config/content';
import { splashLimit } from '../logic/foam';
import { tuneFor } from '../logic/Score';
import { MusicPlayer } from './MusicPlayer';
import type { MuteSwitch } from './MuteSwitch';

const { sound } = TUNING;
const peel = TUNING.applePeel.sound;
/** Seconds between changes to the running sounds. Glides fill the gaps. */
const REFRESH = 0.03;
/** iOS only starts sound when the finger lifts, others already when it lands. */
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
/** Notes that sit well together in any order (C major pentatonic, in Hz). */
const NOTES = [523.25, 659.25, 783.99, 1046.5] as const;
const NOBODY: DaySnapshot['guests'] = [];
const STILL = [0, 400, 0, 1] as const;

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
  readonly milk: GainNode;
  /** The air around the truck. */
  readonly place: GainNode;
  readonly placeTone: BiquadFilterNode;
  readonly music: MusicPlayer;
}

/** All sound, made in code. Nothing is created before the player's first touch. */
export class SoundPresenter implements Presenter {
  private resting = false;
  private paused = false;
  private actShot?: Shot;
  /** Behind the pause, a recipe or the home page. */
  private covered = false;
  private lamps: number = look.lamps.count;
  private stand: NonNullable<DaySnapshot['cake']>['item'] | null = null;
  private lastTurn = 0;
  private voices: Voices | null = null;
  private readonly offs: (() => void)[];
  private partying = false;
  /** The audio clock at the last look, and how long it stood still although it should run. */
  private heardAt = -1;
  private stuck = 0;
  private cursor = 0;
  /** Seconds until the next bird or bell, and until Chasen's next step. */
  private callIn = 4;
  private stepIn = 0;
  private clock = 0;
  private guests: DaySnapshot['guests'] = [];
  private readonly sharing = new Set<number>();
  private squeezeAfter = 0;
  private sparkWait = 0;
  private pouring = false;
  private pausedWater: number | null = null;
  private foam = 0;
  private speed = 0;
  private whiskLevel = 0;
  private sinceRefresh = 0;
  /** One sound may wait for the audio to start. More would all play at once. */
  private queued = false;
  /** Alternates so back and forth strokes sound slightly different, like a real whisk. */
  private forth = false;

  constructor(bus: EventBus<GameEvents>, private readonly mute: MuteSwitch) {
    this.offs = [
      bus.on('sift', () => this.puff()),
      bus.on('pourStart', () => {
        this.pausedWater = null;
        this.pouring = true;
      }),
      bus.on('pourEnd', ({ pour }) => {
        this.pouring = false;
        if (pour === 2) this.chime([1, 2, 3], 0.09, 0.8);
        else if (pour === 1) this.chime([1], 0.09, 0.5);
      }),
      bus.on('pouredOut', () => {
        this.air(day.send);
        for (const [i, wait] of day.sips.entries()) this.plip(380 + i * 90, 0.05, 0.14, wait);
        this.bells(sound.door);
      }),
      bus.on('stroke', ({ speed }) => this.accent(speed)),
      bus.on('splash', ({ strength }) => this.plip(320 + 120 * Math.random(), 0.05 + 0.04 * strength, 0.12)),
      bus.on('foamStage', ({ stage }) => {
        if (stage === 3) this.chime([0, 1, 2, 3], 0.11, 1.1);
      }),
      bus.on('served', ({ paws }) => this.chime([0, 1, 2, 3].slice(0, paws + 1), TUNING.effects.pawGap, 1.2, TUNING.effects.pawGap)),
      bus.on('replay', () => this.plip(520, 0.05, 0.09)),
      bus.on('guestArrived', () => this.bells(sound.door)),
      bus.on('recipe', ({ item }) => {
        if (item) this.quietBowl();
        this.air(day.page);
      }),
      bus.on('pickedUp', () => this.tap(day.lift)),
      bus.on('screen', ({ screen }) => {
        if (screen === 'dayEnd') this.sequence(day.dayDone, day.dayDone.gap);
        this.partying = this.pouring = false;
        this.sharing.clear();
        this.squeezeAfter = 0;
        this.cursor = this.sparkWait = 0;
      }),
      bus.on('storyLine', ({ who }) => (who ? this.speak(who) : this.air(day.page))),
      bus.on('act', ({ what, progress }) => {
        if (this.paused || this.mute.muted || !progress) return;
        const cue = TUNING.act.sound;
        if (progress === 1) {
          this.air(day.cream);
          this.chime([1, 2], cue.gap, cue.decay);
          if (this.actShot !== 'fog') this.speak('chasen');
        } else if (what === 'wash') this.plip(cue.water * (1 + progress), cue.gain, cue.length);
        else if (what === 'whisk') this.accent(cue.speed);
        else if (progress === 0.5) this.tap(day.cup);
        else this.air(day.cream);
      }),
      bus.on('seated', () => this.tap(day.seat)),
      bus.on('ordered', () => this.tap(day.order)),
      bus.on('sent', () => {
        this.air(day.send);
        this.tap(day.tap);
      }),
      bus.on('guestServed', ({ id }) => {
        const guest = this.guests.find((one) => one.id === id);
        // The first bowl can be held. Wait for the two places to settle before playing any sips.
        if (guest?.habit === 'couple') {
          this.sharing.add(id);
          return;
        }
        this.tap(day.wood);
        this.tap(day.cup);
        // They begin once everything is on the table.
        if (!guest?.order.every(({ served }) => served)) return;
        for (const wait of day.sips) this.air(day.sip, wait);
        this.hum(id, day.hum, day.hum.wait);
      }),
      bus.on('holds', () => this.tap(day.holds)),
      bus.on('play', ({ on }) => {
        if (!on) return this.tap(day.play[2][1]);
        for (const [wait, clack] of day.play) this.tap(clack, wait);
      }),
      bus.on('guestDone', ({ id, paws }) => {
        this.sequence(day.happy, look.happy.gap, paws, look.happy.drop);
        this.hum(id, day.thanks);
      }),
      bus.on('collected', ({ coins }) => this.sequence(day.coins, look.coin.gap, coinCount(coins), look.coin.seconds)),
      bus.on('rewarded', ({ coins }) => this.sequence(day.coins, look.coin.gap, coinCount(coins), look.coin.seconds)),
      bus.on('parked', () => this.tap(day.parked)),
      bus.on('spark', ({ why }) => {
        const target = lanternTarget(this.cursor, this.partying, this.lamps);
        this.cursor = target + 1;
        // The peel already has its own two rising notes.
        if (why === 'peel') return;
        this.note(day.scale[target]!, day.spark, this.sparkWait);
        this.sparkWait += look.spark.gap;
      }),
      bus.on('flow', ({ count }) => {
        const step = Math.max(0, Math.min(count - 2, day.scale.length - 1));
        this.note(day.scale[step]! * day.flow.ratio, day.flow);
      }),
      bus.on('party', ({ on }) => {
        this.partying = on;
        if (!on) return;
        this.cursor = 0;
        this.sequence(day.phrase, day.phrase.gap);
      }),
      bus.on('grill', ({ stage }) => {
        if (stage === 'raw') this.air(day.sizzle);
        if (stage === 'golden') this.sequence(day.golden, day.golden.gap);
      }),
      bus.on('kitten', ({ stage }) => {
        if (stage === 'sneak') {
          this.tap(day.mew);
          this.tap(day.reply, day.mewGap);
        }
        if (stage === 'caught') this.sequence(day.caught, day.caught.gap);
      }),
      bus.on('water', () => {
        this.tap(day.cup);
        this.tap(day.reply, day.mewGap);
      }),
      bus.on('paused', ({ on }) => {
        this.paused = on;
        if (on) this.quietBowl();
      }),
      bus.on('home', ({ open }) => { if (open) this.quietBowl(); }),
      bus.on('peeled', ({ whole }) => {
        if (this.paused) return;
        if (whole) this.sequence(peel.whole, peel.whole.gap);
        else this.tap(peel.drop);
      }),
      bus.on('wish', () => {
        if (this.paused) return;
        this.air(peel.paper);
        this.tap(peel.wish, peel.delay);
      }),
      bus.on('cake', () => {
        if (this.stand !== 'pie') this.tap(day.parked);
        else if (!this.paused) this.tap(peel.baked);
      }),
      bus.on('ice', () => this.sequence(day.ice, day.ice.gap)),
      bus.on('roast', () => this.tap(day.wood)),
      bus.on('mix', ({ what, progress }) => this.work(what, progress)),
      bus.on('cream', () => {
        if (this.clock < this.squeezeAfter) return;
        this.squeezeAfter = this.clock + day.squeezeGap;
        this.air(day.cream);
      }),
      bus.on('chestnut', () => this.tap(day.chestnut)),
      bus.on('tasted', () => {
        this.tap(day.wood);
        for (const wait of day.sips) this.air(day.sip, wait);
        this.sequence(day.heart, day.heart.gap, day.heart.notes.length, TUNING.tasting.sipSeconds * 0.4);
      }),
      bus.on('rush', ({ on, coins }) => {
        if (on) this.sequence(day.phrase, day.phrase.gap);
        else this.sequence(day.coins, look.coin.gap, coinCount(coins), look.coin.seconds);
      }),
      bus.on('fizz', () => this.air(day.fizz)),
      bus.on('upgraded', () => this.bells(sound.upgrade)),
      bus.on('pet', () => this.purr()),
      bus.on('planted', () => this.bells(sound.upgrade)),
      bus.on('heart', () => this.sequence(day.heart, day.heart.gap)),
      bus.on('notYet', ({ what }) => {
        if (what === 'wrong') return this.sequence(day.wrong, day.wrong.gap);
        const voices = this.ready();
        const tap = sound.wood;
        if (voices) playNote(voices, tap.from, tap.to, tap.volume, tap.attack, tap.decay, 0);
      }),
    ];
    for (const name of GESTURES) window.addEventListener(name, this.wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  /** The page can open between audio refreshes. Stop even the scheduled stroke accent. */
  private quietBowl(): void {
    this.covered = true;
    this.pausedWater = this.pouring ? 0 : null;
    const v = this.voices;
    if (!v) return;
    for (const voice of [v.pour, v.milk, v.swish, v.stroke]) {
      if (!voice) continue;
      voice.gain.cancelScheduledValues(0);
      voice.gain.setValueAtTime(0, v.context.currentTime);
    }
  }

  update(snapshot: GameSnapshot, dtMs: number): void {
    const clock = this.voices?.context.state === 'running' ? this.voices.context.currentTime : -1;
    this.stuck = clock >= 0 && clock === this.heardAt ? this.stuck + dtMs / 1000 : 0;
    this.heardAt = clock;
    this.sparkWait = Math.max(0, this.sparkWait - dtMs / 1000);
    // A helper can keep the kettle through a pause without a second pourStart.
    if (this.pausedWater !== null) {
      if (this.covered) this.pausedWater = snapshot.water;
      else if (snapshot.water > this.pausedWater) this.pausedWater = null;
    }
    this.foam = snapshot.foam;
    this.whiskLevel = snapshot.whiskLevel;
    this.speed = this.covered || snapshot.peel ? 0 : snapshot.strokeSpeed;
    this.sinceRefresh += dtMs / 1000;
    if (this.sinceRefresh < REFRESH) return;
    const passed = this.sinceRefresh;
    this.sinceRefresh = 0;
    const { voices } = this;
    const turn = snapshot.peel?.turn ?? 0;
    const rate = Math.abs(turn - this.lastTurn) / passed;
    this.lastTurn = turn;
    if (!voices || voices.context.state !== 'running') return;

    glide(voices.context, voices.master.gain, this.mute.muted || (this.paused && this.actShot) ? 0 : sound.volume, 0.03);
    if (snapshot.peel) {
      // The tea is at rest. Reuse the whisk's noise bed, with a narrower,
      // dry tone and no stroke accents or gurgles.
      const strength = !this.mute.muted && !this.covered && snapshot.mix?.held ? Math.min(1, rate / peel.speed) : 0;
      const { context, swish, swishTone, swishTop, milk, pour } = voices;
      glide(context, swish.gain, peel.gain * strength, peel.lag);
      glide(context, swishTone.frequency, peel.low + (peel.high - peel.low) * strength, peel.lag);
      glide(context, swishTop.frequency, peel.high, peel.lag);
      glide(context, milk.gain, 0, peel.lag);
      glide(context, pour.gain, 0, peel.lag);
      return;
    }
    glide(voices.context, voices.milk.gain, !this.covered && snapshot.pouringMilk ? day.milk.gain : 0, day.milk.lag);
    this.shapeSwish(voices);
    this.shapePour(voices, snapshot.water, passed);
    const bubbly = Math.min(1, this.foam * 6) * (1 - this.foam);
    if (this.speed > TUNING.stroke.idleBelow && Math.random() < sound.popsPerSecond * bubbly * passed) {
      this.plip(620 + Math.random() * 520, sound.popVolume * (0.5 + Math.random() * 0.5), 0.035);
    }
  }

  /** The mute button works at once, also for everything that is already planned. */
  obeyMute(): void {
    if (!this.voices || !this.mute.muted) return;
    const { context, master } = this.voices;
    master.gain.cancelScheduledValues(0);
    master.gain.setValueAtTime(0, context.currentTime);
  }

  /** Music, birds and soft steps: everything that belongs to the place and not to the bowl. */
  follow(now: DaySnapshot, dtMs: number): void {
    const { voices } = this;
    const dt = dtMs / 1000;
    this.clock += dt;
    this.stand = now.cake?.item ?? null;
    this.paused = now.paused;
    if (!now.act) this.actShot = undefined;
    else this.actShot ??= linesOf(now)[now.storyLine]?.shot;
    const still = now.home || now.paused;
    this.covered = still || now.recipe !== null || now.screen === 'film';
    // Also after opening a day that was left in the middle of a party.
    this.lamps = lanternCount(now.upgrades.bigLight);
    this.cursor = now.lanterns ?? 0;
    this.partying = now.party > 0;
    const serving = !still && now.screen === 'service';
    this.guests = still ? NOBODY : now.guests;
    if (serving && this.sharing.size) {
      let together = false;
      for (const guest of now.guests) {
        if (guest.stage !== 'eating' || !this.sharing.delete(guest.id)) continue;
        if (!together) {
          this.tap(day.cup);
          for (const wait of day.sips) this.air(day.sip, wait);
          together = true;
        }
        this.hum(guest.id, day.hum, day.hum.wait);
      }
    }
    this.stepIn = serving && now.waiter.walking ? this.stepIn - dt : day.stepGap / 2;
    this.callIn -= dt;
    voices?.music.listen(this.mute.music);
    if (now.screen === 'film' && !now.home) {
      if (now.paused) voices?.music.holdFilm();
      return;
    }
    if (!voices || this.mute.muted || voices.context.state !== 'running') return;
    const works = !still && (now.bowl.whisking || this.pouring || now.bowl.mix?.held === true);
    const tune = now.home ? 'hills' : tuneFor(now);
    const night = tune === 'nagano' && NIGHT.has(now.day);
    voices.music.update(tune, works || night, serving && !night && (now.party > 0 || now.rush !== null));
    if (this.stepIn <= 0) {
      this.stepIn = day.stepGap;
      this.tap(day.step);
    }
    const weather = SNOW[now.day] === 'heavy' ? 'snow' : RAIN.has(now.day) ? 'rain' : now.stop;
    const around = now.home ? SURROUNDINGS.hills : now.screen === 'story' ? null : SURROUNDINGS[now.screen === 'dayEnd' ? 'evening' : weather];
    const [gain, hz, swell, seconds] = around?.air ?? STILL;
    glide(voices.context, voices.place.gain, gain * (1 - swell * (0.5 + 0.5 * Math.sin((this.clock * Math.PI * 2) / seconds))), 0.6);
    glide(voices.context, voices.placeTone.frequency, hz, 0.8);
    if (!around || this.callIn > 0) return;
    const [least, more] = around.every;
    this.callIn = least + more * Math.random();
    for (const [wait, tone] of around.calls[Math.floor(Math.random() * around.calls.length)]!) this.tap(tone, wait);
  }

  /** Start only once the picture is on screen. All effects share master gain. */
  film(shot: number, seconds: number): void {
    const v = this.voices;
    if (!v || v.context.state !== 'running') return;
    if (this.mute.muted) return v.music.holdFilm();
    v.music.listen(this.mute.music);
    v.music.film(shot, seconds);
    glide(v.context, v.place.gain, 0, FILM.fadeAudio);
  }

  cue(cue: FilmCue): void {
    if (this.mute.muted) return;
    const fx = FILM.sound;
    switch (cue) {
      case 'bell': return this.bells(sound.door);
      case 'cloth': this.air(fx.wind); return this.air(fx.flap, fx.wind[3]);
      case 'cup': this.tap(fx.cup); return this.tap(fx.piece, fx.delay);
      case 'shutter': this.air(fx.shutter); return this.tap(fx.click, fx.delay);
      case 'paw': this.air(fx.paint); return this.tap(fx.paw);
    }
  }

  /** A button on a page. The ones that do something heard have a sound of their own. */
  button(): void {
    this.tap(day.button);
  }

  pairChime(won: boolean): void {
    const { chord, winChord, gap, ring } = TUNING.pairs;
    this.chime(won ? winChord : chord, gap, ring);
  }

  /** The truck sets off. */
  drive(): void {
    let at = 0;
    for (let i = 0; i < day.putters; i++) {
      this.tap(day.motor, at);
      at += day.putterGap * day.putterFaster ** i;
    }
    this.sequence(day.horn, day.horn.gap, day.horn.notes.length, day.putterGap * 3);
  }

  private hum(id: number, cue: { readonly volume: number; readonly attack: number; readonly decay: number; readonly up: number }, wait = 0): void {
    const who = this.guests.find((guest) => guest.id === id);
    const hz = who && who.guest in sound.guests ? sound.guests[who.guest as keyof typeof sound.guests] : sound.voices.cat[1];
    this.tap([hz, hz * cue.up, cue.volume, cue.attack, cue.decay], wait);
  }

  destroy(): void {
    for (const off of this.offs) off();
    for (const name of GESTURES) window.removeEventListener(name, this.wake, { capture: true });
    document.removeEventListener('visibilitychange', this.onVisibility);
    void this.voices?.context.close().catch(ignore);
    this.voices = null;
  }

  private work(what: MixId, progress: number): void {
    if (what === 'apple') {
      if (progress === 0) this.lastTurn = 0;
      return;
    }
    if (what === 'chestnut') return;
    if (what === 'cheese') {
      this.air(day.cream);
      if (progress >= 1) this.tap(day.cup);
      return;
    }
    if (what === 'soda') this.air(day.pump);
    else if (what === 'lemon') this.tap(day.squash);
    else this.tap(what === 'berry' ? day.squash : day.syrup);
    if (progress > 0) this.note(day.scale[Math.round(progress * TUNING.mix.steps)]!, day.mix);
  }

  /** A firework opens. `size` 1 is right above, less is far away. */
  boom(size: number): void {
    const [from, to, volume, attack, decay] = day.boom;
    const [low, high, crackle, ...rest] = day.crackle;
    const loud = Math.min(1, size);
    this.tap([from, to, volume * loud, attack, decay]);
    this.air([low, high, crackle * loud, ...rest]);
  }

  purr(): void {
    for (let i = 0; i < day.purrs; i++) this.tap(day.purr, stagger(i, day.purrGap));
  }

  /** Runs inside every touch, because iOS can stop the sound at any time and only a touch restarts it. */
  private readonly wake = (): void => {
    if (this.resting) return;
    // After a call, an iPhone may say that sound is running while its clock stands still. Then it needs a new start.
    if (this.voices && this.stuck > sound.stuckAfter) {
      void this.voices.context.close().catch(ignore);
      this.voices = null;
      this.stuck = 0;
    }
    if (this.voices?.context.state === 'running') return;
    if (!this.voices || this.voices.context.state === 'closed') {
      this.queued = false;
      this.voices = createVoices(this.mute.muted ? 0 : sound.volume);
    }
    void this.voices?.context.resume().catch(ignore);
  };

  /** The game stands still while nobody can see it, and so does its sound. */
  rest(on: boolean): void {
    if (on === this.resting) return;
    this.resting = on;
    this.onVisibility();
  }

  private readonly onVisibility = (): void => {
    const context = this.voices?.context;
    if (!context || context.state === 'closed') return;
    // Coming back may be refused until the next touch. Then `wake` takes over.
    void (document.hidden || this.resting ? context.suspend() : context.resume()).catch(ignore);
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
    const tone = (low + (high - low) * energy) * (this.forth ? 1.12 : 0.94);
    const cutoff = thin + (silky - thin) * this.foam;
    glide(context, swishTone.frequency, tone * (1 + sound.tonePerLevel * this.whiskLevel), 0.04);
    glide(context, swishTop.frequency, cutoff * (1 - sound.cutoffPerLevel * this.whiskLevel), 0.1);
  }

  private shapePour({ context, pour, pourTone }: Voices, water: number, passed: number): void {
    const pouring = this.pouring && !this.covered && this.pausedWater === null;
    glide(context, pour.gain, pouring ? sound.pour : 0, 0.05);
    if (!pouring) return;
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
    return this.speed < TUNING.stroke.idleBelow ? 0 : Math.min(1, Math.pow(this.speed / splashLimit(this.whiskLevel), 0.65));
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

  /** Nobody talks in words. Every cat has its own murmur. */
  private speak(who: Speaker): void {
    const voices = this.ready();
    if (!voices) return;
    const { voice } = sound;
    const [count, from, to, loud = 1, length = 1] = (sound.voices as Partial<Record<Speaker, readonly number[]>>)[who] ?? sound.voices.cat;
    for (let i = 0; i < count!; i++) {
      const pitch = voice.drop ** i;
      playNote(voices, from! * pitch, to! * pitch, voice.volume * loud, voice.attack, voice.decay * length, i * voice.gap);
    }
  }

  private tap(cue: readonly [number, number, number, number, number], wait = 0): void {
    const voices = this.ready();
    if (voices) playNote(voices, ...cue, wait);
  }

  private air([from, to, gain, attack, decay, q]: readonly number[], wait = 0): void {
    const voices = this.ready();
    if (!voices) return;
    const { context, noise, master } = voices;
    const source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = filterAt(context, 'bandpass', from, q);
    const now = context.currentTime + wait;
    filter.frequency.setValueAtTime(from, now);
    filter.frequency.exponentialRampToValueAtTime(to, now + attack + decay);
    const volume = envelope(context, gain, attack, decay, wait);
    source.connect(filter).connect(volume).connect(master);
    source.start(now, Math.random());
    source.stop(now + attack + decay * 2);
    source.onended = () => volume.disconnect();
  }

  private note(hz: number, cue: Cue, wait = 0): void {
    const voices = this.ready();
    if (voices) playNote(voices, hz, hz, cue.gain, day.attack, cue.decay, wait);
  }

  private sequence(cue: Cue & { notes: readonly number[] }, gap: number, count = cue.notes.length, delay = 0): void {
    const voices = this.ready();
    if (!voices) return;
    for (let i = 0; i < count; i++) {
      const hz = cue.notes[i]!;
      const at = delay + stagger(i, gap);
      playNote(voices, hz, hz, cue.gain, day.attack, cue.decay, at);
      if (cue === day.phrase) {
        const { partial, brightness, damp } = day.phrase;
        playNote(voices, hz * partial, hz * partial, cue.gain * brightness, day.attack, cue.decay * damp, at);
      }
    }
  }

  /** One small round drop or bubble. */
  private plip(pitch: number, volume: number, seconds: number, wait = 0): void {
    const voices = this.ready();
    if (voices) playNote(voices, pitch, pitch * 1.5, volume, 0.006, seconds, wait);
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

interface Cue {
  readonly gain: number;
  readonly decay: number;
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
  // Bound the sum even when several tables pay out together.
  const ceiling = context.createWaveShaper();
  const curve = new Float32Array(day.samples);
  for (let i = 0; i < curve.length; i++) {
    const x = 2 * i / (curve.length - 1) - 1;
    curve[i] = day.ceiling * Math.tanh(x / day.ceiling);
  }
  ceiling.curve = curve;
  master.connect(limiter).connect(ceiling).connect(context.destination);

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
  const milk = silent(context);
  bed.connect(filterAt(context, 'bandpass', day.milk.hz, day.milk.q)).connect(milk).connect(master);
  const placeTone = filterAt(context, 'bandpass', 400, 0.6);
  const place = silent(context);
  bed.connect(placeTone).connect(place).connect(master);
  bed.start();
  return { context, master, noise, swishTone, swishTop, swish, stroke, pourTone, pour, milk, place, placeTone, music: new MusicPlayer(context, master) };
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
