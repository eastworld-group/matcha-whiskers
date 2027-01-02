import type { Box } from '../config/layout';

export const TITLE = { x: -326, y: -140 };
export const SWITCHES = [
  { key: 'sound', word: 'Sound', icon: 'speaker' },
  { key: 'music', word: 'Music', icon: 'icon-music' },
  { key: 'swipe', word: 'Easy toppings', icon: 'usucha' },
  { key: 'shared', word: 'Shared tables', icon: 'postie-happy' },
  { key: 'shake', word: 'Vibration', icon: 'icon-shake' },
] as const;

export const ROWS = SWITCHES.map(({ key, word, icon }, i) => ({
  key, word, icon, name: `set-${key}`, x: -169, y: -88 + i * 56, w: 318, h: 52,
}));
/** Inside a switch. */
export const TRACK = { x: 96, w: 88, h: 40, travel: 23 };
export const GAME: Box = { x: 169, y: 24, w: 318, h: 260 };
/** The three lines in the box. */
export const LINES = { title: -78, words: -47, version: 135 };
export const ACTIONS = [
  { name: 'set-save', word: 'Save & load', x: GAME.x, y: 18, w: 280, h: 64 },
  { name: 'set-over', word: 'Start over', x: GAME.x, y: 88, w: 160, h: 56 },
] as const;
export const QUESTION: Box = { x: 0, y: 0, w: 504, h: 268 };
export const ANSWERS = [
  { name: 'set-code', word: 'Copy save code first', x: 0, y: 5, w: 280, h: 56 },
  { name: 'set-no', word: 'No, keep playing', x: 103, y: 81, w: 230, h: 64 },
  { name: 'set-sure', word: 'Yes, start over', x: -130, y: 81, w: 178, h: 56 },
] as const;
