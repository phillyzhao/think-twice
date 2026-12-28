/** The microphone next to the answer box, in the Mac app. What the player says shows up as text in the box, right on this computer (app/Ears.swift). They can fix it, and Enter says it. */
import { h, say } from '../core/dom';
import { askMac, mac, onMac } from '../core/mac';
import * as A from '../core/audio';
import { S } from '../core/state';

const ICON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="7" y="2.500" width="6" height="9.500" rx="3"/><path d="M4 9.500a6 6 0 0 0 12 0M10 15.500v2.500"/></svg>';
/** Words a minute. Most people talk at about 150. */
export const FAST = 230;
const TROUBLE: Record<string, string> = {
  denied: 'The microphone is off for this app. You can turn it on in System Settings.',
  'no microphone': 'I can\u2019t find a microphone.',
  nothing: 'I didn\u2019t hear anything. Try again, a little closer.',
  broken: 'That didn\u2019t work. You can type it.',
};

export class Mic {
  /** The button, and the line under the box that says what's happening. */
  button: HTMLButtonElement; note: HTMLElement;
  /** How fast the player talked, if what's in the box was spoken. */
  pace = 0; spoken = '';
  private on = false; private before = ''; private off: (() => void) | null = null; private timer: any = 0;

  /** `names`: who's in this conversation, so their names come out right. `send`: says what's in the box. */
  constructor(private box: HTMLInputElement | HTMLTextAreaElement, private names: string[], private send: () => void) {
    this.button = h('button.mic', { type: 'button', title: 'Say it out loud (M)', 'aria-label': 'Say it out loud', 'aria-pressed': 'false', html: ICON, onclick: () => (this.on ? askMac({ do: 'done' }) : this.start()) }) as HTMLButtonElement;
    this.note = h('p.micnote', { role: 'status', hidden: true }) as HTMLElement;
    box.addEventListener('input', () => { this.pace = 0; this.spoken = ''; clearTimeout(this.timer); });
  }

  static get here() { return mac.ears; }

  start() {
    if (this.on) return;
    this.on = true; this.before = this.box.value.trim(); clearTimeout(this.timer);
    this.off = onMac(x => this.hear(x));
    A.stopVoice(); A.hush(true);
    this.show('One second...'); this.button.classList.add('on'); this.button.setAttribute('aria-pressed', 'true'); this.button.title = 'I\u2019m done talking (M)';
    askMac({ do: 'listen', names: this.names });
  }

  /** Stop and forget. For when the player picks an option instead, pauses, or leaves. */
  stop() { clearTimeout(this.timer); if (!this.on) return; askMac({ do: 'cancel' }); this.end(); }

  private end() { this.on = false; this.off?.(); this.off = null; A.hush(false); this.button.classList.remove('on'); this.button.style.removeProperty('--level'); this.button.setAttribute('aria-pressed', 'false'); this.button.title = 'Say it out loud (M)'; }
  private show(t: string, ...more: Node[]) { this.note.hidden = !t; this.note.replaceChildren(t, ...more); }
  private put(t: string) { this.box.value = [this.before, t].filter(Boolean).join(' '); this.box.scrollLeft = this.box.scrollWidth; }

  private hear(x: any) {
    if (!this.box.isConnected) return this.stop();
    if (x.level !== undefined) { this.button.style.setProperty('--level', String(x.level)); return; }
    if (x.ears === 'on') { this.show('I\u2019m listening. Take your time, and stop talking when you\u2019re done.'); say('Listening.'); return; }
    if (x.heard) return this.put(x.heard);
    if (x.said) {
      this.end(); this.put(x.said); this.spoken = this.box.value; this.pace = x.pace || 0;
      const fast = this.pace > FAST && x.said.split(' ').length > 11 ? ' You were talking pretty fast.' : '';
      this.box.focus(); say('I heard: ' + this.box.value);
      if (!S.set.aloud) return this.show('Press Enter to say it, or fix it first.' + fast);
      // "Talk instead of typing": it goes out by itself, unless they touch it.
      this.show('Saying it...' + fast); this.timer = setTimeout(() => { if (this.box.isConnected && this.box.value === this.spoken) this.send(); }, 1600); return;
    }
    if (x.trouble) {
      this.end(); this.box.focus();
      this.show(TROUBLE[x.trouble] || TROUBLE.broken, ...(x.trouble === 'denied' ? [h('button.link', { type: 'button', onclick: () => askMac({ do: 'microphone' }) }, 'Open Settings')] : []));
    }
  }
}
