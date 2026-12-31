import type { Shot, Speaker } from '../shared/types';

/** A cat in a painting: its middle and its width as shares of the 1024 columns with the cats, its feet and the top of its ears as shares of the height. */
export interface Living {
  readonly who?: Speaker;
  readonly x: number;
  readonly foot: number;
  readonly top: number;
  readonly w: number;
  /** Moves to the music and not only by breathing. */
  readonly dances?: true;
}

/** Something that swings: from its top, or when `top` lies below `end`, from its foot, like steam. */
export interface Swinging {
  readonly x: number;
  readonly top: number;
  readonly end: number;
  readonly w: number;
}

export interface LivingScene {
  readonly cats: readonly Living[];
  readonly swings?: readonly Swinging[];
  /** Sources of steam in the full painting, in pixels. */
  readonly steam?: readonly (readonly [number, number, number])[]; // x, rim, rise
  readonly window?: { x: number; y: number; w: number; h: number };
}

const cat = (who: Speaker | undefined, x: number, foot: number, top: number, w: number): Living => ({ ...(who && { who }), x, foot, top, w });
const dancer = (who: Speaker | undefined, x: number, foot: number, top: number, w: number): Living => ({ ...cat(who, x, foot, top, w), dances: true });
/** The row of paper lanterns over the stage. */
const row = (xs: readonly number[], end: number): Swinging[] => xs.map((x) => ({ x, top: end - 0.12, end, w: 0.1 }));

/** Between the rows of tea, under the straw. */
const HILL: LivingScene = { cats: [cat('fuku', 0.217, 0.764, 0.378, 0.385), cat('grandma', 0.806, 0.709, 0.331, 0.328), cat('chasen', 0.795, 0.92, 0.607, 0.306)] };

/** Who is where in the story paintings, so that they breathe there and move when they speak. Paintings without an entry stand still. */
export const SCENES: Readonly<Partial<Record<Shot, LivingScene>>> = {
  rows: { cats: [cat('chiyo', .24, .57, .27, .34), cat('grandma', .53, .72, .32, .34), cat('chasen', .82, .76, .41, .28)] },
  basket10: { cats: [cat('kiku', .11, .49, .32, .17), cat('chasen', .49, .46, .17, .24), cat('grandma', .77, .51, .17, .29), cat('mugi', .51, .79, .38, .41)] },
  bush: { cats: [cat('chasen', .25, .49, .18, .25), cat('chiyo', .81, .70, .34, .31), cat('grandma', .53, .76, .31, .37)] },
  night88: { cats: [cat('chiyo', .46, .42, .22, .25), cat('chasen', .24, .75, .38, .32), cat('grandma', .75, .74, .34, .34)] },
  hilltop: { cats: [cat('grandma', .23, .75, .33, .35), cat('chasen', .57, .81, .36, .36)] },
  rolling: { cats: [cat('grandma', .28, .65, .45, .27), cat('chasen', .56, .59, .39, .26)] },
  clothagain: { cats: [cat('chasen', .34, .82, .34, .39)] },
  shed10: { cats: [cat('chasen', .26, .87, .43, .35), cat('grandma', .71, .86, .4, .36)] },
  wetagain: { cats: [cat('grandma', .28, .83, .31, .42), cat('chasen', .7, .84, .31, .42)], steam: [[1682,853,140]] },
  gate10: { cats: [cat('goya', .25, .66, .33, .27), cat('yama', .54, .46, .26, .31),
    cat('tetsu', .76, .7, .33, .32), cat('kumo', .46, .88, .42, .38)] },
  porch10: { cats: [cat('grandma', .28, .73, .28, .37), cat('chasen', .69, .75, .26, .39)] },

  rain: { cats: [cat('grandma', 0.56, 0.68, 0.29, 0.42), cat('chasen', 0.32, 0.79, 0.54, 0.24)] },
  spill: { cats: [cat('grandma', 0.3, 0.66, 0.22, 0.42), cat('chasen', 0.67, 0.66, 0.23, 0.36)] },
  promise: { cats: [cat('grandma', 0.35, 0.68, 0.08, 0.46), cat('chasen', 0.73, 0.68, 0.28, 0.4)] },
  goodbye: { cats: [cat('grandma', 0.21, 0.79, 0.38, 0.36), cat('chasen', 0.78, 0.56, 0.34, 0.18)] },
  tokyo: { cats: [cat('chasen', 0.46, 0.548, 0.423, 0.175)], swings: [{ x: 0.89, top: 0.207, end: 0.29, w: 0.07 }] },
  stall: { cats: [cat('tetsu', 0.33, 0.66, 0.39, 0.3), cat('chasen', 0.78, 0.8, 0.45, 0.28)], swings: [{ x: 0.76, top: 0.32, end: 0.44, w: 0.14 }] },
  // Long ago. Whoever remembers looks over the box, so nobody in these pictures has a name.
  ceiling: { cats: [cat(undefined, 0.278, 0.67, 0.3, 0.42), cat(undefined, 0.725, 0.67, 0.325, 0.38)], swings: [{ x: 0.83, top: 0.108, end: 0.27, w: 0.16 }] },
  crossedout: { cats: [cat(undefined, 0.633, 0.69, 0.22, 0.52)], swings: [{ x: 0.17, top: 0.05, end: 0.28, w: 0.18 }] },
  kitchendance: { cats: [dancer(undefined, 0.272, 0.815, 0.29, 0.44), dancer(undefined, 0.716, 0.815, 0.29, 0.44)], swings: [{ x: 0.327, top: 0, end: 0.235, w: 0.18 }] },
  wave: { cats: [cat(undefined, 0.416, 0.705, 0.41, 0.27)], swings: [{ x: 0.68, top: 0.65, end: 0.54, w: 0.12 }], steam: [[2000, 830, 190]] },
  letter: { cats: [cat('chasen', 0.48, 0.8, 0.11, 0.66)], steam: [[880, 850, 205]] },
  reunion: { cats: [cat('grandma', 0.28, 0.78, 0.38, 0.32), cat('chasen', 0.51, 0.78, 0.39, 0.24), cat('tetsu', 0.82, 0.7, 0.36, 0.3)], swings: [{ x: 0.25, top: 0.27, end: 0.35, w: 0.07 }] },
  bowls: { cats: [], swings: [{ x: 0.21, top: 0.1, end: 0.3, w: 0.18 }, { x: 0.5, top: 0.46, end: 0.18, w: 0.36 }], steam: [[330, 575, 330], [685, 575, 330]] },
  map: { cats: [cat('grandma', 0.34, 0.58, 0.18, 0.34), cat('chasen', 0.68, 0.58, 0.18, 0.32)] },
  snow: { cats: [cat('grandma', 0.31, 0.76, 0.32, 0.38), cat('chasen', 0.7, 0.76, 0.33, 0.36)] },
  snowcheese: { cats: [cat('yuki', 0.23, 0.71, 0.35, 0.37), cat('grandma', 0.5, 0.58, 0.2, 0.32), cat('chasen', 0.77, 0.71, 0.38, 0.35)] },
  lodge: { cats: [cat('yuki', 0.36, 0.78, 0.36, 0.36), cat('grandma', 0.77, 0.78, 0.35, 0.36)], window: { x: 381, y: 173, w: 300, h: 223 } },
  carver: { cats: [cat('take', 0.27, 0.73, 0.17, 0.46), cat('chasen', 0.73, 0.73, 0.2, 0.42)] },
  whisk: { cats: [cat('chasen', 0.5, 0.72, 0.05, 0.8)] },
  festival: {
    cats: [dancer('tako', 0.53, 0.56, 0.29, 0.28), cat(undefined, 0.24, 0.83, 0.63, 0.22), cat(undefined, 0.5, 0.83, 0.63, 0.22), cat(undefined, 0.77, 0.83, 0.63, 0.22)],
    swings: row([0.09, 0.22, 0.36, 0.5, 0.64, 0.77, 0.91], 0.13),
  },
  together: { cats: [cat('grandma', 0.3, 0.72, 0.28, 0.46), cat('chasen', 0.68, 0.72, 0.27, 0.42)], swings: row([0.09, 0.22, 0.36, 0.5, 0.64, 0.77, 0.91], 0.13) },
  note: { cats: [cat('grandma', 0.5, 0.61, 0.07, 0.62)], steam: [[327, 999, 193], [692, 999, 193]] },
  ferry: { cats: [cat('grandma', 0.45, 0.71, 0.35, 0.28), cat('chasen', 0.69, 0.71, 0.36, 0.22)] },
  storm: { cats: [cat('grandma', 0.54, 0.76, 0.5, 0.22)] },
  warm: { cats: [cat('chasen', 0.6, 0.61, 0.31, 0.32), cat('grandma', 0.27, 0.82, 0.53, 0.32)] },
  friends: {
    cats: [
      cat('grandma', 0.14, 0.61, 0.47, 0.18), cat('chasen', 0.29, 0.61, 0.46, 0.16), cat('yuki', 0.42, 0.83, 0.63, 0.2), cat('tetsu', 0.59, 0.83, 0.6, 0.18),
      cat('sakura', 0.74, 0.78, 0.56, 0.16), cat('take', 0.91, 0.78, 0.56, 0.16),
    ],
  },
  river: { cats: [cat('grandma', 0.4, 0.73, 0.5, 0.19), cat('chasen', 0.57, 0.73, 0.49, 0.19), cat('tetsu', 0.115, 0.62, 0.43, 0.17), cat('yuki', 0.255, 0.62, 0.44, 0.15), cat('tako', 0.785, 0.665, 0.475, 0.15), cat('sakura', 0.915, 0.665, 0.49, 0.14), cat(undefined, 0.13, 0.735, 0.63, 0.22)] },
  under: { cats: [cat(undefined, 0.31, 0.66, 0.44, 0.38), cat('grandma', 0.78, 0.66, 0.26, 0.34)] },
  sparkler: { cats: [cat('grandma', 0.3, 0.64, 0.1, 0.52), cat('chasen', 0.7, 0.62, 0.32, 0.4)] },
  fog: { cats: [cat('grandma', 0.23, 0.78, 0.53, 0.24), cat('chasen', 0.49, 0.78, 0.53, 0.22), cat('kumo', 0.74, 0.78, 0.53, 0.24)] },
  sunrise: { cats: [cat('grandma', 0.23, 0.78, 0.53, 0.24), cat('chasen', 0.49, 0.78, 0.53, 0.22), cat('kumo', 0.74, 0.78, 0.53, 0.24)] },
  teahouse: { cats: [cat('grandma', 0.28, 0.78, 0.32, 0.38), cat(undefined, 0.71, 0.78, 0.32, 0.4)], swings: [{ x: 0.59, top: 0.02, end: 0.2, w: 0.14 }] },
  dance: {
    cats: [
      dancer('grandma', 0.22, 0.54, 0.3, 0.26), dancer('tako', 0.51, 0.54, 0.25, 0.26), dancer('chasen', 0.8, 0.54, 0.3, 0.24), dancer(undefined, 0.3, 0.83, 0.56, 0.26),
      dancer(undefined, 0.71, 0.83, 0.56, 0.26),
    ],
    swings: row([0.09, 0.22, 0.36, 0.5, 0.64, 0.78, 0.91], 0.1),
  },
  aboard: { cats: [cat('chasen', 0.555, 0.54, 0.35, 0.2), cat('grandma', 0.795, 0.53, 0.37, 0.21)] },
  along: { cats: [cat('chasen', 0.46, 0.548, 0.423, 0.175), cat('grandma', 0.35, 0.548, 0.46, 0.112)], swings: [{ x: 0.89, top: 0.207, end: 0.29, w: 0.07 }] },
  shopping: { cats: [cat('grandma', 0.33, 0.67, 0.29, 0.27), cat('chasen', 0.75, 0.79, 0.4, 0.29)] },
  shelter: { cats: [cat('grandma', 0.194, 0.69, 0.36, 0.27), cat('tsuyu', 0.69, 0.7, 0.36, 0.29)] },
  mend: { cats: [cat('nami', 0.21, 0.48, 0.21, 0.24), cat('umi', 0.48, 0.48, 0.21, 0.23), cat('grandma', 0.79, 0.48, 0.21, 0.23), cat('goya', 0.15, 0.79, 0.5, 0.25), cat('chasen', 0.79, 0.815, 0.5, 0.25)] },
  plank: { cats: [cat('goya', 0.16, 0.81, 0.48, 0.27), cat('chasen', 0.58, 0.79, 0.46, 0.27), cat('nami', 0.85, 0.83, 0.57, 0.22)] },
  button: { cats: [cat('grandma', 0.265, 0.834, 0.305, 0.47), cat('chasen', 0.73, 0.834, 0.27, 0.49)] },
  winter: { cats: [cat('soba', 0.428, 0.775, 0.318, 0.434), cat('grandma', 0.373, 0.315, 0.156, 0.221)], steam: [[741, 880, 185]] },
  // The stranger only shows a back, and nobody knows a name yet.
  nighttrain: { cats: [cat(undefined, 0.226, 0.618, 0.213, 0.408), cat('sumi', 0.769, 0.799, 0.348, 0.428)], steam: [[403, 680, 225]] },
  coin: { cats: [cat(undefined, 0.245, 0.836, 0.501, 0.366), cat('grandma', 0.694, 0.808, 0.307, 0.484)] },
  tin: { cats: [cat('grandma', 0.281, 0.772, 0.298, 0.426), cat('chasen', 0.746, 0.781, 0.298, 0.497)] },
  gold: { cats: [cat('kiku', 0.281, 0.6, 0.241, 0.467), cat('chasen', 0.769, 0.615, 0.365, 0.395)] },
  maples: { cats: [cat('take', 0.156, 0.753, 0.434, 0.277), cat('grandma', 0.457, 0.79, 0.445, 0.31), cat('kiku', 0.792, 0.823, 0.453, 0.338)] },
  nara: { cats: [cat('shika', 0.242, 0.802, 0.432, 0.398), cat('grandma', 0.81, 0.616, 0.261, 0.316)] },
  pillar: { cats: [cat('grandma', 0.158, 0.802, 0.474, 0.282), cat('chasen', 0.5, 0.715, 0.425, 0.369), cat('shika', 0.838, 0.801, 0.495, 0.29)] },
  goldcup: { cats: [cat('grandma', 0.184, 0.787, 0.426, 0.311), cat('chasen', 0.503, 0.787, 0.427, 0.3), cat('kiku', 0.842, 0.768, 0.451, 0.275)], swings: [{ x: 0.36, top: 0.78, end: 0.71, w: 0.1 }] },
  // Seen from behind, so whoever speaks looks over the box as well.
  over: { cats: [cat('grandma', 0.61, 0.75, 0.48, 0.23), cat('chasen', 0.843, 0.745, 0.47, 0.23)] },
  shade: HILL,
  /** The same place in the rain. */
  drizzle: HILL,
  towelback: { cats: [cat('grandma', 0.167, 0.654, 0.318, 0.296), cat('chasen', 0.442, 0.675, 0.401, 0.271), cat('gen', 0.783, 0.843, 0.475, 0.378)] },
  sheet: { cats: [cat('fuku', 0.212, 0.704, 0.332, 0.371), cat('chasen', 0.478, 0.75, 0.468, 0.279), cat('grandma', 0.797, 0.772, 0.372, 0.357)] },
  // The two who watch sit very still in the dark, and only their backs are seen.
  alone: { cats: [cat('gen', 0.504, 0.643, 0.245, 0.393)] },
  contest: { cats: [cat('fuku', 0.509, 0.537, 0.165, 0.3), cat('gen', 0.222, 0.797, 0.328, 0.369), cat('chasen', 0.755, 0.747, 0.364, 0.315)] },
  // She sits far back, so her face looks over the box as well.
  lend: { cats: [cat('grandma', 0.199, 0.617, 0.252, 0.27), cat('gen', 0.743, 0.781, 0.312, 0.376), cat('chasen', 0.354, 0.803, 0.415, 0.285)] },
  swap: { cats: [cat('fuku', 0.509, 0.537, 0.164, 0.3), cat('gen', 0.222, 0.797, 0.325, 0.369), cat('chasen', 0.755, 0.747, 0.362, 0.315)] },
  ribbon: { cats: [cat('fuku', 0.433, 0.555, 0.175, 0.308), cat('gen', 0.196, 0.79, 0.383, 0.327), cat('grandma', 0.793, 0.765, 0.352, 0.332), cat('chasen', 0.524, 0.813, 0.445, 0.296)] },
  farewell: { cats: [cat('fuku', 0.294, 0.429, 0.163, 0.306), cat('gen', 0.243, 0.848, 0.53, 0.447), cat('grandma', 0.83, 0.815, 0.468, 0.306), cat('chasen', 0.58, 0.867, 0.568, 0.292)] },
  wheel: { cats: [cat('chasen', 0.215, 0.773, 0.57, 0.19)] },
  // From behind as well.
  sea: { cats: [cat('grandma', 0.3, 0.87, 0.53, 0.27), cat('chasen', 0.67, 0.87, 0.53, 0.27)] },
  gate: { cats: [cat('goya', 0.38, 0.475, 0.24, 0.2), cat('grandma', 0.4, 0.92, 0.62, 0.28), cat('chasen', 0.75, 0.92, 0.62, 0.25)] },
  boat: { cats: [cat('goya', 0.27, 0.85, 0.48, 0.3), cat('grandma', 0.65, 0.86, 0.49, 0.3)] },
  paw: { cats: [cat('chasen', 0.29, 0.43, 0.14, 0.24), cat('grandma', 0.29, 0.8, 0.47, 0.27), cat('nami', 0.77, 0.74, 0.47, 0.3)] },
  cross: { cats: [cat('grandma', 0.28, 0.6, 0.25, 0.4), cat('chasen', 0.74, 0.6, 0.23, 0.36)], swings: [{ x: 0.23, top: 0.02, end: 0.22, w: 0.28 }] },
  sail: { cats: [cat('goya', 0.16, 0.63, 0.48, 0.18), cat('umi', 0.34, 0.64, 0.5, 0.17), cat('nami', 0.51, 0.64, 0.52, 0.16), cat('chasen', 0.67, 0.62, 0.47, 0.17), cat('grandma', 0.845, 0.62, 0.48, 0.18)] },
  // The harbour and the island.
  harbour: { cats: [cat('minato', 0.264, 0.634, 0.168, 0.378), cat('grandma', 0.800, 0.766, 0.344, 0.342), cat('chasen', 0.491, 0.901, 0.538, 0.292)] },
  bag: { cats: [cat('pon', 0.236, 0.638, 0.218, 0.340), cat('chasen', 0.773, 0.802, 0.335, 0.373)] },
  lemonface: { cats: [cat('minato', 0.592, 0.555, 0.132, 0.341), cat('grandma', 0.246, 0.832, 0.381, 0.376), cat('chasen', 0.795, 0.854, 0.484, 0.295)] },
  ferrygate: { cats: [cat('grandma', 0.210, 0.593, 0.175, 0.338), cat('minato', 0.648, 0.742, 0.272, 0.387)] },
  workshop: { cats: [cat('kaede', 0.500, 0.618, 0.188, 0.351), cat('grandma', 0.204, 0.880, 0.468, 0.334), cat('chasen', 0.783, 0.912, 0.550, 0.291)] },
  paddles: { cats: [cat('kaede', 0.798, 0.625, 0.215, 0.333), cat('grandma', 0.235, 0.756, 0.278, 0.387), cat('chasen', 0.538, 0.847, 0.487, 0.288)] },
  mrrp: { cats: [cat('pon', 0.853, 0.562, 0.258, 0.243), cat('kaede', 0.219, 0.693, 0.249, 0.356), cat('chasen', 0.559, 0.829, 0.410, 0.311)] },
  pier: { cats: [cat('minato', 0.273, 0.663, 0.145, 0.416), cat('pon', 0.743, 0.807, 0.391, 0.309)] },
  late: { cats: [cat('grandma', 0.630, 0.685, 0.301, 0.313), cat('kaede', 0.239, 0.792, 0.335, 0.342), cat('chasen', 0.847, 0.812, 0.508, 0.246)] },
  lantern: { cats: [cat('minato', 0.325, 0.752, 0.349, 0.299), cat('kaede', 0.675, 0.755, 0.357, 0.299)] },
  stand: { cats: [cat('minato', 0.292, 0.640, 0.188, 0.365), cat('kaede', 0.708, 0.640, 0.188, 0.365), cat('pon', 0.791, 0.904, 0.564, 0.254)] },
  kept: { cats: [cat('grandma', 0.489, 0.802, 0.313, 0.396), cat('chasen', 0.813, 0.815, 0.448, 0.293)] },
  // The inn in the snow, and its station. Whoever gets off the train has no name yet.
  inn: { cats: [cat('yone', 0.228, 0.446, 0.265, 0.147), cat('grandma', 0.788, 0.820, 0.409, 0.335), cat('chasen', 0.521, 0.856, 0.552, 0.246), cat('gen', 0.232, 0.822, 0.470, 0.285)] },
  footbath: { cats: [cat('grandma', 0.218, 0.727, 0.315, 0.336), cat('chasen', 0.543, 0.727, 0.385, 0.276), cat('yone', 0.829, 0.725, 0.445, 0.228)] },
  slippers: { cats: [cat('haru', 0.590, 0.562, 0.222, 0.275), cat('natsu', 0.851, 0.572, 0.282, 0.233), cat('gen', 0.160, 0.604, 0.294, 0.251), cat('yone', 0.388, 0.671, 0.451, 0.188)] },
  stove: { cats: [cat('grandma', 0.796, 0.819, 0.379, 0.355), cat('gen', 0.359, 0.850, 0.432, 0.355)] },
  basket: { cats: [cat('grandma', 0.792, 0.617, 0.222, 0.318), cat('gen', 0.235, 0.695, 0.320, 0.308), cat('chasen', 0.614, 0.925, 0.611, 0.254)] },
  guestbook: { cats: [cat('chasen', 0.573, 0.669, 0.366, 0.244), cat('yone', 0.835, 0.720, 0.441, 0.226), cat('grandma', 0.229, 0.805, 0.348, 0.367)] },
  coldpaws: { cats: [cat(undefined, 0.292, 0.725, 0.221, 0.412), cat('yone', 0.672, 0.725, 0.258, 0.381)] },
  woodgame: { cats: [cat('yone', 0.757, 0.399, 0.144, 0.207), cat('haru', 0.312, 0.772, 0.273, 0.405), cat('natsu', 0.740, 0.828, 0.441, 0.346)] },
  deepsnow: { cats: [cat('gen', 0.479, 0.926, 0.245, 0.630)] },
  carried: { cats: [cat('haru', 0.755, 0.519, 0.149, 0.300), cat('yone', 0.457, 0.757, 0.454, 0.248), cat('chasen', 0.235, 0.870, 0.525, 0.275), cat('gen', 0.774, 0.841, 0.422, 0.338)] },
  forty: { cats: [cat('grandma', 0.154, 0.711, 0.395, 0.258), cat('haru', 0.520, 0.732, 0.401, 0.270), cat('natsu', 0.848, 0.690, 0.395, 0.238), cat('chasen', 0.311, 0.855, 0.588, 0.216), cat('gen', 0.806, 0.867, 0.569, 0.241), cat('yone', 0.531, 0.827, 0.608, 0.177)] },
  nightstop: { cats: [cat(undefined, 0.156, 0.400, 0.282, 0.157), cat(undefined, 0.343, 0.400, 0.270, 0.157), cat('kisha', 0.721, 0.519, 0.148, 0.306), cat('gen', 0.235, 0.827, 0.442, 0.314), cat('yone', 0.565, 0.844, 0.565, 0.229)] },
  wetslippers: { cats: [cat(undefined, 0.146, 0.531, 0.268, 0.213), cat(undefined, 0.400, 0.523, 0.265, 0.209), cat(undefined, 0.622, 0.536, 0.258, 0.225), cat(undefined, 0.852, 0.618, 0.346, 0.219), cat('gen', 0.243, 0.702, 0.422, 0.227), cat('yone', 0.530, 0.755, 0.515, 0.193)] },
  blank: { cats: [cat('grandma', 0.236, 0.558, 0.159, 0.324), cat('gen', 0.793, 0.497, 0.154, 0.279), cat('yone', 0.230, 0.866, 0.584, 0.230), cat('chasen', 0.587, 0.889, 0.517, 0.298)] },
  // Aomori. Grandpa on Yama’s shoulder and the crowd have no speaking parts.
  shed: { cats: [cat('yama', 0.517, 0.798, 0.178, 0.525), cat('ringo', 0.840, 0.883, 0.637, 0.198), cat('grandma', 0.152, 0.869, 0.571, 0.240), cat('chasen', 0.354, 0.921, 0.692, 0.183)] },
  bones: {
    cats: [cat('yama', 0.773, 0.765, 0.308, 0.369), cat('grandma', 0.141, 0.865, 0.646, 0.178), cat('chasen', 0.336, 0.910, 0.719, 0.153)],
    swings: [{ x: 0.862, top: 0, end: 0.215, w: 0.17 }],
  },
  peel: {
    cats: [cat('grandma', 0.220, 0.639, 0.229, 0.331), cat('ringo', 0.822, 0.578, 0.288, 0.232), cat('chasen', 0.499, 0.771, 0.361, 0.334)],
    swings: [{ x: 0.8, top: 0.683, end: 0.907, w: 0.105 }],
  },
  shoulders: {
    cats: [
      cat(undefined, 0.106, 0.670, 0.475, 0.156), cat(undefined, 0.875, 0.637, 0.435, 0.162), cat(undefined, 0.173, 0.786, 0.568, 0.174),
      cat(undefined, 0.879, 0.772, 0.556, 0.173), cat('yama', 0.559, 0.888, 0.278, 0.493), cat(undefined, 0.287, 0.567, 0.157, 0.330),
      cat(undefined, 0.105, 0.878, 0.678, 0.160), cat(undefined, 0.877, 0.915, 0.698, 0.175), cat(undefined, 0.281, 0.925, 0.668, 0.204),
      cat(undefined, 0.680, 0.931, 0.666, 0.211), cat(undefined, 0.482, 0.934, 0.718, 0.173),
    ],
  },
  paste: {
    cats: [
      cat(undefined, 0.170, 0.186, 0.097, 0.137), cat('yama', 0.757, 0.737, 0.261, 0.383), cat('grandma', 0.148, 0.837, 0.609, 0.185),
      cat('chasen', 0.413, 0.911, 0.726, 0.151), cat('ringo', 0.631, 0.920, 0.717, 0.167),
    ],
  },
  eleven: {
    cats: [
      cat('grandma', 0.463, 0.535, 0.360, 0.142), cat(undefined, 0.671, 0.499, 0.372, 0.103), cat(undefined, 0.910, 0.450, 0.341, 0.088),
      cat('yama', 0.192, 0.698, 0.327, 0.301), cat(undefined, 0.404, 0.710, 0.582, 0.103), cat(undefined, 0.608, 0.643, 0.522, 0.098),
      cat(undefined, 0.793, 0.587, 0.477, 0.088), cat('ringo', 0.163, 0.926, 0.739, 0.149), cat('chasen', 0.469, 0.863, 0.704, 0.129),
      cat('soba', 0.678, 0.794, 0.647, 0.121), cat('sumi', 0.915, 0.709, 0.583, 0.104),
    ],
  },
  colours: {
    cats: [
      cat('grandma', 0.756, 0.415, 0.117, 0.241), cat('haru', 0.187, 0.675, 0.336, 0.274), cat('natsu', 0.521, 0.566, 0.278, 0.230),
      cat('ohagi', 0.841, 0.719, 0.415, 0.240), cat('chasen', 0.383, 0.738, 0.448, 0.236),
    ],
  },
  torn: { cats: [cat('yama', 0.623, 0.886, 0.462, 0.553), cat('chasen', 0.173, 0.883, 0.586, 0.238)] },
  covered: {
    cats: [
      cat('yama', 0.789, 0.845, 0.481, 0.306), dancer('ringo', 0.102, 0.770, 0.602, 0.136),
      cat('grandma', 0.309, 0.842, 0.632, 0.168), cat('chasen', 0.498, 0.850, 0.655, 0.157),
    ],
  },
  walk: {
    cats: [
      cat('yama', 0.814, 0.854, 0.525, 0.263), dancer('ringo', 0.120, 0.852, 0.695, 0.126), cat(undefined, 0.260, 0.911, 0.775, 0.108),
      cat('grandma', 0.389, 0.932, 0.767, 0.128), cat('chasen', 0.539, 0.931, 0.786, 0.113), cat(undefined, 0.661, 0.918, 0.785, 0.107),
      cat(undefined, 0.779, 0.932, 0.780, 0.120), cat(undefined, 0.912, 0.915, 0.769, 0.116),
    ],
  },
  calling: {
    cats: [
      cat(undefined, 0.068, 0.755, 0.637, 0.095), cat(undefined, 0.930, 0.761, 0.644, 0.094), cat(undefined, 0.161, 0.878, 0.726, 0.122),
      cat(undefined, 0.834, 0.879, 0.730, 0.120), cat('yama', 0.498, 0.922, 0.256, 0.542), cat('chasen', 0.150, 0.511, 0.246, 0.215),
      cat('grandma', 0.834, 0.508, 0.192, 0.257),
    ],
  },
  // Sendai. The streamers part around Sasa and the wishes turn on the bamboo.
  streamers: {
    cats: [cat('sasa', 0.480, 0.759, 0.392, 0.297), cat('grandma', 0.187, 0.928, 0.532, 0.318), cat('chasen', 0.787, 0.920, 0.583, 0.274)],
    swings: [
      { x: 0.065, top: 0.213, end: 0.52, w: 0.11 }, { x: 0.225, top: 0.24, end: 0.497, w: 0.14 }, { x: 0.464, top: 0.235, end: 0.385, w: 0.19 },
      { x: 0.715, top: 0.216, end: 0.509, w: 0.142 }, { x: 0.949, top: 0.23, end: 0.535, w: 0.115 },
    ],
  },
  wishes: {
    cats: [cat('grandma', 0.810, 0.749, 0.352, 0.321), cat('sasa', 0.185, 0.719, 0.360, 0.291), cat('chasen', 0.492, 0.783, 0.446, 0.272)],
    swings: [
      { x: 0.11, top: 0.039, end: 0.099, w: 0.03 }, { x: 0.306, top: 0.096, end: 0.157, w: 0.03 }, { x: 0.179, top: 0.15, end: 0.21, w: 0.03 },
      { x: 0.255, top: 0.23, end: 0.29, w: 0.03 }, { x: 0.116, top: 0.295, end: 0.353, w: 0.03 }, { x: 0.503, top: 0, end: 0.265, w: 0.185 },
    ],
  },
  draw: {
    cats: [cat('grandma', 0.272, 0.756, 0.195, 0.455), cat('chasen', 0.688, 0.795, 0.306, 0.397)],
  },
  lit: {
    cats: [cat('grandma', 0.486, 0.899, 0.435, 0.376), cat('chasen', 0.796, 0.912, 0.544, 0.293)],
    swings: [{ x: 0.168, top: 0.37, end: 0.633, w: 0.236 }, { x: 0.863, top: 0.335, end: 0.479, w: 0.123 }],
  },
};

/** From this width on, as a share of the columns with the cats, a cat is seen from so close that it speaks for itself. */
const CLOSE = 0.275;

/** Whether the one who speaks is big in the painting. Then the same cat does not look over the chat box a second time. */
export const speaksThere = (shot: Shot, who: Speaker): boolean => !!SCENES[shot]?.cats.some((one) => one.who === who && one.w >= CLOSE);
