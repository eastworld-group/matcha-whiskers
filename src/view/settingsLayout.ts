import type { Box } from '../config/layout';

export const TITLE = { x: -326, y: -140 };
export const SWITCHES = [
  { key: 'sound', word: 'Sound', icon: 'speaker' },
  { key: 'music', word: 'Music', icon: 'icon-music' },
  { key: 'shake', word: 'Vibration', icon: 'icon-shake' },
] as const;

export const ROWS = SWITCHES.map(({ key, word, icon }, i) => ({
  key, word, icon, name: `set-${key}`, x: -169, y: -67 + i * 91, w: 318, h: 78,
}));
/** Inside a switch. */
export const TRACK = { x: 96, w: 88, h: 40, travel: 23 };
export const GAME: Box = { x: 169, y: 24, w: 318, h: 260 };
export const ACTIONS = [
  { name: 'set-code', word: 'Copy to another phone', x: GAME.x, y: -8, w: 280, h: 56 },
  { name: 'set-load', word: 'Bring a game here', x: GAME.x, y: 57, w: 280, h: 56 },
  { name: 'set-over', word: 'Start over', x: GAME.x, y: 119, w: 144, h: 56 },
] as const;
export const QUESTION: Box = { x: 0, y: 0, w: 490, h: 228 };
export const ANSWERS = [
  { name: 'set-no', word: 'No, keep playing', x: -96, y: 49, w: 230, h: 64 },
  { name: 'set-sure', word: 'Yes, start over', x: 127, y: 49, w: 162, h: 56 },
] as const;
