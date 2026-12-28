"""Teaches the reader what people really type at the game's own questions (content/typed). After typed_lessons.mjs:

  typed_train.py --steps 1500 --device mps      starts from what the reader knows (data/reader.bin.gz) and writes .work/typed/reader.bin.gz

It learns to put a typed answer next to the right one: an option, a reply that's written for that question, or none of them. A fifth of what it practices is the old material
(reader_train.py), so it doesn't forget jokes, insults and nonsense. One simulation in twelve is kept back, and only its third writer is used for the exam.
"""
import argparse, gzip, json, random, re, struct, time
import numpy as np
import torch
import reader_train as T
from reader_train import ROOT, KINDS

plain = T.as_read


def as_read(o, r=None):
    """An option as before. A reply has no words of its own: it's what other people typed when they meant it."""
    if 'raw' not in o:
        return plain(o, r)
    ways = list(o['raw'])
    if r:
        r.shuffle(ways)
    return ' / '.join(ways)


T.as_read = as_read


# ---------- the word comparison, the same as `alike` in src/core/reader.ts ----------
SMALL = set(re.search(r'const SMALL = new Set\("([^"]+)"', open(ROOT / 'src/core/reader.ts', encoding='utf8').read())[1].split(' '))


class Words:
    """How much two short texts have in common, from the model's own word table (which stays as it is while it learns)."""

    def __init__(self, model, looks):
        t = model.word.weight.detach().float().cpu().numpy()
        self.t = t / (np.sqrt((t ** 2).sum(1, keepdims=True)) + 1e-12)
        self.mid, self.tk, self.seen = self.t.mean(0), looks.tk, {}

    def vector(self, text):
        if text in self.seen:
            return self.seen[text]
        words = re.findall(r"[a-z\u00e0-\u024f0-9']+", text.lower().replace('\u2018', "'").replace('\u2019', "'"))
        some = [w for w in words if w not in SMALL] or words
        ids = [i for w in some for i in self.tk.encode(w, add_special_tokens=False).ids]
        v = (self.t[ids] - self.mid).sum(0) if ids else np.zeros(self.t.shape[1])
        v = v / (np.sqrt((v ** 2).sum()) or 1)
        same = set(re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', '', text.lower())).strip().split(' '))
        self.seen[text] = v, same
        return v, same

    def score(self, typed, ways):
        v, w = self.vector(typed)
        L = []
        for x in ways:
            u, y = self.vector(x)
            L.append(float(v @ u) + len(w & y) / max(1, min(len(w), len(y))))
        L.sort(reverse=True)
        return L[0] + .5 * (L[1] if len(L) > 1 else L[0])


closely = T.look


def look(model, looks, examples, r=None):
    """The close reading plus what the word comparison says. `words2` is how much that counts."""
    z, kind, move = closely(model, looks, examples, r)
    most = z.shape[1] - 1
    s = torch.zeros(len(examples), most)
    for i, e in enumerate(examples):
        for j, o in enumerate(e['opts']):
            s[i, j] = o['s'] if 's' in o else WORDS.score(e['typed'], [o['t']] + list(o['a']))
    return torch.cat([z[:, :-1] + model.words2 * s.to(z.device), z[:, -1:]], 1), kind, move


T.look = look
WORDS = None


def example(e, r=None):
    """One lesson the way reader_train.py wants it. While practicing, now and then the right one is taken away, and then nothing fits."""
    opts, gold = e['C'], [str(e['gold'])] if e['gold'] else ['?']
    typed = e['typed']
    if r:
        typed = T.sloppy(typed, r, .35)
        if e['gold'] and r.random() < .12 and len(opts) > 2:
            opts, gold = [o for i, o in enumerate(opts) if i + 1 != e['gold']], ['?']
        # sometimes only one or two other people's words are there to compare with
        if r.random() < .3:
            k = r.choice([1, 2, 3])
            opts = [dict(o, raw=o['raw'][:k]) if 'raw' in o else dict(o, a=o['a'][:k]) for o in opts]
    return dict(typed=typed, gold=gold, prompt=e['prompt'], opts=opts, scene=e['id'], any_kind=True, no_move=True)


class Both:
    """What people typed, mixed with a bit of the old material."""

    def __init__(self, lessons, old, share, r):
        self.lessons, self.old, self.share, self.r = lessons, old, share, r

    def round(self):
        out = [example(e, self.r) for e in self.lessons]
        old = self.old.round()
        out += old[:int(len(out) * self.share / (1 - self.share))]
        out = [T.shuffled(e, self.r) for e in out]
        self.r.shuffle(out)
        return out


def exam(model, looks, lessons):
    """How sure it is of the best one, if that's right, and what's left for 'none'."""
    E = [example(e) for e in lessons]
    rows = []
    for (p, _), e in zip(T.chances(model, looks, E), lessons):
        best = int(p[:-1].argmax())
        rows.append((float(p[best]), best + 1 == e['gold'], e['gold'] == 0))
    return rows


def sure_enough(rows, most_asked=.14):
    """From how sure on does it go ahead? As right as possible, without asking more often than that. When it asks, the right one is nearly always among the three it shows."""
    best = None
    for t in [x / 100 for x in range(30, 91, 2)]:
        asks = sum(x[0] < t for x in rows) / len(rows)
        wrong = sum(x[0] >= t and not x[1] for x in rows) / len(rows)
        worth = -wrong - .25 * asks - 3 * max(0, asks - most_asked)
        if best is None or worth > best[0]:
            best = worth, t, asks, wrong
    print(f'goes ahead from {best[1]}: asks {100 * best[2]:.1f}%, wrong {100 * best[3]:.1f}%', flush=True)
    return best[1]


def say(name, rows):
    out = []
    for limit in (0, .4, .5, .6, .7):
        go = [x for x in rows if x[0] >= limit]
        out.append(f"{limit}: goes ahead {100 * len(go) / len(rows):.0f}%, right {100 * sum(x[1] for x in go) / max(1, len(go)):.1f}%")
    print(f'{name} ({len(rows)}): ' + ' | '.join(out), flush=True)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--steps', type=int, default=1500)
    a.add_argument('--device', default='mps')
    a.add_argument('--start', default=str(ROOT / 'data/reader.bin.gz'))
    a.add_argument('--out', default=str(ROOT / '.work/typed/reader.bin.gz'))
    a.add_argument('--speed', type=float, default=5e-5)
    a.add_argument('--share', type=float, default=.2, help='how much of the old material')
    a.add_argument('--batch', type=int, default=32)
    a.add_argument('--words', type=float, default=3., help='how much the word comparison counts at the start')
    a.add_argument('--compare', action='store_true', help='only checks the word comparison against the one in the page')
    a.add_argument('--like', default='', help='takes the limits and the honest numbers from this reader (one that was examined), for --all')
    a.add_argument('--all', action='store_true', help='keep nothing back. For the one that goes into the game')
    o = a.parse_args()
    torch.set_num_threads(3)
    r = random.Random(3)
    torch.manual_seed(3)
    began = time.time()
    L = json.load(open(ROOT / '.work/typed/lessons.json', encoding='utf8'))
    ids = sorted({e['id'] for e in L})
    away = set() if o.all else set(random.Random(9).sample(ids, max(1, len(ids) // 12)))
    # Two exams: a new person in simulations it has practiced (their lines there are kept back), and simulations it has never seen
    new_person = [e for e in L if e['v'] == 'c' and e['id'] not in away and hash_of(e['id']) % 8 == 0] if not o.all else []
    kept = {id(e) for e in new_person}
    learn = [e for e in L if e['id'] not in away and id(e) not in kept]
    strange = [e for e in L if e['id'] in away and e['v'] != '+']
    model, vocab = T.load(o.start)
    choices = T.not_in_test(json.load(open(ROOT / '.work/reader-choices.json', encoding='utf8')))
    taught, made = T.lessons(), T.made_up()
    choices += [dict(prompt=c['prompt'], opts=c['opts'], s=c['scene']) for c in made]
    taught += [dict(typed=t, gold=g, prompt=c['prompt'], opts=c['opts'], scene=c['scene'], blind=True, hard=False) for c in made for g, t in c['answers']]
    global WORDS
    looks, model = T.Looks(vocab), model.to(o.device)
    WORDS = Words(model, looks)
    model.words2 = torch.nn.Parameter(torch.tensor(o.words, device=o.device))
    model.word.weight.requires_grad_(False)  # so that the word comparison means the same before and after
    if o.compare:
        E = random.Random(4).sample(L, 300)
        d = sorted(((abs(c['s'] - WORDS.score(e['typed'], [c['t']] + c['a'] if 't' in c else c['raw'])), e['typed'], c) for e in E for c in e['C']), key=lambda x: -x[0])
        for x in d[:4]:
            print(round(x[0], 3), x[1], '|', x[2])
        d = [x[0] for x in d]
        print(f'the same number as in the page? off by {np.mean(d):.4f} on average, {np.max(d):.3f} at most')
        return
    print(f'{len(learn)} lessons from {len(ids) - len(away)} simulations, {len(new_person)} + {len(strange)} for the exams', flush=True)
    r2 = random.Random(1)
    some = lambda E, n=900: r2.sample(E, min(n, len(E)))
    new_person, strange = some(new_person), some(strange)
    if new_person:
        say('before, a new person', exam(model, looks, new_person))
        say('before, a new simulation', exam(model, looks, strange))
    if o.steps:
        T.train(model, looks, Both(learn, T.Material(choices, taught, r), o.share, r), o.steps, o.speed, batch=o.batch, part=8, say=50)
    T.round_off(model)
    if new_person:
        P = exam(model, looks, new_person)
        say('after, a new person', P)
        say('after, a new simulation', exam(model, looks, strange))
    tune = T.honest_test('tune')
    f = T.facts(T.chances(model, looks, tune), tune)
    limits = T.choose_limits(f)
    if new_person:
        limits = (sure_enough(exam(model, looks, new_person) + exam(model, looks, strange)), *limits[1:])
    rows = new_person and exam(model, looks, new_person) or []
    honest = dict(option=T.honest_line(np.array([x[0] for x in rows]), np.array([float(x[1]) for x in rows])) if rows else T.honest_line(f[:, 0], f[:, 3]), kind=T.honest_line(f[:, 1] * f[:, 2], f[:, 4]))
    print('the old honest test, tuned half:', T.percent(T.outcome(f, limits)), 'limits', limits, 'honest', honest)
    back = None  # sure enough for a reply. Less than for an option, because a reply doesn't decide anything
    if o.like:
        d = gzip.decompress(open(o.like, 'rb').read())
        h = json.loads(d[4:4 + struct.unpack('<I', d[:4])[0]])
        limits, honest, back = h['go'], h['honest'], h.get('back')
    size = T.save(model, vocab, limits, honest, o.out)
    data = gzip.decompress(open(o.out, 'rb').read())
    n = struct.unpack('<I', data[:4])[0]
    head = dict(json.loads(data[4:4 + n]), words2=round(float(model.words2.detach()), 3), **({'back': back} if back else {}))
    head = json.dumps(head, separators=(',', ':')).encode()
    open(o.out, 'wb').write(gzip.compress(struct.pack('<I', len(head)) + head + data[4 + n:], 9))
    print(f'{o.out}: {size / 1e6:.1f} MB, {(time.time() - began) / 60:.0f} minutes', flush=True)


def hash_of(s):
    h = 2166136261
    for c in s:
        h = (h ^ ord(c)) * 16777619 % 2 ** 32
    return h


if __name__ == '__main__':
    main()
