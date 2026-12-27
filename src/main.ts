import * as Phaser from 'phaser';
import { WhiskScene } from './game/WhiskScene';

const scene = new WhiskScene();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#f3ead7',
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
