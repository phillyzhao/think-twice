"""An open-source listening model (LAION CLAP) says what a sound resembles, because the person building this can't hear.

.work/ttsenv/bin/python scripts/extra/listen.py file.wav ...      how much each one sounds like a fart, and its three best matches

Other scripts use it as a module: `ear = Ear()` once (about 2 GB of memory), then `ear.match(sounds, labels)` for as many sounds as they like."""
import os, pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
# The model sits in the project's own .work folder. A working copy further down (.work/team/<name>) finds it there too.
HOME = next((p for p in [ROOT, *ROOT.parents] if (p / '.work/hf').exists()), ROOT)
os.environ.setdefault('HF_HOME', str(HOME / '.work/hf'))
os.environ['HF_HUB_DISABLE_TELEMETRY'] = '1'
os.environ['HF_HUB_OFFLINE'] = '1'
import numpy as np

SR = 48000
NAME = 'laion/larger_clap_general'
# What nothing in this game may sound like. The first loading sounds did.
BAD = ['a fart', 'a whoopee cushion', 'flatulence', 'a burp', 'an electric buzzer', 'a low buzzing hum', 'a deep rumbling bass']
SAY = BAD + ['a wind chime', 'glass bells ringing softly', 'a magical sparkle sound effect', 'a soft synthesizer pad', 'an ambient science fiction interface sound',
             'a whoosh', 'an engine', 'a phone vibrating on a table', 'a phone ringing', 'people talking in a crowded restaurant', 'muffled voices arguing in another room',
             'a television in the background', 'a baby crying', 'a dog barking', 'a door closing', 'a car horn', 'tires screeching', 'a train passing', 'a kettle whistling',
             'a police siren', 'applause', 'breaking glass', 'knocking on a door', 'a doorbell', 'thunder', 'an alarm', 'a cash register', 'a heartbeat', 'a whistle',
             'static noise', 'a xylophone', 'a church bell', 'calm piano music', 'tense string music']


def read(path, secs=60):
    """Any sound file, as one channel at 48 kHz."""
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(path), '-t', str(secs), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()


class Ear:
    def __init__(self):
        import torch
        from transformers import ClapModel, ClapProcessor
        self.torch = torch
        self.dev = 'mps' if torch.backends.mps.is_available() else 'cpu'
        self.proc = ClapProcessor.from_pretrained(NAME)
        self.model = ClapModel.from_pretrained(NAME).eval().to(self.dev)
        self.scale = float(self.model.logit_scale_a.exp())

    def _unit(self, out):
        x = out if isinstance(out, self.torch.Tensor) else out.pooler_output
        return (x / x.norm(dim=-1, keepdim=True)).float().cpu().numpy()

    def words(self, labels, how='This is the sound of {}'):
        with self.torch.no_grad():
            return self._unit(self.model.get_text_features(**self.proc(text=[how.format(s) for s in labels], return_tensors='pt', padding=True).to(self.dev)))

    def hear(self, sounds, batch=16):
        """One row of numbers per sound, all at the same loudness."""
        rows = []
        for i in range(0, len(sounds), batch):
            part = [(x / (np.abs(x).max() + 1e-6) * .8).astype(np.float32) for x in sounds[i:i + batch]]
            with self.torch.no_grad():
                rows.append(self._unit(self.model.get_audio_features(**self.proc(audio=part, sampling_rate=SR, return_tensors='pt').to(self.dev))))
        return np.concatenate(rows)

    def match(self, sounds, labels, how='This is the sound of {}'):
        """How likely each label is for each sound: a row per sound, a column per label, every row adds up to 1."""
        s = self.hear(sounds) @ self.words(labels, how).T * self.scale
        s = np.exp(s - s.max(1, keepdims=True))
        return s / s.sum(1, keepdims=True)


if __name__ == '__main__':
    ear = Ear()
    files = sys.argv[1:]
    for f, p in zip(files, ear.match([read(f) for f in files], SAY)):
        top = np.argsort(-p)[:3]
        print(f'{pathlib.Path(f).stem:20s} fart {100 * p[:3].sum():5.1f}%  | ' + ', '.join(f'{SAY[i]} {100 * p[i]:.0f}%' for i in top))
