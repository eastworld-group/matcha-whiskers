import { FEATS } from '../config/content';
import type { Box } from '../config/layout';
import type { DaySnapshot } from '../shared/types';

/** Where everything sits on the pause page, in units of `PAGE`. Pure maths, so it can be checked in a test. */
export const TITLE = { x: -322, y: -138 };
/** Which day it is, and that nothing can be lost. */
export const SAVED = { x: -190, y: -138, w: 440 };

const LEFT = -124;
/** On the left: the big way back into the game, and the way home. */
export const GO = { name: 'stop-go', word: 'Continue', x: LEFT, y: -62, w: 392, h: 92 } as const;
export const HOME = { name: 'stop-home', word: 'Home', x: LEFT, y: 34, w: 392, h: 76 } as const;
const BELOW = { y: 121, h: 66 };
export const AGAIN = { name: 'stop-again', word: 'Start this day again', x: LEFT - 74, w: 244, ...BELOW } as const;
export const RECIPES = { name: 'stop-recipe', word: 'Recipes', x: LEFT + 126, w: 140, ...BELOW } as const;
/** In a story there is nothing to brew, so this takes the place of the two. */
export const SKIP = { name: 'stop-skip', word: 'Skip the story', x: LEFT, w: 392, ...BELOW } as const;

/** On the right: sound and music. */
export const ROWS = [
  { key: 'sound', name: 'set-sound', word: 'Sound', x: 212, y: -50, w: 240, h: 116 },
  { key: 'music', name: 'set-music', word: 'Music', x: 212, y: 86, w: 240, h: 116 },
] as const;
/** Inside such a row. */
export const TRACK = { x: 62, w: 88, h: 40, travel: 23 };

export const QUESTION: Box = { x: 0, y: 0, w: 490, h: 228 };
export const ANSWERS = [
  { name: 'stop-no', word: 'No, go on', x: -96, y: 49, w: 230, h: 64 },
  { name: 'stop-sure', word: 'Yes, start again', x: 127, y: 49, w: 162, h: 56 },
] as const;

export type PauseButton = typeof GO | typeof HOME | typeof AGAIN | typeof RECIPES | typeof SKIP | (typeof ANSWERS)[number];

/** The buttons for what was stopped. The first bowl for Grandma has nothing to start again. */
export function buttonsFor({ screen, tasting }: Pick<DaySnapshot, 'screen' | 'tasting'>): readonly PauseButton[] {
  return screen === 'story' ? [GO, HOME, SKIP] : tasting || screen === 'board' ? [GO, HOME] : [GO, HOME, AGAIN, RECIPES];
}

export const RETURN: Box = { x: 0, y: 119, w: 234, h: 56 };

/** The same three stars and gold requirement as the evening, while there is still time to work on them. */
export function goalRows({ served, totalGuests, foam, goal, hearts }: Pick<DaySnapshot, 'served' | 'totalGuests' | 'foam' | 'goal' | 'hearts'>) {
  return [
    { text: 'Serve every guest', have: served, count: totalGuests },
    { text: 'Serve silky bowls', ...foam },
    { text: FEATS[goal.feat].text, ...goal },
    { text: 'For gold, earn hearts and all three stars', ...hearts },
  ];
}
