"""The instruments the music is played on: a few real notes of each, evened out, shortened and packed.

    .work/ttsenv/bin/python scripts/notes.py              ->  data/notes.json
    .work/ttsenv/bin/python scripts/notes.py --pictures   also saves spectrograms next to the downloads

Piano      Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0 (needs a credit). Every third key, soft and medium.
Strings    VSCO 2 Community Edition by Versilian Studios, CC0. Cellos, violas and violins, held softly, as loops.
Trembling  the same players, for the tense moments.
Plucked    the same players, plucking.
Chimes     Versilian Community Sample Library, CC0. Hand chimes: soft metal bars, close to the glass sounds the game makes itself.

Every file starts with a click that is never played: players put the start of a packed file a few milliseconds off, and the game measures how much."""
import concurrent.futures, json, re, sys, urllib.parse
import numpy as np
from soundkit import ROOT, SR, WORK, band, db, fades, fetch, level, loudness, pack, picture, read, seamless

SRC = WORK / 'music/src'
SALAMANDER = 'https://raw.githubusercontent.com/sfzinstruments/SalamanderGrandPiano/master/Samples/'
VSCO = 'https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/Strings/'
VCSL = 'https://raw.githubusercontent.com/sgossner/VCSL/master/Idiophones/Struck Idiophones/Hand Chimes/'
CLICK = 0.05    # where the click sits, in seconds
GAP = 0.12

PIANO = 'A1 C2 D#2 F#2 A2 C3 D#3 F#3 A3 C4 D#4 F#4 A4 C5 D#5 F#5 A5 C6 D#6 F#6'.split()
# The Versilian names are an octave low (their C3 is middle C), so 12 gets added.
HELD = [('cello', 'E1'), ('cello', 'G1'), ('cello', 'B1'), ('cello', 'D2'), ('cello', 'F2'), ('cello', 'A2'), ('viola', 'D3'), ('viola', 'F3'), ('violin', 'A3'), ('violin', 'C4'), ('violin', 'E4'), ('violin', 'G4')]
PLUCKED = [('cello', n) for n in 'G1 B1 D2 F2 A2'.split()] + [('viola', 'D3'), ('viola', 'F3')] + [('violin', n) for n in 'A3 C4 E4 G4 B4'.split()]
# Bows that tremble. Only the middle of the keyboard and higher.
TREMBLING = [('viola', n) for n in 'G2 B2 D3 F3'.split()] + [('violin', n) for n in 'A3 C4 E4'.split()]
CHIMES = 'C3 E3 G#3 C4 E4 G#4 C5 E5'.split()
PATH = {'cello': 'Cello Section/susvib/susvib_{}_v1_1.wav', 'viola': 'Viola Section/susvib/ViolaEns_susvib_{}_v1_1.wav', 'violin': 'Violin Section/susVib/VlnEns_susVib_{}_v1.wav'}
TREMBLE = {'viola': ('Viola Section/trem/Violas_trem_{}_v1_rr1.wav', 'trem_Violas_trem_{}_v1_rr1.wav'), 'violin': ('Violin Section/Trem/VlnEns_Trem_{}_v1.wav', 'trem_VlnEns_Trem_{}_v1.wav')}
PICK = {'cello': 'Cello Section/pizzT/pizzT_{}_v1_RR1.wav', 'viola': 'Viola Section/pizz/ViolaEns_pizz_{}_v1_rr1.wav', 'violin': 'Violin Section/Pizz/VlnEns_Pizz_{}_v1_rr1.wav'}


def midi(name):
    """A4 is 69."""
    m = re.match(r'([A-G])(#?)(-?\d)', name)
    return {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[m[1]] + (1 if m[2] else 0) + 12 * (int(m[3]) + 1)


def get(url, name):
    return read(fetch(url[:8] + urllib.parse.quote(url[8:]), SRC / name), stereo=True)


def onset(x, share):
    return max(0, int(np.argmax(np.abs(x) > share * np.abs(x).max())) - int(0.004 * SR))


def struck(x, at=1.0):
    """One of the two microphones. Mixing them would cancel parts of the note, because they hang a hand's width apart. Take the one where the note rings longer."""
    best = None
    for c in range(2):
        y = band(x[:, c], 30)
        y = y[onset(y, 0.02):]
        ring = level(y, at, at + 0.5) - level(y, 0.02, 0.3)
        if best is None or ring + 0.25 * level(y, 0, 0.5) > best[0]:
            best = (ring + 0.25 * level(y, 0, 0.5), y)
    return best[1]


def even(notes, times, limit=5):
    """Makes neighbors fade alike: every note is nudged, a little and slowly, toward the average of the notes around it."""
    keys = sorted(notes)
    L = np.array([[level(notes[k], t, t + 0.12 + 0.2 * t) for t in times] for k in keys])
    L -= L[:, :1]
    W = np.exp(-0.5 * (np.subtract.outer(keys, keys) / 5.0) ** 2)
    want = (W @ L) / W.sum(1, keepdims=True)
    fix = np.clip((want - L) * 0.8, -limit, limit)
    out = {}
    for k, f in zip(keys, fix):
        t = np.arange(len(notes[k])) / SR
        out[k] = notes[k] * 10 ** (np.interp(t, times, f) / 20)
    return out


def ringing(x, longest, floor=-50):
    """Cut where nobody would hear it anymore, and let it fade out before that."""
    e = np.array([level(x, t, t + 0.1) for t in np.arange(0, longest, 0.1)])
    quiet = np.nonzero(e < e.max() + floor)[0]
    secs = min(longest, max(1.2, quiet[0] * 0.1 if len(quiet) else longest), len(x) / SR)
    y = x[:int(secs * SR)].copy()
    m = int(len(y) * 0.45)
    y[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    y[:int(0.002 * SR)] *= np.linspace(0, 1, int(0.002 * SR))
    return y


def same_loudness(x, target, first=0.6):
    return x * 10 ** ((target - loudness(x[:int(first * SR)])) / 20)


def held(x):
    """A held string note as a loop: the attack once, then around and around without a seam and without getting louder or softer."""
    c = max(range(2), key=lambda c: level(x[:, c], 1, 5) - 2 * np.std([level(x[:, c], t, t + 0.3) for t in np.arange(1.0, 5.5, 0.3)]))
    y = band(x[:, c], 70)
    y = y[onset(y, 0.08):]
    e = np.sqrt(np.convolve(y ** 2, np.hanning(int(0.5 * SR)) / np.hanning(int(0.5 * SR)).sum(), 'same') + 1e-12)
    g = np.clip(np.median(e[int(SR):int(5 * SR)]) / e, 0.35, 2.8)
    ease = np.clip(np.arange(len(y)) / SR / 0.45, 0, 1)
    y = y * g ** ease
    blend, long, start = 1.1, 3.1, 0.55
    best = None
    for off in np.arange(start, min(start + 0.9, len(y) / SR - long - blend - 0.05), 0.06):
        a = y[int(off * SR):int((off + blend) * SR)]
        for extra in np.arange(0, 0.35, 0.002):
            i = int((off + long + extra) * SR)
            b = y[i:i + len(a)]
            if len(b) < len(a):
                break
            r = float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9))
            if best is None or r > best[0]:
                best = (r, off, extra)
    r, off, extra = best
    whole, s, z = seamless(y[int(off * SR):int((off + long + extra + blend) * SR)], blend, 0.2)
    # `whole` begins with the end of the loop. In front of it goes the attack, blended in over the same stretch.
    n = int(0.2 * SR)
    head = y[:int((off + blend) * SR)].copy()
    k = np.linspace(0, 1, n)
    head[-n:] = head[-n:] * np.sqrt(1 - k) + whole[:n] * np.sqrt(k)
    out = np.concatenate([head, whole[n:]])
    shift = (len(head) - n) / SR
    out[:int(0.03 * SR)] *= np.linspace(0, 1, int(0.03 * SR))
    return out, shift + s, shift + z, r


def sprite(parts, bits):
    """All notes of one instrument in one file. parts: (key, sound, loop start, loop end) -> the file, and where everything is."""
    n = int(0.002 * SR)
    lead = np.zeros(int(0.3 * SR))
    lead[int(CLICK * SR) - n:int(CLICK * SR) + n] = 0.6 * np.hanning(2 * n) * np.cos(np.arange(-n, n) * 2 * np.pi * 3000 / SR)
    out, at, notes = [lead], len(lead), []
    for key, x, *loop in parts:
        notes.append([key, round(at / SR, 4), round(len(x) / SR, 3)] + [round(at / SR + t, 4) for t in loop])
        out += [x, np.zeros(int(GAP * SR))]
        at += len(x) + int(GAP * SR)
    y = np.concatenate(out)
    return {'audio': pack(y, bits=bits), 'click': CLICK, 'notes': notes}, y


def main():
    out, shown = {}, []

    def add(name, parts, bits):
        out[name], y = sprite(parts, bits)
        peak = max(float(np.abs(p[1]).max()) for p in parts)
        print(f'{name:8s} {len(parts):2d} notes, {len(y) / SR:5.1f} s, {len(out[name]["audio"]) // 1024:4d} KB as text, loudest sample {db(peak):.1f} dB', flush=True)
        shown.append((name, y))

    grid = [0.03, 0.15, 0.3, 0.6, 1.0, 1.6, 2.4, 3.4, 4.6, 6.0]
    ex = concurrent.futures.ThreadPoolExecutor(8)
    for name, layer in (('soft', 4), ('full', 8)):
        notes = dict(zip(map(midi, PIANO), ex.map(lambda n: struck(get(f'{SALAMANDER}{n}v{layer}.flac', f'piano_{n.replace("#", "s")}_v{layer}.flac')), PIANO)))
        notes = even(notes, grid)
        parts = []
        for k in sorted(notes):
            # The harder touch is for tunes, so it only needs the middle of the keyboard, and shorter notes.
            if name == 'full' and not 50 < k < 86:
                continue
            longest = float(np.interp(k, [33, 48, 60, 72, 84, 90], [6.2, 5.6, 4.8, 3.8, 2.6, 2.0])) * (0.75 if name == 'full' else 1)
            # Below the note itself there's only the thump of the key and the room.
            x = band(notes[k], 440 * 2 ** ((k - 69) / 12) * 0.5) if k > 50 else notes[k]
            parts.append((k, same_loudness(ringing(x, longest), -25)))
        add(name, parts, '48k')
    for name, players, where in (('strings', HELD, lambda who, n: (PATH[who].format(n), f'{who}_{n}.wav')), ('trembling', TREMBLING, lambda who, n: tuple(p.format(n) for p in TREMBLE[who]))):
        parts, found = [], ex.map(lambda h: held(get(VSCO + where(*h)[0], where(*h)[1])), players)
        for (who, n), (x, s, z, r) in zip(players, found):
            gain = 10 ** ((-25 - loudness(x[int(s * SR):int(z * SR)])) / 20)
            parts.append((midi(n) + 12, x * gain, s, z))
        add(name, parts, '48k')
    parts = [(midi(n) + 12, same_loudness(ringing(struck(get(VSCO + PICK[who].format(n), f'pizz_{n}.wav'), 0.15), 1.1, -42), -25, 0.3)) for who, n in PLUCKED]
    add('plucked', sorted(parts, key=lambda p: p[0]), '48k')
    parts = [(midi(n) + 12, same_loudness(ringing(struck(get(f'{VCSL}sus_{n}_r01_main.wav', f'chime_{n.replace("#", "s")}.wav')), float(np.interp(midi(n) + 12, [60, 76, 88], [5.0, 3.8, 2.4]))), -25)) for n in CHIMES]
    add('chimes', parts, '40k')
    to = ROOT / 'data/notes.json'
    to.write_text(json.dumps(out))
    print(to, to.stat().st_size // 1024, 'KB')
    if '--pictures' in sys.argv:
        print(picture(shown, WORK / 'music/notes.png', wide=1500))


if __name__ == '__main__':
    main()
