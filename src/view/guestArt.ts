import type { GuestId } from '../shared/types';
import { ellipse, finish, type Pen } from './ArtSheet';

const cream = '#fff5de', white = '#fffaf1', ink = '#512e22', black = '#453943', gold = '#ffcc55';
type Mark = 'plain' | 'tiger' | 'cap' | 'patch' | 'mask' | 'spots' | 'blaze';
type Pin = 'leaf' | 'flower' | 'ribbon' | 'star' | 'cap' | 'beret' | 'band' | 'straw' | 'wool' | 'goggles' | 'antler' | 'sprout' | 'bell' | 'pencil';
type Coat = readonly [fur: string, patch: string, coat: string, trim: string, mark: Mark, pin?: Pin];

// Fur and clothes carry across the turn, including the markings on the ear and tail.
export const COATS: Record<GuestId, Coat> = {
  kasa: ['#b39e98', '#927b75', '#ffd261', '#eca439', 'plain'],
  mochi: [white, '#e7d3c6', white, white, 'plain'],
  kuri: ['#ffb45f', '#c1713a', '#ffb45f', '#904b39', 'tiger'],
  goma: ['#ffb45f', '#c1713a', '#ffb45f', '#92b581', 'tiger'],
  postie: [black, '#302837', black, '#e2ad72', 'blaze'],
  ohagi: [white, black, white, '#c2423e', 'patch'],
  anko: ['#92544b', '#673837', '#92544b', '#fa7671', 'plain', 'wool'],
  yuzu: ['#fff0d4', '#ffbd75', '#fff0d4', '#99b449', 'tiger', 'leaf'],
  kabocha: ['#f6a541', '#36303d', '#ffc34a', '#e79039', 'cap'],
  yuki: [white, '#a9bcd1', white, '#7ea9d0', 'cap'],
  kumo: [white, '#8ea8c0', '#9db7cc', '#c54d37', 'patch'],
  sakura: [cream, '#f2dacb', '#ffeece', '#b68db7', 'plain', 'flower'],
  tako: ['#ffae54', '#e88932', '#416da1', '#3a516e', 'blaze', 'band'],
  umi: [white, '#704133', '#62cec0', '#ff9681', 'patch'],
  goya: ['#b49e91', '#77604f', '#b49e91', '#99c99c', 'tiger', 'straw'],
  nami: [cream, '#e0bca0', '#70bcee', white, 'mask', 'goggles'],
  tsuyu: [white, '#90aaca', '#78baac', white, 'cap'],
  shika: ['#d4a77f', cream, '#eac296', '#8aaf68', 'spots', 'antler'],
  gen: ['#fff5e6', '#875c4f', '#394c6d', '#fff0dd', 'mask'],
  fuku: [cream, '#ecb782', '#93b86a', '#57815c', 'tiger', 'straw'],
  minato: [white, '#a3b2bc', '#3c5174', '#f6eee3', 'patch', 'cap'],
  kaede: ['#fff4d9', '#905f52', '#f5b551', '#e98343', 'patch', 'sprout'],
  yone: [white, '#ead5c8', '#945b80', '#ffd6a2', 'plain', 'band'],
  haru: ['#dda57a', '#895d44', '#376958', '#f0ab45', 'tiger', 'pencil'],
  natsu: [white, '#94aabc', '#8abfdb', white, 'tiger', 'beret'],
  yama: ['#a7826b', '#724e44', cream, '#d14d46', 'blaze', 'band'],
  ringo: ['#fd8e68', '#cd4d42', gold, '#da4e42', 'blaze', 'sprout'],
  sasa: [white, '#9cb4c6', '#77b48c', white, 'cap', 'ribbon'],
  chiyo: [white, '#9eaeb1', '#84648f', '#7eb583', 'cap', 'straw'],
  mugi: ['#f5be91', '#cf8556', '#5f9276', '#2f654e', 'tiger'],

  momo: ['#ffe5d1', '#d78371', '#479697', '#f5b0a9', 'patch', 'flower'],
  tora: ['#f6ae52', '#904b30', '#374d6b', '#fbd269', 'tiger', 'cap'],
  sora: ['#e9f8ff', '#9bb4d3', '#f78663', '#416e9f', 'cap', 'ribbon'],
  ume: ['#645366', '#49334c', '#c87798', '#ffdc9c', 'blaze', 'flower'],
  nori: [white, '#3f4b44', '#879945', cream, 'patch', 'beret'],
  suzu: ['#f1d6b5', '#c1906e', '#49858a', '#e87268', 'tiger', 'wool'],
  rin: ['#e8dbed', '#8870a2', '#826baa', '#fcc35e', 'cap', 'pencil'],
  mikan: ['#ffb351', '#e37930', '#e36b45', '#99ba45', 'blaze', 'sprout'],
  kai: ['#99b6bd', '#436582', '#376584', '#e8ac40', 'mask', 'goggles'],
  aoi: ['#fff2db', '#596ca1', '#5165a7', '#f3a5a6', 'patch', 'star'],
  fumi: ['#b57551', '#754533', '#8c373e', '#ffda85', 'tiger', 'pencil'],
  hoshi: ['#4a4960', '#272840', '#7164ad', '#ffe396', 'plain', 'star'],
  tama: ['#e6dad0', '#a16b5d', '#538578', '#e5b15e', 'mask', 'bell'],
  kinako: ['#d0995c', white, '#965d4e', '#ffc366', 'spots', 'straw'],
  ame: ['#8aa6c3', '#4e7493', '#e8bd46', '#5c8fc4', 'blaze', 'beret'],
  maru: [white, '#b0c0bb', '#a8c2c1', '#795194', 'tiger', 'wool'],
  kiri: ['#dfe7d2', '#779684', '#526a6c', '#ecb6a0', 'patch', 'leaf'],
  shio: ['#fff8ee', '#98c7d8', '#338da1', '#fff0c9', 'cap', 'band'],
  botan: ['#bb7e78', '#895057', '#aa4773', '#ffbeab', 'mask', 'flower'],
  koi: ['#fff5df', '#eb7651', '#215e70', '#ffc05d', 'patch', 'ribbon'],
};

export function shape(p: Pen, d: string, fill: string | null, stroke: string | null = ink, width = 1.9): void {
  const path = new Path2D(d);
  if (fill) { p.fillStyle = fill; p.fill(path); }
  if (stroke) { p.strokeStyle = stroke; p.lineWidth = width; p.stroke(path); }
}

export function oval(p: Pen, x: number, y: number, rx: number, ry: number, colour: string, stroke: string | null = null, angle = 0): void {
  ellipse(p, x, y, rx, ry, angle);
  finish(p, colour, stroke, 1.65);
}

export function pin(p: Pen, id: GuestId, side: boolean): void {
  const [, , cloth, trim, , kind] = COATS[id];
  if (!kind) return;
  const small = ['leaf', 'flower', 'star', 'ribbon', 'pencil', 'antler', 'bell'].includes(kind);
  p.save();
  p.translate(small ? (side ? -16 : -19) : 0, small ? -40 : -46);
  p.rotate(side ? -0.07 : -0.12);
  switch (kind) {
    case 'leaf':
      shape(p, 'M-5 6 Q-6 -9 14 -8 Q11 6 -5 6Z', '#96bc53');
      shape(p, 'M-8 9 L6 -3', null, ink, 1.3);
      break;
    case 'ribbon':
      shape(p, 'M0 0 Q-15 -14 -10 4 Q-10 9 0 4 Q14 10 11 -4 Q10 -10 0 0Z', trim);
      oval(p, 0, 1, 3, 3, gold, ink);
      break;
    case 'star': shape(p, 'M0 -10 L3 -4 L10 -3 L5 2 L6 9 L0 6 L-7 9 L-6 2 L-11 -3 L-3 -4Z', gold); break;
    case 'flower':
      for (let i = 0; i < 5; i++) {
        oval(p, 0, -5, 4.4, 5, id === 'ume' ? '#ea5978' : '#ffa4ae', ink);
        p.rotate(Math.PI * 0.4);
      }
      oval(p, 0, 0, 3.9, 3.9, gold, ink);
      break;
    case 'pencil': shape(p, 'M-5 7 L3 -10 L8 -13 L8 -7 L0 10Z', '#ffc957'); break;
    case 'bell':
      oval(p, 0, 0, 7, 7, gold, ink);
      shape(p, 'M-5 0 H5 M0 3 V6', null);
      break;
    case 'antler': shape(p, 'M1 6 L-4 -3 L-9 -7 M-4 -3 L-2 -10', null, ink, 4); break;
    case 'wool':
      oval(p, 0, -8, 5, 5, trim, ink);
      shape(p, 'M-15 3 Q-14 -9 0 -8 Q14 -8 15 3 Z', trim);
      shape(p, 'M-17 1 Q0 -3 17 1 V7 Q0 4 -17 7Z', trim);
      break;
    case 'straw':
      oval(p, 0, 3, 26, 4, '#ecc472', ink);
      shape(p, 'M-14 2 Q-9 -12 10 -5 L15 3Z', '#ffe19a');
      break;
    case 'sprout':
      oval(p, 0, 1, 15, 4, '#86ab5b', ink);
      oval(p, -9, -4, 7, 3, '#aaca6e', ink, 0.35);
      break;
    case 'band': shape(p, 'M-27 4 Q-1 -6 27 5 L29 11 Q0 1 -29 10Z', cream); shape(p, 'M-11 2 L-6 6 M-3 1 L2 5 M5 2 L10 6', null, '#de6053', 2.8); break;
    case 'goggles':
      shape(p, 'M-27 7 Q0 -2 24 7', null, ink, 4);
      for (const x of [-8, 9]) { oval(p, x, 5, 8.5, 6, '#77cbe0', ink); shape(p, 'M'+(x-4)+' 6 l4 -4', null, white); }
      break;
    case 'cap':
      shape(p, 'M-13 -7 Q0 -4 14 -7 L10 3 L-9 4Z', cloth);
      oval(p, side ? 7 : 0, 4, 13, 2.6, '#323b54', ink);
      oval(p, 2, -1, 2, 2, gold);
      break;
    case 'beret':
      shape(p, 'M-2 -5 L-1 -9', null, ink, 3);
      oval(p, 0, -1, 14, 6, id === 'natsu' ? '#ee7763' : trim, ink);
      break;
  }
  p.restore();
}

/** Origin at the neck. The silhouette faces right, with a single visible eye
 * and a snout projecting beyond the forehead. The far ear sits behind it. */
export function profileHead(p: Pen, id: GuestId): void {
  const [fur, dark, , , mark] = COATS[id];
  shape(p, 'M-4 -38 Q13 -62 16 -54 Q19 -46 18 -34Z', mark === 'patch' ? dark : fur);
  shape(p, 'M4 -41 L13 -51 L15 -39Z', '#fa9996', null);
  const head = 'M-32 -21 Q-34 -31 -26 -38 Q-27 -58 -21 -56 Q-16 -55 -9 -46 C13 -50 26 -41 30 -28 Q31 -24 36 -21 Q41 -18 36 -11 C31 -1 15 2 -3 1 Q-31 0 -32 -21Z';
  shape(p, head, fur, null);
  p.save();
  p.clip(new Path2D(head));
  if (mark === 'patch' || mark === 'cap') {
    oval(p, -14, -43, mark === 'cap' ? 44 : 24, mark === 'cap' ? 15 : 27, dark);
    if (mark === 'patch') oval(p, -27, -5, 13, 11, id === 'kaede' ? '#efa54e' : dark);
  }
  if (mark === 'mask') oval(p, 25, -19, 22, 14, dark);
  if (mark === 'tiger' || mark === 'spots') {
    for (let i = 0; i < 3; i++) {
      oval(p, 2 + i * 7, -43 + i, 2.3, mark === 'tiger' ? 6 : 2, dark, null, -0.2);
      oval(p, -27 + i, -24 + i * 7, mark === 'tiger' ? 8 : 2, 2, dark, null, 0.18);
    }
  }
  if (mark === 'blaze') shape(p, 'M31 -39 Q28 -20 11 -15 Q-1 -9 9 2 L43 2 V-30Z', cream, null);
  if (mark === 'tiger' || mark === 'mask' || mark === 'spots') oval(p, 34, -10, 13, 10, cream);
  shape(p, 'M-35 -17 Q-16 5 38 -10 L37 6 H-35Z', '#773a2019', null);
  p.restore();
  shape(p, head, null);
  shape(p, 'M-22 -38 Q-23 -51 -20 -51 Q-16 -48 -13 -42Z', '#ff9998', null);
  oval(p, 9, -15, 5, 2.7, '#fa8e8299');
  shape(p, 'M-2 -14 Q-12 -17 -18 -16 M-3 -10 Q-11 -10 -17 -7', null, ink, 1.45);
  shape(p, 'M32 -21 Q41 -23 38 -18 L35 -16Z', ink, ink, 1);
  shape(p, 'M35 -16 Q34 -10 28 -13', null, ink, 1.7);
  pin(p, id, true);
}

export function profileBody(p: Pen, id: GuestId): void {
  const [fur, dark, cloth, trim] = COATS[id];
  const body = 'M-33 -6 Q-36 -18 -24 -32 L-16 -48 H16 C29 -36 25 -18 27 -6 Q27 -1 19 -1 L-24 -1 Q-32 -1 -33 -6Z';
  shape(p, body, cloth);
  shape(p, 'M-24 -31 Q-1 -20 23 -29 L21 -43 L-16 -47Z', trim);
  if (cloth !== fur) {
    shape(p, 'M-28 -26 Q-6 -14 24 -20', null, '#fff5d588', 2.5);
    oval(p, 16, -20, 2, 2, gold, ink);
  }
  shape(p, 'M-33 -7 C-35 -28 -5 -28 -7 -7 L-1 -6 Q2 -4 -1 -1 H-27 Q-32 -1 -33 -7Z', cloth, ink, 1.5);
  if (cloth === fur) shape(p, 'M-31 -14 l7 2 M-32 -9 l5 1', null, dark, 2.5);
  oval(p, 17, -6, 8, 5, fur, ink);
}

export function profileTail(p: Pen, id: GuestId): void {
  const [fur, dark] = COATS[id];
  const tail = 'M3 -3 C-15 2 -21 -9 -17 -22 Q-15 -29 -21 -30 C-30 -31 -31 -14 -24 -4 Q-15 10 3 5 Z';
  shape(p, tail, fur);
  p.save();
  p.clip(new Path2D(tail));
  oval(p, -22, -29, 9, 9, dark);
  shape(p, 'M-28 -15 L-17 -16 M-26 -9 L-17 -11', null, dark, 2.6);
  p.restore();
}
