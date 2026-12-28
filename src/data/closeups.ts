import { nice } from '../core/dom';
import { S } from '../core/state';
import { partnerLook } from '../core/they';
import { photo } from '../three/photo';
import { portrait } from '../three/world';

/**
 * Close-ups. When the game asks "What do you notice?" about something flat (a photo, a bill, a screen, a drawing), the player gets to
 * see that thing, big, with everything on it.
 *
 * Every drawing is an SVG. `spot('clock', ...)` marks where a detail is: the word has to be in the text of that detail in the script
 * (scripts/check.mjs makes sure of it). Pointing at a detail in the list lights up its spot, and clicking the spot picks it.
 */
export interface Closeup {
  /** What it is, for a screen reader. */
  what: string;
  w: number;
  h: number;
  /** Words of details that nobody could point at, like "They decided not to tell you." */
  loose?: string[];
  /** The photos on it. Taking one can be half a second, so they're taken while the player still reads the briefing. */
  photos?: string[];
  draw: () => string;
}

// ---------- pencils ----------
const UI = 'font-family="-apple-system,BlinkMacSystemFont,Helvetica Neue,Arial,sans-serif"';
const TYPE = 'font-family="Courier New,Courier,monospace"';
const PRINT = 'font-family="Georgia,Times New Roman,serif"';
const PEN = 'font-family="Bradley Hand,Noteworthy,Segoe Print,Comic Sans MS,cursive" font-weight="700"';
const HAND = 'font-family="Noteworthy,Bradley Hand,Segoe Print,Comic Sans MS,cursive" font-weight="700"';
const KID = 'font-family="Chalkboard SE,Chalkboard,Comic Sans MS,cursive"';
const MARKER = 'font-family="Marker Felt,Noteworthy,Segoe Print,Comic Sans MS,cursive"';

const esc = (t: string) => nice(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x: number, y: number, t: string, size: number, o = '') => `<text x="${x}" y="${y}" font-size="${size}" ${o}>${esc(t)}</text>`;
const R = (x: number, y: number, w: number, h: number, fill: string, r = 0, o = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${o}/>`;
const P = (d: string, o: string) => `<path d="${d}" ${o}/>`;
const line = (x: number, y: number, x2: number, y2: number, c: string, w = 1, o = '') =>
  `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" ${o}/>`;
const G = (o: string, ...kids: string[]) => `<g ${o}>${kids.join('')}</g>`;
const turned = (deg: number, x: number, y: number, ...kids: string[]) => G(`transform="rotate(${deg} ${x} ${y})"`, ...kids);
const spot = (word: string, x: number, y: number, w: number, h: number, r = 8) =>
  `<g class="spot" data-s="${word}">${['back', 'ring'].map(c => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`).join('')}</g>`;

const SOFT =
  '<filter id="cu-sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#000" flood-opacity=".38"/></filter>' +
  '<filter id="cu-blur"><feGaussianBlur stdDeviation="1.7"/></filter>' +
  '<filter id="cu-faint"><feGaussianBlur stdDeviation="2.6"/></filter>';

/** A sheet of paper lying there. */
const sheet = (x: number, y: number, w: number, h: number, c = '#fbf9f3') => R(x, y, w, h, c, 2, 'filter="url(#cu-sh)"');

/** Somebody's screen, with the name of the window on top. */
const screen = (w: number, h: number, title: string, body: string, bar = '#e6eaee') =>
  R(0, 0, w, h, '#20262d', 16) + R(8, 8, w - 16, h - 16, '#f6f8f9', 9) +
  P(`M8 40V17a9 9 0 0 1 9-9H${w - 17}a9 9 0 0 1 9 9V40Z`, `fill="${bar}"`) +
  ['#e8705f', '#e6b54c', '#69b36a'].map((c, i) => `<circle cx="${26 + i * 17}" cy="24" r="5.4" fill="${c}"/>`).join('') +
  T(w / 2, 29, title, 14, `${UI} fill="#55626c" text-anchor="middle" font-weight="600"`) + body;

/** A photo that our own people were in, and where its details are. */
function pic(name: string, x: number, y: number, w: number, h: number, words: Record<string, string>, o = '') {
  const p = photo(name, S.player);
  if (!p.src) return R(x, y, w, h, '#5b6670') + T(x + w / 2, y + h / 2, name, 18, `${UI} fill="#c9d3da" text-anchor="middle"`);
  return (
    `<image href="${p.src}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" ${o}/>` +
    Object.entries(words).map(([at, word]) => {
      const q = p.at[at];
      return q ? spot(word, x + q[0] * w, y + q[1] * h, q[2] * w, q[3] * h) : '';
    }).join('')
  );
}

// ---------- screens ----------
/** Farah's name, typed into the player's calendar. */
function calendar() {
  const row = (i: number, month: string, day: string, c: string, title: string, small: string, tags: string[], word: string) => {
    const y = 92 + i * 54;
    let tx = 726;
    return (
      R(24, y, 732, 47, '#ffffff', 6, 'stroke="#dfe5e9"') + R(24, y, 5, 47, c, 2) +
      T(62, y + 19, month, 12, `${UI} fill="#7b8790" text-anchor="middle" font-weight="700"`) +
      T(62, y + 38, day, day.length > 5 ? 13.5 : 17, `${UI} fill="#1f2a32" text-anchor="middle" font-weight="650"`) +
      T(104, y + 21, title, 15.5, `${UI} fill="#1f2a32" font-weight="600"`) + T(104, y + 39, small, 13.5, `${UI} fill="#64717b"`) +
      tags.map(t => {
        const w = t.length * (t === 'URGENT' ? 9 : 6.9) + 20;
        tx -= w + 8;
        return R(tx + 8, y + 12, w, 23, t === 'URGENT' ? '#f7d9d4' : '#edf1f4', 11) +
          T(tx + 8 + w / 2, y + 28, t, 12.5, `${UI} fill="${t === 'URGENT' ? '#a03425' : '#4d5a64'}" text-anchor="middle" font-weight="600"`);
      }).join('') + spot(word, 20, y - 3, 740, 53)
    );
  };
  return screen(780, 428, 'Calendar', [
    R(24, 50, 732, 31, '#ffffff', 15, 'stroke="#ccd5db"'), T(44, 71, 'farah', 15.5, `${UI} fill="#1f2a32"`),
    T(738, 71, '13 results', 13.5, `${UI} fill="#7b8790" text-anchor="end"`),
    row(0, 'NOV', '19', '#4b87b9', 'Farah / you', '2:00 to 2:30 p.m.', ['moved from the 12th', 'moved from the 5th'], 'november'),
    row(1, 'JAN', '14', '#7d6bb0', 'Farah, yearly review', '10:00 to 11:00 a.m.', [], 'january'),
    row(2, 'FEB', '11', '#4b87b9', 'Farah / you', '12:20 to 12:30 p.m.', ['lunch'], 'february'),
    row(3, 'MAR', '3\u201314', '#c75a48', "Farah / you / Bell's", 'six meetings, 30 minutes each', ['URGENT'], 'march'),
    row(4, 'APR', '9', '#5d9c6c', 'Coffee, Farah / you', '3:00 p.m., downstairs', [], 'april'),
    row(5, 'MAY', '6, 13, 20', '#9aa5ad', 'Farah: out till noon', 'three mornings', [], 'may:')
  ].join(''));
}

/** Nineteen bills from a company nobody's heard of. */
function hotline() {
  const times = [
    '9:14', '8:52', '10:31', '9:47', '7:38', '11:05', '9:26', '8:19', '10:48', '9:03', '7:55', '9:39', '11:22', '8:41', '10:12', '9:58', '8:07', '10:26', '9:33'
  ];
  const col = (from: number, to: number, x: number) => {
    let out = T(x, 82, 'No.', 12.5, `${UI} fill="#7b8790" font-weight="700"`) + T(x + 116, 82, 'Amount', 12.5, `${UI} fill="#7b8790" font-weight="700" text-anchor="end"`) +
      T(x + 218, 82, 'Approved', 12.5, `${UI} fill="#7b8790" font-weight="700" text-anchor="end"`);
    for (let n = from; n <= to; n++) {
      const y = 106 + (n - from) * 30.5;
      if ((n - from) % 2 === 0) out += R(x - 10, y - 18, 240, 28, '#edf1f4', 4);
      out += T(x, y, String(n), 15, `${UI} fill="#1f2a32" font-weight="600"`) + T(x + 116, y, '$9,800.00', 15, `${UI} fill="#1f2a32" text-anchor="end"`) +
        T(x + 218, y, `${times[n - 1]} p.m.`, 15, `${UI} fill="#1f2a32" text-anchor="end"`);
    }
    return out;
  };
  return screen(820, 428, 'Paid bills  \u203a  Lakeside  (19)', [
    col(1, 10, 34), col(11, 19, 286),
    sheet(545, 58, 244, 342),
    G('filter="url(#cu-blur)"', `<circle cx="585" cy="97" r="17" fill="#7fa6bf"/>`, P('M570 101q8-10 15 0t15 0', 'fill="none" stroke="#e8f1f5" stroke-width="4"'),
      T(612, 104, 'Lakeside', 23, `${PRINT} fill="#4d7288" font-weight="700"`)),
    T(567, 140, 'P.O. Box 4471', 14, `${PRINT} fill="#3a444b"`),
    line(567, 156, 767, 156, '#c9ced1'),
    T(567, 182, 'INVOICE', 13, `${UI} fill="#6d777e" letter-spacing="2" font-weight="700"`), T(767, 182, 'No. 7', 14.5, `${PRINT} fill="#3a444b" text-anchor="end"`),
    line(567, 194, 767, 194, '#c9ced1'), T(567, 222, 'Consulting', 16, `${PRINT} fill="#20282d"`),
    T(767, 222, '9,800.00', 16, `${PRINT} fill="#20282d" text-anchor="end"`), line(567, 330, 767, 330, '#c9ced1'),
    T(567, 356, 'Total', 16, `${PRINT} fill="#20282d" font-weight="700"`), T(767, 356, '$9,800.00', 16, `${PRINT} fill="#20282d" font-weight="700" text-anchor="end"`),
    spot('consulting', 558, 201, 104, 31), spot('9,800', 70, 66, 88, 330), spot('blurry', 558, 72, 212, 48), spot('1 to 19', 24, 66, 44, 330),
    spot('p.o. box', 558, 123, 118, 25), spot('at night', 160, 66, 98, 330)
  ].join(''));
}

/** Farah's slides, with everything the player wrote on them. */
function slides() {
  const cx = 212, cy = 220, r = 84;
  let a = -Math.PI / 2;
  const cut = (share: number, c: string, name: string) => {
    const b = a + (share / 107) * Math.PI * 2, m = (a + b) / 2;
    const d = `M${cx} ${cy}L${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${cx + r * Math.cos(b)} ${cy + r * Math.sin(b)}Z`;
    a = b;
    return P(d, `fill="${c}" stroke="#fff" stroke-width="2.5"`) + T(cx + r * 0.62 * Math.cos(m), cy + r * 0.62 * Math.sin(m) + 6, `${share}%`, 17, `${UI} fill="#fff" font-weight="700" text-anchor="middle"`) +
      T(cx + (r + 16) * Math.cos(m), cy + (r + 18) * Math.sin(m) + 5, name, 13.5, `${UI} fill="#55626c" text-anchor="${Math.cos(m) > 0 ? 'start' : 'end'}"`);
  };
  const notes: [number, string, string][] = [
    [9, '11:13', 'Is this from May?'], [10, '11:14', 'Is that all the stores, or just ours?'], [11, '11:14', 'This should say "net."'], [12, '11:15', 'No.'],
    [13, '11:16', 'font'], [14, '11:18', 'Where did this number come from?']
  ];
  return screen(820, 428, 'Slides, Farah  \u203a  comments', [
    R(26, 58, 372, 280, '#ffffff', 5, 'stroke="#dfe5e9"'), T(46, 92, 'Who buys our scales', 20, `${UI} fill="#1f2a32" font-weight="700"`),
    cut(41, '#3f7ca8', 'Grocery'), cut(33, '#c8694f', 'Butchers'), cut(21, '#d9a441', 'Delis'), cut(12, '#6d9c74', 'Other'),
    [0, 1, 2, 3, 4].map(i => R(26 + i * 75, 350, 68, 50, i === 2 ? '#ffffff' : '#edf1f4', 4, `stroke="${i === 2 ? '#3f7ca8' : '#dfe5e9'}" stroke-width="${i === 2 ? 2.5 : 1}"`) + R(34 + i * 75, 360, 34, 5, '#c3ccd2') + R(34 + i * 75, 371, 50, 18, '#dbe2e6', 2)).join(''),
    R(416, 48, 388, 364, '#ffffff', 0, 'stroke="#dfe5e9"'), T(434, 74, '41 comments', 17, `${UI} fill="#1f2a32" font-weight="700"`), T(786, 74, 'all from you', 13.5, `${UI} fill="#7b8790" text-anchor="end"`),
    notes.map(([n, at, t], i) => {
      const y = 88 + i * 53;
      return R(428, y, 362, 47, '#f3f6f8', 6) + `<circle cx="449" cy="${y + 23.5}" r="12.5" fill="#55708a"/>` + T(449, y + 28, String(n), 12.5, `${UI} fill="#fff" text-anchor="middle" font-weight="700"`) +
        T(472, y + 20, t, 15.5, `${UI} fill="#1f2a32" font-weight="550"`) + T(472, y + 38, `Friday, ${at} p.m.`, 12.5, `${UI} fill="#7b8790"`) + T(782, y + 38, '0 replies', 12.5, `${UI} fill="#9aa5ad" text-anchor="end"`);
    }).join(''),
    spot('forty-one', 426, 55, 118, 27), spot('friday', 463, 111, 132, 21, 6), spot('questions', 466, 90, 216, 23), spot('twelve', 424, 244, 370, 53), spot('answered', 711, 111, 82, 21, 6), spot('right in every', 30, 116, 364, 218)
  ].join(''));
}

// ---------- paper ----------
/** The back of the bottle. The purple drip is right over the last column, so the player still has to do the math. */
function label() {
  const row = (y: number, a: string, b: string) => T(430, y, a, 16, `${UI} fill="#2a2333"`) + T(556, y, b, 16, `${UI} fill="#2a2333"`) + line(420, y + 9, 676, y + 9, '#cfc6dc');
  return [
    P('M52 4H708q26 6 26 34V396q0 24-26 28H52q-26-4-26-28V38Q26 10 52 4Z', 'fill="#5d3b86"'), P('M46 12q-10 8-10 26V392q0 18 12 24', 'fill="none" stroke="#8a66b5" stroke-width="7" stroke-linecap="round" opacity=".7"'),
    R(56, 24, 648, 380, '#faf7fd', 8), R(56, 24, 648, 44, '#7a4fae', 8), R(56, 52, 648, 16, '#7a4fae'),
    T(76, 54, 'Fever + pain, grape', 21, `${UI} fill="#fff" font-weight="700"`), T(300, 54, '160 mg in every 5 mL', 17, `${UI} fill="#f0e6fb" font-weight="600"`),
    T(76, 98, 'DIRECTIONS', 12.5, `${UI} fill="#7a4fae" font-weight="700" letter-spacing="1.6"`),
    T(76, 124, 'Give it every 4 hours, if needed.', 16, `${UI} fill="#2a2333"`), T(76, 146, 'Not more than 5 times in 24 hours.', 16, `${UI} fill="#2a2333"`),
    T(76, 186, 'For kids 2 to 11 years old.', 16, `${UI} fill="#2a2333"`),
    line(76, 208, 390, 208, '#cfc6dc'), T(76, 234, 'WARNINGS', 12.5, `${UI} fill="#7a4fae" font-weight="700" letter-spacing="1.6"`),
    T(76, 260, 'See a doctor if the fever lasts', 16, `${UI} fill="#2a2333"`), T(76, 282, 'more than 3 days.', 16, `${UI} fill="#2a2333"`),
    line(76, 304, 390, 304, '#cfc6dc'), T(76, 332, 'Do not use if the seal under the cap', 16, `${UI} fill="#2a2333" font-weight="700"`), T(76, 354, 'is broken or missing.', 16, `${UI} fill="#2a2333" font-weight="700"`),
    R(408, 84, 280, 306, '#fff', 4, 'stroke="#cfc6dc" stroke-width="1.5"'), R(408, 84, 280, 34, '#e9dff5', 4),
    T(430, 107, 'Weight', 15, `${UI} fill="#4a2d70" font-weight="700"`), T(556, 107, 'Age', 15, `${UI} fill="#4a2d70" font-weight="700"`), 
    row(148, '24 to 35 lb', '2 to 3'), row(190, '36 to 47 lb', '4 to 5'), row(232, '48 to 59 lb', '6 to 8'), row(274, '60 to 71 lb', '9 to 10'), row(316, '72 to 95 lb', '11'),
    T(430, 352, 'If you can, go by weight.', 14.5, `${UI} fill="#5c5068" font-style="italic"`), T(430, 372, 'If not, use the age.', 14.5, `${UI} fill="#5c5068" font-style="italic"`),
    P('M604 4H694V300q-1 15-11 15t-11-15V276q-8-10-14 2v74q-1 13-10 13t-10-13V262q-7-9-12 1v41q-1 12-9 12t-9-12V60Q611 20 604 4Z', 'fill="#6b3fa0"'), P('M626 26q-6 90-2 190', 'fill="none" stroke="#a583cf" stroke-width="6" stroke-linecap="round" opacity=".65"'), P('M646 340v10M681 292v8', 'fill="none" stroke="#b79ada" stroke-width="4" stroke-linecap="round" opacity=".8"'),
    spot('seal', 66, 312, 318, 52), spot('every 4 hours', 66, 106, 318, 50), spot('2 to 11', 66, 166, 318, 30), spot('chart', 404, 80, 288, 314), spot('3 days', 66, 242, 318, 50)
  ].join('');
}

/** Two years of bills, out of one envelope. */
function bills() {
  const li = (x: number, y: number, w: number, d: string, what: string, much: string, o = '') =>
    T(x, y, d, 14, `${TYPE} fill="#4b545a" ${o}`) + T(x + 62, y, what, 14, `${TYPE} fill="#1f262b" ${o}`) + T(x + w, y, much, 14, `${TYPE} fill="#1f262b" text-anchor="end" ${o}`);
  const food: [string, string][] = [
    ['3/02', '61.14'], ['3/09', '48.90'], ['3/15', '72.35'], ['3/22', '55.08'], ['3/30', '66.71'], ['4/05', '39.47'], ['4/11', '80.26'], ['4/18', '52.63'],
    ['4/26', '58.19'], ['5/03', '44.02'], ['5/10', '69.95'], ['5/17', '51.38'], ['5/24', '63.77'], ['5/31', '47.50']
  ];
  const head = (x: number, y: number, w: number, t: string) => T(x, y, 'STATEMENT', 13, `${UI} fill="#6d777e" font-weight="700" letter-spacing="1.8"`) + T(x + w, y, t, 13, `${UI} fill="#6d777e" text-anchor="end"`) + line(x, y + 9, x + w, y + 9, '#9aa3a8', 1.4);
  return [
    turned(-1.6, 140, 210, sheet(10, 14, 268, 400), head(28, 46, 212, 'spring'), food.map(([d, m], i) => li(28, 76 + i * 23.4, 212, d, 'GROCERIES', m)).join(''), spot('groceries', 18, 58, 232, 338)),
    turned(1.2, 410, 200, sheet(268, 32, 284, 352, '#fdfcf8'), head(286, 62, 234, 'winter'), li(286, 94, 234, '1/09', 'FURNACE GUY', '1,140.00'), li(286, 120, 234, '1/21', 'GAS', '38.12'), li(286, 146, 234, '2/14', 'FLOWERS', '24.99'),
      li(286, 172, 234, '3/08', 'MOTEL, 1 NIGHT', '89.00'), T(348, 189, 'Friday', 12.5, `${TYPE} fill="#6d777e"`), li(286, 216, 234, '3/27', 'GAS', '41.60'), spot('furnace', 277, 77, 252, 26), spot('motel', 277, 155, 252, 42)),
    turned(-1, 670, 220, sheet(540, 12, 266, 396), head(558, 44, 230, 'all last year'), ['1/16', '3/19', '5/21', '7/16', '9/17', '11/19'].map((d, i) => li(558, 76 + i * 25, 230, d, 'CASH ADVANCE', '500.00')).join(''),
      li(558, 240, 230, '8/22', 'SCHOOL SHOES', '58.40'), li(558, 266, 230, '10/30', 'CANDY', '19.75'), li(558, 300, 230, '12/18', 'TELESCOPE', '340.00'), li(558, 326, 230, '12/20', 'WRAPPING', '12.60'),
      spot('cash advance', 549, 59, 248, 152), spot('telescope', 549, 283, 248, 26))
  ].join('');
}

/** What's in the two files on Gwen's desk. */
function files() {
  const folder = (x: number, c: string, dark: string, name: string, lines: [string, string, string][]) => [
    P(`M${x} 34q0-10 10-10h112q8 0 12 8l8 14h232q10 0 10 10V404q0 10-10 10H${x + 10}q-10 0-10-10Z`, `fill="${dark}" filter="url(#cu-sh)"`), R(x + 10, 58, 364, 346, c, 6), sheet(x + 26, 72, 332, 322), T(x + 22, 45, name, 17, `${MARKER} fill="#3a2f20"`),
    lines.map(([k, a, w], i) => {
      const y = 108 + i * 94;
      return T(x + 44, y, k, 12.5, `${UI} fill="#7b8790" font-weight="700" letter-spacing="1.2"`) + a.split('|').map((t, j) => T(x + 44, y + 25 + j * 22, t, 17.5, `${UI} fill="#1f2a32" font-weight="550"`)).join('') +
        (i < 2 ? line(x + 44, y + 64, x + 340, y + 64, '#dfe5e9') : '') + spot(w, x + 34, y - 20, 316, 80);
    }).join('')
  ].join('');
  return folder(6, '#e9cf97', '#d9b873', 'LUIS', [
    ['CUSTOMERS', 'Harlow, on his own, six years', 'six years'], ['HE ASKED FOR', 'a second filing cabinet', 'filing cabinet'], ['LATE ORDERS THIS YEAR', '4', 'late on four']
  ]) + folder(408, '#e9cf97', '#d9b873', 'EMIKO', [
    ['CUSTOMERS', 'none so far', 'customer of her own'], ['PROJECTS', 'the new invoice system,|she built half of it', 'invoice system'], ['EMERGENCY CONTACT', 'Maple Court nursing home,|the front desk', 'nursing home']
  ]);
}

/** Bram's spreadsheet. He printed it in color. */
function late() {
  const X = 34, W = 712;
  const week = (y: number, name: string, days: [string, string, string][]) => [
    R(X, y, W, 25, '#dde7dc'), T(X + 12, y + 18, name, 14.5, `${UI} fill="#3d5340" font-weight="700"`),
    days.map(([d, at, min], i) => {
      const yy = y + 25 + i * 28;
      return R(X, yy, W, 28, '#ffffff', 0, 'stroke="#cfd6cf"') + T(X + 12, yy + 19, d, 15, `${UI} fill="#1f2a22"`) + T(X + 150, yy + 19, 'LUIS', 15, `${UI} fill="#c62f22" font-weight="800"`) + T(X + 300, yy + 19, at, 15, `${UI} fill="#1f2a22"`) +
        T(X + 440, yy + 19, min, 15, `${UI} fill="#1f2a22"`) + T(X + 646, yy + 21, 'W', 21, `${PEN} fill="#2c4f9c"`);
    }).join('')
  ].join('');
  return [
    sheet(8, 8, 764, 416), T(X, 46, 'LATE! (after 9:00)', 23, `${UI} fill="#c62f22" font-weight="800"`), R(520, 22, 226, 34, '#c62f22', 4), T(633, 45, 'late 33% of the time', 17, `${UI} fill="#fff" font-weight="800" text-anchor="middle"`),
    T(X + 12, 80, 'Day', 13, `${UI} fill="#667268" font-weight="700"`), T(X + 150, 80, 'Who', 13, `${UI} fill="#667268" font-weight="700"`), T(X + 300, 80, 'Got here', 13, `${UI} fill="#667268" font-weight="700"`), T(X + 440, 80, 'Minutes late', 13, `${UI} fill="#667268" font-weight="700"`),
    week(90, 'Week of the 1st', [['Tuesday', '9:21', '21'], ['Thursday', '9:19', '19']]), week(177, 'Week of the 8th', []), R(X, 202, W, 34, '#ffffff', 0, 'stroke="#cfd6cf"'),
    week(242, 'Week of the 15th', [['Monday', '9:20', '20'], ['Wednesday', '9:22', '22'], ['Friday', '9:20', '20']]),
    T(X, 380, 'Total: 5 of 15 days', 16, `${UI} fill="#1f2a22" font-weight="700"`), T(746, 402, 'made by Bram', 12.5, `${UI} fill="#8a958c" text-anchor="end"`),
    spot('only person', X + 138, 64, 76, 24), spot('twenty minutes', X + 430, 116, 110, 54), spot('third of the time', 514, 17, 238, 44), spot('little', X + 634, 116, 44, 54), spot('in red', X + 138, 116, 76, 54), spot('8th', X - 5, 173, W + 10, 66)
  ].join('');
}

// ---------- handwriting ----------
/** The player's list, on the back of a field trip form. You can see the other side through the paper. */
function questions() {
  const Q = ['Is it over?', 'How many times?', 'Were you careful?', 'What hotel?', 'When did it start?', 'Does anybody at school know?', 'Why?', 'Whose credit card was it on?', 'Was it better?', 'Does your mom know?', 'Who else have you told?', 'Do you even want to be here?', 'Do I know them?', 'What did you say about me?'];
  const words: Record<number, string> = { 1: 'how many times', 2: 'careful', 5: 'at school', 7: 'credit card', 9: 'your mom', 11: 'want to be here' };
  const tilt = [-0.6, 0.5, -0.3, 0.8, -0.9, 0.4, -0.5, 0.6, -1.2, 0.3, -0.4, 0.9, -0.2, 0.5];
  const other = [40, 74, 108, 142, 200, 234, 268, 326, 360].map((y, i) => line(60, y, i % 3 === 2 ? 420 : 640, y, '#5a6b7c', 1.4)).join('') +
    T(60, 28, 'FIELD TRIP PERMISSION', 17, `${UI} fill="#5a6b7c" font-weight="700"`) + T(60, 190, 'I give my child permission to go to the', 14, `${UI} fill="#5a6b7c"`) + T(60, 316, 'Parent or guardian signature', 14, `${UI} fill="#5a6b7c"`);
  return turned(-0.8, 360, 215, sheet(8, 6, 704, 424), G('opacity=".13" transform="translate(720 14) scale(-1 1)"', other), Q.map((q, i) => {
    const x = i < 7 ? 30 : 386, y = 56 + (i % 7) * 55, hard = i === 8;
    return turned(tilt[i], x, y, T(x, y, `${i + 1}.`, 19, `${PEN} fill="${i === 5 ? '#24479a' : '#2a2c33'}"`),
      T(x + 34, y, q, hard ? 25 : 22, `${PEN} fill="${i === 5 ? '#24479a' : hard ? '#101114' : '#2a2c33'}" ${hard ? 'stroke="#101114" stroke-width="1.1"' : ''}`),
      hard ? P(`M${x + 160} ${y - 3}l7-3 5 4-6 4z`, 'fill="#6b5d4a"') : '') + (words[i] ? spot(words[i], x - 8, y - 27, i < 7 ? 344 : 318, 40) : '');
  }).join(''));
}

/** Everything the player's supposed to be doing, the way Thandi wrote it down. */
function chores() {
  const L: [string, string, string?][] = [
    ['weekly report', 'same numbers as the Friday meeting', 'weekly report'], ['help line, Thursdays', 'about 3 calls', 'help line'], ["Bram's slides", 'he asked one time, in the spring'],
    ['training the two new people', 'till October'], ['newsletter', 'August never went out', 'newsletter'], ['team schedule', 'every Friday'], ['birthday cards', 'Luis, tomorrow!', 'birthday cards'],
    ['store visits', 'two a month'], ['budget numbers', 'Gwen does them over', 'budget numbers'], ['returns', 'somebody has to sign'], ['printer paper', "we're out", 'printer paper'], ["Luis's backup", "when he's out"],
    ['inventory', 'Mondays'], ['the holiday party', 'December']
  ];
  return turned(0.6, 360, 215, sheet(8, 6, 704, 424), L.map(([t, why, word], i) => {
    const x = i < 7 ? 34 : 372, y = 46 + (i % 7) * 56;
    return T(x, y, `${i + 1}`, 17, `${MARKER} fill="#5a4a7c"`) + T(x + 30, y, t, 21, `${HAND} fill="#33285c"`) + T(x + 30, y + 21, `(${why})`, 15.5, `${HAND} fill="#5f5686"`) + (word ? spot(word, x - 8, y - 23, 330, 52) : '');
  }).join(''), P('M92 134C170 120 316 128 330 160C338 194 160 202 66 194C2 184 14 142 110 131', 'fill="none" stroke="#b3372c" stroke-width="3.2" stroke-linecap="round"'));
}

/** Rick's offer. What isn't on it is the price of the car. */
function offer() {
  const row = (y: number, name: string, value: string, pen: boolean, word = '') =>
    T(44, y, name, 16, `${UI} fill="#3c4650" font-weight="600"`) + line(44, y + 13, 616, y + 13, '#cfd6da') + T(604, y, value, pen ? 25 : 17, `${pen ? `${PEN} fill="#23469b"` : `${UI} fill="#1f262c"`} text-anchor="end"`) + (word ? spot(word, 34, y - 26, 592, 38) : '');
  return [
    sheet(8, 6, 644, 432), R(8, 6, 644, 50, '#1f4e79', 2), T(330, 39, '\u2605  PRE-APPROVED  \u2605', 22, `${UI} fill="#fff" font-weight="800" letter-spacing="3" text-anchor="middle"`),
    row(94, 'Vehicle', 'the blue one', true), T(44, 152, 'Your monthly payment', 16, `${UI} fill="#3c4650" font-weight="600"`), T(470, 172, '$389', 62, `${PEN} fill="#23469b" text-anchor="middle"`),
    P('M372 150c10-42 190-46 200-4c6 44-60 52-110 50c-60-2-100-18-88-52c16-36 170-44 196-8c16 40-50 56-104 54', 'fill="none" stroke="#23469b" stroke-width="3.4" stroke-linecap="round"'), line(44, 206, 616, 206, '#cfd6da'),
    row(242, 'Tax and title', '$1,603.00', false, 'tax and title'), row(282, 'Doc fee', '$85.00', false, 'doc fee'), row(322, 'Other', 'Environment Package   $1,195', true, 'environment package'),
    T(44, 372, 'Your salesperson', 14, `${UI} fill="#5d6870"`), T(172, 373, 'Rick', 23, `${PEN} fill="#23469b"`), R(470, 350, 146, 36, '#f1f4f5', 4), T(482, 374, 'Term:', 14, `${UI} fill="#5d6870"`), T(530, 376, '72', 21, `${PEN} fill="#23469b"`),
    T(330, 420, 'This offer is good until 6 p.m. today.', 13.5, `${UI} fill="#5d6870" text-anchor="middle"`), spot('$389', 358, 104, 226, 96, 40), spot('term: 72', 466, 346, 154, 44), spot('6 p.m.', 186, 402, 288, 27)
  ].join('');
}

/** MY FAMLY AT DINER, in crayon. Only the gray part was done with a ruler. */
function crayon() {
  const C = 'fill="none" stroke-linecap="round" stroke-linejoin="round"', me = S.player.parent === 'Dad' ? 'DAD' : 'MOM';
  const head = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#5b3a26" stroke-width="3"/>`;
  const face = (x: number, y: number, r: number) => `<circle cx="${x - r * 0.36}" cy="${y - r * 0.12}" r="3.2" fill="#2b2320"/><circle cx="${x + r * 0.36}" cy="${y - r * 0.12}" r="3.2" fill="#2b2320"/>` + P(`M${x - r * 0.45} ${y + r * 0.28}q${r * 0.45} ${r * 0.5} ${r * 0.9} 0`, `${C} stroke="#b23a2f" stroke-width="3.4"`);
  const shirt = (x: number, y: number, w: number, h: number, c: string) => P(`M${x - w / 2} ${y}q${w / 2}-14 ${w} 0l8 ${h}h${-w - 16}z`, `fill="url(#cu-wax-${c})" stroke="${WAX[c]}" stroke-width="3.4"`);
  const plate = (x: number, y: number) => `<ellipse cx="${x}" cy="${y}" rx="33" ry="13" fill="#fdfcf8" stroke="#4d78b5" stroke-width="3"/><ellipse cx="${x}" cy="${y}" rx="19" ry="7" fill="none" stroke="#9db8d8" stroke-width="2"/>`;
  const title = 'MY FAMLY AT DINER'.split(''), ink = ['#d2453a', '#2f7fb8', '#3f9a57', '#e08a2c', '#7b57ad'];
  return [
    sheet(8, 6, 664, 428, '#fdfbf4'), `<defs>${Object.entries(WAX).map(([k, c]) => `<pattern id="cu-wax-${k}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(${k.length * 17})"><rect width="7" height="7" fill="${c}" opacity=".34"/><path d="M0 2h7M0 5.4h7" stroke="${c}" stroke-width="2.3" opacity=".8"/></pattern>`).join('')}<filter id="cu-wobble" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="6"/></filter></defs>`,
    G('filter="url(#cu-wobble)"',
      title.map((c, i) => T(62 + i * 33.5, 56 + (i % 3) * 4 - (i % 2) * 5, c, 37, `${KID} fill="${ink[(i * 7) % 5]}" font-weight="700" transform="rotate(${((i * 37) % 13) - 6} ${62 + i * 33.5} 50)"`)).join(''),
      // Remy and Cal, behind the table
      shirt(266, 208, 70, 74, 'orange'), head(266, 176, 31, '#f0c9a4'), P(partnerLook(S.player) === 'he' ? 'M238 168q2-34 30-34q28 2 26 34M250 140l-4-10M266 136l0-12M282 140l6-10' : 'M236 178q-8-40 30-42q40 2 30 42q8 22 4 34M236 178q-8 20-4 34', `${C} stroke="#5a3420" stroke-width="10"`), face(266, 178, 30),
      shirt(404, 184, 74, 98, 'green'), head(404, 148, 34, '#ecc39c'), P('M372 142q4-32 34-34q32 2 32 36M380 126l-6-14M396 118l-2-16M414 118l6-16M428 128l10-12', `${C} stroke="#3a2418" stroke-width="8"`), face(404, 152, 33), T(404, 97, 'CAL', 21, `${KID} fill="#3f9a57" font-weight="700" text-anchor="middle"`),
      // The table and the plates
      P('M150 268q184-26 380 0q26 26-8 50q-186 24-366 0q-30-24-6-50z', 'fill="url(#cu-wax-brown)" stroke="#7a4a26" stroke-width="4"'), P('M210 326l-8 74M476 326l8 74', `${C} stroke="#7a4a26" stroke-width="9"`),
      plate(206, 290), plate(276, 282), plate(400, 282), plate(476, 290), [176, 246, 432].map(x => P(`M${x} 278v26M${x - 5} 276v9h10v-9`, `${C} stroke="#8d99a3" stroke-width="2.6"`)).join(''),
      P('M452 286q8-14 16-2t14-4 12 6M456 292q10-12 18 0t20-2M462 282q8 14 22 4M470 296q8-10 20-4', `${C} stroke="#e0a02c" stroke-width="4"`), `<circle cx="474" cy="282" r="5" fill="#cf3f2e"/><circle cx="486" cy="288" r="4" fill="#cf3f2e"/>`,
      // Dot, with her hand up
      shirt(92, 262, 46, 62, 'blue'), P('M72 268q-30-30-24-78M112 270q24 10 40 20', `${C} stroke="#e7bd97" stroke-width="8"`), P('M48 190l-9-12M48 190l0-16M48 190l9-13', `${C} stroke="#e7bd97" stroke-width="4.4"`), P('M80 326l-4 62M104 326l4 62', `${C} stroke="#3f5f9e" stroke-width="10"`), head(92, 232, 25, '#ecc39c'),
      P('M68 230c-16-6-10-26 4-24c-2-16 22-20 26-8c14-8 28 6 20 18c14 6 8 24-4 22', `${C} stroke="#4a2c1a" stroke-width="7.5"`), face(92, 235, 24), T(92, 420, 'ME', 23, `${KID} fill="#2f7fb8" font-weight="700" text-anchor="middle"`),
      // You, all the way across from her
      shirt(586, 214, 78, 104, 'purple'), P('M568 320l-4 74M606 320l4 74', `${C} stroke="#4b4f63" stroke-width="12"`), head(586, 172, 34, '#ecc39c'), P('M556 160q6-28 32-28q28 2 28 30', `${C} stroke="#4a2c1a" stroke-width="9"`), P('M552 226q-16-24 4-44M622 226q16-24-4-44', `${C} stroke="#e7bd97" stroke-width="9"`),
      `<circle cx="578" cy="262" r="12.5" fill="#d2382a"/>` + P('M570 256q10 14 18 4M568 266q10 8 20 0', `${C} stroke="#a52a1e" stroke-width="3"`), T(586, 420, me, 23, `${KID} fill="#7b57ad" font-weight="700" text-anchor="middle"`)),
    R(556, 146, 60, 52, '#8f979d', 0, 'stroke="#5f686f" stroke-width="3"'), [0, 1, 2, 3, 4, 5].map(i => line(560, 152 + i * 8.2, 612, 152 + i * 8.2, '#7b848b', 3)).join(''),
    spot('red spot', 558, 243, 40, 38), spot('one hand up', 24, 164, 52, 98), spot('across the table', 536, 402, 100, 26), spot('empty except', 172, 264, 344, 46), spot('cal\'s bigger', 360, 84, 92, 104), spot('straight lines', 549, 139, 74, 66, 4)
  ].join('');
}
const WAX: Record<string, string> = { orange: '#dd7f34', green: '#4a9a5c', brown: '#a8693a', blue: '#4a93c9', purple: '#8d6bb8' };

/** Greg and Jamal. Same paper, same years, and the player's own pencil all over them. */
function resumes() {
  const one = (x: number, name: string, jobs: [string, string, string, string][], skills: string, ref: string, checks: number, note: string, tilt: number, own: string[]) => {
    const X = x + 30, L = [118, 141, 190, 213, 268, 335], tick = (y: number) => P(`M${x + 12} ${y - 7}l4 6 8-13`, 'fill="none" stroke="#6f7478" stroke-width="2.2" stroke-linecap="round"');
    const head = (y: number, t: string) => T(X, y, t, 11.5, `${UI} fill="#7a858d" font-weight="700" letter-spacing="1.8"`);
    return turned(tilt, x + 195, 215, sheet(x, 6, 388, 424), T(X, 54, name, 25, `${PRINT} fill="#1f262c" font-weight="700"`), line(X, 68, x + 358, 68, '#b9c1c6', 1.4), head(93, 'WORK'),
      jobs.map(([job, place, from, to], i) => T(X, L[i * 2], `${job}, ${place}`, 15.5, `${PRINT} fill="#1f262c" font-weight="700"`) + T(X, L[i * 2 + 1], `${from} to ${to}`, 15.5, `${PRINT} fill="#3c464d"`)).join(''),
      head(246, 'SKILLS'), T(X, L[4], skills, 15.5, `${PRINT} fill="#1f262c"`), head(311, 'REFERENCE'), T(X, L[5], ref.split('|')[0], 15.5, `${PRINT} fill="#1f262c" font-style="italic"`), T(X, L[5] + 21, ref.split('|')[1], 14, `${PRINT} fill="#5d676e"`),
      L.slice(0, checks).map(tick).join(''), own.join(''),
      turned(4, x + 318, 52, R(x + 262, 16, 112, 62, '#f6dd73', 1, 'filter="url(#cu-sh)"'), note.split('|').map((t, i) => T(x + 318, 44 + i * 23, t, 21, `${PEN} fill="#3b3a30" text-anchor="middle"`)).join('')));
  };
  const same = (x: number) => spot('four months', x + 22, 127, 304, 20, 5) + spot('four months', x + 22, 199, 304, 20, 5) + spot('six years', x + 22, 102, 304, 22, 5) + spot('never late', x + 22, 317, 304, 44);
  return one(8, 'Greg Hanlon', [['Supply room', 'Lakeview Hotel', 'January 2016', 'December 2021'], ['Supply room', 'Brook School District', 'May 2022', 'now']], 'Inventery, ordering, forklift', '\u201cNever late.\u201d|A. Moreno, Lakeview Hotel', 6, 'solid', -0.7,
    [same(8), spot('typo', 32, 252, 92, 24, 5), spot('check mark', 14, 100, 24, 244)]) +
    one(424, 'Jamal Whitfield', [['Supply room', "St. Anne's Hospital", 'January 2016', 'December 2021'], ['Supply room', 'Kessler Warehouse', 'May 2022', 'now']], 'Inventory, ordering, forklift', '\u201cNever late.\u201d|D. Osei, St. Anne\'s Hospital', 1, 'ask about|gap?', 0.8,
      [`<g fill="none" stroke="#9a6b3c"><circle cx="722" cy="352" r="50" stroke-width="5" opacity=".34"/><circle cx="722" cy="352" r="46.5" stroke-width="2" opacity=".3"/><path d="M684 384a50 50 0 0 0 62 12" stroke-width="7" opacity=".3"/></g>`, same(424), spot('question from you', 682, 12, 122, 72)]);
}

// ---------- things ----------
/** What was in Mom's purse, on the little table next to her bed. */
function purse() {
  const card = (x: number, y: number, w: number, h: number, c: string, r = 7) => R(x, y, w, h, c, r, 'filter="url(#cu-sh)"');
  const mom = portrait({ id: 'mom' }, S.player, 'neutral', '#a9c3cf', 120), carol = portrait({ id: 'woman', as: 'Carol', look: ['old', 'red'] }, S.player, 'warm', '#cbb99c', 120);
  return [
    R(0, 0, 840, 440, '#9a7048', 14), [0, 1, 2, 3, 4].map(i => R(0, i * 88, 840, 88, i % 2 ? '#94693f' : '#a0764d', i === 0 || i === 4 ? 14 : 0) + line(0, i * 88, 840, i * 88, '#7a5430', 1.6)).join(''),
    // Around it: a pretzel bag, tissues, a lipstick, keys, somebody else's pills
    turned(-14, 770, 70, card(700, 14, 122, 96, '#c9772f', 4), T(761, 58, 'pretzels', 19, `${MARKER} fill="#fff4dc" text-anchor="middle"`), P('M712 22h98', 'stroke="#e9a863" stroke-width="5" stroke-dasharray="3 5"')),
    turned(9, 92, 392, card(24, 352, 138, 70, '#8fb5cf'), `<ellipse cx="93" cy="387" rx="44" ry="13" fill="#6d95b0"/>`, P('M62 388q14-26 28-10t34-10q-4 26-22 24t-40-4z', 'fill="#fdfdfb"')),
    turned(-32, 470, 404, card(430, 394, 82, 20, '#2f2a33', 4), R(492, 396, 26, 16, '#d8b25a', 2), R(516, 397, 16, 14, '#b3263a', 5)),
    turned(24, 676, 398, `<circle cx="640" cy="398" r="17" fill="none" stroke="#c4a24c" stroke-width="5"/>`, P('M657 398h52v10h-8v-6h-8v8h-8v-8h-28z', 'fill="#c4a24c"'), P('M652 410l34 26 6-6-6-5 5-6-28-20z', 'fill="#a9b0b5"')),
    turned(-7, 584, 390, card(556, 330, 52, 88, '#d5722c', 9), R(552, 318, 60, 20, '#f3f1ea', 4), R(556, 356, 52, 40, '#fbfaf5'), T(582, 372, 'R. DUNN', 9.5, `${UI} fill="#333" text-anchor="middle" font-weight="700"`), T(582, 385, 'heartburn', 9, `${UI} fill="#555" text-anchor="middle"`)),
    // The six
    turned(-5, 124, 180, sheet(22, 26, 220, 296, '#fdfcf8'), T(40, 56, 'PAGE 19', 12, `${UI} fill="#6d777e" font-weight="700" letter-spacing="1.5"`), T(40, 84, 'In an emergency, we should:', 13, `${PRINT} fill="#20282d" font-weight="700"`),
      ['Do everything', 'Keep her comfortable', 'Call the family first'].map((t, i) => R(40, 104 + i * 36, 18, 18, '#fff', 2, 'stroke="#444c52" stroke-width="1.8"') + T(70, 119 + i * 36, t, 15.5, `${PRINT} fill="#20282d"`)).join(''), P('M42 106l14 14M56 106l-14 14', 'stroke="#23469b" stroke-width="3" stroke-linecap="round"'),
      T(40, 262, 'Signed', 12, `${UI} fill="#6d777e"`), line(40, 292, 214, 292, '#9aa3a8'), T(52, 286, 'Val', 21, `${PEN} fill="#23469b"`), spot('nursing home', 26, 30, 212, 288)),
    turned(3, 372, 96, card(270, 26, 216, 136, '#dfe9ee', 10), R(270, 26, 216, 26, '#5d8aa8', 10), R(270, 40, 216, 12, '#5d8aa8'), T(282, 45, 'DRIVER\u2019S LICENSE', 12.5, `${UI} fill="#fff" font-weight="700" letter-spacing="1"`), `<image href="${mom}" x="280" y="62" width="72" height="88" preserveAspectRatio="xMidYMid slice"/>`,
      T(362, 80, 'LINDA', 17, `${UI} fill="#24323b" font-weight="700"`), T(362, 100, 'Glasses: no', 11.5, `${UI} fill="#51606a"`), T(362, 117, 'Expired', 11.5, `${UI} fill="#51606a"`), P('M462 146c-14-9-15-22-7-23q5 0 7 6q2-6 7-6c8 1 7 14-7 23z', 'fill="#d23b3b"'), spot('license', 266, 22, 224, 144, 12)),
    turned(-6, 330, 270, G('clip-path="url(#cu-torn)"', R(274, 190, 116, 164, '#fdfcf6'), pic('dad', 282, 198, 100, 148, {})), '<defs><clipPath id="cu-torn"><path d="M274 190h84l6 9 9 4 4 11 13 6v134H274z"/></clipPath></defs>', spot('your dad', 270, 186, 124, 172)),
    turned(5, 478, 238, P('M410 190l128-8 10 62-132 12z', 'fill="#f4ecd2" filter="url(#cu-sh)"'), P('M416 256l132-12 6 48-128 10z', 'fill="#fbf5e1" filter="url(#cu-sh)"'), T(426, 214, 'for my funeral', 15, `${PEN} fill="#6a4a7a"`), T(427, 246, 'NO LILIES', 21, `${PEN} fill="#4f2f66"`), P('M428 252q50-5 104-6M430 258q50-5 100-6', 'fill="none" stroke="#4f2f66" stroke-width="2"'), spot('handwriting', 404, 178, 152, 128)),
    turned(-4, 632, 188, G('transform="translate(-14 -10)"', card(566, 146, 176, 104, '#fbfbf8', 6), R(566, 146, 176, 26, '#c23b34', 6), R(566, 160, 176, 12, '#c23b34'), T(654, 165, 'IN AN EMERGENCY', 13, `${UI} fill="#fff" font-weight="700" text-anchor="middle"`), T(654, 200, 'Please call Val', 16, `${PRINT} fill="#222a30" text-anchor="middle"`), T(654, 226, '555-0148', 19, `${PRINT} fill="#222a30" text-anchor="middle" font-weight="700"`), spot('emergency', 562, 142, 184, 112))),
    turned(7, 758, 300, card(700, 220, 112, 162, '#efe6d3', 12), P('M702 236l8-14M808 374l-9 7M703 366l7 13', 'stroke="#d8caad" stroke-width="4"'), T(756, 243, 'In loving memory', 11.5, `${PRINT} fill="#6b5a3e" text-anchor="middle" font-style="italic"`), `<image href="${carol}" x="720" y="252" width="72" height="86" preserveAspectRatio="xMidYMid slice" opacity=".9"/>`, T(756, 362, 'Carol', 18, `${PRINT} fill="#4f422c" text-anchor="middle"`), spot('carol', 695, 215, 122, 172, 14))
  ].join('');
}

// ---------- photos ----------
/** Corinne's kitchen, the way Corinne wanted it to look. */
function kitchen() {
  return [
    R(0, 0, 868, 440, '#11161b', 16), pic('corinne', 12, 12, 624, 416, { chairs: 'six chairs', clock: 'clock', glasses: 'wine glasses', flour: 'flour', drawing: 'drawing' }),
    `<circle cx="672" cy="46" r="19" fill="#c98a6b"/>`, T(672, 52, 'C', 19, `${UI} fill="#fff" font-weight="700" text-anchor="middle"`), T(700, 43, 'corinne.baxter', 15, `${UI} fill="#eef3f6" font-weight="650"`), T(700, 61, 'Tuesday', 13, `${UI} fill="#8a98a2"`),
    line(652, 82, 852, 82, '#2a333b'), T(652, 116, 'So grateful for', 18, `${UI} fill="#eef3f6"`), T(652, 140, 'our little space.', 18, `${UI} fill="#eef3f6"`), line(652, 166, 852, 166, '#2a333b'),
    P('M660 190c-7-9 6-19 11-9c5-10 18 0 11 9l-11 11z', 'fill="#d9524a"'), T(692, 199, '214', 15, `${UI} fill="#c5d0d8"`), T(652, 236, 'dream kitchen omg', 14, `${UI} fill="#a9b6bf"`), T(652, 262, 'who is your contractor', 14, `${UI} fill="#a9b6bf"`), T(652, 288, 'obsessed', 14, `${UI} fill="#a9b6bf"`),
    T(652, 414, '11:08 p.m.', 13, `${UI} fill="#6f7d87"`), spot('grateful', 644, 94, 208, 58)
  ].join('');
}

/** An open guitar case, seen from above. */
function guitarCase() {
  const roll = (x: number, c: string, d: string, dash: string) => R(x, 96, 26, 330, c, 6, 'filter="url(#cu-sh)"') + line(x + 13, 104, x + 13, 420, d, 10, `stroke-dasharray="${dash}"`) + `<ellipse cx="${x + 13}" cy="98" rx="13" ry="5" fill="#e8dfcf"/>`;
  return [
    R(0, 0, 860, 440, '#5e4330', 14), [0, 1, 2, 3].map(i => R(0, i * 110, 860, 110, i % 2 ? '#594029' : '#634733', i % 3 ? 0 : 14) + line(0, i * 110, 860, i * 110, '#3f2c1d', 2)).join(''),
    // the lid and the case
    R(24, 14, 736, 196, '#1f1a18', 40, 'filter="url(#cu-sh)"'), R(38, 26, 708, 172, '#7d2b38', 30), R(24, 222, 736, 206, '#1f1a18', 40, 'filter="url(#cu-sh)"'), R(38, 234, 708, 182, '#8a303e', 30), R(120, 208, 34, 16, '#b79a55', 3), R(620, 208, 34, 16, '#b79a55', 3),
    P('M60 60q330-26 660 0M60 164q330 22 660 0', 'fill="none" stroke="#6a2430" stroke-width="2"'),
    // the guitar
    P('M96 325c0-52 44-78 92-70c26 4 34 14 54 12c22-2 34-14 60-10c34 6 46 34 46 68s-12 62-46 68c-26 4-38-8-60-10c-20-2-28 8-54 12c-48 8-92-18-92-70z', 'fill="#c98b48" stroke="#8a5724" stroke-width="5"'),
    `<circle cx="258" cy="325" r="25" fill="#2b1a10" stroke="#e6c48b" stroke-width="4"/>`, R(136, 304, 13, 42, '#4a2b18', 3), R(284, 313, 316, 24, '#4a2b18', 2), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => line(312 + i * 28, 313, 312 + i * 28, 337, '#b7a88f', 1.6)).join(''), P('M600 308h70l10 8v18l-10 8h-70z', 'fill="#3a2214"'),
    [0, 1, 2, 3, 4].map(i => line(142, 314 + i * 5.4, i === 2 ? 372 : 672, 316 + i * 4.6, '#d9d5c9', 0.9)).join(''), P('M372 325q26-22 34 2t-20 16', 'fill="none" stroke="#d9d5c9" stroke-width="1.1"'), [612, 634, 656].map(x => `<circle cx="${x}" cy="302" r="5" fill="#cfc8b8"/><circle cx="${x}" cy="348" r="5" fill="#cfc8b8"/>`).join(''),
    // the band picture, stuck into the lid
    turned(-3, 200, 112, R(66, 36, 252, 172, '#f3efe4', 3, 'filter="url(#cu-sh)"'), pic('band', 75, 45, 234, 154, { remy: 'band picture' })),
    // the pick under its tape
    P('M470 84q22-9 44 0q-3 30-22 42q-19-12-22-42z', 'fill="#e0a83a" stroke="#a8761f" stroke-width="2"'), turned(-9, 492, 100, R(446, 90, 92, 19, '#efe8cf', 1, 'opacity=".72"')), spot('guitar pick', 442, 72, 100, 60),
    // brand-new strings, with a tag that's turned over
    turned(8, 640, 106, R(576, 50, 122, 116, '#f4f1e8', 3, 'filter="url(#cu-sh)"'), R(576, 50, 122, 32, '#2f6f8f', 3), T(637, 72, 'STRINGS', 16, `${UI} fill="#fff" font-weight="800" text-anchor="middle"`), `<circle cx="637" cy="122" r="26" fill="none" stroke="#b9a45c" stroke-width="3"/><circle cx="637" cy="122" r="20" fill="none" stroke="#cbb97c" stroke-width="2"/>`,
      P('M690 60q22-2 26 16', 'fill="none" stroke="#c9473b" stroke-width="2.4"'), turned(18, 720, 96, R(702, 78, 36, 48, '#f0e2c0', 3)), spot('strings', 570, 44, 174, 126)),
    // a wrist brace that never came out of its bag
    turned(-4, 480, 384, R(404, 352, 160, 62, '#dfe8ec', 5, 'opacity=".55"'), P('M424 366h96q22 4 24 18q-2 14-24 16h-96z', 'fill="#33383d"'), P('M520 370q22 6 20 28', 'fill="none" stroke="#54606a" stroke-width="5"'), R(398, 344, 172, 20, '#d9822f', 3), T(484, 359, 'WRIST SUPPORT, 1 PC.', 11.5, `${UI} fill="#fff" font-weight="700" text-anchor="middle"`), P('M414 372q60-10 130-2', 'fill="none" stroke="#fff" stroke-width="2.5" opacity=".6"'), spot('wrist brace', 394, 340, 182, 78)),
    roll(776, '#c0392f', '#f0d9a8', '3 12'), roll(804, '#2f7a5c', '#e9efe6', '12 8'), roll(828, '#3b5f9c', '#f4f1e4', '2 9'), spot('wrapping paper', 770, 88, 86, 342)
  ].join('');
}

/** Three of the eleven pictures from the dinner. */
function groupChat() {
  return [
    R(0, 0, 860, 440, '#11161b', 16), ['#2f716f', '#c4513f', '#6a5574', '#8a6a4a'].map((c, i) => `<circle cx="${34 + i * 20}" cy="31" r="14" fill="${c}" stroke="#11161b" stroke-width="2.5"/>`).join(''),
    T(128, 28, 'Dev, Thandi, Tunde, Oscar', 15.5, `${UI} fill="#eef3f6" font-weight="650"`), T(128, 46, 'Dev added 11 photos', 13, `${UI} fill="#8a98a2"`), T(842, 36, 'yesterday', 13.5, `${UI} fill="#8a98a2" text-anchor="end"`),
    pic('dinner1', 14, 62, 408, 272, { chair: 'empty chair' }), pic('dinner2', 438, 62, 408, 272, { cake: 'birthday', sleeve: 'somebody else' }), pic('dinner3', 14, 346, 126, 84, {}), spot('great time', 14, 346, 126, 84),
    ['#4b3a33', '#5a4437', '#43393f', '#5d4a3a', '#3f3a3c', '#54423a'].map((c, i) => R(152 + i * 108, 346, 98, 84, c, 4) + P(`M${160 + i * 108} 424q12-34 32-30t26-18 20 48z`, 'fill="#fff" opacity=".07"')).join(''), R(800, 346, 46, 84, '#1c242b', 4), T(823, 394, '+2', 16, `${UI} fill="#a9b6bf" text-anchor="middle"`)
  ].join('');
}

/** The picture everybody on the street is scared of. */
function neighbors() {
  const say = (y: number, c: string, t: string[], likes = '') => `<circle cx="592" cy="${y}" r="11" fill="${c}"/>` + t.map((q, i) => T(612, y + 5 + i * 19, q, 14.5, `${UI} fill="#dfe7ec"`)).join('') + (likes ? P(`M820 ${y - 4}c-5-6 4-13 8-6c4-7 13 0 8 6l-8 8z`, 'fill="#d9524a"') + T(842, y + 5, likes, 13, `${UI} fill="#a9b6bf"`) : '');
  return [
    R(0, 0, 868, 440, '#11161b', 16), T(22, 34, 'Your street', 17, `${UI} fill="#eef3f6" font-weight="700"`), T(548, 34, 'Neighbor, 6 minutes ago', 13, `${UI} fill="#8a98a2" text-anchor="end"`),
    '<clipPath id="cu-photo"><rect x="14" y="50" width="548" height="376" rx="5"/></clipPath>', G('clip-path="url(#cu-photo)"', G('filter="url(#cu-faint)"', pic('sidewalk', 14, 50, 548, 376, {}))), pic('sidewalk', 14, 50, 548, 376, { hood: 'hood', foil: 'foil', van: 'white van', number: 'number 45', boots: 'boots', curtain: 'curtain' }, 'opacity="0"'),
    T(582, 34, '14 comments', 15.5, `${UI} fill="#eef3f6" font-weight="650"`), line(578, 50, 852, 50, '#2a333b'), say(80, '#8b5a7c', ['He\'s picking a house to rob.']), say(126, '#4f7a8c', ['hood up, can\'t even see', 'his face']), say(190, '#7c7a4a', ['whose van is that??']), say(236, '#5c6b9c', ['look at those boots']),
    say(282, '#8c5a4a', ['I\'ve seen him around here', 'before'], '9'), say(346, '#4a8c6b', ['locking my door rn']), T(612, 398, 'and 8 more', 13.5, `${UI} fill="#8a98a2"`)
  ].join('');
}

/** The Fourth of July. A print from back then: white edge, faded, one bent corner. */
function oldPhoto() {
  return turned(-1.6, 225, 222, sheet(10, 8, 430, 430, '#f6f1e4'), '<filter id="cu-old"><feColorMatrix type="matrix" values=".78 .16 .06 0 .07  .10 .80 .06 0 .05  .10 .16 .58 0 .06  0 0 0 1 0"/></filter>', G('filter="url(#cu-old)"', pic('favorite', 30, 28, 390, 390, {})),
    pic('favorite', 30, 28, 390, 390, { curtains: 'curtains', middle: 'middle', bike: 'bike', pool: 'pool', shoes: 'shoes', shadow: 'your dad' }, 'opacity="0"'), P('M404 8l36 34V8z', 'fill="#33414b"'), P('M404 8l4 30 32 4z', 'fill="#e6dec9"'), P('M30 300q190-14 390 6', 'fill="none" stroke="#fff" stroke-width="1.4" opacity=".28"'));
}

/** The wall by the register at Oscar's. */
function wall() {
  const frame = (x: number, y: number, w: number, h: number, c: string, art: string, word: string, deg: number) =>
    turned(deg, x + w / 2, y + h / 2, R(x - 9, y - 9, w + 18, h + 18, c, 3, 'filter="url(#cu-sh)"'), R(x - 4, y - 4, w + 8, h + 8, '#f1ebdd', 1), art, spot(word, x - 11, y - 11, w + 22, h + 22, 4));
  const W = 240, H = 160;
  return [
    R(0, 0, 860, 440, '#7a2f27', 14), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => line(40 + i * 78, 8, 40 + i * 78, 432, '#6d2821', 7)).join(''),
    frame(34, 32, W, H, '#3a2a20', pic('toast1', 34, 32, W, H, {}), 'white dress', -1.2), frame(310, 26, W, H, '#2b2b2e', pic('toast2', 310, 26, W, H, {}), 'closed sign', 0.8), frame(586, 34, W, H, '#5a3d27', pic('toast3', 586, 34, W, H, {}), 'apron', -0.6),
    frame(34, 246, W, H, '#2b2b2e', pic('toast4', 34, 246, W, H, {}), 'turkey', 1.1), frame(586, 248, W, H, '#3a2a20', pic('toast5', 586, 248, W, H, {}), 'birthday', 0.9),
    // The 84, in the best frame on the wall
    turned(-0.4, 430, 326, R(342, 220, 176, 212, '#b08a3c', 5, 'filter="url(#cu-sh)"'), R(349, 227, 162, 198, 'none', 3, 'stroke="#e6c878" stroke-width="3"'), R(357, 235, 146, 182, '#8c6a28', 2), R(362, 240, 136, 172, '#fbf9f1', 1),
      [262, 274, 286].map((y, i) => line(376, y, i === 2 ? 440 : 484, y, '#b5bcc0', 2.4)).join(''), T(430, 352, '84', 62, `${UI} fill="#c0392f" font-weight="800" text-anchor="middle"`), [374, 386, 398].map((y, i) => line(376, y, i === 1 ? 460 : 484, y, '#c9cfd2', 2)).join(''), spot('84', 338, 216, 184, 220, 6))
  ].join('');
}

export const CLOSEUPS: Record<string, Closeup> = {
  'farah-resigns': { what: 'Your calendar, with everything that has Farah in it', w: 780, h: 428, draw: calendar },
  'the-hotline': { what: 'A folder with nineteen bills from Lakeside', w: 820, h: 428, draw: hotline },
  'your-review': { what: 'Farah\'s slides, with your comments next to them', w: 820, h: 428, draw: slides },
  'the-dose': { what: 'The back of the medicine bottle', w: 760, h: 428, draw: label },
  'the-joint-account': { what: 'The bills from the last two years', w: 820, h: 430, draw: bills },
  'the-reorg': { what: 'Luis\'s file and Emiko\'s file', w: 804, h: 424, draw: files },
  'the-nine-oclock-rule': { what: 'Bram\'s spreadsheet', w: 780, h: 436, draw: late },
  after: { what: 'Your list of fourteen questions', w: 720, h: 436, draw: questions },
  burnout: { what: 'The list Thandi wrote, with everything you\'re supposed to be doing', w: 720, h: 436, draw: chores },
  'the-dealership': { what: 'The offer Rick wrote', w: 660, h: 444, draw: offer },
  'phone-at-dinner': { what: 'Dot\'s drawing of your family at dinner', w: 680, h: 440, draw: crayon },
  'the-resumes': { what: 'Greg\'s résumé and Jamal\'s résumé', w: 820, h: 436, draw: resumes },
  'the-form': { what: 'Everything that was in your mom\'s purse', w: 840, h: 440, photos: ['dad'], draw: purse },
  'highlight-reel': { what: 'Corinne\'s picture of her new kitchen', w: 868, h: 440, photos: ['corinne'], draw: kitchen },
  'before-them': { what: 'Your old guitar case, open', w: 860, h: 440, photos: ['band'], draw: guitarCase },
  'the-group-text': { what: 'Dev\'s photos in the group chat', w: 860, h: 440, loose: ['decided not to', 'nobody told you'], photos: ['dinner1', 'dinner2', 'dinner3'], draw: groupChat },
  'suspicious-person': { what: 'The blurry photo on the neighborhood app, with its comments', w: 868, h: 440, photos: ['sidewalk'], draw: neighbors },
  'the-favorite': { what: 'An old photo of you, Val and Nico', w: 450, h: 446, photos: ['favorite'], draw: oldPhoto },
  'the-toast': { what: 'Six pictures on the wall by the register', w: 860, h: 440, photos: ['toast1', 'toast2', 'toast3', 'toast4', 'toast5'], draw: wall }
};

/** Takes the photos ahead of time, one after the other, with room in between for the picture on the screen. */
export async function takePhotos(id: string) {
  for (const name of CLOSEUPS[id]?.photos || []) {
    await new Promise(r => setTimeout(r, 350));
    photo(name, S.player);
  }
}

export const closeupArt = (id: string) => {
  const c = CLOSEUPS[id];
  return c && `<svg viewBox="0 0 ${c.w} ${c.h}" role="img" aria-label="${esc(c.what)}" xmlns="http://www.w3.org/2000/svg"><defs>${SOFT}</defs>${c.draw()}</svg>`;
};

export { G, line, P, pic, PEN, PRINT, R, sheet, screen, spot, T, turned, MARKER, UI };
