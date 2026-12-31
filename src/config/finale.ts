import type { ArtName } from './art';
import type { GuestId } from '../shared/types';

/** The crop of garden-back (1000 × 1150). The tree reaches the right edge. */
export const END_HOUSE = { left: .2, top: 0, width: .8, height: 600 / 1150 };
export const FILM = {
  width: 2000, height: 1000, dissolve: .72, calmDissolve: 1, timeout: 4,
  hint: 3.4, press: 9, contact: .36, lifted: 1.35, wordsFade: .35, lettersPerSecond: 16,
  breath: .012, rate: 2.3, sway: 2, billow: .046, flicker: .11,
  step: 2.2, hop: 10, lean: .036, nod: .15, stride: 270, company: 2, gap: 231,
  feet: 735, heightCat: 235, lampX: 91, lampY: 94, lampSize: 1, secret: .75,
  pale: .68, petals: 16, fall: 7, drift: 290, curl: 96, rise: 2.8, steam: 185,
  credits: { speed: 37, gap: 108, size: 74, columns: 10, rows: 3, rowGap: 125, rowRoom: 238 },
  watch: { x: -246, y: -80, w: 146, h: 46 },
  flash: 8.6, sun: 10, fadeAudio: .08, beat: .625,
  sound: {
    wind: [350, 1350, .17, .33, 1.4, .75], flap: [1500, 410, .12, .04, .53, .6],
    shutter: [2200, 590, .13, .006, .12, 1.2], click: [610, 240, .08, .003, .06],
    paw: [390, 195, .12, .009, .12], paint: [940, 430, .08, .012, .15, .8],
    cup: [845, 775, .072, .005, .4], piece: [1170, 1150, .042, .004, .22], delay: .09,
  },
} as const;

export const PARADE: readonly (readonly [string, ...GuestId[]])[] = [
  ['Tokyo', 'goma', 'kuri'], ['Hokkaido', 'yuki', 'kumo'], ['Kyoto', 'tsuyu'],
  ['Osaka', 'tako'], ['Okinawa', 'umi', 'goya'], ['Yame', 'gen'], ['Miyajima', 'minato'],
  ['Nagano', 'haru', 'natsu'], ['Sendai', 'yama', 'sasa'], ['Uji', 'postie', 'chiyo'],
];

export type Painting = Extract<ArtName, `end-${string}`>;
/** Painter canvas sizes. Also used to check the rotated camera footprint. */
type Size = readonly [number, number];
const full: Size = [2000,1000], sky: Size = [2000,1400], square: Size = [900,900], ear: Size = [760,820];
const strip: Size = [1250,1000], paw: Size = [300,420], truck: Size = [1500,1000], crowd: Size = [1800,520];
export const SIZES: Record<Painting,Size> = {
  'end-sky': sky, 'end-valley':[2000,900], 'end-house':[1200,900], 'end-garden-night':full, 'end-door':full,
  'end-back-hana':ear, 'end-back-hana-ear':ear, 'end-back-chasen':ear,
  'end-way-1':strip, 'end-way-2':strip, 'end-way-3':strip, 'end-way-4':strip, 'end-seam':full, 'end-table':sky,
  'end-paw-1':paw,'end-paw-2':paw,'end-paw-3':paw,'end-paw-4':paw,'end-paw-5':paw,'end-paw-6':paw,
  'end-low-sky':sky, 'end-low-truck':truck,'end-low-cloth':truck,'end-cloth-fly':[1700,1000],'end-grass':[2000,420],
  'end-tug-1':[420,380],'end-tug-2':[420,380],'end-paint':[2400,1000],'end-print':[300,280],'end-saucer':[420,260],
  'end-press-1':square,'end-press-2':square,'end-lawn':full,'end-truck':[900,620],'end-crowd-back':crowd,'end-crowd-front':crowd,
  'end-middle':[700,420],'end-mugi-run':[420,420],'end-mugi-fall':[420,420],'end-three':full,'end-three-smile':full,
  'end-clock':square,'end-lemon-1':square,'end-lemon-2':square,'end-drop':[700,700],'end-seven-1':full,'end-seven-2':full,
  'end-sign':full,'end-land':[2000,2200],'end-truck-far':[320,260],'end-clouds':[2000,700],
};

export type Effect = 'light' | 'star' | 'steam' | 'petal' | 'lantern' | 'shadow' | 'flash' | 'hand' | 'sign' | 'shutter' | 'fish' | 'string';
export type Track = readonly (readonly [second: number, value: number])[];
export interface Layer {
  picture: Painting | Effect | 'tetsu-happy';
  x: number; y: number; scale: number; depth: number;
  keys?: Partial<Record<'x' | 'y' | 'angle' | 'scale' | 'opacity', Track>>;
  changes?: readonly (readonly [number, Painting])[];
  motion?: 'breath' | 'walk' | 'sway' | 'steam' | 'billow' | 'flicker' | 'petal';
  /** A separate clock starts on contact with the screen. */
  pressing?: boolean;
}
// The same painted frames belong to the story inventory and to the film's two-shot queue.
export function filmPaintings(layers: readonly Layer[]): Set<ArtName> {
  const names = new Set<ArtName>();
  for (const { picture, changes } of layers) {
    if (picture.startsWith('end-')) names.add(picture as Painting);
    if (changes) for (const [, name] of changes) names.add(name);
  }
  return names;
}

export type Cue = 'bell' | 'cloth' | 'shutter' | 'cup' | 'paw';
export type CameraKey = readonly [time: number, x: number, y: number, zoom: number, tilt: number];
export interface FilmShot {
  seconds: number; still: number; camera: readonly CameraKey[]; layers: Layer[];
  words?: { at: number; who?: string; text: string };
  sounds?: readonly (readonly [number, Cue])[];
  /** Bounds of focal details in world space, while they are the subject. */
  focus: readonly (readonly [from: number, to: number, x: number, y: number, width: number, height: number])[];
}

const layer = (picture: Layer['picture'], x = 1000, y = 500, scale = 1, extra?: Partial<Layer>): Layer =>
  ({ picture, x, y, scale, depth: 1, ...extra });
const light = (x: number, y: number, scale: number, at = 0) =>
  layer('light', x, y, scale, { motion: 'flicker', keys: { opacity: [[at, 0], [at + .8, .86]] } });
const petals = () => Array.from({ length: FILM.petals }, (_, i) =>
  layer('petal', (i * 593) % 2000, (i * 337) % 1200, .55 + i % 4 * .2, { motion: 'petal', depth: 1.2 }));
const paws = Array.from({ length: 6 }, (_, i) => {
  const top = i % 2, at = 4 + (i % 3) * .65 + top * .28;
  return layer(`end-paw-${i + 1}` as Painting, 475 + Math.floor(i / 2) * 515 + top * 60, 0, .94, {
    keys: { angle: [[0, top ? 180 : 0]], y: [[at, top ? -300 : 1300], [at + 1.6, top ? 105 : 810]] },
  });
});
const { contact, lifted, flash, sun } = FILM;

export const FINALE: readonly FilmShot[] = [
  {
    seconds: 10, still: 8, camera: [[0, 1000, 110, 1.04, -.6], [10, 1000, 510, 1.09, 0]],
    focus: [[0, 3, 970, 115, 230, 80], [6, 10, 1000, 570, 380, 192]],
    layers: [
      layer('end-sky', 1000, 300), layer('star', 907, 110, 1, { motion: 'flicker' }), layer('star', 1034, 124, .7, { motion: 'flicker' }),
      layer('end-valley', 1000, 605, 1.04, { depth: .9 }), layer('end-house', 1022, 535, .32),
      ...[0, 1, 2, 3, 4].map(i => light(464 + i * 104, 450 + i * 29, .24, 2 + .65 * i)),
      light(1000, 578, .75, 5.3),
    ],
  },
  {
    seconds: 8, still: 5, camera: [[0, 1000, 500, 1.015, 0], [8, 990, 466, 1.18, .6]],
    focus: [[0, 8, 918, 432, 980, 350]], sounds: [[2, 'bell']],
    words: { at: 2.64, who: 'Hana', text: 'Chasen? Why is it so quiet out there?' },
    layers: [
      layer('end-garden-night', 1000, 500, 1, { depth: .5 }),
      layer('lantern', 1000, 480, .45, { motion: 'sway', keys: { x: [[2, 1220], [8, 910]] } }),
      layer('end-door'), layer('end-back-hana', 485, 708, 1, { depth: 1.4, motion: 'breath', changes: [[2.2, 'end-back-hana-ear']] }),
      layer('end-back-chasen', 1515, 714, 1, { depth: 1.4, motion: 'breath' }),
    ],
  },
  {
    seconds: 20, still: 9, camera: [[0, 4000, 500, 1.01, 0], [20, 1000, 500, 1.01, 0]],
    focus: PARADE.map((_, i) => [2*i, 2*i+2, 3850-i*300, 588, 570, 318]),
    layers: [1, 2, 3, 4].map(i => layer(`end-way-${i}` as Painting, i*1250 - 625, 500, 1.001)),
  },
  {
    seconds: 10, still: 7, camera: [[0, 1000, 466, 1.5, -3], [3, 1000, 500, 1.25, -1], [9, 1000, 500, 1.02, 0]],
    focus: [[0, 4, 1000, 480, 550, 428], [4, 10, 1000, 448, 830, 372]],
    words: { at: 4.6, who: 'Hana', text: 'Drink, my dears. It gets cold.' },
    layers: [
      layer('end-seam'), layer('end-table', 1000, 500, 1, { keys: { opacity: [[2.6, 0], [4.2, 1]] } }),
      ...paws, ...[0, 1, 2].map(i => layer('steam', 942 + i * 54, 466, 1, { motion: 'steam' })),
    ],
  },
  {
    seconds: 13, still: 10, camera: [[0, 828, 570, 1.29, -2], [4, 830, 555, 1.28, -1], [7, 1000, 500, 1.03, 0]],
    focus: [[0, 4, 532, 737, 260, 232], [7, 13, 997, 435, 1120, 465]],
    words: { at: 7, who: 'Hana', text: 'The bones, one keeps. The paint is new.' }, sounds: [[4.05, 'cloth']],
    layers: [
      layer('end-low-sky', 1000, 500, 1, { depth: .55 }), layer('end-low-truck', 1000, 478, .91),
      layer('end-low-cloth', 1000, 478, .91, { keys: { x: [[1, 1000], [1.55, 976], [2.18, 1000], [3.4, 951], [4, 1000]], opacity: [[4.54, 1], [4.74, 0]] } }),
      layer('end-grass', 1000, 830, 1.12, { depth: 1.2, keys: { y: [[4, 830], [7, 778]] } }),
      layer('end-tug-1', 523, 746, .65, { motion: 'breath', changes: [[1.35, 'end-tug-2'], [2.06, 'end-tug-1'], [3, 'end-tug-2'], [4.68, 'end-tug-1']],
        keys: { y: [[4, 746], [7, 693]], angle: [[1, 0], [1.6, -9], [2, 0], [3.4, -14], [4.48, 6], [5, 0]] } }),
      layer('end-cloth-fly', 1000, 490, 1, { motion: 'billow', keys: { opacity: [[4, 0], [4.47, 1], [6.75, 1], [7, 0]],
        scale: [[4, .78], [5.1, 1.7], [7, 1.25]], x: [[4, 880], [5, 1000], [7, 2360]], y: [[5, 490], [7, -810]], angle: [[4, 0], [7, 29]] } }),
      ...petals(),
    ],
  },
  {
    seconds: 14, still: 6, camera: [[0, 785, 462, 1.21, -.5], [4.6, 1140, 488, 1.06, 0]],
    focus: [[0, 2, 802, 404, 615, 287], [3, 14, 1220, 412, 774, 320]],
    words: { at: .9, text: 'That spring, they had both pressed a paw into the wet paint. And beside them, there was still room.' },
    layers: [
      layer('end-paint'), layer('end-saucer', 960, 636, .67, { keys: { x: [[1.6, 445], [3.6, 964]] } }),
      layer('end-print', 1280, 409, .8, { pressing: true, keys: { opacity: [[contact, 0], [contact+.08, 1]] } }),
      layer('end-press-1', 1740, 555, .96, { pressing: true, changes: [[contact, 'end-press-2'], [lifted, 'end-press-1']],
        keys: { x: [[0, 1770], [contact, 1655], [lifted, 1655], [2, 1850]] } }),
      layer('hand', 1280, 409, 1, { keys: { opacity: [[FILM.hint, 0], [FILM.hint+.5, 1]] } }),
    ],
  },
  {
    seconds: 10, still: 8, camera: [[0, 1000, 518, 1.36, 1.2], [7.6, 1000, 500, 1.015, 0]],
    focus: [[0, 3, 1000, 510, 840, 226], [4.5, 10, 1000, 505, 1130, 340]],
    words: { at: 2.3, who: 'Kiku', text: 'Now nobody may breathe, please.' }, sounds: [[flash, 'shutter']],
    layers: [
      layer('end-lawn'), layer('end-house', 795, 338, .69), layer('end-truck', 1435, 398, .62),
      layer('end-crowd-back', 1000, 463, .78, { motion: 'breath' }),
      layer('end-crowd-front', 1000, 556, .78, { motion: 'breath', keys: { x: [[4, 1000], [5.7, 976]] } }),
      layer('end-middle', 1000, 580, .62, { motion: 'breath' }),
      layer('end-mugi-run', 1440, 585, .49, { motion: 'walk', changes: [[4.08, 'end-mugi-fall'], [5.25, 'end-mugi-run']],
        keys: { x: [[0, 1510], [1.25, 1440], [1.72, 1510], [4.4, 1375], [5.7, 1366]], y: [[1, 635], [4, 567], [4.4, 627], [5.7, 585]],
          scale: [[1, .84], [4, .49]], angle: [[4, 0], [4.38, -22], [5.48, 0]] } }),
      layer('string', 1542, 636, 1, { keys: { x: [[0, 1580], [1.25, 1510], [1.72, 1590]], y: [[1.25, 636], [2, 1110]], angle: [[1.25, -21], [2, -2]] } }),
      layer('flash', 1000, 500, 1, { keys: { opacity: [[flash-.07, 0], [flash+.06, .93], [flash+.84, 0]] } }),
    ],
  },
  {
    seconds: 10, still: 8, camera: [[0, 1000, 500, 1.01, 0], [10, 988, 507, 1.085, -.55]],
    focus: [[0, 10, 992, 437, 934, 383]],
    words: { at: 3, who: 'Hana', text: 'There. Now all three of us are in the picture.' },
    layers: [layer('end-three'), layer('end-three-smile', 1000, 500, 1, { keys: { opacity: [[2.4, 0], [3.8, 1]] } }), light(1000, 500, 1.8, 2.4)],
  },
  {
    seconds: 11, still: 9, camera: [[0, 1000, 500, 1.12, 0], [4, 1000, 500, 1.025, 0], [11, 1000, 480, 1.09, 0]],
    focus: [[0, 4, 1000, 467, 500, 545], [4, 11, 1000, 463, 1020, 441]],
    words: { at: 6.7, who: 'Kiku', text: 'Do not throw it away.' }, sounds: [[.8, 'bell'], [3.92, 'cup']],
    layers: [
      layer('end-lawn'), layer('end-house', 1000, 479, 1.36),
      layer('end-clock', 1000, 456, .65, { keys: { opacity: [[1.55, 1], [1.63, 0]] } }),
      layer('end-lemon-1', 1000, 503, .94, { changes: [[2.3, 'end-lemon-2']], keys: { opacity: [[1.55, 0], [1.63, 1], [3.12, 1], [3.2, 0]] } }),
      layer('end-drop', 1000, 420, .59, { keys: { opacity: [[3.12, 0], [3.2, 1]], y: [[3.1, 194], [3.53, 337], [3.94, 739]], angle: [[3.12, -30], [3.95, 70]] } }),
      layer('end-seven-1', 1000, 500, 1, { keys: { opacity: [[3.9, 0], [4, 1]] } }),
      layer('end-seven-2', 1000, 500, 1, { keys: { opacity: [[6, 0], [6.8, 1]] } }),
    ],
  },
  {
    seconds: 16, still: 13, camera: [[0, 1000, 1670, 1.45, 0], [3, 1000, 1670, 1.24, 0], [7, 1000, 1410, 1.15, -.7], [10.85, 1000, 504, 1.015, 0]],
    focus: [[0, 3, 1000, 1670, 810, 135], [4, 7, 1030, 1560, 623, 251], [11, 16, 1000, 412, 373, 338]],
    words: { at: 10.5, text: 'Come again tomorrow, dear. At four.' },
    layers: [
      layer('end-land', 1000, 1100), light(999, 348, 4, sun-.35),
      layer('end-clouds', 1000, 375, 1.2, { depth: .95, keys: { x: [[0, 883], [16, 1165]] } }),
      layer('tetsu-happy', 770, 1576, .12),
      ...[-1, 1].map(side => layer('shutter', 770, 1576, 1, { keys: { x: [[3.1, 770+side*29], [4.6, 770+side*85]] } })),
      ...(['end-truck-far', 'fish'] as const).map(p => layer(p, 1000, 1690, .79, { keys: {
        x: [[3, 1000], [6, 1200], [9, 951], [12, 1140]], y: [[3, 1690], [6, 1520], [9, 1250], [12, 1070]],
        scale: [[3, .79], [6, .55], [9, .27], [12, .1]], angle: [[3, 0], [6, -4], [9, 5], [12, 0]],
      } })),
      ...(['end-sign', 'sign'] as const).map(p => layer(p, 1000, 1670, 1, { keys: { opacity: [[2.5, 1], [3.55, 0]] } })),
    ],
  },
];

export const MOVE = {
  petalTurn: 39, petalSize: 2.65, wispDrift: 27, wispAlpha: .44, tip: 9, finger: 120,
  sole: .44, shadow: 1.24, runUntil: 5.6, trot: 12, bounce: 12, rock: 3, wave: 4, swing: 14, fishX: 83, fishY: -78,
  behind: 85, smaller: .88, big: 1.18, lampTurn: 9, lampLag: .64, lampGlow: .12, groupFade: .4,
  whisper: .82, tilt: .12, turn: .8, stamp: 2.1,
  maxFrame: .1, placeY: -235, creditsY: .45, titleY: .155, tallyY: .735, goY: .885,
} as const;
