import type * as Phaser from 'phaser';
import type { DaySnapshot } from '../shared/types';
import { Page } from './Page';

/** What the map asks the day about. */
export interface Road {
  readonly canOpen: (day: number) => boolean;
  readonly wasGold: (day: number) => boolean;
  /** The day that is open right now, or null in the evening. */
  readonly openDay: () => number | null;
}

/** The map of Japan with every chapter, and the days of the chosen one. */
export class MapView extends Page {
  constructor(scene: Phaser.Scene, _road: Road) {
    super(scene, 'The road');
  }

  /** The player tapped a place: a chapter by its number, those still to come after them. */
  choose(_chapter: number): void {}

  /** The player tapped a day of that chapter. */
  pick(_day: number): void {}

  protected touch(_x: number, _y: number): string | null {
    return null;
  }

  protected animate(_day: DaySnapshot, _dt: number): void {}
}
