/** Pause: go on, look back, leave, start over, and the few settings you only miss once you're in the middle of something. */
import { h, nice } from '../core/dom';
import * as A from '../core/audio';
import { S, save } from '../core/state';
import { drop, modal } from '../ui/shell';

function pick<T>(label: string, now: T, options: [T, string][], set: (v: T) => void): HTMLElement {
  const group = h('div.seg', { role: 'group', 'aria-label': label });
  const draw = (cur: T) => group.replaceChildren(...options.map(([v, name]) => h('button', { 'aria-pressed': String(v === cur), onclick: () => { set(v); save(); draw(v); A.ui('tick'); } }, name)));
  draw(now);
  return h('div.set', h('div', h('b', label)), group);
}
function slide(label: string, now: number, set: (v: number) => void): HTMLElement {
  return h('div.set', h('div', h('b', label)), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: now, 'aria-label': label, oninput: (e: any) => { set(+e.target.value); A.volumes(); save(); } }));
}

export function pauseMenu(title: string, saved: boolean): Promise<string> {
  return modal(done => [
    h('h2', 'Paused'), h('p', nice(title)),
    h('div.col',
      h('button.btn', { onclick: () => done('go') }, 'Keep going'),
      h('button.btn.ghost', { onclick: () => done('recap') }, 'What\u2019s going on?'),
      h('button.btn.ghost', { onclick: () => done('quit') }, 'Leave')),
    h('p.small', saved ? 'If you leave, your spot is saved. You can pick up right here.' : 'You can always come back.'),
    h('div.drops.pmenu', drop('Text and sound', null, [
      pick('Text size', S.set.size, [[0.9, 'Small'], [1, 'Normal'], [1.15, 'Large'], [1.3, 'Huge']], v => { S.set.size = v; dispatchEvent(new Event('textsize')); }),
      pick('Reading speed', S.set.text, [[1.35, 'Slower'], [1, 'Normal'], [0.72, 'Faster']], v => (S.set.text = v)),
      pick('Voice speed', (S.set as any).talk || 1, [[0.88, 'Slower'], [1, 'Normal'], [1.15, 'Faster']], v => ((S.set as any).talk = v)),
      slide('Voices', S.set.vol, v => (S.set.vol = v)), slide('Music', S.set.music, v => (S.set.music = v)), slide('Effects', S.set.sfx, v => (S.set.sfx = v)),
    ])),
    h('button.link', { onclick: () => done('again') }, 'Start this one over'),
  ], 'go');
}
