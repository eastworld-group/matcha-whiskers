import { FILM } from '../config/finale';
import { FILM_SCORE, type Sound, TUNES, type TuneId } from '../config/music';
import { TUNING } from '../config/tuning';
import { hzOf, lengthOf, type Note, notesOf, partAt } from '../logic/Score';
import { RECORD, type Sample } from './instruments';

const { music } = TUNING;
const SOUNDS = Object.keys(RECORD) as Sound[];
/** Sounds that hold as long as their note. All others ring out by themselves. */
const HELD: readonly Sound[] = ['flute', 'pad'];

/** Reuse the game's score reader and instruments, with a finite last bar. */
export function filmNotes(shot: number): Note[] {
  if (!FILM_SCORE[shot]) return [];
  const [first,end,players] = FILM_SCORE[shot];
  const step = FILM.beat/2;
  const delay = shot === 9 ? FILM.sun/step : 0;
  const score = notesOf(TUNES.teahouse, { phrase: 'theme', lead: players[0], under: 'keys', bass: true, beat: true });
  const notes: Note[] = [];
  for (const n of score) {
    if (n.at < first || n.at >= end || (n.role === 'feast' && n.sound !== 'taiko')) continue;
    const at = n.at - first + delay;
    for (let i=0; i<players.length; i++) {
      const sound = players[i];
      if (shot === 2 && at*step < i*FILM.company) continue;
      // Broken chords leave space for the answering music box and thumb piano.
      const plays = i===0 ? n.role==='lead' :
        sound==='box' ? n.role==='picks' && n.at%8!==0 :
        sound==='kalimba' ? n.role==='picks' && n.at%8===0 :
        sound==='flute' ? n.role==='lead' && n.at%8<5 :
        sound==='keys' ? n.role==='under' : sound==='koto' ? n.role==='picks' : n.sound===sound;
      if (plays) notes.push({ ...n, at, sound, role: n.role==='feast' ? 'beat' : n.role });
    }
  }
  return notes;
}

/** Plays the tunes a moment ahead of time, so a slow frame is never heard. */
export class MusicPlayer {
  private readonly out: GainNode;
  private readonly volume: GainNode;
  private audible = true;
  /** Only the running tune. It fades away as a whole when another one begins. */
  private bus: GainNode | null = null;
  private readonly samples = new Map<Sound, Sample>();
  private tune: TuneId | null = null;
  private shot = -1;
  private part = 0;
  private notes: readonly Note[] = [];
  private next = 0;
  /** When the running part began, and how long a step takes. */
  private from = 0;
  private step = 0;
  private feast = false;
  private quiet = false;
  /** The drums always play along, and are only heard at a feast. So they come and go in step. */
  private readonly drums: GainNode;
  /** Notes that were planned but may not have begun, earliest first. */
  private readonly planned: { readonly source: AudioBufferSourceNode; readonly at: number }[] = [];

  constructor(private readonly context: BaseAudioContext, master: AudioNode) {
    this.out = context.createGain();
    this.out.gain.value = music.volume;
    // A small room: a soft echo that gets darker.
    const echo = context.createDelay(1);
    echo.delayTime.value = music.echo.seconds;
    const dark = context.createBiquadFilter();
    dark.type = 'lowpass';
    dark.frequency.value = music.echo.tone;
    const again = context.createGain();
    again.gain.value = music.echo.again;
    const wet = context.createGain();
    wet.gain.value = music.echo.wet;
    this.drums = context.createGain();
    this.drums.gain.value = 0;
    this.drums.connect(this.out);
    this.volume = context.createGain();
    this.volume.connect(master);
    this.out.connect(this.volume);
    this.out.connect(echo).connect(dark).connect(again).connect(echo);
    dark.connect(wet).connect(this.volume);
  }

  private missingSample(): Sound | undefined {
    if (this.samples.size < SOUNDS.length) for (const sound of SOUNDS) if (!this.samples.has(sound)) return sound;
  }

  /** Fade even the echoes and notes already planned. The tune keeps its place. */
  listen(on: boolean): void {
    if (on === this.audible) return;
    this.audible = on;
    this.volume.gain.setTargetAtTime(on ? 1 : 0, this.context.currentTime, TUNING.board.musicLag);
  }

  /** `quiet` while the whisk or the kettle should be heard. `feast` brings the drums. */
  update(tune: TuneId, quiet: boolean, feast: boolean): void {
    const { context } = this;
    const missing = this.missingSample();
    if (missing) return void this.samples.set(missing, RECORD[missing](context));
    if (feast !== this.feast) {
      this.feast = feast;
      this.drums.gain.setTargetAtTime(feast ? 1 : 0, context.currentTime, music.drumLag);
    }
    while (this.planned[0] && this.planned[0].at <= context.currentTime) this.planned.shift();
    if (quiet !== this.quiet) {
      this.quiet = quiet;
      this.out.gain.setTargetAtTime(quiet ? music.volume * music.under : music.volume, context.currentTime, music.lag);
    }
    if (tune !== this.tune) this.begin(tune);
    const until = context.currentTime + music.ahead;
    for (;;) {
      while (this.next < this.notes.length) {
        const note = this.notes[this.next]!;
        const at = this.from + note.at * this.step;
        if (at > until) return;
        this.next += 1;
        // After a long pause the past is left out.
        if (at >= context.currentTime - 0.02) this.play(note, at);
      }
      const { parts } = TUNES[this.tune!];
      const end = this.from + lengthOf(TUNES[this.tune!], parts[this.part % parts.length]!) * this.step;
      if (end > until) return;
      this.load(this.part + 1, end);
    }
  }

  /** The next beat replaces the old cue even on a very quick double tap.
   * On resume the visual clock tells us which notes are already past. */
  film(shot: number, seconds: number): void {
    const now = this.context.currentTime;
    if (this.shot !== shot) {
      const elapsed = now-this.from;
      const beat = this.shot < 0 ? now : this.from + Math.ceil((elapsed-music.loose)/FILM.beat)*FILM.beat;
      this.changeBus(FILM.fadeAudio);
      this.drums.gain.setTargetAtTime(0,now,music.drumLag);
      this.feast = this.quiet = false;
      this.out.gain.setTargetAtTime(music.volume,now,music.lag);
      this.tune = null;
      this.shot = shot;
      // Shot nine is silent. The last note must meet the sunlight even after a jump.
      this.from = seconds > FILM.beat || shot === 9 ? now-seconds : Math.max(now,beat);
      this.step = FILM.beat/2;
      this.notes = filmNotes(shot);
      this.next = 0;
    }
    while (this.planned.length && this.planned[0].at <= now) this.planned.shift();
    while (this.next < this.notes.length) {
      const note = this.notes[this.next];
      const at = this.from + note.at*this.step;
      if (at > now+music.ahead) break;
      this.next++;
      if (at < now-music.loose) continue;
      if (!this.samples.has(note.sound)) this.samples.set(note.sound,RECORD[note.sound](this.context));
      this.play(note,at);
    }
  }

  holdFilm(): void {
    if (this.shot < 0) return;
    this.changeBus(FILM.fadeAudio);
    this.shot = -1;
  }

  private begin(tune: TuneId): void {
    const first = this.tune === null;
    this.changeBus(music.leave);
    this.shot = -1;
    this.tune = tune;
    this.step = 30 / TUNES[tune].bpm;
    this.load(0, this.context.currentTime + (first ? 0.1 : music.pause));
  }

  private changeBus(fade: number): void {
    const { context } = this;
    const now = context.currentTime;
    // What has not begun yet never will.
    for (const { source, at } of this.planned) if (at > now) source.stop();
    this.planned.length = 0;
    if (this.bus) {
      const old = this.bus;
      old.gain.setTargetAtTime(0, now, fade);
      // Whatever still rings is silent by then.
      const timer = context.createConstantSource();
      timer.offset.value = 0;
      timer.connect(old);
      timer.onended = () => old.disconnect();
      timer.start(now);
      timer.stop(now + fade * 8);
    }
    this.bus = context.createGain();
    this.bus.connect(this.out);
  }

  private load(part: number, from: number): void {
    this.part = part;
    this.from = from;
    this.next = 0;
    this.notes = notesOf(TUNES[this.tune!], partAt(this.tune!, part));
  }

  private play({ sound, midi, length, role }: Note, at: number): void {
    const { context } = this;
    const { buffer, hz } = this.samples.get(sound)!;
    const source = context.createBufferSource();
    source.buffer = buffer;
    if (midi !== null) source.playbackRate.value = hzOf(midi) / hz;
    const gain = context.createGain();
    // Nobody plays two notes exactly alike.
    const loud = music.levels[sound] * music.roles[role] * (1 - music.uneven * Math.random());
    const start = Math.max(context.currentTime, at + (role === 'pad' ? 0 : music.loose * Math.random()));
    if (HELD.includes(sound)) {
      const { attack, release } = sound === 'pad' ? music.pad : music.flute;
      const end = start + Math.min(length * this.step, buffer.duration / source.playbackRate.value - release * 4);
      // Silent from the very first sample, or each note begins with a click.
      gain.gain.value = 0;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(loud, start + attack);
      gain.gain.setTargetAtTime(0, Math.max(end, start + attack), release);
      source.start(start);
      source.stop(end + release * 6);
    } else {
      gain.gain.value = loud;
      source.start(start);
    }
    this.planned.push({ source, at: start });
    source.connect(gain).connect(role === 'feast' ? this.drums : this.bus!);
    source.onended = () => gain.disconnect();
  }
}
