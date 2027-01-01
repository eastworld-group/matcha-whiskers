import type * as Phaser from 'phaser';
import type { MuteSwitch } from '../audio/MuteSwitch';
import { CONTEST, type DayPlan, FEATS } from '../config/content';
import { goalPlace, type Layout, onButton } from '../config/layout';
import { TUNING } from '../config/tuning';
import type { ArtName } from '../config/art';
import { genPaws } from '../logic/contest';
import { canPause } from '../logic/DayRun';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import { ArtSheet, box, ellipse, finish, line, type Pen } from './ArtSheet';
import { follow, pop, smooth } from './motion';
import { Crisp, fit, picture, scaleFor, swap } from './pictures';
import { INK, PAINT } from './palette';
import { label, sharpen } from './text';
import { DEPTH, type DayView } from './View';

/** Room for the number of coins beside the coin. */
const AMOUNT_WIDTH = 42;
/** Where the head is in a picture, as shares of it, and how wide the whole picture would be on the pill. */
const CHASEN_HEAD = { left: 0.17, right: 0.85, top: 0, bottom: 0.5, width: 35 };
const GEN_HEAD = { left: 0, right: 1, top: 0, bottom: 0.545, width: 32 };
/** The pill of the contest is wider, and only to the right, where there is room. */
const WIDE = 12;
/** The purse nods for as long as coins fall in. */
const PURSE_SECONDS = 1;

/** The purse, the day's challenge, the sound button, and the day's name when the shutter opens. */
export class HudView implements DayView {
  private readonly art: ArtSheet;
  private readonly purse: Phaser.GameObjects.Container;
  private readonly coin: Phaser.GameObjects.Image;
  private readonly amount: Phaser.GameObjects.Text;
  private readonly goal: Phaser.GameObjects.Container;
  private readonly goalIcon: Phaser.GameObjects.Image;
  /** The two heads on the days of the contest. */
  private readonly small: Crisp;
  private readonly rivals: readonly [Phaser.GameObjects.Image, Phaser.GameObjects.Image];
  private readonly goalCount: Phaser.GameObjects.Text;
  private readonly goalChip: Phaser.GameObjects.Image;
  private readonly goalDone: Phaser.GameObjects.Image;
  private readonly banner: Phaser.GameObjects.Container;
  private readonly title: Phaser.GameObjects.Text;
  private readonly task: Phaser.GameObjects.Text;
  private readonly taskIcon: Phaser.GameObjects.Image;
  private readonly marks: Phaser.GameObjects.Text[];
  private bannerAge = Infinity;
  private bannerSize = 1;
  private goalHop = 0;
  private goalWritten = '';
  private day = 0;
  private readonly help: Phaser.GameObjects.Container;
  private helpHeld = false;
  /** The way to the home page. */
  private readonly pause: Phaser.GameObjects.Container;
  private pauseHeld = false;
  private readonly soundOn: Phaser.GameObjects.Image;
  private readonly soundOff: Phaser.GameObjects.Image;
  private screen: Layout | null = null;
  /** Bigger on a tablet. */
  private ui = 1;
  private shownCoins = 0;
  private written = -1;
  private pressed = false;
  private squeeze = 0;
  /** Word of friends who come together: a slim ribbon on the edge of the counter, so nobody is hidden behind it. */
  private readonly ribbon: Phaser.GameObjects.Container;
  private readonly ribbonText: Phaser.GameObjects.Text;
  private readonly ribbonIcon: Phaser.GameObjects.Image;
  private ribbonAge = Infinity;
  private purseHop = 0;
  private readonly offs: (() => void)[];

  constructor(scene: Phaser.Scene, bus: EventBus<GameEvents>, private readonly mute: MuteSwitch, private readonly days: readonly DayPlan[]) {
    const art = (this.art = new ArtSheet(scene));
    art.add('pill', box(46, 21), (pen) => {
      pen.beginPath();
      pen.roundRect(-43, -18, 86, 36, 18);
      finish(pen, PAINT.cream, INK, 2.6);
    });
    art.add('on', box(24), (pen) => drawSpeaker(pen, true));
    art.add('off', box(24), (pen) => drawSpeaker(pen, false));
    this.coin = picture(scene, 'coin').setPosition(-26, 0);
    this.amount = label(scene, 20).setPosition(13, 0);
    this.purse = scene.add.container(0, 0, [art.image('pill'), this.coin, this.amount]).setDepth(DEPTH.ui);
    art.add('chip', box(46, 18), (pen) => {
      pen.beginPath();
      pen.roundRect(-43, -15, 86, 30, 15);
      finish(pen, PAINT.cream, INK, 2.4);
    });
    // Wider on the days of the contest, with a head at each end.
    for (const [name, fill] of [['chipWide', PAINT.cream], ['chipWideDone', PAINT.foam]] as const)
      art.add(name, box(58, 18), (pen) => {
        pen.beginPath();
        pen.roundRect(-55, -15, 110, 30, 15);
        finish(pen, fill, INK, 2.4);
      });
    art.add('chipDone', box(46, 18), (pen) => {
      pen.beginPath();
      pen.roundRect(-43, -15, 86, 30, 15);
      finish(pen, PAINT.foam, INK, 2.4);
    });
    art.add('banner', box(150, 48), (pen) => {
      pen.beginPath();
      pen.roundRect(-147, -45, 294, 90, 22);
      finish(pen, PAINT.paper, INK, 3);
    });
    this.goalIcon = picture(scene, 'whisk').setOrigin(0.5).setPosition(-22, 0);
    this.goalCount = label(scene, 15).setPosition(14, 0);
    this.goalChip = art.image('chip');
    this.goalDone = art.image('chipDone').setVisible(false);
    this.small = new Crisp(scene);
    this.rivals = [this.small.image('chasen-stand', CHASEN_HEAD.width).setX(WIDE - 40), this.small.image('gen-wait', GEN_HEAD.width).setX(WIDE + 39)];
    for (const one of this.rivals) one.setVisible(false);
    this.goal = scene.add.container(0, 0, [this.goalChip, this.goalDone, this.goalIcon, ...this.rivals, this.goalCount]).setDepth(DEPTH.ui);
    this.title = label(scene, 20).setPosition(0, -18);
    this.task = label(scene, 14).setPosition(16, 14);
    this.taskIcon = picture(scene, 'whisk').setOrigin(0.5).setPosition(-118, 12);
    this.banner = scene.add.container(0, 0, [art.image('banner'), this.title, this.task, this.taskIcon]).setDepth(DEPTH.ui + 1).setVisible(false);
    art.add('help', box(24), (pen) => {
      ellipse(pen, 0, 0, 21, 21);
      finish(pen, PAINT.cream, INK, 2.6);
    });
    const mark = label(scene, 24).setText('?').setPosition(0, 1);
    this.help = scene.add.container(0, 0, [art.image('help'), mark]).setDepth(DEPTH.ui);
    this.marks = [mark];
    art.add('bars', box(24), (pen) => {
      line(pen, [-5, -8, -5, 8], INK, 5.5);
      line(pen, [5, -8, 5, 8], INK, 5.5);
    });
    // Over the story as well, like the mute button.
    this.pause = scene.add.container(0, 0, [art.image('help'), art.image('bars')]).setDepth(DEPTH.mute);
    art.add('ribbon', box(132, 22), (pen) => {
      pen.beginPath();
      pen.roundRect(-129, -18, 258, 36, 18);
      finish(pen, PAINT.foam, INK, 2.6);
    });
    this.ribbonIcon = picture(scene, 'friends').setOrigin(0.5).setPosition(-100, 0);
    this.ribbonText = label(scene, 16).setPosition(14, 0);
    this.marks.push(this.ribbonText);
    this.ribbon = scene.add.container(0, 0, [art.image('ribbon'), this.ribbonIcon, this.ribbonText]).setDepth(DEPTH.ui + 1).setVisible(false);
    this.offs = [
      bus.on('rush', ({ on, count, coins }) => {
        this.ribbonAge = 0;
        this.ribbonText.setText(on ? `${count} friends are coming!` : `Everybody is happy! +${coins}`);
        this.ribbonIcon.setScale(fit(swap(this.ribbonIcon, on ? 'friends' : 'coin').setOrigin(0.5), 50, 30));
      }),
      bus.on('collected', () => (this.purseHop = 1)),
    ];
    this.soundOn = art.image('on').setDepth(DEPTH.mute);
    this.soundOff = art.image('off').setDepth(DEPTH.mute);
  }

  layout(layout: Layout): void {
    this.screen = layout;
    const ui = (this.ui = layout.ui);
    const sharpness = layout.density * ui;
    this.art.paint(sharpness);
    this.small.paint(sharpness);
    showHead(this.rivals[0], CHASEN_HEAD);
    if (this.rivals[1].texture.key !== '__DEFAULT') showHead(this.rivals[1], GEN_HEAD);
    sharpen([this.amount, this.goalCount, this.title, this.task, ...this.marks], sharpness);
    this.help.setPosition(layout.help.x, layout.help.y);
    this.pause.setPosition(layout.pause.x, layout.pause.y);
    const chip = goalPlace(layout);
    this.goal.setPosition(chip.x, chip.y);
    this.bannerSize = Math.min(1.15 * ui, (layout.stage.w - 40) / 300);
    this.banner.setPosition(layout.stage.x + layout.stage.w / 2, layout.view.y + layout.view.h * 0.56);
    this.ribbon.setPosition(layout.stage.x + layout.stage.w / 2, layout.kitchenY - 6);
    this.purse.setPosition(layout.purse.x, layout.purse.y);
    this.coin.setScale(scaleFor(this.coin, 28));
    this.soundOn.setPosition(layout.mute.x, layout.mute.y);
    this.soundOff.setPosition(layout.mute.x, layout.mute.y);
  }

  onMute(x: number, y: number): boolean {
    return this.screen !== null && onButton(this.screen.mute, x, y);
  }

  onHelp(x: number, y: number): boolean {
    return this.screen !== null && onButton(this.screen.help, x, y);
  }

  onGoal(x: number, y: number): boolean {
    if (!this.screen) return false;
    const chip = goalPlace(this.screen);
    const extra = this.goalChip.x * this.ui;
    return onButton({ ...chip, x: chip.x + extra, w: chip.w + 2 * extra }, x, y);
  }

  onPause(x: number, y: number): boolean {
    return this.screen !== null && onButton(this.screen.pause, x, y);
  }

  setPressed(button: 'mute' | 'help' | 'pause' | null): void {
    this.pauseHeld = button === 'pause';
    this.pressed = button === 'mute';
    this.helpHeld = button === 'help';
  }

  update(snapshot: DaySnapshot, dtMs: number): void {
    const { coins, screen, tables } = snapshot;
    const dt = dtMs / 1000;
    // Coins are counted when they are picked up from the table.
    const landed = coins - tables.reduce((sum, table) => sum + table.coins, 0);
    this.shownCoins = follow(this.shownCoins, landed, TUNING.ui.countLag, dt);
    const whole = Math.round(this.shownCoins);
    if (whole !== this.written) {
      this.amount.setText(String((this.written = whole))).setScale(1);
      // A big fortune is written smaller, so it stays clear of the coin.
      this.amount.setScale(Math.min(1, AMOUNT_WIDTH / this.amount.width));
    }
    // The first bowl belongs to the story: no coins, no goals.
    const works = screen === 'service' && !snapshot.tasting;
    this.purseHop = Math.max(0, this.purseHop - dt / PURSE_SECONDS);
    this.purse.setVisible(works).setScale(this.ui * (1 + TUNING.ui.purseHop * Math.abs(Math.sin(this.purseHop * Math.PI * 3)) * (this.purseHop > 0 ? 1 : 0)));
    this.help.setVisible(screen === 'service' && snapshot.tasting !== 'sip');
    this.help.setScale(follow(this.help.scaleX, this.ui * (this.helpHeld ? 1 - TUNING.ui.pressDepth : 1), TUNING.ui.pressLag, dt));
    this.pause.setVisible(canPause(snapshot)).setScale(follow(this.pause.scaleX, this.ui * (this.pauseHeld ? 1 - TUNING.ui.pressDepth : 1), TUNING.ui.pressLag, dt));
    this.showGoal(snapshot, dt);
    this.showBanner(snapshot, dt);
    this.showRibbon(works, dt);

    this.squeeze = follow(this.squeeze, this.pressed ? 1 : 0, TUNING.ui.pressLag, dt);
    this.soundOn.setVisible(!this.mute.muted).setScale(this.ui * this.art.unit * (1 - TUNING.ui.pressDepth * this.squeeze));
    this.soundOff.setVisible(this.mute.muted).setScale(this.ui * this.art.unit * (1 - TUNING.ui.pressDepth * this.squeeze));
  }

  private showGoal(day: DaySnapshot, dt: number): void {
    const { goal, screen, tasting } = day;
    this.goal.setVisible(screen === 'service' && !tasting);
    const done = goal.have >= goal.count;
    const contest = CONTEST.has(day.day);
    const text = contest ? `${goal.have}:${genPaws(day)}` : `${Math.min(goal.have, goal.count)}/${goal.count}`;
    const written = goal.feat + text;
    if (written !== this.goalWritten) {
      this.goalWritten = written;
      this.goalHop = 1;
      this.goalCount.setText(text).setX(contest ? WIDE : 14).setFontSize(contest ? 14 : 15);
      this.art.use(this.goalChip, contest ? 'chipWide' : 'chip').setX(contest ? WIDE : 0);
      this.art.use(this.goalDone, contest ? 'chipWideDone' : 'chipDone').setX(contest ? WIDE : 0);
      this.goalIcon.setVisible(!contest);
      // Gen may have arrived since the last layout. Crop the real portrait.
      if (contest && !this.rivals[1].visible) showHead(this.rivals[1], GEN_HEAD);
      for (const one of this.rivals) one.setVisible(contest);
      this.goalDone.setVisible(done);
      this.goalIcon.setScale(fit(swap(this.goalIcon, FEATS[goal.feat].icon).setOrigin(0.5), 26, 24));
    }
    this.goalHop = Math.max(0, this.goalHop - dt * TUNING.ui.hopSpeed);
    this.goal.setScale(this.ui * (1 + 0.16 * Math.sin(this.goalHop * Math.PI)));
  }

  private showRibbon(works: boolean, dt: number): void {
    const { speed, friends } = TUNING.banner;
    this.ribbonAge = works ? this.ribbonAge + dt : Infinity;
    const shows = this.ribbonAge < friends;
    this.ribbon.setVisible(shows);
    if (shows) this.ribbon.setAlpha(smooth((friends - this.ribbonAge) * speed)).setScale(this.ui * pop(this.ribbonAge * speed));
  }

  private tell(title: string, text: string, icon: ArtName): void {
    this.bannerAge = 0;
    this.title.setText(title).setScale(1);
    this.title.setScale(Math.min(1, 270 / this.title.width));
    this.task.setText(text).setScale(1);
    this.task.setScale(Math.min(1, 220 / this.task.width));
    this.taskIcon.setScale(fit(swap(this.taskIcon, icon).setOrigin(0.5), 34, 34));
  }

  /** The day's name and challenge, for a moment. It never blocks a tap. */
  private showBanner({ screen, day, goal, recipe, tasting }: DaySnapshot, dt: number): void {
    // The page with a new recipe goes first.
    const running = screen === 'service' && !recipe && !tasting;
    if (screen !== 'service') {
      this.day = 0;
      this.bannerAge = Infinity;
    }
    if (running && day !== this.day) {
      this.day = day;
      const plan = this.days.find((one) => one.day === day);
      this.tell(`Day ${day} · ${plan?.title ?? ''}`, `${FEATS[goal.feat].text}${goal.count > 1 ? ` ×${goal.count}` : ''}`, FEATS[goal.feat].icon);
    }
    this.bannerAge += dt;
    const { seconds, speed } = TUNING.banner;
    const shows = running && this.bannerAge < seconds;
    this.banner.setVisible(shows);
    if (!shows) return;
    const out = smooth((seconds - this.bannerAge) * speed);
    this.banner.setAlpha(out).setScale(this.bannerSize * pop(this.bannerAge * speed));
  }

  destroy(): void {
    for (const off of this.offs) off();
    this.goal.destroy();
    this.help.destroy();
    this.pause.destroy();
    this.banner.destroy();
    this.ribbon.destroy();
    this.purse.destroy();
    this.soundOn.destroy();
    this.soundOff.destroy();
    this.small.destroy();
    this.art.destroy();
  }
}

function drawSpeaker(pen: Pen, on: boolean): void {
  ellipse(pen, 0, 0, 21, 21);
  finish(pen, PAINT.cream, INK, 2.6);
  pen.beginPath();
  pen.moveTo(-12, -4);
  pen.lineTo(-7, -4);
  pen.lineTo(0, -10);
  pen.lineTo(0, 10);
  pen.lineTo(-7, 4);
  pen.lineTo(-12, 4);
  pen.closePath();
  finish(pen, INK, INK, 2);
  pen.beginPath();
  if (on) {
    pen.arc(1, 0, 6, -0.8, 0.8);
    pen.moveTo(1 + 11 * Math.cos(-0.8), 11 * Math.sin(-0.8));
    pen.arc(1, 0, 11, -0.8, 0.8);
  } else {
    pen.moveTo(5, -4);
    pen.lineTo(12, 4);
    pen.moveTo(12, -4);
    pen.lineTo(5, 4);
  }
  finish(pen, null, INK, 2.6);
}

/** Only the head of a cat, for the pill of the contest. */
function showHead(image: Phaser.GameObjects.Image, { left, right, top, bottom }: typeof CHASEN_HEAD): void {
  const { width, height } = image;
  image.setOrigin((left + right) / 2, (top + bottom) / 2).setCrop(left * width, top * height, (right - left) * width, (bottom - top) * height);
}
