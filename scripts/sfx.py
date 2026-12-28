"""The sounds in the simulations: real recordings, cut to length, cleaned up a little, leveled and packed.

    .work/ttsenv/bin/python scripts/sfx.py                       every sound in the list  ->  data/sfx.json
    .work/ttsenv/bin/python scripts/sfx.py siren dog             only these
    .work/ttsenv/bin/python scripts/sfx.py --hear [name ...]     what the listening model takes the finished sounds for
    .work/ttsenv/bin/python scripts/sfx.py --try siren 159745@0.5 159754@10.8     and what it thinks of a few others

A number is a clip in FSD50K, a public collection of Freesound recordings on Hugging Face. 'usc:' is the sound library of the film school at USC, on the
Internet Archive. Everything used here is CC0 (public domain). docs/14-sound.md lists who recorded what.

Some sites with free sounds ask programs to stay out, like Freesound itself and BigSoundBank. If you want one of theirs, download it by hand, put it in
.work/sound/by-hand/<name>.mp3, and write 'hand:<name>' in the list."""
import concurrent.futures, json, re, sys, urllib.parse
import numpy as np
from scipy.signal import istft, resample_poly, stft
from soundkit import ROOT, SR, WORK, band, db, fades, fetch, loudest, pack, read, unpack

OUT = ROOT / 'data/sfx.json'
FSD = 'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{}/{}.wav'
VCSL = 'https://raw.githubusercontent.com/sgossner/VCSL/master/'
VSCO = 'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/'
USC = 'https://archive.org/download/'

# name: (what it is, clip, start, seconds, cut everything below this many hertz, how much steady noise to take away in dB)
LIST = {
    'baby': ('a baby crying', '151085', 7.65, 3.1, 150, 0),
    'door': ('a door closing', '327934', 2.57, 1.3, 60, 0),
    'slam': ('a door slamming', '361167', 1.88, 1.2, 40, 4),
    'horn': ('a car horn', '431841', 1.91, 1.1, 120, 0),
    'brakes': ('tires screeching', 'usc:SSE_Library_VEHICLES/SKID/VEHSkid_Several skids in parking structure; small_CS_USC.flac', 2.76, 1.9, 200, 0),
    'kettle': ('a kettle whistling', '265017', 6.2, 2.8, 400, 0),
    'knock': ('knocking on a door', '399663', 0.81, 1.7, 60, 0),
    'applause': ('applause', '393571', 5.12, 3.2, 150, 0),
    'glass': ('a drinking glass breaking on the floor', '378321', 0.98, 1.8, 250, 0),
    'doorbell': ('a doorbell', '203944', 0.03, 2.6, 200, 0),
    'thunder': ('thunder', '194849', 8.98, 4.2, 28, 0),
    'buzz': ('a phone vibrating on a table', '182857', 2.0, 1.2, 260, 0),
    'heartbeat': ('a heartbeat', 'usc:SSE_Library_HUMAN/HEARTBEAT/HMNHart_Human heartbeat_CS_USC.flac', 20.93, 3.3, 25, 0),
    'phone': ('a cell phone ringing', '112211', 0.97, 1.4, 250, 0),
    'siren': ('a police siren', '159743', 1.24, 3.8, 200, 0),
    'dog': ('a dog barking', '274471', 5.1, 2.9, 90, 6),
    'bell': ('a hotel reception desk bell being rung', '240649', 0.0, 2.6, 300, 6),
    'alarm': ('an alarm clock beeping', '119523', 0.0, 3.7, 400, 6),
    'register': ('a cash register', '387992', 0.1, 2.9, 120, 8),
    'train': ('a train arriving at a station', '160529', 2.2, 5.2, 90, 0),
    'whistle': ('a referee blowing a whistle', 'vcsl:Aerophones/Edge-blown Aerophones/Ball Whistle/Main_BallWhistle_Long-001.wav', 0.0, 1.7, 700, 0),
    'fireworks': ('fireworks', '14742', 4.8, 4.8, 40, 0),
    'microwave': ('a microwave oven beeping', '219506', 0.9, 3.0, 500, 8),
    'keys': ('keys jingling', '145383', 0.08, 1.9, 700, 6),
    'footsteps': ('footsteps on a wooden floor', '388509', 3.2, 3.1, 70, 9),
    'laugh': ('a group of people laughing', '138112', 1.5, 3.1, 120, 4),
    'cheer': ('a small group of people cheering', '139972', 0.0, 3.6, 150, 0),
    'dishes': ('dishes clattering in a kitchen sink', '51105', 1.6, 2.7, 150, 0),
    'water': ('water running from a kitchen tap', '104016', 0.5, 3.2, 150, 0),
    'typing': ('typing on a computer keyboard', '152887', 0.1, 2.9, 120, 6),
    'zipper': ('a zipper', '153413', 1.35, 2.3, 180, 6),
    'carstart': ('a car engine starting', '322552', 9.1, 3.4, 60, 0),
    'cardoor': ('a car door closing', '208695', 0.0, 0.62, 50, 0),
    'cat': ('a cat meowing', '214759', 14.1, 1.2, 250, 0),
    'cough': ('a person coughing', '181171', 1.5, 1.9, 100, 4),
    'sneeze': ('a person sneezing', '150231', 0.1, 1.2, 100, 0),
    'clock': ('a clock ticking', '232921', 15.4, 4.2, 250, 9),
    'clink': ('glasses clinking together', '426596', 0.15, 1.5, 600, 6),
    'pour': ('a drink being poured into a glass', '316686', 1.2, 3.0, 150, 6),
    'sizzle': ('food sizzling in a frying pan', '239639', 4.2, 3.4, 200, 0),
    'printer': ('an office printer', '330312', 5.4, 3.2, 120, 4),
    'flush': ('a toilet flushing', '167429', 0.2, 4.0, 90, 0),
    'paper': ('paper rustling', '378286', 2.3, 1.9, 300, 6),
    'drawer': ('a drawer being opened and closed', '319635', 0.1, 1.45, 90, 0),
    'chair': ('a chair scraping on the floor', '188204', 4.0, 1.6, 180, 4),
    'camera': ('a camera shutter', '119903', 0.52, 0.8, 300, 0),
    'elevator': ('an elevator arriving with a ding', '18768', 0.25, 3.1, 150, 6),
    'schoolbell': ('a school bell ringing', '323238', 0.0, 2.6, 400, 0),
    'churchbell': ('a church bell', '429175', 0.15, 4.8, 120, 6),
    'shopbell': ('small bells on a shop door', '378274', 12.6, 1.9, 1200, 9),
    'smokealarm': ('a smoke alarm beeping', '369847', 11.95, 3.0, 600, 6),
    'kids': ('children playing outside', '61503', 2.6, 4.2, 250, 4),
    'crash': ('a car crash', '346299', 3.55, 2.6, 45, 0),
    'creak': ('a creaking floorboard', '248258', 0.25, 2.2, 120, 6),
    'vacuum': ('a vacuum cleaner', '249575', 2.35, 3.4, 150, 0),
    'splash': ('somebody jumping into a swimming pool', '280220', 0.0, 2.3, 90, 0),
    'monitor': ('a heart monitor beeping in a hospital', 'made:monitor', 0, 3.9, 300, 0),
    'bass': ('muffled music from the apartment next door', 'made:party', 0, 4.4, 35, 0),
}


def quieter(x, much):
    """Takes away steady noise: whatever is there all the time, in every part of the clip."""
    f, t, S = stft(x, SR, nperseg=2048, noverlap=1536)
    mag = np.abs(S)
    floor = np.percentile(mag, 12, axis=1, keepdims=True) * 1.6
    g = np.clip((mag ** 2 - floor ** 2) / (mag ** 2 + 1e-12), 0, 1)
    g = np.maximum(g, 10 ** (-much / 20))
    for ax, n in ((0, 5), (1, 5)):   # smooth, or it chirps
        g = np.apply_along_axis(lambda v: np.convolve(v, np.hanning(n + 2)[1:-1] / np.hanning(n + 2).sum(), 'same'), ax, g)
    y = istft(S * g, SR, nperseg=2048, noverlap=1536)[1]
    return y[:len(x)] if len(y) >= len(x) else np.pad(y, (0, len(x) - len(y)))


def small_room(x, secs, tone=5000, wet=0.3, seed=3):
    r = np.random.default_rng(seed)
    n = int(secs * SR)
    ir = band(r.standard_normal(n) * np.exp(-np.linspace(0, 6.9, n)), 200, tone)
    y = np.convolve(x, ir / np.sqrt((ir ** 2).sum()))[:len(x)]
    return x + wet * y


def monitor():
    """A heart monitor is a small speaker playing a tone, so this is what comes out of the real thing: 960 hertz for a tenth of a second, 78 times a minute give
    or take, with a little of the room. The USC library has an EKG (SSE_Library_MACHINES/MEDICAL), but the listening model takes that for an alarm clock
    almost as often as for a heart monitor."""
    x, t0, r = np.zeros(int(4.2 * SR)), 0.05, np.random.default_rng(5)
    n = int(0.1 * SR)
    t = np.arange(n) / SR
    beep = np.sin(2 * np.pi * 960 * t) + 0.2 * np.sin(2 * np.pi * 1920 * t + 0.4) + 0.15 * np.sin(2 * np.pi * 2880 * t)
    beep *= np.minimum(1, np.minimum(np.arange(n) / (0.003 * SR), (n - np.arange(n)) / (0.006 * SR)))
    while t0 < 3.7:
        i = int(t0 * SR)
        x[i:i + n] += beep
        t0 += 60 / 78 * r.uniform(.985, 1.015)
    return small_room(band(x, 400, 7000), 0.25, 5000, 0.1)


def party():
    """A party on the other side of a wall. Our own four bars on real instruments (VSCO 2, VCSL, CC0): drums, a plucked bass, a clap. The wall leaves little more than the beat."""
    get = lambda lib, p, n: read(fetch((VSCO if lib else VCSL) + p.replace(' ', '%20').replace('#', '%23'), WORK / 'party' / n))
    kick = get(1, 'VSCO 1 Percussion/drums/bass/bdrum_muted_ff_1.wav', 'kick.wav')
    clap = get(0, 'Idiophones/Struck Idiophones/Claps/Clap_rr1.wav', 'clap.wav')
    hat = get(0, 'Idiophones/Struck Idiophones/Hi-Hat Cymbal/HiHat_HitC_v3_rr1_Mid.wav', 'hat.wav')
    low = get(1, 'Strings/Solo Contrabass/Pizz/BKCtbss_Pizz_A1_v1_rr1.wav', 'bass.wav')      # an A, 110 hertz
    x, beat = np.zeros(int(6.5 * SR)), 60 / 116

    def put(s, at, v, half=0, secs=None):
        y = resample_poly(s, 1000, int(round(1000 * 2 ** (half / 12)))) if half else s
        y = y[int(np.argmax(np.abs(y) > .1 * np.abs(y).max())):]
        y = fades(y[:int((secs or len(y) / SR) * SR)], .001, .06) / np.abs(y).max() * v
        i = int(at * SR)
        x[i:i + len(y)] += y[:len(x) - i]
    for b in range(12):
        put(kick, b * beat, 1.0)
        put(hat, (b + .5) * beat, .5)
        if b % 2:
            put(clap, b * beat, .8)
        for off, half in ((0, 0), (.75, 0), (1.5, 3), (1.75, 5)) if b % 2 == 0 else ():
            put(low, (b + off) * beat, .85, half + (0 if b % 8 < 4 else -2), .4)
    y = band(band(x, None, 420, 2), None, 900, 1) + .05 * band(x, 700, 1800, 2)
    return small_room(y, .5, 700, .5)


def source(where):
    if where.startswith('made:'):
        return {'monitor': monitor, 'party': party}[where[5:]]()
    if where.startswith('vcsl:'):
        return read(fetch(VCSL + where[5:].replace(' ', '%20'), WORK / 'clips' / where.rsplit('/', 1)[1]))
    if where.startswith('usc:'):
        return read(fetch(USC + urllib.parse.quote(where[4:]), WORK / 'clips' / (re.sub(r'\W+', '-', where.rsplit('/', 1)[1][:-5]) + '.flac')))
    if where.startswith('hand:'):
        return read(WORK / 'by-hand' / (where[5:] + '.mp3'))
    to = WORK / 'clips' / f'{where}.wav'
    try:
        return read(fetch(FSD.format('dev', where), to))
    except Exception:
        return read(fetch(FSD.format('eval', where), to))


def finish(where, start, secs, low, much):
    x = band(source(where), low)
    a = int(start * SR)
    if much:   # look at a longer piece to know what the steady noise is
        lead = min(a, SR)
        x = quieter(x[a - lead:a + int((secs + 1) * SR)], much)[lead:]
    else:
        x = x[a:]
    x = fades(x[:int(secs * SR)], .006, min(.8, secs * .28), 1.4)
    # Loud moments are rounded off a little, so everything can sit at the same loudness without a peak sticking out.
    x = x / (np.abs(x).max() + 1e-9)
    gain = 10 ** ((-17 - loudest(x)) / 20)
    y = np.tanh(x * gain * 1.1) / 1.1
    return y / max(1, np.abs(y).max() / .89)


def ears():
    sys.path.insert(0, str(ROOT / 'scripts/extra'))
    from listen import BAD, Ear
    return Ear(), BAD


def hear(sounds, words, ear, bad):
    """Every sound against what all the others are, plus everything it mustn't sound like."""
    labels = list(dict.fromkeys(words.values())) + bad + ['static noise', 'people talking', 'music', 'wind', 'a car passing by']
    P = ear.match([x for _, x in sounds], labels)
    for (name, x), p in zip(sounds, P):
        want = labels.index(words[name]) if name in words else -1
        top = np.argsort(-p)[:3]
        worst = max(range(len(labels) - 5 - len(bad), len(labels) - 5), key=lambda i: p[i])
        yes = 'yes' if top[0] == want else 'NO '
        print(f'{name:11s} {yes} {100 * p[want]:4.0f}%  {len(x) / SR:3.1f} s  {loudest(x):6.1f} LUFS  | ' + ', '.join(f'{labels[i]} {100 * p[i]:.0f}%' for i in top) + f' | worst: {labels[worst]} {100 * p[worst]:.1f}%', flush=True)


def main():
    args = sys.argv[1:]
    words = {k: v[0] for k, v in LIST.items()}
    have = json.load(open(OUT)) if OUT.exists() else {}
    if args[:1] == ['--try']:
        name, say = args[1], words[args[1]]
        _, _, _, secs, low, much = LIST[name]
        picks = [(p, finish(p.split('@')[0], float(p.split('@')[1]), secs, low, much)) for p in args[2:]]
        ear, bad = ears()
        return hear(picks, {**{p: say for p, _ in picks}, **words}, ear, bad)
    if args[:1] == ['--hear']:
        names = args[1:] or list(have)
        ear, bad = ears()
        return hear([(n, unpack(have[n])) for n in names], words, ear, bad)
    names = args or list(LIST)
    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        done = dict(zip(names, ex.map(lambda n: pack(finish(*LIST[n][1:])), names)))
    out = {n: done.get(n) or have.get(n) for n in LIST if n in done or n in have}
    OUT.write_text(json.dumps(out))
    print(len(names), 'made,', len(out), 'in all,', OUT.stat().st_size // 1024, 'KB. Biggest:', ', '.join(f'{k} {len(v) // 1024}' for k, v in sorted(out.items(), key=lambda kv: -len(kv[1]))[:6]))


if __name__ == '__main__':
    main()
