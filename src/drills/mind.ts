/**
 * Kept for the files that import from here (src/dev.ts). The puzzles are in patterns.ts, series.ts and space.ts, and
 * scripts/puzzles.mjs checks them.
 */
export { drawSquare as cell, pattern as matrix } from './patterns';
export { series as ser } from './series';
export { foldPuzzle, turnChoices } from './space';
