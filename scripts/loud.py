"""How loud everything is, compared with people talking. Run it after changing any sound.

    .work/ttsenv/bin/python scripts/loud.py              records everything through the game's own mixer (a hidden Chrome, nothing is played) and prints a table
    .work/ttsenv/bin/python scripts/loud.py --measure    only measures what was recorded last time
    .work/ttsenv/bin/python scripts/loud.py sfx music    only some of it: sfx, ui, rooms, music, mix, packs

Loudness is in LUFS, the way broadcasters measure it: 10 more sounds about twice as loud. The rules, at the settings a new player has:
  nothing is louder than somebody talking, except a slam, thunder, breaking glass and a crash
  the background stays at least 14 dB under the voices, and the music at least 12 while somebody talks
  nothing clips, and no place or mood is suddenly much louder than another"""
import base64, concurrent.futures, glob, json, os, re, subprocess, sys
import numpy as np
from soundkit import HOME, ROOT, SR, db, loudest, loudness, read

OUT = HOME / '.work/sound/out'
LOUD_ON_PURPOSE = {'slam': 5, 'thunder': 5, 'glass': 4, 'crash': 5, 'fireworks': 2, 'smokealarm': 1, 'horn': 1, 'brakes': 1, 'baby': 1, 'applause': 1, 'cheer': 1}
JOBS = {'sfx': [['sfx']], 'ui': [['ui']], 'rooms': [['rooms']], 'music': [['music', '--secs', '20']], 'mix': [['mix', 'the-call', 'tender', 'tense'], ['mix', 'the-cartwheel', 'hopeful', 'playful'], ['mix', 'nico-2am', 'dark', '--music', '1']]}
bad = []


def row(kind, name, x, limit, against, note=''):
    """One line of the table. `limit` is how far above (or below) the voices it may go."""
    l, m, p = loudest(x), loudness(x), float(db(np.abs(x).max()))
    value = m if kind in ('rooms', 'music') else l
    wrong = []
    if value - against > limit:
        wrong.append(f'{value - against - limit:.1f} dB too loud')
    if p > -0.3:
        wrong.append('clips')
    if value < -62 and p < -42:
        wrong.append('hardly there')
    if wrong:
        bad.append(f'{kind} {name}')
    print(f'{kind:6s} {name:14s} {m:7.1f} {l:9.1f} {p:7.1f} {value - against:+8.1f}   {", ".join(wrong) or "ok"} {note}')
    return value


def packs():
    """The voices as they are in the files: the first 40 seconds of every simulation."""
    folder = next(p for p in [ROOT / 'dist/voice', HOME / 'dist/voice'] if len(list(p.glob('[!.]*.js'))) > 20 or p == HOME / 'dist/voice')

    def one(f):
        text = f.read_text()
        at = json.loads(re.search(r'\{.*?\}(?=,")', text)[0])
        raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-t', '40', '-i', '-', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], input=base64.b64decode(text[text.index('},"') + 3:text.rindex('"')]), capture_output=True).stdout
        x = np.frombuffer(raw, np.float32)
        lines = [loudness(x[int(a * SR):int((a + d) * SR)]) for a, d in at.values() if a + d < 39 and d > .5]
        return f.stem, float(np.mean(lines)), min(lines), max(lines), float(db(np.abs(x).max()))
    with concurrent.futures.ThreadPoolExecutor(8) as ex:
        R = list(ex.map(one, sorted(folder.glob('[!.]*.js'))))
    mean = np.array([r[1] for r in R])
    print(f'\nvoices in {len(R)} packs: average line {mean.mean():.1f} LUFS, quietest pack {mean.min():.1f} ({R[int(mean.argmin())][0]}), loudest {mean.max():.1f} ({R[int(mean.argmax())][0]}); '
          f'single lines from {min(r[2] for r in R):.1f} to {max(r[3] for r in R):.1f}; highest peak {max(r[4] for r in R):.1f} dB')
    if mean.max() - mean.min() > 6:
        bad.append('voice packs differ by more than 6 dB')


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')] or [*JOBS, 'packs']
    if '--measure' not in sys.argv:
        for k in args:
            for job in JOBS.get(k, []):
                subprocess.run(['nice', '-n', '10', 'node', str(ROOT / 'scripts/hear.mjs'), *job], check=True, env={**os.environ})
    files = lambda pattern: sorted(OUT.glob(pattern))
    # What everything is measured against: people talking, through the same mixer.
    talk = []
    for f in files('mix-*-voices.wav'):
        x, info = read(f), json.loads((OUT / (f.stem[:-7] + '.json')).read_text())
        talk += [loudness(x[int(a * SR):int(b * SR)]) for a, b in info['at']]
    if not talk:
        sys.exit('Nobody was recorded talking, so there is nothing to compare with. Run: scripts/loud.py mix')
    voice = float(np.mean(talk))
    top = voice + 2   # the loud moments of an ordinary line
    print(f'somebody talking: {voice:.1f} LUFS ({len(talk)} lines)\n\nkind   name           average   loudest    peak  vs voice')
    levels = {'rooms': {}, 'music': {}}
    for f in files('sfx-*.wav') if 'sfx' in args else []:
        name = f.stem[4:]
        row('sfx', name, read(f), LOUD_ON_PURPOSE.get(name, 0), top)
    for f in files('ui-*.wav') if 'ui' in args else []:
        row('ui', f.stem[3:], read(f), -3, top)
    for kind, limit in (('rooms', -14), ('music', -8)):
        for f in files(f'{kind}-*.wav') if kind in args else []:
            levels[kind][f.stem[len(kind) + 1:]] = row(kind, f.stem[len(kind) + 1:], read(f)[SR * 3:], limit, voice)
        L = levels[kind]
        if L:
            lo, hi = min(L, key=L.get), max(L, key=L.get)
            print(f'       {kind}: {L[hi] - L[lo]:.1f} dB between the quietest ({lo}) and the loudest ({hi})')
            if L[hi] - L[lo] > 14:
                bad.append(f'{kind} differ too much')
    for f in files('mix-*-music.wav') if 'mix' in args else []:
        info, name = json.loads((OUT / (f.stem[:-6] + '.json')).read_text()), f.stem[4:-6]
        m, v, every = read(f), read(OUT / (f.stem[:-6] + '-voices.wav')), read(OUT / (f.stem[:-6] + '-all.wav'))
        gaps = []
        for a, b in info['at']:
            cut = lambda x: loudness(x[int((a + .2) * SR):int(b * SR)])
            gaps.append(cut(v) - cut(m))
        before = np.sqrt(np.mean(m[int(1.5 * SR):int(2.9 * SR)] ** 2) + 1e-12)
        ok = min(gaps) >= 12 and np.abs(every).max() < .97
        print(f'mix    {name}: voices {np.mean(gaps):.1f} dB above the music on average, never less than {min(gaps):.1f}; highest peak {db(np.abs(every).max()):.1f} dB   {"ok" if ok else "TOO CLOSE"}')
        if not ok:
            bad.append(f'mix {name}')
    if 'packs' in args:
        packs()
    print('\n' + ('WRONG: ' + '; '.join(bad) if bad else 'all good'))


if __name__ == '__main__':
    main()
