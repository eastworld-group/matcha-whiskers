import type * as Phaser from 'phaser';
import type { Layout } from '../config/layout';
import type { EventBus } from '../shared/events';
import type { DaySnapshot, GameEvents } from '../shared/types';
import type { DayView } from './View';

export type HomeButton = 'home-go' | 'home-map' | 'home-tasks' | 'home-book' | 'home-garden' | 'home-settings';

/** The first thing to see: the truck, Chasen and Hana, one big button to play, and the way to everything else. */
export class HomeView implements DayView {
  private open = false;
  private shown = 0;

  constructor(_scene: Phaser.Scene, _bus: EventBus<GameEvents>) {}

  /** Lies over the game, even if it is just fading out. */
  get visible(): boolean {
    return this.shown > 0;
  }

  /** Hides everything below, which then needs no drawing. */
  get covers(): boolean {
    return this.shown === 1;
  }

  layout(_layout: Layout): void {}

  buttonAt(_x: number, _y: number): HomeButton | null {
    return this.open && this.shown === 1 ? 'home-go' : null;
  }

  setHeld(_button: string | null): void {}

  update({ home }: DaySnapshot, _dtMs: number): void {
    this.open = home;
    this.shown = home ? 1 : 0;
  }

  destroy(): void {}
}
