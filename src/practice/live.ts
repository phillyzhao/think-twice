/** A conversation without a script: the same room, the same people, the same answer box, but the other person is played by a language model on this Mac.
 *  What the model is told, and what counts as a good answer, is in talk.ts. */
import { add, clear, h, say as announce, wait } from '../core/dom';
import { nice } from '../core/dom';
import * as A from '../core/audio';
import { worry } from '../core/reader';
import { S } from '../core/state';
import { helpLines, modal } from '../ui/shell';
import { Mic } from '../scene/mic';
import { ScenePlayer } from '../scene/player';
import { ask, partner, wake } from './model';
import { answer, ideas, openingFor, PLACES, Setup, Sheet, startAt, Turn } from './talk';

export { ask, askSure, onPartner, partner, rest, wake } from './model';
export type { Partner } from './model';
export { PLACES } from './talk';

// ---------- the room ----------
const age = (s: Setup) => { const n = parseInt(s.age, 10); return /baby|toddler|little|kid/i.test(s.age) || n < 12 ? 'kid' : /teen/i.test(s.age) || n < 18 ? 'teen' : 'adult'; };
export const castFor = (s: Setup, look: string[]) => { const n = parseInt(s.age, 10), a = age(s); return { id: a !== 'adult' ? a : look.includes('she') || (s.pron === 'she' && !look.includes('he')) ? 'woman' : 'man', as: s.name, look: [...(n >= 68 && !look.includes('young') ? ['old'] : []), ...(s.pron !== 'they' && !look.includes('she') && !look.includes('he') ? [s.pron] : []), ...look] }; };
const sceneFor = (s: Setup, look: string[]) => { const [, set, time] = PLACES[s.place] || PLACES.living; return { id: 'practice', title: s.name, region: 'tpj', role: 'friend', level: 1, minutes: 6, skills: [], cast: [castFor(s, look)], set: { name: set, time, weather: 'clear' }, order: ['start'], beats: { start: [] as any[] }, before: s.what, goal: s.want }; };

/** How they stand, now and then, so they don't look like a photo. */
const BODY: Record<string, string[]> = { angry: ['armscrossed', 'hips'], furious: ['hips', 'armscrossed'], annoyed: ['armscrossed', 'turnaway'], cold: ['armscrossed'], hurt: ['turnaway', 'hugself'], sad: ['slump', 'headdown'], crying: ['coverface'], ashamed: ['headdown'], embarrassed: ['headdown', 'shrug'], confused: ['shrug'], thoughtful: ['think'], warm: ['turnback'], relieved: ['turnback'], happy: ['turnback'], calm: ['turnback'], curious: ['turnback'] };
/** The room's words for how open they are. */
export const standing = (open: number, name: string) => (open <= 0.3 ? `${name} walked away` : open < 2.5 ? `${name} is done talking, pretty much` : open < 4.5 ? `${name} is still on guard` : open < 6.5 ? `${name} is listening, but not convinced` : open < 8.3 ? `${name} is coming around` : `${name} is with you on this`);

type Mine = { text: string } | { done: true } | { back: true };
export class LiveTalk extends ScenePlayer {
  talk: Turn[] = []; opens: number[] = []; ended: 'done' | 'left' = 'done'; /** Pictures aren't kept, only words. */
  constructor(public setup: Setup, public sheet: Sheet, look: string[]) { super(sceneFor(setup, look), 0); this.opens = [startAt(setup)]; }
  get open_() { return this.opens[this.opens.length - 1]; }
  private get who() { return this.sc.cast[0].id as string; }

  protected async main() {
    const { who, setup } = this;
    if (setup.place === 'phone') { this.t.pose(who, 'call'); this.t.shot('close', who); }
    this.sync = this.open_ / 10; const hi = openingFor(setup); this.talk.push({ from: 'them', text: hi, mood: 'neutral' });
    await this.line({ who, mood: 'neutral', text: hi });
    for (;;) {
      const got = await this.mine();
      if ('done' in got) { this.ended = 'done'; break; }
      if ('back' in got) { this.takeBack(); continue; }
      if (worry(got.text)) await helpLines('988', 'If any part of that was about you, and not the practice, there are people who\u2019ll pick up right now.');
      this.talk.push({ from: 'you', text: got.text }); this.caption('You', got.text); const a = await this.reply(); if (!a) { this.talk.pop(); continue; }
      this.talk.push({ from: 'them', text: a.line, mood: a.mood, trust: a.trust, heard: a.heard }); this.opens.push(a.open); this.tune(a.open / 10);
      const body = BODY[a.mood]; if (body && setup.place !== 'phone' && Math.random() < 0.6) this.t.pose(who, body[Math.floor(Math.random() * body.length)]);
      await this.line({ who, mood: a.mood, text: a.line });
      if (!a.leaves) continue;
      this.t.pose(who, 'exit'); A.sfx('door'); await this.idle(1200);
      if (await modal(done => [h('h2', `${setup.name} left.`), h('p', 'That can happen in the real one, too. You can take your last line back and try something else.'), h('div.col', h('button.btn', { onclick: () => done('back') }, 'Take that back'), h('button.btn.ghost', { onclick: () => done('end') }, 'See how it went'))], 'back') === 'end') { this.ended = 'left'; break; }
      this.takeBack(); this.t.pose(who, 'enter'); this.t.places();
    }
  }

  /** Forget the last thing the player said, and the answer to it. */
  private takeBack() { while (this.talk.length > 1 && this.talk[this.talk.length - 1].from === 'them') this.talk.pop(); if (this.talk.length > 1) this.talk.pop(); if (this.opens.length > 1) this.opens.pop(); this.sync = this.open_ / 10; this.tune(this.sync); const l = this.talk[this.talk.length - 1]; if (l) { this.t.mood(this.who, l.mood || 'neutral'); this.caption(this.setup.name, l.text); } }

  /** They think about it, and then they answer. */
  private async reply() {
    const { setup } = this, dots = h('div.line', h('div.who', setup.name), h('p.thinking', { 'aria-label': `${setup.name} is thinking` }, h('i'), h('i'), h('i')));
    this.t.mood(this.who, 'thoughtful');
    for (;;) {
      const late = setTimeout(() => { if (!this.dead) this.cap.replaceChildren(dots); }, 900);
      try { const a = await answer(setup, this.sheet, this.talk, this.open_, ask); this.alive(); return a; } catch (e) {
        if (this.dead) throw e; clearTimeout(late);
        if (await modal(done => [h('h2', `${setup.name} stopped answering`), h('p', partner.state === 'no memory' ? 'Your Mac is almost out of memory. Close something big and try again.' : 'The program that plays the other person had a problem. What you both said so far is still here.'), h('div.col', h('button.btn', { onclick: () => done('again') }, 'Try again'), h('button.btn.ghost', { onclick: () => done('stop') }, 'Go back to my line'))], 'stop') !== 'again') return null;
        wake(); await wait(300);
      } finally { clearTimeout(late); }
    }
  }

  /** The player's turn. No options here, because nobody has them in real life either. */
  private mine(): Promise<Mine> {
    const { setup } = this;
    return new Promise<Mine>(res => {
      const box = h('input', { type: 'text', maxlength: 300, autocomplete: 'off', spellcheck: true, placeholder: `What do you say to ${setup.name}?`, 'aria-label': 'Your own words' }) as HTMLInputElement; const pass = (x: Mine) => { this.mic?.stop(); clear(this.pan); this.root.classList.remove('deciding'); res(x); };
      const send = () => { const text = box.value.trim(); if (text.length > 1) { A.ui('tick'); pass({ text }); } else box.focus(); }; this.mic = Mic.here ? new Mic(box, [setup.name, S.player.name].filter(Boolean), send) : null; const list = h('div.cues', { hidden: true }) as HTMLElement;
      const stuck = h('button.peek', { onclick: async () => {
        (stuck as HTMLButtonElement).disabled = true; stuck.textContent = 'Thinking of something...';
        try { const L = await ideas(setup, this.sheet, this.talk, ask); if (!box.isConnected) return; list.hidden = false; list.replaceChildren(...L.map((t, i) => h('button.cue', { onclick: () => { box.value = t; box.focus(); } }, h('b', String(i + 1)), h('span', '\u201c' + nice(t) + '\u201d')))); announce('Some ideas. ' + L.join('. ')); stuck.textContent = 'Something else'; } catch { stuck.textContent = 'I can\u2019t think of anything either. Try again?'; }
        (stuck as HTMLButtonElement).disabled = false;
      } }, 'I\u2019m stuck');
      clear(this.pan); add(this.pan, [h('div.choice.live', list, h('form.own', { onsubmit: (e: Event) => { e.preventDefault(); send(); } }, box, this.mic?.button, h('button.say', { type: 'submit' }, 'Say it')), this.mic?.note, h('div.ways.mid', stuck, this.talk.some(t => t.from === 'you') ? h('button.peek', { onclick: () => pass({ back: true }) }, 'Take my last line back') : null, this.talk.some(t => t.from === 'you') ? h('button.peek', { onclick: () => pass({ done: true }) }, 'That\u2019s it. How did it go?') : null))]);
      this.pick_ = i => { (list.children[i] as HTMLElement)?.click(); }; this.open(`Your turn. What do you say to ${setup.name}?`); setTimeout(() => box.focus(), 60); if (this.mic && S.set.aloud) this.mic.start();
      box.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); });
    });
  }
}
