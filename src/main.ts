import * as Phaser from 'phaser';
import { DayScene } from './game/DayScene';

const scene = new DayScene();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#fdeedd',
  // The scene sizes the canvas itself, to stay sharp on dense screens.
  scale: { mode: Phaser.Scale.NONE, width: 1, height: 1 },
  // Fingers and sound are handled in src/game/PointerInput.ts and src/audio.
  input: { mouse: false, touch: false, keyboard: false },
  audio: { noAudio: true },
  banner: false,
  scene,
});

if (import.meta.env.DEV) {
  Object.assign(window, { __matcha: { snapshot: () => structuredClone(scene.snapshot) } });
}
