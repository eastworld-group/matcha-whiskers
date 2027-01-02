import { NEIGHBOURS } from './art';
import type { GuestId } from '../shared/types';

interface Point {
  readonly x: number;
  readonly y: number;
}

const eyes = { left: { x: 0.34, y: 0.375 }, right: { x: 0.66, y: 0.375 }, size: 0.077 };
const neighbours = Object.fromEntries(NEIGHBOURS.map(id => [id, eyes])) as Record<typeof NEIGHBOURS[number], typeof eyes>;

/** Centres and mean eye width in each picture (the waiting pose from Nagano on, otherwise happy), as shares of the canvas. */
export const EYES: Readonly<Record<GuestId, { left: Point; right: Point; size: number }>> = {
  ...neighbours,
  yama: { left: { x: 0.3403, y: 0.3518 }, right: { x: 0.6597, y: 0.3518 }, size: 0.0529 },
  ringo: { left: { x: 0.3403, y: 0.3607 }, right: { x: 0.6597, y: 0.3607 }, size: 0.0870 },
  sasa: { left: { x: 0.3403, y: 0.3464 }, right: { x: 0.6597, y: 0.3464 }, size: 0.0870 },
  chiyo: { left: { x: 0.3403, y: 0.3464 }, right: { x: 0.6597, y: 0.3464 }, size: 0.0529 },
  mugi: { left: { x: 0.3403, y: 0.3464 }, right: { x: 0.6597, y: 0.3464 }, size: 0.0832 },
  anko: { left: { x: 0.3383, y: 0.5205 }, right: { x: 0.6558, y: 0.5205 }, size: 0.1282 },
  fuku: { left: { x: 0.3403, y: 0.3411 }, right: { x: 0.6597, y: 0.3411 }, size: 0.1172 },
  gen: { left: { x: 0.3403, y: 0.3500 }, right: { x: 0.6597, y: 0.3500 }, size: 0.1021 },
  goma: { left: { x: 0.3451, y: 0.3554 }, right: { x: 0.6540, y: 0.3554 }, size: 0.0637 },
  goya: { left: { x: 0.3384, y: 0.3491 }, right: { x: 0.6654, y: 0.3491 }, size: 0.1172 },
  haru: { left: { x: 0.3403, y: 0.3518 }, right: { x: 0.6597, y: 0.3518 }, size: 0.0529 },
  kabocha: { left: { x: 0.3433, y: 0.3723 }, right: { x: 0.6540, y: 0.3723 }, size: 0.1241 },
  kaede: { left: { x: 0.3403, y: 0.3429 }, right: { x: 0.6597, y: 0.3429 }, size: 0.1172 },
  kasa: { left: { x: 0.3431, y: 0.3509 }, right: { x: 0.6560, y: 0.3509 }, size: 0.1219 },
  kumo: { left: { x: 0.3440, y: 0.3348 }, right: { x: 0.6541, y: 0.3348 }, size: 0.1172 },
  kuri: { left: { x: 0.3381, y: 0.3518 }, right: { x: 0.6610, y: 0.3518 }, size: 0.1089 },
  minato: { left: { x: 0.3393, y: 0.3429 }, right: { x: 0.6597, y: 0.3429 }, size: 0.1181 },
  mochi: { left: { x: 0.3390, y: 0.4295 }, right: { x: 0.6593, y: 0.4295 }, size: 0.0537 },
  nami: { left: { x: 0.3384, y: 0.3491 }, right: { x: 0.6654, y: 0.3491 }, size: 0.1172 },
  natsu: { left: { x: 0.3403, y: 0.3518 }, right: { x: 0.6597, y: 0.3518 }, size: 0.0718 },
  ohagi: { left: { x: 0.3386, y: 0.4491 }, right: { x: 0.6502, y: 0.4491 }, size: 0.1176 },
  postie: { left: { x: 0.3490, y: 0.2652 }, right: { x: 0.6510, y: 0.2652 }, size: 0.0625 },
  sakura: { left: { x: 0.3488, y: 0.3464 }, right: { x: 0.6512, y: 0.3464 }, size: 0.1191 },
  shika: { left: { x: 0.3403, y: 0.3429 }, right: { x: 0.6597, y: 0.3429 }, size: 0.1134 },
  tako: { left: { x: 0.3403, y: 0.3446 }, right: { x: 0.6597, y: 0.3446 }, size: 0.1172 },
  tsuyu: { left: { x: 0.3412, y: 0.3473 }, right: { x: 0.6588, y: 0.3473 }, size: 0.1078 },
  umi: { left: { x: 0.3384, y: 0.3500 }, right: { x: 0.6654, y: 0.3500 }, size: 0.1172 },
  yone: { left: { x: 0.3403, y: 0.3589 }, right: { x: 0.6597, y: 0.3589 }, size: 0.0907 },
  yuki: { left: { x: 0.3403, y: 0.3446 }, right: { x: 0.6597, y: 0.3446 }, size: 0.1172 },
  yuzu: { left: { x: 0.3464, y: 0.4196 }, right: { x: 0.6456, y: 0.4196 }, size: 0.1296 },
};
