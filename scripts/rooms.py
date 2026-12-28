"""The background of every place: real recordings as loops without a seam, quiet and small.

    .work/ttsenv/bin/python scripts/rooms.py [name ...]     ->  data/rooms.json
    .work/ttsenv/bin/python scripts/rooms.py --hear         what the listening model takes them for

All of them are clips from FSD50K (Freesound recordings, on Hugging Face), CC0. docs/14-sound.md says who recorded them."""
import json, sys
import concurrent.futures
import numpy as np
from sfx import FSD, quieter
from soundkit import ROOT, SR, WORK, band, db, fetch, loudness, pack, read, seamless, unpack

OUT = ROOT / 'data/rooms.json'
# name: (what it is, clip, seconds, cut below, cut above, how much steady noise to take away in dB, how small)
LIST = {
    'birds': ('birds singing in a quiet garden', '245703', 13.5, 900, None, 8, '40k'),
    'birds2': ('birds singing in a quiet garden', '245702', 16.0, 900, None, 8, '40k'),
    'crickets': ('crickets on a quiet summer night', '202749', 9.0, 700, None, 4, '40k'),
    'street': ('a busy street', '212186', 13.0, 70, None, 0, '48k'),   # packed any smaller, it turns into an air conditioner
    'car': ('the inside of a moving car', '369245', 9.0, 60, 6000, 0, '32k'),
    'bus': ('the inside of a moving bus', '215685', 12.0, 70, 6000, 0, '32k'),
    'train': ('the inside of a moving subway train', '363737', 12.0, 70, 7000, 0, '32k'),
    'rain': ('rain falling outside', '101676', 9.0, 250, None, 0, '40k'),
    'rainin': ('rain on a window heard from inside', '243774', 9.0, 180, 8000, 0, '32k'),
    'air': ('an air conditioner', '119067', 5.8, 260, 5000, 0, '32k'),
}


def steadiest(x, secs):
    """The stretch where the least happens, so nobody hears it come around."""
    h = SR // 10
    e = db(np.sqrt(np.convolve(x ** 2, np.ones(h) / h, 'same')[::h] + 1e-14))
    n = int(secs * 10)
    cost = [np.std(e[a:a + n]) + .4 * (e[a:a + n].max() - np.median(e[a:a + n])) for a in range(max(1, len(e) - n + 1))]
    return int(np.argmin(cost)) * h


def make(name):
    say, clip, secs, low, high, much, bits = LIST[name]
    x = band(read(fetch(FSD.format('dev', clip), WORK / 'clips' / f'{clip}.wav')), low, None, 2)
    if high:
        x = band(x, None, high, 2)
    if much:
        x = quieter(x, much)
    blend = 1.6
    need = min(secs + blend, len(x) / SR - .05)
    a = steadiest(x, need)
    y, s, z = seamless(x[a:a + int(need * SR)], blend)
    y *= 10 ** ((-26 - loudness(y)) / 20)
    peak = np.abs(y).max()
    if peak > .9:
        y = np.tanh(y / peak * 1.4) / np.tanh(1.4) * .9
    return {'audio': pack(y, bits=bits), 'loop': [round(s, 4), round(z, 4)]}


def main():
    have = json.load(open(OUT)) if OUT.exists() else {}
    if sys.argv[1:2] == ['--hear']:
        sys.path.insert(0, str(ROOT / 'scripts/extra'))
        from listen import BAD, Ear
        labels = list(dict.fromkeys(v[0] for v in LIST.values())) + BAD + ['static noise', 'people talking', 'an airplane', 'a waterfall', 'wind', 'silence', 'a refrigerator']
        sounds = []
        for k, v in have.items():
            y, (a, b) = unpack(v['audio']), v['loop']
            sounds.append((k, np.tile(y[int(a * SR):int(b * SR)], 3)[int(4 * SR):int(14 * SR)]))   # across the seam
        for (k, _), p in zip(sounds, Ear().match([x for _, x in sounds], labels)):
            top = np.argsort(-p)[:3]
            worst = max(BAD, key=lambda b: p[labels.index(b)])
            print(f'{k:9s} ' + ', '.join(f'{labels[i]} {100 * p[i]:.0f}%' for i in top) + f'  | from the bad list: {worst} {100 * p[labels.index(worst)]:.2f}%')
        return
    names = sys.argv[1:] or list(LIST)
    with concurrent.futures.ThreadPoolExecutor(5) as ex:
        have.update(zip(names, ex.map(make, names)))
    OUT.write_text(json.dumps({k: have[k] for k in LIST if k in have}))
    print({k: (round(v['loop'][1] - v['loop'][0], 1), len(v['audio']) // 1024) for k, v in have.items()}, OUT.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
