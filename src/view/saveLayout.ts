import { PAINT } from './palette';

/** Centres in Page units. Leave the upper right corner for Back and mute. */
export const TITLE = { x: -326, y: -140 };
export const PLACE = { x: 0, y: -140, size: 19 };
export const STATUS = { x: 0, y: -99, size: 18 };
export const CARDS = [
  { x: -169, y: 39, w: 318, h: 232, word: 'Save a copy', fill: PAINT.foamLight },
  { x: 169, y: 39, w: 318, h: 232, word: 'Load a copy', fill: '#fffdf6' },
] as const;
export const HEADING = { y: -51, size: 21 };
export const FOOT = { y: 123, size: 17 };
const MAIN = { y: 0, w: 282, h: 60, size: 20 };
const FILE = { y: 65, w: 282, h: 56, size: 18 };
export const RESTORE = {
  name: 'set-restore', word: 'Bring back the game from before', x: CARDS[1].x, ...FOOT, w: 310, h: 56, faceW: 296, faceH: 42,
} as const;
export const BUTTONS = [
  { name: 'set-code', word: 'Copy save code', x: CARDS[0].x, ...MAIN },
  { name: 'set-file', word: 'Save as file', x: CARDS[0].x, ...FILE },
  { name: 'set-load', word: 'Paste save code', x: CARDS[1].x, ...MAIN },
  { name: 'set-open', word: 'Open a file', x: CARDS[1].x, ...FILE },
  RESTORE,
] as const;
