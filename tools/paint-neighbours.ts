/** Original sprite sources for the twenty new regulars. With Vite running,
 * import this module in a browser and call sprite(id, pose).toDataURL().
 * After saving the PNGs, run tools/web-pictures.py. See docs/cat-proportions.md. */
import { NEIGHBOURS } from '../src/config/art';
import { COATS, oval, pin, profileTail, shape } from '../src/view/guestArt';

export const ids = NEIGHBOURS;
export const poses = ['wait', 'wait-blink', 'happy', 'sad', 'sip', 'walk', 'step'] as const;
const ink = '#512e22', cream = '#fff5de';

export function sprite(id: typeof ids[number], pose: typeof poses[number]) {
  const walk = pose === 'walk' || pose === 'step';
  const sip = pose === 'sip';
  const happy = pose === 'happy';
  const sad = pose === 'sad';
  const [fur, dark, coat, trim, mark] = COATS[id];
  const canvas = document.createElement('canvas');
  // Render at twice the typical mobile guest height. A full set of 140
  // frames stays under 36 MiB of decoded RGBA even on a long playthrough.
  canvas.width = 245;
  canvas.height = walk ? 280 : 260;
  const p = canvas.getContext('2d')!;
  p.lineJoin = p.lineCap = 'round';
  p.scale(0.5, 0.5);
  p.translate(245, walk ? 546 : 516);
  p.scale(walk ? 4.45 : 5.05, walk ? 4.45 : 5.05);
  if (walk) {
    p.save(); p.translate(-19, -17); p.rotate(-0.18); profileTail(p, id); p.restore();
    for (const side of [-1, 1]) {
      const n = (pose === 'walk' ? 1 : -1) * side;
      p.save(); p.translate(side * 11, -22); p.rotate(n * 0.25);
      shape(p, 'M-7 0 L-6 17 Q-6 24 6 21 Q13 19 7 13 L6 0Z', fur);
      p.restore();
    }
    p.translate(1, -18);
  }
  const body = walk ? 'M-19 -41 C-27 -22 -26 -11 -23 -1 Q1 3 24 -1 Q27 -22 18 -41Z'
    : 'M-20 -46 C-25 -37 -35 -21 -31 -6 Q-30 -2 -24 -2 H25 Q34 -2 31 -15 Q28 -32 19 -46Z';
  shape(p, body, coat);
  p.save(); p.clip(new Path2D(body));
  shape(p, 'M-33 -14 Q0 -9 33 -14', null, trim, 3);
  shape(p, 'M-32 -19 Q0 -14 32 -19', null, '#fff5dd80', 1.6);
  p.restore();
  shape(p, 'M-24 -38 Q0 -26 24 -38 L21 -46 H-20Z', trim);
  if (['momo','rin','nori','fumi','botan'].includes(id)) {
    shape(p, 'M-13 -31 L-19 -9 Q0 -2 19 -9 L13 -31Z', cream);
    oval(p, 0, -15, 4, 3, trim);
    for (const x of [-5,0,5]) oval(p, x, -20 + Math.abs(x) * 0.4, 1.6, 2, trim);
  } else {
    shape(p, 'M-13 -34 Q-2 -22 13 -15 M13 -34 L0 -25', null, trim, 4);
    oval(p, 0, -26, 3.4, 3.4, '#ffcf55', ink);
  }
  if (!walk) for (const x of [-10, 10]) oval(p, x, -6, 8.7, 5.4, fur, ink);
  if (walk) {
    oval(p, -21, pose === 'walk' ? -25 : -16, 6, 6, fur, ink);
    oval(p, 24, pose === 'step' ? -25 : -16, 6, 6, fur, ink);
  }
  p.save();
  p.translate(walk ? 4 : 0, walk ? -41 : -43);
  if (sad) p.rotate(-0.066);
  if (happy) p.rotate(0.045);
  for (const side of [-1,1]) {
    p.save(); p.scale(side,1);
    shape(p, 'M10 -41 Q19 -59 22 -55 Q27 -51 27 -31Z', mark === 'patch' && side < 0 ? dark : fur);
    shape(p, 'M14 -42 Q21 -55 22 -51 L25 -35Z', '#ffa19b', null);
    p.restore();
  }
  const head = 'M-33 -20 C-33 -36 -19 -46 0 -46 C19 -46 33 -35 33 -19 C33 -6 21 1 0 1 C-21 1 -33 -6 -33 -20Z';
  shape(p, head, fur, null);
  p.save(); p.clip(new Path2D(head));
  switch (mark) {
    case 'patch':
      oval(p, -22, -37, 24, 23, dark);
      oval(p, 29, -8, 10, 11, dark);
      break;
    case 'cap':
      oval(p, -17, -46, 25, 19, dark);
      oval(p, 21, -46, 26, 19, dark);
      break;
    case 'mask':
      oval(p, 0, -19, 28, 13, dark);
      oval(p, 0, -12, 11, 8, cream);
      break;
    case 'blaze':
      shape(p, 'M0 -37 C-4 -23 -12 -14 -29 -14 L-23 4 H25 L29 -14 Q4 -16 0 -37Z', cream, null);
      break;
    case 'spots': case 'tiger':
      for (const x of [-8,0,8]) oval(p, x, -42, 2.4, mark === 'tiger' ? 7 : 2, dark, null, -x / 35);
      for (const x of [-1,1]) for (const y of [-20,-14]) oval(p, x*31, y, mark === 'tiger' ? 7 : 2, 2, dark);
      oval(p, 0, -9, 13, 9, cream);
      break;
  }
  shape(p, 'M-34 -17 Q-11 5 34 -14 V6 H-34Z', '#8a432016', null);
  p.restore();
  shape(p, head, null);
  pin(p, id, false);
  for (const side of [-1, 1]) {
    p.save(); p.scale(side,1);
    const light = id === 'hoshi' ? '#ffd963' : ink;
    const eye = 15.5 + (walk ? 4 * side : 0);
    p.save(); p.translate(eye, -20);
    if (happy || sip) shape(p, 'M-5 0 Q0 -8 5 0', null, light, 2.2);
    else if (sad || pose === 'wait-blink') shape(p, 'M-5 0 Q0 4 5 0', null, light);
    else { oval(p, 0, 0, 3.3, 3.6, light); oval(p, -0.9, -1, 0.8, 0.8, '#fffcf4'); }
    if (sad) shape(p, 'M-3 -7 L3 -4', null, ink, 1.7);
    p.restore();
    oval(p, 20, -13, 4, 2.2, '#ff8e8490');
    shape(p, 'M25 -16 L40 -17 M25 -12 L39 -9', null, ink, 1.5);
    p.restore();
  }
  if (walk) p.translate(4,0);
  if (happy) shape(p,'M-5 -12 Q0 3 5 -12Z','#ff9990');
  oval(p, 0, -17, 2.6, 1.9, ink);
  shape(p, 'M0 -16 C0 -11 -5 -11 -6 -14 M0 -16 C0 -11 5 -11 6 -14', null, ink);
  p.restore();
  if (sip) {
    shape(p, 'M-18 -53 Q-17 -30 -2 -30 H2 Q17 -30 18 -53Z',cream);
    oval(p, 0, -53, 18, 5, '#e2e8b9', ink);
    oval(p, 0, -52, 15, 3, '#93b860');
    shape(p, 'M-11 -34 Q0 -30 11 -34 L9 -28 H-9Z','#eecc97');
    for (const x of [-16,16]) oval(p,x,-41,7,6,fur,ink);
  }
  return canvas;
}
