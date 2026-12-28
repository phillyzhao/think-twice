/**
 * Who everybody is and what they look like. The regulars are drawn by hand (REGULARS), and so is everybody with a name who shows
 * up in one simulation (PEOPLE), to fit their voice in scripts/casting.py and what the text says about them. Anybody else gets a
 * face, a build and clothes from their name: always the same ones. scripts/who-is-who.mjs compares all of this with the voices
 * and the words.
 */
import type { Look } from '../three/puppet';
import { hash, rng } from '../core/dom';
import { partnerLook } from '../core/they';
import { mixc } from '../three/face';

export const SKINS = ['#f4d0b7', '#ebbd9b', '#d8a077', '#c08558', '#99623f', '#74462f', '#553224'];
export const HAIRS = ['#1f1819', '#3b2720', '#6a4530', '#a9713f', '#d9b067', '#a5472a', '#9d9a95', '#e0dcd3'];
export const STYLES_F = ['wavy', 'bob', 'long', 'bun', 'pony', 'curlylong', 'afro', 'braids', 'short', 'hijab'];
export const STYLES_M = ['short', 'part', 'mop', 'curly', 'buzz', 'afro', 'locs', 'bald', 'long', 'bun'];

export interface Player {
  name: string;
  skin: number;
  hair: number;
  style: string;
  fem: boolean;
  beard: number;
  glasses: boolean;
  parent: string;
  pron: 'she' | 'he' | 'they';
  /** For a partner who goes by "they": which of the two they look and sound like. */
  plook?: 'she' | 'he';
  pskin: number;
}

export const defaultPlayer: Player = {
  name: '', skin: 2, hair: 1, style: 'short', fem: false, beard: 0, glasses: false, parent: 'Dad', pron: 'she', pskin: 1
};

export const NAMES: Record<string, string> = {
  remy: 'Remy', dot: 'Dot', cal: 'Cal', mom: 'Mom', dad: 'Dad', nico: 'Nico', val: 'Val', gloria: 'Gloria', ray: 'Uncle Ray',
  dev: 'Dev', thandi: 'Thandi', oscar: 'Oscar', gwen: 'Gwen', hollis: 'Hollis', farah: 'Farah', luis: 'Luis', bram: 'Bram',
  emiko: 'Emiko', tunde: 'Tunde', mirela: 'Mirela', baby: 'The baby'
};

export const WHO: Record<string, string> = {
  remy: 'your partner', dot: 'your daughter, seven', cal: 'your son, fifteen', mom: 'your mother', dad: 'your father',
  nico: 'your younger brother', val: 'your older sister', gloria: 'Remy\u2019s mother', ray: 'your uncle',
  dev: 'your oldest friend', thandi: 'your friend, a public defender', oscar: 'your friend, runs a restaurant',
  gwen: 'your manager', hollis: 'an executive', farah: 'on your team', luis: 'on your team', bram: 'a colleague',
  emiko: 'a junior colleague', tunde: 'a colleague and friend', mirela: 'your neighbor'
};

export const COMPANY = Object.keys(WHO);

export interface CastLine {
  id: string;
  as?: string;
  look?: string[];
}

const WOMEN = new Set([
  'mom', 'val', 'gloria', 'dot', 'thandi', 'gwen', 'farah', 'emiko', 'mirela', 'woman', 'nurse', 'clerk', 'teacher'
]);

/**
 * Whether this person is a woman or a girl. What the cast line says comes first (`teen(Saoirse: she)`), then who we know them as,
 * then the role.
 */
export function isFem(id: string, p: Player, look: string[] = [], as = '') {
  if (look.includes('she')) return true;
  if (look.includes('he')) return false;
  if (id === 'remy' || id === 'date') return partnerLook(p) === 'she';
  if (id === 'avatar') return p.fem;

  const known = PEOPLE[as];
  if (known?.fem !== undefined) return known.fem > 0.5;
  return WOMEN.has(id) || /^(Receptionist|Ms|Mrs)\b/.test(as);
}

// ---------- the regulars ----------
/**
 * What their hands do when there's nothing to say: standing, sitting, and small things in between. The names are in acting.ts.
 */
const habits = (stand: string, sit: string, fidget: string) => ({
  stand: stand.split(' '),
  sit: sit.split(' '),
  fidget: fidget.split(' ')
});

function regulars(p: Player): Record<string, Look> {
  const fam = SKINS[p.skin], part = SKINS[p.pskin], kid = mixc(fam, part, 0.5);
  const she = partnerLook(p) === 'she', hairP = HAIRS[p.hair];
  const young = p.hair > 5 ? '#3b2720' : hairP;
  const A = 'adult' as const;
  return {
    /** Teaches seventh-grade science. Soft, open face. */
    remy: {
      skin: part,
      hair: '#4a2c1f',
      iris: '#5b6b3a',
      age: A,
      ...(
        she
          ? {
            style: 'wavy', fem: 1, face: 'heart', mouth: 'wide', lips: '#b4574c', body: { hips: 0.163, shoulders: 0.164 },
            necklace: '#d8b25a'
          }
          : { style: 'mop', fem: 0, beard: 0.4, face: 'oval', mouth: 'wide', volume: 0.85 }
      ),
      nose: 'straight',
      eyes: 'almond',
      brows: 'soft',
      marks: [{ x: 0.052, y: -0.082, r: 0.0026 }],
      top: 'cardigan',
      topColor: '#b8674c',
      under: '#f2e8d8',
      bottom: 'slim',
      bottomColor: '#3d4a60',
      bottomPattern: 'denim',
      shoes: '#6b4a35',
      shoe: 'boot',
      lively: 0.6,
      habits: habits('pocket arm', 'folded thighs onknee', she ? 'tuck neck' : 'neck chin')
    },
    dot: {
      skin: kid, hair: mixc(hairP, '#452b20', 0.5), style: 'curlylong', iris: '#5a4a2a', age: 'kid', fem: 0.7, face: 'round',
      nose: 'button', eyes: 'round', brows: 'soft', freckles: p.skin < 4, top: 'tee', topColor: '#5fb7c4',
      layer: 'stripe:#d9734f', under: '#f4ead6', bottom: 'pants', bottomColor: '#4a5a8c', bottomPattern: 'denim',
      shoes: '#e8743a', shoe: 'sneaker', extra: ['patch'], lively: 0.95, habits: habits('behind', 'thighs', 'tuck')
    },
    /** Tall before he knows what to do with it. */
    cal: {
      skin: kid, hair: mixc(hairP, '#2a1c18', 0.5), style: 'mop', iris: '#4a5a3a', age: 'teen', fem: 0.1, face: 'long',
      nose: 'long', eyes: 'hooded', brows: 'straight', own: { ear: { size: 1.12, out: 0.8 } },
      body: { shoulders: 0.158, stoop: 0.17, neck: 0.098, leg: 1.07, hand: 1.08, foot: 1.12 }, top: 'hoodie',
      topColor: '#566a5b', under: '#e8e4da', bottom: 'slim', bottomColor: '#2b2f38', shoes: '#e9e6df', shoe: 'sneaker',
      lively: 0.2, habits: habits('pockets', 'forward back', 'neck')
    },
    mom: {
      skin: fam, hair: '#b8aea6', style: 'set', volume: 1.12, age: 'older', fem: 1, h: 0.955, face: 'round', nose: 'ball', eyes: 'droop',
      brows: 'thin', mouth: 'bow', lips: '#b4574f', earrings: 'pearls', accent: '#f4ece0',
      body: { hips: 0.17, bust: 0.9, slope: 1.1, belly: 0.4 }, top: 'blouse', topColor: '#9aa0cc', pattern: 'dots:#f3ecdf',
      trimColor: '#6d64a3', bottom: 'pants', bottomColor: '#6d6470', shoes: '#54444a', shoe: 'loafer', lively: 0.45,
      habits: habits('folded', 'folded thighs', 'neck chin')
    },
    /** A retired electrician: big hands, big ears, a flannel shirt with the sleeves rolled up. */
    dad: {
      skin: fam, hair: '#c4bdb2', style: 'bald', age: 'old', fem: 0, face: 'square', nose: 'big', eyes: 'hooded', brows: 'bushy',
      mouth: 'thin', glasses: '#3a2c22', frames: 'square', own: { ear: { size: 1.3, out: 0.9 } },
      body: { hand: 1.12, belly: 0.55, shoulders: 0.184 }, top: 'shirt', topColor: '#77865f', pattern: 'plaid:#49563c,#c9b98c',
      sleeves: 'roll', trimColor: '#e8dfcb', bottom: 'pants', bottomColor: '#5a4c3e', bottomPattern: 'cord', shoes: '#5a4030',
      shoe: 'boot', lively: 0.2, habits: habits('pockets hip', 'thighs back', 'specs chin')
    },
    nico: {
      skin: fam, hair: young, style: 'curly', iris: '#3f6a7a', age: A, fem: 0, beard: 0.4, h: 1.02, face: 'diamond',
      nose: 'straight', eyes: 'wide', brows: 'arched', mouth: 'wide', marks: [{ x: -0.085, y: 0.057, r: 0.018, kind: 'scar' }],
      body: { shoulders: 0.187, waist: 0.13 }, top: 'overshirt', topColor: '#a34a35', pattern: 'cord', under: '#efe8dc', bottom: 'slim',
      bottomColor: '#33415a', bottomPattern: 'denim', shoes: '#d8d2c6', shoe: 'sneaker', lively: 0.95,
      habits: habits('pocket pockets', 'forward back', 'neck')
    },
    /** Does everything, and has the sleeves for it. */
    val: {
      skin: fam, hair: young, style: 'bun', age: A, fem: 1, h: 1.02, face: 'long', nose: 'long', eyes: 'cat', brows: 'arched',
      mouth: 'thin', lips: '#a4504a', earrings: 'studs', accent: '#e6c06a',
      body: { shoulders: 0.168, stoop: 0, slope: 0.3, neck: 0.09, bust: 0.6 }, top: 'shirt', topColor: '#41607c',
      sleeves: 'roll', tuck: true, belt: '#5a3a28', bottom: 'pants', bottomColor: '#2f3036', shoes: '#28231f', shoe: 'flat',
      lively: 0.6, habits: habits('hip folded', 'folded onknee', 'neck')
    },
    gloria: {
      skin: part, hair: '#8c3f2c', style: 'bouffant', age: 'older', fem: 1, h: 0.985, face: 'pear', nose: 'ball', eyes: 'wide',
      brows: 'high', mouth: 'full', lips: '#c0322f', makeup: 0.95, earrings: 'hoops', accent: '#e2b04a', necklace: '#e2b04a',
      polish: '#b3262a', own: { eyes: { lash: 1.35 } }, body: { bust: 1.15, hips: 0.182, belly: 0.5, waist: 0.15, stoop: 0.04 },
      top: 'dress', topColor: '#8b4a7c', pattern: 'floral:#e08a9a,#f0c76a', bottom: 'tights', bottomColor: '#5a3a4a',
      shoes: '#4a2a3a', shoe: 'flat', trimColor: '#5c2c50', lively: 1, habits: habits('hip folded', 'folded thighs', 'neck')
    },
    ray: {
      skin: fam,
      hair: '#e2ded5',
      style: 'part',
      age: 'older',
      fem: 0,
      beard: 0.8,
      beardKind: 'mustache',
      beardColor: '#857b70',
      browColor: '#a59b8f',
      h: 0.99,
      face: 'pear',
      nose: 'big',
      eyes: 'droop',
      brows: 'bushy',
      mouth: 'wide',
      own: { jowl: 1 },
      body: {
        belly: 1.2, shoulders: 0.198, waist: 0.168, hips: 0.166, neck: 0.05, neckW: 0.07, leg: 0.92, limb: 1.18, thigh: 1.12
      },
      top: 'polo',
      topColor: '#c9722f',
      bottom: 'pants',
      bottomColor: '#6b6152',
      shoes: '#5a4030',
      shoe: 'loafer',
      lively: 0.85,
      habits: habits('hip pockets', 'thighs back', 'chin neck')
    },
    dev: {
      skin: '#a56e48', hair: '#1c1616', style: 'quiff', iris: '#3a2416', age: A, fem: 0, beard: 0.7, beardKind: 'short',
      face: 'oval', nose: 'long', eyes: 'soft', brows: 'thick', mouth: 'plain', glasses: '#22242a', frames: 'square',
      body: { shoulders: 0.17, limb: 0.92, stoop: 0.1, waist: 0.13 }, top: 'tee', topColor: '#2f716f', bottom: 'pants',
      bottomColor: '#39404d', bottomPattern: 'denim', shoes: '#c9c2b4', shoe: 'sneaker', lively: 0.9,
      habits: habits('pocket pockets', 'forward back thighs', 'specs neck')
    },
    /** Stands like somebody who does this for a living. */
    thandi: {
      skin: '#5f3a28', hair: '#1a1414', style: 'braids', iris: '#2f1c12', age: A, fem: 1, h: 1.04, face: 'diamond',
      nose: 'broad', eyes: 'cat', brows: 'arched', mouth: 'full', lips: '#8c3038', makeup: 0.8, accent: '#e2ae45',
      body: { shoulders: 0.176, stoop: -0.02, neck: 0.098, slope: 0.35 }, top: 'sweater', neckline: 'turtle',
      topColor: '#c4513f', bottom: 'pants', bottomColor: '#2f3447', shoes: '#241d1c', shoe: 'boot', lively: 0.55,
      habits: habits('hip pocket', 'folded forward', 'chin')
    },
    oscar: {
      skin: '#c48e64', hair: '#2a1c17', style: 'swept', iris: '#4a2f1c', age: A, fem: 0, beard: 0.8, beardKind: 'mustache',
      h: 0.985, face: 'round', nose: 'ball', eyes: 'round', brows: 'bushy', mouth: 'wide',
      own: { mouth: { y: -0.121, lower: 0.009 } },
      body: {
        shoulders: 0.2, belly: 0.75, waist: 0.158, limb: 1.24, neck: 0.056, neckW: 0.07, leg: 0.94, hand: 1.08, chest: 1.1
      },
      top: 'shirt', topColor: '#ece7dc', sleeves: 'roll', trimColor: '#7c4a3a', bottom: 'pants', bottomColor: '#3a3a40',
      shoes: '#26201e', shoe: 'boot', extra: ['apron'], lively: 0.9, habits: habits('hip folded', 'forward thighs', 'neck')
    },
    gwen: {
      skin: '#f0c8ac', hair: '#bda985', style: 'bob', iris: '#5a7483', age: 'older', fem: 1, face: 'long', nose: 'fine',
      eyes: 'hooded', brows: 'thin', mouth: 'thin', lips: '#a1564f', makeup: 0.5, glasses: '#7a2e2e', frames: 'cat', volume: 0.6,
      body: { shoulders: 0.17, stoop: 0.03, belly: 0.1, hips: 0.152, bust: 0.6, waist: 0.128 }, top: 'suit', topColor: '#4a5566',
      under: '#e9dfd0', necklace: '#c9b27a', bottom: 'pants', bottomColor: '#3b4452', shoes: '#241f22', shoe: 'flat',
      lively: 0.35, habits: habits('folded arm', 'folded', 'specs chin')
    },
    hollis: {
      skin: '#edc1a0', hair: '#b3afa6', style: 'swept', iris: '#4a6b7c', age: 'older', fem: 0, h: 1.07, face: 'long',
      nose: 'hook', eyes: 'narrow', brows: 'arched', mouth: 'wide', own: { chinW: 0.054, square: 3.1, jaw: 0.77 },
      body: { shoulders: 0.2, waist: 0.146, belly: 0.12, stoop: -0.02, neck: 0.082, slope: 0.25, leg: 1.04 }, top: 'suit',
      topColor: '#2c3a56', pattern: 'pinstripe', bottom: 'pants', bottomColor: '#26324a', bottomPattern: 'pinstripe',
      shoes: '#2b1c16', shoe: 'dress', extra: ['#b68c3a'], lively: 0.5, habits: habits('behind folded', 'back onknee', 'chin')
    },
    farah: {
      skin: '#d6a37c', hair: '#2a1b18', style: 'short', hat: 'hijab', hatColor: '#3d7e86', iris: '#6b4a24', age: A, fem: 1,
      h: 0.99, face: 'oval', nose: 'straight', eyes: 'wide', brows: 'soft', mouth: 'bow', lips: '#a5564e', accent: '#e8c878',
      own: { brows: { thick: 1.15 } }, body: { shoulders: 0.156, stoop: 0 }, top: 'sweater', topColor: '#e5d3b8',
      pattern: 'cable', bottom: 'wide', bottomColor: '#4d5562', shoes: '#3a2c2a', shoe: 'loafer', lively: 0.5,
      habits: habits('folded arm', 'folded onknee', 'chin')
    },
    luis: {
      skin: '#bb8159', hair: '#1f1716', style: 'short', iris: '#3f2818', age: A, fem: 0, beard: 0.35, h: 0.965, face: 'round',
      nose: 'ball', eyes: 'droop', brows: 'sad', mouth: 'plain',
      body: { shoulders: 0.172, slope: 1.1, stoop: 0.17, belly: 0.42, neck: 0.066, leg: 0.96 }, top: 'polo', topColor: '#4c7da5',
      bottom: 'pants', bottomColor: '#4b4a45', shoes: '#2f2826', shoe: 'loafer', extra: ['lanyard'], lively: 0.35,
      habits: habits('pocket arm', 'folded forward', 'neck')
    },
    /** Chin first. */
    bram: {
      skin: '#f3ccb0', hair: '#c79c5c', style: 'part', iris: '#6a8a9c', age: A, fem: 0, h: 1.04, face: 'square', nose: 'snub',
      eyes: 'narrow', brows: 'straight', mouth: 'wide', volume: 1.2, own: { chinOut: 0.016, bottom: 0.22, nose: { len: 0.038 } },
      body: { chest: 1.16, shoulders: 0.192, waist: 0.15, belly: 0.22, stoop: -0.05, slope: 0.3 }, top: 'vest',
      topColor: '#e8e6de', under: '#47586a', tie: '#8a3f3f', bottom: 'pants', bottomColor: '#5d5548', shoes: '#6a422a',
      shoe: 'dress', lively: 0.75, habits: habits('hip behind', 'back thighs', 'chin neck')
    },
    /** The quiet one, and the youngest on the team: mid-twenties. */
    emiko: {
      skin: '#f1cca8',
      hair: '#181416',
      style: 'sidebob',
      iris: '#2f1e16',
      age: A,
      fem: 1,
      h: 0.945,
      face: 'heart',
      nose: 'fine',
      eyes: 'almond',
      brows: 'straight',
      mouth: 'small',
      lips: '#b0605a',
      makeup: 0.55,
      earrings: 'studs',
      accent: '#e6c06a',
      own: {
        w: 0.168, bottom: 0.222, jaw: 0.56, chinW: 0.034, puff: 0.034, mouth: { w: 0.036 },
        eyes: { w: 0.0385, up: 0.0222, low: 0.0135, iris: 0.0172 }
      },
      body: {
        shoulders: 0.146, limb: 0.82, hips: 0.14, waist: 0.112, bust: 0.4, slope: 0.95, stoop: 0.09, thigh: 0.86, hand: 0.86
      },
      top: 'suit',
      topColor: '#b3a48e',
      under: '#8faac6',
      bottom: 'slim',
      bottomColor: '#39404c',
      shoes: '#e5e0d8',
      shoe: 'sneaker',
      extra: ['lanyard'],
      lively: 0.2,
      habits: habits('arm folded', 'folded', 'tuck')
    },
    tunde: {
      skin: '#5a3726', hair: '#171213', style: 'buzz', iris: '#2c1a11', age: A, fem: 0, h: 1.05, face: 'square', nose: 'broad',
      eyes: 'wide', brows: 'thick', mouth: 'full',
      body: { shoulders: 0.202, waist: 0.14, neckW: 0.066, limb: 1.1, chest: 1.1, stoop: 0, slope: 0.35 }, top: 'suit',
      topColor: '#6a5574', under: '#f5f0e8', bottom: 'pants', bottomColor: '#564660', shoes: '#7a4a28', shoe: 'dress',
      extra: ['#d9a441'], lively: 0.7, habits: habits('behind folded', 'thighs onknee', 'chin')
    },
    /** A white braid over the top of her head, the way her mother wore it. */
    mirela: {
      skin: '#eec7a9', hair: '#cdc5b8', style: 'crown', iris: '#5d7f93', age: 'old', fem: 1, h: 0.93, face: 'round',
      nose: 'hook', eyes: 'droop', brows: 'thin', mouth: 'thin', earrings: 'pearls', accent: '#f1e8d8',
      body: { stoop: 0.4, hips: 0.172, belly: 0.5, bust: 0.75, slope: 1.2 }, top: 'shawl', topColor: '#5f7d63', pattern: 'knit',
      under: '#efe4cd', bottom: 'pants', bottomColor: '#5e4a55', shoes: '#6a4a40', shoe: 'slipper', lively: 0.4,
      habits: habits('folded behind', 'folded', 'chin')
    },
    avatar: {
      skin: fam, hair: hairP, style: p.style === 'hijab' ? 'short' : p.style, hat: p.style === 'hijab' ? 'hijab' : undefined,
      hatColor: '#6b7f9a', age: A, fem: p.fem ? 1 : 0, beard: p.fem ? 0 : p.beard, glasses: p.glasses ? '#2f2a2a' : undefined,
      makeup: p.fem ? 0.3 : 0, face: 'oval', nose: 'straight', eyes: 'almond', top: 'sweater', topColor: '#55708a', bottom: 'pants',
      bottomColor: '#3d4048', shoes: '#5b4334', lively: 0.5
    },
  };
}

// ---------- people with a name of their own, in one or a few simulations ----------
/** `mine`: a child of the player's, so they get the player's coloring. */
type Known = Partial<Look> & { mine?: boolean; /** The color, on the day they wear a dress. */ dress?: string };
const gray = '#a9a59d', white = '#e2ded5', black = '#1d1718', brown = '#4a3024';

export const PEOPLE: Record<string, Known> = {
  // family and friends
  'Teddy': {
    mine: true, fem: 0, age: 'kid', h: 0.8, style: 'mop', volume: 0.8, face: 'round', nose: 'button', eyes: 'round', top: 'tee',
    topColor: '#e0803f', pattern: 'wide:#f4e6cf', bottom: 'pants', bottomColor: '#4f6b8a', bottomPattern: 'denim',
    shoes: '#4a7a5a', shoe: 'sneaker', lively: 1
  },
  'You at nine': { mine: true },
  'Bettina': {
    dress: '#2f7a55', fem: 1, skin: '#d8a077', hair: '#221619', style: 'bob', volume: 0.7, face: 'diamond', nose: 'hook',
    eyes: 'cat', brows: 'thick', mouth: 'full', lips: '#a32c34', earrings: 'hoops', accent: '#d8b25a', top: 'shirt',
    topColor: '#6e2f45', tuck: true, belt: '#1f1a1a', bottom: 'slim', bottomColor: '#24262e', shoes: '#1f1a1a', shoe: 'boot',
    lively: 0.8
  },
  'Paige': {
    fem: 1, skin: '#f4d0b7', hair: '#d9b067', style: 'long', face: 'heart', nose: 'fine', eyes: 'soft', brows: 'soft',
    mouth: 'plain', lips: '#b0605c', makeup: 0.45, earrings: 'studs', accent: '#d8b25a', top: 'hoodie', topColor: '#8fa3b5',
    overWrists: true, trimColor: '#eef1f2', bottom: 'slim', bottomColor: '#46526a', bottomPattern: 'denim', shoe: 'sneaker',
    shoes: '#e4ddd2', body: { shoulders: 0.152, limb: 0.84 }, lively: 0.4
  },
  'Garrett': {
    fem: 0, skin: '#ebbd9b', hair: '#9a5a30', style: 'short', beard: 0.85, beardKind: 'full', face: 'square', nose: 'straight',
    eyes: 'narrow', brows: 'heavy', top: 'shirt', topColor: '#8c4436', pattern: 'plaid:#2c3a4a,#d8c8a8',
    body: { shoulders: 0.196, limb: 1.12 }, bottom: 'pants', bottomColor: '#46526a', bottomPattern: 'denim', shoe: 'boot',
    lively: 0.25
  },
  'Colleen': {
    fem: 1, age: 'older', skin: '#f4d0b7', hair: '#c9b89a', style: 'bouffant', volume: 0.7, face: 'long', nose: 'fine',
    eyes: 'round', brows: 'high', mouth: 'thin', glasses: '#8a6a4a', frames: 'cat', shoe: 'slipper', shoes: '#c98aa0',
    body: { limb: 0.86 }, lively: 0.8
  },
  'Preston': {
    fem: 0, skin: '#ebbd9b', hair: '#b98a4a', style: 'swept', face: 'square', nose: 'straight', eyes: 'narrow', brows: 'arched',
    mouth: 'wide', topColor: '#3a4a6a', tie: '#c06a4a', own: { chinOut: 0.008 }, lively: 0.7
  },
  'Leigh': {
    fem: 1, skin: '#ebbd9b', hair: '#7a4a2c', style: 'bob', volume: 0.6, face: 'round', nose: 'snub', eyes: 'almond', mouth: 'bow',
    lips: '#a8504c', makeup: 0.5, earrings: 'pearls', accent: '#f1e8d8', top: 'dress', topColor: '#4d7a6a',
    bottom: 'tights', bottomColor: '#3a3438', shoe: 'flat'
  },
  'Ferris': {
    fem: 0, skin: '#f4d0b7', hair: '#8a5a34', style: 'mop', volume: 0.8, face: 'long', nose: 'long', eyes: 'round',
    brows: 'high', glasses: '#6b4a2c', frames: 'round', top: 'sweater', topColor: '#b08a3c',
    body: { shoulders: 0.164, limb: 0.88 }, lively: 0.95
  },
  'Robin': {
    fem: 0.5, age: 'teen', skin: '#c08558', hair: '#3b2720', style: 'short', volume: 1.3, face: 'heart', nose: 'button',
    eyes: 'almond', brows: 'straight', earrings: 'studs', accent: '#cfd6da', top: 'hoodie', topColor: '#c79a3c', bottom: 'pants',
    bottomColor: '#3a4356', bottomPattern: 'denim', shoes: '#2d3138', shoe: 'sneaker', lively: 0.5
  },
  "Robin's dad": {
    fem: 0, age: 'adult', skin: '#a56e48', hair: '#2a1c17', style: 'part', beard: 0.7, beardKind: 'short', face: 'oval',
    eyes: 'soft', glasses: '#3a3230', frames: 'round', topColor: '#5a6a5c'
  },
  "Theo's mom": {
    fem: 1, skin: '#ebbd9b', hair: '#c79a5a', style: 'pony', face: 'oval', nose: 'snub', eyes: 'wide', mouth: 'wide',
    topColor: '#b5606a', lively: 0.95
  },
  // work
  'Anselm': {
    fem: 0, skin: '#f4d0b7', hair: '#5a3b2a', style: 'curly', volume: 0.8, face: 'long', nose: 'long', eyes: 'soft',
    brows: 'sad', mouth: 'small', glasses: '#4a4440', frames: 'round', top: 'sweater', topColor: '#7a8a6a',
    body: { shoulders: 0.162, limb: 0.86, stoop: 0.14 }, extra: ['lanyard'], lively: 0.25
  },
  'Patrice': {
    fem: 1, age: 'older', skin: '#74462f', hair: '#a09a94', style: 'afro', volume: 0.8, face: 'oval', nose: 'broad',
    eyes: 'soft', brows: 'arched', mouth: 'full', lips: '#8a3a40', glasses: '#4a2f3a', frames: 'cat', earrings: 'pearls',
    accent: '#f1e8d8', top: 'cardigan', topColor: '#7a4a6a', under: '#efe6d6', bottomColor: '#3a3440'
  },
  'Mr. Halloran': {
    fem: 0, age: 'old', skin: '#ebbd9b', hair: white, style: 'swept', beard: 0.8, beardKind: 'mustache', face: 'square',
    nose: 'big', eyes: 'hooded', brows: 'bushy', topColor: '#8a7a5e', tie: '#5a2f2a', body: { belly: 0.7, shoulders: 0.196 },
    lively: 0.5
  },
  'Rosalia': {
    fem: 1, age: 'older', h: 0.93, skin: '#a56e48', hair: '#3a3032', style: 'bun', face: 'round', nose: 'broad', eyes: 'droop',
    brows: 'soft', mouth: 'plain', top: 'polo', topColor: '#5a7a8a', trimColor: '#d8d2c4', shoe: 'sneaker', shoes: '#d8d4cc',
    lively: 0.25
  },
  'Dale Womack': {
    fem: 0, age: 'older', skin: '#ebbd9b', hair: gray, style: 'part', face: 'round', nose: 'ball', eyes: 'narrow', mouth: 'wide',
    topColor: '#7a7f86', tie: '#c9a03a', body: { belly: 0.5 }, lively: 0.75
  },
  'Trevor': {
    fem: 0, skin: '#f4d0b7', hair: '#6a4530', style: 'part', face: 'oval', nose: 'straight', eyes: 'round', brows: 'high',
    topColor: '#4a5a78', tie: '#b5423a', lively: 0.8
  },
  'Meredith': {
    fem: 1, age: 'older', skin: '#f0c8ac', hair: gray, style: 'bob', volume: 0.55, face: 'long', nose: 'fine', eyes: 'narrow',
    brows: 'thin', mouth: 'thin', earrings: 'studs', topColor: '#59606b', under: '#dfe4e8'
  },
  'Receptionist': {
    fem: 1, skin: '#f4d0b7', style: 'pony', face: 'heart', nose: 'snub', eyes: 'wide', mouth: 'wide', top: 'shirt',
    topColor: '#c98a9a', lively: 0.9
  },
  'Chairwoman Pell': {
    fem: 1, age: 'older', skin: '#ebbd9b', hair: gray, style: 'bouffant', volume: 0.55, face: 'square', nose: 'straight',
    eyes: 'hooded', brows: 'thin', mouth: 'thin', necklace: '#f1e8d8', glasses: '#3a3a42', frames: 'half', topColor: '#4b5a52'
  },
  // shops, bars, the garage
  'Marisol': {
    fem: 1, skin: '#c08558', hair: black, style: 'pony', face: 'heart', nose: 'button', eyes: 'wide', mouth: 'bow',
    body: { shoulders: 0.15 }, lively: 0.8
  },
  'Man with a clipboard': {
    fem: 0, skin: '#ebbd9b', hair: '#6a4a36', style: 'part', volume: 0.6, face: 'long', nose: 'long', eyes: 'narrow',
    brows: 'high', mouth: 'thin', beard: 0.8, beardKind: 'mustache', topColor: '#dfe2df', under: '#7a3f38', frames: 'half'
  },
  'Kevin': {
    fem: 0, skin: '#f4d0b7', hair: '#c79a5a', style: 'quiff', volume: 0.8, beard: 0.25, face: 'oval', nose: 'snub', eyes: 'soft',
    mouth: 'wide', own: { jaw: 0.75, square: 3, chinW: 0.049, bottom: 0.214 }, body: { shoulders: 0.172, limb: 0.92 },
    topColor: '#4f8a72', lively: 0.8
  },
  'Wes': {
    fem: 0, skin: '#d8a077', hair: '#5a3b2a', style: 'quiff', face: 'long', nose: 'straight', eyes: 'round', mouth: 'wide',
    topColor: '#8a4a3c', lively: 0.95
  },
  'Wendell': {
    fem: 0, age: 'teen', skin: '#99623f', hair: '#1f1819', style: 'afro', volume: 0.86, face: 'long', nose: 'broad',
    eyes: 'round', brows: 'high', own: { ear: { out: 0.8 } }, top: 'polo', topColor: '#c2593f', extra: ['lanyard'],
    bottom: 'pants', bottomColor: '#3a4150', lively: 0.6
  },
  'Hal': {
    fem: 0, age: 'older', skin: '#ebbd9b', hair: gray, style: 'short', beard: 0.8, beardKind: 'mustache', face: 'square',
    nose: 'big', eyes: 'soft', brows: 'bushy', topColor: '#3f5468', bottomColor: '#3f5468', hatColor: '#8c3d33',
    body: { belly: 0.6, hand: 1.1 }, lively: 0.4
  },
  'Rick': {
    fem: 0, age: 'older', skin: '#d8a077', hair: '#4a3024', style: 'swept', face: 'pear', nose: 'big', eyes: 'round',
    brows: 'thick', mouth: 'wide', topColor: '#8a7a4a', tie: '#b5423a', body: { belly: 0.8, shoulders: 0.2 }, lively: 1
  },
  'Sol': {
    fem: 0, age: 'older', skin: '#c08558', hair: '#4a4240', style: 'bald', beard: 0.85, beardKind: 'full', face: 'round',
    nose: 'ball', eyes: 'hooded', brows: 'bushy', sleeves: 'roll', body: { shoulders: 0.204, belly: 0.75, limb: 1.25 }
  },
  'Woman in a green sweater': {
    fem: 1, skin: '#ebbd9b', style: 'wavy', face: 'oval', top: 'sweater', topColor: '#4f8a5b', lively: 1
  },
  'Guy in the jersey': {
    fem: 0, skin: '#ebbd9b', hair: '#7a5a3a', style: 'buzz', beard: 0.4, face: 'square', nose: 'ball', eyes: 'narrow',
    brows: 'heavy', top: 'tee', topColor: '#a83a34', pattern: 'wide:#e8e2d4', hatColor: '#2c3a56',
    body: { shoulders: 0.206, chest: 1.14, neckW: 0.07, limb: 1.24 }, lively: 0.9
  },
  'The old man': {
    fem: 0, age: 'old', skin: '#ebbd9b', hair: white, style: 'bald', face: 'oval', nose: 'big', eyes: 'droop', brows: 'bushy'
  },
  'A man choking': { fem: 0, age: 'old' },
  // strangers
  'Walter': {
    fem: 0, age: 'older', skin: '#d8a077', hair: '#a9a59d', style: 'mop', beard: 0.85, beardKind: 'full', face: 'long',
    nose: 'big', eyes: 'droop', brows: 'bushy', topColor: '#5a5446', under: '#8a5a44', bottomColor: '#4a4438', shoe: 'boot',
    body: { shoulders: 0.182, limb: 0.95 }, lively: 0.6
  },
  'Curtis': {
    fem: 0, age: 'older', skin: '#553224', hair: '#4a4442', style: 'afro', volume: 0.84, beard: 0.85, beardKind: 'full',
    face: 'long', nose: 'broad', eyes: 'wide', brows: 'thick', topColor: '#4c4a40', under: '#7a6a52', shoe: 'boot', lively: 1
  },
  'Teo': {
    fem: 0, age: 'older', skin: '#a56e48', hair: gray, style: 'short', beard: 0.8, beardKind: 'mustache', face: 'square',
    nose: 'broad', eyes: 'soft', brows: 'thick', top: 'shirt', topColor: '#6d8296', pattern: 'denim', hatColor: '#6a4a34',
    bottomColor: '#5a5042', shoe: 'boot', body: { belly: 0.45 }, lively: 0.3
  },
  'Man with a lunch bag': {
    fem: 0, skin: '#74462f', hair: black, style: 'locs', face: 'oval', nose: 'broad', eyes: 'soft', mouth: 'full',
    topColor: '#6a5a42', lively: 0.4
  },
  'Boy with a phone': {
    fem: 0, age: 'teen', skin: '#ebbd9b', hair: '#8a5a34', style: 'mop', face: 'oval', nose: 'snub', eyes: 'narrow',
    top: 'hoodie', topColor: '#5a4a72', h: 0.96, lively: 0.7
  },
  'Saoirse': {
    fem: 1, age: 'teen', skin: '#f4d0b7', hair: '#a8482a', style: 'long', freckles: true, face: 'heart', nose: 'button',
    eyes: 'round', mouth: 'small', top: 'sweater', topColor: '#4f6a7a', bottom: 'slim', bottomColor: '#2f3a52',
    bottomPattern: 'denim', shoe: 'sneaker', lively: 0.6
  },
  'Nurse off shift': {
    fem: 1, skin: '#d8a077', hair: '#5a3b2a', style: 'bun', face: 'long', nose: 'straight', eyes: 'hooded', mouth: 'plain',
    lively: 0.3
  },
  'Man from the truck': {
    fem: 0, skin: '#ebbd9b', hair: '#6a3f28', style: 'short', beard: 0.85, beardKind: 'full', face: 'square', nose: 'big',
    eyes: 'narrow', brows: 'heavy', top: 'shirt', topColor: '#5a6a72', pattern: 'plaid:#2a2f36,#a84a3a', sleeves: 'roll',
    body: { shoulders: 0.208, belly: 0.7, limb: 1.3, neckW: 0.074 }, lively: 1
  },
  'Woman with a squeegee': {
    fem: 1, age: 'older', skin: '#99623f', hair: '#3a2c28', style: 'wavy', face: 'round', nose: 'broad', eyes: 'wide',
    mouth: 'wide', topColor: '#d8c8a8', under: '#c2663a', hatColor: '#c9a03a', shoe: 'sneaker', lively: 0.95
  },
  'The man': {
    fem: 0, skin: '#ebbd9b', hair: '#2a1c17', style: 'swept', face: 'long', nose: 'hook', eyes: 'narrow', brows: 'heavy',
    mouth: 'thin', topColor: '#2f3238', under: '#6a6f78', lively: 0.15
  },
  'The woman': {
    fem: 1, skin: '#ebbd9b', hair: '#5a3b2a', style: 'long', face: 'heart', nose: 'fine', eyes: 'soft', brows: 'sad',
    mouth: 'small', topColor: '#8a6a5c', body: { shoulders: 0.15, stoop: 0.14 }, lively: 0.2
  },
  'A man standing too close': {
    fem: 0, skin: '#f0c8ac', hair: '#5a4a3c', style: 'buzz', beard: 0.35, face: 'square', nose: 'straight', eyes: 'narrow',
    brows: 'heavy', mouth: 'thin', topColor: '#3a3f38', body: { shoulders: 0.2, neckW: 0.07, chest: 1.1 }, lively: 0.35
  },
  'Amina': {
    fem: 1, skin: '#6a4230', hair: black, style: 'short', hat: 'hijab', hatColor: '#8c3f56', face: 'oval', nose: 'straight',
    eyes: 'wide', brows: 'soft', mouth: 'full', lips: '#7c3a3c', top: 'dress', topColor: '#4a4a62', sleeves: 'long',
    neckline: 'crew', bottom: 'wide', bottomColor: '#3a3a4c', shoe: 'flat', lively: 0.3
  },
  'Mr. Varga': {
    fem: 0, age: 'old', skin: '#ebbd9b', hair: '#cfcac1', style: 'bald', beard: 0.85, beardKind: 'mustache', face: 'pear',
    nose: 'big', eyes: 'hooded', brows: 'bushy', topColor: '#d8cfbd', under: '#5a5140', glasses: undefined,
    body: { belly: 0.9, limb: 1.1 }, lively: 0.7
  },
  'Mr. Coyle': {
    fem: 0, age: 'older', skin: '#ebbd9b', hair: gray, style: 'buzz', beard: 0.35, face: 'long', nose: 'hook', eyes: 'droop',
    brows: 'bushy', mouth: 'thin', hat: 'police', body: { limb: 0.92, belly: 0.3 }, lively: 0.15
  },
  'Mr. Dunleavy': {
    fem: 0, skin: '#ebbd9b', hair: '#6a4530', style: 'short', beard: 0.4, face: 'pear', nose: 'big', eyes: 'round',
    brows: 'thick', topColor: '#6a5a3e', hatColor: '#3a4a5c', shoe: 'boot', shoes: '#8a6238',
    body: { shoulders: 0.206, belly: 0.8, limb: 1.25 }, lively: 0.7
  },
  'Ms. Varley': {
    fem: 1, skin: '#ebbd9b', hair: '#5a3426', style: 'bob', face: 'diamond', nose: 'hook', eyes: 'narrow', brows: 'arched',
    mouth: 'thin', topColor: '#7a4a4a', glasses: '#2f2a2a', frames: 'square', lively: 0.8
  },
  'A man in a hurry': {
    fem: 0, skin: '#ebbd9b', hair: '#4a3a30', style: 'part', face: 'long', nose: 'straight', eyes: 'narrow', brows: 'heavy',
    mouth: 'thin', topColor: '#3c4452', neckline: 'collar', lively: 0.9
  },
  'A shopper': {
    fem: 1, age: 'old', skin: '#f0c8ac', hair: '#d9d4ca', style: 'updo', face: 'long', nose: 'hook', eyes: 'narrow',
    brows: 'thin', mouth: 'thin', glasses: '#6a4a5a', frames: 'cat', top: 'coat', topColor: '#7a6a7c', lively: 0.3
  },
  // hospital and school
  'Dr. Amsel': {
    fem: 1, age: 'older', skin: '#ebbd9b', hair: '#b0a79c', style: 'bob', volume: 0.6, face: 'oval', nose: 'straight',
    eyes: 'soft', brows: 'soft', mouth: 'plain', glasses: '#4a5560', frames: 'round', top: 'coat', topColor: '#f0efea',
    under: '#7fa0b8', bottomColor: '#46505c', extra: ['stethoscope'], shoe: 'loafer', lively: 0.35
  },
  'Joy': {
    fem: 1, skin: '#c08558', hair: '#1f1819', style: 'curlylong', volume: 0.62, face: 'round', nose: 'button', eyes: 'wide',
    mouth: 'wide', topColor: '#5b9c9a', bottomColor: '#5b9c9a', lively: 0.8
  },
  'Ms. Varela': {
    fem: 1, age: 'older', skin: '#a56e48', hair: '#2c2224', style: 'bun', face: 'round', nose: 'ball', eyes: 'soft',
    mouth: 'bow', top: 'cardigan', topColor: '#6f8fa3', under: '#dfeaf0', bottom: 'pants', bottomColor: '#4d5a66', lively: 0.6
  },
  'June': {
    fem: 1, age: 'older', skin: '#f0c8ac', hair: gray, style: 'short', volume: 0.6, face: 'diamond', nose: 'fine', eyes: 'droop',
    brows: 'thin', lips: '#c0272d', top: 'tee', topColor: '#b9d0d8', pattern: 'dots:#8fb0bc',
    body: { limb: 0.8, shoulders: 0.148, belly: 0 }, lively: 0.4
  },
  'Mẹ': {
    fem: 1, h: 0.94, skin: '#e2b68e', hair: '#1d1718', style: 'bun', face: 'oval', nose: 'button', eyes: 'soft', brows: 'soft',
    mouth: 'small', top: 'cardigan', topColor: '#a07a8a', under: '#f0e6d8', bottom: 'pants', bottomColor: '#3a3a44', lively: 0.2
  },
  'Ms. Okafor': {
    fem: 1, skin: '#553224', hair: '#1a1414', style: 'topknot', face: 'oval', nose: 'broad', eyes: 'cat', brows: 'arched',
    mouth: 'full', lips: '#7c2f38', earrings: 'hoops', accent: '#e2ae45', glasses: '#3a2430', frames: 'round',
    topColor: '#b07a34', under: '#f0e4cc', bottomColor: '#3a3440', lively: 0.45
  },
  // more friends and family
  'Jamie': {
    skin: '#a56e48', hair: '#2b1c17', face: 'oval', nose: 'straight', eyes: 'soft', brows: 'soft', mouth: 'wide',
    topColor: '#a8693f', lively: 0.6
  },
  'Ivy': {
    fem: 0.7, age: 'kid', h: 1.05, skin: '#b07a52', hair: '#3a2419', style: 'long', face: 'oval', nose: 'straight',
    eyes: 'almond', brows: 'straight', topColor: '#8a6a9a', pattern: 'dots:#e8dff0', bottomColor: '#3f4a5e',
    bottomPattern: 'denim', lively: 0.35
  },
  'Nora': {
    fem: 0.7, age: 'kid', h: 1, skin: '#e2b68e', hair: '#1d1718', style: 'pigtails', face: 'heart', nose: 'button', eyes: 'soft',
    topColor: '#d0607a', bottom: 'slim', bottomColor: '#3a3a4c', shoes: '#f1eee6', lively: 0.8
  },
  'Ainsley': {
    fem: 0.7, age: 'kid', h: 1.05, skin: '#f4d0b7', hair: '#b5532c', style: 'pony', freckles: true, face: 'heart', nose: 'snub',
    eyes: 'narrow', brows: 'arched', top: 'cardigan', topColor: '#d98aa6', under: '#f7ecec', bottom: 'slim',
    bottomColor: '#e6e2dc', shoes: '#f4f0ea', accent: '#d9486a', lively: 0.6
  },
  'Brooke': {
    fem: 1, skin: '#f0c8ac', hair: '#e0bd7a', style: 'wavy', volume: 1.3, face: 'heart', nose: 'fine', eyes: 'cat',
    brows: 'arched', mouth: 'wide', lips: '#c4606a', earrings: 'studs', top: 'vest', topColor: '#f0ebe4', under: '#a7b8a4',
    bottom: 'slim', bottomColor: '#e9e5de', shoe: 'sneaker', shoes: '#f4f1ea', lively: 0.9
  },
  'Pilar': {
    fem: 1, skin: '#c08558', hair: '#1f1716', style: 'long', face: 'oval', nose: 'straight', eyes: 'wide', brows: 'thick',
    mouth: 'full', lips: '#a8383e', earrings: 'pearls', accent: '#f4eee2', top: 'dress', topColor: '#f3efe6',
    necklace: '#f4eee2', bottom: 'tights', bottomColor: '#d8c0a8', shoe: 'flat', shoes: '#efe8dc', trimColor: '#d9cfc0',
    lively: 0.6
  },
  'Barb': {
    fem: 1, age: 'older', skin: '#e0a880', hair: '#8d857c', style: 'bun', face: 'diamond', nose: 'fine', eyes: 'droop',
    brows: 'sad', mouth: 'small', top: 'cardigan', topColor: '#6a7a8c', under: '#e6dccb', lively: 0.3
  },
  'Jo': {
    fem: 1, skin: '#c98d62', hair: '#3b2720', style: 'short', volume: 0.7, face: 'square', nose: 'straight', eyes: 'narrow',
    brows: 'straight', mouth: 'thin', top: 'tee', topColor: '#5c6450', bottom: 'pants', bottomColor: '#4a4f56',
    bottomPattern: 'denim', shoe: 'boot', body: { shoulders: 0.178, stoop: -0.03, slope: 0.2, limb: 0.98 }, lively: 0.1
  },
  'Jess': {
    fem: 1, skin: '#ebbd9b', hair: '#8a5230', style: 'long', face: 'round', nose: 'button', eyes: 'wide', mouth: 'wide',
    lips: '#c0484c', topColor: '#c9793f', lively: 1
  },
  'Marisa': {
    fem: 1, skin: '#ebbd9b', hair: '#5a3424', style: 'long', volume: 1.3, face: 'long', nose: 'long', eyes: 'wide',
    brows: 'arched', mouth: 'wide', lips: '#b04a48', earrings: 'hoops', accent: '#d9b25a', top: 'sweater', neckline: 'vee',
    topColor: '#b58a3a', lively: 0.95
  },
  /** Always in that red cap. */
  'Joel': {
    fem: 0, skin: '#ebbd9b', hair: '#4a3024', style: 'short', beard: 0.75, beardKind: 'short', face: 'square', nose: 'straight',
    eyes: 'soft', brows: 'thick', mouth: 'wide', hatColor: '#cf2a22', top: 'shirt', topColor: '#7d8a94',
    pattern: 'check:#3f4c5a', body: { shoulders: 0.194, belly: 0.3 }, lively: 0.6
  },
  'Somebody else': {
    fem: 1, skin: '#f4d0b7', hair: '#a5392a', style: 'short', volume: 0.9, face: 'heart', nose: 'fine', eyes: 'cat',
    mouth: 'bow', lips: '#a8323a', earrings: 'hoops', accent: '#d9b25a', top: 'dress', topColor: '#2f4a4a', bottom: 'tights',
    bottomColor: '#2a2a30', shoe: 'flat', lively: 0.8
  },
  'Her dad': {
    fem: 0, skin: '#f4d0b7', hair: '#a8482a', style: 'short', beard: 0.75, beardKind: 'short', freckles: true, face: 'long',
    nose: 'straight', eyes: 'round', brows: 'thick', topColor: '#4a5a48', lively: 0.7
  },
  "Wendell's grandma": {
    fem: 1, age: 'old', skin: '#8a5636', hair: '#d9d4ca', style: 'afro', volume: 0.78, face: 'round', nose: 'broad',
    eyes: 'droop', brows: 'thin', mouth: 'full', glasses: '#6a4a3a', frames: 'round', earrings: 'pearls', accent: '#f1e8d8',
    top: 'coat', topColor: '#6a4a72', lively: 0.6
  },
  "Owen's dad": {
    fem: 0, skin: '#d8a077', hair: '#2c201c', style: 'part', beard: 0.35, face: 'round', nose: 'ball', eyes: 'soft',
    brows: 'sad', topColor: '#5a5f52', lively: 0.4
  },
  'Cal?': {
    fem: 0.1, age: 'teen', style: 'mop', face: 'long', nose: 'long', eyes: 'hooded', brows: 'straight', top: 'hoodie',
    topColor: '#6a7078', lively: 0.2
  },
  'Kayla': {
    fem: 1, age: 'teen', skin: '#ebbd9b', hair: '#c79a5a', style: 'long', face: 'heart', nose: 'snub', eyes: 'cat', mouth: 'bow',
    lips: '#c4606a', top: 'hoodie', topColor: '#d58a9a', bottom: 'slim', bottomColor: '#2f3440', lively: 0.9
  },
  // more work, shops and strangers
  'Livia': {
    fem: 1, skin: '#c98d62', hair: '#3b2418', style: 'wavy', volume: 1.2, face: 'diamond', nose: 'straight', eyes: 'almond',
    brows: 'thick', mouth: 'full', lips: '#a84a44', top: 'shirt', topColor: '#3f7a6a', tuck: true, belt: '#4a3226', lively: 0.85
  },
  'Luz': {
    fem: 1, skin: '#c08558', hair: '#1f1716', style: 'curlylong', volume: 0.7, face: 'round', nose: 'button', eyes: 'round',
    mouth: 'small', topColor: '#d0a040', body: { shoulders: 0.148 }, lively: 0.5
  },
  'Noemi': {
    fem: 1, skin: '#c98d62', hair: '#241a18', style: 'pony', face: 'oval', nose: 'straight', eyes: 'wide', mouth: 'wide',
    top: 'shirt', topColor: '#e4e0d8', bottom: 'pants', bottomColor: '#2a2c34', lively: 0.75
  },
  'Denise': {
    fem: 1, age: 'older', skin: '#ebbd9b', hair: '#a9a59d', style: 'bob', volume: 0.8, face: 'square', nose: 'ball',
    eyes: 'droop', brows: 'soft', mouth: 'wide', glasses: '#4a6a7a', frames: 'round', topColor: '#d9c9a8', under: '#6a7f5a',
    body: { belly: 0.45 }, lively: 0.6
  },
  'Peg': {
    fem: 1, age: 'old', skin: '#f0c8ac', hair: '#e6e0d4', style: 'bouffant', volume: 0.7, face: 'round', nose: 'snub',
    eyes: 'round', brows: 'high', mouth: 'wide', lips: '#c4505a', glasses: '#b0404a', frames: 'cat', necklace: '#c9584a',
    top: 'cardigan', topColor: '#c98a4a', lively: 0.9
  },
  'Yvonne': {
    fem: 1, age: 'older', skin: '#74462f', hair: '#6f6864', style: 'bob', volume: 0.7, face: 'long', nose: 'broad',
    eyes: 'hooded', brows: 'arched', mouth: 'full', lips: '#7f343c', glasses: '#2f2a34', frames: 'square', earrings: 'studs',
    top: 'cardigan', topColor: '#4a5a7a', under: '#e8e2d6', lively: 0.2
  },
  'Greg': {
    fem: 0, skin: '#ebbd9b', hair: '#6a4530', style: 'part', volume: 0.6, face: 'long', nose: 'long', eyes: 'round',
    brows: 'high', frames: 'round', top: 'sweater', topColor: '#5a7a8a', lively: 0.7
  },
  'Neil': {
    fem: 0, skin: '#ebbd9b', hair: '#5a3b2a', style: 'quiff', volume: 0.8, face: 'round', nose: 'snub', eyes: 'wide',
    brows: 'high', mouth: 'wide', frames: 'square', top: 'shirt', topColor: '#9ab0c4', pattern: 'check:#6f8aa3',
    extra: ['lanyard'], lively: 0.95
  },
  'Doug': {
    fem: 0, age: 'older', skin: '#ebbd9b', hair: gray, style: 'swept', face: 'pear', nose: 'big', eyes: 'narrow', brows: 'bushy',
    mouth: 'wide', topColor: '#6d7580', tie: '#3f6a8a', body: { belly: 0.8, shoulders: 0.2 }, lively: 0.9
  },
  'Pete': {
    fem: 0, age: 'older', skin: '#f0c8ac', hair: '#7a6a58', style: 'part', volume: 0.7, face: 'round', nose: 'ball',
    eyes: 'round', mouth: 'wide', topColor: '#5a4a3c', tie: '#c98a2f', body: { belly: 0.9 }, lively: 1
  },
  'Mr. Ellis': {
    fem: 0, age: 'older', skin: '#74462f', hair: '#b0aaa2', style: 'buzz', beard: 0.8, beardKind: 'mustache', face: 'long',
    nose: 'broad', eyes: 'hooded', brows: 'bushy', mouth: 'full', topColor: '#e4dfd2', under: '#4a4e58', tie: '#6a3a34',
    body: { stoop: 0.02 }, lively: 0.15
  },
  'Man from the birthday table': {
    fem: 0, skin: '#ebbd9b', hair: '#3f3028', style: 'swept', face: 'square', nose: 'hook', eyes: 'wide', topColor: '#3a4a5a',
    tie: '#8a3a4a', lively: 0.9
  },
  'Man from the phone store': {
    fem: 0, skin: '#c08558', hair: '#1f1716', style: 'quiff', face: 'oval', nose: 'straight', eyes: 'wide', topColor: '#e0ddd4',
    under: '#3a7a8a', lively: 1
  },
  'Woman with glasses': {
    fem: 1, skin: '#f0c8ac', hair: '#c9a56a', style: 'bob', face: 'oval', nose: 'long', eyes: 'round', frames: 'round',
    top: 'shirt', topColor: '#7a5a8a'
  },
  'Woman from the car': {
    fem: 1, skin: '#ebbd9b', hair: '#d0ac6a', style: 'pony', face: 'diamond', nose: 'straight', eyes: 'round', top: 'sweater',
    topColor: '#7a8a94', lively: 0.9
  },
  'Woman from the next car': {
    fem: 1, age: 'older', skin: '#f0c8ac', hair: '#a5744a', style: 'wavy', face: 'square', nose: 'ball', eyes: 'narrow',
    mouth: 'wide', topColor: '#6f86a0', under: '#4a5a40', hatColor: '#3f6a5a', lively: 0.9
  },
  'A woman on the bench': {
    fem: 1, skin: '#d8a077', hair: '#5a3b2a', style: 'bun', face: 'oval', nose: 'fine', eyes: 'soft', brows: 'sad',
    mouth: 'small', top: 'cardigan', topColor: '#8a9aa8', lively: 0.2
  },
  'The woman ahead of you': {
    fem: 1, age: 'older', skin: '#ebbd9b', hair: '#7a5a44', style: 'bun', face: 'long', nose: 'fine', eyes: 'round',
    brows: 'high', mouth: 'thin', top: 'coat', topColor: '#7f8a6c', lively: 0.7
  },
  'Russ': {
    fem: 0, skin: '#ebbd9b', hair: '#5a4030', style: 'short', beard: 0.85, beardKind: 'full', face: 'pear', nose: 'big',
    eyes: 'droop', brows: 'bushy', body: { belly: 1, shoulders: 0.206, limb: 1.3 }, lively: 0.1
  },
  'Deputy Kline': {
    fem: 0, skin: '#ebbd9b', hair: '#6a5340', style: 'buzz', beard: 0.8, beardKind: 'mustache', face: 'pear', nose: 'big',
    eyes: 'hooded', brows: 'straight', mouth: 'thin', topColor: '#a08a62', bottomColor: '#4a4234', body: { belly: 0.6 },
    lively: 0.1
  },
  'Man from the bank': {
    fem: 0, age: 'older', skin: '#74462f', hair: '#8a8580', style: 'buzz', face: 'square', nose: 'broad', eyes: 'soft',
    brows: 'thick', topColor: '#3f4c5e', hat: 'police', lively: 0.2
  },
  'Dr. Lund': {
    fem: 0, skin: '#f0c8ac', hair: '#b98a4a', style: 'part', volume: 0.7, face: 'long', nose: 'long', eyes: 'narrow',
    brows: 'straight', mouth: 'thin', frames: 'square', top: 'coat', topColor: '#f0efea', under: '#9ab0c4',
    extra: ['stethoscope'], lively: 0.5
  },
  'Dr. Lee': {
    fem: 1, skin: '#eec39c', hair: black, style: 'bun', face: 'oval', nose: 'button', eyes: 'soft', brows: 'soft',
    mouth: 'small', topColor: '#6a9a80', bottomColor: '#6a9a80', glasses: undefined, lively: 0.35
  },
  'Bri': {
    fem: 1, skin: '#ebbd9b', hair: '#8a5a34', style: 'bun', face: 'heart', nose: 'snub', eyes: 'hooded', mouth: 'bow',
    topColor: '#a06a8a', bottomColor: '#a06a8a', lively: 0.4
  },
  // the police
  'Officer Brandt': {
    fem: 0, skin: '#f0c8ac', hair: '#8a6a44', style: 'buzz', face: 'square', nose: 'straight', eyes: 'narrow', brows: 'heavy',
    mouth: 'thin', body: { shoulders: 0.2, chest: 1.1 }, lively: 0.1
  },
  'Officer Reyes': {
    fem: 0, skin: '#a56e48', hair: '#1f1716', style: 'short', beard: 0.8, beardKind: 'mustache', face: 'round', nose: 'broad',
    eyes: 'droop', brows: 'thick', body: { belly: 0.35 }, lively: 0.35
  },
  // dates (she or he, like Remy)
  'Sasha': {
    skin: '#c08558', hair: '#2a1a17', face: 'oval', nose: 'straight', eyes: 'almond', mouth: 'wide', topColor: '#3f7a72',
    lively: 0.8
  },
  'Quinn': {
    skin: '#ebbd9b', hair: '#7a4a30', face: 'heart', nose: 'snub', eyes: 'soft', mouth: 'bow', freckles: true, top: 'sweater',
    topColor: '#7f5a7a', lively: 0.6
  },
};

// ---------- everybody else ----------
const pick = <T>(r: () => number, l: T[]) => l[Math.floor(r() * l.length)];

/** A person out of a name: the same name is always the same person. */
function anybody(name: string, fem: boolean): Look {
  const r = rng(hash(name)), skin = SKINS[Math.floor(r() * 6)];
  const dark = SKINS.indexOf(skin) > 3;
  const hair = HAIRS[Math.floor(r() * (dark ? 2 : 6))];
  return {
    skin,
    hair,
    age: 'adult',
    fem: fem ? 1 : 0,
    style:
      fem
        ? pick(
          r,
          dark ? ['braids', 'afro', 'curlylong', 'bun', 'topknot'] : ['wavy', 'bob', 'long', 'pony', 'curlylong', 'bun', 'blunt']
        )
        : pick(r, dark ? ['buzz', 'afro', 'locs', 'buzz'] : ['short', 'part', 'mop', 'curly', 'buzz', 'quiff', 'swept']),
    beard: !fem && r() > 0.6 ? pick(r, [0.4, 0.4, 0.7]) : 0,
    face: pick(
      r,
      fem ? ['oval', 'round', 'heart', 'diamond', 'long', 'oval'] : ['oval', 'square', 'long', 'pear', 'round', 'diamond']
    ),
    nose:
      dark
        ? pick(r, ['broad', 'broad', 'ball', 'straight'])
        : pick(
          r,
          fem ? ['straight', 'button', 'snub', 'fine', 'long', 'ball'] : ['straight', 'ball', 'long', 'hook', 'big', 'snub']
        ),
    eyes: pick(r, ['almond', 'round', 'wide', 'narrow', 'hooded', 'droop', 'soft', 'cat']),
    brows: pick(r, fem ? ['soft', 'arched', 'thin', 'straight', 'high'] : ['soft', 'straight', 'thick', 'heavy', 'sad']),
    mouth: dark ? pick(r, ['full', 'full', 'wide']) : pick(r, ['plain', 'wide', 'thin', 'small', 'bow']),
    h: 0.95 + r() * 0.11,
    build: 0.94 + r() * 0.18,
    own: { ear: { size: 0.9 + r() * 0.3, out: 0.2 + r() * 0.6 } },
    top: pick(r, ['shirt', 'sweater', 'tee', 'polo', 'cardigan']),
    topColor: pick(r, ['#6f8a78', '#9a5a48', '#5d7391', '#8d7a4f', '#75607e', '#4f7f86', '#a8763f']),
    under: pick(r, ['#e9e2d4', '#7f8a94', '#46525f', '#8a5a4a', '#c9b48a', '#5a6a5c', '#d8dde0']),
    bottom: 'pants',
    bottomColor: pick(r, ['#3a4150', '#4d4438', '#2f3236']),
    shoes: '#3b2e28',
    lively: 0.3 + r() * 0.6
  };
}

const CLOTHES = new Set(['suit', 'coat', 'hoodie', 'uniform', 'scrubs', 'robe', 'vest', 'dress', 'home']);

/** What somebody wears because of what they do. */
const JOBS: Record<string, Partial<Look>> = {
  officer: {
    top: 'uniform', topColor: '#2a3650', bottomColor: '#1f2738', shoes: '#141416', shoe: 'boot', hat: 'police',
    hatColor: '#1f2940'
  },
  guard: { top: 'uniform', topColor: '#6b7480', bottomColor: '#2d3138', shoes: '#17171a', shoe: 'boot', hatColor: '#3a424c' },
  nurse: { top: 'scrubs', topColor: '#5b9c9a', bottomColor: '#5b9c9a', shoes: '#eceae4', shoe: 'sneaker' },
  doctor: { top: 'coat', topColor: '#f0efea', under: '#7fa0b8', glasses: '#333333', extra: ['stethoscope'], shoe: 'loafer' },
  teacher: { top: 'cardigan', topColor: '#a8763f', skin: '#6b4230', hair: '#1a1414', style: 'afro' },
  clerk: { top: 'polo', topColor: '#c2593f', extra: ['lanyard'], shoe: 'sneaker' },
  barkeep: { top: 'shirt', topColor: '#33363c', extra: ['apron'], sleeves: 'roll' },
  landlord: { top: 'vest', topColor: '#d8cfbd', under: '#5a5140', age: 'older', build: 1.1 },
  teen: { age: 'teen', top: 'tee', shoe: 'sneaker' },
  kid: { age: 'kid', top: 'tee', topColor: '#d9694a', shoe: 'sneaker' },
  customer: { top: 'coat' }
};

export function lookFor(c: CastLine, p: Player): Look {
  const R = regulars(p), tags = c.look || [], me = R.avatar, name = c.as || c.id;
  const own = R[c.id];

  if (own) return retag({ ...own, seed: c.id }, tags, me);

  const fem = isFem(c.id, p, tags, c.as), known = PEOPLE[c.as || ''];
  const { mine, dress, ...hand } = known || {};
  let L: Look = { ...anybody(name + c.id, fem), ...JOBS[c.id], seed: name };

  if (c.id === 'date')
    Object.assign(L, {
      skin: SKINS[2],
      hair: '#2a1a17',
      style:
        name === 'Quinn' ? (fem ? 'wavy' : 'quiff') : name === 'Jamie' ? (fem ? 'long' : 'short') : fem ? 'curlylong' : 'curly',
      // dressed up a little: she put on make-up, he has the kind of stubble that takes work
      beard: fem ? 0 : 0.35,
      lips: fem ? '#a84a48' : undefined,
      makeup: fem ? 0.6 : 0,
      top: 'shirt',
      topColor: '#3f7a72',
      fem: fem ? 1 : 0
    });

  L = retag(L, tags, me);

  if (tags.some(t => CLOTHES.has(t)) && !tags.includes(hand.top || '')) {
    // The script says what they're wearing here
    delete hand.top;
    delete hand.pattern;
    delete hand.overWrists;
    if (tags.includes('dress')) {
      delete hand.bottom;
      delete hand.shoe;
    }

    if (tags.includes('suit') && c.id === 'date') {
      delete hand.topColor;
      L.topColor = '#33404f';
      L.under = '#e9e4da';
      L.bottomColor = '#2c3542';
    }
  }

  Object.assign(L, hand);
  if (dress && tags.includes('dress')) {
    L.topColor = dress;
    L.tuck = false;
  }
  if (c.id === 'date') L.fem = fem ? 1 : 0;
  if (tags.includes('she')) L.fem = 1;
  if (tags.includes('he')) L.fem = Math.min(L.fem, 0.2);

  if (mine || tags.includes('me')) mineToo(L, me, R.remy.skin, tags.includes('me'));
  return settle(L);
}

/** A child of the player's has their coloring. `same`: it's the player themselves, younger. */
function mineToo(L: Look, me: Look, other: string, same: boolean) {
  L.skin = same ? me.skin : mixc(me.skin, other, 0.5);
  L.hair = same ? me.hair : mixc(me.hair, '#452b20', 0.4);
  if (same) {
    L.fem = me.fem ? 0.7 : 0.2;
    L.style = me.fem ? 'bob' : 'mop';
    L.face = 'round';
    L.nose = 'button';
    L.eyes = 'round';
  }
}

/** Things that are true whatever else the words say: no beards on children and women, no gray teenagers. */
function settle(L: Look): Look {
  if (L.age === 'kid' || L.age === 'baby' || L.age === 'teen' || L.fem > 0.5) {
    L.beard = 0;
    L.beardKind = undefined;
  }
  if (L.age === 'kid' || L.age === 'baby') {
    L.lips = undefined;
    L.earrings = undefined;
  }
  return L;
}

/** The words after a name in the cast line: `man(Walter: old beard coat)`. */
function retag(L: Look, tags: string[], me: Look): Look {
  const HAIR: Record<string, string> = { gray, white, black, brown, blond: '#d9b067', red: '#a8482a' };
  const fem = L.fem > 0.5;
  const dyed = tags.find(t => HAIR[t]);
  if (dyed) L.hair = HAIR[dyed];

  for (const t of tags)
    switch (t) {
      case 'she': L.fem = L.age === 'kid' ? 0.7 : 1; break;
      case 'he': L.fem = 0; break;
      case 'old':
        L.age = 'old';
        if (!dyed) L.hair = '#d3cec5';
        if (!tags.some(x => ['long', 'short', 'bun', 'curly', 'bob', 'braids'].includes(x)))
          L.style =
            fem ? ['updo', 'bob', 'crown', 'short'][hash(L.seed || '') % 4] : ['bald', 'part', 'swept'][hash(L.seed || '') % 3];
        break;
      case 'young':
        L.age = 'adult';
        L.beard = 0;
        L.eyes ||= 'round';
        break;
      case 'little':
        L.age = 'kid';
        L.h = 0.8;
        break;
      case 'hijab':
        L.hat = 'hijab';
        L.hatColor = '#a15a68';
        L.fem = 1;
        break;
      case 'cap':
        L.hat = 'cap';
        L.hatColor = '#8c3d33';
        break;
      case 'beard':
        L.beard = 0.85;
        L.beardKind = 'full';
        break;
      case 'glasses': L.glasses = '#2f2a2a'; break;
      case 'bald': L.style = 'bald'; break;
      case 'suit':
        L.topColor = L.topColor === '#f0efea' ? '#3c4456' : mixc(L.topColor, '#2c3242', 0.65);
        L.top = 'suit';
        break;
      case 'coat':
        if (L.top !== 'coat' || L.topColor !== '#f0efea') L.topColor = mixc(L.topColor, '#4a4238', 0.5);
        L.top = 'coat';
        break;
      case 'hoodie':
      case 'uniform':
      case 'dress':
        L.top = t;
        if (t === 'dress') {
          L.bottom = 'tights';
          L.shoe = 'flat';
        }
        break;
      case 'apron': L.extra = [...(L.extra || []), 'apron']; break;
      case 'scrubs':
        L.top = 'scrubs';
        L.topColor = L.bottomColor = '#5f93ad';
        break;
      case 'robe':
        L.top = 'robe';
        L.topColor = '#8c7aa0';
        L.shoe = 'slipper';
        break;
      case 'vest':
        if (L.top !== 'vest') {
          L.top = 'vest';
          L.under = '#5a4636';
        }
        break;
      case 'home':
        L.top = 'tee';
        L.topColor = '#8a9a8f';
        L.bottom = 'sweat';
        L.bottomColor = '#5d6470';
        L.shoe = 'slipper';
        L.shoes = '#7a6a5c';
        break;
      case 'long': L.style = fem ? 'long' : 'mop'; break;
      case 'bob':
      case 'braids':
      case 'wavy':
      case 'pigtails':
      case 'pony':
      case 'curlylong':
      case 'bun':
      case 'short': L.style = t; break;
      case 'curly': L.style = fem ? 'curlylong' : 'curly'; break;
      case 'dark': L.skin = SKINS[5]; break;
      case 'tan': L.skin = SKINS[3]; break;
      case 'light': L.skin = SKINS[0]; break;
      case 'heavy': L.build = 1.2; break;
      case 'thin': L.build = 0.88; break;
      case 'wheelchair': L.extra = [...(L.extra || []), 'wheelchair']; break;
      case 'me': mineToo(L, me, me.skin, true); break;
    }

  return settle(L);
}

export const PLAYING_LOOK = (id: string) => id;
