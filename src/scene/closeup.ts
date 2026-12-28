import { h } from '../core/dom';
import { CLOSEUPS, closeupArt, takePhotos } from '../data/closeups';

/**
 * The thing itself, big, while the player decides what matters on it: a photo, a bill, a screen, a drawing.
 * Pointing at a detail in the list lights up its spot, and clicking a spot picks it. L (or the button) makes it as big as the window.
 */
export class Closeup {
  el: HTMLElement;
  private art: SVGSVGElement;
  private spots: { el: SVGElement; i: number }[] = [];
  private more: HTMLButtonElement;
  private eye: ResizeObserver;
  near = false;

  /** `texts` are the details as they stand in the script, in the order the player sees them. */
  constructor(id: string, texts: string[], private root: HTMLElement, private pan: HTMLElement, pick: (i: number) => void) {
    const low = texts.map(t => t.toLowerCase());
    const card = h('div.cu-card', { html: closeupArt(id) }) as HTMLElement;
    this.art = card.querySelector('svg')!;
    for (const el of card.querySelectorAll<SVGElement>('.spot')) {
      const i = low.findIndex(t => t.includes(el.dataset.s!));
      if (i < 0) {
        el.remove();
        continue;
      }
      el.addEventListener('click', () => pick(i));
      this.spots.push({ el, i });
    }
    this.more = h('button.cu-more', { type: 'button', onclick: () => this.closer(), title: 'L' }, 'Look closer') as HTMLButtonElement;
    this.el = h('div.closeup', { onclick: (e: Event) => e.target === this.el && this.near && this.closer(false) }, card, this.more) as HTMLElement;
    // Behind the bars and the buttons, so it never covers them until the player wants it to
    root.insertBefore(this.el, root.querySelector('.scenebar'));
    this.eye = new ResizeObserver(() => this.fit());
    this.eye.observe(pan);
    this.eye.observe(root);
    this.fit();
  }

  static has = (id: string) => !!CLOSEUPS[id];
  static ready = (id: string) => void takePhotos(id);

  /** As big as fits between the bar on top and the buttons. */
  private fit() {
    const box = this.root.getBoundingClientRect(), v = this.art.viewBox.baseVal;
    const bar = this.root.querySelector('.scenebar')!.getBoundingClientRect().bottom - box.top;
    const low = this.near ? box.height - 76 : this.pan.getBoundingClientRect().top - box.top - 14;
    const top = this.near ? 26 : bar + 10;
    const k = Math.max(0.2, Math.min((box.width - 48) / v.width, (low - top) / v.height, this.near ? 2.2 : 1.35));
    this.el.style.setProperty('--cu-top', `${top}px`);
    this.el.style.setProperty('--cu-low', `${box.height - low}px`);
    this.art.style.width = `${v.width * k}px`;
    this.art.style.height = `${v.height * k}px`;
    // With big letters in a small window there's hardly any room, and then the button matters more
    this.more.classList.toggle('big', !this.near && k < 0.6);
  }

  closer(on = !this.near) {
    this.near = on;
    this.el.classList.toggle('near', on);
    this.more.textContent = on ? 'Back' : 'Look closer';
    this.fit();
  }

  over(i: number) {
    for (const s of this.spots) s.el.classList.toggle('hot', s.i === i);
  }

  mark(sel: Set<number>) {
    for (const s of this.spots) s.el.classList.toggle('on', sel.has(s.i));
  }

  /** After the answer: rings around what counted. */
  reveal(keys: Set<number>, sel: Set<number>) {
    this.closer(false);
    this.over(-1);
    for (const s of this.spots) {
      s.el.classList.remove('on');
      s.el.classList.toggle('key', keys.has(s.i));
      s.el.classList.toggle('miss', sel.has(s.i) && !keys.has(s.i));
    }
    this.el.classList.add('told');
    this.fit();
  }

  shut() {
    this.eye.disconnect();
    this.el.classList.add('out');
    setTimeout(() => this.el.remove(), 260);
  }
}
