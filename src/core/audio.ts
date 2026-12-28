/** Everything you can hear, in one place. The rest of the game imports from here.
 *
 *  mixer.ts    the audio context, the faders, stepping back for voices, going quiet when the window is hidden
 *  music.ts    plays what compose.ts writes out of what's in scores.ts
 *  effects.ts  the interface, the sounds in a simulation and their captions, the background of every place
 *  voices.ts   people talking, how fast, and the shape of their mouths
 *
 *  Voices were made with Qwen3-TTS, and crowds are those same voices on top of each other. Everything else is a real recording or a real instrument
 *  (docs/14-sound.md says whose), except for the glass tones of the interface, which are made right here. */
import { desk, hush, open } from './mixer';
import { again, warmUp } from './effects';
import { music, wanted } from './music';

export { hush, offline, volumes } from './mixer';
export { ambience, beat, breathSound, breathTone, CAPTION, chime, sfx, ui } from './effects';
export { heat, music, openingMood } from './music';
export { hasVoice, level, loadVoice, mouth, speak, speaking, stopVoice } from './voices';
export const audioReady = (): boolean => !!desk;

/** Call this from a click: browsers don't allow sound before one. Whatever should already be playing starts now. */
export function unlock() {
  if (!open()) return;
  document.addEventListener('visibilitychange', () => hush(document.hidden, 'hidden'));
  hush(document.hidden, 'hidden');
  const mood = wanted();
  if (mood) music(mood);
  again();
  setTimeout(warmUp, 1500);
}
