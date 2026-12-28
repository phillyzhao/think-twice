/** Where else could this have gone? Plays the script many times in a blink, without showing anything, and finds a way to every other ending that differs as little as possible from what the player did. */
import type { Tape } from './player';

interface State { flags: Record<string, boolean>; bond: Record<string, number>; }
export interface Way { end: string; tape: Tape[]; /** The first choice that's different, as it was asked. */ at: string; instead: string; }

export const holds = (cond: any[] | undefined, st: State) => !cond || cond.every(c => { const v = st.bond[c.v] || 0; const r = c.op ? (c.op === '>=' ? v >= c.n : c.op === '<=' ? v <= c.n : c.op === '>' ? v > c.n : c.op === '<' ? v < c.n : v === c.n) : !!st.flags[c.v]; return c.neg ? !r : r; });

export function otherWays(sc: any, mine: Tape[], myEnd: string, flags: Record<string, boolean>, tries = 700): Way[] {
  const found = new Map<string, Way & { far: number }>();
  for (let n = 0; n < tries; n++) {
    const st: State = { flags: { ...flags }, bond: Object.fromEntries(sc.cast.map((c: any) => [c.id, 0])) }, tape: Tape[] = []; let end = '', at = '', instead = '', far = 0, guard = 0;
    // stay on the player's path for a while, then wander off
    const leave = 1 + Math.floor(Math.random() * Math.max(1, mine.length)), loose = 0.25 + Math.random() * 0.75;
    const apply = (o: any) => { for (const b in o.bond || {}) st.bond[b] = (st.bond[b] || 0) + o.bond[b]; (o.set || []).forEach((f: string) => (st.flags[f] = true)); (o.unset || []).forEach((f: string) => delete st.flags[f]); };
    const run = (steps: any[]): any => {
      for (const s of steps) {
        if (guard++ > 3000) return 'end'; if (!holds(s.if, st)) continue; let r: any = null; const was = mine[tape.length], keep = tape.length + 1 < leave || Math.random() > loose;
        if (s.k === 'go') return { to: s.to }; if (s.k === 'end') { end = s.title; return 'end'; } if (s.k === 'remember') st.flags[s.id] = true;
        else if (s.k === 'gut') tape.push(was?.k === 'gut' ? was : { k: 'gut', v: null });
        else if (s.k === 'choice') {
          const L = s.opts.filter((o: any) => holds(o.if, st)); let o = keep && was?.k === 'choice' ? s.opts[was.i] : null; if (!o || !L.includes(o)) o = L[Math.floor(Math.random() * L.length)]; const i = s.opts.indexOf(o);
          if (!(was?.k === 'choice' && was.i === i)) { far++; if (!at) { at = s.prompt; instead = o.said ? '\u201c' + o.text + '\u201d' : o.text; } } tape.push({ k: 'choice', i }); apply(o); r = run(o.steps || []);
        } else if (s.k === 'look') { const sel = was?.k === 'look' ? was.sel : s.opts.map((_: any, i: number) => i).sort(() => Math.random() - 0.5).slice(0, s.pick || 2); tape.push({ k: 'look', sel }); sel.forEach((i: number) => apply(s.opts[i])); }
        else if (s.k === 'hold') { const ok = keep && was?.k === 'hold' ? was.ok : Math.random() < 0.6; if (was?.k === 'hold' && was.ok !== ok) far += 0.5; tape.push({ k: 'hold', ok }); const o = ok ? s.held : s.left; apply(o); r = run(o.steps || []); }
        else if (s.k === 'calc') { const v = was?.k === 'calc' ? was.v : s.answer, o = Math.abs(v - s.answer) <= s.tol + 1e-9 ? s.right : s.wrong; tape.push({ k: 'calc', v }); apply(o); r = run(o.steps || []); }
        if (r) return r;
      } return null;
    };
    for (let b = sc.order[0], g = 0; b && g < 60; g++) { const r = run(sc.beats[b]); if (r === 'end') break; b = r?.to || sc.order[sc.order.indexOf(b) + 1]; }
    if (!end || end === myEnd || !at) continue; const old = found.get(end); if (!old || far < old.far) found.set(end, { end, tape, at, instead, far });
  }
  return [...found.values()].sort((a, b) => a.far - b.far);
}
