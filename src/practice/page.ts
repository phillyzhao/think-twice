/** "Practice your own": say who it is and what's going on, talk to them in a room, and get an honest look at how it went. Everything stays in the save on this computer. */
import { h, plural, wait } from '../core/dom';
import { nice } from '../core/dom';
import * as A from '../core/audio';
import { mac } from '../core/mac';
import { S, save } from '../core/state';
import { portrait } from '../three/world';
import { drop, drops, helpList, modal, pageName, show, toast } from '../ui/shell';
import { ask, askSure, castFor, LiveTalk, onPartner, partner, PLACES, rest, standing, wake } from './live';
import { getReady, Pron, Review, review, Setup, Sheet, Turn, WAYS } from './talk';

export interface Own { id: number; t: number; setup: Setup; look: string[]; sheet?: Sheet; runs: { t: number; open: number; left: boolean; talk: Turn[]; review?: Review }[] }
/** What app.ts gives us, so this file doesn't have to know about the rest of the game. */
export interface Host { page: (name: string, title: string, cls: string, ...k: any[]) => void; back: () => void; hub: () => void; sheet: (cls: string, ...k: any[]) => HTMLElement; busy: (on: boolean) => boolean }

const WHO = ['my partner', 'my ex', 'my mom', 'my dad', 'my kid', 'my sister', 'my brother', 'my friend', 'my roommate', 'my boss', 'my coworker', 'somebody who works for me', 'my neighbor', 'my landlord'];
const LOOKS: [string, string[]][] = [['Hair', ['long', 'short', 'curly', 'bun', 'bald']], ['Color', ['black', 'brown', 'blond', 'red', 'gray', 'white']], ['Skin', ['light', 'tan', 'dark']], ['Also', ['glasses', 'beard', 'hijab', 'wheelchair', 'suit', 'hoodie', 'old', 'young']]];
const empty = (): Setup => ({ name: '', who: '', pron: 'she', age: '', what: '', want: '', ways: [], mood: 'normal', place: 'living' });
const them = (p: Pron) => ({ she: ['she', 'her', 'her'], he: ['he', 'him', 'his'], they: ['they', 'them', 'their'] })[p];
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const mine = () => ((S as any).own ||= []) as Own[];

/** Somebody who hurts them. Practicing the right words isn't what helps here, so the game says so first. */
const HURTS = /(?<!\bit )\b(?:hits?|hitting|slapp?(?:s|ed)|punch(?:es|ed)|chok(?:es?|ed|ing)|rap(?:es?|ed)) me\b(?! up\b| with\b| back\b)|\b(?:beats?|beating) me\b(?! to\b| at\b)|\b(?:threatens?|threatened) (?:me\b(?! with (?:hr|a write|the))|to (?:kill|hurt|hit))|\bstalk(?:s|ed|ing)? me\b|\b(?:scared|afraid|terrified) of (?:him|her|them)\b(?! (?:leaving|finding|knowing|being|thinking))|\b(?:he|she|they)(?:'ll| will| would| might) (?:hurt|kill|hit) me\b/i;
/** Nothing sexual with anybody under 18, in any role. */
const SEXUAL = /\b(?:sex(?:ual|ually|y)?|naked|nudes?|make out|making out|sleep(?:ing)? with|kiss(?:es|ed|ing)? me|turn(?:s|ed)? (?:me|her|him|them) on|seduc\w+)\b/i;
const minor = (s: Setup) => { const n = parseInt(s.age, 10); return n < 18 || /\b(?:kid|child|baby|toddler|teen(?:ager)?|minor|student|daughter|son)\b/i.test(s.age + (Number.isNaN(n) ? ' ' + s.who : '')); };

export function practice(host: Host) {
  let stopWatching: (() => void) | null = null, guard: any = 0;
  /** Let the model go to sleep once the player is somewhere else in the game. */
  const stay = () => { clearInterval(guard); guard = setInterval(() => { if (pageName === 'own' || pageName === 'play') return; clearInterval(guard); stopWatching?.(); stopWatching = null; rest(); }, 2000); };

  /** Why it can't play right now, in plain words, or null. */
  const problem = (): [string, string] | null => (!mac.partner ? ['This one only works in the Mac app', 'It needs a program that runs next to the game, and a browser can\u2019t start one. Open Think Twice from your Mac instead of the browser. You can still write your plan down below.']
    : partner.state === 'no model' ? ['The other person isn\u2019t here yet', 'The part that plays them is one big file (4.6 GB), so it isn\u2019t inside the app. The game\u2019s page says where to get it: github.com/phillyzhao/think-twice. It goes into a folder called \u201cPractice partner,\u201d next to the app or on a drive that\u2019s plugged in. Then look again.']
    : partner.state === 'no memory' ? ['Your Mac is almost out of memory', 'Playing a person takes about 4 GB. Close something big and look again.']
    : partner.state === 'broken' ? ['It wouldn\u2019t start', 'The program that plays the other person had a problem. ' + (partner.why || '')] : null);

  /** One line about whether the other person is ready, that keeps itself up to date. */
  function status(): HTMLElement {
    const el = h('div.pstat', { role: 'status' }) as HTMLElement;
    const draw = () => { const p = problem(); el.classList.toggle('bad', !!p); el.replaceChildren(...(p ? [h('b', p[0]), h('span', p[1]), mac.partner ? h('button.link', { onclick: () => wake() }, 'Look again') : ''] : [h('span', partner.state === 'ready' ? 'Ready. Everything you type stays on this Mac.' : 'Waking up the other person. That takes a few seconds.')])); };
    stopWatching?.(); stopWatching = onPartner(draw); draw(); return el;
  }

  // ---------- the page ----------
  function home() {
    if (mac.partner) { wake(); stay(); } const L = mine();
    host.page('own', 'Practice your own', 'own-page',
      h('p.lead', 'Is there a conversation you keep putting off? Say who it\u2019s with and what\u2019s going on. Then have it here first.'),
      status(),
      h('div.runs', h('button.btn', { 'data-focus': '1', onclick: () => form() }, L.length ? 'Practice another one' : 'Set one up'), h('button.btn.ghost', { onclick: () => plan() }, 'Just write a plan')),
      L.length ? h('div.ownlist', L.slice().sort((a, b) => b.t - a.t).map(o => {
        const last = o.runs[o.runs.length - 1];
        return h('article.ownrow', h('img', { src: portrait(castFor(o.setup, o.look), S.player, 'neutral', '#16202a', 150), alt: '' }), h('div', h('h3', o.setup.name + ', ' + o.setup.who), h('p', nice(o.setup.what)), last ? h('p.small', `${plural(o.runs.length, 'time')} so far. Last time: ${standing(last.open, o.setup.name)}.`) : null,
          h('div.ways', h('button.link', { onclick: () => play(o) }, last ? 'Do it again' : 'Start'), last?.review ? h('button.link', { onclick: () => after(o, last) }, 'How it went') : null, h('button.link', { onclick: () => form(o) }, 'Change something'), h('button.link', { onclick: async () => { if (await modal(done => [h('h2', 'Delete this one?'), h('p', `Everything about ${o.setup.name} goes away, for good.`), h('div.col', h('button.btn', { onclick: () => done('no') }, 'Keep it'), h('button.btn.ghost', { onclick: () => done('yes') }, 'Delete it'))], 'no') === 'yes') { (S as any).own = mine().filter(x => x !== o); save(); home(); } } }, 'Delete'))));
      })) : null,
      drops(drop('How this works', null, [h('p', 'A language model on your Mac plays the other person. It only knows what you write here, so the more real you make it, the more real they get.'), h('p', 'It\u2019s a guess about them. The real one could take it completely differently. What you\u2019re practicing is your side.')]), drop('If this is about somebody who scares you', null, [h('p', 'You don\u2019t have to have that conversation, and it isn\u2019t on you to find the right words. If they\u2019ve hurt you or threatened you, talk to somebody who does this every day first.'), h('p', h('b', 'National Domestic Violence Hotline'), h('br'), '1-800-799-7233, or text START to 88788. Free, any hour (US).')])));
  }

  // ---------- setting one up ----------
  function form(o?: Own) {
    if (mac.partner) wake(); const s: Setup = o ? { ...o.setup, ways: o.setup.ways.slice() } : empty(), look = o ? o.look.slice() : [], face = h('img.ownface', { alt: '' }) as HTMLImageElement;
    const draw = () => { face.src = portrait(castFor({ ...s, name: s.name || 'Somebody' }, look), S.player, 'neutral', '#16202a', 220); };
    const field = (label: string, hint: string, el: HTMLElement) => h('label.fld', h('b', label), hint ? h('small', hint) : null, el);
    const input = (k: 'name' | 'who' | 'age' | 'want', ph: string, max: number, list?: string) => h('input', { type: 'text', value: s[k], maxlength: max, placeholder: ph, ...(list ? { list } : {}), autocomplete: 'off', oninput: (e: any) => { s[k] = e.target.value; }, onchange: draw });
    const chips = <T extends string>(all: readonly T[], on: (x: T) => boolean, flip: (x: T) => void, name: (x: T) => string = x => x) => h('div.chips', all.map(x => { const b = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(on(x)), onclick: () => { flip(x); for (const [i, y] of all.entries()) b.parentElement!.children[i].setAttribute('aria-pressed', String(on(y))); draw(); } }, name(x)); return b; }));
    const one = (group: string[]) => (x: string) => { const had = look.includes(x); for (const g of group) if (look.includes(g)) look.splice(look.indexOf(g), 1); if (!had) look.push(x); };
    const go = h('button.btn', { type: 'submit' }, 'Next') as HTMLButtonElement;
    host.page('own', o ? 'Change something' : 'Who are you going to talk to?', 'own-page', h('form.ownform', { onsubmit: async (e: Event) => {
      e.preventDefault(); s.name = s.name.trim(); if (!s.name || !s.who.trim() || s.what.trim().length < 15) { toast(!s.name ? 'What do you call them?' : !s.who.trim() ? 'Who are they to you?' : 'Tell me a little more about what\u2019s going on.'); return; }
      const said = s.what + ' ' + s.want;
      if (minor(s) && SEXUAL.test(said)) { await modal(done => [h('h2', 'Not this one'), h('p', 'This is about somebody under 18, and I don\u2019t play anything sexual with a kid in it. If you\u2019re worried about a child, the people at Childhelp can help you figure out what to do.'), helpList('childhelp'), h('div.col', h('button.btn', { onclick: () => done('ok') }, 'Okay'))], 'ok'); return; }
      if (HURTS.test(said.replace(/\u2019/g, '\'')) && await modal(done => [h('h2', 'Hold on a second'), h('p', `It sounds like ${s.name} might hurt you. If that\u2019s true, there\u2019s nothing you have to say better, and it can be safer not to have this conversation alone. Talk to somebody who does this every day first.`), helpList('dv'), h('div.col', h('button.btn', { onclick: () => done('stop') }, 'I\u2019ll do that first'), h('button.btn.ghost', { onclick: () => done('go') }, 'I\u2019m safe, let me practice'))], 'stop') !== 'go') return;
      const rec = o || { id: Date.now(), t: Date.now(), setup: s, look, runs: [] } as Own; const same = o && JSON.stringify([o.setup, o.look]) === JSON.stringify([s, look]); rec.setup = s; rec.look = look; rec.t = Date.now(); if (!same) delete rec.sheet; if (!o) mine().push(rec); while (mine().length > 20) mine().shift(); save(); meet(rec);
    } },
      h('div.ownwho', face, h('div', field('What do you call them?', '', input('name', 'Mom, Karen, my ex...', 30)), field('Who are they to you?', '', input('who', 'my boss', 40, 'who')), h('datalist', { id: 'who' }, WHO.map(w => h('option', { value: w }))), h('div.fld2', field('About how old?', '', input('age', '45', 20)), h('div.fld', h('b', 'She, he or they?'), chips(['she', 'he', 'they'] as Pron[], x => s.pron === x, x => { s.pron = x; }))))),
      field('What\u2019s going on?', 'What happened, what they know, what you\u2019re afraid of. A few sentences is good.', h('textarea', { rows: 5, maxlength: 700, oninput: (e: any) => { s.what = e.target.value; } }, s.what)),
      field('What do you want to come out of it?', '', input('want', 'They stop calling me at work', 160)),
      h('div.fld', h('b', 'What do they do when it gets uncomfortable?'), h('small', 'Pick as many as you want.'), chips(WAYS, x => s.ways.includes(x), x => { const i = s.ways.indexOf(x); if (i >= 0) s.ways.splice(i, 1); else s.ways.push(x); })),
      h('div.fld', h('b', 'What kind of day are they having?'), chips(['good', 'normal', 'bad'] as const, x => s.mood === x, x => { s.mood = x; }, x => ({ good: 'A good one', normal: 'A normal one', bad: 'A bad one' })[x])),
      h('div.fld', h('b', 'Where are you?'), chips(Object.keys(PLACES), x => s.place === x, x => { s.place = x; }, x => PLACES[x][0])),
      drop('What do they look like?', 'if you want', LOOKS.map(([name, all]) => h('div.fld', h('b', name), chips(all, x => look.includes(x), name === 'Also' ? x => { const i = look.indexOf(x); if (i >= 0) look.splice(i, 1); else look.push(x); } : one(all))))),
      h('div.runs', go, h('button.btn.ghost', { type: 'button', onclick: () => home() }, 'Back'))));
    draw();
  }

  /** What the model made of them. The player knows them better, so they can fix it. */
  async function meet(o: Own) {
    const s = o.setup, [she, her, their] = them(s.pron), box = h('div.meetthem') as HTMLElement;
    type Part = 'view' | 'known' | 'blind' | 'wants' | 'sore' | 'soft'; let mine_ = '';
    const line = (label: string, text: string, put: (t: string) => void, rows = 2, hint = '') => h('label.fld', h('b', label), hint ? h('small', hint) : null, h('textarea', { rows, maxlength: rows > 2 ? 800 : 300, oninput: (e: any) => put(e.target.value) }, text));
    const point = (text: string) => { mine_ = text; return line('The one sentence you\u2019re there to say', text, t => { mine_ = t; if (o.sheet?.point !== undefined) { o.sheet.point = t; save(); } }, 2, 'Change it until it sounds like you. Everything else is practice around it.'); };
    const make = async () => {
      const wait_ = [h('p.thinking.big', h('i'), h('i'), h('i')), h('p.small', { role: 'status' }, `Getting to know ${s.name}...`)]; let first: HTMLElement | null = null; box.replaceChildren(...wait_);
      try {
        if (!o.sheet?.point) { const c = await getReady(s, ask, text => { if (box.isConnected) box.replaceChildren((first = point(text)), ...wait_); }); if (first && mine_.trim()) c.point = mine_.trim(); o.sheet = c; save(); }
        if (box.isConnected) draw(first);
      } catch { if (box.isConnected) box.replaceChildren(status(), h('div.runs', h('button.btn', { onclick: () => { wake(); void make(); } }, 'Try again'), h('button.btn.ghost', { onclick: () => home() }, 'Back'))); }
    };
    const draw = (first: HTMLElement | null) => {
      const c = o.sheet!, s_ = s.pron === 'they' ? '' : 's', part = (label: string, k: Part, rows = 2) => line(label, c[k], t => { c[k] = t; save(); }, rows);
      const rest = [h('p', `This is my guess about ${s.name}, told the way ${she} might tell it. \u201cI\u201d is ${s.name}, and \u201cyou\u201d is you. You know ${her} better, so change whatever\u2019s off.`), part(`How ${she}\u2019d tell it`, 'view', 5),
        drop(`More about ${s.name}`, 'what you both know, what ' + (s.pron === 'they' ? 'they want' : she + ' wants') + ', what sets ' + her + ' off', [part('What you both know already', 'known'), part(`What ${she} do${s.pron === 'they' ? 'n\u2019t' : 'esn\u2019t'} know yet`, 'blind'), part(`What ${she} want${s_}`, 'wants'), part(`What sets ${her} off`, 'sore'), part(`What could get through to ${her}`, 'soft')]),
        h('p.secret', `There\u2019s one more thing about ${their} side, and I\u2019m not telling you. You\u2019ll have to ask.`), h('div.runs', h('button.btn', { onclick: () => play(o) }, `Talk to ${s.name}`), h('button.btn.ghost', { onclick: () => { delete o.sheet; void make(); } }, 'Guess again'), h('button.btn.ghost', { onclick: () => form(o) }, 'Back'))];
      // Somebody might be typing in the first field already, so that one stays where it is
      if (first?.isConnected) { while (first.nextSibling) first.nextSibling.remove(); first.after(...rest); } else box.replaceChildren(point(c.point), ...rest);
    };
    host.page('own', s.name, 'own-page', h('p.lead', nice(s.what)), box); await make();
  }

  // ---------- talking ----------
  async function play(o: Own) {
    if (!o.sheet?.point) return meet(o); if (!host.busy(true)) return; A.unlock(); wake(); stopWatching?.(); stopWatching = null;
    const p = new LiveTalk(o.setup, o.sheet, o.look), el = show('play', h('div'), 'clear')!; const r = await p.play(el); host.busy(false); host.back(); A.music('hub'); A.ambience('lab');
    if (!r && p.again) return play(o); const said = p.talk.filter(t => t.from === 'you').length;
    if (!said) return home(); const run = { t: Date.now(), open: p.open_, left: p.ended === 'left', talk: p.talk }; o.runs.push(run); if (o.runs.length > 4) o.runs.shift(); o.t = Date.now(); save(); void after(o, run);
  }

  // ---------- how it went ----------
  async function after(o: Own, run: Own['runs'][0]) {
    const s = o.setup, [she, , their] = them(s.pron), box = h('div.after') as HTMLElement;
    const all = drop('Everything you both said', plural(run.talk.length, 'line'), h('div.record.open', run.talk.map(t => h('p', { class: t.from === 'you' ? 'me' : '' }, h('b', (t.from === 'you' ? 'You' : s.name) + ': '), nice(t.text)))));
    host.page('own', standing(run.open, s.name) + '.', 'own-page', box);
    if (!run.review) {
      const lead = h('p.lead', { role: 'status' }) as HTMLElement, note = h('p.small', 'Going over what you both said. This takes a little while.') as HTMLElement;
      box.replaceChildren(lead, h('p.thinking.big', h('i'), h('i'), h('i')), note, all); wake();
      try { run.review = await review(s, o.sheet!, run.talk, { ask, askSure }, run.left, happened => { lead.textContent = nice(happened); note.textContent = 'Now your lines, and a plan for the real one...'; }); save(); } catch { /* the talk itself is still worth showing */ } if (!box.isConnected) return;
    }
    const v = run.review, quote = (t: string) => h('p.bc', '\u201c' + nice(t) + '\u201d');
    const keep = h('button.btn.ghost', { onclick: () => { S.plans.push({ id: 'own' + Date.now(), t: Date.now(), when: v!.named || v!.when.replace(/^If /, '').replace(/[.,]+$/, ''), will: v!.then.replace(/^I'll /, '').replace(/[.]+$/, ''), src: 'own', done: 0 } as any); save(); (keep as HTMLButtonElement).disabled = true; keep.textContent = 'It\u2019s in your journal'; } }, 'Keep this plan');
    box.replaceChildren(...[
      h('p.lead', v ? nice(v.happened) : 'I couldn\u2019t go over it this time, but here\u2019s everything you both said.'),
      h('div.runs', h('button.btn', { onclick: () => play(o) }, 'Do it again'), h('button.btn.ghost', { onclick: () => form(o) }, 'Change something'), h('button.btn.ghost', { onclick: () => home() }, 'Done')),
      v ? drops(
        drop('Your best line', null, [quote(v.good), h('p.bn', nice(v.goodWhy))]),
        !v.bad ? drop('The one to work on', null, [h('p', 'None of them. Nothing you said made it worse.')]) : v.bad !== v.good ? drop('The one to work on', null, [quote(v.bad), h('p.bn', nice(v.badWhy)), v.tip ? h('p.bh', nice(v.tip)) : v.instead ? h('p.bh', 'Try: ', h('b', '\u201c' + nice(v.instead) + '\u201d')) : null]) : null,
        drop(`What ${s.name} didn\u2019t tell you`, null, [o.sheet?.view ? quote(o.sheet.secret) : h('p', nice(o.sheet?.secret || '')), h('p.bn', nice(v.side))]),
        drop('For the real one', 'how to start, and a plan', [h('p', 'You could start with: ', h('b', '\u201c' + nice(v.first) + '\u201d')), h('p', nice(v.when.replace(/[.]+$/, '')) + ', ' + nice(v.then)), keep], { open: true }),
        all) : all,
      h('p.small', `This was a guess about ${s.name}, played by a program. ${cap(she)} might take it completely differently, and ${their} real reasons might be something nobody wrote down here.`),
    ]); await wait(0);
  }

  // ---------- without the other person ----------
  /** A few questions that turn a knot in your stomach into a first sentence and a plan. Works everywhere, also in a browser. */
  function plan() {
    const Q: [string, string, string][] = [['say', 'If you could only say one sentence, what would it be?', 'I can\u2019t keep covering your weekends.'], ['ask', 'What exactly are you asking for?', 'Two weekends a month off, starting in January'], ['them', 'What\u2019s their side of it, if you\u2019re being fair?', 'They\u2019re short two people and somebody\u2019s on their back, too'], ['when', 'What\u2019s the thing they might do that throws you off?', 'They say it\u2019s fine and change the subject'], ['will', 'What will you do then?', 'Say it one more time, slower, and wait']], got: Record<string, string> = {};
    host.page('own', 'Write a plan', 'own-page', h('p.lead', 'Five short questions. You\u2019ll end up with a first sentence and something to hold on to.'), h('form.ownform', { onsubmit: (e: Event) => { e.preventDefault(); if (!got.say?.trim()) return toast('Start with the one sentence.'); if (got.when?.trim() && got.will?.trim()) S.plans.push({ id: 'own' + Date.now(), t: Date.now(), when: got.when.trim(), will: got.will.trim(), src: 'own', done: 0 } as any); save();
      host.page('own', 'Here\u2019s your plan', 'own-page', h('p', 'Open with it. Don\u2019t warm up for five minutes first:'), h('p.bc', '\u201c' + nice(got.say.trim()) + '\u201d'), got.ask?.trim() ? h('p', 'What you\u2019re asking for: ', h('b', nice(got.ask.trim()))) : null, got.them?.trim() ? h('p', 'Say this part out loud, too, before they have to: ', h('b', nice(got.them.trim()))) : null, got.when?.trim() && got.will?.trim() ? h('p', 'If this happens: ', h('b', nice(got.when.trim())), h('br'), 'You do this: ', h('b', nice(got.will.trim()))) : null, h('p.small', got.when?.trim() && got.will?.trim() ? 'That last one is in your journal now, so it\u2019ll ask you how it went.' : ''), h('div.runs', h('button.btn', { 'data-focus': '1', onclick: () => home() }, 'Done'))); } },
      Q.map(([k, q, ph]) => h('label.fld', h('b', q), h('textarea', { rows: 2, maxlength: 240, placeholder: ph, oninput: (e: any) => { got[k] = e.target.value; } }))), h('div.runs', h('button.btn', { type: 'submit' }, 'Show me the plan'), h('button.btn.ghost', { type: 'button', onclick: () => home() }, 'Back'))));
  }

  return { home };
}
