/** Reading faces, and putting names to them. */
import * as THREE from 'three';
import { shuffle } from '../core/dom';
import { S } from '../core/state';
import { COMPANY, defaultPlayer, HAIRS, SKINS } from '../data/cast';
import { ALIKE } from '../data/words';
import { RV, RVP } from '../three/assemble';
import { engine } from '../three/engine';
import { Ex, KEYS, MOOD } from '../three/face';
import { softEnv } from '../three/looks';
import { Look, Puppet } from '../three/puppet';
import { portrait } from '../three/world';
import { clamp, Drill, h, pick, result } from './core';
import { lerp } from '../core/dom';

// ---------- Faces ----------
const LABEL: Record<string, string> = { disgust: 'disgusted', contempt: 'contemptuous' };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1),
  name = (m: string) => cap(LABEL[m] || m);
/** What to look at to tell this one from the others. */
const TELL: Record<string, string> = {
  happy: 'lower lids, which lift when it\u2019s real',
  sad: 'inner ends of the brows',
  angry: 'lowered brows and hard eyes',
  afraid: 'brows, up and pulled together',
  surprised: 'open mouth and lifted brows',
  disgust: 'lower lids and the lopsided mouth',
  contempt: 'one corner of the mouth',
  embarrassed: 'eyes, which look away',
  hurt: 'inner brows, with the eyes still open',
  numb: 'heavy lids and still mouth',
  amused: 'uneven smile',
  suspicious: 'narrowed eyes, off to one side',
  proud: 'tipped-back head',
  anxious: 'pinched brows with a tight mouth',
  relieved: 'loosened lids',
  jealous: 'eyes sliding sideways',
};
/** A mood that only shows part of the way, or on top of another one. */
function part(mood: string, base: string, k: number): string {
  const id = `${mood}@${base}@${k.toFixed(2)}`;
  if (!MOOD[id])
    MOOD[id] = Object.fromEntries(KEYS.map(q => [q, lerp(MOOD[base][q], MOOD[mood][q], k)])) as unknown as Ex;
  return id;
}
const BACK = ['#1b2834', '#1f2f2c', '#33242a', '#262a3a'];
const faces: Drill = {
  id: 'faces',
  name: 'Faces',
  skill: 'notice',
  kind: 'heart',
  mins: 3,
  max: 5,
  line: 'A quick look at a face. What were they feeling?',
  how: 'A face changes for a second, then goes back. What did you see? It gets faster and harder to spot as you get better. Some of them are pretending to be fine.',
  async run(c) {
    await c.intro(h('p', faces.how));
    const missed: HTMLElement[] = [],
      N = 12;
    c.plan(N);
    const people = COMPANY.filter(x => x !== 'mirela' && x !== 'dot');
    for (let i = 0; i < N; i++) {
      const group = pick(ALIKE),
        mood = pick(group),
        who = pick(people),
        bg = pick(BACK),
        full = clamp(1.05 - c.lvl * 0.13, 0.4, 1),
        dur = Math.round(1700 * Math.pow(0.66, c.lvl - 1)),
        base = c.lvl > 2.5 && Math.random() < 0.5 ? 'warm' : 'neutral';
      const shot = (m: string) => portrait({ id: who }, S.player || defaultPlayer, m, bg, 300);
      // both pictures are loaded and in place, so the change takes no time
      const calmPic = h('img', { src: shot(base), alt: '' }) as HTMLImageElement,
        felt = h('img.top', { src: shot(part(mood, base, full)), alt: '' }) as HTMLImageElement;
      await c.race(Promise.all([calmPic.decode().catch(() => 0), felt.decode().catch(() => 0)]));
      felt.style.visibility = 'hidden';
      const box = h(
        'div.face1',
        { 'data-say': 'A face. Watch how it changes.', 'data-ready': '' },
        h('div.frame1', calmPic, felt),
      ) as HTMLElement;
      await c.ask(box);
      await c.wait(700);
      felt.style.visibility = '';
      await c.wait(dur);
      felt.style.visibility = 'hidden';
      await c.wait(280);
      const o = shuffle(group),
        right = o.indexOf(mood);
      c.arriveNow();
      const v = await c.choose(
          o.map(x => cap(LABEL[x] || x)),
          { cls: 'two words', right },
        ),
        ok = v === right;
      c.mark(ok, 0.3);
      c.reveal(right, v);
      // now look at it again, next to the one you said
      felt.style.visibility = '';
      box.append(h('p.cap1', name(mood)));
      if (!ok) {
        box.classList.add('pair');
        box.append(
          h('div.frame1.other', h('img', { src: shot(part(o[v], 'neutral', Math.max(0.8, full))), alt: '' })),
          h('p.cap1.two1', `${name(o[v])} looks like this`),
        );
        missed.push(h('li', `${name(mood)} looked like ${LABEL[o[v]] || o[v]}. Look at the ${TELL[mood]}.`));
      }
      c.say(
        h(
          'p',
          h('b.v', `${name(mood)}${ok ? '.' : ', not ' + (LABEL[o[v]] || o[v]) + '.'} `),
          ok ? '' : `Look at the ${TELL[mood]}.`,
        ),
        ok,
      );
      await c.on(ok, 1100);
    }
    return result(
      c,
      [['Seen', `${c.hits} of ${N}`]],
      [
        'Watch the brows and the corners of the mouth. People manage the middle of their faces much better than the edges.',
        'A face tells you that, not why. Ask why.',
      ],
      { missed: missed.slice(0, 5) },
    );
  },
};

// ---------- Names and Faces ----------
/**
 * Somebody you could meet. `like` are other names that would suit them just as well, so the name alone never gives it
 * away.
 */
export interface Guest {
  name: string;
  like: string[];
  look: Look;
}
const [PALE, FAIR, SAND, TAN, BROWN, DARK, DEEP] = SKINS,
  [BLACK, DARKBROWN, MID, LIGHT, BLOND, RED, GRAY, WHITE] = HAIRS;
const guest = (
  n: string,
  like: string,
  skin: string,
  hair: string,
  style: string,
  fem: number,
  o: Partial<Look> = {},
): Guest => ({
  name: n,
  like: like.split(' '),
  look: {
    skin,
    hair,
    style,
    fem,
    age: 'adult',
    iris: '#4a3322',
    top: 'sweater',
    topColor: '#6f8a78',
    bottom: 'pants',
    bottomColor: '#3a4150',
    shoes: '#3b2e28',
    ...o,
  },
});
export const GUESTS: Guest[] = [
  guest('Adaeze', 'Chioma Ngozi Amara', DARK, BLACK, 'braids', 1, { top: 'tee', topColor: '#d98a3a', lips: '#8c3038' }),
  guest('Ingrid', 'Astrid Sigrid Karin', PALE, BLOND, 'long', 1, { iris: '#5d7f93', topColor: '#7a94b8' }),
  guest('Colette', 'Margaux Elodie Sylvie', FAIR, DARKBROWN, 'bob', 1, {
    glasses: '#7a2e2e',
    top: 'shirt',
    topColor: '#e8e2d4',
    lips: '#b4384a',
  }),
  guest('Beatriz', 'Paloma Marisol Ines', SAND, BLACK, 'wavy', 1, {
    top: 'dress',
    topColor: '#a5445a',
    lips: '#a04048',
  }),
  guest('Noor', 'Amira Layla Samira', SAND, BLACK, 'short', 1, {
    hat: 'hijab',
    hatColor: '#7a4f96',
    topColor: '#cfc4dd',
  }),
  guest('Soledad', 'Carmen Dolores Graciela', TAN, WHITE, 'updo', 1, {
    age: 'old',
    top: 'cardigan',
    topColor: '#8a4f7c',
    under: '#f2e8d8',
    glasses: '#c9a24a',
  }),
  guest('Greta', 'Hilde Ursula Helga', PALE, GRAY, 'bob', 1, {
    age: 'older',
    top: 'suit',
    topColor: '#3f5a64',
    iris: '#5a7483',
  }),
  guest('Maeve', 'Niamh Orla Bridget', PALE, RED, 'curlylong', 1, {
    freckles: true,
    iris: '#4f7a4a',
    top: 'tee',
    topColor: '#3f7a5a',
  }),
  guest('Leilani', 'Kalani Moana Noelani', TAN, BLACK, 'long', 1, { top: 'tee', topColor: '#2fa0a5' }),
  guest('Freya', 'Linnea Saga Elsa', PALE, BLOND, 'braids', 1, {
    iris: '#5d8f93',
    top: 'hoodie',
    topColor: '#c9b46a',
    under: '#eee6da',
  }),
  guest('Yuki', 'Hana Emi Naomi', FAIR, BLACK, 'bob', 1, { topColor: '#d9a0b0', top: 'cardigan', under: '#f4efe4' }),
  guest('Priya', 'Anjali Meera Kavita', BROWN, BLACK, 'pony', 1, { top: 'shirt', topColor: '#d9b03f' }),
  guest('Imani', 'Zuri Nia Ayana', DEEP, BLACK, 'afro', 1, { top: 'dress', topColor: '#d4574a', lips: '#7a2a34' }),
  guest('Fatima', 'Zainab Khadija Mariam', BROWN, BLACK, 'short', 1, {
    hat: 'hijab',
    hatColor: '#c9a06a',
    age: 'older',
    top: 'cardigan',
    topColor: '#5e7a66',
    under: '#e9dfca',
    glasses: '#3a2c22',
  }),
  guest('Joyce', 'Denise Loretta Yvonne', DARK, GRAY, 'afro', 1, {
    age: 'older',
    topColor: '#7f6fb0',
    glasses: '#c9a24a',
  }),
  guest('Mei', 'Lian Xiu Jing', SAND, DARKBROWN, 'pony', 1, { top: 'scrubs', topColor: '#5b9c9a' }),
  guest('Tomas', 'Marek Pavel Ondrej', FAIR, MID, 'mop', 0, {
    beard: 0.4,
    top: 'hoodie',
    topColor: '#5d7391',
    under: '#eee6da',
  }),
  guest('Rashid', 'Tariq Khalid Yusuf', TAN, BLACK, 'short', 0, { beard: 0.85, top: 'shirt', topColor: '#d9d3c4' }),
  guest('Hiro', 'Kenji Daichi Takeshi', FAIR, BLACK, 'part', 0, { glasses: '#2a2a2e', topColor: '#3d5a6c' }),
  guest('Alasdair', 'Hamish Callum Lachlan', PALE, RED, 'short', 0, {
    beard: 0.85,
    freckles: true,
    iris: '#5d7f6a',
    top: 'vest',
    topColor: '#ded8c8',
    under: '#4f6a52',
  }),
  guest('Viktor', 'Igor Sergei Anatoly', FAIR, GRAY, 'buzz', 0, {
    age: 'older',
    top: 'suit',
    topColor: '#3c4456',
    iris: '#6a8a9c',
  }),
  guest('Emeka', 'Chidi Obinna Kelechi', DARK, BLACK, 'buzz', 0, { top: 'polo', topColor: '#3f9a6a' }),
  guest('Paolo', 'Matteo Lorenzo Enzo', SAND, DARKBROWN, 'curly', 0, { top: 'shirt', topColor: '#8fb0cc' }),
  guest('Osman', 'Emre Kemal Mehmet', TAN, DARKBROWN, 'part', 0, {
    beard: 0.4,
    age: 'older',
    top: 'cardigan',
    topColor: '#8d7a4f',
    under: '#efe6d6',
  }),
  guest('Cedric', 'Darnell Marcus Terrence', DEEP, BLACK, 'locs', 0, { top: 'tee', topColor: '#e2b04a' }),
  guest('Walter', 'Howard Stanley Eugene', PALE, WHITE, 'bald', 0, {
    age: 'old',
    glasses: '#6b4a34',
    beard: 0.35,
    top: 'cardigan',
    topColor: '#7a5a4a',
    under: '#e8e0d0',
  }),
  guest('Mateo', 'Diego Javier Rafael', TAN, BLACK, 'mop', 0, { top: 'tee', topColor: '#c4513f' }),
  guest('Arjun', 'Rohan Vikram Sanjay', BROWN, BLACK, 'part', 0, {
    beard: 0.85,
    glasses: '#2f2a2a',
    top: 'shirt',
    topColor: '#7fa3b0',
  }),
  guest('Jonas', 'Lukas Anders Nils', PALE, BLOND, 'part', 0, { iris: '#5d8fa3', top: 'polo', topColor: '#41607c' }),
  guest('Malik', 'Jamal Isaiah Terrell', DARK, BLACK, 'afro', 0, {
    beard: 0.85,
    top: 'hoodie',
    topColor: '#7a4f96',
    under: '#e8e4da',
  }),
  guest('Andre', 'Curtis Reggie Leon', BROWN, BLACK, 'buzz', 0, {
    hat: 'cap',
    hatColor: '#c4513f',
    beard: 0.4,
    top: 'uniform',
    topColor: '#4d6478',
  }),
  guest('Finn', 'Rory Declan Shane', PALE, LIGHT, 'curly', 0, { freckles: true, top: 'sweater', topColor: '#c98a4a' }),
  guest('George', 'Harold Frank Leonard', FAIR, WHITE, 'part', 0, {
    age: 'old',
    beard: 0.85,
    top: 'shirt',
    topColor: '#9a5a48',
  }),
  guest('Bruno', 'Otto Felix Hugo', FAIR, DARKBROWN, 'bald', 0, {
    beard: 0.85,
    build: 1.14,
    top: 'tee',
    topColor: '#39404d',
  }),
];
const tone = (c: string) => Math.floor(SKINS.indexOf(c) / 2.4),
  hairOf = (l: Look) =>
    l.hat === 'hijab'
      ? 'covered'
      : {
          [BLACK]: 'dark',
          [DARKBROWN]: 'dark',
          [MID]: 'brown',
          [LIGHT]: 'brown',
          [BLOND]: 'blond',
          [RED]: 'red',
          [GRAY]: 'gray',
          [WHITE]: 'gray',
        }[l.hair] || l.hair,
  cut = (s: string) =>
    ({
      long: 'long',
      wavy: 'long',
      curlylong: 'curls',
      curly: 'curls',
      afro: 'afro',
      braids: 'braids',
      locs: 'braids',
      bob: 'bob',
      pony: 'back',
      updo: 'back',
      bun: 'back',
      bald: 'bald',
      buzz: 'buzz',
    })[s] || 'short';
/**
 * In how many ways you can tell two people apart at a glance: skin, hair color, haircut, beard, glasses, hat, age, man
 * or woman.
 */
export function differ(a: Guest, b: Guest): number {
  const x = a.look,
    y = b.look,
    big = (l: Look) => (l.beard || 0) > 0.6;
  return [
    tone(x.skin) !== tone(y.skin),
    hairOf(x) !== hairOf(y),
    cut(x.style) !== cut(y.style),
    big(x) !== big(y),
    !x.glasses !== !y.glasses,
    (x.hat || '') !== (y.hat || ''),
    (x.age === 'adult') !== (y.age === 'adult'),
    x.fem !== y.fem,
  ].filter(Boolean).length;
}
/** Everybody in a round has to differ from everybody else in at least this many ways. */
export const APART = 3;
export function party(n: number): Guest[] {
  for (;;) {
    const out: Guest[] = [];
    for (const g of shuffle(GUESTS)) {
      if (out.every(o => differ(o, g) >= APART && o.name[0] !== g.name[0])) out.push(g);
      if (out.length === n) return out;
    }
  }
}
/** Four names to pick from: the right one, two that would suit this face too, and one you heard tonight. */
export function nameChoices(g: Guest, all: Guest[]): string[] {
  const heard = shuffle(all.filter(o => o !== g && o.look.fem === g.look.fem)),
    any = heard.length ? heard : shuffle(all.filter(o => o !== g));
  return shuffle([g.name, any[0].name, ...shuffle(g.like).slice(0, 2)]);
}
const FACTS = [
  'keeps bees',
  'was once in a commercial for soup',
  'is allergic to cats',
  'just moved from Tulsa',
  'has twins',
  'plays the cello, badly',
  'hates cilantro',
  'is training for a marathon',
  'restores old radios',
  'grew up on a boat',
  'is afraid of birds',
  'makes cheese at home',
  'has never seen snow',
  'won a pie contest',
  'drives a school bus',
  'collects maps',
  'is learning to surf',
  'used to be a magician',
];
const pics = new Map<string, string>();
/** A picture of a guest. Drawn with every part of them there, whatever the rooms are doing. */
export function headshot(g: Guest, mood = 'warm', size = 300): string {
  const k = g.name + mood + size,
    had = pics.get(k);
  if (had) return had;
  const s = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20),
    p = new Puppet(g.look),
    bg = BACK[GUESTS.indexOf(g) % BACK.length];
  s.background = new THREE.Color(bg);
  s.add(p.root);
  p.place(0, 0, 0);
  p.lookAt = null;
  for (let i = 0; i < 12; i++) p.update(0.05);
  p.snapFace(mood);
  p.update(0.0001);
  const key = new THREE.DirectionalLight('#f4f8ff', 2.4),
    rim = new THREE.DirectionalLight('#8fd6ff', 2.6);
  key.position.set(-2, 2.6, 3.4);
  rim.position.set(3, 2, -2);
  s.add(key, rim);
  s.environment = softEnv(engine.r, '#8fb4cc', '#dfeaf2', '#26313c', 1);
  (s as any).environmentIntensity = 0.85;
  const y = p.headY;
  cam.position.set(0.24, y + 0.04, 1.85 * Math.max(0.86, p.scale));
  cam.lookAt(0, y - 0.085 * p.scale, 0);
  cam.updateMatrixWorld();
  const was = [RV.uRv.value, RVP.uRv.value, RV.uRvBox.value.w, RVP.uRvBox.value.w];
  RV.uRv.value = RVP.uRv.value = 99;
  RV.uRvBox.value.w = RVP.uRvBox.value.w = 0;
  const u = engine.renderOnce(s, cam, size, size, bg);
  [RV.uRv.value, RVP.uRv.value, RV.uRvBox.value.w, RVP.uRvBox.value.w] = was;
  p.dispose();
  // the picture is all we need, so the graphics card doesn't have to keep the person
  p.root.traverse(o => (o as THREE.Mesh).geometry?.dispose());
  pics.set(k, u);
  return u;
}
const names: Drill = {
  id: 'names',
  name: 'Names and Faces',
  skill: 'memory',
  kind: 'mind',
  mins: 4,
  max: 10,
  line: 'Meet some people, then see if you remember them.',
  how: 'You\u2019ll meet each person for a few seconds. Say their name to yourself, pick one thing about their face, and connect the two.',
  async run(c) {
    await c.intro(h('p', names.how));
    const n = clamp(Math.round(3 + c.lvl * 0.6), 4, 9),
      all = party(n),
      facts = shuffle(FACTS).slice(0, n),
      pic = (g: Guest) => h('img', { src: headshot(g), alt: '' }),
      missed: HTMLElement[] = [];
    c.plan(n);
    for (let i = 0; i < n; i++) {
      const g = all[i];
      c.put(
        h(
          'div.meet',
          { 'data-say': `This is ${g.name}. ${g.look.fem ? 'She' : 'He'} ${facts[i]}.` },
          h('div.frame1', pic(g)),
          h('b', g.name),
          h('span', `${g.look.fem ? 'She' : 'He'} ${facts[i]}.`),
        ),
      );
      c.step(i);
      await c.arrive();
      await c.wait(c.lvl > 6 ? 3400 : 4600);
    }
    let known = 0,
      asked = 0;
    c.plan(n);
    for (const i of shuffle([...all.keys()])) {
      const g = all[i],
        she = g.look.fem ? 'She' : 'He',
        o = nameChoices(g, all),
        right = o.indexOf(g.name),
        box = h(
          'div.meet',
          { 'data-say': 'Somebody you met. What\u2019s their name?' },
          h('div.frame1', pic(g)),
          h('p.qq', 'Who\u2019s this?'),
        ) as HTMLElement;
      await c.ask(box);
      const v = await c.choose(o, { cls: 'two words', right }),
        ok = v === right;
      c.mark(ok, 0.45);
      c.reveal(right, v);
      box.querySelector('.qq')!.replaceWith(h('b', g.name));
      if (!ok) missed.push(h('li', `${g.name} ${facts[i]}.`));
      if (ok && Math.random() < 0.6) {
        c.say(h('p', h('b.v', `Yes, ${g.name}. `), 'And what else do you know?'), true);
        await c.wait(750);
        asked++;
        const f = shuffle([facts[i], ...shuffle(facts.filter(x => x !== facts[i])).slice(0, 3)]),
          r = f.indexOf(facts[i]);
        c.key = r;
        const w = await c.choose(
          f.map(x => `${she} ${x}`),
          { cls: 'two', right: r },
        );
        if (w === r) known++;
        c.reveal(r, w);
        c.say(h('p', h('b.v', w === r ? 'Right. ' : 'Not quite. '), `${g.name} ${facts[i]}.`), w === r);
        await c.on(w === r, 900);
        continue;
      }
      c.say(h('p', h('b.v', ok ? 'Yes. ' : 'Not that one. '), `This is ${g.name}. ${she} ${facts[i]}.`), ok);
      await c.on(ok, 900);
    }
    return result(
      c,
      [['Names', `${c.hits} of ${n}`], ...(asked ? [['Details', `${known} of ${asked}`] as [string, string]] : [])],
      [
        'Use the name out loud once in the first minute. It feels odd and it works.',
        'If you forget a name, say so right away: "Tell me your name again, I want to get it right."',
      ],
      { missed },
    );
  },
};
export const FACES: Drill[] = [faces, names];
declare const __DEV__: boolean;
// for checking a hundred rounds, and for a picture of everybody (dev build)
if (__DEV__) (window as any).tryFaces = () => ({ GUESTS, party, differ, nameChoices, headshot, APART });
