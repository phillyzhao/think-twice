"""Teaches the reader (src/core/reader.ts) to understand what people type.

Normally you don't start this yourself: `node scripts/extra/reader_update.mjs` does, and checks the result afterwards.

  reader_train.py                      takes what the reader already knows (reader-base.bin.gz), keeps the words today's
                                       scripts use, checks it on them, and writes data/reader.bin.gz. No training, minutes
  reader_train.py --steps 300          teaches it today's scripts first. About 15 minutes on the graphics chip (--device mps)
  reader_train.py --base <folder>      starts over from the model it was made from (cross-encoder/stsb-TinyBERT-L4,
                                       Apache-2.0) and writes a new reader-base.bin.gz. Takes long. Only needed when a lot
                                       of new lessons have been written

What it does: a small language model reads the typed answer next to every option and says how well the two fit. One more
look at the answer and the question says how likely it is that none of the options was meant, and what kind of thing it is.
What it learns from: every other way to say an option in the scripts, answers people wrote and somebody judged by hand
(reader-lessons.txt), lists of jokes, questions and nonsense (reader-kinds.txt), and made-up situations (reader-made-up.txt).
"""
import argparse, gzip, json, math, os, random, re, resource, struct, sys, time
from collections import defaultdict
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
from tokenizers import BertWordPieceTokenizer

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent

# What an answer can be when it's none of the options. Same names as in src/scene/offscript.ts.
KINDS = ['rude', 'huh', 'nice', 'ask', 'joke', 'off', 'quiet']
MOVES = ('validate ask reflect stay comfort praise-work praise-person honest fix minimize joke mock dismiss blame defend '
         'apologize own boundary refuse confront escalate withdraw comply deflect inform act invite disclose lecture '
         'interrogate appease lie wait').split()
LONGEST = 96  # word pieces in one look: the answer and one option together
WAYS = 5      # how many other ways to say an option it gets to see


# ---------- what it learns from ----------

def read_lines(name):
    return [l.rstrip('\n') for l in open(HERE / name, encoding='utf8')]


def lessons():
    """Typed answers and what the game may do with each of them."""
    choices = {c['n']: c for c in json.load(open(HERE / 'reader-lesson-choices.json', encoding='utf8'))}
    out, n, blind, hard = [], 0, False, False
    for line in read_lines('reader-lessons.txt'):
        if line.startswith('# ---'):
            blind, hard = 'without seeing the options' in line, 'harder ones' in line
        elif re.match(r'^#\d+$', line):
            n = int(line[1:])
        elif (m := re.match(r'^([^|#]+)\|\s*(.+)$', line)):
            c = choices[n]
            out.append(dict(typed=m[2].strip(), gold=m[1].split(), prompt=c['prompt'], opts=c['opts'], scene=c['scene'],
                            blind=blind, hard=hard))
    return out


def made_up():
    """Situations that aren't in the game, with options and answers. The more different ones it has seen, the better."""
    out = []
    for line in read_lines('reader-made-up.txt'):
        if line.startswith('@'):
            out.append(dict(prompt=line[1:].split('|', 1)[1].strip(), opts=[], scene=f'made up {len(out)}', answers=[]))
        elif (m := re.match(r'^([a-z-]+) \+ (.+?)(?: ~ (.+))?$', line)):
            text, said = m[2].strip(), m[2].startswith('"')
            if said and text.count('"') == 2 and text.endswith('"'):
                text = text[1:-1]
            ways = [w.strip() for w in (m[3] or '').split('|') if w.strip()]
            out[-1]['opts'].append(dict(t=text, m=m[1], a=ways, said=said))
        elif (m := re.match(r'^([^|#]+)\|\s*(.+)$', line)):
            out[-1]['answers'].append((m[1].split(), m[2].strip()))
    return out


def kinds():
    """Things people type that answer nothing, by kind."""
    out, kind = {}, None
    for line in read_lines('reader-kinds.txt'):
        if line.startswith('==='):
            kind = line[3:].strip()
            out[kind] = []
        elif line and not line.startswith('#') and kind:
            out[kind].append(line)
    return out


def honest_test(half):
    """The answers nobody trains on. See reader_test.mjs."""
    typed, judged = ({l.split(':', 1)[0]: l.split(':', 1)[1].strip() for l in read_lines(f) if re.match(r'^\d+[ab]:', l)}
                     for f in ('reader-typed.txt', 'reader-judged.txt'))
    out = []
    for c in json.load(open(HERE / 'reader-test.json', encoding='utf8')):
        for k in 'ab':
            i = f"{c['n']}{k}"
            if c['half'] == half and i in judged:
                out.append(dict(typed=typed[i], gold=judged[i].split(), prompt=c['prompt'], opts=c['opts'], scene=c['scene']))
    return out


def old_choices(name='reader-old-choices.json.gz'):
    return json.load(gzip.open(HERE / name, 'rt', encoding='utf8'))


def not_in_test(choices):
    """Leaves out everything that's in the honest test, so the test stays honest."""
    test = json.load(open(HERE / 'reader-test.json', encoding='utf8'))
    prompts = {c['prompt'] for c in test}
    same = lambda c: tuple(sorted(o['t'] for o in c['opts']))
    options = {same(c) for c in test}
    return [c for c in choices if len(c['opts']) > 1 and c['prompt'] not in prompts and same(c) not in options]


# ---------- how people type ----------

SHORT = [(r'\byou\b', 'u'), (r'\byour\b', 'ur'), (r"\byou're\b", 'ur'), (r'\bare\b', 'r'), (r'\bbecause\b', 'cuz'),
         (r'\bbecause\b', 'bc'), (r'\band\b', 'n'), (r'\bplease\b', 'pls'), (r'\bpeople\b', 'ppl'), (r'\bokay\b', 'ok'),
         (r'\bok\b', 'k'), (r"\bi don't know\b", 'idk'), (r'\bgoing to\b', 'gonna'), (r'\bwant to\b', 'wanna'),
         (r'\bsomething\b', 'smth'), (r'\btomorrow\b', 'tmrw'), (r'\bright now\b', 'rn'), (r'\bwhat\b', 'wat'),
         (r'\breally\b', 'rly'), (r'\bthough\b', 'tho'), (r'\bthanks\b', 'thx'), (r'\babout\b', 'abt'), (r'\bi am\b', 'im'),
         (r'\bgot to\b', 'gotta'), (r'\bkind of\b', 'kinda'), (r'\bwith\b', 'w'), (r'\btonight\b', 'tonite'),
         (r'\bi will\b', 'ill')]
STARTS = ['um ', 'ok ', 'ok so ', 'well ', 'honestly ', 'i mean ', 'hey ', 'look ', 'no ', 'yeah ']
ENDS = [' lol', ' ok?', ' tho', ' you know', '...', '!!', ' haha']


def typo(word, r):
    if len(word) < 4:
        return word
    i, k = r.randrange(1, len(word) - 1), r.random()
    if k < .45:
        return word[:i] + word[i + 1] + word[i] + word[i + 2:]
    return word[:i] + word[i + 1:] if k < .75 else word[:i] + word[i] + word[i:]


def sloppy(text, r, much):
    """The same words the way somebody in a hurry types them. `much` from 0 to 1."""
    if r.random() < .75 * much:
        text = text.lower()
    if r.random() < .6 * much:
        text = text.replace("'", '').replace('\u2019', '')
    k = r.random()
    if k < .55 * much:
        text = re.sub(r'[.!,;]+(?=\s|$)', '', text)
    if k < .15 * much:
        text = text.replace('?', '')
    if r.random() < .22 * much:
        for a, b in r.sample(SHORT, 9):
            text = re.sub(a, b, text, flags=re.I)
    if r.random() < .22 * much:
        words = text.split(' ')
        i = r.randrange(len(words))
        words[i] = typo(words[i], r)
        text = ' '.join(words)
    if r.random() < .05 * much and not text.lower().startswith(('no', 'yes', 'yeah', 'ok')):
        text = r.choice(STARTS) + text
    if r.random() < .04 * much:
        text += r.choice(ENDS)
    return text.strip()


# ---------- examples ----------

def words(text):
    return set(re.findall(r"[a-z0-9']+", text.lower()))


def far(text, opts, limit=.5):
    """No option shares a lot of words with it."""
    w = words(text)
    return all(len(w & words(x)) / max(1, min(len(w), len(words(x)))) < limit for o in opts for x in [o['t']] + o['a'])


def fits(e):
    return any(g.isdigit() for g in e['gold'])


def from_options(choices):
    """Every other way to say an option is a typed answer whose meaning is known."""
    out = []
    for c in choices:
        for i, o in enumerate(c['opts']):
            for j, way in enumerate(o['a']):
                opts = [{**q, 'a': [w for m, w in enumerate(q['a']) if (k, m) != (i, j)]} for k, q in enumerate(c['opts'])]
                out.append(dict(typed=way, gold=[str(i + 1)], prompt=c['prompt'], opts=opts, scene=c['s']))
    return out


def without(e):
    """Takes the options that fit away. Now none of them is what was meant."""
    left = [o for i, o in enumerate(e['opts']) if str(i + 1) not in e['gold']]
    return dict(e, opts=left, gold=['?'], any_kind=True) if len(left) > 1 else e


def elsewhere(e, by_scene, r):
    """The same words at another moment of the same story. They don't answer that question."""
    for _ in range(4):
        c = r.choice(by_scene[e['scene']])
        if c['prompt'] != e['prompt'] and len(c['opts']) > 1 and far(e['typed'], c['opts'], .34):
            return dict(e, prompt=c['prompt'], opts=c['opts'], gold=['?'], any_kind=True)
    return e


JOINTS = ['. ', '. ', ', ', ' ', ' and ', '... ', '. ', ' ', '. i mean, ', ' also ']


def in_two_parts(choices, taught, nice, n, r):
    """Two things in one answer: the same thing twice, something nice first, or two different options at once."""
    at, moment = defaultdict(lambda: defaultdict(list)), {}
    key = lambda c: (c['prompt'], tuple(o['t'] for o in c['opts']))
    for e in taught:
        moment[key(e)] = e
        at[key(e)][' '.join(sorted(e['gold']))].append(e['typed'])
    for c in choices:
        moment.setdefault(key(c), dict(prompt=c['prompt'], opts=c['opts'], scene=c['s']))
        for i, o in enumerate(c['opts']):
            at[key(c)][str(i + 1)] += o['a']
    keys, out = list(at), []
    while len(out) < n:
        k = r.choice(keys)
        single, u, two = [g for g in at[k] if g.isdigit()], r.random(), None
        if u < .45 and single:
            gold = [r.choice(single)]
            two = r.sample(at[k][gold[0]], 2) if len(at[k][gold[0]]) > 1 else None
        elif u < .6 and single:
            gold = [r.choice(single)]
            two = [r.choice(nice), r.choice(at[k][gold[0]])]
        elif u < .8 and len(single) > 1:
            gold = r.sample(single, 2)
            two = [r.choice(at[k][g]) for g in gold]
        else:
            gold = ['?']
            none = [t for g, texts in at[k].items() if not re.search(r'\d', g) for t in texts]
            two = r.sample(none, 2) if len(none) > 1 else None
        if not two or sum(len(t.split()) for t in two) > 45:
            continue
        second = two[1][:1].lower() + two[1][1:] if r.random() < .7 else two[1]
        e = moment[k]
        out.append(dict(typed=two[0].rstrip('. ') + r.choice(JOINTS) + second, gold=gold, prompt=e['prompt'], opts=e['opts'],
                        scene=e['scene'], any_kind=gold == ['?']))
    return out


STAYS_QUIET = re.compile(r"(don'?t|do not) (say|do) anything|say nothing|^just (stand|sit|look|wait|watch)|stay quiet|"
                         r"keep (eating|walking|looking|your mouth)|^freeze|bite your tongue|^wait\b|ignore (him|her|it|them)", re.I)


def of_a_kind(kind, text, choices, r):
    """A joke, a question, nonsense: next to options that have nothing to do with it."""
    for _ in range(12):
        c = r.choice(choices)
        if kind == 'quiet':  # when saying nothing is one of the options, that's the one
            q = [i for i, o in enumerate(c['opts']) if o.get('silent') or (not o['said'] and STAYS_QUIET.search(o['t']))]
            if q:
                return dict(typed=text, gold=[str(i + 1) for i in q], prompt=c['prompt'], opts=c['opts'], scene=c['s'], no_move=True)
        if len(c['opts']) > 1 and far(text, c['opts']):
            return dict(typed=text, gold=[kind], prompt=c['prompt'], opts=c['opts'], scene=c['s'])
    return None


def shuffled(e, r):
    order = list(range(len(e['opts'])))
    r.shuffle(order)
    now = {str(old + 1): str(new + 1) for new, old in enumerate(order)}
    return dict(e, opts=[e['opts'][i] for i in order], gold=[now.get(g, g) for g in e['gold']])


class Material:
    """Everything it learns from, mixed anew for every round."""

    def __init__(self, choices, taught, r, most_ways=8000, two_parts=3000):
        self.r, self.choices, self.taught, self.kinds = r, choices, taught, kinds()
        self.ways, self.most_ways, self.two_parts = from_options(choices), most_ways, two_parts
        self.by_scene = defaultdict(list)
        for c in choices:
            self.by_scene[c['s']].append(c)
        for e in taught:
            self.by_scene[e['scene']].append(e)

    def round(self):
        r, out = self.r, []
        for e in r.sample(self.ways, min(self.most_ways, len(self.ways))):
            e, u = dict(e, typed=sloppy(e['typed'], r, .8)), r.random()
            out.append(without(e) if u < .15 else elsewhere(e, self.by_scene, r) if u < .25 else e)
        for e in self.taught:
            if e['blind'] or e['hard']:
                out.append(dict(e, typed=sloppy(e['typed'], r, .3 if e['blind'] else .5)))
            again, u = dict(e, typed=sloppy(e['typed'], r, 1)), r.random()
            out.append(without(again) if u < .3 and fits(e) else
                       elsewhere(again, self.by_scene, r) if u < .4 and fits(e) else again)
        for e in in_two_parts(self.choices, self.taught, self.kinds['nice'], self.two_parts, r):
            e = dict(e, typed=sloppy(e['typed'], r, .6))
            out.append(without(e) if fits(e) and r.random() < .15 else e)
        for kind, texts in self.kinds.items():
            for text in texts * 3:
                if (e := of_a_kind(kind, sloppy(text, r, .5), self.choices, r)):
                    out.append(e)
        out = [shuffled(e, r) for e in out if len(e['opts']) > 1]
        r.shuffle(out)
        return out


# ---------- the model ----------

class Layer(nn.Module):
    def __init__(self, H, heads, inner, drop):
        super().__init__()
        self.q, self.k, self.v, self.o = (nn.Linear(H, H) for _ in range(4))
        self.up, self.down = nn.Linear(H, inner), nn.Linear(inner, H)
        self.n1, self.n2 = nn.LayerNorm(H, eps=1e-12), nn.LayerNorm(H, eps=1e-12)
        self.heads, self.drop = heads, drop

    def forward(self, x, mask):
        B, T, H = x.shape
        q, k, v = (f(x).view(B, T, self.heads, -1).transpose(1, 2) for f in (self.q, self.k, self.v))
        drop = self.drop if self.training else 0.
        a = nn.functional.scaled_dot_product_attention(q, k, v, attn_mask=mask, dropout_p=drop)
        lose = lambda t: nn.functional.dropout(t, self.drop, self.training)
        x = self.n1(x + lose(self.o(a.transpose(1, 2).reshape(B, T, H))))
        return self.n2(x + lose(self.down(nn.functional.gelu(self.up(x)))))


class Model(nn.Module):
    """A small BERT that reads two texts side by side. src/core/encoder.ts is the same thing for the page."""

    def __init__(self, vocab, layers=4, hidden=312, heads=12, inner=1200, drop=.1):
        super().__init__()
        H = hidden
        self.shape = dict(layers=layers, hidden=hidden, heads=heads, inner=inner)
        self.word, self.place, self.part = nn.Embedding(vocab, H), nn.Embedding(LONGEST, H), nn.Embedding(2, H)
        self.start, self.drop = nn.LayerNorm(H, eps=1e-12), nn.Dropout(drop)
        self.layers = nn.ModuleList(Layer(H, heads, inner, drop) for _ in range(layers))
        self.pool, self.score, self.none = nn.Linear(H, H), nn.Linear(H, 1), nn.Linear(H, 1)
        self.kind, self.move = nn.Linear(H, len(KINDS) + 1), nn.Linear(H, len(MOVES))
        self.scale = nn.Parameter(torch.tensor(3.))
        for f in (self.kind, self.move):
            nn.init.normal_(f.weight, std=.02)
        for f in (self.kind, self.move, self.none):
            nn.init.zeros_(f.bias)
        nn.init.zeros_(self.none.weight)

    def forward(self, ids, parts, mask):
        """The first row of the last layer: what it makes of the two texts together."""
        x = self.word(ids) + self.place(torch.arange(ids.shape[1], device=ids.device)) + self.part(parts)
        x = self.drop(self.start(x))
        mask = mask[:, None, None, :].bool()
        for layer in self.layers:
            x = layer(x, mask)
        return x[:, 0]

    def tables(self):
        """Every number in it, in the order src/core/reader.ts expects them: name, module, which weight, turned on its side."""
        out = [('word', self.word, 'weight', False), ('place', self.place, 'weight', False), ('part', self.part, 'weight', False),
               ('in.scale', self.start, 'weight', False), ('in.shift', self.start, 'bias', False)]
        for i, l in enumerate(self.layers):
            for name in ('q', 'k', 'v', 'o', 'up', 'down'):
                out += [(f'{i}.{name}', getattr(l, name), 'weight', True), (f'{i}.{name}.b', getattr(l, name), 'bias', False)]
            for j, norm in ((1, l.n1), (2, l.n2)):
                out += [(f'{i}.s{j}', norm, 'weight', False), (f'{i}.b{j}', norm, 'bias', False)]
        for name in ('pool', 'score', 'none', 'kind', 'move'):
            out += [(name, getattr(self, name), 'weight', False), (f'{name}.b', getattr(self, name), 'bias', False)]
        return out


def as_read(o, r=None):
    """An option the way the model reads it: the kind of move, the words, other ways to say it. Same as asRead in reader.ts."""
    ways = list(o['a'])
    if r:
        r.shuffle(ways)
    text = '"' + o['t'] + '"' if o['said'] else o['t']
    return o['m'].replace('-', ' ') + ': ' + ' / '.join([text] + ways[:WAYS])


def plain_signs(text):
    """Curly quotes become straight ones, and emoji stand on their own. The page does the same (pieces in reader.ts)."""
    text = re.sub('[\u2018\u2019]', "'", re.sub('[\u201c\u201d]', '"', text))
    return re.sub(r'([^\w\s\x00-\x7f])', r' \1 ', text)


class Looks:
    """Turns answers into rows of word pieces: one row per option, and one with the question."""

    def __init__(self, vocab):
        self.tk = BertWordPieceTokenizer({w: i for i, w in enumerate(vocab)}, lowercase=True)
        self.tk.enable_truncation(LONGEST, strategy='longest_first')

    def __call__(self, examples, r=None):
        pairs, at = [], []
        for i, e in enumerate(examples):
            typed = plain_signs(e['typed'])
            for j, o in enumerate(e['opts']):
                pairs.append((typed, plain_signs(as_read(o, r))))
                at.append((i, j))
            pairs.append((typed, plain_signs(e['prompt'])))
            at.append((i, -1))
        rows = self.tk.encode_batch(pairs)
        order = sorted(range(len(rows)), key=lambda i: len(rows[i].ids))
        groups, i = [], 0
        while i < len(order):  # rows of about the same length together, in a handful of shapes
            size = 8
            while i + size < len(order):
                last = order[min(len(order), i + size + 8) - 1]
                if (size + 8) * math.ceil(len(rows[last].ids) / 16) * 16 > 2400:
                    break
                size += 8
            some = order[i:i + size]
            long = math.ceil(len(rows[some[-1]].ids) / 16) * 16
            fill = lambda name: torch.tensor([getattr(rows[k], name) + [0] * (long - len(rows[k].ids)) for k in some])
            groups.append((some, fill('ids'), fill('type_ids'), fill('attention_mask')))
            i += size
        return groups, at


def look(model, looks, examples, r=None):
    """For every answer: how well each option fits and how well 'none of these' does, which kind it is, which move."""
    groups, at = looks(examples, r)
    device = model.scale.device
    seen, order = [], []
    for some, ids, parts, mask in groups:
        seen.append(model(ids.to(device), parts.to(device), mask.to(device)))
        order += some
    back = torch.empty(len(order), dtype=torch.long)
    back[torch.tensor(order)] = torch.arange(len(order))
    seen = torch.cat(seen)[back.to(device)]
    row, col = torch.tensor([i for i, _ in at]), torch.tensor([j for _, j in at])
    option, question = torch.where(col >= 0)[0], torch.where(col < 0)[0]
    score = model.score(torch.tanh(model.pool(seen[option.to(device)])))[:, 0] * model.scale
    z = torch.full((len(examples), max(j for _, j in at) + 1), -1e4, device=device)
    z = z.index_put((row[option].to(device), col[option].to(device)), score)
    q = seen[question.to(device)]
    return torch.cat([z, model.none(q)], 1), model.kind(q), model.move(q)


def loss(z, kind, move, examples):
    n, most = len(examples), z.shape[1] - 1
    want, want_kind, want_move = torch.zeros(n, most + 1), torch.zeros(n, len(KINDS) + 1), torch.zeros(n, len(MOVES))
    for i, e in enumerate(examples):
        right = [int(g) - 1 for g in e['gold'] if g.isdigit()]
        asking_ok = len(right) < len(e['gold'])
        if right:
            want[i, right] = (.72 if asking_ok else 1.) / len(right)
        want[i, -1] = 1 - want[i, :-1].sum()
        named = [KINDS.index(g) for g in e['gold'] if g in KINDS]
        if not e.get('any_kind'):
            if named:
                want_kind[i, named] = (.8 if '?' in e['gold'] else 1.) / len(named)
            want_kind[i, -1] = 1 - want_kind[i, :-1].sum()
        if right and not e.get('no_move'):
            for j in right:
                want_move[i, MOVES.index(e['opts'][j]['m'])] += 1 / len(right)
    weight = torch.where(want_kind[:, -1] > .5, .3, 1.)
    off = lambda want, got: -(want.to(got.device) * got.float().log_softmax(1)).sum(1)
    return off(want, z).mean() + (weight.to(z.device) * off(want_kind, kind)).mean() + .15 * off(want_move, move).mean()


# ---------- deciding, and how good that is ----------

@torch.no_grad()
def chances(model, looks, examples):
    model.eval()
    out = []
    for i in range(0, len(examples), 24):
        some = examples[i:i + 24]
        z, kind, _ = look(model, looks, some)
        z, kind = z.softmax(1).cpu().numpy(), kind.softmax(1).cpu().numpy()
        out += [(np.append(p[:len(e['opts'])], p[-1]), k) for e, p, k in zip(some, z, kind)]
    model.train()
    return out


def facts(chance, examples):
    """How sure it is of the best option, of 'none', of the best kind. Then whether playing it, reacting, or asking is right."""
    out = []
    for (p, k), e in zip(chance, examples):
        best, kind, near = int(p[:-1].argmax()), int(k[:-1].argmax()), np.argsort(-p[:-1])[:3]
        asking = '?' in e['gold'] or any(str(i + 1) in e['gold'] for i in near)
        out.append((p[best], p[-1], k[kind], str(best + 1) in e['gold'], KINDS[kind] in e['gold'], asking))
    return np.array(out, float)


def outcome(f, limits):
    """Share of answers where it asks, where it's right, and where it goes ahead and is wrong."""
    go = f[:, 0] >= limits[0]
    react = ~go & (f[:, 1] >= limits[1]) & (f[:, 2] >= limits[2])
    asks = ~go & ~react
    right = np.where(go, f[:, 3], np.where(react, f[:, 4], f[:, 5]))
    return dict(asks=asks.mean(), right=right.mean(), wrong=(~asks & (right == 0)).mean())


def choose_limits(f, most_asked=.18):
    """How sure is sure enough? The limits that are right most often without asking too much."""
    best, limits = -1, None
    for a in np.arange(.14, .96, .04):
        for b in np.arange(.1, .95, .1):
            for c in np.arange(.1, .95, .1):
                o = outcome(f, (a, b, c))
                worth = o['right'] - 3 * max(0, o['asks'] - most_asked) - .05 * o['asks']
                if worth > best:
                    best, limits = worth, (float(a), float(b), float(c))
    return limits


def honest_line(share, right):
    """The model's own shares are off: too sure in some places, not sure enough in others. These two numbers turn them into
    a chance you can believe: when it says 0.8, it's right about 8 times out of 10. (Logistic regression with one number in,
    held near "leave it as it is", so a handful of answers can't bend it out of shape.)"""
    x, as_it_is = np.stack([log_odds(share), np.ones(len(share))], 1), np.array([1., 0.])
    line = as_it_is.copy()

    def off(l):
        z = x @ l
        return (np.logaddexp(0, z) - right * z).sum() + .5 * ((l - as_it_is) ** 2).sum()
    for _ in range(50):
        p = 1 / (1 + np.exp(-np.clip(x @ line, -30, 30)))
        bend = (x * (p * (1 - p))[:, None]).T @ x + np.eye(2)
        step = np.linalg.solve(bend, x.T @ (right - p) - (line - as_it_is))
        while off(line + step) > off(line) and np.abs(step).max() > 1e-6:
            step /= 2
        line = line + step
    return [round(float(v), 4) for v in line]


def log_odds(p):
    p = np.clip(p, .001, .999)
    return np.log(p / (1 - p))


# ---------- files ----------

def small(a, bits=8):
    """Whole numbers instead of fractions, and what each one has to be multiplied with: one size for every row, or one for
    every column. Whichever loses less. (It matters: a single big number in a row makes the whole row rough.)"""
    top, best = 2 ** (bits - 1) - 1, None
    for axis in (1, 0):
        size = (np.abs(a).max(axis, keepdims=True) + 1e-12) / top
        whole = np.clip(np.round(a / size), -top, top)
        lost = ((whole * size - a) ** 2).sum()
        if best is None or lost < best[0]:
            best = lost, size.astype(np.float32), whole.astype(int), axis == 0
    return best[1:]


def as_stored(model):
    """Every table the way it goes into the file, and whether it's small enough to stay as it is."""
    for name, module, which, turned in model.tables():
        a = getattr(module, which).detach().float().cpu().numpy()
        a = a.T if turned else a[None] if a.ndim == 1 else a
        yield name, module, which, turned, a, a.size < 4000 or a.shape[0] == 1


def round_off(model, bits=8):
    """Rounds the weights the way the file does. Everything measured after this is what the player gets."""
    for _, module, which, turned, a, plain in list(as_stored(model)):
        if not plain:
            size, whole, _ = small(a, bits)
            a = (size * whole).astype(np.float32)
            w = getattr(module, which)
            w.data = torch.tensor(a.T.copy() if turned else a, device=w.device)


def save(model, vocab, limits, honest, to, bits=8):
    tables = [(name, a) for name, _, _, _, a, _ in as_stored(model)]
    plain = [name for name, _, _, _, _, p in as_stored(model) if p]
    packed = {name: small(a, bits) for name, a in tables if name not in plain}
    shape = dict(model.shape, vocab=len(vocab), longest=LONGEST, tables=[[n, *map(int, a.shape)] for n, a in tables])
    head = dict(shape=shape, words=' '.join(vocab), moves=MOVES, kinds=KINDS, scale=float(model.scale.detach()),
                go=[round(x, 3) for x in limits], honest=honest, longest=LONGEST, bits=bits, plain=plain,
                across=[name for name, (_, _, across) in packed.items() if across])
    head = json.dumps(head, separators=(',', ':')).encode()
    body = [struct.pack('<I', len(head)), head]
    for name, a in tables:
        if name in plain:
            body.append(np.ascontiguousarray(a, np.float32).tobytes())
        else:
            size, whole, _ = packed[name]
            body += [size.tobytes(), (whole + 128).astype(np.uint8).tobytes()]
    data = gzip.compress(b''.join(body), 9)
    Path(to).write_bytes(data)
    return len(data)


def load(path):
    data = gzip.decompress(Path(path).read_bytes())
    n = struct.unpack('<I', data[:4])[0]
    head, at = json.loads(data[4:4 + n]), 4 + n
    vocab, s = head['words'].split(' '), head['shape']
    model = Model(len(vocab), s['layers'], s['hidden'], s['heads'], s['inner'])
    rows = {name: (r, c) for name, r, c in s['tables']}
    for name, module, which, turned in model.tables():
        r, c = rows[name]
        if name in head['plain']:
            a = np.frombuffer(data, np.float32, r * c, at).reshape(r, c)
            at += r * c * 4
        else:
            across = name in head.get('across', [])
            n = c if across else r
            size = np.frombuffer(data, np.float32, n, at).reshape((1, c) if across else (r, 1))
            a = (np.frombuffer(data, np.uint8, r * c, at + n * 4).reshape(r, c).astype(np.float32) - 128) * size
            at += n * 4 + r * c
        t = torch.tensor(a.T.copy() if turned else a.copy())
        getattr(module, which).data = t[0] if getattr(module, which).dim() == 1 else t
    model.scale.data = torch.tensor(head['scale'])
    return model, vocab


def from_tinybert(folder):
    """The model it all started from: it was made to say how much two sentences mean the same."""
    from safetensors.torch import load_file
    w = load_file(str(Path(folder) / 'model.safetensors'))
    words = json.load(open(Path(folder) / 'tokenizer.json', encoding='utf8'))['model']['vocab']
    vocab = [x for x, _ in sorted(words.items(), key=lambda x: x[1])]
    model, e = Model(len(vocab)), 'bert.embeddings.'
    names = {'word': e + 'word_embeddings.weight', 'place': e + 'position_embeddings.weight', 'part': e + 'token_type_embeddings.weight',
             'in.scale': e + 'LayerNorm.weight', 'in.shift': e + 'LayerNorm.bias', 'pool': 'bert.pooler.dense.weight',
             'pool.b': 'bert.pooler.dense.bias', 'score': 'classifier.weight', 'score.b': 'classifier.bias'}
    parts = dict(q='attention.self.query', k='attention.self.key', v='attention.self.value', o='attention.output.dense',
                 up='intermediate.dense', down='output.dense')
    for i in range(4):
        l = f'bert.encoder.layer.{i}.'
        for a, b in parts.items():
            names[f'{i}.{a}'], names[f'{i}.{a}.b'] = f'{l}{b}.weight', f'{l}{b}.bias'
        for j, b in ((1, 'attention.output.LayerNorm'), (2, 'output.LayerNorm')):
            names[f'{i}.s{j}'], names[f'{i}.b{j}'] = f'{l}{b}.weight', f'{l}{b}.bias'
    for name, module, which, _ in model.tables():
        if name in names:
            p = getattr(module, which)
            p.data = w[names[name]].float()[:p.shape[0]].clone()
    return model, vocab


def keep_words(model, vocab, texts, most=10000):
    """The page only needs the words the game uses, the most common other ones, and single letters to spell the rest with."""
    tk = BertWordPieceTokenizer({w: i for i, w in enumerate(vocab)}, lowercase=True)
    plain = lambda w: all(ord(c) < 128 for c in w)
    keep = {vocab.index(w) for w in ('[PAD]', '[UNK]', '[CLS]', '[SEP]')}
    keep |= {i for i, w in enumerate(vocab) if plain(w) and len(w.replace('##', '')) == 1}
    for k in range(0, len(texts), 5000):
        for row in tk.encode_batch(texts[k:k + 5000], add_special_tokens=False):
            keep.update(row.ids)
    for i, w in enumerate(vocab):  # the list is sorted: the most common words come first
        if len(keep) >= most:
            break
        if plain(w) and w[0] != '[' and not re.search(r'\d', w):
            keep.add(i)
    keep = sorted(keep)
    small_list = nn.Embedding(len(keep), model.word.weight.shape[1])
    small_list.weight.data = model.word.weight.data[keep].clone()
    model.word = small_list
    return [vocab[i] for i in keep]


# ---------- training ----------

def train(model, looks, material, steps, speed, batch=48, part=16, say=100):
    """`batch` answers per step, `part` of them in memory at a time. In the end it's the average of the second half."""
    r, start = material.r, time.time()
    new = [p for n, p in model.named_parameters() if n.split('.')[0] in ('none', 'kind', 'move', 'scale')]
    old = [p for n, p in model.named_parameters() if n.split('.')[0] not in ('none', 'kind', 'move', 'scale')]
    groups = [dict(params=old, lr=speed, weight_decay=.01), dict(params=new, lr=speed * 10, weight_decay=0.)]
    step_by = torch.optim.AdamW(groups)
    speeds, average, waiting, total = [g['lr'] for g in groups], None, [], 0.
    model.train()
    for step in range(1, steps + 1):
        if len(waiting) < batch:
            waiting = material.round()
        now = [waiting.pop() for _ in range(batch)]
        step_by.zero_grad()
        for i in range(0, batch, part):
            l = loss(*look(model, looks, now[i:i + part], r), now[i:i + part]) * len(now[i:i + part]) / batch
            l.backward()
            total += float(l.detach())
        nn.utils.clip_grad_norm_(model.parameters(), 1.)
        for g, s in zip(step_by.param_groups, speeds):  # slow start, then slower and slower
            g['lr'] = s * min(1, step / (.06 * steps)) * max(.02, 1 - (step - 1) / steps)
        step_by.step()
        if step > steps / 2:
            with torch.no_grad():
                if average is None:
                    average = [p.detach().clone() for p in model.parameters()]
                torch._foreach_lerp_(average, [p.detach() for p in model.parameters()], .005)
        if step % say == 0 or step == steps:
            left = (time.time() - start) / step * (steps - step) / 60
            print(f'  step {step} of {steps}, off by {total / (step % say or say):.3f}, about {left:.0f} minutes left', flush=True)
            total = 0.
    with torch.no_grad():
        for p, a in zip(model.parameters(), average):
            p.copy_(a)


def percent(o):
    return f"asks {100 * o['asks']:.1f}%, right {100 * o['right']:.1f}%, goes ahead and is wrong {100 * o['wrong']:.1f}%"


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--base', help='start over from this folder with stsb-TinyBERT-L4 and write a new reader-base.bin.gz')
    a.add_argument('--start', default=str(HERE / 'reader-base.bin.gz'), help='what it already knows')
    a.add_argument('--choices', default=str(ROOT / '.work/reader-choices.json'), help='from reader_choices.mjs')
    a.add_argument('--out', default='', help='where it goes: data/reader.bin.gz, or reader-base.bin.gz when it starts over')
    a.add_argument('--steps', type=int, default=0, help='how long to train. 0: not at all, unless it starts over')
    a.add_argument('--device', default='cpu', help='cpu, or mps for the graphics chip')
    a.add_argument('--threads', type=int, default=4)
    a.add_argument('--seed', type=int, default=5)
    a.add_argument('--keep-out', type=int, default=0, help='try it on this many simulations it has no lessons from')
    o = a.parse_args()
    torch.set_num_threads(o.threads)
    r = random.Random(o.seed)
    torch.manual_seed(o.seed)
    began = time.time()

    choices = not_in_test(json.load(open(o.choices, encoding='utf8'))) if os.path.exists(o.choices) else []
    taught, made = lessons(), made_up()
    unseen = []
    if o.keep_out:
        scenes = sorted({e['scene'] for e in taught if e['blind']})
        out = set(random.Random(7).sample(scenes, o.keep_out))
        unseen = [e for e in taught if e['scene'] in out and e['blind']]
        taught, choices = [e for e in taught if e['scene'] not in out], [c for c in choices if c['s'] not in out]
    if o.base:
        choices += [c for c in not_in_test(old_choices()) if not (o.keep_out and c['s'] in out)]
    # For the check at the end: ways to say things it has never seen. When it trains, one in twelve is kept back for that
    seen = {(t, w) for c in old_choices('reader-base-choices.json.gz') for q in c['opts'] for t in [q['t']] for w in q['a']}
    check = [] if o.base else [e for e in from_options(choices)
                               if (e['opts'][int(e['gold'][0]) - 1]['t'], e['typed']) not in seen]
    r.shuffle(check)
    check = check[:min(600, len(check) // 12 if o.steps else len(check))]
    kept = {(e['prompt'], e['typed']) for e in check}
    for c in choices:
        for q in c['opts']:
            q['a'] = [w for w in q['a'] if (c['prompt'], w) not in kept]
    choices += [dict(prompt=c['prompt'], opts=c['opts'], s=c['scene']) for c in made]
    taught += [dict(typed=t, gold=g, prompt=c['prompt'], opts=c['opts'], scene=c['scene'], blind=True, hard=False)
               for c in made for g, t in c['answers']]

    model, vocab = from_tinybert(o.base) if o.base else load(o.start)
    if not o.base:
        texts = [m.replace('-', ' ') for m in MOVES] + [e['typed'] for e in taught] + [t for k in kinds().values() for t in k]
        texts += [x for c in choices for x in [c['prompt']] + [y for q in c['opts'] for y in [q['t']] + q['a']]]
        vocab = keep_words(model, vocab, texts)
    looks, model = Looks(vocab), model.to(o.device)
    material = Material(choices, taught, r)
    steps = o.steps or (len(material.round()) // 48 if o.base else 0)
    print(f'{len(choices)} choices, {len(material.ways)} other ways to say their options, {len(taught)} judged answers, '
          f'{len(vocab)} word pieces' + (f', {steps} steps of training' if steps else ''), flush=True)
    if steps:
        train(model, looks, material, steps, 1e-4 if o.base else 3e-5)
    round_off(model)

    tune = honest_test('tune')
    f = facts(chances(model, looks, tune), tune)
    limits = choose_limits(f)
    print('sure enough:', ' '.join(f'{x:.2f}' for x in limits))
    honest = dict(option=honest_line(f[:, 0], f[:, 3]), kind=honest_line(f[:, 1] * f[:, 2], f[:, 4]))
    print('the honest test, the half it was tuned on:', percent(outcome(f, limits)))
    if check:
        print(f'{len(check)} new ways to say things in today\'s scripts:', percent(outcome(facts(chances(model, looks, check), check), limits)))
    if unseen:
        print('answers in simulations it never saw:', percent(outcome(facts(chances(model, looks, unseen), unseen), limits)))
    to = o.out or (HERE / 'reader-base.bin.gz' if o.base else ROOT / 'data/reader.bin.gz')
    size = save(model, vocab, limits, honest, to)
    memory = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e9
    if o.device == 'mps':
        memory += torch.mps.driver_allocated_memory() / 1e9
    print(f'{to}: {size / 1e6:.1f} MB. Took {(time.time() - began) / 60:.0f} minutes and {memory:.1f} GB of memory', flush=True)


if __name__ == '__main__':
    main()
