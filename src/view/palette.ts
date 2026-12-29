/** Light, airy pastels taken from assets/concepts/light. Flat fills, one soft shadow, brown ink. */
export const COLOUR = {
  wall: 0xfdeedd,
  wallLight: 0xfff8ec,
  wallShade: 0xf3dcc0,
  wood: 0xf0c597,
  woodLight: 0xfddcb8,
  woodDark: 0xc9966a,
  teaFlat: 0x7fae5c,
  teaBubbly: 0x93c06d,
  teaFine: 0xafd488,
  teaSilky: 0xcfe8ac,
  sky: 0xcfe9fb,
  /** Laid over a backdrop for a later hour. */
  night: 0xd9d0f4,
  /** A cooler light on a wet day. */
  rain: 0xd2dbe8,
  hillFar: 0xcfe8bd,
  hillNear: 0xb9dea3,
  paper: 0xfff6e6,
  /** The morning sky behind the story. */
  dawn: 0xfde0cf,
  leaf: 0xdcedbd,
  indigo: 0x7b93cf,
  ink: 0x5b3a26,
} as const;

export const INK = '#5b3a26';
export const PAINT = {
  cream: '#fff6e6',
  creamShade: '#f3dfc2',
  blush: '#f7b9a6',
  earInside: '#f6b3a6',
  indigo: '#4f6db5',
  indigoLight: '#7b93cf',
  bamboo: '#f6d795',
  bambooShade: '#e3b866',
  foam: '#dcedbd',
  foamLight: '#f4fae3',
  matcha: '#8cc06a',
  matchaDark: '#6b9c4c',
  clay: '#fff1dc',
  clayDark: '#ead2b2',
  glaze: '#fbc98a',
  glazeShade: '#efb26c',
  iron: '#6f625f',
  ironLight: '#8d807c',
  water: '#d8eef5',
  heart: '#f29a8b',
  gold: '#fbd868',
  goldShade: '#e9b63f',
  seal: '#e8705f',
  paper: '#fff6e6',
} as const;

/** Dry powder, shade, foam and highlights for the two teas. */
export const MATCHA = { powder: PAINT.matcha, shade: PAINT.matchaDark, foam: PAINT.foam, light: PAINT.foamLight };
export const HOJICHA = { powder: '#a9704a', shade: '#804728', foam: '#d9ab84', light: '#ffe4c7' };
export type TeaPaint = typeof MATCHA | typeof HOJICHA;

/** Rounded system fonts, because the game loads nothing from the internet. */
export const FONT = '"Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", "Nunito", "Quicksand", "Trebuchet MS", sans-serif';
