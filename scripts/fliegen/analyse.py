"""Lied messen: python3 scripts/fliegen/analyse.py lied.wav  -> src/fliegen/takt.json, public/fliegen/song.mp3"""
import json
import subprocess
import sys
import numpy as np
from scipy.signal import stft

SR, HOP, LANG = 22050, 256, 24.0
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-t", str(LANG), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32)
f, t, Z = stft(x, SR, nperseg=1024, noverlap=1024 - HOP)
M, bild = np.abs(Z), np.arange(int(LANG * 60)) / 60


def kurve(von, bis, anstieg=False):
    b = (f >= von) & (f < bis)
    v = np.sqrt((M[b] ** 2).sum(0))
    if anstieg:
        v = np.maximum(0, np.diff(np.log1p(60 * M[b]), axis=1, prepend=0)).mean(0)
        v = np.maximum(0, v - np.convolve(v, np.ones(43) / 43, "same"))
    v = np.convolve(v, np.ones(3) / 3, "same")
    return np.round(np.clip(np.interp(bild, t, v, right=0) / np.percentile(v, 98), 0, 1), 3).tolist()


bass = np.array(kurve(20, 140))
bass[: int(4.75 * 60)] = 0  # im ruhigen Einstieg nichts pumpen lassen
json.dump({"bpm": 100, "bass": bass.tolist(), "snare": kurve(1500, 5000, True)}, open("src/fliegen/takt.json", "w"), separators=(",", ":"))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", sys.argv[1], "-t", str(LANG), "-b:a", "320k", "public/fliegen/song.mp3"], check=True)
