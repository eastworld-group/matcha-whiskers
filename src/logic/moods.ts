import { TUNING } from '../config/tuning';
import type { GuestSnapshot, ItemId } from '../shared/types';
import { isDrink } from './DayRun';

const { moods } = TUNING;
export type WaitingMood = 'happy' | 'looking' | 'impatient' | 'sad';

/** Only the face changes. A sweet can arrive before the tea. */
export function moodOf(guest: GuestSnapshot, practice: readonly ItemId[], satAge: number): WaitingMood {
  if (guest.stage !== 'waiting' || guest.asleep || guest.thinking || guest.paws || satAge < moods.calm) return 'happy';
  for (const part of guest.order) {
    if (part.sent ? isDrink(part.item) : practice.includes(part.item)) return 'happy';
  }
  const quick = guest.habit === 'impatient' || guest.habit === 'hurry';
  if (guest.warmth <= moods.sad) return 'sad';
  if (guest.warmth <= (quick ? moods.early : moods.impatient)) return 'impatient';
  return guest.warmth <= moods.looking ? 'looking' : 'happy';
}

/** Two separate draws from the saved visit number and day. No running random state. */
export function surprise(which: keyof typeof moods.eggs, id: number, day: number): boolean {
  let seed = Math.imul(day, 0x9e3779b1) ^ id ^ (which === 'joy' ? 0x55555555 : 0xaaaaaaaa);
  seed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
  seed = Math.imul(seed ^ (seed >>> 15), 0x846ca68b);
  const roll = (seed ^ (seed >>> 16)) >>> 0;
  return roll / 0x100000000 < moods.eggs[which];
}

/** Seconds into the same meal, including on a day opened halfway through. */
export function joyTime(guest: GuestSnapshot, day: number, always: boolean): number {
  if (guest.stage !== 'eating' || !guest.glad || guest.paws !== 3) return Infinity;
  if (!always && !surprise('joy', guest.id, day)) return Infinity;
  const { eating } = TUNING.habits;
  const pace = guest.habit && guest.habit in eating ? eating[guest.habit as keyof typeof eating] : 1;
  return guest.progress * TUNING.day.eatSeconds * pace;
}
