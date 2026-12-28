// Parser + validator for the simulations (content/scenes/*.txt). See docs/06-scene-format.md
export const HEART = ['notice','empathy','calm','candor','limits','repair','perspective','courage'];
export const MIND = ['reasoning','memory','number','language','space','speed','focus','judgment'];
export const SKILLS = [...HEART, ...MIND];
export const REGIONS = ['prefrontal','orbital','cingulate','amygdala','insula','tpj','faces','broca','auditory','hippocampus','parietal','occipital','striatum','cerebellum','motor','precuneus','brainstem'];
export const ROLES = ['partner','parent','child','sibling','friend','date','colleague','boss','citizen','self'];
export const CAST = ['remy','dot','cal','mom','dad','nico','val','gloria','ray','dev','thandi','oscar','gwen','hollis','farah','luis','bram','emiko','tunde','mirela'];
export const ENSEMBLE = ['man','woman','officer','nurse','doctor','teacher','guard','clerk','customer','landlord','date','teen','kid','barkeep','baby','avatar'];
export const LOOKS = ['hijab','old','young','little','beard','glasses','bald','cap','suit','coat','hoodie','uniform','apron','scrubs','robe','vest','home','dress','gray','black','brown','blond','red','white','long','short','curly','bun','dark','tan','light','wheelchair','heavy','thin','me','she','he'];
export const SETS = ['livingroom','kitchen','bedroom','kidroom','backyard','porch','street','carpark','car','office','meeting','bossoffice','breakroom','bar','hotelbar','restaurant','cafe','hospital','waitingroom','nursing','chapel','park','classroom','field','bus','train','platform','store','stage','hallway','empty','nursery','garage','townhall','icu'];
export const TIMES = ['morning','day','golden','dusk','evening','night'];
export const WEATHER = ['clear','rain','snow','fog'];
export const POSES = ['stand','sit','floor','ground','counter','onbed','lean','armscrossed','hips','slump','headdown','coverface','cry','hugself','shrug','point','reach','phone','text','texts','unseen','speaker','carry','shades','noshades','turnaway','turnback','kneel','lie','laugh','wave','clap','pace','drink','flinch','nod','shakehead','slam','think','cartwheel','cartwheelfail','holdbaby','write','drive','jump','hug','enter','exit','call','closer','back','sleeves','armsup','raisehand','choke','handbehind','asleep','rubeyes','holdout','leanover','between','holdwrist','footup','face','far','wet','wetsleeve','lookdown','read','coverup','sitalone','holdseat'];
export const MOODS = ['neutral','warm','happy','excited','proud','amused','playful','hopeful','relieved','calm','thoughtful','curious','confused','surprised','shocked','nervous','anxious','afraid','embarrassed','ashamed','guilty','sad','hurt','crying','grieving','numb','tired','annoyed','angry','furious','cold','contempt','disgust','suspicious','stern','sarcastic','pleading','jealous','pained','drunk','bored','flirty','smug'];
export const MOVES = ['validate','ask','reflect','stay','comfort','praise-work','praise-person','honest','fix','minimize','joke','mock','dismiss','blame','defend','apologize','own','boundary','refuse','confront','escalate','withdraw','comply','deflect','inform','act','invite','disclose','lecture','interrogate','appease','lie','wait'];
export const SOUNDS = ['doorbell','knock','door','slam','keys','creak','footsteps','phone','calling','buzz','kettle','microwave','dishes','water','sizzle','pour','clink','glass','drawer','chair','clock','alarm','smokealarm','vacuum','flush','tv','zipper','paper','bass','muffled','baby','kids','laugh','cheer','applause','crowd','cough','sneeze','heartbeat','dog','cat','siren','horn','brakes','crash','carstart','cardoor','train','thunder','fireworks','splash','whistle','camera','typing','printer','elevator','register','monitor','bell','shopbell','schoolbell','churchbell'];
export const MUSIC = ['tender','tense','hopeful','dark','light','warm','playful','uneasy','quiet','grief','after','none'];
export const HELP = ['988','ed','dv','samhsa','maternal','rainn','trevor','gambling','alz','childhelp','vets','resolve'];
export const SHOTS = ['wide','close','two','push','over','low'];
/** Things that can be put in a room ([show cake table]), and where. The models are in src/three/things.ts. */
export const THINGS = 'crib baby cake casket cages suitcase backpack coat bag shoes boxes flowers gift envelope papers laptop phone book plate dish pizza bottles beer wine coffee pills inhaler vape ball bike dog cat fishtank tv console guitar piano microphone podium crowd hospitalbed monitor wheelchair walker cane policecar brokenglass spill candle tree balloons tools printer whiteboard trophy photo mirror clock keys money receipt ring letter newspaper hat umbrella toy blanket pillow mess dishes stroller crash runner van calendar sign jar pan mug basket pie teddybear babyhat medicine bowl note openbag openbook hammer bedparts trashbag jacket foil hook clipboard twobeers drawer muddyshoes sleeper elevator wineglass mail can bareplace chart mailbox map crackers salad breadbasket tablet puzzle octopus bunkbed sugar brokenmug'.split(' ');
export const PLACES = ['table','counter','floor','left','right','back','front','wall','bed','hand','outside','sink','near']; // near NAME: on the table right in front of somebody
/** What a LOOK detail is about: something shown with [show], or one of these. `said` means somebody just said it out loud, or the narrator did. */
export const SEEN = ['face','hands','body','clothes','room','light','said','sound'];
/** What people say back when the player types something that isn't any of the options. Every main person has all of them: SPARE CAL. */
export const SPARES = ['rude','huh','nice','ask','joke','off','quiet'];
/** Ways to parent. An option can be tagged with one (^strict), and the player's own shows up as a flag (style_strict). */
export const STYLES = ['strict','easy','away','steady'];

const BANNED = [
  /breath (?:you|he|she|they) didn['’]t know/i, /something (?:shifts|shifted|softens|softened) (?:in|behind|between)/i, /hangs? in the air/i, /silence stretches/i,
  /\ba beat\b\.?$/i, /unspoken/i, /palpable/i, /testament to/i, /tapestry/i, /navigat(?:e|ing) (?:this|the|your|these)/i, /safe space/i, /hold(?:ing)? space/i,
  /I hear you(?:\.|,|$)/i, /that must be (?:so|really|very) hard/i, /valid(?:\.| feelings)/i, /delve/i, /it['’]s not about .{3,40}, it['’]s about/i, /isn['’]t just .{3,40}, it['’]s/i,
  /eyes (?:glisten|glistening|brimming)/i, /voice (?:barely )?above a whisper/i, /weight of the world/i, /elephant in the room/i, /at the end of the day/i, /toxic/i, /gaslight/i, /trauma(?:tized)? response/i,
];
// {asked}  {!asked}  {dot>=3}  {asked & dot>=3}  from another simulation: {i_hate_you:took}  and {asked~twenty years}: they said that, and those words were in it (somebody who types says it differently)
const COND = /^\{(!?[a-z_][a-z0-9_]*(?::[a-z0-9_]+)?(?:~[a-z0-9' ]+)?(?:\s*(?:>=|<=|<|>|=)\s*-?\d+)?(?:\s*&\s*!?[a-z_][a-z0-9_]*(?::[a-z0-9_]+)?(?:~[a-z0-9' ]+)?(?:\s*(?:>=|<=|<|>|=)\s*-?\d+)?)*)\}\s*/;
const TOKENS = new Set(['he','him','his','hisp','himself','He','Him','His','Himself','parent','Parent','name','husband']);

function parseCond(s) {
  return s.split('&').map(p => {
    p = p.trim(); const neg = p[0] === '!'; if (neg) p = p.slice(1);
    const m = p.match(/^([a-z_][a-z0-9_]*)\s*(>=|<=|<|>|=)\s*(-?\d+)$/);
    const w = p.match(/^([a-z_][a-z0-9_]*)~(.+)$/); if (w) return { v: w[1], has: w[2].trim(), neg };
    return m ? { v: m[1], op: m[2], n: +m[3], neg } : { v: p, neg };
  });
}
function parseEffects(s, err) {
  const out = { score: {}, bond: {}, set: [], unset: [], style: undefined };
  for (const part of s.split(/[;,]/).map(x => x.trim()).filter(Boolean)) {
    let m;
    if ((m = part.match(/^([a-z]+)\s+([0-3])$/)) && SKILLS.includes(m[1])) out.score[m[1]] = +m[2];
    else if ((m = part.match(/^([a-z]+)\s*([+-]\d+)$/))) out.bond[m[1]] = +m[2];
    else if ((m = part.match(/^\+([a-z_][a-z0-9_]*)$/))) out.set.push(m[1]);
    else if ((m = part.match(/^-([a-z_][a-z0-9_]*)$/))) out.unset.push(m[1]);
    else if ((m = part.match(/^\^([a-z]+)$/)) && STYLES.includes(m[1])) out.style = m[1];
    else err(`bad effect "${part}" (want: "empathy 2", "remy +1", "+flag", "^strict")`);
  }
  return out;
}
function parseCastList(s, err) {
  // man(Walter: old beard coat), remy, date(Sasha)
  const out = []; const re = /([a-z]+)\s*(?:\(([^)]*)\))?\s*(?:,|$)/g; let m;
  while ((m = re.exec(s)) && m[0]) {
    const c = { id: m[1] };
    if (![...CAST, ...ENSEMBLE].includes(c.id)) err(`unknown cast "${c.id}"`);
    if (m[2]) { const [as, looks] = m[2].split(':').map(x => x.trim()); c.as = as; if (looks) { c.look = looks.split(/\s+/); for (const l of c.look) if (!LOOKS.includes(l)) err(`unknown look "${l}"`); } }
    if (ENSEMBLE.includes(c.id) && !c.as && c.id !== 'baby') err(`ensemble "${c.id}" needs a name: ${c.id}(Name)`);
    out.push(c);
  }
  return out;
}

export function parseScene(src, file = '') {
  const errors = [], warnings = [];
  const lines = src.replace(/\r/g, '').split('\n');
  const meta = {}; let i = 0;
  for (; i < lines.length; i++) {
    const L = lines[i].trim();
    if (L === '---') { i++; break; }
    if (!L || L.startsWith('//')) continue;
    const m = L.match(/^([a-z]+):\s*(.*)$/); if (!m) { errors.push(`line ${i + 1}: bad header "${L.slice(0, 50)}"`); continue; }
    meta[m[1]] = m[2].trim();
  }
  const herr = e => errors.push(`header: ${e}`);
  const sc = {
    id: meta.id, title: meta.title, region: meta.region, role: meta.role, level: +meta.level, minutes: +(meta.minutes || 5),
    skills: (meta.skills || '').split(',').map(s => s.trim()).filter(Boolean),
    cast: parseCastList(meta.cast || '', herr), playing: undefined, set: undefined,
    notes: meta.notes && meta.notes.toLowerCase() !== 'none' ? meta.notes : '', logline: meta.logline, principle: meta.principle,
    takeaway: meta.takeaway, mission: meta.mission, why: meta.why, ifthen: (meta.ifthen || '').split('|').map(s => s.trim()), help: meta.help || '', before: meta.before, goal: meta.goal, beats: {}, order: [],
  };
  if (meta.whatif) { sc.whatif = meta.whatif; if (!/^In this one/.test(meta.whatif)) herr('whatif starts with "In this one,"'); }
  if (meta.story) { const [name, part] = meta.story.split('|').map(x => x.trim()); if (!name || !(+part > 0)) herr('story wants: Name | part number'); else sc.story = { name, part: +part }; }
  if (/^y/i.test(meta.quick || '')) sc.quick = true;
  if (meta.caution) sc.caution = meta.caution; for (const k of STYLES) if (meta[k]) (sc.styles ||= {})[k] = meta[k];
  if (meta.playing) { const p = parseCastList(meta.playing, herr)[0]; if (p) sc.playing = p; }
  { const [name, time = 'day', weather = 'clear'] = (meta.set || '').split(',').map(s => s.trim()); sc.set = { name, time, weather }; if (meta.prop) sc.set.prop = meta.prop;
    if (!SETS.includes(name)) herr(`unknown set "${name}"`); if (!TIMES.includes(time)) herr(`unknown time "${time}"`); if (!WEATHER.includes(weather)) herr(`unknown weather "${weather}"`); }
  for (const k of ['id','title','logline','principle','why','takeaway','mission']) if (!sc[k]) herr(`missing ${k}`);
  if (sc.why && sc.why.length > 420) herr('why is over 420 characters');
  if (!sc.before) warnings.push('header: missing before'); else if (sc.before.length > 420) herr('before is over 420 characters');
  if (!sc.goal) warnings.push('header: missing goal'); else if (!/^You/.test(sc.goal)) warnings.push('header: goal should start with "You want"');
  if (sc.styles && Object.keys(sc.styles).length !== 4) herr('strict, easy, away and steady go together: write all four or none');
  for (const h of sc.help.split(',').map(s => s.trim()).filter(Boolean)) if (!HELP.includes(h)) herr(`unknown help "${h}"`);
  if (!REGIONS.includes(sc.region)) herr(`unknown region "${sc.region}"`);
  if (!ROLES.includes(sc.role)) herr(`unknown role "${sc.role}"`);
  if (![1,2,3].includes(sc.level)) herr('level must be 1, 2 or 3');
  if (sc.level === 3 && !sc.notes) herr('level 3 needs a content note in "notes:"');
  if (sc.ifthen.length !== 2 || !sc.ifthen[1]) herr('ifthen needs "When ... | I will ..."');
  for (const s of sc.skills) if (!SKILLS.includes(s)) herr(`unknown skill "${s}"`);
  if (!sc.skills.length) herr('missing skills');
  if (file && sc.id && !file.endsWith(`${sc.id}.txt`)) herr(`id "${sc.id}" does not match file name`);

  const castIds = sc.cast.map(c => c.id);
  let beat = null, cur = null, block = null, target = null, n = 0;
  const push = step => { if (!target) { errors.push(`line ${n}: content before first "== beat"`); return; } target.push(step); };
  const endBlock = () => { cur = null; block = null; target = beat; };
  for (; i < lines.length; i++) {
    n = i + 1; let L = lines[i].trim(); if (!L || L.startsWith('//')) continue;
    const E = e => errors.push(`line ${n}: ${e}`), W = e => warnings.push(`line ${n}: ${e}`);
    let m;
    if ((m = L.match(/^==\s*([a-z0-9_]+)\s*$/))) { if (sc.beats[m[1]]) E(`duplicate beat ${m[1]}`); beat = sc.beats[m[1]] = []; sc.order.push(m[1]); cur = null; block = null; target = beat; continue; }
    if (L === '--') { endBlock(); continue; }
    let cond; while ((m = L.match(COND)) && !TOKENS.has(m[1])) { cond = (cond || []).concat(parseCond(m[1])); L = L.slice(m[0].length); }
    const add = s => push(cond ? { ...s, if: cond } : s);
    for (const t of L.matchAll(/\{([A-Za-z]+)\}/g)) if (!TOKENS.has(t[1])) E(`unknown token {${t[1]}}`);
    for (const b of BANNED) if (b.test(L)) W(`cliche: ${L.match(b)[0]}`);

    if (block && block.k === 'look' && cur && !/^[*~=#]/.test(L) && !/^->/.test(L)) endBlock(); // a LOOK detail has no reaction lines, so anything else is shared
    if (L.startsWith('GUT ')) { endBlock(); const o = L.slice(4).split('|').map(s => s.trim()).filter(Boolean); if (o.length < 3 || o.length > 5) E('GUT wants 3 to 5 options'); add({ k: 'gut', opts: o }); continue; }
    if ((m = L.match(/^\?(key)?(\d+)?(type)?\s+(.*)$/))) { endBlock(); block = { k: 'choice', prompt: m[4], opts: [] }; if (m[2]) block.timer = +m[2]; if (m[3] || m[1]) block.typed = true; if (m[1]) block.key = true; block.line = n; add(block); continue; }
    if ((m = L.match(/^LOOK(?:\s+(\d))?\s+(.*)$/))) { endBlock(); const lp = m[2].split('|').map(x => x.trim()); block = { k: 'look', prompt: lp[0], ...(lp[1] ? { go: lp[1] } : {}), pick: +(m[1] || 2), opts: [] }; block.line = n; add(block); continue; }
    if ((m = L.match(/^HOLD\s+(\d+)\s+(.*)$/))) { endBlock(); const hp = m[2].split('|').map(x => x.trim()); if (![1, 4].includes(hp.length)) E('HOLD wants a prompt, or: prompt | You stayed. | You let go. | Button to stop'); block = { k: 'hold', secs: +m[1], prompt: hp[0], ...(hp.length === 4 ? { say: hp.slice(1) } : {}), held: { steps: [] }, left: { steps: [] } }; block.line = n; add(block); continue; }
    if ((m = L.match(/^CALC\s+(.*)$/))) {
      endBlock(); const p = m[1].split('|').map(s => s.trim()); const am = (p[1] || '').match(/^(-?[\d.,]+)(?:\s*~\s*([\d.]+))?$/);
      if (!am) E('CALC wants: prompt | answer ~tolerance | unit'); const a = am ? +am[1].replace(/,/g, '') : 0;
      block = { k: 'calc', prompt: p[0], answer: a, tol: am && am[2] ? +am[2] : Math.max(Math.abs(a) * 0.01, 0.001), unit: p[2] || '', right: { steps: [] }, wrong: { steps: [] } }; block.line = n; add(block); continue;
    }
    if ((m = L.match(/^SPARE\s+([A-Z]+)$/))) { endBlock(); const who = m[1].toLowerCase(); if (!castIds.includes(who)) E(`SPARE for "${m[1]}" who is not in cast`); block = { k: 'spare', who, lines: {} }; block.line = n; add(block); continue; }
    if (block && block.k === 'spare' && (m = L.match(/^([a-z]+)\s+([a-z]+):\s*(.+)$/))) { if (!SPARES.includes(m[1])) E(`SPARE wants one of: ${SPARES.join(' ')}`); if (!MOODS.includes(m[2])) E(`unknown mood "${m[2]}"`); if (m[3].length > 120) W('a SPARE line should be short'); block.lines[m[1]] = { mood: m[2], text: m[3].trim() }; continue; }
    if (/^(held|left|right|wrong):$/.test(L)) { const k = L.slice(0, -1); if (!block || !block[k]) { E(`"${L}" outside HOLD/CALC`); continue; } cur = block[k]; target = cur.steps; continue; }
    if (L[0] === '*') {
      if (!block || !block.opts) { E('option "*" without a "?" or LOOK above it'); continue; }
      if (block.k === 'look') { m = L.match(/^\*\s+(.*?)(\s*!)?(?:\s+@([a-z]+))?$/); cur = { text: m[1].trim(), key: !!m[2], steps: [] }; if (m[3]) { if (![...THINGS, ...SEEN].includes(m[3])) E(`unknown @${m[3]}`); cur.see = m[3]; } }
      else {
        m = L.match(/^\*(!)?\s+(.*?)\s*<([a-z-]+)>\s*$/); if (!m) { E(`option needs a <move>: ${L.slice(0, 60)}`); continue; }
        cur = { text: m[2].trim(), move: m[3], steps: [], line: n }; if (m[1]) cur.silent = true; if (cond) cur.if = cond;
        if (!MOVES.includes(cur.move)) E(`unknown move <${cur.move}>`);
        if (/^["“][^"“”]*["”]$/.test(cur.text)) { cur.said = true; cur.text = cur.text.slice(1, -1); } // speech plus action keeps its quotes and shows as an action
        if (cur.text.length > 150) W(`option is ${cur.text.length} chars, keep under 150`);
      }
      block.opts.push(cur); target = cur.steps; continue;
    }
    if (L[0] === '~') { if (!cur || !cur.move) { E('"~" only inside an option'); continue; } cur.alts = (cur.alts || []).concat(L.slice(1).split('|').map(s => s.trim()).filter(Boolean)); continue; }
    if (L[0] === '=') { if (!cur) { E('"=" outside an option'); continue; } const e = parseEffects(L.slice(1), E); if (Object.keys(e.score).length) cur.score = e.score; if (Object.keys(e.bond).length) { cur.bond = e.bond; for (const b in e.bond) if (!castIds.includes(b)) E(`bond for "${b}" who is not in cast`); } if (e.set.length) cur.set = e.set; if (e.unset.length) cur.unset = e.unset; if (e.style) cur.style = e.style; continue; }
    if (L[0] === '#') { if (!cur && !(block && block.k === 'calc')) { E('"#" note outside an option'); continue; } const t = L.slice(1).trim(); const o = cur || block; o.note = o.note ? o.note + ' ' + t : t; continue; }
    if (L.startsWith('->')) { const to = L.slice(2).trim(); m = to.match(/^([a-z0-9_]+)(?:\s+(\{.*\}))?$/); if (!m) { E(`bad goto "${L}"`); continue; } let c = cond; if (m[2]) { const cm = m[2].match(COND); if (cm) c = parseCond(cm[1]); else E(`bad condition ${m[2]}`); } push(c ? { k: 'go', to: m[1], if: c } : { k: 'go', to: m[1] }); continue; }
    if (L[0] === '>') { const t = L.slice(1).trim(); if (t.length > 330) W(`narration is ${t.length} chars, keep under 330`); add({ k: 'nar', text: t }); continue; }
    if ((m = L.match(/^\((\w+)(?:\s+([A-Z]+))?(?:\s+([A-Z]+))?\)$/))) { if (!SHOTS.includes(m[1])) E(`unknown shot (${m[1]})`); add({ k: 'cam', shot: m[1], ...(m[2] ? { who: m[2].toLowerCase() } : {}) }); continue; }
    if ((m = L.match(/^\[(.+)\]$/))) {
      // words in quotes are what's written on a thing: [show note counter "BACK AT 6"]
      const says = /"([^"]+)"/.exec(m[1])?.[1].replaceAll('/', '\n');
      const w = m[1].replace(/"[^"]*"/, '').trim().split(/\s+/); const lead = w[0];
      if (lead === 'sound') { if (!SOUNDS.includes(w[1])) E(`unknown sound "${w[1]}"`); add({ k: 'sfx', id: w[1] }); }
      else if (lead === 'music') { if (!MUSIC.includes(w[1])) E(`unknown music "${w[1]}"`); add({ k: 'music', id: w[1] }); }
      else if (lead === 'light') { if (!TIMES.includes(w[1])) E(`unknown light "${w[1]}"`); add({ k: 'light', id: w[1] }); }
      else if (lead === 'car') { if (!['park', 'drive'].includes(w[1])) E(`[car park] or [car drive]`); add({ k: 'car', on: w[1] === 'drive' }); }
      else if (lead === 'weather') { if (!WEATHER.includes(w[1])) E(`unknown weather "${w[1]}"`); add({ k: 'weather', id: w[1] }); }
      else if (lead === 'set') { if (!SETS.includes(w[1])) E(`unknown set "${w[1]}"`); if (w[2] && !TIMES.includes(w[2])) E(`unknown time "${w[2]}"`); add({ k: 'set', name: w[1], time: w[2] || 'day', weather: w[3] || 'clear' }); }
      else if (lead === 'wait') add({ k: 'wait', s: +w[1] || 1 });
      else if (lead === 'show') { if (!THINGS.includes(w[1])) E(`unknown thing "${w[1]}"`); if (w[2] && !PLACES.includes(w[2])) E(`unknown place "${w[2]}"`); const who = w[3]?.toLowerCase(); if (who && !castIds.includes(who)) E(`"${w[3]}" is not in cast`); add({ k: 'show', id: w[1], ...(w[2] ? { at: w[2] } : {}), ...(who ? { who } : {}), ...(says ? { says } : {}) }); }
      else if (lead === 'hide') { if (w[1] && !THINGS.includes(w[1])) E(`unknown thing "${w[1]}"`); add({ k: 'hide', ...(w[1] ? { id: w[1] } : {}) }); }
      else if (lead === 'door') { if (!['open', 'close', 'slam'].includes(w[1])) E('[door open], [door close] or [door slam]'); add({ k: 'door', how: w[1] }); }
      else if (lead === 'remember') { if (!/^[a-z_][a-z0-9_]*$/.test(w[1] || '')) E('[remember name]'); add({ k: 'remember', id: w[1] }); }
      else { const who = lead.toLowerCase(); if (!castIds.includes(who)) E(`stage direction for "${lead}" who is not in cast`); if (!POSES.includes(w[1])) E(`unknown pose "${w[1]}"`); const other = ['between', 'holdwrist'].includes(w[1]) ? w[2]?.toLowerCase() : null; if (other !== null && !castIds.includes(other)) E(`[${lead} ${w[1]} NAME] needs somebody from the cast`); const mood = w[1] === 'face' ? w[2] : null; if (mood !== null && !MOODS.includes(mood)) E(`[${lead} face MOOD] needs one of the moods`); add({ k: 'pose', who, id: other || mood ? `${w[1]}:${other || mood}` : w[1], ...(w[1] === 'exit' && w[2] === 'slam' ? { slam: true } : {}) }); }
      continue;
    }
    if (L.startsWith('LATER:')) { add({ k: 'later', text: L.slice(6).trim() }); continue; }
    if (L.startsWith('END')) { add({ k: 'end', title: L.slice(3).replace(/^:/, '').trim() }); if (L.length < 6) E('END needs a title'); continue; }
    let to; if ((m = L.match(/^([A-Z]+) to ([A-Z]+)(\s+[a-z]+:.*)$/))) { to = m[2].toLowerCase(); if (!castIds.includes(to)) E(`"${m[2]}" is not in cast`); L = m[1] + m[3]; } // DEV to THANDI angry: said to somebody else in the room
    if ((m = L.match(/^([A-Z]+)(?:\s+([a-z]+))?:\s*(.+)$/))) {
      const who = m[1].toLowerCase(); if (who !== 'you' && !castIds.includes(who)) E(`"${m[1]}" is not in cast`);
      if (m[2] && !MOODS.includes(m[2])) E(`unknown mood "${m[2]}"`); if (!m[2] && who !== 'you') E(`${m[1]} needs a mood`);
      const t = m[3].trim(); if (t.length > 260) W(`line is ${t.length} chars, keep under 260`); if (/\{name\}/.test(t) && who !== 'you') E('do not use {name} in spoken lines (voices cannot say it)');
      add({ k: 'say', who, mood: m[2] || 'neutral', text: t, ...(to ? { to } : {}) }); continue;
    }
    E(`cannot read: "${L.slice(0, 70)}"`);
  }
  validate(sc, errors, warnings);
  return { scene: sc, errors, warnings };
}

const total = s => Object.values(s || {}).reduce((a, b) => a + b, 0);
function eachStep(steps, fn) { for (const s of steps) { fn(s); if (s.opts) for (const o of s.opts) if (o.steps) eachStep(o.steps, fn); for (const k of ['held','left','right','wrong']) if (s[k] && s[k].steps) eachStep(s[k].steps, fn); } }

function validate(sc, errors, warnings) {
  if (!sc.order.length) { errors.push('no beats'); return; }
  let choices = 0, gut = 0, typed = 0, ends = 0, longest = 0, counted = 0, says = 0, dash = 0, looks = 0; const flagsSet = new Set(), flagsRead = new Set(), remembered = new Set();
  const seen = new Set(); const q = [sc.order[0]];
  while (q.length) { const b = q.pop(); if (seen.has(b)) continue; seen.add(b); let hard = false;
    const steps = sc.beats[b]; eachStep(steps, s => { if (s.k === 'go') { if (!sc.beats[s.to]) errors.push(`goto missing beat "${s.to}"`); else q.push(s.to); } });
    for (const s of steps) if ((s.k === 'go' && !s.if) || (s.k === 'end' && !s.if)) hard = true;
    if (!hard) { const nx = sc.order[sc.order.indexOf(b) + 1]; if (nx) q.push(nx); } }
  for (const b of sc.order) if (!seen.has(b)) errors.push(`beat "${b}" is unreachable`);
  for (const b of sc.order) eachStep(sc.beats[b], s => {
    if (s.if) for (const c of s.if) flagsRead.add(c.v); if (s.opts) for (const o of s.opts) if (o.if) for (const c of o.if) flagsRead.add(c.v);
    if (s.k === 'say') says++; if (s.k === 'end') ends++; if (s.k === 'gut') gut++; if (s.k === 'remember') remembered.add(s.id); if (s.k === 'spare') for (const k of SPARES) if (!s.lines[k]) errors.push(`line ${s.line}: SPARE ${s.who.toUpperCase()} has no "${k}" line`);
    if (s.text) dash += (s.text.match(/—/g) || []).length;
    for (const k of ['held','left','right','wrong']) if (s[k]) (s[k].set || []).forEach(f => flagsSet.add(f));
    if (s.k === 'hold') { if (!s.held.score) errors.push(`line ${s.line}: HOLD needs "held:" with a "=" line`); }
    if (s.k === 'calc') { if (!s.right.steps.length && !s.right.set) errors.push(`line ${s.line}: CALC needs a "right:" block`); if (!s.note && !s.right.note && !s.wrong.note) errors.push(`line ${s.line}: CALC needs a "#" note with the working`); }
    if (s.k === 'look') { looks++; if (s.opts.length < 4 || s.opts.length > 7) errors.push(`line ${s.line}: LOOK wants 4 to 7 details`); const ks = s.opts.filter(o => o.key).length; if (!ks || ks === s.opts.length) errors.push(`line ${s.line}: LOOK needs some telling "!" details and some not`); for (const o of s.opts) { if (!o.note) errors.push(`line ${s.line}: LOOK detail "${o.text.slice(0, 30)}" needs a # note`); (o.set || []).forEach(f => flagsSet.add(f)); } }
    if (s.k === 'choice') {
      choices++; if (s.typed) typed++; if (!/\?["\u201d]?$/.test(s.prompt.trim())) warnings.push(`line ${s.line}: the prompt doesn't ask anything: "${s.prompt.slice(0, 60)}"`);
      if (s.opts.length < 3 || s.opts.length > 6) errors.push(`line ${s.line}: a choice wants 3 to 5 options, has ${s.opts.length}`);
      for (const o of s.opts) { (o.set || []).forEach(f => flagsSet.add(f)); if (!o.score) errors.push(`line ${o.line}: option needs a "=" score line`); if (!o.note) errors.push(`line ${o.line}: option needs a "#" note`); if (!o.alts || !o.alts.length) errors.push(`line ${o.line}: option needs a "~" line of other ways to say it`);
        if (!o.steps.some(x => ['say','nar','pose','go'].includes(x.k))) errors.push(`line ${o.line}: option has no reaction`); }
      const t = s.opts.map(o => total(o.score)); const mx = Math.max(...t), mn = Math.min(...t); if (mx === mn) errors.push(`line ${s.line}: every option scores the same`);
      const bi = t.indexOf(mx); const len = s.opts.map(o => o.text.length); if (len[bi] === Math.max(...len) && s.opts.length > 2) longest++; counted++;
      if (s.timer && !s.opts.some(o => o.silent)) errors.push(`line ${s.line}: timed choice needs a "*!" option for when the clock runs out`);
    }
  });
  if (choices < (sc.quick ? 2 : 4)) errors.push(`only ${choices} choices, want at least ${sc.quick ? 2 : 4}`);
  if (ends < 2) errors.push(`only ${ends} endings, want at least 2`);
  if (gut > 1) errors.push('at most one GUT per scene');
  if (!gut && !sc.quick) warnings.push('no GUT moment');
  if (!typed) warnings.push('no typed "?key" or "?type" moment');
  if (counted >= 4 && longest / counted > 0.5) warnings.push(`best option is the longest in ${longest}/${counted} choices (length gives it away)`);
  if (says < (sc.quick ? 5 : 14)) warnings.push(`only ${says} spoken lines`);
  if (dash > 6) warnings.push(`${dash} em dashes`);
  const castIds = new Set(sc.cast.map(c => c.id));
  // did_x, good_x, poor_x: how another simulation went. close_x, far_x: how things are with somebody. x:flag: something you did in simulation x (check.mjs looks it up)
  sc._reads = [...flagsRead].filter(f => /^(did|good|poor)_|:/.test(f) && !flagsSet.has(f) && !remembered.has(f)); sc._sets = [...flagsSet, ...remembered];
  for (const f of flagsRead) if (!flagsSet.has(f) && !remembered.has(f) && !castIds.has(f) && !f.includes(':') && !/^(did|good|poor|close|far)_/.test(f) && !/^style_(strict|easy|away|steady)$/.test(f)) errors.push(`condition reads "${f}" but nothing sets it`);
  sc._unused = [...flagsSet].filter(f => !flagsRead.has(f)); // fine if another simulation uses it
  if (!errors.length) { const r = explore(sc); for (const [n, k] of Object.entries(r.few)) errors.push(`line ${n}: only ${k} options left on some paths, once the "{if}" ones drop out. Keep at least 3`); if (r.stuck) errors.push(`a path runs out without END (${r.stuck})`); sc._stats = r; const reach = r.endings; const all = []; for (const b of sc.order) eachStep(sc.beats[b], s => s.k === 'end' && all.push(s.title)); for (const e of all) if (!reach[e]) warnings.push(`ending "${e}" was never reached in ${r.runs} random plays`); if (r.minDecisions < (sc.quick ? 2 : 3)) warnings.push(`shortest path has only ${r.minDecisions} decisions`); }
}

export function test(cond, st) { return cond.every(c => { const v = st.bond[c.v] !== undefined || c.op ? (st.bond[c.v] || 0) : !!st.flags[c.v]; let r = c.op ? (c.op === '>=' ? v >= c.n : c.op === '<=' ? v <= c.n : c.op === '>' ? v > c.n : c.op === '<' ? v < c.n : v === c.n) : !!st.flags[c.v]; return c.neg ? !r : r; }); }
function explore(sc, runs = 400) {
  const endings = {}, few = {}; let stuck = null, minD = 99, maxD = 0; let hi = 0;
  for (let r = 0; r < runs; r++) {
    const st = { flags: {}, bond: Object.fromEntries(sc.cast.map(c => [c.id, 0])) }; const sty = [null, ...STYLES][Math.floor(r / 4) % 5]; if (sty) st.flags['style_' + sty] = true; let d = 0, guard = 0, title = null; const greedy = r % 4; // 0 best, 1 worst, else random
    const apply = o => { for (const b in o.bond || {}) st.bond[b] = (st.bond[b] || 0) + o.bond[b]; (o.set || []).forEach(f => st.flags[f] = true); (o.unset || []).forEach(f => delete st.flags[f]); };
    const run = steps => { for (const s of steps) { if (guard++ > 4000) return 'loop'; if (s.if && !test(s.if, st)) continue;
      if (s.k === 'go') return { to: s.to }; if (s.k === 'end') { title = s.title; return 'end'; } if (s.k === 'remember') { st.flags[s.id] = true; continue; }
      if (s.k === 'choice') { d++; const opts = s.opts.filter(o => !o.if || test(o.if, st)); if (opts.length < 3) few[s.line] = Math.min(few[s.line] ?? 9, opts.length); const t = opts.map(o => total(o.score) + 0.3 * total(o.bond)); const pick = greedy === 0 && r < 40 ? t.indexOf(Math.max(...t)) : greedy === 1 && r < 40 ? t.indexOf(Math.min(...t)) : Math.floor(Math.random() * opts.length); const o = opts[pick]; apply(o); const x = run(o.steps); if (x) return x; }
      else if (s.k === 'look') { const ks = s.opts.filter(o => o.key === (Math.random() < 0.6)); (ks.length ? ks : s.opts).slice(0, s.pick).forEach(apply); }
      else if (s.k === 'hold') { const o = Math.random() < 0.6 ? s.held : s.left; apply(o); const x = run(o.steps); if (x) return x; }
      else if (s.k === 'calc') { const o = Math.random() < 0.6 ? s.right : s.wrong; apply(o); const x = run(o.steps); if (x) return x; } } return null; };
    let b = sc.order[0];
    while (b) { const x = run(sc.beats[b]); if (x === 'end') break; if (x === 'loop') { stuck = 'loop at ' + b; break; } if (x && x.to) { b = x.to; continue; } const nx = sc.order[sc.order.indexOf(b) + 1]; if (!nx) { stuck = 'after beat ' + b; break; } b = nx; }
    if (title) endings[title] = (endings[title] || 0) + 1; minD = Math.min(minD, d); maxD = Math.max(maxD, d); if (stuck) break;
  }
  return { endings, few, stuck, minDecisions: minD, maxDecisions: maxD, runs };
}

// ---------- what players type (content/typed/<id>.txt) ----------
/** Every question of a simulation, in the order of the script. */
export const questionsOf = scene => scene.order.flatMap(b => scene.beats[b].map((s, i) => (s.k === 'choice' ? { at: `${b}.${i}`, prompt: s.prompt, opts: s.opts, step: s } : null)).filter(Boolean));
const plainly = t => t.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
/** Reads one file. `typed` holds everything the blind writers typed ({ "scene n": [["a1", text], ...] }): a sorting may use their numbers instead of the words.
 *  Gives back, for every question: more ways to say each option, and what people say back to things that aren't an option. */
export function parseTyped(raw, scene, typed = {}, id = scene.id) {
  const Q = questionsOf(scene), errors = [], notes = [], out = [], people = scene.cast.map(c => c.id); let cur = null, reply = null, ways = 0, replies = 0, n = 0; const E = m => errors.push(`line ${n}: ${m}`);
  const words = (s, list) => s.split('|').flatMap((part, i) => { part = part.trim(); if (!part) return []; if (/^([a-z]+\d+[\s,]*)+$/i.test(part) && /^[a-z]+\d+$/i.test(part.split(/[\s,]+/)[0])) return part.split(/[\s,]+/).filter(Boolean).flatMap(k => { const t = (typed[`${id} ${cur.n}`] || []).find(x => x[0].toLowerCase() === k.toLowerCase()); if (!t) { E(`nobody typed "${k}" here`); return []; } if (cur.used.has(k.toLowerCase())) notes.push(`line ${n}: ${k} is in two places`); cur.used.add(k.toLowerCase()); return [t[1]]; }); return [part]; });
  for (const line of raw.split('\n')) {
    n++; const L = line.trim(); if (!L || L.startsWith('//')) continue; let m;
    if (L[0] === '?') { const p = L.replace(/^\?(?:key)?\d*(?:type)?\s*/, ''), i = Q.findIndex((q, k) => plainly(q.prompt) === plainly(p) && !out.some(o => o.at === q.at) || (/^\d+$/.test(p) && +p === k + 1)); reply = null; if (i < 0) { cur = null; E(`no question like "${p.slice(0, 60)}"`); continue; } cur = { at: Q[i].at, n: i + 1, q: Q[i], more: {}, back: [], used: new Set() }; out.push(cur); continue; }
    if (!cur) { E('this belongs to no question'); continue; }
    if ((m = L.match(/^(\d+)\s*[~:]?\s*(.*)$/))) { const o = cur.q.opts[m[1] - 1]; reply = null; if (!o) { E(`there's no option ${m[1]}`); continue; } const w = words(m[2]); ways += w.length; (cur.more[m[1] - 1] ||= []).push(...w); continue; }
    if (L[0] === '-') { reply = null; words(L.slice(1)); continue; } // read, and nothing fits: the usual reaction or asking is right
    if (L[0] === '~') { if (!reply) { E('"~" only under a reply'); continue; } const w = words(L.slice(1)); ways += w.length; reply.ways.push(...w); continue; }
    if ((m = L.match(/^=\s*((?:\+[a-z_][a-z0-9_]*[,\s]*)+)$/))) { if (!reply || reply.ways.length) { E('"= +flag" goes right under what they say'); continue; } reply.set = m[1].match(/[a-z_][a-z0-9_]*/g); const known = new Set(Object.values(scene.beats).flatMap(function flags(S) { return S.flatMap(x => [...(x.set || []), ...(x.opts || []).flatMap(o => [...(o.set || []), ...flags(o.steps || [])]), ...['held', 'left', 'right', 'wrong'].flatMap(k => (x[k] ? [...(x[k].set || []), ...flags(x[k].steps || [])] : []))]); })); for (const f of reply.set) if (!known.has(f)) E(`nothing in the script uses the flag "${f}"`); continue; }
    const step = L[0] === '*' ? { text: L.slice(1).trim() } : (m = L.match(/^([A-Z][A-Z0-9_]*)\s+([a-z]+):\s*(.+)$/)) ? { who: m[1].toLowerCase(), mood: m[2], text: m[3].trim() } : null;
    if (!step) { E(`can't read "${L.slice(0, 50)}"`); continue; }
    if (step.who && step.who !== 'you' && !people.includes(step.who)) E(`${step.who.toUpperCase()} isn't in this simulation`); if (step.who === 'you') E('a reply is never said by the player'); if (step.mood && !MOODS.includes(step.mood)) E(`unknown mood "${step.mood}"`);
    if (step.text.length > 170) E(`too long (${step.text.length}): "${step.text.slice(0, 40)}"`); for (const t of step.text.match(/\{(\w+)\}/g) || []) if (!TOKENS.has(t.slice(1, -1))) E(`unknown ${t}`); for (const b of BANNED) if (b.test(step.text)) E(`sounds written: "${step.text.slice(0, 60)}"`); if (/[\u2013\u2014]| - /.test(step.text)) E('no dashes');
    if (!reply || reply.ways.length || reply.say.length > 1) { reply = { say: [], ways: [] }; cur.back.push(reply); replies++; } reply.say.push(step);
  }
  for (const c of out) { for (const r of c.back) if (!r.ways.length) errors.push(`"${r.say[0].text.slice(0, 40)}" has nothing to answer ("~")`); const left = (typed[`${id} ${c.n}`] || []).filter(x => !c.used.has(x[0].toLowerCase())); if (left.length) notes.push(`? ${c.q.prompt.slice(0, 40)}: not sorted: ${left.map(x => x[0]).join(' ')}`); }
  for (const q of Q) if (!out.some(o => o.at === q.at)) errors.push(`nothing for "${q.prompt.slice(0, 60)}"`);
  return { questions: out, errors, notes, ways, replies };
}
/** Puts the typed answers of a simulation into its questions: `more` ways for each option, and `back`, the replies. */
export function addTyped(scene, raw) { const r = parseTyped(raw, scene); for (const c of r.questions) { const s = c.q.step; for (const [i, w] of Object.entries(c.more)) s.opts[i].more = [...new Set(w)]; /* an option that's there twice, for two different paths, gets the same ways to say it both times */ for (const o of s.opts) { const L = s.opts.filter(x => plainly(x.text) === plainly(o.text)); if (L.length > 1) o.more = [...new Set(L.flatMap(x => x.more || []))]; } if (c.back.length) s.back = c.back.map(b => ({ say: b.say, ways: [...new Set(b.ways)], ...(b.set ? { set: b.set } : {}) })); } return r; }
