import * as THREE from 'three';
import { rng } from '../core/dom';
import { INK, PI, STEEL, curl, picture, rod, scribble, sheet, tube } from './shapes';
import { taped } from './things-carried';
import type { Thing } from './things';

/** What people get in the mail, what hangs on walls, and what kids do at a desk. */
export const PAPERS: Record<string, Thing> = {
  /** Two weeks of it, and nobody has opened a single one. */
  mail: {
    size: [0.36, 0.13, 0.32],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k) {
      const r = rng(17);
      const front = (n: number) => picture('mail' + n, 240, 124, (x, w, h) => {
        x.fillStyle = ['#fbf9f2', '#efe3c6', '#f4f6f8', '#fbf9f2'][n];
        x.fillRect(0, 0, w, h);
        x.lineWidth = 3;
        scribble(x, 92, 62, 92, 3, 15, '#4a4f58', n + 2);
        scribble(x, 12, 16, 50, 2, 10, '#8b929a', n + 7);
        x.fillStyle = ['#b5483a', '#3f7480', '#5f8a58', '#c79a3c'][n];
        x.fillRect(w - 38, 9, 26, 30);
        if (n === 2) {
          x.fillStyle = '#c4261d';
          x.font = '800 21px Atkinson, sans-serif';
          x.fillText('PAST DUE', 14, h - 12);
        }
        if (n === 1) {
          x.strokeStyle = '#9aa3a8';
          x.strokeRect(84, 48, 108, 50);
        }
      });
      const paper = ['#f1ede2', '#dfd2b2', '#e6e9ec', '#ece8dc'];
      let y = 0;
      for (let i = 0; i < 15; i++) {
        const w = 0.215 + r() * 0.03, d = 0.108 + r() * 0.018, thick = 0.005 + r() * 0.004;
        const turn = (r() - 0.5) * 0.55, x = (r() - 0.5) * 0.028, z = (r() - 0.5) * 0.03;
        k.box(w, thick, d, paper[i % 4], [x, y + thick / 2, z], [0, turn, 0]);
        y += thick + 0.0004;
        if (i === 14)
          k.mesh(new THREE.PlaneGeometry(w, d), front(2), [x, y + 0.0004, z], [-PI / 2, 0, turn]);
      }
      // one is on its way down, and two already made it
      const slide = new THREE.Group(), old = k.g;
      k.g = slide;
      k.box(0.23, 0.005, 0.118, paper[1], [0, 0, 0]);
      k.mesh(new THREE.PlaneGeometry(0.23, 0.118), front(1), [0, 0.0028, 0], [-PI / 2, 0, 0]);
      k.g = old;
      k.add(slide, [0.105, y * 0.56, 0.055], [0.12, 0.35, -0.62]);
      k.box(0.22, 0.005, 0.11, paper[0], [-0.07, 0.0028, 0.115], [0, 0.4, 0]);
      k.mesh(new THREE.PlaneGeometry(0.22, 0.11), front(0), [-0.07, 0.0058, 0.115], [-PI / 2, 0, 0.4]);
    },
  },
  /** A long white envelope with a window in it, never opened. You can read who it's from across the room. */
  insurance: {
    size: [0.36, 0.17, 0.012],
    kind: 'solid',
    at: 'wall',
    hold: 'one',
    lies: true,
    wall: true,
    make(k, o) {
      const front = picture('insurance', 540, 255, (x, w, h) => {
        x.fillStyle = '#fdfdfb';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = '#d4d2ca';
        x.lineWidth = 5;
        x.strokeRect(3, 3, w - 6, h - 6);
        x.fillStyle = '#1f4f8f';
        x.font = '800 53px "Arial Narrow", Atkinson, sans-serif';
        x.fillText('AUTO INSURANCE', 26, 66);
        x.fillRect(26, 82, 392, 6);
        x.fillStyle = '#e3ebf2';
        x.fillRect(40, 126, 250, 92);
        x.strokeStyle = '#a9b7c4';
        x.lineWidth = 3;
        x.strokeRect(40, 126, 250, 92);
        x.lineWidth = 5;
        scribble(x, 58, 152, 170, 3, 24, '#4a4f58', 5);
        x.fillStyle = '#c4261d';
        x.font = '800 32px Atkinson, sans-serif';
        x.fillText('OPEN NOW', 336, 196);
        x.fillStyle = '#9aa3a8';
        x.fillRect(w - 92, 20, 64, 50);
      });
      const g = new THREE.Group(), old = k.g;
      k.g = g;
      k.box(0.36, 0.17, 0.006, '#f3f2ec', [0, 0.085, 0.004]);
      k.mesh(new THREE.PlaneGeometry(0.36, 0.17), front, [0, 0.085, 0.0075]);
      if (o.place === 'wall') k.box(0.05, 0.02, 0.0015, '#efe3b4', [0, 0.165, 0.0085], [0, 0, 0.08]);
      k.g = old;
      if (o.place === 'wall') k.add(g);
      else k.add(g, [0, 0, 0.085], [-PI / 2, 0, 0]);
    },
  },
  /** A nail, and the wall around it isn't as faded as the rest. */
  bareplace: {
    size: [0.62, 0.5, 0.03],
    kind: 'solid',
    at: 'wall',
    hold: 'two',
    wall: true,
    make(k) {
      const m = picture('bareplace', 310, 250, (x, w, h) => {
        x.clearRect(0, 0, w, h);
        // dust along the edge of the frame that hung here, and a clean square inside it
        x.fillStyle = 'rgba(255,252,240,.5)';
        x.fillRect(10, 10, w - 20, h - 20);
        x.strokeStyle = 'rgba(70,55,40,.42)';
        x.lineWidth = 5;
        x.strokeRect(8, 8, w - 16, h - 16);
      });
      m.transparent = true;
      const place = k.mesh(new THREE.PlaneGeometry(0.62, 0.5), m, [0, 0.25, 0.003]);
      place.castShadow = false;
      const iron = k.metal('#4a4d52', 0.4);
      rod(k, [0, 0.44, 0], [0, 0.447, 0.026], 0.0045, iron, 8);
      k.cyl(0.009, 0.009, 0.004, iron, [0, 0.4475, 0.027], [PI / 2, 0, 0], 12);
    },
  },
  /** Who was good today, in second grade. Dot's row is the red one. */
  chart: {
    size: [1.0, 0.96, 0.03],
    kind: 'solid',
    at: 'wall',
    hold: 'two',
    wall: true,
    make(k, o) {
      const last = o.says || 'DOT';
      const names = ['AVA', 'BEN', 'CARLA', 'DEV', 'EMMA', 'JAY', 'LEO', 'MIA', 'SAM'];
      names.splice(3, 1, last);
      names.push('ZOE');
      const poster = picture('chart' + last, 800, 768, (x, w, h) => {
        x.fillStyle = '#fdf8e6';
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#3f7f86';
        x.fillRect(0, 0, w, 84);
        x.fillStyle = '#ffffff';
        x.textAlign = 'center';
        x.font = '800 50px Atkinson, sans-serif';
        x.fillText('HOW WAS YOUR DAY?', w / 2, 60);
        const r = rng(4), row = (h - 104) / names.length;
        names.forEach((name, i) => {
          const y = 96 + row * i, red = name === last;
          x.fillStyle = red ? '#f9d2c8' : i % 2 ? '#fdf8e6' : '#f3ecd2';
          x.fillRect(0, y, w, row);
          x.textAlign = 'left';
          x.fillStyle = '#2b3040';
          x.font = '800 38px Atkinson, sans-serif';
          x.fillText(name, 24, y + row * 0.68);
          for (let d = 0; d < 9; d++) {
            const bad = red ? d !== 2 && d !== 6 : r() < 0.05;
            x.fillStyle = bad ? '#d2362b' : !red && r() < 0.13 ? '#eebb35' : '#4f9e55';
            x.beginPath();
            x.arc(232 + d * 62, y + row / 2, 22, 0, 7);
            x.fill();
          }
        });
      });
      const flat = o.place !== 'wall', g = new THREE.Group(), old = k.g;
      k.g = g;
      k.box(1.0, 0.96, 0.01, '#e9e2cc', [0, 0.48, 0.005]);
      k.mesh(new THREE.PlaneGeometry(0.98, 0.94), poster, [0, 0.48, 0.0108]);
      for (const s of [-1, 1]) k.ball(0.014, 0.014, 0.01, '#c23f34', [s * 0.46, 0.93, 0.013]);
      k.g = old;
      k.add(g, [0, 0, flat ? 0.05 : 0], [flat ? -0.12 : 0, 0, 0]);
    },
  },
  /** How he gets to the hardware store, drawn by hand. It takes four turns, and all of them are right turns. */
  map: {
    size: [0.42, 0.33, 0.02],
    kind: 'solid',
    at: 'wall',
    hold: 'two',
    lies: true,
    wall: true,
    make(k, o) {
      const m = picture('handmap', 504, 396, (x, w, h) => {
        x.fillStyle = '#fcfaf2';
        x.fillRect(0, 0, w, h);
        x.lineCap = x.lineJoin = 'round';
        const line = (pts: number[][], c: string, wide: number) => {
          x.strokeStyle = c;
          x.lineWidth = wide;
          x.beginPath();
          pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
          x.stroke();
        };
        const arrow = (a: number[], b: number[], c = '#c4261d') => {
          line([a, b], c, 9);
          const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
          for (const s of [-1, 1])
            line([b, [b[0] - Math.cos(t + s * 0.55) * 26, b[1] - Math.sin(t + s * 0.55) * 26]], c, 9);
        };
        // the streets, and then the way he takes on top of them
        line([[60, 318], [60, 48], [444, 48], [444, 342], [250, 342], [250, 236]], '#cfd4d8', 40);
        arrow([60, 300], [60, 72]);
        arrow([84, 48], [420, 48]);
        arrow([444, 72], [444, 318]);
        arrow([420, 342], [270, 342]);
        arrow([250, 322], [250, 250]);
        const house = (a: number, b: number, s: number) => {
          line([[a - s, b], [a - s, b - s], [a, b - s * 1.8], [a + s, b - s], [a + s, b], [a - s, b]], '#2f5b8c', 6);
        };
        house(60, 374, 26);
        house(250, 215, 36);
        x.fillStyle = '#2b3040';
        x.font = '800 42px "Marker Felt", "Chalkboard SE", Atkinson, sans-serif';
        x.fillText('US', 102, 376);
        x.textAlign = 'center';
        x.fillText('STORE', 250, 134);
      });
      if (o.place === 'wall') return void taped(k, m, 0.42, 0.33, 0, 0.165, -0.025);
      k.box(0.42, 0.0016, 0.33, '#efeadb', [0, 0.001, 0]);
      curl(sheet(k, 0.42, 0.33, m, [0, 0.003, 0]), (x, y) => 0.006 * (x * x + y * y) * 12);
    },
  },
  /** Half of a picture of a boat, and the rest of the pieces. */
  puzzle: {
    size: [0.5, 0.03, 0.34],
    kind: 'solid',
    at: 'table',
    hold: 'two',
    make(k) {
      const W = 6, H = 4, s = 0.056, r = rng(9);
      const boat = picture('puzzle', 480, 320, (x, w, h) => {
        const sky = x.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#7fc3e0');
        sky.addColorStop(1, '#d9f0f4');
        x.fillStyle = sky;
        x.fillRect(0, 0, w, h);
        x.fillStyle = '#2f7fa8';
        x.fillRect(0, h * 0.66, w, h);
        x.fillStyle = '#f0c04c';
        x.beginPath();
        x.arc(w * 0.84, h * 0.2, 34, 0, 7);
        x.fill();
        x.fillStyle = '#fdfbf4';
        x.beginPath();
        x.moveTo(w * 0.42, h * 0.08);
        x.lineTo(w * 0.42, h * 0.58);
        x.lineTo(w * 0.7, h * 0.58);
        x.fill();
        x.fillStyle = '#d2543d';
        x.beginPath();
        x.moveTo(w * 0.2, h * 0.62);
        x.lineTo(w * 0.76, h * 0.62);
        x.lineTo(w * 0.66, h * 0.82);
        x.lineTo(w * 0.3, h * 0.82);
        x.fill();
      });
      const piece = (i: number, j: number, p: [number, number, number], ry: number) => {
        // its own part of the picture, and a knob on one side
        const top = new THREE.PlaneGeometry(s * 0.965, s * 0.965), uv = top.getAttribute('uv');
        for (let q = 0; q < uv.count; q++) uv.setXY(q, (i + uv.getX(q)) / W, (H - 1 - j + uv.getY(q)) / H);
        const g = new THREE.Group(), old = k.g;
        k.g = g;
        k.box(s * 0.965, 0.006, s * 0.965, '#c9b28a', [0, 0.003, 0]);
        k.cyl(0.009, 0.009, 0.006, '#c9b28a', [s * 0.52, 0.003, 0], [0, 0, 0], 12);
        k.mesh(top, boat, [0, 0.0064, 0], [-PI / 2, 0, 0]);
        k.g = old;
        k.add(g, p, [0, ry, 0]);
      };
      const left = -0.235, back = -0.1;
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          const done = i + j * 0.7 < 3.6;
          if (done) piece(i, j, [left + (i + 0.5) * s, 0, back + (j + 0.5) * s], 0);
          else
            piece(i, j, [0.06 + r() * 0.17, r() < 0.3 ? 0.006 : 0, -0.13 + r() * 0.27], r() * 6);
        }
    },
  },
  /** A screen on wheels that nobody has plugged in: the cord is still wrapped around the pole. */
  tablet: {
    size: [0.46, 1.32, 0.46],
    kind: 'solid',
    at: 'right',
    hold: 'two',
    make(k) {
      const steel = k.metal('#b4babd', 0.32), dark = '#2b2e33';
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * PI * 2 + PI / 4, x = Math.cos(a) * 0.2, z = Math.sin(a) * 0.2;
        rod(k, [0, 0.075, 0], [x, 0.065, z], 0.016, dark, 8);
        k.cyl(0.03, 0.03, 0.02, '#17181b', [x, 0.03, z], [0, a, PI / 2], 16);
      }
      k.cyl(0.017, 0.02, 1.02, steel, [0, 0.58, 0], [0, 0, 0], 14);

      const cord: [number, number, number][] = [];
      for (let i = 0; i <= 44; i++) {
        const a = i * 0.72, wide = 0.036 + 0.012 * Math.sin(i * 1.7);
        cord.push([Math.cos(a) * wide, 0.52 + i * 0.0062 + 0.012 * Math.sin(i * 0.9), Math.sin(a) * wide]);
      }
      tube(k, cord, 0.0065, '#1d1f23', false, 220);
      tube(k, [[0.03, 0.53, 0.03], [0.07, 0.42, 0.05], [0.05, 0.34, 0.06]], 0.0065, '#1d1f23');
      k.box(0.035, 0.05, 0.028, '#1d1f23', [0.048, 0.315, 0.061], [0.1, 0, 0.2], 1);
      for (const s of [-1, 1])
        rod(k, [0.048 + s * 0.009, 0.29, 0.06], [0.046 + s * 0.009, 0.268, 0.059], 0.003, STEEL, 6);

      const screen = new THREE.Group(), old = k.g;
      k.g = screen;
      k.box(0.4, 0.29, 0.02, '#e6e9ea', [0, 0, 0], [0, 0, 0], 1);
      k.box(0.35, 0.24, 0.004, '#101317', [0, 0, 0.0105]);
      k.ball(0.004, 0.004, 0.002, '#4a5058', [0, 0.132, 0.011]);
      k.g = old;
      k.add(screen, [0, 1.17, 0.035], [-0.2, 0, 0]);
      k.box(0.06, 0.05, 0.05, INK, [0, 1.08, 0.01], [0, 0, 0], 1);
    },
  }
};
