// Is a simulation gripping? The parts of that a script can measure. check.mjs shows these as warnings for one simulation, matter.mjs adds them up for all.
import { test } from './scene-format.mjs';

export const total = o => Object.values(o.score || {}).reduce((a, b) => a + b, 0);
const LITTLE = new Set('a an the and or but so if of in on at to for with from by is are was were be been am do does did has have had it its it\'s he she they them his her their you your you\'re i my me we our us this that these those there here not no just like really very about into out up down over than then when what who how all one two some any get got go going gonna'.split(' '));
export const words = t => (t || '').toLowerCase().replace(/\u2019/g, "'").match(/[a-z0-9']+/g) || [];
const content = t => words(t).filter(w => !LITTLE.has(w) && w.length > 2);

/** Plays a simulation once. `choose(step, options, n)` returns the option for the n-th choice. Holds are held, sums are right, and the telling details get seen, unless told otherwise. */
export function play(sc, choose, { style, flags = {}, hold = true, calc = true } = {}) {
  const st = { flags: { ...flags }, bond: Object.fromEntries(sc.cast.map(c => [c.id, 0])) }; if (style) st.flags['style_' + style] = true;
  const out = { lines: [], end: null, picks: [], decisions: 0, first: null, narrationFirst: 0, asked: 0 }; let guard = 0, open = null, inside = 0;
  const apply = o => { for (const b in o.bond || {}) st.bond[b] = (st.bond[b] || 0) + o.bond[b]; (o.set || []).forEach(f => (st.flags[f] = true)); (o.unset || []).forEach(f => delete st.flags[f]); };
  const say = (k, t, s) => { out.lines.push(k + '|' + t); if (!out.first && (k === 'say' || k === 'nar' || k === 'sfx')) out.first = k; if (!out.decisions && k === 'nar') out.narrationFirst += words(t).length; if (open && !inside) open.after.push(k + '|' + t); };
  const decided = () => { out.decisions++; open = null; };
  const run = steps => {
    for (const s of steps) {
      if (guard++ > 3000) return 'loop'; if (s.if && !test(s.if, st)) continue; let r = null;
      if (s.k === 'say') say('say', s.who + ' ' + s.mood + ' ' + s.text, s); else if (s.k === 'nar' || s.k === 'later') say(s.k, s.text); else if (s.k === 'sfx') say('sfx', s.id);
      else if (s.k === 'remember') st.flags[s.id] = true; else if (s.k === 'go') return { to: s.to }; else if (s.k === 'end') { out.end = s.title; return 'end'; }
      else if (s.k === 'choice') { const vis = s.opts.filter(o => !o.if || test(o.if, st)), o = choose(s, vis, out.picks.length); decided(); const p = { step: s, option: o, visible: vis, after: [], reaction: (o.steps || []).filter(x => x.k === 'say' && (!x.if || test(x.if, st))) }; out.picks.push(p); apply(o); const mine = p; inside++; r = run(o.steps || []); inside--; open = mine; }
      else if (s.k === 'look') { decided(); s.opts.filter(o => o.key).slice(0, s.pick).forEach(apply); } else if (s.k === 'hold') { decided(); const o = hold ? s.held : s.left; apply(o); r = run(o.steps); } else if (s.k === 'calc') { decided(); const o = calc ? s.right : s.wrong; apply(o); r = run(o.steps); }
      if (r) return r;
    }
    return null;
  };
  for (let b = sc.order[0], g = 0; b && g < 60; g++) { const r = run(sc.beats[b]); if (r === 'end' || r === 'loop') break; b = r?.to || sc.order[sc.order.indexOf(b) + 1]; }
  out.state = st; return out;
}
const best = (s, v) => v.reduce((a, o) => (total(o) > total(a) ? o : a), v[0]), worst = (s, v) => v.reduce((a, o) => (total(o) < total(a) ? o : a), v[0]);

const PUSH = new Set(['annoyed', 'cold', 'hurt', 'suspicious', 'angry', 'furious', 'stern', 'sarcastic', 'contempt', 'disgust', 'pained', 'jealous']);
/** The question reads the other person's mind for you. Rough on purpose: a person decides. */
const MIND = [/\b(?:he|she|they|\{he\}|[A-Z][a-z]+)(?:'s|\u2019s| is| are|'re|\u2019re)? (?:really |just |clearly |obviously |probably )?(?:wants?|wanting|hoping|hopes|trying to|waiting (?:for you )?to|knows? (?:it|you|that)|thinks?|feels?|afraid|scared|worried|embarrassed|ashamed|lying|fishing|testing you|asking (?:it )?like|doesn't (?:get|see|know|want|mean)|doesn\u2019t (?:get|see|know|want|mean))\b/, /\bto see (?:if|what|how) you\b/, /\bmeans? (?:something|it)\b/];
const FRIENDLY = /(?:^|[.,;] )(?:and |but )?(?:that(?:'s|\u2019s| was) (?:fine|okay|ok|totally fine|a (?:nice|kind|loving|good|sweet) thing)\b|(?:what you did was |you were |that was )?exactly right|nothing wrong with|you did fine)/i;

/** Everything measurable about one simulation. */
export function measure(sc) {
  const B = play(sc, best), n = B.picks.length, m = { id: sc.id, level: sc.level, quick: !!sc.quick, choices: n, end: B.end, first: B.first, opening: B.narrationFirst, words: words(B.lines.map(l => l.slice(l.indexOf('|') + 1)).join(' ')).length };
  const brief = new Set(content([sc.logline, sc.before, sc.goal].join(' '))); const open = []; for (const l of B.lines) { if (l.startsWith('nar|')) open.push(...content(l.slice(4))); if (open.length > 400) break; }
  // only the narration before the first decision
  { const w = []; let left = B.narrationFirst; for (const l of B.lines) { if (!l.startsWith('nar|') || left <= 0) continue; const t = l.slice(4); w.push(...content(t)); left -= words(t).length; } m.repeats = w.length ? w.filter(x => brief.has(x)).length / w.length : 0; }
  m.survives = 0; m.same = 0; m.sameEnd = 0; m.keys = B.picks.filter(p => p.step.key).length; m.keyDecides = null; m.typed = B.picks.filter(p => p.step.typed).length;
  B.picks.forEach((p, i) => {
    const alt = p.visible.filter(o => o !== p.option).map(o => play(sc, (s, v, k) => (k === i ? v.find(x => x.text === o.text) || worst(s, v) : best(s, v)))); const w = play(sc, (s, v, k) => (k === i ? worst(s, v) : best(s, v)));
    if (w.end === B.end) m.survives++; const next = q => (q.picks[i]?.after || []).join('\n') + '\u0000' + (q.picks[i + 1]?.step.prompt || q.end); if (alt.every(a => next(a) === next(B))) m.same++; if (alt.every(a => a.end === B.end)) m.sameEnd++; if (p.step.key) m.keyDecides = w.end !== B.end;
  });
  m.pushback = B.picks.filter(p => p.reaction[0] && PUSH.has(p.reaction[0].mood)).length; m.defensible = B.picks.length ? B.picks.reduce((a, p) => { const t = Math.max(...p.visible.map(total)) || 1; return a + p.visible.filter(o => total(o) / t >= 0.6).length; }, 0) / n : 0;
  const all = []; const walk = L => { for (const s of L) { all.push(s); (s.opts || []).forEach(o => walk(o.steps || [])); for (const k of ['held', 'left', 'right', 'wrong']) if (s[k]?.steps) walk(s[k].steps); } }; sc.order.forEach(b => walk(sc.beats[b])); m.steps = all;
  m.minds = all.filter(s => s.k === 'choice' && MIND.some(r => r.test(s.prompt))).map(s => s.prompt); m.unfair = all.filter(s => s.k === 'choice').flatMap(s => { const t = Math.max(...s.opts.map(total)) || 1; return s.opts.filter(o => total(o) / t < 0.5 && FRIENDLY.test(o.note || '')).map(o => o.text + ' \u2192 ' + o.note); });
  m.jump = all.filter(s => s.k === 'later' && /\b(?:(?:\w+|a few|a couple of) (?:months|years|weeks) later|(?:in|by|next|that|it's|it\u2019s|it is) (?:the )?(?:spring|summer|fall|winter|January|February|March|April|May|June|July|August|September|October|November|December)|a year later|next year)\b/.test(s.text)).length; m.ends = [...new Set(all.filter(s => s.k === 'end').map(s => s.title))].length;
  m.spare = all.some(s => s.k === 'spare'); const says = {}; all.filter(s => s.k === 'say' && s.who !== 'you').forEach(s => (says[s.who] = (says[s.who] || 0) + 1)); m.main = Object.entries(says).sort((a, b) => b[1] - a[1])[0]?.[0]; m.unseen = all.filter(s => s.k === 'look').flatMap(s => s.opts.filter(o => !o.see).map(o => o.text));
  m.shown = new Set(all.filter(s => s.k === 'show').map(s => s.id)); m.wants = all.filter(s => s.k === 'look').flatMap(s => s.opts.map(o => o.see).filter(Boolean)); return m;
}
/** What to fix in one simulation, in plain words. */
export function advice(sc, graded = true) {
  const m = measure(sc), W = [];
  if (!m.keys) W.push('no "?key" decision: the one choice this simulation is really about'); if (m.keys > 1) W.push(`${m.keys} "?key" decisions on one path, want exactly one`);
  if (graded && m.keyDecides === false) W.push('the worst answer to the "?key" decision still gets the best ending. It has to decide the ending by itself');
  if (graded && m.choices && m.survives / m.choices > 0.5) W.push(`one terrible answer still gets the best ending in ${m.survives} of ${m.choices} choices`); if (m.same > (sc.quick ? 0 : 1)) W.push(`${m.same} of ${m.choices} choices change nothing before the next decision`);
  if (m.first === 'nar') W.push('starts with narration. Start with somebody talking, or a sound'); if (m.opening > 70) W.push(`${m.opening} words of narration before the first decision, want under 60`); if (m.opening > 20 && m.repeats > 0.25) W.push(`${Math.round(m.repeats * 100)}% of the opening narration repeats the briefing`);
  for (const p of m.minds) W.push(`the question reads their mind (maybe): "${p.slice(0, 110)}"`); for (const u of m.unfair) W.push(`scored as wrong, but the note says it's fine: ${u.slice(0, 130)}`);
  if (!m.spare && m.main && !sc.quick) W.push(`no SPARE lines for ${m.main.toUpperCase()}`); for (const t of m.unseen) W.push(`LOOK detail without "@what": ${t.slice(0, 60)}`); for (const w of m.wants) if (!['face', 'hands', 'body', 'clothes', 'room', 'light', 'said', 'sound'].includes(w) && !m.shown.has(w)) W.push(`a LOOK detail is about "${w}", but nothing shows it: [show ${w} ...]`);
  return W;
}
