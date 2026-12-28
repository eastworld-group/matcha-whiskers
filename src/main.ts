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
  // A picture that hangs is asked for again, and in the end the page offers to try once more.
  loader: { timeout: 60_000, maxRetries: 2 },
  banner: false,
  scene,
});

if (import.meta.env.DEV) {
  Object.assign(window, { __matcha: { snapshot: () => structuredClone(scene.snapshot) } });
}
