"""Clean wind and hiss off a phone video's voice. Keeps the voice in time with the lips.

    python3 clean_voice.py in.mp4 voice.wav [--strength 14] [--gentle-until 1.7]

--strength      how many dB the noise is lowered. 14 kept every word in our test; 24 and up started eating words.
--gentle-until  seconds at the start that only get light cleanup (fast opening words suffer first). 0 = off.
"""
import argparse, os, pathlib, subprocess, tempfile, wave
import numpy as np

SR = 48000
CACHE = pathlib.Path(os.environ.get('VIDEO_TOOLS', pathlib.Path.home() / '.cache/video-tools'))


def read(path):
    with wave.open(str(path)) as w:
        return np.frombuffer(w.readframes(w.getnframes()), '<i2').astype('f4')


def aligned(x, ref):
    """Shift x so it lines up with ref (noise filters add a small delay)."""
    n = min(len(x), len(ref)); x, ref = x[:n], ref[:n]
    c = np.fft.irfft(np.fft.rfft(x, 2 * n) * np.conj(np.fft.rfft(ref, 2 * n)))
    k = int(c.argmax()); k = k if k < n else k - 2 * n
    y = np.zeros_like(x)
    if k > 0: y[:n - k] = x[k:]
    elif k < 0: y[-k:] = x[:n + k]
    else: y[:] = x
    return y


def main():
    p = argparse.ArgumentParser(); p.add_argument('src'); p.add_argument('out')
    p.add_argument('--strength', type=float, default=14); p.add_argument('--gentle-until', type=float, default=1.7)
    a = p.parse_args()
    tool = CACHE / 'deep-filter'
    if not tool.exists(): raise SystemExit('Run ./install.sh first')
    with tempfile.TemporaryDirectory() as d:
        d = pathlib.Path(d); raw, light = d / 'raw.wav', d / 'light.wav'
        ff = ['ffmpeg', '-v', 'error', '-y', '-i', a.src, '-vn', '-ac', '1', '-ar', str(SR)]
        subprocess.run(ff + ['-c:a', 'pcm_s16le', str(raw)], check=True)
        subprocess.run(ff + ['-af', 'afftdn=nr=9:nf=-34', '-c:a', 'pcm_s16le', str(light)], check=True)
        subprocess.run([str(tool), '--compensate-delay', '--pf', '--atten-lim-db', str(a.strength), '-o', str(d / 'o'), str(raw)],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        r = read(raw); clean = aligned(read(d / 'o' / 'raw.wav'), r); soft = aligned(read(light), r)
    n = min(len(clean), len(soft)); g = a.gentle_until
    mix = np.interp(np.arange(n) / SR, [max(0, g - .4), g], [0, 1]) if g > 0 else np.ones(n)
    y = soft[:n] * (1 - mix) + clean[:n] * mix
    with wave.open(a.out, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(np.clip(y, -32767, 32767).astype('<i2').tobytes())


if __name__ == '__main__': main()
