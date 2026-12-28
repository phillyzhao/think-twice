"""What the listening model makes of the music. First: node scripts/hear.mjs music --secs 24
    .work/ttsenv/bin/python scripts/extra/listen_music.py [mood ...]
It gets a long list of words for music and has to pick, without knowing which mood it's hearing."""
import glob, pathlib, sys
import numpy as np
from listen import BAD, HOME, SR, Ear, read

GOOD = ['calm piano music', 'soft piano and strings from a film', 'sad piano music', 'hopeful, uplifting piano music', 'melancholic music', 'music for a romantic scene',
        'emotional film music', 'mysterious music', 'ambient music', 'meditation music', 'tense strings', 'suspense music', 'dissonant strings', 'warm string orchestra',
        'plucked strings', 'light, playful music', 'comedy music, sneaky', 'funeral music', 'a lullaby', 'a waltz']
ROUGH = ['somebody hitting random piano keys', 'an out of tune piano', 'a computer playing beeps', 'a synthesizer drone', 'static noise', 'a broken music box', 'video game music', 'elevator music']


def main():
    names = sys.argv[1:] or sorted(pathlib.Path(f).stem[6:] for f in glob.glob(str(HOME / '.work/sound/out/music-*.wav')))
    ear, labels = Ear(), GOOD + ROUGH + BAD
    parts, who = [], []
    for n in names:
        x = read(HOME / f'.work/sound/out/music-{n}.wav')
        for a in range(0, max(1, len(x) - 9 * SR), 7 * SR):
            parts.append(x[a:a + 10 * SR])
            who.append(n)
    P = ear.match(parts, labels, '{}')
    for n in names:
        p = P[[i for i, w in enumerate(who) if w == n]].mean(0)
        g, r = len(GOOD), len(GOOD) + len(ROUGH)
        worst = max(range(r, len(labels)), key=lambda i: p[i])
        rough = max(range(g, r), key=lambda i: p[i])
        first = ', '.join(f'{labels[i]} {100 * p[i]:.0f}%' for i in np.argsort(-p)[:4])
        print(f'{n:9s} real music {100 * p[:g].sum():5.1f}%  | {first}  | roughest guess: {labels[rough]} {100 * p[rough]:.1f}%'
              f'  | from the bad list: {labels[worst]} {100 * p[worst]:.2f}%')


if __name__ == '__main__':
    main()
