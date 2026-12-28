import { FAST } from './mic';
import { clamp, h, pick, plural, say } from '../core/dom';
import * as A from '../core/audio';
import { gainXp, Plan, ratePlay, S, save, sceneBy, scheduleBack, SKILL, touchDay } from '../core/state';
import { Style, STYLE, STYLES } from '../data/parenting';
import { bump, checkPins } from '../data/pins';
import { COMPANY } from '../data/cast';
import { nextTip } from '../data/tips';
import { UNGRADED } from '../data/program';
import { region } from '../data/regions';
import { nice, Result, tell as fill } from './player';
import { drop, drops, helpList, pct, pinToast, toast } from '../ui/shell';
import { better, MOVE_NAME } from '../core/reader';
import { ScenePlayer } from './player';
import { otherWays, Way } from './ways';
export interface Gains { skills: Record<string, number>; xp: number; prev?: number; best: number; }
/** Write a finished scene into the save. */
export function commit(r: Result): Gains {
  const sc = sceneBy(r.id), rec = (S.scenes[r.id] ||= { plays: [], best: 0, runs: [0, 0, 0] }); rec.flags = r.flags; /* people in other simulations remember what you did here */ const prev = rec.plays.length ? rec.plays[rec.plays.length - 1].score : undefined; rec.plays.push({ t: Date.now(), score: r.score, end: r.end, mode: r.mode, bond: r.bond, gut: r.gut, gutMove: r.gutMove }); if (rec.plays.length > 12) rec.plays.splice(1, 1); rec.best = Math.max(rec.best, r.score); rec.runs[r.mode]++;
  const g = ratePlay(r, sc, rec.plays.length);
  if (r.gut) S.gut.push({ t: Date.now(), s: r.id, g: r.gut, m: r.gutMove || '', q: r.gutQ ?? 0 }); for (const c of sc.cast) if (COMPANY.includes(c.id)) { const d = r.bond[c.id] || 0; S.bond[c.id] = clamp((S.bond[c.id] || 0) * 0.92 + d * 0.5, -10, 10); (S.mem[c.id] ||= []).push({ t: Date.now(), s: sc.title, e: r.end, b: d }); if (S.mem[c.id].length > 24) S.mem[c.id].shift(); }
  for (const k of r.styles || []) S.par.seen.push({ t: Date.now(), s: r.id, k }); if (S.par.seen.length > 200) S.par.seen.splice(0, S.par.seen.length - 200);
  if (sc.level === 3) bump('heavy'); scheduleBack(r.id, r.score, r); const xp = 35 + 45 * r.score + 15 * r.mode + (rec.plays.length === 1 ? 20 : 0); gainXp(xp); S.last = r.id; S.mins += r.secs / 60; touchDay(); save(); const pins = checkPins(); pins.forEach((p, i) => setTimeout(() => pinToast(p), 900 + i * 900)); return { skills: g, xp, prev, best: rec.best };
}
const verdict = (q: number) => (q >= 0.9 ? 'That worked' : q >= 0.7 ? 'Close' : q >= 0.45 ? 'Sort of' : 'Didn\u2019t work');
const REW = '<svg viewBox="0 0 15 13" fill="currentColor" aria-hidden="true"><path d="M7 .8v11.400L.4 6.500zM14.500.8v11.400L7.900 6.500z"/></svg>';
/** How close the two of you were, moment by moment. Click a point to go back there. */
function trace(r: Result, R: any, rewind: (ti: number) => void): HTMLElement { const P = r.picks, n = P.length, W = 1040, H = 150, l = 14, rr = 14, t = 16, b = 30; let v = r.start; const S0 = [v, ...P.map(p => (v = v + (p.q - v) * 0.45))]; const X = (i: number) => l + (i / Math.max(1, n)) * (W - l - rr), Y = (q: number) => t + (1 - q) * (H - t - b); const C = ['#ff9b8a', '#ffd27a', '#7fe5ac']; const pts = S0.map((q, i) => [X(i), Y(q)]); let d = `M${pts[0][0]} ${pts[0][1].toFixed(1)}`; for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], m = (x0 + x1) / 2; d += `C${m.toFixed(1)} ${y0.toFixed(1)} ${m.toFixed(1)} ${y1.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`; } const g = [0, 0.5, 1].map(q => `<line x1="${l}" x2="${W - rr}" y1="${Y(q)}" y2="${Y(q)}" stroke="rgba(163,203,222,.16)"/>`).join(''); const nodes = P.map((p, i) => `<circle cx="${X(i + 1)}" cy="${Y(S0[i + 1]).toFixed(1)}" r="7" fill="${C[p.q >= 0.85 ? 2 : p.q >= 0.5 ? 1 : 0]}" stroke="#0b1118" stroke-width="3"/>`).join(''); const gid = 'g' + Math.random().toString(36).slice(2, 7); const el = h('div.trace', h('div.legend', h('span', 'How in sync you were, from start to finish. Click a dot to go back there.')), h('div', { style: { position: 'relative' }, html: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="In sync: started at ${Math.round(r.start * 100)}%, ended at ${Math.round(S0[n] * 100)}%"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${R.paint}" stop-opacity=".34"/><stop offset="1" stop-color="${R.paint}" stop-opacity="0"/></linearGradient></defs>${g}<path d="${d}L${X(n)} ${H - b}L${l} ${H - b}Z" fill="url(#${gid})"/><path d="${d}" fill="none" stroke="${R.lite}" stroke-width="3" stroke-linecap="round"/>${nodes}<text x="${l}" y="${H - 6}" fill="#a6b9c4" font-size="15">Start</text><text x="${W - rr}" y="${H - 6}" fill="#a6b9c4" font-size="15" text-anchor="end">End</text></svg>` })); const box = el.lastElementChild as HTMLElement; P.forEach((p, i) => { if (p.ti === undefined) return; box.appendChild(h('button', { title: `${p.c} ${Math.round(S0[i + 1] * 100)}% in sync. Go back to here.`, 'aria-label': `Go back to: ${p.p}`, style: { left: (X(i + 1) / W) * 100 + '%', top: (Y(S0[i + 1]) / H) * 100 + '%' }, onclick: () => rewind(p.ti!) })); }); return el; }
export function bar(k: string, v: number, d = 0): HTMLElement { return h('div.sk', h('span.skn', SKILL[k].name), h('span.skb', h('i', { style: { width: clamp(v / 100) * 100 + '%' } }), d > 0.05 ? h('i.up', { style: { left: clamp((v - d) / 100) * 100 + '%', width: clamp(d / 100) * 100 + '%' } }) : null), h('span.skv', String(Math.round(v)), Math.abs(d) >= 0.1 ? h('em', { class: d > 0 ? 'p' : 'm' }, (d > 0 ? '+' : '\u2212') + Math.abs(d).toFixed(1)) : null)); }
const short = (t: string, n = 58) => (t.length > n ? t.slice(0, t.lastIndexOf(' ', n)).replace(/[,.;:!?\u2026]+$/, '') + '\u2026' : t);
/** One moment, closed: what you said and how it went over. Open: why, what would have worked better, and a way back. */
function step(p: Result['picks'][number], un: boolean, rewind: (ti: number) => void): HTMLElement {
  const mine = p.c, fixable = !un && p.q < 0.85, other = fixable && !['calc', 'stay', 'look'].includes(p.mv);
  return h('li', drop(mine, un ? null : h('span.vd', verdict(p.q)), [p.pic ? h('img.shot', { src: p.pic, alt: '' }) : null, h('p.bp', p.p), p.typed ? h('p.bh', p.pace ? 'You said: ' : 'You typed: ', h('b', '\u201c' + p.typed + '\u201d'), '. This is the option it was played as, and it\u2019s what they reacted to.', p.pace && p.pace > FAST && p.typed.split(' ').length > 11 ? ' You said it pretty fast, about ' + p.pace + ' words a minute. Slower sounds calmer, even when you\u2019re not.' : '') : null, p.flags?.length ? h('ul.fl', p.flags.map(f => { const b = f.k === 'bad' ? better(p.typed || '').find(x => x.from === f.t) : null; return h('li', { class: f.k }, h('mark', f.t), ' ', f.m, b ? h('p.bh', /^“/.test(b.to) ? 'Your line, better: ' : 'Instead: ', h('b', b.to), ' ', b.why) : null); })) : null, h('p.bn', p.note), other ? h('p.bn', h('b', 'What would\u2019ve worked better: '), p.best, ' ', p.bestNote) : null, fixable && p.ti !== undefined ? h('button.rew', { onclick: () => rewind(p.ti!) }, h('span', { html: REW }), 'Rewind to here') : null], { cls: 'bt ' + (un ? 'un' : p.q >= 0.85 ? 'hi' : p.q >= 0.5 ? 'mid' : 'lo') }));
}
/** What the choices said about how you parent, and what somebody like you should watch for in this one. */
function parentPart(sc: any, r: Result, open: () => void): HTMLElement | null {
  if (!sc.styles || sc.playing) return null; const n = (k: Style) => (r.styles || []).filter(x => x === k).length, L = STYLES.filter(n).sort((a, b) => n(b) - n(a)), top = r.style; const list = L.map(k => `${STYLE[k].name.toLowerCase()} ${n(k) === 1 ? 'once' : n(k) === 2 ? 'twice' : n(k) + ' times'}`);
  return drop('How you parented', L.length ? `Mostly ${STYLE[L[0]].name.toLowerCase()}` : null, [L.length ? h('p', `In this one, you went ${list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1] : list[0]}.`) : null, top ? h('p', fill(sc.styles[top])) : L.length ? h('p', fill(sc.styles[L[0]])) : null, sc.caution ? h('p', h('b', 'About rules and grounding. '), fill(sc.caution)) : null, h('button.link', { onclick: open }, 'See how you parent')]);
}
/** The endings you didn't get, each one starting from the choice that would have led there. */
function waysPart(sc: any, r: Result, watch: (w: Way) => void): HTMLElement | null {
  const flags = ScenePlayer.flags(); if (r.style) flags['style_' + r.style] = true;
  const L = otherWays(sc, r.tape, sc.order.flatMap((b: string) => sc.beats[b]).find((s: any) => s.k === 'end' && fill(s.title) === r.end)?.title || r.end, flags); if (!L.length) return null;
  return drop('See how it could have gone', plural(L.length, 'other ending'), [h('p', 'These only play, so they don\u2019t change your score.'), h('ul.rows', L.map(w => h('li', h('button.row', { onclick: () => watch(w) }, h('div', h('b', fill(w.end)), h('small', 'If you\u2019d gone with: ' + fill(w.instead))), h('span.st', 'Watch')))))]);
}
/** The summary: how it ended, where to go next, and everything else folded away until somebody wants it. */
export function reportPage(r: Result, g: Gains, act: { again: (mode: 0 | 1 | 2) => void; rewind: (ti: number) => void; next: () => void; nextLabel: string; back?: () => void; parenting?: () => void; /** Plays another ending, only to watch. */ watch?: (w: Way) => void }): HTMLElement {
  const sc = sceneBy(r.id), un = UNGRADED.has(r.id), R = region(sc.region), P = r.picks; const worst = P.slice().sort((a, b) => a.q - b.q)[0], best = P.filter(p => !p.flags?.some(f => f.k === 'bad') && !['look', 'calc'].includes(p.mv)).sort((a, b) => b.q - a.q)[0], landed = P.filter(p => p.q >= 0.85).length; const low = Object.entries(r.skills).filter(([, v]) => v.max >= 2).sort((a, b) => a[1].got / a[1].max - b[1].got / b[1].max)[0]?.[0];
  const plan = { when: fill(sc.ifthen[0]).replace(/^(when|if)\s+/i, ''), will: fill(sc.ifthen[1]).replace(/^(i will|i\u2019ll|i'll)\s+/i, '') }; let kept = false, took = false; const w = h('input', { type: 'text', value: plan.when, 'aria-label': 'When' }) as HTMLInputElement, y = h('input', { type: 'text', value: plan.will, 'aria-label': 'I will' }) as HTMLInputElement;
  const keep = h('button.btn.sm', { onclick: () => { if (kept) return; kept = true; const p: Plan = { id: r.id + Date.now(), t: Date.now(), when: w.value.trim(), will: y.value.trim(), src: sc.title, done: 0 }; S.plans.push(p); save(); A.ui('stamp'); keep.textContent = 'Saved'; (keep as any).disabled = true; toast('Saved to your journal. We\u2019ll ask you how it went.'); } }, 'Save this plan');
  const mis = h('button.btn.sm.ghost', { onclick: () => { if (took) return; took = true; S.missions.push({ t: Date.now(), text: fill(sc.mission), src: sc.title, done: false }); save(); A.ui('stamp'); mis.textContent = 'It\u2019s on your list'; (mis as any).disabled = true; } }, 'I\u2019ll do it');
  const work: HTMLElement[] = [], bad = !un && worst && worst.q < 0.85;
  if (!un) {
    if (bad) work.push(h('li', h('b', 'The one that cost you the most. '), worst.p, ' You went with: ', worst.c, h('br'), worst.mv === 'look' ? 'What mattered: ' : 'Try something more like: ', h('em', worst.best), ' ', worst.bestNote));
    if (low) work.push(h('li', h('b', SKILL[low].name + ': '), nextTip(low))); if (r.score >= 0.8 && r.mode < 2) work.push(h('li', h('b', 'You\u2019ve got this one. '), r.mode === 0 ? 'Next time, try it with no hints. Coming up with the words yourself is what makes them stick.' : 'Next time, try it in real time, with the clock running.')); else if (r.score < 0.72) work.push(h('li', h('b', 'This comes back in a couple of days. '), 'Maybe just the part that went wrong, or a different simulation about the same thing. Waiting a bit works better than doing it over and over right now, but you can do both.'));
  }
  const ch = Object.entries(g.skills).filter(([, d]) => un || Math.abs(d) >= 1).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])), help = sc.help ? helpList(sc.help) : null;
  const shot = (bad && worst?.pic) || P.slice().reverse().find(p => p.pic)?.pic;
  const el = h('div.sheet.report', { style: { '--rp': R.paint, '--rl': R.lite, '--rd': R.deep } },
    h('header.rh', shot ? h('img.moment', { src: shot, alt: '' }) : null, h('div', h('p.eyebrow', un ? `${nice(sc.title)}. No score for this one` : nice(sc.title)), h('h1', fill(r.end)), h('p.later', r.later)), un ? null : h('div.score', h('b', `${landed} of ${P.length}`), ' ', h('span', landed === 1 ? 'choice worked' : 'choices worked'), g.prev !== undefined ? h('small', r.score > g.prev + 0.03 ? 'better than last time' : r.score < g.prev - 0.03 ? 'last time went better' : 'about the same as last time') : null)),
    h('div.runs.rgo', h('button.btn', { onclick: act.next, 'data-focus': '1' }, act.nextLabel), bad && worst.ti !== undefined ? h('button.btn.ghost', { onclick: () => act.rewind(worst.ti!) }, h('span.ri', { html: REW }), 'Rewind to where it went wrong') : null, h('div.ways.rgl', h('button.link', { onclick: () => act.again(r.mode as any) }, 'Start over'), r.mode < 2 && !un ? h('button.link', { onclick: () => act.again((r.mode + 1) as any) }, r.mode === 0 ? 'Again, with no hints' : 'Again, in real time') : null, act.back ? h('button.link', { onclick: act.back }, 'Back to the brain') : null)),
    help,
    drops(
      drop('What happened, step by step', un ? plural(P.length, 'choice') : `${landed} of ${P.length} worked`, [un || !P.length ? null : trace(r, R, act.rewind), r.gut ? h('p.gutline', 'Your first instinct was \u201c', h('b', fill(r.gut).replace(/["\u201c\u201d.]/g, '')), '.\u201d', r.gutMove ? [' What you actually did was ', h('b', MOVE_NAME[r.gutMove] || r.gutMove), '.'] : null) : null, h('ol.beats', P.map(p => step(p, un, act.rewind)))]),
      work.length ? drop('What to do better next time', low ? SKILL[low].name : null, h('ul.work', work)) : null,
      act.watch ? waysPart(sc, r, act.watch) : null,
      un || !best || best.q < 0.85 || best === worst ? null : drop('What you did well', short(best.c, 44), [h('p.bc', best.c), best.typed ? h('p.bh', 'You typed: \u201c' + best.typed + '\u201d') : null, h('p.bn', best.note)]),
      parentPart(sc, r, act.parenting || (() => { })),
      ch.length ? drop(un ? 'What you practiced' : 'What changed', ch.slice(0, 1).map(([k, d]) => `${SKILL[k].name} ${d >= 0 ? '+' : '\u2212'}${Math.abs(d).toFixed(1)}`), h('div.sks', ch.map(([k, d]) => bar(k, S.skill[k].v, d)))) : null,
      drop(un ? 'Why this one matters' : 'Why it works', nice(sc.principle), [h('p', nice(sc.why)), h('p.take', nice(sc.takeaway))], { open: un }),
      drop('Make a plan', 'Save it to your journal', h('div.plan', h('label', h('span', 'When'), w), h('label', h('span', 'I will'), y), keep)),
      drop('Try it for real today', short(fill(sc.mission), 44), [h('p', fill(sc.mission)), h('div.runs', mis)]))) as HTMLElement;
  say(`${sc.title}. ${fill(r.end)}. ${un ? '' : `${landed} of ${P.length} choices worked.`}`); return el;
}
