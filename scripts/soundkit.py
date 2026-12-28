"""What the sound scripts share: reading, loudness, seamless loops, packing, pictures. Everything is one channel at 48 kHz until it's packed."""
import base64, os, pathlib, subprocess, tempfile, urllib.request
import numpy as np
from scipy.signal import butter, lfilter, resample_poly, sosfilt

SR = 48000
ROOT = pathlib.Path(__file__).resolve().parent.parent
# Downloads and the listening model live in the project's own .work folder. A working copy further down (.work/team/<name>) finds them there too.
HOME = next((p for p in [ROOT, *ROOT.parents] if (p / '.work/hf').exists()), ROOT)
WORK = HOME / '.work/sound'


def fetch(url, to):
    """Download once. Only from places that allow it: Hugging Face, GitHub, Wikimedia Commons, the Internet Archive."""
    to = pathlib.Path(to)
    if to.exists() and to.stat().st_size > 1000:
        return to
    to.parent.mkdir(parents=True, exist_ok=True)
    ask = urllib.request.Request(url, headers={'User-Agent': 'game-sound-fetch/1.0'})
    to.write_bytes(urllib.request.urlopen(ask, timeout=90).read())
    return to


def read(path, secs=None, stereo=False):
    """Any sound file at 48 kHz. One channel, or two columns if you ask for stereo."""
    cmd = ['ffmpeg', '-loglevel', 'error', '-i', str(path)] + (['-t', str(secs)] if secs else [])
    raw = subprocess.run(cmd + ['-f', 'f32le', '-ac', '2' if stereo else '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).copy()
    return x.reshape(-1, 2) if stereo else x


def db(v):
    return 20 * np.log10(np.maximum(np.asarray(v, float), 1e-9))


def level(x, a=0, b=None):
    """Average loudness in dB between two times in seconds."""
    y = x[int(a * SR):None if b is None else int(b * SR)]
    return float(db(np.sqrt(np.mean(np.square(y, dtype=float)) + 1e-18))) if len(y) else -120.0


def ear_curve(x, sr=SR):
    """The filter broadcasters use, so numbers match what people hear: less bass, a bit more treble (ITU-R BS.1770, worked out for any sample rate)."""
    def shelf(f0, gain, q):
        k, vh = np.tan(np.pi * f0 / sr), 10 ** (gain / 20)
        vb, a0 = vh ** 0.4996667741545416, 1 + k / q + k * k
        return [(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0]
    b, a = shelf(1681.974450955533, 3.999843853973347, 0.7071752369554196)
    k, q = np.tan(np.pi * 38.13547087602444 / sr), 0.5003270373238773
    a0 = 1 + k / q + k * k
    return lfilter([1, -2, 1], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0], lfilter(b, a, x))


def loudness(x, sr=SR, block=0.4):
    """How loud it is to people, in LUFS, leaving out the silence. For anything shorter than 0.4 seconds, the whole thing counts as one block."""
    y = np.square(ear_curve(np.asarray(x, float), sr))
    n = int(block * sr)
    if len(y) <= n:
        return float(-0.691 + 10 * np.log10(y.mean() + 1e-12))
    c = np.concatenate([[0], np.cumsum(y)])
    at = np.arange(0, len(y) - n + 1, n // 4)
    p = (c[at + n] - c[at]) / n
    l = -0.691 + 10 * np.log10(p + 1e-12)
    p = p[l > -70]
    if not len(p):
        return -70.0
    p = p[-0.691 + 10 * np.log10(p) > -0.691 + 10 * np.log10(p.mean()) - 10]
    return float(-0.691 + 10 * np.log10(p.mean()))


def loudest(x, sr=SR, block=0.4):
    """The loudest 0.4 seconds, in LUFS."""
    y = np.square(ear_curve(np.asarray(x, float), sr))
    n = min(len(y), int(block * sr))
    c = np.concatenate([[0], np.cumsum(y)])
    p = (c[n:] - c[:-n]) / n
    return float(-0.691 + 10 * np.log10(p.max() + 1e-12))


def band(x, lo=None, hi=None, order=2):
    kind, f = ('bandpass', [lo, hi]) if lo and hi else ('highpass', lo) if lo else ('lowpass', hi)
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)


def fades(x, a=0.004, z=0.3, curve=1.6):
    y = x.copy()
    n, m = max(1, int(a * SR)), max(1, min(len(y), int(z * SR)))
    y[:n] *= np.linspace(0, 1, n)
    y[-m:] *= np.linspace(1, 0, m) ** curve
    return y


def seamless(x, blend, spare=0.25):
    """A loop without a seam: the end is blended into what comes before the start. A bit more is added on both sides, so it doesn't matter
    that players put the start of a packed file a few milliseconds off. Returns the sound, and where the loop starts and ends in seconds."""
    n, s = int(blend * SR), int(spare * SR)
    body = x[n:].copy()
    k = np.linspace(0, 1, n)
    # If both sides are alike they add up, if they aren't they don't. This keeps the loudness level either way.
    r = float(np.clip(np.dot(x[:n], x[-n:]) / (np.linalg.norm(x[:n]) * np.linalg.norm(x[-n:]) + 1e-9), 0, 1))
    up, down = k ** (0.5 + 0.5 * r), (1 - k) ** (0.5 + 0.5 * r)
    body[-n:] = x[-n:] * down + x[:n] * up
    return np.concatenate([body[-s:], body, body[:s]]), s / SR, (s + len(body)) / SR


def pack(x, rate=32000, bits='48k'):
    """AAC in an MP4 box, as text. It plays in Chrome and in WebKit."""
    y = np.clip(resample_poly(x, rate // 8000, SR // 8000), -1, 1).astype('<f4')
    with tempfile.NamedTemporaryFile(suffix='.m4a') as f:
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-c:a', 'aac_at', '-b:a', bits, '-movflags', '+faststart', '-map_metadata', '-1', f.name], input=y.tobytes(), check=True)
        return base64.b64encode(open(f.name, 'rb').read()).decode()


def unpack(text):
    with tempfile.NamedTemporaryFile(suffix='.m4a') as f:
        f.write(base64.b64decode(text)); f.flush()
        return read(f.name)


def picture(rows, to, wide=900, tall=150, top=12000, secs=None):
    """Spectrograms under each other, with names: time to the right, pitch upward (200 Hz to 12 kHz, the way ears space it), bright is loud."""
    from PIL import Image, ImageDraw
    im = Image.new('RGB', (wide + 10, (tall + 18) * len(rows)), '#070b10')
    d = ImageDraw.Draw(im)
    for r, (name, x) in enumerate(rows):
        n = 2048
        hop = max(1, int((secs * SR if secs else len(x)) / wide))
        pad = np.concatenate([np.zeros(n // 2), x, np.zeros(n)])
        cols = min(wide, max(1, len(x) // hop))
        S = np.stack([np.abs(np.fft.rfft(pad[i * hop:i * hop + n] * np.hanning(n))) for i in range(cols)], 1)
        f = np.geomspace(60, top, tall)
        S = db(S[np.clip(np.round(f * n / SR).astype(int), 1, n // 2)])
        v = np.clip((S - S.max() + 75) / 75, 0, 1)[::-1]
        rgb = np.stack([v ** 1.6 * 255, v ** 1.1 * 225, 40 + v ** .7 * 200], -1) * (v[..., None] > 0)
        im.paste(Image.fromarray(rgb.astype(np.uint8)), (5, r * (tall + 18) + 16))
        d.text((6, r * (tall + 18) + 2), name, fill='#9fe2ff')
    im.save(to)
    return to
