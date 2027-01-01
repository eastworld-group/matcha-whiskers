import type { StopId } from '../shared/types';

/**
 * All music of the game, written for it from scratch.
 * A line is read bar by bar, one step after the other: a note such as `G4` starts, `-` holds it, `.` is silence.
 * A bar of four has eight steps, a bar of three has six.
 */
export type Sound = 'koto' | 'kalimba' | 'box' | 'keys' | 'flute' | 'pad' | 'bass' | 'taiko' | 'rim' | 'shaker';
export type ChordId = 'C' | 'Dm' | 'Em' | 'F' | 'G' | 'Am';
// A stop keeps its first theme until a particular event on the road.
export const VARIATIONS = {
  tokyo: [11, 'lastTrain'], kyoto: [21, 'mapleLight'], osaka: [27, 'fireworks'],
  okinawa: [33, 'blueSail'], yame: [39, 'firstRound'], miyajima: [47, 'lowTide'],
  aomori: [60, 'parade'], uji: [66, 'nightHarvest'], quay: [73, 'secondFerry'], yard: [78, 'offDuty'],
} as const satisfies Partial<Record<StopId, readonly [number, string]>>;
export type TuneId = 'story' | 'evening' | 'rain' | StopId | (typeof VARIATIONS)[keyof typeof VARIATIONS][1];

/** Eight bars that belong together. */
export interface Phrase {
  readonly chords: readonly ChordId[];
  readonly line: string;
}

/** One time through a phrase. Without a lead only the others play, and the ear can rest. */
export interface Part {
  readonly phrase: 'theme' | 'answer' | 'own';
  readonly lead?: Sound;
  /** Plays the same line softly, an octave lower. */
  readonly under?: Sound;
  readonly bass?: true;
  readonly beat?: true;
}

export interface Tune {
  readonly bpm: number;
  /** Steps in a bar: 8 or 6. */
  readonly steps: 8 | 6;
  /** The broken chords: who plays them, and which tone of the chord comes on which step. */
  readonly picks: Sound;
  readonly pattern: string;
  readonly own?: Phrase;
  readonly parts: readonly Part[];
}

/** Pitches of each chord as MIDI numbers, lowest first. */
export const CHORDS: Readonly<Record<ChordId, readonly [number, number, number]>> = {
  C: [48, 52, 55], Dm: [50, 53, 57], Em: [52, 55, 59], F: [53, 57, 60], G: [43, 47, 50], Am: [45, 48, 52],
};

/** Grandpa's song. It opens the story, and every place on the way knows it. */
export const THEME: Readonly<Record<8 | 6, Phrase>> = {
  8: {
    chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'C'],
    line: `G4 - C5 - D5 - E5 - | E5 - - D5 C5 - A4 - | A4 - C5 - D5 - C5 - | D5 - - - - - . . |
           G4 - C5 - D5 - E5 - | G5 - - E5 D5 - C5 - | A4 - D5 - C5 - A4 - | C5 - - - - - . .`,
  },
  6: {
    chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'C'],
    line: `G4 - C5 - D5 - | E5 - - D5 C5 - | A4 - C5 - D5 - | D5 - - - . . |
           G4 - C5 - E5 - | G5 - - E5 D5 - | A4 - D5 - C5 - | C5 - - - . .`,
  },
};

/** The answer to it: the part that looks up at the sky. */
export const ANSWER: Readonly<Record<8 | 6, Phrase>> = {
  8: {
    chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'F', 'G'],
    line: `C5 - A4 - C5 - D5 - | D5 - - E5 D5 - - - | G5 - E5 - D5 - E5 - | A5 - - G5 E5 - - - |
           A5 - G5 - E5 - D5 - | G5 - - E5 D5 - - - | C5 - D5 - E5 - C5 - | D5 - - - - - . .`,
  },
  6: {
    chords: ['F', 'G', 'Em', 'Am', 'F', 'G', 'F', 'G'],
    line: `C5 - A4 - C5 - | D5 - - - E5 - | G5 - E5 - D5 - | E5 - - - . . |
           A5 - G5 - E5 - | G5 - - E5 D5 - | C5 - D5 - E5 - | D5 - - - . .`,
  },
};

export const TUNES: Readonly<Record<TuneId, Tune>> = {
  // The two short calls of the last train are answered an octave below.
  lastTrain: {
    bpm: 88, steps: 8, picks: 'keys', pattern: '0.20.12.',
    own: {
      chords: ['C','G','Am','Em','F','C','G','C'],
      line: `G4 G4 . E4 . G4 C5 - | D5 - B4 - . G4 D4 - | A4 A4 . E4 . A4 C5 - | B4 - G4 - - . . . |
             A4 C5 . F5 - E5 C5 - | G4 C5 . E5 - D5 C5 - | B4 - D5 G4 . D5 B4 - | C5 - G4 - E4 - . .`,
    },
    parts: [{ phrase: 'own', lead: 'kalimba', beat: true }, { phrase: 'answer', lead: 'keys', bass: true }, { phrase: 'own' }, { phrase: 'theme', lead: 'box' }],
  },
  // A second pass through the maple garden, with space between the plucks.
  mapleLight: {
    bpm: 62, steps: 8, picks: 'koto', pattern: '0...2.1.',
    own: {
      chords: ['Am','F','Em','Am','Dm','F','Em','Am'],
      line: `A4 - - . E5 - C5 - | A4 - C5 - F5 - - . | E5 - - B4 G4 - . . | A4 - - - . . . . |
             F4 - A4 - D5 - - C5 | A4 - - . F4 - A4 - | B4 - E5 - C5 - B4 - | A4 - - - - . . .`,
    },
    parts: [{ phrase: 'own', lead: 'flute' }, { phrase: 'own', lead: 'box', under: 'koto' }, { phrase: 'answer' }, { phrase: 'theme', lead: 'koto' }],
  },
  fireworks: {
    bpm: 96, steps: 8, picks: 'koto', pattern: '01.2.3.2',
    own: {
      chords: ['C','F','C','G','Am','F','G','C'],
      line: `E4 G4 C5 . G4 C5 E5 . | A4 C5 F5 - . C5 A4 - | G4 C5 E5 . C5 E5 G5 . | D5 - - . B4 G4 . . |
             A4 C5 E5 - A5 - G5 E5 | F5 - E5 C5 . A4 C5 . | D5 G4 D5 . G5 - B4 - | C5 - G4 E4 C4 - . .`,
    },
    parts: [{ phrase: 'own', lead: 'koto', bass: true, beat: true }, { phrase: 'theme', lead: 'flute', beat: true }, { phrase: 'own', bass: true }, { phrase: 'own', lead: 'kalimba' }],
  },
  blueSail: {
    bpm: 82, steps: 6, picks: 'kalimba', pattern: '0.21.2',
    own: {
      chords: ['F','C','F','G','Am','Em','G','C'],
      line: `A4 - C5 F5 - C5 | E5 - C5 G4 - . | A4 - C5 F5 - E5 | D5 - - B4 - . |
             C5 E5 A5 G5 - E5 | B4 - G4 E4 - G4 | B4 D5 G5 D5 - B4 | C5 - - - . .`,
    },
    parts: [{ phrase: 'own', lead: 'koto', beat: true }, { phrase: 'answer', lead: 'flute' }, { phrase: 'own', bass: true }, { phrase: 'theme', lead: 'kalimba', beat: true }],
  },
  firstRound: {
    bpm: 76, steps: 8, picks: 'koto', pattern: '0.1.2..3',
    own: {
      chords: ['Em','Am','F','C','Dm','Am','G','C'],
      line: `E4 - G4 B4 - G4 E4 . | A4 - C5 E5 - C5 A4 . | F4 - A4 C5 - A4 F4 . | E4 - G4 - C5 - - . |
             D5 - A4 F4 - A4 D5 . | E5 - C5 A4 - C5 E5 . | D5 B4 G4 - B4 - D5 - | C5 - - - G4 - . .`,
    },
    parts: [{ phrase: 'own', lead: 'keys', bass: true, beat: true }, { phrase: 'theme', lead: 'koto' }, { phrase: 'own' }, { phrase: 'own', lead: 'flute', under: 'keys' }],
  },
  lowTide: {
    bpm: 60, steps: 6, picks: 'keys', pattern: '0..2.1',
    own: {
      chords: ['Dm','G','C','Am','Dm','F','G','C'],
      line: `F4 - A4 D5 - . | D5 - B4 G4 - . | E4 - G4 C5 - . | C5 - A4 E4 - . |
             F4 - A4 D5 - E5 | F5 - - C5 A4 - | G4 B4 D5 G5 - D5 | C5 - - - . .`,
    },
    parts: [{ phrase: 'own', lead: 'flute' }, { phrase: 'answer', lead: 'kalimba', bass: true }, { phrase: 'own' }, { phrase: 'theme', lead: 'keys' }],
  },
  parade: {
    bpm: 88, steps: 8, picks: 'koto', pattern: '02.30.12',
    own: {
      chords: ['C','C','F','G','Am','F','G','C'],
      line: `G4 . E4 G4 C5 - . G4 | E5 - C5 . G4 - . . | A4 . F4 A4 C5 - . A4 | D5 - B4 . G4 - . . |
             C5 . A4 C5 E5 G5 A5 - | F5 . C5 A4 F4 A4 C5 - | G4 . B4 D5 G5 - D5 B4 | C5 - . G4 C5 - . .`,
    },
    parts: [{ phrase: 'own', lead: 'flute', beat: true, bass: true }, { phrase: 'own', lead: 'koto', beat: true }, { phrase: 'theme', lead: 'keys', bass: true }, { phrase: 'answer' }],
  },
  nightHarvest: {
    bpm: 60, steps: 6, picks: 'koto', pattern: '0..3.1',
    own: {
      chords: ['C','Em','Am','G','F','Dm','G','C'],
      line: `G4 - - E4 G4 - | B4 - - G4 B4 - | E5 - C5 A4 - . | G4 - - - . . |
             A4 - C5 F5 - - | D5 - - A4 F4 - | G4 B4 - D5 B4 - | C5 - - - - .`,
    },
    parts: [{ phrase: 'own', lead: 'box' }, { phrase: 'theme', lead: 'flute' }, { phrase: 'own' }, { phrase: 'answer', lead: 'keys' }],
  },
  secondFerry: {
    bpm: 84, steps: 8, picks: 'kalimba', pattern: '0..21.3.',
    own: {
      chords: ['C','G','Em','Am','F','C','G','C'],
      line: `E4 G4 - . C5 E5 - . | D5 - B4 G4 D4 - . . | G4 B4 - . E5 G5 - . | E5 - C5 A4 E4 - . . |
             F4 A4 C5 - F5 - E5 C5 | G4 - E4 G4 C5 - . . | D5 B4 G4 - D5 B4 G4 - | C5 - - G4 E4 - . .`,
    },
    parts: [{ phrase: 'own', lead: 'box', beat: true }, { phrase: 'theme', lead: 'koto', bass: true }, { phrase: 'own' }, { phrase: 'own', lead: 'flute' }],
  },
  // The garden's falling three notes come back more slowly when Postie sits down.
  offDuty: {
    bpm: 58, steps: 6, picks: 'keys', pattern: '0.2.1.',
    own: {
      chords: ['F','C','Am','Em','F','Dm','G','C'],
      line: `C5 - A4 - F4 - | E4 - - G4 - . | C5 - A4 - E4 - | G4 - - - . . |
             A4 - C5 - F5 - | D5 - A4 - F4 - | G4 - B4 D5 - B4 | C5 - - - - .`,
    },
    parts: [{ phrase: 'own', lead: 'flute', under: 'box' }, { phrase: 'theme', lead: 'keys' }, { phrase: 'answer' }, { phrase: 'own', lead: 'koto' }],
  },
  uji: {
    bpm: 70, steps: 6, picks: 'koto', pattern: '0..2.3',
    own: {
      chords: ['C','Em','F','G','Am','Em','F','C'],
      line: `E4 G4 A4 - . . | G4 B4 D5 - - . | A4 C5 E5 - D5 - | B4 - G4 - . . |
             C5 E5 A5 - - . | G5 - E5 D5 B4 - | A4 - C5 - G4 - | E4 - - - . .`,
    },
    parts: [{ phrase: 'own', lead: 'flute' }, { phrase: 'theme', lead: 'koto' }, { phrase: 'own' }],
  },
  hilltop: {
    bpm: 62, steps: 8, picks: 'keys', pattern: '0...2.1.',
    own: {
      chords: ['F','C','Dm','G','C','Em','Am','G'],
      line: `A4 - - G4 F4 - C5 - | G4 - - - . . E4 - | F4 - A4 - D5 - - C5 | B4 - - - G4 - . . |
             E5 - - D5 C5 - G4 - | B4 - - G4 E4 - . . | A4 - C5 - E5 - G5 - | D5 - - - . . . .`,
    },
    parts: [{ phrase: 'own', lead: 'box' }, { phrase: 'answer' }, { phrase: 'theme', lead: 'keys' }],
  },
  quay: {
    bpm: 82, steps: 8, picks: 'kalimba', pattern: '0.12.1.2',
    own: {
      chords: ['C','Em','F','G','Am','F','G','C'],
      line: `E4 G4 - . C5 - B4 G4 | E4 - G4 B4 - . G4 - | F4 A4 - C5 - A4 G4 F4 | D4 - G4 - - . . . |
             A4 C5 - . E5 - D5 C5 | A4 - F4 G4 A4 - C5 - | B4 - A4 G4 - D4 F4 - | E4 G4 - C5 - - . .`,
    },
    parts: [{ phrase: 'own', lead: 'flute', beat: true }, { phrase: 'theme' }, { phrase: 'own', lead: 'box' }],
  },
  yard: {
    bpm: 64, steps: 6, picks: 'koto', pattern: '0.21.2',
    own: {
      chords: ['F','C','G','Am','F','Em','G','C'],
      line: `C5 - A4 - F4 - | E4 - G4 C5 - . | D5 - B4 A4 G4 - | E5 - - C5 - . |
             A4 - C5 - F5 - | E5 - - B4 G4 - | A4 B4 D5 - G4 - | C5 - - - . .`,
    },
    parts: [{ phrase: 'own', lead: 'box' }, { phrase: 'answer' }, { phrase: 'theme', lead: 'flute', bass: true }],
  },
  teahouse: {
    bpm: 68, steps: 8, picks: 'koto', pattern: '0.2...3.',
    own: {
      chords: ['C','F','C','Em','F','Dm','G','C'],
      line: `G4 - E4 - . G4 C5 - | A4 - F4 - . A4 C5 - | E5 D5 C5 - G4 - - . | B4 - - - . . . . |
             A4 - F4 - C5 - - A4 | F4 - A4 - D5 - . . | G4 - D5 - B4 - G4 - | C5 - - - - - . .`,
    },
    parts: [{ phrase: 'own', lead: 'keys' }, { phrase: 'theme', lead: 'box', bass: true }, { phrase: 'own' }],
  },
  story: {
    bpm: 60, steps: 8, picks: 'koto', pattern: '0..2..3.',
    parts: [{ phrase: 'theme', lead: 'keys' }, { phrase: 'answer', lead: 'flute' }, { phrase: 'theme', lead: 'box', under: 'keys', bass: true }, { phrase: 'answer' }],
  },
  /** A lullaby in three for the shop, the guest book and the garden. */
  evening: {
    bpm: 72, steps: 6, picks: 'keys', pattern: '0.2.3.',
    parts: [{ phrase: 'theme', lead: 'box', bass: true }, { phrase: 'answer', lead: 'kalimba', bass: true }, { phrase: 'theme' }, { phrase: 'answer', lead: 'box', under: 'keys' }],
  },
  /** An old town, deer on the path, and nobody in a hurry. */
  nara: {
    bpm: 72, steps: 8, picks: 'koto', pattern: '0.2.1.3.',
    own: {
      chords: ['G', 'Em', 'C', 'G', 'G', 'Em', 'Am', 'G'],
      line: `D5 - B4 - G4 - A4 - | B4 - - - . . B4 A4 | G4 - E4 - G4 - A4 - | A4 - - - - - . . |
             D5 - B4 - D5 - E5 - | G5 - - E5 D5 - B4 - | C5 - B4 - A4 - E5 - | D5 - - - - - . .`,
    },
    parts: [{ phrase: 'own', lead: 'flute' }, { phrase: 'own', lead: 'koto', bass: true }, { phrase: 'theme', lead: 'flute' }, { phrase: 'own' }, { phrase: 'answer', lead: 'box' }],
  },
  /** Rain on a roof: few notes, a lot of air, and time to listen. */
  rain: {
    bpm: 56, steps: 8, picks: 'keys', pattern: '0...2.3.',
    own: {
      chords: ['F', 'C', 'Dm', 'Am', 'F', 'C', 'Dm', 'G'],
      line: `A4 - - - C5 - . . | G4 - - - - - . . | F5 - - E5 D5 - - - | C5 - - - - - . . |
             A4 - - - C5 - D5 - | E5 - - - G4 - . . | A4 - C5 - D5 - - - | D5 - - - - - . .`,
    },
    parts: [{ phrase: 'own', lead: 'kalimba' }, { phrase: 'own', lead: 'keys', bass: true }, { phrase: 'theme', lead: 'kalimba' }, { phrase: 'own' }, { phrase: 'answer', lead: 'box' }],
  },
  /** Green hills in the morning. A small walk. */
  hills: {
    bpm: 84, steps: 8, picks: 'koto', pattern: '0.2.3.2.',
    own: {
      chords: ['C', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'G'],
      line: `E5 . G5 . E5 D5 C5 . | A4 . C5 . D5 - C5 . | E5 . G5 . A5 - G5 . | D5 - - - . . . . |
             C5 . E5 . G5 - E5 . | A4 . C5 . A4 - C5 . | D5 . E5 . D5 C5 A4 . | G4 - - - . . . .`,
    },
    parts: [
      { phrase: 'own', lead: 'kalimba', bass: true }, { phrase: 'own', lead: 'flute', bass: true, beat: true }, { phrase: 'answer', bass: true },
      { phrase: 'theme', lead: 'kalimba', bass: true, beat: true }, { phrase: 'own' },
    ],
  },
  /** The big city after rain, from a warm window. */
  tokyo: {
    bpm: 80, steps: 8, picks: 'keys', pattern: '0..3.2..',
    own: {
      chords: ['F', 'Em', 'Dm', 'G', 'F', 'Em', 'Dm', 'C'],
      line: `. . A4 C5 E5 - D5 - | . . G4 A4 D5 - E5 - | . . A4 C5 D5 - C5 A4 | G4 - - - - - . . |
             . . A4 C5 E5 - G5 - | E5 - - D5 E5 - . . | . . D5 E5 D5 - C5 A4 | C5 - - - - - . .`,
    },
    parts: [
      { phrase: 'own', lead: 'box', bass: true, beat: true }, { phrase: 'own', lead: 'kalimba', bass: true, beat: true }, { phrase: 'answer', bass: true, beat: true },
      { phrase: 'theme', lead: 'flute', bass: true }, { phrase: 'own', bass: true },
    ],
  },
  /** Snow that falls in three. */
  hokkaido: {
    bpm: 84, steps: 6, picks: 'box', pattern: '0.2.3.',
    own: {
      chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'C'],
      line: `E5 - - - A5 - | G5 - - - E5 - | G4 - C5 - D5 - | D5 - - - . . |
             E5 - - - G5 - | A5 - - - G5 - | D5 - E5 - D5 - | C5 - - - . .`,
    },
    parts: [{ phrase: 'own', lead: 'keys' }, { phrase: 'own', lead: 'flute', bass: true }, { phrase: 'answer' }, { phrase: 'theme', lead: 'keys', bass: true }, { phrase: 'own' }],
  },
  /** A mountain does not hurry. */
  fuji: {
    bpm: 66, steps: 8, picks: 'koto', pattern: '0..2.3..',
    own: {
      chords: ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'],
      line: `C5 - - - D5 - E5 - | G5 - - - - - E5 D5 | E5 - - - D5 - C5 - | A4 - - - - - . . |
             C5 - - - E5 - G5 - | A5 - - G5 D5 - - - | C5 - - - D5 - A4 - | G4 - - - - - . .`,
    },
    parts: [{ phrase: 'own', lead: 'flute' }, { phrase: 'own', lead: 'koto', bass: true }, { phrase: 'theme' }, { phrase: 'theme', lead: 'flute', bass: true }, { phrase: 'answer' }],
  },
  /** Red leaves on a quiet pond, in an old Japanese scale. */
  kyoto: {
    bpm: 66, steps: 8, picks: 'koto', pattern: '0...3.2.',
    own: {
      chords: ['Am', 'Am', 'F', 'Em', 'Am', 'F', 'Dm', 'Am'],
      line: `E5 - - F5 E5 - C5 - | B4 - A4 - - - . . | A4 - C5 - E5 - F5 - | E5 - - - - - . . |
             A5 - - F5 E5 - C5 - | A4 - B4 - C5 - - - | D5 - C5 - A4 - F4 - | E4 - A4 - - - . .`,
    },
    parts: [{ phrase: 'own', lead: 'koto' }, { phrase: 'own', lead: 'flute', bass: true }, { phrase: 'answer' }, { phrase: 'theme', lead: 'koto', bass: true }, { phrase: 'own' }],
  },
  /** Lanterns, stalls and a small drum down the street. */
  osaka: {
    bpm: 92, steps: 8, picks: 'koto', pattern: '0.2.3.2.',
    own: {
      chords: ['C', 'C', 'F', 'G', 'C', 'Am', 'F', 'C'],
      line: `G5 . G5 A5 G5 . E5 . | D5 . E5 . G5 - . . | A5 . A5 G5 A5 . G5 . | D5 - E5 - D5 - . . |
             G5 . G5 A5 G5 . E5 . | D5 . C5 . A4 - . . | C5 . D5 . E5 D5 C5 . | C5 - - - . . . .`,
    },
    parts: [
      { phrase: 'own', lead: 'flute', bass: true, beat: true }, { phrase: 'own', lead: 'kalimba', bass: true, beat: true }, { phrase: 'answer', bass: true },
      { phrase: 'theme', lead: 'flute', under: 'koto', bass: true, beat: true }, { phrase: 'own', bass: true, beat: true },
    ],
  },
  /** Wide green hills in the mist. Slow, and it breathes between the lines. */
  yame: {
    bpm: 66, steps: 8, picks: 'koto', pattern: '0..2.3..',
    own: {
      chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'C'],
      line: `A4 - C5 - D5 - - . | C5 - A4 - - - . . | G4 - C5 D5 E5 - - . | D5 - - - . . . . |
             E5 - D5 - C5 - A4 . | A4 - C5 - D5 - - . | D5 - C5 - A4 G4 - . | C5 - - - - - . .`,
    },
    parts: [
      { phrase: 'own', lead: 'flute' }, { phrase: 'own', lead: 'koto', bass: true }, { phrase: 'answer', bass: true },
      { phrase: 'theme', lead: 'kalimba', under: 'koto', bass: true, beat: true }, { phrase: 'own', lead: 'flute', bass: true },
    ],
  },
  /** A harbour in the afternoon sun: two short calls and an answer, like two boats. */
  hiroshima: {
    bpm: 80, steps: 8, picks: 'koto', pattern: '0.2.3.2.',
    own: {
      chords: ['F', 'C', 'Dm', 'Am', 'F', 'C', 'G', 'C'],
      line: `C5 . A4 - C5 - D5 . | E5 - - D5 C5 - . . | D5 . A4 - D5 - F5 . | E5 - - - . . . . |
             F5 . E5 - C5 - A4 . | G4 - C5 - E5 - D5 . | D5 - B4 - G4 - B4 . | C5 - - - - - . .`,
    },
    parts: [
      { phrase: 'own', lead: 'kalimba', bass: true }, { phrase: 'own', lead: 'flute', bass: true, beat: true }, { phrase: 'answer', bass: true },
      { phrase: 'theme', lead: 'flute', under: 'koto', bass: true, beat: true }, { phrase: 'own', bass: true },
    ],
  },
  /** The water goes, and the water comes. Long notes, and room after each of them. */
  miyajima: {
    bpm: 64, steps: 8, picks: 'koto', pattern: '0..3.2..',
    own: {
      chords: ['Dm', 'Am', 'F', 'C', 'Dm', 'Am', 'G', 'C'],
      line: `D5 - - - F5 - E5 - | C5 - - - A4 - . . | A4 - C5 - F5 - - . | E5 - - - - - . . |
             D5 - - - A5 - G5 - | E5 - - - C5 - . . | D5 - B4 - G4 - A4 . | C5 - - - - - . .`,
    },
    parts: [
      { phrase: 'own', lead: 'flute' }, { phrase: 'own', lead: 'koto', bass: true }, { phrase: 'answer', bass: true },
      { phrase: 'theme', lead: 'box', under: 'koto', bass: true }, { phrase: 'own', lead: 'kalimba', bass: true },
    ],
  },
  /** Even on a night when snow hides the tracks, someone has left a light on for you. */
  nagano: {
    bpm: 62, steps: 8, picks: 'koto', pattern: '0....2..',
    own: {
      chords: ['Em', 'Am', 'Dm', 'G', 'Em', 'F', 'G', 'C'],
      line: `. . B4 - . . E5 - | C5 - - . . . . . | . . A4 - . . D5 - | B4 - - . . . . . |
             . . B4 - E5 - G5 - | A5 - - . F5 - . . | . . D5 - B4 - . . | C5 - - - . . . .`,
    },
    parts: [
      { phrase: 'own', lead: 'box' }, { phrase: 'own', lead: 'koto' }, { phrase: 'theme', lead: 'box', under: 'koto' },
      { phrase: 'own' }, { phrase: 'own', lead: 'box', bass: true },
    ],
  },
  /** Two calls down the street. The flute carries Grandpa's tune back over the drum. */
  aomori: {
    bpm: 76, steps: 8, picks: 'koto', pattern: '0..2..1.',
    own: {
      chords: ['C', 'Am', 'F', 'G', 'C', 'Am', 'G', 'C'],
      line: `. G4 C5 - . G4 C5 - | E5 - - - D5 C5 . . | . A4 C5 - . A4 D5 - | G5 - - E5 D5 - . . |
             . G4 C5 - . C5 E5 - | A5 - - G5 E5 - . . | D5 - G4 - A4 C5 D5 - | C5 - - - - . . .`,
    },
    parts: [
      { phrase: 'own', lead: 'flute', beat: true }, { phrase: 'own', lead: 'koto', bass: true }, { phrase: 'answer' },
      { phrase: 'theme', lead: 'flute', under: 'koto', bass: true, beat: true }, { phrase: 'own', lead: 'flute', bass: true, beat: true },
    ],
  },
  /** The two stars answer one another across a rest, then meet in the last bar. */
  sendai: {
    bpm: 72, steps: 6, picks: 'koto', pattern: '0..2.3',
    own: {
      chords: ['C', 'Em', 'Am', 'G', 'F', 'C', 'G', 'C'],
      line: `E5 . G5 - . . | . . B4 . E5 - | C5 . E5 - . . | . . G4 . D5 - |
             A4 . C5 - E5 . | G5 . E5 - . . | D5 . B4 . G4 . | C5 - - . . .`,
    },
    parts: [
      { phrase: 'own', lead: 'box' }, { phrase: 'own', lead: 'koto' }, { phrase: 'theme', lead: 'box', under: 'koto' },
      { phrase: 'answer' }, { phrase: 'own', lead: 'box', under: 'koto' },
    ],
  },
  /** Slow waves and island strings, in the bright scale of the south: C E F G B. */
  okinawa: {
    bpm: 76, steps: 8, picks: 'koto', pattern: '0.3.2.3.',
    own: {
      chords: ['C', 'F', 'C', 'G', 'F', 'C', 'G', 'C'],
      line: `E5 - F5 G5 - - E5 . | F5 - E5 - C5 - . . | B4 - C5 - E5 F5 E5 - | G4 - B4 - - - . . |
             C5 - E5 F5 - - G5 . | G5 - F5 E5 - - C5 . | B4 - C5 - B4 - G4 - | C5 - - - - - . .`,
    },
    parts: [
      { phrase: 'own', lead: 'koto', bass: true }, { phrase: 'own', lead: 'kalimba', bass: true, beat: true }, { phrase: 'answer', bass: true },
      { phrase: 'theme', lead: 'flute', under: 'koto', bass: true, beat: true }, { phrase: 'own', bass: true },
    ],
  },
};

/** Hand percussion, one mark for each step. `feast` comes on top when friends are here or all lanterns are lit. */
export const BEATS = {
  8: { beat: { shaker: '..x...x.', rim: '....x...' }, feast: { taiko: 'x..x..x.', rim: '..x...xx', shaker: '.x.x.x.x' } },
  6: { beat: { shaker: '..x.x.', rim: '' }, feast: { taiko: 'x...x.', rim: '..x..x', shaker: '.x.x.x' } },
} as const;

/** Every day at four. Excerpts of THEME in eighth notes, end exclusive.
 * First the question and answer. The procession plays all eight bars.
 * The photograph leaves the last C hanging over the silent ninth shot. */
export const FILM_SCORE: readonly (readonly [from: number, to: number, players: readonly Sound[]])[] = [
  [0,32,['koto']], [32,55,['koto','keys']], [0,64,['koto','box','kalimba','keys','flute','pad','bass','shaker','rim','taiko']],
  [0,32,['flute','koto','pad']], [24,64,['koto','box','kalimba','keys','flute','pad','bass','shaker','rim','taiko']],
  [0,32,['koto','keys']], [0,32,['box','keys','flute','bass']], [32,56,['koto']], [0,0,[]], [56,64,['koto']],
];
