"""Lied analysieren und src/fuenf/zeitleiste.json schreiben (Beats, Bass, Lautstaerke, Szenen).

  python3 scripts/fuenf/analyse.py lied.mp4 --start 8.07 --laenge 42

Schneidet den Ausschnitt nach public/fuenf/song.mp3 (nicht im Repository). Das Tempo wird
um --bpm herum gemessen, der erste Beat des Ausschnitts zaehlt als Beat 0.
"""
import argparse
import json
import subprocess
import numpy as np
from scipy.signal import stft

p = argparse.ArgumentParser()
p.add_argument("datei")
p.add_argument("--start", type=float, required=True)
p.add_argument("--laenge", type=float, default=42)
p.add_argument("--bpm", type=float, default=110)
p.add_argument("--szenen", default="0,17,28,41,50,58,68", help="Beat, auf dem jede der 7 Szenen beginnt")
a = p.parse_args()
SR, HOP = 22050, 256
RATE = SR / HOP

roh = subprocess.run(["ffmpeg", "-v", "error", "-i", a.datei, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(roh, np.float32)[int(a.start * SR) : int((a.start + a.laenge) * SR)]
f, t, Z = stft(x, SR, nperseg=1024, noverlap=1024 - HOP)
M = np.abs(Z)
tief = np.maximum(0, np.diff(np.log1p(60 * M[f < 150]), axis=1, prepend=0)).mean(0)
tief[:3] = 0
onset = np.maximum(0, tief - np.convolve(tief, np.ones(43) / 43, "same"))
gitter = np.arange(len(onset))

beste = (0, 0, 0)
for bpm in np.arange(a.bpm * 0.97, a.bpm * 1.03, 0.02):
    schritt = 60 / bpm * RATE
    k = np.arange(int((len(onset) - schritt) / schritt)) * schritt
    for q in np.arange(0, schritt, 0.5):
        w = np.interp(k + q, gitter, onset).mean()
        if w > beste[0]:
            beste = (w, bpm, q / RATE)
_, bpm, phase = beste
beat = 60 / bpm
if phase > beat * 0.85:  # knapp vor dem Ausschnitt liegender Beat ist Beat 0
    phase -= beat
beats = phase + np.arange(int((a.laenge - phase) / beat) + 1) * beat


def glatt(v, s):
    n = max(1, int(s * RATE))
    return np.convolve(v, np.ones(n) / n, "same")


bild = np.arange(int(round(a.laenge * 60))) / 60
kurve = lambda v: np.round(np.clip(np.interp(bild, t, v) / np.percentile(v, 98), 0, 1), 3).tolist()
json.dump(
    {
        "bpm": round(float(bpm), 2), "laenge": a.laenge, "start": a.start,
        "beats": [round(float(b), 4) for b in beats],
        "szenen": [0.0] + [round(float(beats[int(i)]), 4) for i in a.szenen.split(",")[1:]],
        "bass": kurve(glatt(np.sqrt((M[f < 150] ** 2).sum(0)), 0.03)),
        "laut": kurve(glatt(np.sqrt((M**2).sum(0)), 0.06)),
    },
    open("src/fuenf/zeitleiste.json", "w"), separators=(",", ":"),
)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(a.start), "-t", str(a.laenge), "-i", a.datei, "-vn", "-af", f"afade=in:d=0.12,afade=out:st={a.laenge - 2.5}:d=2.5", "-b:a", "256k", "public/fuenf/song.mp3"], check=True)
print(f"{bpm:.2f} BPM, Beat 0 bei {phase:.3f}s, {len(beats)} Beats")
