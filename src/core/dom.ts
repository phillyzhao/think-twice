export type Kid = Node | string | number | null | undefined | false | Kid[];
type Props = Record<string, any> | null;
/** Tiny element builder: h('button.big#go', {onclick}, 'Go') */
export function h(sel: string, props?: Props | Kid, ...kids: Kid[]): any {
  const m = sel.match(/^([a-z0-9-]*)((?:[.#][\w-]+)*)$/i)!; const el: any = document.createElement(m[1] || 'div');
  for (const t of m[2].match(/[.#][\w-]+/g) || []) t[0] === '.' ? el.classList.add(t.slice(1)) : (el.id = t.slice(1));
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props as Kid); props = null; }
  for (const [k, v] of Object.entries((props as any) || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className += ' ' + v; else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) a.startsWith('--') ? el.style.setProperty(a, String(b)) : (el.style[a] = b);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'html') el.innerHTML = v; else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v; else el.setAttribute(k, v === true ? '' : String(v));
  }
  add(el, kids); return el;
}
/** Straight quotes in the content become curly ones on the way to the screen. */
export const nice = (t: string) => (/['"]/.test(t) ? t.replace(/"([^"]*)"/g, '\u201c$1\u201d').replace(/(^|[\s(\u201c])'(?!cause|em\b|til\b|bout|\d0s)/gi, '$1\u2018').replace(/'/g, '\u2019') : t);
export function add(el: Node, kids: Kid[]) { for (const k of kids) { if (k === null || k === undefined || k === false) continue; if (Array.isArray(k)) add(el, k); else el.appendChild(k instanceof Node ? k : document.createTextNode(nice(String(k)))); } return el; }
export const clear = (el: Element) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
export const $ = (s: string, r: ParentNode = document) => r.querySelector(s) as any;
/** Test runs set this below 1 to fast-forward. */
export const clock = { k: 1 };
export const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms * clock.k));
let lastSaid = '',
  lastAt = 0;
/** Read out loud by a screen reader. Things said right after each other all get read, instead of the last one wiping out the others. */
export function say(t: string) {
  const box = document.getElementById('live');
  if (!box || !t.trim() || (t === lastSaid && performance.now() - lastAt < 1500)) return;
  lastSaid = t;
  lastAt = performance.now();
  box.appendChild(h('p', t));
  while (box.childElementCount > 5) box.firstChild!.remove();
}
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const pick = <T>(a: T[], r = Math.random) => a[Math.floor(r() * a.length)];
export function shuffle<T>(a: T[], r = Math.random) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const hash = (s: string) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const plural = (n: number, w: string, p = w + 's') => `${n} ${n === 1 ? w : p}`;
/** Sets each line of a playbill to the full measure, the way a 19th-century poster would. */
export function fitLines(box: HTMLElement) {
  for (const l of box.querySelectorAll<HTMLElement>('[data-fit]')) { const p = l.parentElement!, cs = getComputedStyle(p); const w = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); if (w < 20) continue; l.style.cssText = 'font-size:100px;position:absolute;white-space:nowrap;width:max-content;visibility:hidden'; const lw = l.offsetWidth || 1; l.style.cssText = 'display:block;white-space:nowrap'; l.style.fontSize = Math.min(+(l.dataset.fit || 200), Math.floor(((100 * w) / lw) * 9.9) / 10) + 'px'; }
  for (const t of [box, ...box.querySelectorAll<HTMLElement>('.ptitle')]) if (t.classList.contains('ptitle')) for (let n = 0; n < 3 && t.scrollHeight > t.clientHeight + 2; n++) { const k = Math.max(0.6, (t.clientHeight / t.scrollHeight) * 0.985); t.querySelectorAll<HTMLElement>('[data-fit]').forEach(l => (l.style.fontSize = parseFloat(l.style.fontSize) * k + 'px')); }
}
/** Dark or light lettering, whichever reads better on this paint. */
export const onPaint = (c: string) => { const f = (i: number) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const l = 0.2126 * f(1) + 0.7152 * f(3) + 0.0722 * f(5); return (l + 0.05) / 0.0535 > 1.05 / (l + 0.05) ? '#140c0a' : '#ffffff'; };
