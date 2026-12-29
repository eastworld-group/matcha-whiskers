import type * as Phaser from 'phaser';
import type { DaySnapshot } from '../shared/types';
import type { MuteSwitch } from '../audio/MuteSwitch';
import { Page } from './Page';

/** Sound, music and vibration, the code that moves a game to another phone, and starting over. */
export class SettingsView extends Page {
  constructor(scene: Phaser.Scene, _mute: MuteSwitch) {
    super(scene, 'Settings');
  }

  /** Asks a second time before everything starts over, or takes the question back. */
  ask(_on: boolean): void {}

  protected touch(_x: number, _y: number): string | null {
    return null;
  }

  protected animate(_day: DaySnapshot, _dt: number): void {}
}
