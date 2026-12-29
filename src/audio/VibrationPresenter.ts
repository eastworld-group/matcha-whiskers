import { DAY_SOUND } from '../config/partyTuning';
import { TUNING } from '../config/tuning';
import type { EventBus } from '../shared/events';
import type { GameEvents, GameSnapshot, Presenter } from '../shared/types';
import type { MuteSwitch } from './MuteSwitch';

/** Tiny pulses on phones that support them. Silent everywhere else, including iOS. */
export class VibrationPresenter implements Presenter {
  private readonly offs: (() => void)[];
  private wait = 0;

  constructor(bus: EventBus<GameEvents>, private readonly mute: MuteSwitch) {
    const { stroke, splash, happy } = TUNING.vibration;
    const { pulse } = DAY_SOUND;
    this.offs = [
      bus.on('sift', () => this.pulse(stroke)),
      bus.on('stroke', () => this.pulse(stroke)),
      bus.on('splash', () => this.pulse(splash)),
      bus.on('pourEnd', ({ nearLine }) => nearLine && this.pulse(splash)),
      bus.on('foamStage', () => this.pulse(happy)),
      bus.on('served', () => this.pulse(happy)),
      bus.on('sent', () => this.pulse(pulse.sent)),
      bus.on('spark', () => this.pulse(pulse.spark)),
      bus.on('pet', () => this.pulse(pulse.pet)),
      bus.on('party', ({ on }) => on && this.pulse(pulse.party)),
      bus.on('mix', ({ what }) => what !== 'chestnut' && this.pulse(pulse.mix)),
      bus.on('chestnut', () => this.pulse(pulse.mix)),
      bus.on('holds', () => this.pulse(pulse.sent)),
      bus.on('play', ({ on }) => this.pulse(on ? pulse.pet : stroke)),
      bus.on('rush', () => this.pulse(pulse.party)),
      bus.on('grill', ({ stage }) => stage === 'golden' && this.pulse(pulse.golden)),
    ];
  }

  update(_snapshot: GameSnapshot, dtMs: number): void {
    this.wait = Math.max(0, this.wait - dtMs / 1000);
  }

  destroy(): void {
    for (const off of this.offs) off();
  }

  private pulse(milliseconds: number): void {
    if (this.mute.muted || !this.mute.shake || typeof navigator.vibrate !== 'function') return;
    // Longer pulses may interrupt short ones, but short ones never pile up.
    if (this.wait > 0 && milliseconds <= TUNING.vibration.stroke) return;
    this.wait = TUNING.vibration.gap;
    try {
      navigator.vibrate(milliseconds);
    } catch {
      // Some browsers refuse. Vibration is only a bonus.
    }
  }
}
