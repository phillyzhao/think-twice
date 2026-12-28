import * as THREE from 'three';
import { rng } from '../core/dom';
import { onPhone, timeNow } from './clock';
import { cloth, Kit, V3 } from './kit';
import { blob } from './puppet';
import {
  CREAM, GREEN, INK, MUSTARD, PAPER, PI, RED, STEEL, TEAL, WOOD, curl, gift, hangingCoat, lathe, picture, ringOf, rod,
  scribble, sheet, shiny, shoe, slab, tube
} from './shapes';
import type { Make, Thing } from './things';

/** A sheet of paper on the wall: white, a bit curled, held up by two strips of tape. Its middle is at (x, y). */
export function taped(k: Kit, m: THREE.Material, w: number, h: number, x: number, y: number, tilt: number) {
  const g = new THREE.Group(), old = k.g;
  k.g = g;
  curl(sheet(k, w, h, m, [0, 0, 0.004], [0, 0, 0]), (_, v) => 0.012 * Math.max(0, -v / h) ** 2 + 0.002);
  for (const s of [-1, 1]) k.box(0.05, 0.018, 0.0015, '#efe3b4', [s * w * 0.44, h * 0.48, 0.008], [0, 0, s * -0.6]);
  k.g = old;
  k.add(g, [x, y, 0], [0, 0, tilt]);
}

/** Words the way people write them on a piece of paper at home. *Words like this* are red. */
function handwritten(key: string, words: string, c: string, eyes = false) {
  return picture('says-' + key + words, 380, 300, (x, w, h) => {
    x.fillStyle = '#fbf8ee';
    x.fillRect(0, 0, w, h);
    const lines = words.split('\n');
    const size = Math.min(84, 250 / lines.length, 560 / Math.max(...lines.map(l => l.length)));
    x.font = `800 ${size}px "Marker Felt", "Chalkboard SE", "Comic Sans MS", Atkinson, sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    lines.forEach((l, i) => {
      x.fillStyle = l.startsWith('*') ? '#d2281e' : c;
      x.fillText(l.replaceAll('*', ''), w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.12);
    });
    if (!eyes) return;

    // somebody's kid stuck googly eyes on it
    for (const s of [-1, 1]) {
      x.fillStyle = '#ffffff';
      x.strokeStyle = '#24262c';
      x.lineWidth = 3;
      x.beginPath();
      x.arc(w / 2 + s * 30, 34, 22, 0, 7);
      x.fill();
      x.stroke();
      x.fillStyle = '#24262c';
      x.beginPath();
      x.arc(w / 2 + s * 30 + 6, 40, 10, 0, 7);
      x.fill();
    }
  });
}

/** A hook on the wall with something hanging from it. */
function hook(k: Kit, y: number) {
  k.box(0.07, 0.07, 0.014, WOOD, [0, y, 0.007], [0, 0, 0], 1);
  rod(k, [0, y, 0.014], [0, y - 0.004, 0.06], 0.007, k.metal('#c9a24a'));
  rod(k, [0, y - 0.004, 0.06], [0, y + 0.02, 0.07], 0.007, k.metal('#c9a24a'));
}

/** An upright card on the wall, lying down everywhere else. `h` is how tall it is. */
function card(k: Kit, o: Make, h: number, draw: () => void) {
  const g = new THREE.Group(), old = k.g;
  k.g = g;
  draw();
  k.g = old;
  if (o.place === 'wall') k.add(g);
  else k.add(g, [0, 0.012, h / 2], [-PI / 2, 0, 0]);
}

/** The biggest letters that fit on a sheet of w x h, on as many lines as that takes. */
function fitted(x: CanvasRenderingContext2D, words: string, w: number, h: number, font: (size: number) => string) {
  const all = words.split('\n').flatMap(l => l.split(' '));
  let best = { size: 0, lines: [words] };
  const tries = words.includes('\n') ? [words.split('\n')] : all.map((_, n) => {
    // n + 1 lines, all about as long as each other
    const long = words.length / (n + 1), lines = [''];
    for (const word of all) {
      const last = lines[lines.length - 1];
      if (last && last.length + word.length / 2 > long && lines.length <= n) lines.push(word);
      else lines[lines.length - 1] = last ? last + ' ' + word : word;
    }
    return lines;
  });
  x.font = font(100);
  for (const lines of tries) {
    const wide = Math.max(...lines.map(l => x.measureText(l).width)) / 100;
    const size = Math.min(w / wide, h / (lines.length * 1.12));
    if (size > best.size) best = { size, lines };
  }
  return best;
}

/** One sheet with words you can read from the other side of the room. A number alone is what a runner wears. */
function noteSheet(words: string) {
  const number = /^\d+$/.test(words);
  return picture('note-' + words, 480, 340, (x, w, h) => {
    x.fillStyle = number ? '#ffffff' : '#fdf9ec';
    x.fillRect(0, 0, w, h);
    const font = (size: number) => number
      ? `800 ${size}px "Avenir Next Condensed", "Arial Narrow", Atkinson, sans-serif`
      : `800 ${size}px "Marker Felt", "Chalkboard SE", "Comic Sans MS", Atkinson, sans-serif`;
    const { size, lines } = fitted(x, words, w * 0.86, h * (number ? 0.72 : 0.8), font);
    x.font = font(size);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = number ? '#c4261d' : '#2b3040';
    const middle = number ? h * 0.57 : h * 0.51;
    lines.forEach((l, i) => x.fillText(l, w / 2, middle + (i - (lines.length - 1) / 2) * size * 1.12));
    if (!number) return;
    x.fillStyle = '#2f5b8c';
    x.fillRect(0, 0, w, h * 0.15);
    x.fillStyle = '#8b929a';
    for (const a of [0.05, 0.95]) for (const b of [0.23, 0.93]) {
      x.beginPath();
      x.arc(w * a, h * b, 7, 0, 7);
      x.fill();
    }
  });
}

/** What people carry: papers, bags, clothes, presents. */
export const CARRIED: Record<string, Thing> = {
  // what people carry
  phone: {
    size: [0.08, 0.014, 0.155],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    lies: true,
    make(k, o) {
      k.box(0.078, 0.011, 0.155, INK, [0, 0.006, 0], [0, 0, 0], 1);
      const canvas = document.createElement('canvas'), screen = new THREE.CanvasTexture(canvas);
      canvas.width = 128;
      canvas.height = 256;
      screen.colorSpace = THREE.SRGBColorSpace;
      let shown = '';

      const draw = (time: string) => {
        const x = canvas.getContext('2d')!, w = canvas.width, h = canvas.height;
        const g = x.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#24506a');
        g.addColorStop(1, '#102033');
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#ffffff';
        x.font = '600 38px Atkinson, sans-serif';
        x.textAlign = 'center';
        x.fillText(time, w / 2, 60);

        for (let i = 0; i < 3; i++) {
          x.fillStyle = 'rgba(255,255,255,.22)';
          x.beginPath();
          x.roundRect(12, 92 + i * 46, w - 24, 38, 9);
          x.fill();
          x.fillStyle = ['#7ad08a', '#7ad08a', '#ffd27a'][i];
          x.fillRect(20, 101 + i * 46, 20, 20);
          x.fillStyle = 'rgba(255,255,255,.85)';
          x.fillRect(48, 103 + i * 46, 52, 5);
          x.fillRect(48, 114 + i * 46, 36, 4);
        }
        screen.needsUpdate = true;
        shown = time;
      };

      const lit = new THREE.MeshBasicMaterial({ map: screen, color: new THREE.Color(1.05, 1.05, 1.05) });
      const s = k.mesh(new THREE.PlaneGeometry(0.07, 0.146), lit, [0, 0.0125, 0], [-PI / 2, 0, 0]);
      s.castShadow = false;
      s.userData.live = true;
      draw(onPhone(timeNow(0, o.night)));

      // the same time as the clock on the wall
      return (_, t) => {
        const time = onPhone(timeNow(t, o.night));
        if (time !== shown) draw(time);
      };
    },
  },
  keys: {
    size: [0.13, 0.018, 0.12],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0, -0.03], out: 0.004 },
    lies: true,
    make(k, o) {
      const s = k.metal('#c9cdd0', 0.25), b = k.metal('#c9a24a', 0.3);
      ringOf(k, 0.022, 0.0022, s, [0, 0.006, -0.02], [PI / 2, 0, 0]);

      [[0.5, s], [-0.15, b], [-0.8, s]].forEach(([a, m]: any, i) => {
        const g = new THREE.Group(), old = k.g;
        k.g = g;
        ringOf(k, 0.013, 0.0045, m, [0, 0, 0.012], [PI / 2, 0, 0]);
        k.box(0.008, 0.0035, 0.055, m, [0, 0, 0.052]);
        for (let j = 0; j < 3; j++) k.box(0.008, 0.0035, 0.006, m, [0.006, 0, 0.06 + j * 0.009]);
        k.g = old;
        k.add(g, [Math.sin(a) * 0.022, 0.006 + i * 0.003, -0.02 + Math.cos(a) * 0.022], [0, a, 0]);
      });

      k.box(0.034, 0.013, 0.052, INK, [-0.034, 0.008, -0.052], [0, 0.6, 0], 1);
      if (o.says !== 'bowling pin') return;

      // a small bowling pin on the ring: white, thin at the neck, two red stripes around it
      const pin = new THREE.Group(), old = k.g;
      k.g = pin;
      lathe(
        k,
        [
          [0, 0], [0.008, 0.0005], [0.0135, 0.012], [0.0145, 0.02], [0.012, 0.031], [0.0062, 0.042], [0.0058, 0.048],
          [0.0084, 0.056], [0.0078, 0.063], [0.004, 0.0675], [0, 0.068]
        ],
        shiny('#fbf8f0', 0.25), [0, 0, 0], [0, 0, 0], 20
      );
      for (const y of [0.0425, 0.0475]) ringOf(k, 0.0058, 0.0011, '#d2281e', [0, y, 0], [PI / 2, 0, 0]);
      k.g = old;
      rod(k, [0.014, 0.007, -0.034], [0.034, 0.0135, -0.044], 0.0014, s, 6);
      k.add(pin, [0.092, 0.0142, -0.076], [PI / 2, 0, 1.08]);
    },
  },
  money: {
    size: [0.2, 0.03, 0.14],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    lies: true,
    make(k) {
      const m = picture('bill', 256, 110, (x, w, h) => {
        x.fillStyle = '#b9cba6';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = '#4f7350';
        x.lineWidth = 6;
        x.strokeRect(8, 8, w - 16, h - 16);
        x.fillStyle = '#4f7350';
        x.beginPath();
        x.ellipse(w / 2, h / 2, 26, 34, 0, 0, 7);
        x.fill();
        x.fillStyle = '#d9e5ca';
        x.beginPath();
        x.ellipse(w / 2, h / 2 - 6, 11, 13, 0, 0, 7);
        x.fill();
        x.font = '800 30px Atkinson, sans-serif';
        x.fillStyle = '#3d5c3f';
        x.fillText('20', 20, 42);
        x.fillText('20', w - 58, h - 20);
      });
      for (let i = 0; i < 6; i++) {
        const o = sheet(k, 0.155, 0.066, m, [-0.02 + i * 0.006, 0.004 + i * 0.0035, 0.01 - i * 0.004], [
          -PI / 2, 0, -0.45 + i * 0.17
        ]);
        curl(o, (x, y) => 0.05 * x * x * 6 + y * 0.01);
      }
    },
  },
  receipt: {
    size: [0.09, 0.05, 0.28],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    lies: true,
    make(k) {
      const m = picture('receipt', 128, 384, (x, w, h) => {
        x.fillStyle = '#fbf9f3';
        x.fillRect(0, 0, w, h);
        x.lineWidth = 3;
        x.fillStyle = '#3a3d42';
        x.font = '700 17px AtkinsonMono, monospace';
        x.textAlign = 'center';
        x.fillText('RECEIPT', w / 2, 34);

        for (let i = 0; i < 11; i++) {
          x.fillStyle = '#5a5e66';
          x.fillRect(14, 58 + i * 23, 30 + ((i * 17) % 28), 5);
          x.fillRect(w - 38, 58 + i * 23, 24, 5);
        }

        x.fillRect(14, 322, w - 28, 3);
        x.fillStyle = '#24262c';
        x.fillRect(14, 336, 40, 9);
        x.fillRect(w - 50, 336, 36, 9);
      });
      curl(sheet(k, 0.08, 0.26, m, [0, 0.003, 0]), (_, y) =>
        Math.max(0, Math.abs(y) - 0.07) ** 2 * 4.6 + 0.002 * Math.sin(y * 40));
    },
  },
  envelope: {
    size: [0.23, 0.012, 0.125],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    lies: true,
    make(k, o) {
      const m = picture('envelope' + (o.says || ''), 256, 140, (x, w, h) => {
        x.fillStyle = '#f0e6cf';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = 'rgba(120,100,70,.35)';
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(0, 0);
        x.lineTo(w / 2, h * 0.56);
        x.lineTo(w, 0);
        x.stroke();
        x.lineWidth = 3;
        scribble(x, 92, 88, 96, 3, 16);
        x.fillStyle = '#b5483a';
        x.fillRect(w - 42, 12, 28, 34);
        x.fillStyle = '#f7ead0';
        x.fillRect(w - 36, 18, 16, 22);
        if (!o.says) return;
        x.font = `800 ${Math.min(44, 330 / o.says.length)}px "Marker Felt", "Chalkboard SE", Atkinson, sans-serif`;
        x.fillStyle = '#f0e6cf';
        x.fillRect(8, 56, 206, 62);
        x.fillStyle = '#c4261d';
        x.fillText(o.says, 14, 102);
      });
      k.box(0.226, 0.008, 0.122, '#e9dec5', [0, 0.005, 0]);
      k.mesh(new THREE.PlaneGeometry(0.226, 0.122), m, [0, 0.0095, 0], [-PI / 2, 0, 0]);
    },
  },
  letter: {
    size: [0.3, 0.03, 0.3],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    lies: true,
    wall: true,
    make(k, o) {
      const m = picture('letter', 256, 330, (x, w, h) => {
        x.fillStyle = '#fbf7ec';
        x.fillRect(0, 0, w, h);
        x.lineWidth = 2.6;
        scribble(x, 26, 40, 90, 1, 20, '#2f4a78', 2);
        scribble(x, 26, 78, 204, 10, 21, '#2f4a78', 7);
        scribble(x, 140, 304, 80, 1, 20, '#2f4a78', 4);
        x.fillStyle = 'rgba(0,0,0,.05)';
        x.fillRect(0, h / 3, w, 3);
        x.fillRect(0, (h / 3) * 2, w, 3);
      });

      if (o.place === 'wall') {
        if (o.says) taped(k, handwritten('letter', o.says, '#24262c', true), 0.42, 0.33, 0, 0.17, 0);
        else taped(k, m, 0.23, 0.3, 0, 0.16, 0.02);
        return;
      }

      curl(sheet(k, 0.21, 0.275, m, [0.02, 0.006, 0], [-PI / 2, 0, 0.12]), (_, y) =>
        0.006 * Math.abs(Math.sin((y / 0.275) * 3 * PI)) + 0.002);
      k.box(0.2, 0.006, 0.11, '#e9dec5', [-0.05, 0.003, 0.05], [0, 0.35, 0]);
    },
  },
  papers: {
    size: [0.34, 0.04, 0.36],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    lies: true,
    wall: true,
    make(k, o) {
      const heading = o.place === 'wall' ? '' : o.says || '';
      const m = picture('form' + heading, 256, 330, (x, w, h) => {
        x.fillStyle = '#fbfaf5';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#2c333b';
        if (heading) {
          x.font = `800 ${Math.min(46, 340 / heading.length)}px Atkinson, sans-serif`;
          x.fillText(heading, 22, 46);
        } else x.fillRect(24, 26, 128, 11);
        for (let i = 0; i < 9; i++) {
          x.fillStyle = '#8b929a';
          x.fillRect(24, 58 + i * 21, 150 + ((i * 53) % 58), 4);
        }

        for (let i = 0; i < 2; i++) {
          x.strokeStyle = '#4a4f58';
          x.lineWidth = 2;
          x.strokeRect(24, 254 + i * 22, 13, 13);
          x.fillStyle = '#8b929a';
          x.fillRect(46, 259 + i * 22, 92, 4);
        }

        x.fillStyle = '#4a4f58';
        x.fillRect(120, 306, 112, 2);
      });

      if (o.place === 'wall') {
        if (o.says) taped(k, handwritten('papers', o.says, '#6a3fa0'), 0.38, 0.3, 0, 0.16, -0.02);
        else {
          const list = picture('list', 220, 290, (x, w, h) => {
            x.fillStyle = '#fdf6cf';
            x.fillRect(0, 0, w, h);
            x.lineWidth = 3.4;
            scribble(x, 24, 40, 120, 1, 20, '#b5483a', 5);

            for (let i = 0; i < 6; i++) {
              x.strokeStyle = '#4a4f58';
              x.strokeRect(24, 68 + i * 34, 15, 15);
              scribble(x, 52, 78 + i * 34, 120 - ((i * 31) % 40), 1, 20, '#2f4a78', i + 11);
            }
          });

          taped(k, m, 0.21, 0.275, -0.25, 0.16, 0.03);
          taped(k, list, 0.2, 0.26, 0.0, 0.19, -0.03);
          taped(k, m, 0.21, 0.275, 0.25, 0.15, 0.015);
        }
        return;
      }

      const r = rng(8);
      for (let i = 0; i < 7; i++)
        k.box(
          0.212,
          0.0022,
          0.277,
          i % 2 ? '#f3efe5' : '#e9e5da',
          [-0.03 + r() * 0.012, 0.002 + i * 0.0027, r() * 0.012],
          [0, (r() - 0.5) * 0.12, 0]
        );
      k.mesh(new THREE.PlaneGeometry(0.21, 0.275), m, [-0.02, 0.0215, 0.004], [-PI / 2, 0, 0.05]);
      rod(k, [0.12, 0.012, 0.09], [0.15, 0.012, -0.05], 0.0052, '#2f5b8c', 10);
      rod(k, [0.12, 0.012, 0.09], [0.117, 0.012, 0.103], 0.0026, INK, 8);
    },
  },
  /** Words you can really read: `[show note counter "214"]`, or from the list in says.ts. */
  note: {
    size: [0.25, 0.17, 0.12],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.025, 0], out: 0.004 },
    wall: true,
    make(k, o) {
      const m = noteSheet(o.says || 'NOTE'), w = 0.24, h = 0.17;
      if (o.place === 'wall') return void taped(k, m, 0.36, 0.255, 0, 0.13, -0.02);
      if (o.place === 'hand') {
        k.box(w, h, 0.0015, '#f3efe2', [0, h / 2, 0]);
        return void k.mesh(new THREE.PlaneGeometry(w, h), m, [0, h / 2, 0.0012]);
      }
      // anywhere else it's folded in half and stands up by itself
      k.box(w, h, 0.0015, '#f3efe2', [0, h * 0.485, 0.026], [-0.25, 0, 0]);
      k.mesh(new THREE.PlaneGeometry(w, h), m, [0, h * 0.485, 0.0275], [-0.25, 0, 0]);
      k.box(w, h, 0.0015, '#e3dcc8', [0, h * 0.485, -0.02], [0.25, 0, 0]);
    },
  },
  clipboard: {
    size: [0.24, 0.35, 0.03],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.03, 0], out: 0.008 },
    wall: true,
    make(k, o) {
      const list = picture('clipboard', 240, 320, (x, w, h) => {
        x.fillStyle = '#fdfcf6';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#2c333b';
        x.fillRect(20, 26, 110, 12);
        for (let i = 0; i < 9; i++) {
          x.strokeStyle = '#4a4f58';
          x.lineWidth = 3;
          x.strokeRect(20, 60 + i * 28, 15, 15);
          x.fillStyle = '#8b929a';
          x.fillRect(48, 65 + i * 28, 100 + ((i * 37) % 62), 5);
          if (i > 4) continue;
          x.strokeStyle = '#2f6a48';
          x.lineWidth = 4;
          x.beginPath();
          x.moveTo(22, 66 + i * 28);
          x.lineTo(28, 74 + i * 28);
          x.lineTo(40, 56 + i * 28);
          x.stroke();
        }
      });
      const steel = k.metal(STEEL, 0.25);
      const build = () => {
        k.box(0.235, 0.33, 0.007, '#8a5a34', [0, 0.165, 0], [0, 0, 0], 1);
        k.box(0.206, 0.272, 0.004, '#efebe0', [0, 0.148, 0.004]);
        k.mesh(new THREE.PlaneGeometry(0.206, 0.272), list, [0, 0.148, 0.0065]);
        k.box(0.1, 0.03, 0.012, steel, [0, 0.306, 0.009], [0, 0, 0], 1);
        k.cyl(0.009, 0.009, 0.1, steel, [0, 0.324, 0.01], [0, 0, PI / 2], 12);
        k.box(0.045, 0.02, 0.006, steel, [0, 0.34, 0.008], [0, 0, 0], 1);
      };
      if (o.place === 'hand' || o.place === 'wall') return build();
      const g = new THREE.Group(), old = k.g;
      k.g = g;
      build();
      k.g = old;
      k.add(g, [0, 0.004, 0.17], [-PI / 2, 0, 0]);
    },
  },
  openbook: {
    size: [0.4, 0.05, 0.27],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k, o) {
      const c = o.color || TEAL;
      for (const s of [-1, 1]) {
        const page = picture('page' + s, 260, 350, (x, w, h) => {
          x.fillStyle = '#fbf7ea';
          x.fillRect(0, 0, w, h);
          const inside = x.createLinearGradient(s < 0 ? w : 0, 0, s < 0 ? w * 0.8 : w * 0.2, 0);
          inside.addColorStop(0, 'rgba(70,50,30,.45)');
          inside.addColorStop(1, 'rgba(70,50,30,0)');
          x.fillStyle = '#6a6459';
          if (s < 0) x.fillRect(70, 34, 120, 12);
          for (let i = s < 0 ? 2 : 0; i < 16; i++) x.fillRect(30, 40 + i * 18, i % 5 === 4 ? 120 : 200, 5);
          x.fillStyle = inside;
          x.fillRect(0, 0, w, h);
        });
        k.box(0.196, 0.005, 0.264, c, [s * 0.099, 0.004, 0], [0, 0, s * 0.03]);
        k.box(0.182, 0.016, 0.25, '#e6dfcb', [s * 0.093, 0.013, 0], [0, 0, s * 0.03]);
        // each page rises out of the fold and falls off toward its edge
        curl(sheet(k, 0.186, 0.252, page, [s * 0.094, 0.021, 0]), x => {
          const u = Math.max(0, Math.min(1, s * x / 0.186 + 0.5));
          return 0.034 * Math.sin(Math.PI * Math.sqrt(u)) ** 0.8;
        });
      }
    },
  },
  book: {
    size: [0.19, 0.045, 0.25],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    lies: true,
    make(k, o) {
      const c = o.color || [RED, TEAL, '#6a4a78', GREEN][o.seed % 4];
      for (const y of [0.003, 0.038]) k.box(0.178, 0.005, 0.242, c, [0, y, 0]);
      k.box(0.012, 0.038, 0.242, c, [-0.086, 0.0205, 0], [0, 0, 0], 1);
      k.box(0.162, 0.03, 0.23, PAPER, [0.002, 0.0205, 0]);
      k.box(0.1, 0.0012, 0.012, MUSTARD, [0.005, 0.0415, -0.05]);
      k.box(0.07, 0.0012, 0.007, CREAM, [0.005, 0.0415, -0.02]);
      k.box(0.012, 0.001, 0.07, RED, [0.04, 0.02, 0.14]);
    },
  },
  newspaper: {
    size: [0.32, 0.02, 0.4],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    lies: true,
    make(k) {
      const m = picture('news', 320, 400, (x, w, h) => {
        x.fillStyle = '#e9e4d8';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#26282d';
        x.font = '800 38px Atkinson, sans-serif';
        x.textAlign = 'center';
        x.fillText('THE DAILY', w / 2, 46);
        x.fillRect(16, 60, w - 32, 3);
        x.fillStyle = '#8d9094';
        x.fillRect(16, 74, 168, 118);
        x.fillStyle = '#b9bbbd';
        x.fillRect(30, 118, 60, 74);
        x.fillRect(110, 96, 44, 96);

        for (let c = 0; c < 3; c++)
          for (let i = 0; i < (c === 2 ? 26 : 14); i++) {
            x.fillStyle = '#83868b';
            x.fillRect(16 + c * 100, (c === 2 ? 78 : 206) + i * 12, 84 - ((i * 13) % 20), 5);
          }
      });
      for (let i = 0; i < 4; i++)
        k.box(0.3, 0.0035, 0.37, i % 2 ? '#ddd7c9' : '#e6e0d2', [i * 0.002, 0.003 + i * 0.0042, 0]);
      k.mesh(new THREE.PlaneGeometry(0.3, 0.37), m, [0.004, 0.0188, 0], [-PI / 2, 0, 0]);
    },
  },
  ring: {
    size: [0.09, 0.1, 0.09],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.03, 0], out: 0.04 },
    make(k) {
      const v = cloth('#2f3a5c', 0.95);
      k.box(0.078, 0.038, 0.078, v, [0, 0.019, 0], [0, 0, 0], 1);
      k.box(0.078, 0.02, 0.078, v, [0, 0.074, -0.052], [-1.15, 0, 0], 1);
      k.box(0.062, 0.01, 0.062, CREAM, [0, 0.037, 0.0], [0, 0, 0], 1);
      ringOf(k, 0.0165, 0.0026, k.metal('#e6bf5a', 0.18), [0, 0.051, 0.002], [0, 0.4, 0]);

      const d = k.mesh(
        new THREE.OctahedronGeometry(0.0085),
        new THREE.MeshPhysicalMaterial({ color: '#f4fbff', roughness: 0.02, metalness: 0.1, clearcoat: 1 }),
        [0, 0.0725, 0.002]
      );

      d.userData.live = true;

      const s = k.mesh(
        new THREE.OctahedronGeometry(0.004),
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff').multiplyScalar(1.6) }),
        [0.002, 0.075, 0.008]
      );

      s.castShadow = false;
      s.userData.live = true;
      return (_, t) => {
        d.rotation.y = t * 0.8;
        s.scale.setScalar(0.4 + 0.9 * Math.max(0, Math.sin(t * 2.3)) ** 6);
      };
    },
  },
  bag: {
    size: [0.4, 0.5, 0.18],
    kind: 'solid',
    at: 'floor',
    hold: 'hang',
    grip: { p: [0, 0.49, 0], r: [0, 1.57, 0] },
    wall: true,
    make(k, o) {
      if (o.place === 'wall') hook(k, 0.5);
      const c = o.color || '#b98a4e', m = cloth(c, 0.9, 0.1), dk = '#5a3a28';
      k.mesh(blob(0.185, 0.155, 0.075, 3.4, 14, (q, d) => {
        q.x *= 1 + 0.1 * d.y;
        q.z *= 1 + 0.25 * -Math.max(0, d.y);
      }), m, [0, 0.158, 0]);
      k.box(0.35, 0.02, 0.1, dk, [0, 0.302, 0], [0, 0, 0], 1);

      for (const s of [-1, 1])
        tube(
          k,
          [
            [-0.09, 0.29, s * 0.05], [-0.075, 0.42, s * 0.03], [0, 0.49, s * 0.012], [0.075, 0.42, s * 0.03],
            [0.09, 0.29, s * 0.05]
          ],
          0.0085, dk
        );

      k.box(0.13, 0.09, 0.012, new THREE.Color(c).multiplyScalar(0.78).getStyle(), [0, 0.15, 0.078], [0, 0, 0], 1);
      k.mesh(blob(0.05, 0.03, 0.03, 2.3, 7), CREAM, [0.08, 0.315, 0.01], [0, 0, 0.5]);
    },
  },
  purse: {
    size: [0.3, 0.36, 0.14],
    kind: 'solid',
    at: 'table',
    hold: 'hang',
    grip: { p: [0, 0.345, 0], r: [0, 1.57, 0] },
    make(k, o) {
      const c = o.color || '#6a3440', m = cloth(c, 0.55, 0.05);
      const g = k.metal('#c9a24a', 0.28);
      k.mesh(blob(0.14, 0.095, 0.058, 3, 14, (q, d) => { q.x *= 1 - 0.14 * d.y; }), m, [0, 0.096, 0]);
      k.box(0.2, 0.014, 0.05, g, [0, 0.186, 0], [0, 0, 0], 1);
      for (const s of [-1, 1]) k.ball(0.011, 0.011, 0.011, g, [s * 0.012, 0.202, 0]);
      tube(k, [[-0.1, 0.17, 0], [-0.09, 0.29, 0], [0, 0.345, 0], [0.09, 0.29, 0], [0.1, 0.17, 0]], 0.008, m);
    },
  },
  backpack: {
    size: [0.36, 0.5, 0.26],
    kind: 'solid',
    at: 'floor',
    hold: 'hang',
    make(k, o) {
      const c = o.color || '#7a5aa0', m = cloth(c, 0.92, 0.1);
      const dk = cloth(new THREE.Color(c).multiplyScalar(0.6).getStyle(), 0.9);
      k.mesh(blob(0.16, 0.22, 0.095, 3, 16, (q, d) => { q.x *= 1 - 0.14 * Math.max(0, d.y); }), m, [0, 0.222, 0]);
      k.mesh(blob(0.125, 0.1, 0.05, 3, 10), dk, [0, 0.13, 0.09]);
      k.box(0.2, 0.006, 0.012, MUSTARD, [0, 0.215, 0.13]);
      tube(
        k, [[-0.145, 0.27, 0.05], [-0.09, 0.405, 0.055], [0.09, 0.405, 0.055], [0.145, 0.27, 0.05]], 0.0055, MUSTARD
      );
      for (const s of [-1, 1])
        tube(
          k, [[s * 0.07, 0.42, -0.07], [s * 0.1, 0.36, -0.14], [s * 0.1, 0.18, -0.135], [s * 0.09, 0.06, -0.075]],
          0.014, dk
        );
      ringOf(k, 0.03, 0.007, dk, [0, 0.455, -0.04]);
      k.ball(0.014, 0.014, 0.006, '#f2ead8', [0.05, 0.16, 0.139]);
      k.ball(0.016, 0.016, 0.006, TEAL, [-0.05, 0.11, 0.139]);
    },
  },
  /** Unzipped, with something sticking out. `says` is what: a banana, a folded paper, or just school things. */
  openbag: {
    size: [0.4, 0.56, 0.32],
    kind: 'solid',
    at: 'floor',
    hold: 'hang',
    make(k, o) {
      const c = o.color || '#7a5aa0', m = cloth(c, 0.92, 0.1);
      const dk = cloth(new THREE.Color(c).multiplyScalar(0.6).getStyle(), 0.9);
      const flat = (q: THREE.Vector3) => { if (q.y > 0.13) q.y = 0.13 + (q.y - 0.13) * 0.18; };
      k.mesh(blob(0.17, 0.2, 0.105, 3, 16, flat), m, [0, 0.2, 0]);
      k.mesh(blob(0.125, 0.095, 0.05, 3, 10), dk, [0, 0.13, 0.095]);
      k.box(0.2, 0.006, 0.012, MUSTARD, [0, 0.21, 0.138]);
      k.ball(0.014, 0.014, 0.006, '#f2ead8', [0.05, 0.16, 0.146]);
      k.ball(0.016, 0.016, 0.006, TEAL, [-0.05, 0.11, 0.146]);

      // the opening, the zipper around it, and the back that stands up behind it
      k.mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.012, 30), '#241a30', [0, 0.337, 0.006], [0, 0, 0], [1, 1, 0.6]);
      ringOf(k, 0.134, 0.0065, MUSTARD, [0, 0.344, 0.006], [PI / 2, 0, 0]).scale.set(1, 0.6, 1);
      k.mesh(blob(0.14, 0.1, 0.022, 2.8, 12), m, [0, 0.41, -0.082], [-0.2, 0, 0]);
      ringOf(k, 0.03, 0.007, dk, [0, 0.515, -0.1]);
      for (const s of [-1, 1])
        tube(
          k, [[s * 0.07, 0.44, -0.1], [s * 0.1, 0.36, -0.15], [s * 0.1, 0.18, -0.14], [s * 0.09, 0.06, -0.08]],
          0.014, dk
        );

      if (o.says === 'paper') {
        // folded up really small, but not small enough
        k.box(0.1, 0.13, 0.012, '#fbf8ee', [-0.02, 0.39, 0.03], [-0.12, 0.2, 0.2]);
        k.box(0.1, 0.006, 0.014, '#cfc8b4', [-0.025, 0.4, 0.0315], [-0.12, 0.2, 0.2]);
        k.mesh(blob(0.055, 0.045, 0.035, 2.4, 8), TEAL, [0.075, 0.355, 0.0]);
      } else if (o.says === 'banana') {
        const yellow = shiny('#f2cb3d', 0.5);
        const at: V3[] = [[-0.05, 0.3, 0.02], [-0.075, 0.38, 0.035], [-0.07, 0.45, 0.04], [-0.035, 0.505, 0.04]];
        tube(k, at, 0.021, yellow);
        k.ball(0.021, 0.024, 0.021, yellow, [-0.035, 0.505, 0.04]);
        rod(k, [-0.033, 0.515, 0.04], [-0.012, 0.545, 0.04], 0.008, '#8a6a2a', 8);
        k.cyl(0.033, 0.033, 0.17, new THREE.MeshPhysicalMaterial({
          color: '#a9d6e6', transparent: true, opacity: 0.6, roughness: 0.08
        }), [0.065, 0.38, 0.0], [0, 0, -0.12], 20);
        k.cyl(0.019, 0.019, 0.026, '#2f6fa8', [0.077, 0.478, 0.0], [0, 0, -0.12], 16);
      } else {
        k.box(0.15, 0.17, 0.02, RED, [-0.03, 0.38, -0.01], [-0.05, 0, 0.12]);
        k.box(0.14, 0.16, 0.016, '#fbf8ee', [0.02, 0.37, 0.015], [-0.05, 0, -0.08]);
        rod(k, [0.09, 0.33, 0.03], [0.115, 0.44, 0.035], 0.006, MUSTARD, 8);
      }
    },
  },
  /** A see-through trash bag, and there's something flat and square in it. */
  trashbag: {
    size: [0.44, 0.64, 0.3],
    kind: 'solid',
    at: 'floor',
    hold: 'hang',
    grip: { p: [-0.07, 0.57, 0] },
    faces: true,
    make(k, o) {
      const plastic = new THREE.MeshPhysicalMaterial({
        color: '#dfe7ea', transparent: true, opacity: 0.36, roughness: 0.2, clearcoat: 0.6, side: THREE.DoubleSide
      });
      const folds = (q: THREE.Vector3, d: THREE.Vector3) => {
        const a = Math.atan2(d.z, d.x), up = Math.max(0, d.y);
        const pull = 1 - 0.8 * up ** 1.6 + 0.06 * Math.sin(a * 9 + d.y * 3);
        q.x *= pull;
        q.z *= pull;
      };
      k.mesh(blob(0.215, 0.27, 0.13, 2.7, 26, folds), plastic, [0, 0.27, 0]);
      const ruffle = [[0.045, 0], [0.018, 0.03], [0.03, 0.06], [0.062, 0.095]] as [number, number][];
      lathe(k, ruffle, plastic, [0, 0.51, 0], [0, 0, 0], 16);

      if (o.says === 'spices') {
        // twenty little jars that were good until 2016
        const r = rng(14), lids = ['#c23f34', '#2f6a48', '#24262c', '#dba63c'];
        const inside = ['#a8542a', '#c98f2e', '#6f7f3a', '#8a3324', '#d9b25a'];
        for (let i = 0; i < 22; i++) {
          const layer = Math.floor(i / 6), a = i * 2.4 + layer, far = i % 6 ? 0.105 : 0.02;
          const jar = new THREE.Group(), old = k.g;
          k.g = jar;
          k.cyl(0.026, 0.026, 0.07, shiny(inside[i % 5], 0.3), [0, 0, 0], [0, 0, 0], 14);
          k.cyl(0.0268, 0.0268, 0.03, '#f4efe3', [0, 0, 0], [0, 0, 0], 14);
          k.cyl(0.0272, 0.0272, 0.02, lids[i % 4], [0, 0.044, 0], [0, 0, 0], 14);
          k.g = old;
          k.add(jar, [Math.cos(a) * far * 1.25, 0.07 + layer * 0.075, Math.sin(a) * far * 0.62], [
            r() * 1.6 - 0.8, r() * 6, r() * 2.4 - 1.2
          ]);
        }
        return;
      }

      const box = picture('greasy-box', 256, 256, (x, w, h) => {
        x.fillStyle = '#96602a';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = '#6b431a';
        x.lineWidth = 8;
        x.strokeRect(8, 8, w - 16, h - 16);
        for (const [a, b, r] of [[90, 150, 46], [170, 100, 30], [150, 190, 22]]) {
          x.fillStyle = 'rgba(70,38,10,.55)';
          x.beginPath();
          x.ellipse(a, b, r, r * 0.8, 0.4, 0, 7);
          x.fill();
        }
      });
      const g = new THREE.Group(), old = k.g;
      k.g = g;
      k.box(0.31, 0.31, 0.042, '#8f5a24', [0, 0, 0]);
      for (const s of [-1, 1])
        k.mesh(new THREE.PlaneGeometry(0.306, 0.306), box, [0, 0, s * 0.0215], [0, s < 0 ? PI : 0, 0]);
      k.g = old;
      k.add(g, [0.01, 0.225, 0.02], [-0.08, 0, 0.22]);
      k.mesh(blob(0.07, 0.05, 0.05, 2.2, 8), '#e9e4d8', [-0.08, 0.06, -0.03]);
      k.mesh(blob(0.055, 0.045, 0.05, 2.2, 8), '#a9604d', [0.09, 0.055, -0.04]);
    },
  },
  /** His good one, folded the way they do it in a store: collar at the back, sleeves tucked under. */
  jacket: {
    size: [0.36, 0.1, 0.32],
    kind: 'solid',
    at: 'counter',
    hold: 'two',
    make(k, o) {
      const c = o.color || '#4f6188', m = cloth(c, 0.95, 0.12);
      const tone = (f: number) => new THREE.Color(c).multiplyScalar(f).getStyle();
      const soft = (q: THREE.Vector3, d: THREE.Vector3) => { q.y += 0.004 * Math.sin(d.x * 6 + d.z * 3); };

      // three layers of cloth, folded at the front
      for (const [y, w, d] of [[0.018, 0.345, 0.3], [0.044, 0.33, 0.292], [0.066, 0.335, 0.296]])
        k.mesh(blob(w / 2, 0.0145, d / 2, 5, 16, soft), m, [0, y, 0]);
      k.mesh(blob(0.162, 0.034, 0.02, 3.2, 12), m, [0, 0.042, 0.137]);

      // shirt-front opening: lining, two lapels and a collar that lies flat around it
      k.mesh(new THREE.CircleGeometry(0.048, 24), '#a9b4cf', [0, 0.0825, -0.095], [-PI / 2, 0, 0], [1, 1.15, 1]);
      const lapel = cloth(tone(1.45), 0.92, 0.1);
      for (const s of [-1, 1]) {
        slab(k, q => {
          q.moveTo(s * 0.004, -0.085);
          q.lineTo(s * 0.086, 0.052);
          q.lineTo(s * 0.058, 0.066);
          q.lineTo(s * 0.074, 0.088);
          q.lineTo(s * 0.05, 0.132);
          q.lineTo(s * 0.034, 0.085);
        }, 0.004, lapel, [0, 0.0815, 0], [-PI / 2, 0, 0], 0.0025);
      }
      k.mesh(blob(0.06, 0.011, 0.02, 2.8, 12), lapel, [0, 0.087, -0.137]);
      for (const z of [0.098, 0.066]) k.ball(0.0085, 0.004, 0.0085, INK, [0, 0.0835, z]);

      // the end of one sleeve, with its three small buttons
      k.mesh(blob(0.044, 0.014, 0.075, 3.4, 10), m, [0.115, 0.09, 0.055], [0, -0.12, 0]);
      for (let i = 0; i < 3; i++) k.ball(0.005, 0.003, 0.005, INK, [0.142 - i * 0.003, 0.1045, 0.095 - i * 0.016]);
    },
  },
  suitcase: {
    size: [0.46, 0.98, 0.26],
    kind: 'solid',
    at: 'floor',
    hold: 'hang',
    grip: { p: [0, 0.725, 0], s: 0.86, r: [0, 1.57, 0] },
    make(k, o) {
      const c = o.color || '#c2673c', m = shiny(c, 0.45), s = k.metal(STEEL, 0.3);
      k.box(0.44, 0.62, 0.24, m, [0, 0.375, 0], [0, 0, 0], 1);
      for (let i = 0; i < 5; i++)
        k.box(
          0.012, 0.54, 0.252, new THREE.Color(c).multiplyScalar(0.8).getStyle(), [-0.14 + i * 0.07, 0.375, 0],
          [0, 0, 0], 1
        );
      for (const x of [-0.17, 0.17])
        for (const z of [-0.08, 0.08]) k.cyl(0.028, 0.028, 0.022, INK, [x, 0.028, z], [0, 0, PI / 2]);

      // the long handle is out while it stands there, and pushed in while somebody carries it
      if (o.place !== 'hand') {
        for (const x of [-0.08, 0.08]) rod(k, [x, 0.66, -0.09], [x, 0.95, -0.09], 0.007, s);
        k.box(0.2, 0.03, 0.035, INK, [0, 0.96, -0.09], [0, 0, 0], 1);
      }
      tube(k, [[-0.07, 0.685, 0.03], [-0.05, 0.72, 0.03], [0.05, 0.72, 0.03], [0.07, 0.685, 0.03]], 0.009, INK);
      k.box(0.05, 0.08, 0.004, CREAM, [0.13, 0.63, 0.125], [0, 0, 0.2]);
    },
  },
  coat: {
    size: [0.52, 0.96, 0.16],
    kind: 'solid',
    at: 'wall',
    hold: 'arms',
    wall: true,
    make(k, o) {
      const c = o.color || ['#3f5468', '#8a4a3a', '#5c5f48', '#6a4a58'][o.seed % 4];

      if (o.place === 'wall') {
        k.box(0.1, 0.05, 0.025, WOOD, [0, 0.95, -0.03], [0, 0, 0], 1);
        rod(k, [0, 0.95, -0.02], [0, 0.965, 0.05], 0.008, k.metal('#c9a24a'));
        hangingCoat(k, c);
        return;
      }

      if (o.place === 'floor') {
        // nothing to throw it over, so it brings a coat stand
        k.cyl(0.02, 0.024, 1.72, WOOD, [0, 0.87, 0], [0, 0, 0], 12);
        k.ball(0.034, 0.034, 0.034, WOOD, [0, 1.75, 0]);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * PI * 2 + 0.5;
          rod(k, [0, 0.14, 0], [Math.sin(a) * 0.24, 0.015, Math.cos(a) * 0.24], 0.015, WOOD);
        }
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * PI * 2, x = Math.sin(a), z = Math.cos(a);
          tube(k, [[0, 1.58, 0], [x * 0.1, 1.57, z * 0.1], [x * 0.15, 1.65, z * 0.15]], 0.01, WOOD);
        }
        const g = new THREE.Group(), old = k.g;
        k.g = g;
        hangingCoat(k, c);
        k.g = old;
        k.add(g, [0.01, 0.68, 0.13], [-0.06, 0.08, 0]);
        return;
      }

      // Thrown over something: folded in half, one sleeve out
      const m = cloth(c, 0.92, 0.1);
      const dk = new THREE.Color(c).multiplyScalar(0.72).getStyle();
      k.mesh(
        blob(0.24, 0.055, 0.17, 2.7, 16, (q, d) => { q.y += 0.018 * Math.sin(d.x * 5 + 1) * Math.cos(d.z * 4); }),
        m,
        [0, 0.055, 0]
      );
      k.mesh(blob(0.05, 0.036, 0.16, 2.5, 9), m, [0.17, 0.05, 0.13], [0, -0.45, 0]);
      k.mesh(blob(0.11, 0.028, 0.045, 2.5, 9), dk, [-0.07, 0.108, -0.12], [0.1, 0.12, 0]);
      for (let i = 0; i < 3; i++) k.ball(0.01, 0.006, 0.01, INK, [-0.05 + i * 0.075, 0.115, 0.06]);
    },
  },
  shoes: {
    size: [0.3, 0.13, 0.32],
    kind: 'solid',
    at: 'floor',
    hold: 'hang',
    make(k, o) {
      const c = o.color || '#e8e4da';
      shoe(k, -0.07, 0, c, 0.08, '#cfcabd');
      shoe(k, 0.075, 0.03, c, -0.22, '#cfcabd');
    },
  },
  /** The good ones, and they've been out in the mud. A little bigger than real ones, so you can tell from the door. */
  muddyshoes: {
    size: [0.42, 0.17, 0.44],
    kind: 'solid',
    at: 'floor',
    hold: 'hang',
    make(k) {
      const mud = cloth('#b8996b', 0.98, 0.2), wet = cloth('#8d6f47', 0.75, 0.14), r = rng(21);
      const whole = new THREE.Group(), old = k.g;
      k.g = whole;
      for (const [x, z, ry] of [[-0.078, 0, 0.1], [0.085, 0.035, -0.3]]) {
        shoe(k, x, z, '#33211a', ry, '#8d6f47');
        const g = new THREE.Group();
        k.g = g;
        // a thick, uneven crust all the way around, up over the toe
        k.mesh(blob(0.055, 0.031, 0.142, 2.6, 14, q => {
          q.y += 0.009 * Math.sin(q.x * 170 + q.z * 60) + 0.007 * Math.sin(q.z * 110) + Math.max(0, q.z - 0.06) * 0.16;
        }), mud, [0, 0.026, 0]);
        for (let i = 0; i < 16; i++) {
          const a = r() * PI * 2, size = 0.006 + r() * 0.014;
          k.mesh(blob(size, size * 0.6, size * 1.4, 2.2, 6), i % 4 ? mud : wet, [
            Math.cos(a) * (0.03 + r() * 0.012), 0.058 + r() * 0.032 - Math.max(0, Math.sin(a)) * 0.02, Math.sin(a) * 0.1
          ]);
        }
        k.g = whole;
        k.add(g, [x, 0, z], [0, ry, 0]);
      }
      for (let i = 0; i < 18; i++) {
        const size = 0.007 + r() * 0.019;
        k.mesh(blob(size, 0.004, size, 2.2, 5), i % 2 ? mud : wet, [(r() - 0.5) * 0.36, 0.003, (r() - 0.5) * 0.36]);
      }
      k.g = old;
      k.add(whole, [0, 0, 0], [0, 0, 0], 1.18);
    },
  },
  hat: {
    size: [0.34, 0.17, 0.36],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.012, -0.155], out: 0.008 },
    make(k, o) {
      const m = cloth(o.color || '#6b5a48', 0.95, 0.08);
      lathe(
        k, [[0.1, 0.012], [0.17, 0.004], [0.165, 0.014], [0.108, 0.032], [0.1, 0.12], [0.075, 0.15], [0, 0.155]], m,
        [0, 0, 0], [0, 0, 0], 34
      );
      k.cyl(0.111, 0.112, 0.032, INK, [0, 0.045, 0], [0, 0, 0], 34);
    },
  },
  umbrella: {
    size: [0.14, 0.92, 0.14],
    kind: 'solid',
    at: 'floor',
    hold: 'hang',
    grip: { p: [0.03, 0.9, 0], s: 0.72 },
    make(k, o) {
      const c = cloth(o.color || '#2f5a78', 0.75, 0.06), all = k.g;

      if (o.place !== 'hand' && o.place !== 'wall') {
        // nobody's holding it and nothing's there to lean it on, so it's lying down
        k.g = new THREE.Group();
        k.g.position.set(0.44, 0.052, 0);
        k.g.rotation.set(PI / 2, 0, PI / 2);
        all.add(k.g);
      }

      lathe(
        k, [[0, 0.12], [0.012, 0.12], [0.034, 0.3], [0.05, 0.56], [0.03, 0.64], [0.014, 0.66]], c, [0, 0, 0],
        [0, 0, 0], 10
      );
      k.cyl(0.0058, 0.0058, 0.9, STEEL, [0, 0.46, 0], [0, 0, 0], 8);
      k.cyl(0.036, 0.036, 0.018, INK, [0, 0.5, 0], [0, 0, 0], 12);
      tube(k, [[0, 0.74, 0], [0, 0.87, 0], [0.028, 0.91, 0], [0.06, 0.885, 0], [0.064, 0.85, 0]], 0.0115, WOOD);
      k.g = all;
    },
  },
  gift: {
    size: [0.34, 0.38, 0.34],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k, o) { gift(k, 0.3, 0.25, o.color || '#3f7f86', '#f0cf6a', [0, 0, 0], 0.25); },
  },
  flowers: {
    size: [0.34, 0.5, 0.34],
    kind: 'solid',
    at: 'table',
    hold: 'one',
    grip: { p: [0, 0.12, 0], out: 0.03 },
    make(k, o) {
      const held = o.place === 'hand', r = rng(11);
      const cs = ['#e2664a', '#f0c04c', '#d98ab0', '#f4efe2', '#b06fc0'];

      if (held)
        lathe(
          k, [[0, 0], [0.018, 0], [0.09, 0.26], [0.095, 0.25], [0.02, 0]], cloth('#e6d3b0', 0.9), [0, 0, 0], [0, 0, 0],
          14
        );
      else {
        lathe(
          k,
          [[0, 0], [0.05, 0], [0.068, 0.05], [0.05, 0.14], [0.036, 0.18], [0.05, 0.21], [0.046, 0.205], [0.03, 0.17]],
          shiny('#7fa9ad', 0.2)
        );
      }

      const y0 = held ? 0.2 : 0.18;

      for (let i = 0; i < 15; i++) {
        const a = i * 2.4;
        const q = 0.02 + Math.sqrt(i / 15) * 0.1;
        const h = y0 + 0.2 - q * 0.75 + r() * 0.05;
        const x = Math.sin(a) * q, z = Math.cos(a) * q;
        rod(k, [x * 0.25, y0 - 0.03, z * 0.25], [x, h, z], 0.0032, '#5f8a4a', 6);
        const c = cs[i % 5];

        for (let p = 0; p < 6; p++) {
          const b = (p / 6) * PI * 2;
          k.mesh(blob(0.016, 0.007, 0.011, 2, 3), c, [x + Math.cos(b) * 0.018, h + 0.004, z + Math.sin(b) * 0.018], [
            0, -b, 0.35
          ]);
        }

        k.ball(0.011, 0.009, 0.011, i % 5 === 1 ? '#a5622a' : '#f0c04c', [x, h + 0.007, z]);
        if (i % 3 === 0)
          k.mesh(blob(0.014, 0.045, 0.004, 2, 6), '#6f9a54', [x * 1.25, h - 0.07, z * 1.25], [
            Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7
          ]);
      }
    },
  },
  calendar: {
    size: [0.52, 0.85, 0.03],
    kind: 'solid',
    at: 'wall',
    hold: 'two',
    lies: true,
    wall: true,
    make(k, o) {
      const lake = picture('calendar-lake', 320, 250, (x, w, h) => {
        const sky = x.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#8fb9cc');
        sky.addColorStop(0.6, '#f3d6a8');
        x.fillStyle = sky;
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#fff3cf';
        x.beginPath();
        x.arc(228, 96, 20, 0, 7);
        x.fill();

        const hill = (c: string, pts: number[][]) => {
          x.fillStyle = c;
          x.beginPath();
          x.moveTo(0, h);
          for (const [a, b] of pts) x.lineTo(a, b);
          x.lineTo(w, h);
          x.fill();
        };

        hill('#7f95a8', [[0, 120], [60, 74], [104, 116], [160, 58], [226, 124], [320, 84]]);
        hill('#4f7068', [[0, 148], [80, 126], [170, 152], [260, 130], [320, 150]]);
        x.fillStyle = '#a9c6cc';
        x.fillRect(0, 168, w, h);
        x.fillStyle = 'rgba(255,243,207,.7)';
        for (let i = 0; i < 6; i++) x.fillRect(206 - i * 3, 174 + i * 12, 44 + i * 6, 3);
      });
      // a word in the box of every Tuesday, if there is one. Otherwise it's a few scribbles and that dot on the 14th.
      const tuesdays = o.says || '';
      const month = picture('calendar-month' + tuesdays, 320, 270, (x, w, h) => {
        x.fillStyle = '#fdfbf4';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#b5483a';
        x.fillRect(0, 0, w, 34);
        x.fillStyle = '#fdfbf4';
        x.font = '700 17px Atkinson, sans-serif';
        x.textAlign = 'center';
        [...'SMTWTFS'].forEach((d, i) => x.fillText(d, 26 + i * 44.6, 24));
        x.strokeStyle = '#d8d2c4';
        x.lineWidth = 1.5;
        for (let i = 0; i <= 5; i++) x.strokeRect(4, 38 + i * 45, w - 8, 0.1);
        for (let i = 0; i <= 7; i++) x.strokeRect(4 + i * 44.6, 38, 0.1, h - 44);
        x.font = '600 15px Atkinson, sans-serif';
        x.textAlign = 'left';

        for (let d = 1; d <= 30; d++) {
          const i = d + 1, cx = 9 + (i % 7) * 44.6, cy = 55 + Math.floor(i / 7) * 45;
          x.fillStyle = '#4a4f58';
          x.fillText(String(d), cx, cy);

          if (tuesdays) {
            if (i % 7 !== 2) continue;
            x.fillStyle = '#1b4bb0';
            x.font = `700 ${Math.min(17, 88 / tuesdays.length)}px "Marker Felt", "Chalkboard SE", Atkinson, sans-serif`;
            x.fillText(tuesdays, cx - 4, cy + 21);
            x.font = '600 15px Atkinson, sans-serif';
            continue;
          }

          if (d === 14) {
            // the pencil dot
            x.fillStyle = '#3a3e46';
            x.beginPath();
            x.arc(cx + 21, cy + 12, 6.5, 0, 7);
            x.fill();
          }

          x.lineWidth = 2;
          if (d === 5 || d === 19 || d === 26) scribble(x, cx, cy + 14, 30, 1, 9, d === 19 ? '#3f7480' : '#2f4a78', d);
        }
      });
      const whole = new THREE.Group(), old = k.g;
      k.g = whole;
      card(k, o, 0.5, () => {
        k.box(0.31, 0.25, 0.004, '#f4efe3', [0, 0.375, 0.002]);
        k.box(0.31, 0.25, 0.008, '#f4efe3', [0, 0.125, 0.004]);
        k.mesh(new THREE.PlaneGeometry(0.3, 0.235), lake, [0, 0.376, 0.0048]);
        k.mesh(new THREE.PlaneGeometry(0.3, 0.24), month, [0, 0.124, 0.0088]);
        for (let i = 0; i < 15; i++) ringOf(k, 0.008, 0.0013, STEEL, [-0.14 + i * 0.02, 0.251, 0.004], [0, PI / 2, 0]);
        if (o.place === 'wall') {
          k.ball(0.007, 0.007, 0.01, k.metal('#c9a24a'), [0, 0.507, 0.004]);
          k.box(0.02, 0.012, 0.002, '#f4efe3', [0, 0.5, 0.002]);
        }
      });
      k.g = old;
      k.add(whole, [0, 0, 0], [0, 0, 0], 1.65);
    },
  },
  basket: {
    size: [0.46, 0.5, 0.36],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k) {
      // a fruit basket, the kind you send when you don't know what to say
      const weave = picture('weave', 64, 64, (x, w, h) => {
        x.fillStyle = '#a9743c';
        x.fillRect(0, 0, w, h);
        for (let j = 0; j < 4; j++)
          for (let i = 0; i < 4; i++) {
            x.fillStyle = (i + j) % 2 ? '#c89455' : '#8f5f30';
            x.fillRect(i * 16 + 1, j * 16 + 2, 14, 12);
            x.fillStyle = 'rgba(255,230,180,.25)';
            x.fillRect(i * 16 + 1, j * 16 + 3, 14, 3);
          }
      }) as THREE.MeshStandardMaterial;

      weave.map = weave.map!.clone();
      weave.map.wrapS = weave.map.wrapT = THREE.RepeatWrapping;
      weave.map.repeat.set(9, 1.6);
      weave.side = THREE.DoubleSide;
      const side: [number, number][] = [
        [0, 0.004], [0.13, 0.004], [0.15, 0.02], [0.185, 0.13], [0.176, 0.128], [0.145, 0.03]
      ];
      lathe(k, side, weave, [0, 0, 0], [0, 0, 0], 34).scale.set(1.18, 1, 0.92);
      ringOf(k, 0.183, 0.011, '#8f5f30', [0, 0.131, 0], [PI / 2, 0, 0]).scale.set(1.18, 0.92, 1);

      tube(
        k,
        [
          [-0.212, 0.13, 0], [-0.2, 0.3, 0], [-0.1, 0.44, 0], [0, 0.475, 0], [0.1, 0.44, 0], [0.2, 0.3, 0],
          [0.212, 0.13, 0]
        ],
        0.0105, '#a9743c'
      );

      const apple = (x: number, y: number, z: number, c: string) => {
        k.mesh(blob(0.044, 0.042, 0.044, 2.2, 10, (q, d) => { q.y -= 0.012 * Math.max(0, d.y) ** 6; }), shiny(c, 0.3), [
          x, y, z
        ]);
        rod(k, [x, y + 0.03, z], [x + 0.006, y + 0.052, z], 0.0024, '#5a3a22', 5);
      };

      apple(-0.12, 0.15, 0.07, '#b8352a');
      apple(-0.03, 0.155, 0.105, '#8fae3c');
      apple(-0.05, 0.19, 0.03, '#c4452f');
      for (const [x, y, z] of [[0.06, 0.155, 0.1], [0.14, 0.15, 0.05], [0.07, 0.195, 0.035]])
        k.mesh(blob(0.044, 0.042, 0.044, 2.05, 10), shiny('#e58a2c', 0.55), [x, y, z]);

      for (let i = 0; i < 3; i++)
        tube(
          k,
          [
            [-0.16, 0.16, -0.03 - i * 0.02], [-0.12, 0.2, -0.02 - i * 0.022], [-0.05, 0.225, -0.03 - i * 0.022],
            [0.0, 0.215, -0.045 - i * 0.02]
          ],
          0.0165, shiny('#e8c23a', 0.5)
        );

      const r = rng(4);
      for (let i = 0; i < 22; i++)
        k.ball(0.0135, 0.0135, 0.0135, shiny('#5f3a6a', 0.25), [
          0.15 + (r() - 0.5) * 0.07, 0.19 - i * 0.0032, -0.02 + (r() - 0.5) * 0.09
        ]);

      // the pineapple
      k.mesh(blob(0.055, 0.09, 0.055, 2.5, 12), picture('pineapple', 64, 64, (x, w, h) => {
        x.fillStyle = '#c98a2c';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = '#7a4f1c';
        x.lineWidth = 2.5;

        for (let i = -8; i < 16; i++) {
          x.beginPath();
          x.moveTo(i * 8, 0);
          x.lineTo(i * 8 + 64, 64);
          x.moveTo(i * 8, 64);
          x.lineTo(i * 8 + 64, 0);
          x.stroke();
        }
      }), [0.03, 0.235, -0.055]);

      for (let i = 0; i < 14; i++) {
        const a = i * 2.4, tilt = 0.15 + (i / 14) * 0.75;
        k.mesh(
          blob(0.01, 0.055, 0.004, 2, 6, (q, d) => { q.z += 0.02 * Math.max(0, d.y) ** 2; }),
          i % 2 ? '#4f7a3c' : '#6f9a4a',
          [0.03 + Math.sin(a) * tilt * 0.035, 0.36 - tilt * 0.03, -0.055 + Math.cos(a) * tilt * 0.035],
          [tilt * Math.cos(a), 0, -tilt * Math.sin(a)]
        );
      }

      // the card, and a bow on the handle
      const note = picture('thinking', 160, 100, (x, w, h) => {
        x.fillStyle = '#fbf7ec';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#2f4a78';
        x.font = 'italic 600 21px Georgia, serif';
        x.textAlign = 'center';
        x.fillText('Thinking of', w / 2, 46);
        x.fillText('you.', w / 2, 72);
      });

      rod(k, [-0.1, 0.14, 0.11], [-0.115, 0.27, 0.135], 0.0022, '#e9dfcd', 5);
      sheet(k, 0.1, 0.062, note, [-0.118, 0.295, 0.139], [-0.12, -0.15, 0.06]);
      for (const s of [-1, 1])
        ringOf(k, 0.03, 0.009, RED, [0.012 * s + s * 0.03, 0.478, 0.012], [0, 0.4 * s, 0]).scale.set(1.2, 0.72, 0.6);
      k.ball(0.013, 0.011, 0.011, RED, [0, 0.477, 0.014]);
    },
  },
  babyhat: {
    size: [0.15, 0.16, 0.15],
    kind: 'solid',
    at: 'bed',
    hold: 'one',
    grip: { p: [0, 0.05, 0], out: 0.056 },
    make(k, o) {
      // small enough to fit on your fist
      const c = o.color || '#f0cd58', wool = cloth(c, 0.96, 0.1);
      const rib = cloth(new THREE.Color(c).multiplyScalar(0.86).getStyle(), 0.96, 0.1);
      lathe(
        k, [[0.056, 0.02], [0.062, 0.035], [0.062, 0.06], [0.052, 0.092], [0.03, 0.115], [0, 0.123]], wool, [0, 0, 0],
        [0, 0, 0], 30
      );
      lathe(
        k, [[0.056, 0.004], [0.066, 0.004], [0.07, 0.014], [0.069, 0.034], [0.06, 0.038], [0.056, 0.02]], rib,
        [0, 0, 0], [0, 0, 0], 30
      );

      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * PI * 2;
        rod(
          k, [Math.sin(a) * 0.0705, 0.007, Math.cos(a) * 0.0705], [Math.sin(a) * 0.0695, 0.034, Math.cos(a) * 0.0695],
          0.0021, wool, 5
        );
      }

      // it's got ears
      for (const q of [-1, 1]) {
        k.mesh(blob(0.024, 0.026, 0.012, 2.2, 9), wool, [q * 0.043, 0.112, 0.004], [0, q * 0.25, q * -0.5]);
        k.mesh(blob(0.014, 0.016, 0.006, 2.2, 7), '#fbf3dc', [q * 0.0435, 0.112, 0.013], [0, q * 0.25, q * -0.5]);
      }
    },
  },
};
