import type * as Phaser from 'phaser';
import { TUNING } from '../config/tuning';
import type { GuestId } from '../shared/types';
import { ArtSheet, box } from './ArtSheet';
import { COATS, oval, profileBody, profileHead, profileTail, shape } from './guestArt';
import { CALM, lerp, smooth } from './motion';
import type { SoftCat } from './SoftCat';

type Image = Phaser.GameObjects.Image;
const { profile } = TUNING.acting;

/** The drawings face right. All the pieces turn together about the seat.
 * The eye, muzzle and rim follow the same head pivot, even during a bow. */
export class TeaProfile {
  private readonly art: ArtSheet;
  private readonly tail: Image;
  private readonly body: Image;
  private readonly head: Image;
  private readonly eye: Image;
  private readonly paw: Image;
  private expression = 'open';
  private mouthX = 0;
  private mouthY = 0;
  private side = 1;
  eyeX = 0;
  eyeY = 0;

  constructor(scene: Phaser.Scene, id: GuestId) {
    const art = this.art = new ArtSheet(scene);
    const ink = ['anko', 'postie', 'hoshi', 'gen', 'ume', 'kai', 'botan'].includes(id) ? '#ffdc83' : '#47261e';
    art.add('tail', { left: -32, top: -34, right: 6, bottom: 9 }, p => profileTail(p, id))
      .add('body', { left: -37, top: -51, right: 32, bottom: 2 }, p => profileBody(p, id))
      .add('head', { left: -38, top: -63, right: 42, bottom: 6 }, p => profileHead(p, id))
      .add('paw', box(10, 8), p => oval(p, 0, 0, 8, 6, COATS[id][0], '#512e22'))
      .add('open', box(7), p => {
        oval(p, 0, 0, 3.7, 4.3, ink);
        oval(p, 1, -1.5, 1.2, 1.2, '#fff');
      })
      .add('blink', box(7), p => shape(p, 'M-4 0 Q0 3 4 -1', null, ink, 2.3))
      .add('happy', box(7), p => shape(p, 'M-4 1 Q0 -5 4 1', null, ink, 2.4))
      .add('sad', box(7), p => shape(p, 'M-4 1 Q0 1 4 -3', null, ink, 2.5));
    art.paint(2);
    this.tail = art.image('tail');
    this.body = art.image('body');
    this.head = art.image('head');
    this.eye = art.image('open');
    this.paw = art.image('paw');
  }

  show(cat: SoftCat, side: number, height: number, time: number, sip: number): void {
    const { mesh, pose } = cat;
    const { x, y, depth } = mesh;
    this.side = side;
    const h = height / 100;
    const scale = this.art.unit * h;
    const raise = smooth(sip / profile.atLips);
    const wag = CALM ? 0 : Math.sin(time * profile.pace) * profile.wag;
    this.tail.setVisible(true).setDepth(depth).setScale(side * scale, scale)
      .setPosition(x - side * 27 * h, y - 8 * h).setRotation(side * wag);
    this.body.setVisible(true).setDepth(depth + 0.001).setScale(side * scale, scale)
      .setPosition(x, y).setRotation(pose.sway);
    const angle = pose.tilt + side * (pose.nod * profile.nod - raise * profile.tip);
    const hx = x + h * (pose.sway * 42 + pose.look * profile.glance + side * raise * profile.reach);
    const hy = y - h * (43 + pose.breath * 100);
    this.head.setVisible(true).setDepth(depth + 0.002).setScale(side * scale, scale).setPosition(hx, hy).setRotation(angle);
    const c = Math.cos(angle) * h, s = Math.sin(angle) * h;
    this.eyeX = hx + side * 17 * c + 24 * s;
    this.eyeY = hy + side * 17 * s - 24 * c;
    this.mouthX = hx + side * 31 * c + 12 * s;
    this.mouthY = hy + side * 31 * s - 12 * c;
    const key = mesh.texture.key;
    const expression = raise > profile.closeEyes || key.endsWith('-happy') ? 'happy'
      : key.endsWith('-blink') || key.endsWith('-nap') ? 'blink' : key.endsWith('-sad') ? 'sad' : 'open';
    if (expression !== this.expression) this.art.use(this.eye, this.expression = expression);
    this.eye.setVisible(true).setDepth(depth + 0.003).setScale(side * scale, scale)
      .setPosition(this.eyeX, this.eyeY).setRotation(angle);
    this.paw.setVisible(true).setDepth(depth + 0.004).setScale(side * scale, scale)
      .setPosition(x + side * 24 * h, y - 19 * h).setRotation(0);
  }

  /** Keep the served tea visible all the way up, then tip it towards the muzzle. */
  drink(cup: Image, sip: number, bowl: boolean): void {
    const { side, paw } = this;
    const raise = smooth(sip / profile.atLips);
    const tip = smooth((sip - profile.atLips) / (1 - profile.atLips));
    const targetX = this.mouthX + side * cup.displayWidth * profile.rim;
    const targetY = this.mouthY + cup.displayHeight * profile.bottom;
    cup.setPosition(lerp(cup.x, targetX, raise), lerp(cup.y, targetY, raise))
      .setRotation(-side * tip * (bowl ? profile.bowl : profile.glass));
    paw.setPosition(lerp(paw.x, cup.x - side * cup.displayWidth * profile.grip, raise),
      lerp(paw.y, cup.y - cup.displayHeight * profile.hold, raise));
    paw.setDepth(cup.depth + 0.001).setRotation(cup.rotation);
  }

  hide(): void {
    for (const image of [this.tail, this.body, this.head, this.eye, this.paw]) image.setVisible(false);
  }

  destroy(): void {
    for (const image of [this.tail, this.body, this.head, this.eye, this.paw]) image.destroy();
    this.art.destroy();
  }
}
