import type * as Phaser from 'phaser';
import type { DaySnapshot } from '../shared/types';
import { Page } from './Page';

/** The board with small wishes, how far they are, and the coins of the finished ones. */
export class TasksView extends Page {
  constructor(scene: Phaser.Scene) {
    super(scene, 'Tasks');
  }

  flip(_by: 1 | -1): void {}

  protected touch(_x: number, _y: number): string | null {
    return null;
  }

  protected animate(_day: DaySnapshot, _dt: number): void {}
}
