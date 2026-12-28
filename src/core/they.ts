/** The scripts are written for a partner who's "he" or "she", with tokens: "{He} looks at you." If the player's partner goes by "they", the verb has to change as well: "They look at you."
 *  This finds the verbs that belong to the token and puts them right. scripts/they.mjs prints every sentence that changes, to read through. */

/** Which of the two recorded partners somebody looks and sounds like. A partner who goes by "they" picks one. */
export const partnerLook = (p: { pron: string; plook?: string }): 'she' | 'he' => ((p.pron === 'they' ? p.plook || 'she' : p.pron) === 'he' ? 'he' : 'she');

const ODD: Record<string, string> = { is: 'are', was: 'were', has: 'have', does: 'do', isn: 'aren', wasn: 'weren', hasn: 'haven', doesn: 'don', goes: 'go', 'isn\'t': 'aren\'t', 'wasn\'t': 'weren\'t', 'hasn\'t': 'haven\'t', 'doesn\'t': 'don\'t' };
/** Words that can stand between "they" and the verb. */
const BETWEEN = /^(?:just|really|still|never|always|already|even|only|also|probably|finally|almost|actually|usually|kinda|sort|of|mostly|barely|then|both|definitely|totally|honestly|quietly|slowly|suddenly|sometimes|maybe)$/;
/** After "they've": a word that says something already happened. "He's gone quiet" is "has", and "he's quiet" is "is". */
const DONE = /^(?:been|got|gone|had|done|made|known|told|heard|said|asked|written|whispered|started|forgotten|taken|given|seen|put|kept|left|lost|had|become|come|moved|stopped|changed|worked|tried|called|sent|eaten|slept|read|met|found|felt|thought|decided|figured|learned|mentioned|packed|picked|cleaned|cooked|folded|used|wanted|liked|loved|hated|needed|noticed|pulled|turned|walked|waited|watched|cried|laughed|talked|texted|quit|set|let|hit|cut|run|grown|gotten|brought|bought|caught|held|sat|stood|spent|paid|built|broken|chosen|driven|fallen|hidden|drunk|worn|thrown|won)$/;
/** What people in these stories do. After "and", only these count as verbs: "gets their phone out and types", but not "grabs their keys and gloves". */
const DOES = new Set('says asks tells looks turns sits stands gets goes comes walks runs leaves stays puts takes gives holds picks pulls pushes opens closes shuts starts stops keeps lets makes writes types reads texts calls answers laughs smiles nods shrugs cries screams whispers yells waits watches listens thinks knows wants needs likes loves hates remembers forgets finds shows brings carries drops throws wipes washes folds lifts leans rolls rubs taps points waves hugs kisses eats drinks cooks bakes cuts sleeps wakes lies hangs unlocks locks knocks drives parks pays signs counts checks tries helps fixes breaks plays sings hums moves slides climbs kneels backs heads disappears underlines crosses scribbles sends posts deletes unpacks packs tosses pats squeezes grabs catches lands steps sighs blinks stares frowns gasps swallows shakes tears zips buttons ties does has is was presses pauses hits fills pours stirs tastes smells sets hands buzzes rings beeps falls happens works barks breathes sounds feels seems'.split(' '));
/** Endings that look like "she does it" but aren't. */
const NOT_VERBS = new Set('his hers this its yes always sometimes perhaps besides less unless across towards afterwards backwards downstairs upstairs outdoors indoors nowadays as us thus plus kids hands eyes things years days weeks months hours minutes times glasses shoes keys pants dishes papers words arms legs fingers shoulders cheeks lips tears friends parents clothes grades lists names numbers questions lots kids\' miles dollars'.split(' '));

/** "looks" -> "look", "watches" -> "watch", "cries" -> "cry". */
export function plural(verb: string, sure = false): string {
  const v = verb.toLowerCase(); if (ODD[v]) return ODD[v];
  if (!/s$/.test(v) || /(?:ss|us|is)$/.test(v) || (!sure && NOT_VERBS.has(v))) return verb;
  if (/ies$/.test(v)) return v.length > 4 ? v.slice(0, -3) + 'y' : v.slice(0, -1);
  if (/(?:ss|sh|ch|x|zz|o)es$/.test(v)) return v.slice(0, -2);
  return v.slice(0, -1);
}
const isVerb = (w: string, sure = false) => !!ODD[w.toLowerCase()] || plural(w, sure) !== w;

/** Words that start a clause of its own: "until you're done", "because it's cold". */
const CLAUSE = /^(?:when|while|because|since|if|before|after|until|till|that|which|who|what|how|where|why|so|than|like|as)$/;
const bare = (w: string) => w.replace(/^["\u201c(]+/, '').replace(/[,.?!:;"\u201d)]+$/, '').replace(/\u2019/g, '\'');
const isDoing = (words: string[], i: number) => { const w = bare(words[i]); return !!ODD[w] || (DOES.has(w) && (w !== 'hands' || /^(?:it|you|them|\{him\}|the|over|his|\{his\})$/.test(bare(words[i + 1] || '')))); };
/** The verbs that hang on to the first one: "opens the cabinet, looks at it, and shuts it again". Goes on until the sentence ends or somebody else takes over. */
function chain(rest: string): string {
  const parts = rest.split(/(\s+)/), at = parts.map((x, i) => (x.trim() ? i : -1)).filter(i => i >= 0), words = at.map(i => parts[i]);
  const joins = (i: number) => /^(?:and|but|then|or)$/.test(words[i]) || /,$/.test(words[i]);
  let quote = false, joined = false, theirs = false;
  for (let i = 0; i < words.length; i++) {
    const raw = words[i], w = bare(raw); if (/^[("]*["\u201c]/.test(raw)) quote = true;
    // What's in quotes is somebody talking. "They write NOT DENISE and underline it."
    if (quote) { if (/["\u201d][,.?!]*$/.test(raw)) { quote = false; if (/[.?!]/.test(raw.slice(-2)) && !/^[a-z]/.test(words[i + 1] || '')) break; } continue; }
    if (joined && !BETWEEN.test(w) && !joins(i)) {
      if (isDoing(words, i) && !theirs) parts[at[i]] = raw.replace(w.replace(/'/g, raw.includes('\u2019') ? '\u2019' : '\''), plural(w, true).replace(/'/g, '\u2019'));
      else { let own = false; for (let j = i; j < words.length && !(j > i && joins(j)); j++) if (isDoing(words, j) || /'(?:s|re|ll|ve|m|d)$/.test(bare(words[j])) || /^(?:you|i|we|they|she|he|it)$/i.test(bare(words[j]))) own = true; if (own) { if (/^(?:you|i|we|they)$/i.test(w)) { joined = false; continue; } break; } }
      joined = false;
    }
    if (CLAUSE.test(w)) theirs = !/^(?:you|i|we|they|you're|we're|they're|i'm|you've|you'll)$/i.test(bare(words[i + 1] || '')) && words.slice(i + 1, i + 5).some((x, k) => isDoing(words, i + 1 + k) || /'s$/.test(bare(x)));
    if (joins(i)) joined = true;
    if (/[.?!:;]$/.test(raw)) break;
  }
  return parts.join('');
}

/** `t` still has its tokens in it. */
export function theyWords(t: string): string {
  // "is he", "does he", "has he", "was he", in questions
  t = t.replace(/\b(is|was|has|does|isn['\u2019]t|wasn['\u2019]t|hasn['\u2019]t|doesn['\u2019]t)(\s+)\{he\}(?!['\u2019])/gi, (_, v: string, sp: string) => { const p = ODD[v.toLowerCase().replace('\u2019', '\'')]; return (v[0] === v[0].toUpperCase() ? p[0].toUpperCase() + p.slice(1) : p) + sp + '{THEY}'; });
  const subject = /\{([Hh])e\}(?:['\u2019](s|ll|d)\b)?/g; let m: RegExpExecArray | null;
  while ((m = subject.exec(t))) {
    const they = m[1] === 'H' ? 'They' : 'they', at = m.index, words = t.slice(at + m[0].length).split(/(\s+)/); let k = words.findIndex(x => x.trim() && !BETWEEN.test(x)), start = they, present = false;
    const first = k < 0 ? '' : words[k].replace(/[,.?!:;"\u201d]+$/, '').replace(/\u2019/g, '\'');
    if (m[2] === 's') { present = true; start += '\u2019' + (DONE.test(first) ? 've' : 're'); }
    else if (m[2]) start += '\u2019' + m[2];
    // Right after "they" it can only be a verb, also when it looks like something else: "hands", "grades".
    else if (k >= 0 && isVerb(first, true)) { present = true; words[k] = words[k].replace(first.replace(/'/g, words[k].includes('\u2019') ? '\u2019' : '\''), plural(first, true).replace(/'/g, '\u2019')); }
    let rest = words.join(''); if (present) rest = chain(rest);
    t = t.slice(0, at) + start + rest; subject.lastIndex = at + start.length;
  }
  return t.replace(/\{(\w+)\}/g, (all, k) => ({ THEY: 'they', him: 'them', his: 'their', hisp: 'theirs', himself: 'themself', husband: 'partner', He: 'They', he: 'they', Him: 'Them', His: 'Their', Himself: 'Themself' } as Record<string, string>)[k] ?? all);
}
