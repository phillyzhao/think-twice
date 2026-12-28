/** Reads what the player typed, entirely offline. A small language model (src/core/encoder.ts) reads the answer next to every option and says how well it fits,
 *  how likely it is that nothing on the list is what they meant, and what kind of thing it is then (src/scene/offscript.ts).
 *  Trained by scripts/extra/reader_train.py. How well it does, and how that was measured: scripts/extra/README.md. */
import { gunzip } from './assets';
import { Encoder, Shape } from './encoder';
export { better, flagText } from './wording';
export type { Better, Flag } from './wording';

/** Everything the page needs to know about the model, except its weights. */
interface Head { shape: Shape; words: string; /** How much the word comparison counts next to the close reading. */ words2?: number; /** Sure enough to have somebody say a reply. Less than for an option, because a reply doesn't decide anything. */ back?: number; moves: string[]; kinds: string[]; /** Which tables come unpacked (small ones). */ plain: string[]; /** Tables with one size per column instead of one per row. */ across: string[]; scale: number; /** Sure enough of an option, sure enough that it's none of them, sure enough of the kind. */ go: [number, number, number]; /** Two numbers that turn what the model says into an honest chance (honest_line in reader_train.py). */ honest: { option: [number, number]; kind: [number, number] }; longest: number }
interface Option { text: string; alts?: string[]; move: string; said?: boolean; silent?: boolean; /** What players typed when they meant this one. */ more?: string[] }
export interface Read {
  /** The best option, and the second best. */ idx: number; second: number;
  /** The honest chance that the best option is what they meant. When it says 0.8, that's right about 8 times out of 10. */ conf: number;
  /** A share for every option, to put them in order. They don't add up to 1: the rest is "none of these". */ probs: number[]; none: number;
  /** Sure enough to play this option without asking. */ go: boolean;
  /** Which of the replies written for this question fits, or -1. */ reply: number; /** The reply that comes closest, even if it isn't sure. */ likely: number;
  /** What kind of thing it is when it's none of the options, or null when it can't tell. */ kind: string | null; /** The honest chance that a reaction to that kind is right. */ kindConf: number;
  moves: string[];
}

let model: Encoder | null = null, head: Head, vocab: Map<string, number>, ends = { start: 0, stop: 0, odd: 0 };

/** Unpacks the model. */
export async function initReader(b64: string) {
  const buf = await gunzip(b64), n = new DataView(buf).getUint32(0, true); head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  vocab = new Map(head.words.split(' ').map((w, i) => [w, i])); ends = { start: vocab.get('[CLS]')!, stop: vocab.get('[SEP]')!, odd: vocab.get('[UNK]')! };
  const m = new Encoder(head.shape); await m.open(head.longest); let at = 4 + n;
  for (const [name, rows, cols] of head.shape.tables) {
    const t = m.table(name), out = t.data;
    if (head.plain.includes(name)) { const f = new Float32Array(buf.slice(at, at + rows * cols * 4)); at += rows * cols * 4; for (let i = 0; i < rows; i++) out.set(f.subarray(i * cols, (i + 1) * cols), i * t.wide); continue; }
    // Whole numbers from -127 to 127, and what they have to be multiplied with: one size per row or one per column
    const across = head.across.includes(name), sizes = across ? cols : rows, size = new Float32Array(buf.slice(at, at + sizes * 4)), q = new Uint8Array(buf, at + sizes * 4, rows * cols); at += sizes * 4 + q.length;
    for (let i = 0, k = 0; i < rows; i++) for (let j = 0, o = i * t.wide; j < cols; j++) out[o + j] = (q[k++] - 128) * size[across ? j : i];
  }
  model = m;
}

/** Cuts text into the pieces the model knows, the way BERT does: whole words where it can, longest pieces first where it can't. */
export function pieces(s: string): number[] {
  const out: number[] = [];
  for (const w of s.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu, '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').match(/[\p{L}\p{N}]+|[^\p{L}\p{N}\s]/gu) || []) {
    const sub: number[] = []; let i = 0;
    while (i < w.length) { let j = w.length, id: number | undefined; while (j > i && (id = vocab.get((i ? '##' : '') + w.slice(i, j))) === undefined) j--; if (id === undefined) { sub.length = 0; sub.push(ends.odd); break; } sub.push(id); i = j; }
    out.push(...sub);
  }
  return out;
}
const SMALL = new Set("a an the and or but so if of to in on at by for with about from up out off over into than then as is are was were be been am i i'm im me my mine we us our you your he him his she her it its they them their this that these those there here not no don't dont doesn't didn't can't cant won't isn't do does did have has had can could will would should how what when where who why which just really very too all always never keep keeps get gets got ' s t re ve d m ll , . ? !".split(' '));
let middle: Float32Array | null = null;
/** Which direction a few words point in, for the search: "marriage" and "wedding" end up close to each other. The model's own word table, averaged. Empty until the model is there. */
export function embed(text: string): Float32Array {
  if (!model) return new Float32Array(0);
  const t = model.table('word'), D = t.cols, v = new Float32Array(D);
  if (!middle) { middle = new Float32Array(D); for (let r = 0; r < t.rows; r++) { let q = 0; for (let i = 0; i < D; i++) q += t.data[r * t.wide + i] ** 2; q = Math.sqrt(q) || 1; for (let i = 0; i < D; i++) middle[i] += t.data[r * t.wide + i] / q / t.rows; } }
  const words = text.toLowerCase().replace(/[\u2018\u2019]/g, "'").match(/[a-z\u00e0-\u024f0-9']+/g) || [], L = words.filter(w => !SMALL.has(w));
  for (const id of (L.length ? L : words).flatMap(pieces)) { let q = 0; for (let i = 0; i < D; i++) q += t.data[id * t.wide + i] ** 2; q = Math.sqrt(q) || 1; for (let i = 0; i < D; i++) v[i] += t.data[id * t.wide + i] / q - middle[i]; }
  let q = 0; for (const x of v) q += x * x; q = Math.sqrt(q) || 1; for (let i = 0; i < D; i++) v[i] /= q; return v;
}
/** Two pieces of text side by side. If they're too long together, the longer one is cut. */
function both(a: number[], b: number[]): [number[], number[]] {
  a = a.slice(); b = b.slice(); while (a.length + b.length > head.longest - 3) (a.length > b.length ? a : b).pop();
  return [[ends.start, ...a, ends.stop, ...b, ends.stop], [...a.map(() => 0), 0, 0, ...b.map(() => 1), 1]];
}
const pair = (a: number[], b: number[]) => model!.read(...both(a, b));
/** A pause that's over at once, but lets the page draw the next picture first. (setTimeout would wait at least four thousandths of a second each time.) */
const wakeUp = typeof MessageChannel !== 'undefined' && typeof document !== 'undefined' ? new MessageChannel() : null;
const breathe = () => (wakeUp ? new Promise<void>(r => { wakeUp.port1.onmessage = () => r(); wakeUp.port2.postMessage(0); }) : Promise.resolve());
const pairGently = (a: number[], b: number[]) => model!.gently(...both(a, b), breathe);
/** One line of the model's last layer: so much of this, so much of that, and a constant. */
const line = (v: Float32Array, name: string, row = 0) => { const w = model!.table(name), b = model!.table(name + '.b'); let s = b.data[row]; for (let i = 0; i < w.cols; i++) s += w.data[row * w.wide + i] * v[i]; return s; };
const shares = (z: number[]) => { const top = Math.max(...z), e = z.map(x => Math.exp(x - top)), t = e.reduce((a, b) => a + b, 0); return e.map(x => x / t); };
/** How well an answer fits an option. */
function fit(v: Float32Array) { const H = head.shape.hidden, p = new Float32Array(H); for (let i = 0; i < H; i++) p[i] = Math.tanh(line(v, 'pool', i)); return line(p, 'score') * head.scale; }
/** An option the way the model learned to read it: what kind of move it is, the words, and other ways to say it. */
const asRead = (o: Option) => `${o.move.replace(/-/g, ' ')}: ${[o.said ? `"${o.text}"` : o.text, ...(o.alts || []).slice(0, 5)].join(' / ')}`;
const same = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();

/** How much two short texts have in common: the direction of their words, and the words themselves. */
function alike(v: Float32Array, w: Set<string>, x: string): number {
  const u = embed(x), y = same(x).split(' '); let dot = 0, both = 0;
  for (let i = 0; i < v.length; i++) dot += v[i] * u[i];
  for (const k of new Set(y)) if (w.has(k)) both++;
  return dot + both / Math.max(1, Math.min(w.size, new Set(y).size));
}
/** Everything somebody may type for one thing, the most similar first, and how similar the best two are. */
export function closest(text: string, ways: string[], n = 5): { ways: string[]; score: number } {
  const v = embed(text), w = new Set(same(text).split(' ')), L = ways.map(x => [alike(v, w, x), x] as [number, string]).sort((a, b) => b[0] - a[0]);
  return { ways: L.slice(0, n).map(x => x[1]), score: L.length ? L[0][0] + 0.5 * (L[1] ?? L[0])[0] : 0 };
}
/** So many candidates get read closely. The word comparison alone has the right one among its first six more than 99 times out of 100. */
const CLOSELY = 6;

/** What did they mean? `question` is what the game just asked. (This model doesn't use what the other person said last.) `replies` are the things people type here that no option covers, and
 *  that somebody has an answer to: a few ways to type each. It takes short rests, so the picture doesn't stutter. */
export async function readAnswer(text: string, opts: Option[], question = '', _lastLine = '', replies: string[][] = []): Promise<Read> {
  const t = text.trim(), n = opts.length, hits = (L: string[]) => L.some(x => same(x) === same(t)), hit = same(t) ? opts.findIndex(o => hits([o.text, ...(o.alts || []), ...(o.more || [])])) : -1, told = same(t) && hit < 0 ? replies.findIndex(hits) : -1;
  if (hit >= 0 || told >= 0) return { idx: Math.max(0, hit), conf: 1, second: -1, probs: opts.map((_, i) => (i === hit ? 1 : 0)), none: hit >= 0 ? 0 : 1, go: hit >= 0, reply: told, likely: told, kind: null, kindConf: 0, moves: hit >= 0 ? [opts[hit].move] : [] };
  if (!model) return { idx: 0, conf: 0, second: 1, probs: opts.map(() => 1 / n), none: 0, go: false, reply: -1, likely: -1, kind: null, kindConf: 0, moves: [] };
  const typed = pieces(t), W = head.words2 ?? 0;
  // First the quick look: which of all these have words in common with it?
  const C = [...opts.map(o => { const c = closest(t, [o.text, ...(o.alts || []), ...(o.more || [])], 6); return { s: c.score, read: () => asRead({ ...o, alts: c.ways.filter(x => x !== o.text) }) }; }), ...replies.map(L => { const c = closest(t, L); return { s: c.score, read: () => c.ways.join(' / ') }; })];
  const near = new Set(C.map((c, i) => [c.s, i]).sort((a, b) => b[0] - a[0]).slice(0, W ? CLOSELY : C.length).map(x => x[1])), z: number[] = [];
  // Then the best few get read closely
  for (const [i, c] of C.entries()) z.push(near.has(i) ? fit(await pairGently(typed, pieces(c.read()))) + W * c.s : -1e4);
  const v = await pairGently(typed, pieces(question)), all = shares([...z, line(v, 'none')]), none = all.pop()!, own = all.slice(0, n), order = own.map((p, i) => [p, i]).sort((a, b) => b[0] - a[0] || C[b[1]].s - C[a[1]].s);
  const kinds = shares([...head.kinds, 'other'].map((_, i) => line(v, 'kind', i))), k = kinds.indexOf(Math.max(...kinds.slice(0, -1))), [sure, not, what] = head.go, back = all.slice(n), r = back.indexOf(Math.max(0, ...back));
  const reply = r >= 0 && back[r] > order[0][0] && back[r] >= (head.back ?? sure) ? r : -1;
  return { idx: order[0][1], conf: honest(reply >= 0 ? back[r] : order[0][0], head.honest.option), kindConf: honest(none * kinds[k], head.honest.kind), second: order[1]?.[1] ?? -1, probs: own, none, go: reply < 0 && order[0][0] >= sure && order[0][0] > (back[r] ?? 0), reply, likely: r, kind: none >= not && kinds[k] >= what ? head.kinds[k] : null, moves: topMoves(v) };
}
/** From what the model says to a chance you can believe. */
const honest = (p: number, [slope, shift]: [number, number]) => { p = Math.min(0.999, Math.max(0.001, p)); return 1 / (1 + Math.exp(-slope * Math.log(p / (1 - p)) - shift)); };
const topMoves = (v: Float32Array) => { const p = shares(head.moves.map((_, i) => line(v, 'move', i))); return head.moves.map((m, i) => [p[i], m] as [number, string]).sort((a, b) => b[0] - a[0]).slice(0, 3).filter(x => x[0] > 0.12).map(x => x[1]); };
/** What kind of move is this? For the drills, where there are no options to compare with. */
export function moveProbs(s: string): Record<string, number> { if (!model) return { ask: 1 }; const v = pair(pieces(s), []), p = shares(head.moves.map((_, i) => line(v, 'move', i))); return Object.fromEntries(head.moves.map((m, i) => [m, p[i]])); }

export const MOVE_NAME: Record<string, string> = { validate: 'taking it seriously', ask: 'asking', reflect: 'giving their words back', stay: 'staying', comfort: 'comforting', 'praise-work': 'praising what they did', 'praise-person': 'praising them', honest: 'being straight', fix: 'fixing', minimize: 'making it smaller', joke: 'joking', mock: 'mocking', dismiss: 'brushing it off', blame: 'blaming', defend: 'explaining yourself', apologize: 'apologizing', own: 'owning it', boundary: 'drawing a line', refuse: 'saying no', confront: 'calling it out', escalate: 'turning up the heat', withdraw: 'stepping back', comply: 'going along', deflect: 'changing the subject', inform: 'giving facts', act: 'doing something', invite: 'offering', disclose: 'telling them about you', lecture: 'lecturing', interrogate: 'interrogating', appease: 'smoothing it over', lie: 'saying something untrue', wait: 'saying nothing' };
/** Anything that sounds like the player, not the character, is in danger. */
export const worry = (s: string) => /\b(kill(ing)? myself|end my life|want to die|suicidal|hurt myself|self.?harm)\b/i.test(s) && /\b(i|i'm|me|my)\b/i.test(s);
