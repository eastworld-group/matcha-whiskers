import { TUNING } from '../config/tuning';
import type { FoamStage, Paws, StrokeQuality } from '../shared/types';

export function splashLimit(level: number): number {
  return TUNING.stroke.splashAbove + level * TUNING.stroke.splashPerLevel;
}

export function qualityOf(speed: number, level = 0): StrokeQuality {
  const { idleBelow, goodFrom } = TUNING.stroke;
  const splashAbove = splashLimit(level);
  if (speed < idleBelow) return 'idle';
  if (speed < goodFrom) return 'slow';
  return speed <= splashAbove ? 'good' : 'wild';
}

/** Foam per second. Changes smoothly with speed, so there is no hidden edge to fall off. */
export function foamRate(speed: number, steadiness: number, level = 0): number {
  const { idleBelow, goodFrom } = TUNING.stroke;
  const splashAbove = splashLimit(level);
  const { rateSlow, rateGood, rateWild, wildEase, unevenShare } = TUNING.foam;
  if (speed < idleBelow) return 0;
  let rate: number = rateGood;
  if (speed < goodFrom) {
    const t = (speed - idleBelow) / (goodFrom - idleBelow);
    rate = rateSlow + (rateGood - rateSlow) * t * t;
  } else if (speed > splashAbove) {
    const t = Math.min(1, (speed - splashAbove) / wildEase);
    rate = rateGood + (rateWild - rateGood) * t;
  }
  return rate * (unevenShare + (1 - unevenShare) * steadiness);
}

export function stageOf(foam: number): FoamStage {
  const [big, fine, silky] = TUNING.foam.stages;
  if (foam >= silky) return 3;
  if (foam >= fine) return 2;
  return foam >= big ? 1 : 0;
}

/** Generous on purpose: every bowl earns a paw print. */
export function pawsFor(stage: FoamStage): Paws {
  if (stage === 3) return 3;
  return stage === 2 ? 2 : 1;
}
