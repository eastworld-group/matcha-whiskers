/** Grandma Hana rides along. Where she is on which day, and what she says from her cushion beside the truck. */

/** The first day away from home. She has a cushion of her own on the terrace from here on. */
const FROM = 7;
/** Days when she is out in the city by herself. A note leans on her cushion. */
const OUT: ReadonlySet<number> = new Set([9, 10, 11, 12]);

export type HanaDoes = 'sit' | 'knit' | 'nap';
/** What she does while the truck is open, one after the other. Not every day starts with a nap. */
const DOES: readonly (readonly HanaDoes[])[] = [['sit', 'knit', 'sit', 'nap'], ['knit', 'sit', 'nap', 'sit'], ['sit', 'nap', 'knit', 'sit']];

export type HanaIs = 'home' | 'here' | 'out';
export const hanaOn = (day: number): HanaIs => (day < FROM ? 'home' : OUT.has(day) ? 'out' : 'here');
export const hanaDoes = (day: number, turn: number): HanaDoes => DOES[day % DOES.length]![turn % 4]!;

/** Short, now and then, and never in a rush. Nothing in it has to be read. */
export const HANA_SAYS = {
  silky: ['Soft as a cloud.', 'He would be so proud.', 'Look at that foam!'],
  heart: ['You made somebody’s day.', 'See? That was care.'],
  party: ['Oh, the lanterns!'],
  spilled: ['The plant says thank you.', 'I spilled a thousand.'],
  quiet: ['No hurry, my dears.', 'I am only a passenger.', 'What a lovely smell.', 'One more row, then a nap.'],
  rain: ['Listen. The rain likes us.', 'Warm tea, wet day. Perfect.'],
} as const satisfies Readonly<Record<string, readonly string[]>>;
export type HanaWord = keyof typeof HANA_SAYS;
