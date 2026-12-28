/** What the music is made of: scales, chords, tunes, left hands, and the moods that put them together. compose.ts turns this into notes.
 *  Change something here, then run `node scripts/music.mjs` to check it and `scripts/hear.mjs` to let the listening model hear it. */
export type Player = 'piano' | 'strings' | 'trembling' | 'plucked' | 'chimes';

export const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10];
/** What's in a chord, in half steps above its root. */
export const CHORDS: Record<string, number[]> = {
  '': [0, 4, 7], add9: [0, 4, 7, 2], maj7: [0, 4, 7, 11], maj9: [0, 4, 7, 11, 2], '6': [0, 4, 7, 9], '69': [0, 4, 7, 9, 2], '7': [0, 4, 7, 10],
  m: [0, 3, 7], madd9: [0, 3, 7, 2], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 2], m6: [0, 3, 7, 9],
  mb6: [0, 3, 7, 8], mM7: [0, 3, 7, 11], '5': [0, 7], sus: [0, 5, 7], sus2: [0, 2, 7], '7sus': [0, 5, 7, 10], dim7: [0, 3, 6, 9],
};

/** Every simulation gets one of these: two ideas that belong together, a bar each, first in four beats and then the same thing in three.
 *  A number is a step of the scale, up or down from the note the bar starts on. After the colon: how many beats. r is a rest. */
export const TUNES: [string, string, string, string][] = [
  ['0:1 1:1 2:2', '4:1.5 3:.5 2:2', '0:1 1:1 2:1', '4:1.5 3:.5 2:1'],                       // climbs three steps, comes down again
  ['0:1 4:2 3:1', '2:1 1:1 0:2', '0:1 4:2', '2:1 1:1 0:1'],                                 // reaches up a fifth, walks home
  ['r:1 0:1 2:1 1:1', '0:3 r:1', 'r:1 0:1 2:1', '0:2 r:1'],                                 // comes in late, then holds one note
  ['2:1 1:.5 0:.5 2:2', '4:2 2:2', '2:1 1:.5 0:.5 2:1', '4:2 2:1'],                         // a little turn, two long notes
  ['0:2 2:1 1:1', 'r:2 0:1 1:1', '0:2 2:1', 'r:1 0:1 1:1'],                                 // a long breath, a pickup
  ['r:.5 0:.5 1:.5 2:.5 4:2', '3:1 2:1 0:2', '0:.5 1:.5 2:.5 4:1.5', '3:1 2:1 0:1'],       // runs up to a long note
  ['0:.5 2:.5 4:1 3:2', '1:1 0:3', '0:.5 2:.5 4:2', '1:1 0:2'],                             // opens like a hand, then a sigh
  ['2:1.5 4:.5 1:2', '0:1 -1:1 0:2', '2:1.5 4:.5 1:1', '0:1 -1:1 0:1'],                     // looks up, looks down
  ['5:1 4:1 2:2', '0:1 1:1 2:1 r:1', '5:1 4:1 2:1', '0:1 1:1 2:1'],                         // falls first, then climbs
  ['0:1 5:3', '4:1 3:1 2:2', '0:1 5:2', '4:1 3:1 2:1'],                                     // one big reach
  ['0:3 1:1', '2:3 r:1', '0:2 1:1', '2:3'],                                                 // hardly moves
  ['4:1 2:1 3:1 1:1', '0:2 r:2', '4:1 2:1 3:1', '0:2 r:1'],                                 // steps down in pairs, stops
  ['0:1.5 0:.5 2:1 1:1', '4:2 3:1 r:1', '0:1.5 0:.5 2:1', '4:2 3:1'],                       // says the same note twice
  ['r:1 4:1.5 3:.5 2:1', '2:2 0:2', 'r:1 4:1 3:1', '2:1 0:2'],                              // starts high, in the middle of the bar
  ['2:2 0:1 1:1', 'r:1 2:1 4:2', '2:2 1:1', 'r:1 2:1 4:1'],                                 // rocks, then asks
  ['0:1 2:1 4:1 r:1', '5:1.5 4:.5 2:2', '0:1 2:1 4:1', '5:1.5 4:.5 2:1'],                   // three steps up and a pause
];
/** Four bars of tune: which idea, changed how, moved up or down. "-" is a silent bar, "." one long last note. */
export const SHAPES = [
  ['a', 'a up', 'b', '.'], ['a', '-', 'a tail', '.'], ['a', 'b', 'a up', '.'], ['a', 'a down', 'a head', '.'], ['-', 'a', '-', 'b head'],
  ['b', 'a tail', '-', '.'], ['a', 'a split', 'b slow', '.'], ['a head', 'a head up', 'a', '.'],
];
/** For later, when you know the tune. */
export const TURNS = [['b flip', '-', 'b up', '.'], ['b slow', 'a flip', 'b', '.'], ['a flip', 'b', 'a slow', '.'], ['b', 'b down', 'a head', '.']];

export interface Mood {
  scale: number[];
  /** Half steps from the simulation's own key. -3 is its minor sister: the same seven notes, a darker home. */
  home: number;
  bpm: [number, number]; beats: 3 | 4;
  /** Four bars that go somewhere. `ends` arrive. `cool` and `warm` take over when the talk is going badly or well. */
  rows: string[]; ends: string[]; cool: string[]; warm: string[];
  /** Left hands, one slot per half beat: b is the bass, t a s are the three notes above it, from low to high. */
  hands: string[];
  /** Short, dry notes instead of long ones, in the tune too. `pluck` is how often plucked strings take over the left hand. */
  short?: boolean; pluck?: number;
  /** Who plays the tune, between which keys (60 is middle C), and how often there is one. */
  tune: { on: Player; low: number; high: number; often: number };
  /** How loud the held strings are, and how many lines of them. The top `tremble` lines play with trembling bows. */
  strings: number; lines: 1 | 2 | 3; tremble?: number;
  /** How often a chime answers. */
  chimes: number;
  /** Louder or softer than the other moods, in dB, so that they all feel the same. scripts/loud.py checks. */
  level: number;
  /** Seconds of silence between two verses. */
  rest: [number, number];
  /** How hard the keys are pressed, how far chords are spread (in seconds), how much the beat slows down at the end. */
  touch: number; roll: number; sway: number;
  /** Lowest and highest bass, lowest and highest of the three notes above it. */
  span: [number, number, number, number];
  /** Notes may rub against each other. */
  edge?: boolean;
}

// Left hands that more than one mood uses.
const STILL = 'btas - - - - - - -', HALVES = 'b - - - tas - - -', ROCK = 'b - t - a - t -', WAVE = 'b t a s - a - -';
const OPEN = 'b - t - s - a -', LATE = 'b - - t - a - -', FLOW = 'b - t a s - a t';

export const MOODS: Record<string, Mood> = {
  /** Outside the simulations. Slow, wide, a little weightless, with long pauses. */
  hub: {
    scale: MAJOR, home: 0, bpm: [46, 52], beats: 4, level: 0, rest: [12, 28],
    touch: 0.36, roll: 0.09, sway: 0.05, span: [41, 54, 55, 74],
    tune: { on: 'piano', low: 69, high: 86, often: 0.45 }, strings: 0.5, lines: 3, chimes: 0.6,
    rows: ['Imaj9 | IVmaj7/1 | Imaj9 | vi9', 'IVmaj9 | I/3 | vi9 | V6', 'Iadd9 | II/1 | IVmaj7/1 | Iadd9', 'vi9 | IVmaj9 | I/3 | ii9'],
    ends: ['IVmaj9 | V6 | I69 | Iadd9', 'ii9 | IVmaj7 | I69 | I69', 'vi9 | IVadd9 | Iadd9 | Iadd9'],
    cool: [],
    warm: [],
    hands: [STILL, HALVES, LATE],
  },
  /** Close talks, late at night. */
  tender: {
    scale: MAJOR, home: 0, bpm: [60, 67], beats: 4, level: 0, rest: [4, 10],
    touch: 0.42, roll: 0.03, sway: 0.09, span: [40, 53, 53, 71],
    tune: { on: 'piano', low: 67, high: 84, often: 0.75 }, strings: 0.42, lines: 2, chimes: 0.08,
    rows: ['Iadd9 | V/7 | vi7 | IVmaj7', 'IVmaj7 | I/3 | ii7 | V7sus', 'I | iii7 | IVadd9 | I/3', 'vi7 | IVadd9 | I/3 | Vsus V'],
    ends: ['ii7 | V7sus V7 | Iadd9 | I', 'IVadd9 | iv6 | I/5 | I', 'vi7 | ii7 V7sus | I | Iadd9'],
    cool: ['vi7 | iii7 | IVmaj7 | iii7', 'ii7 | iv6 | I/3 | vi7'],
    warm: ['Iadd9 | I/3 | IVadd9 | V7sus', 'IVmaj7 | V | iii7 | vi7'],
    hands: [ROCK, OPEN, LATE, WAVE],
  },
  /** It's going somewhere. The fullest one. */
  hopeful: {
    scale: MAJOR, home: 0, bpm: [74, 82], beats: 4, level: -1, rest: [3, 8],
    touch: 0.58, roll: 0.02, sway: 0.06, span: [41, 55, 55, 72],
    tune: { on: 'piano', low: 71, high: 88, often: 0.8 }, strings: 0.4, lines: 2, chimes: 0.35,
    rows: ['I | V/7 | vi7 | IVadd9', 'IVadd9 | I/3 | Vsus | vi7', 'IVmaj7 | V | vi7 | I/3', 'I/3 | IVadd9 | vi7 | V'],
    ends: ['I/3 | IVadd9 | Vsus V | Iadd9', 'IVadd9 | V | I | Iadd9', 'ii7 | I/3 | IVadd9 | I'],
    cool: ['vi7 | IVmaj7 | I/3 | V7sus', 'IVmaj7 | iv6 | I/5 | vi7'],
    warm: ['Iadd9 | II/1 | IVadd9/1 | I', 'IVadd9 | V | I/3 | IVadd9'],
    hands: [FLOW, WAVE, ROCK],
  },
  /** Somebody you've known forever. The strings have the tune. */
  warm: {
    scale: MAJOR, home: 0, bpm: [76, 86], beats: 3, level: 1, rest: [5, 11],
    touch: 0.4, roll: 0.025, sway: 0.07, span: [41, 54, 53, 70],
    tune: { on: 'strings', low: 62, high: 78, often: 0.55 }, strings: 0.45, lines: 2, chimes: 0.12,
    rows: ['Imaj9 | IVmaj7 | iii7 | IVmaj7', 'I | I/3 | IVmaj7 | ii9', 'ii9 | V7sus | Imaj9 | IVmaj7'],
    ends: ['ii9 | V7sus | Imaj9 | I', 'IVmaj7 | iv6 | I/5 | Iadd9'],
    cool: ['vi7 | iii7 | IVmaj7 | ii7'],
    warm: ['Iadd9 | IVmaj7 | I/3 | V7sus'],
    hands: ['b - ta - s -', 'b - t - as -', 'b t a s a t'],
  },
  /** A normal day. */
  light: {
    scale: MAJOR, home: 0, bpm: [96, 106], beats: 4, short: true, pluck: 0.4, level: -3.5, rest: [5, 12],
    touch: 0.48, roll: 0.012, sway: 0.03, span: [43, 55, 55, 70],
    tune: { on: 'piano', low: 69, high: 84, often: 0.65 }, strings: 0, lines: 1, chimes: 0.1,
    rows: ['Imaj7 | vi7 | ii7 | V7sus', 'I6 | IVmaj7 | iii7 | vi7', 'I | I/3 | IVadd9 | V7sus', 'IVmaj7 | iii7 | ii7 | V7'],
    ends: ['ii7 | V7 | I6 | I6', 'IVmaj7 | V7sus | Imaj7 | I6'],
    cool: ['vi7 | ii7 | iii7 | vi7'],
    warm: ['I6 | II7 | ii7 | V7'],
    hands: ['b - ta - - s - -', 'b - - ta - - s -', 'b - ta - s - ta -'],
  },
  /** Kids, teasing, something silly. */
  playful: {
    scale: MAJOR, home: 0, bpm: [118, 130], beats: 4, short: true, pluck: 0.75, level: -2.5, rest: [4, 9],
    touch: 0.54, roll: 0, sway: 0.02, span: [43, 55, 57, 72],
    tune: { on: 'piano', low: 72, high: 86, often: 0.8 }, strings: 0, lines: 1, chimes: 0.1,
    rows: ['I | vi | ii | V7', 'I | #idim7 | ii7 | V7', 'IV | I/3 | ii7 | V7', 'I6 | IV | II7 | V7'],
    ends: ['ii7 | V7 | I | I', 'IV | V7 | I6 | I'],
    cool: ['vi | ii7 | V7 | iii7'],
    warm: ['I | I/3 | IV | V7'],
    hands: ['b - tas - b - tas -', 'b - ta - b s ta -', 'b - tas - b - ta s'],
  },
  /** It's about to blow up. Trembling strings over one repeated note. */
  tense: {
    scale: MINOR, home: -3, bpm: [72, 80], beats: 4, edge: true, level: 1, rest: [4, 9],
    touch: 0.34, roll: 0, sway: 0.02, span: [45, 55, 55, 74],
    tune: { on: 'strings', low: 64, high: 79, often: 0.2 }, strings: 0.6, lines: 3, tremble: 2, chimes: 0,
    rows: ['ib6 | bII/1 | ib6 | iM7', 'i | iM7 | i7 | iv6/1', 'i | ib6 | iv6 | V7sus'],
    ends: ['iv6 | V7sus | ib6 | i5', 'bII/1 | iv6 | ib6 | i5'],
    cool: ['ib6 | bII/1 | iM7 | bII/1', 'ib6 | iv6 | bII | V7sus'],
    warm: ['i | bIII | iv7 | bVImaj7'],
    hands: ['s - - - s - - -', 'bs - - - as - - -', 's - s - - - s -', 'b - - - - - - -'],
  },
  /** Something's off, and nobody's saying it. */
  uneasy: {
    scale: DORIAN, home: -3, bpm: [66, 74], beats: 4, pluck: 0.3, edge: true, level: 1, rest: [5, 11],
    touch: 0.36, roll: 0.01, sway: 0.03, span: [43, 55, 55, 72],
    tune: { on: 'plucked', low: 62, high: 79, often: 0.5 }, strings: 0.4, lines: 2, chimes: 0.15,
    rows: ['isus2 | bVIIsus2 | IVsus2 | isus2', 'isus | isus2 | bIIIsus2 | bVIIsus2', 'i7 | IVadd9/1 | i7 | bVIIadd9/1'],
    ends: ['IVsus2 | bVIIsus2 | isus2 | isus2', 'bVIIsus2 | IVsus2 | i7 | isus2'],
    cool: ['isus2 | bVImaj7/1 | isus2 | iv6/1'],
    warm: ['bIIImaj7 | IVadd9 | i7 | bVIIadd9'],
    hands: ['b - - s - - a -', 'b - - - - s - -', 'b - a - - - s -'],
  },
  /** Serious and heavy. */
  dark: {
    scale: MINOR, home: -3, bpm: [52, 58], beats: 4, level: 3, rest: [6, 13],
    touch: 0.36, roll: 0.03, sway: 0.08, span: [40, 52, 52, 69],
    tune: { on: 'piano', low: 62, high: 77, often: 0.45 }, strings: 0.5, lines: 2, chimes: 0,
    rows: ['i | bVImaj7 | iv | i/b3', 'iadd9 | v/b7 | bVImaj7 | v7', 'i | iv/b6 | bVImaj7 | Vsus'],
    ends: ['iv6 | Vsus V | iadd9 | i', 'bVImaj7 | iv7 | i | i5'],
    cool: ['i | bII/4 | i/b3 | iv6', 'iv6 | i/b3 | bVImaj7 | Vsus'],
    warm: ['bVImaj7 | bIII | bVII | iv7'],
    hands: [STILL, HALVES, LATE],
  },
  /** Somebody's gone. One line, and room around it. */
  grief: {
    scale: MINOR, home: -3, bpm: [50, 55], beats: 4, level: 3.5, rest: [7, 14],
    touch: 0.38, roll: 0.045, sway: 0.12, span: [40, 53, 52, 69],
    tune: { on: 'piano', low: 64, high: 81, often: 0.7 }, strings: 0.34, lines: 1, chimes: 0,
    rows: ['i | v/b7 | bVImaj7 | bIII/5', 'iv7 | bVII | bIIImaj7 | bVImaj7', 'iadd9 | bVImaj7 | bIII | bVII'],
    ends: ['iv6 | Vsus V | i | iadd9', 'bVImaj7 | iv7 | i | i'],
    cool: ['i | iv/b6 | i/b3 | Vsus'],
    warm: ['bIIImaj7 | bVII/2 | i7 | bVImaj7'],
    hands: [STILL, 'b - - - t - a -', LATE],
  },
  /** Hardly there, for talks where music would be in the way. */
  quiet: {
    scale: MAJOR, home: 0, bpm: [48, 54], beats: 4, level: 7.5, rest: [9, 18],
    touch: 0.3, roll: 0.05, sway: 0.08, span: [43, 55, 55, 70],
    tune: { on: 'piano', low: 67, high: 81, often: 0.35 }, strings: 0.16, lines: 1, chimes: 0.06,
    rows: ['Iadd9 | I | IVsus2 | Iadd9', 'vi7 | IVmaj7 | I/3 | IVadd9', 'IVmaj7 | I/3 | IVmaj7 | vi7'],
    ends: ['IVadd9 | I/3 | Iadd9 | I5', 'ii7 | IVadd9 | I | I5'],
    cool: ['vi7 | iii7 | vi7 | IVmaj7'],
    warm: ['Iadd9 | IVadd9/1 | I | IVadd9'],
    hands: ['bs - - - - - - -', 'b - - - s - - -', 'bta - - - - - - -'],
  },
  /** When it's over: the drive home, the next morning. */
  after: {
    scale: MAJOR, home: 0, bpm: [58, 64], beats: 4, level: 2, rest: [6, 13],
    touch: 0.4, roll: 0.04, sway: 0.08, span: [41, 54, 55, 72],
    tune: { on: 'piano', low: 69, high: 84, often: 0.6 }, strings: 0.45, lines: 2, chimes: 0.3,
    rows: ['IVadd9 | I/3 | ii7 | I', 'IVmaj7 | I | IVmaj7 | I/3', 'I | IVadd9/1 | vi7 | IVadd9'],
    ends: ['IVadd9 | iv6 | I | Iadd9', 'IVadd9 | I/3 | IVadd9/1 | I'],
    cool: ['vi7 | IVmaj7 | ii7 | vi7'],
    warm: ['IVadd9 | V/4 | I/3 | IVadd9'],
    hands: [OPEN, LATE, ROCK],
  },
};
