"""Crowd noise made out of the game's own voices: dozens of recorded lines on top of each other, in a loop, so nobody can make out a word.
.work/ttsenv/bin/python scripts/walla.py   ->  data/walla.json   (crowd, room, muffled, tv: small AAC clips)"""
import base64, json, pathlib, sqlite3, subprocess, tempfile
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
ROOT = pathlib.Path(__file__).resolve().parent.parent; SR = 24000; R = np.random.default_rng(7)
lines = {f'{s}/{k}': v for s, L in json.load(open(ROOT / '.work/tts/lines.json')).items() for k, v in L.items()}
db = sqlite3.connect(f'file:{ROOT}/.work/tts/takes.db?mode=ro', uri=True); full = {k.rsplit(':', 1)[0]: k for (k,) in db.execute('select key from takes')}
KIDS = ('dot', 'cal', 'kid', 'teen')
def pick(n, moods, who=None):
    ks = [k for k, v in lines.items() if k in full and v['mood'] in moods and not v['who'].startswith(KIDS) and len(v['text']) > 60 and (who is None or v['who'] in who)]; R.shuffle(ks); out = []
    for k in ks:
        r = db.execute('select pcm from takes where key=?', (full[k],)).fetchone()
        if not r: continue
        x = np.frombuffer(r[0], '<i2').astype(np.float32) / 32768 if len(r[0]) % 2 == 0 else None
        if x is None or len(x) < SR: continue
        out.append(x / (np.sqrt(np.mean(x ** 2)) + 1e-6) * .06)
        if len(out) == n: break
    return out
def band(x, lo, hi, order=4): return sosfilt(butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), x)
def room(x, secs, wet):
    n = int(SR * secs); ir = R.standard_normal(n) * np.exp(-np.linspace(0, 6.5, n)); ir = band(ir, 200, 4000, 2); ir /= np.sqrt(np.sum(ir ** 2)); y = fftconvolve(np.concatenate([x, x]), ir)[len(x):2 * len(x)]; return x * (1 - wet) + y * wet
def layer(voices, secs, repeat, lo, hi, verb, wet):
    n = int(SR * secs); out = np.zeros(n, np.float32)
    for v in voices:
        for _ in range(repeat): i = (R.integers(n) + np.arange(len(v))) % n; np.add.at(out, i, v * R.uniform(.35, 1) * np.concatenate([np.linspace(0, 1, 400), np.ones(len(v) - 800), np.linspace(1, 0, 400)]))
    y = room(np.concatenate([out, out]), verb, wet)[n:]; y = band(np.concatenate([y, y]), lo, hi)[n:]; return y / np.max(np.abs(y)) * .8
def aac(x):
    with tempfile.NamedTemporaryFile(suffix='.m4a') as f:
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '40k', '-movflags', '+faststart', f.name], input=(np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(), check=True); return base64.b64encode(open(f.name, 'rb').read()).decode()
CALM = {'neutral', 'warm', 'amused', 'playful', 'thoughtful', 'curious', 'happy', 'tired'}; MAD = {'angry', 'furious', 'annoyed', 'hurt'}
clips = {
    'crowd': layer(pick(44, CALM), 9, 2, 170, 3600, .7, .45), 'room': layer(pick(13, CALM), 11, 1, 180, 2700, .5, .5),
    'muffled': layer(pick(5, MAD, {'remy:she'}) + pick(5, MAD, {'nico', 'dad', 'bram', 'man'}), 9, 1, 90, 460, .35, .5), 'tv': layer(pick(5, CALM), 8, 1, 380, 2600, .15, .25),
}
if __name__ == '__main__':
    json.dump({k: aac(v) for k, v in clips.items()}, open(ROOT / 'data/walla.json', 'w')); print({k: round(len(v) / SR, 1) for k, v in clips.items()}, (ROOT / 'data/walla.json').stat().st_size // 1024, 'KB')
