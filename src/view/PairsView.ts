import type * as Phaser from 'phaser';
import type { ArtName } from '../config/art';
import { REGULARS } from '../config/guests';
import type { Progress } from '../logic/DayRun';
import { type Box, onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import { PAIRS, TeaPairs } from '../logic/TeaPairs';
import type { DaySnapshot } from '../shared/types';
import { box, drawPaw, finish } from './ArtSheet';
import { CALM, smooth } from './motion';
import { Page } from './Page';
import { PairCat } from './PairCats';
import { INK, PAINT } from './palette';
import { fit } from './pictures';

const { pairs: feel, ui } = TUNING;
const CENTRE = 203;
export const HINT: Box = { x: CENTRE, y: 122, w: 216, h: 56 };
export const CARDS: readonly Box[] = Array.from({ length: PAIRS * 2 }, (_, i) =>
  ({ x: -281 + (i % 4) * 96, y: -72 + Math.floor(i / 4) * 92, w: 88, h: 84 }));

// These six are always in the cast. Other pictures are earned by playing, never by downloading.
export const FACES: readonly ArtName[] = ['usucha', 'lantern', 'up-kettle', 'coin', 'tray', 'star'];
const treats = [
  ['dango', 'dango-golden'], ['taiyaki', 'taiyaki-golden'], ['cake', 'cake-slice'], ['strawberry', 'strawberry'],
  ['latte', 'latte'], ['float', 'float'], ['ube', 'ube'], ['chestnut', 'chestnut'], ['pie', 'apple'],
  ['honey', 'honey-pot'], ['spring', 'spring-leaf'], ['zunda', 'zunda'], ['teadumpling', 'teadumpling'],
] as const;

export function pairFaces({ made, friends, best }: Pick<Progress, 'made' | 'friends' | 'best'>): ArtName[] {
  const faces = [...FACES];
  for (const [dish, picture] of treats) if (made?.[dish]) faces.push(picture);
  for (const guest of REGULARS) if (friends?.[guest] !== undefined) faces.push(`${guest}-happy` as ArtName);
  if (best?.[74]) faces.push('message-bag');
  if (best?.[78]) faces.push('up-lights');
  return faces;
}

export class PairsView extends Page {
  private readonly game = new TeaPairs<ArtName>();
  private readonly cards: ReturnType<PairsView['makeCard']>[];
  private readonly hosts: PairCat[];
  private readonly action: Phaser.GameObjects.Container;
  private readonly caption: Phaser.GameObjects.Text;
  private readonly line: Phaser.GameObjects.Text;
  private readonly score: Phaser.GameObjects.Text;
  private unlocked = FACES;
  private time = 0;
  private cheer = 0;

  constructor(scene: Phaser.Scene) {
    super(scene, 'Tea pairs', { x: -323, y: -141 });
    const { panel, art } = this;
    this.card('back', 84, 78, 15, '#a6d3ab', 2.6);
    this.card('inset', 72, 66, 10, null, 2, '#eefadd');
    this.card('face', 84, 78, 15, '#fffdf8', 2.6);
    this.card('found', 84, 78, 15, '#fff0b7', 2.6);
    this.card('shade', 84, 78, 15, INK, 2);
    art.add('print', box(24), p => drawPaw(p, 2, '#517b51'));
    art.add('tick', box(13), p => {
      p.beginPath();
      p.arc(0, 0, 11, 0, Math.PI * 2);
      finish(p, PAINT.matcha, INK, 2);
      p.beginPath();
      p.moveTo(-5, 0);
      p.lineTo(-1, 4);
      p.lineTo(6, -4);
      finish(p, null, '#fff', 3);
    });
    this.cards = CARDS.map((at, i) => this.makeCard(at, i));
    this.score = this.write(17, -51, -141, '');
    this.card('speech', 255, 46, 20, '#fffdf7', 2);
    this.line = this.write(16, CENTRE, -93, '');
    this.hosts = [new PairCat(scene, art, true), new PairCat(scene, art, false)];
    this.card('hint', HINT.w, 49, 24, PAINT.matcha, 2.8);
    this.caption = this.write(19, 0, 0, '');
    this.action = scene.add.container(HINT.x, HINT.y, [art.image('hint'), this.caption]);
    panel.add([this.score, art.image('speech').setPosition(CENTRE, -93), this.line,
      ...this.hosts.map(cat => cat.body), this.write(16, 142, 70, 'Mame'), this.write(16, 264, 70, 'Suzu'), this.action]);
  }

  override show(progress?: Progress): void {
    if (progress) this.unlocked = pairFaces(progress);
    if (!this.game.cards.length) this.deal();
    super.show();
  }

  private makeCard(at: Box, index: number) {
    const { art, scene } = this;
    const icon = scene.add.image(0, 0, 'usucha');
    const gold = art.image('found');
    const tick = art.image('tick').setPosition(31, -28);
    const front = scene.add.container(0, 0, [art.image('face'), gold, icon, tick]);
    const back = scene.add.container(0, 0, [art.image('back'), art.image('inset'), art.image('print')]);
    const body = scene.add.container(at.x, at.y, [art.image('shade').setY(3), front, back]);
    this.panel.add(body);
    return { front, back, body, icon, gold, tick, name: 'card-' + index, flip: 0 };
  }

  private deal(): void {
    this.game.deal(this.unlocked.filter(name => this.scene.textures.exists(name)));
    this.cheer = 0;
    this.cards.forEach((card, i) => {
      card.flip = 0;
      card.icon.setTexture(this.game.cards[i]!).setOrigin(0.5);
      card.icon.setScale(fit(card.icon, 58, 56));
    });
    this.tell();
  }

  private tell(): void {
    const { complete, peeking, found, turns, first, second } = this.game;
    this.score.setText(`${found.size} / ${PAIRS} pairs    ·    Turns ${turns}`);
    this.caption.setText(complete ? 'Play again' : peeking ? 'Have a look…' : 'Peek at cards');
    const words = complete ? (turns === PAIRS && !this.game.peeks ? 'A perfect round!' : 'All six pairs!') :
      peeking ? 'Suzu  ·  Look closely!' : second >= 0 ? 'Suzu  ·  I’ll remember!' :
      first >= 0 ? 'Find its twin' : found.size ? 'Mame  ·  A match!' : 'Turn two cards to match';
    this.line.setText(words).setScale(Math.min(1, 232 / this.line.width), 1);
  }

  play(what: string): 'match' | 'win' | 'tap' | null {
    const { game } = this;
    if (game.busy) return null;
    if (what === 'again' && game.complete) {
      this.deal();
      return 'tap';
    }
    if (what === 'peek' && game.peek()) {
      this.tell();
      return 'tap';
    }
    const result = game.turn(Number(what));
    if (!result) return null;
    this.tell();
    if (result === 'win' || result === 'match') {
      this.cheer = result === 'win' ? feel.win : feel.cheer;
      return result;
    }
    return 'tap';
  }

  protected touch(x: number, y: number): string | null {
    if (this.game.busy) return null;
    if (onButton(HINT, x, y, this.scale)) return this.game.complete ? 'card-again' : 'card-peek';
    for (let i = 0; i < CARDS.length; i++) {
      if (this.game.canTurn(i) && onButton(CARDS[i]!, x, y, this.scale)) return this.cards[i]!.name;
    }
    return null;
  }

  protected animate(_day: DaySnapshot, dt: number): void {
    const { game } = this;
    const busy = game.busy;
    game.step(dt);
    if (busy && !game.busy) this.tell();
    this.time += dt;
    this.cheer = Math.max(0, this.cheer - dt);
    for (const host of this.hosts) host.pose(this.time, this.cheer / feel.cheer, game.first >= 0);
    this.press(this.action, game.complete ? 'card-again' : 'card-peek', dt);
    this.action.setAlpha(game.busy ? 0.7 : 1);
    for (let i = 0; i < this.cards.length; i++) {
      const card = this.cards[i]!;
      const up = game.up(i);
      const found = game.found.has(game.cards[i]!);
      card.flip = CALM ? Number(up) : Math.max(0, Math.min(1, card.flip + (up ? dt : -dt) / feel.flip));
      card.front.setVisible(card.flip >= 0.5);
      card.back.setVisible(!card.front.visible);
      card.gold.setVisible(found);
      card.tick.setVisible(found);
      const size = this.held === card.name ? 1 - ui.pressDepth : 1;
      card.body.setScale(size * Math.max(0.03, Math.abs(1 - 2 * smooth(card.flip))), size);
    }
  }
}
