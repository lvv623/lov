"""Lied messen: python3 scripts/atemweg/analyse.py lied.wav

Schreibt src/atemweg/takt.json (Bass, Snare, Hi-Hat, Lautstaerke je Bild bei 60 Bildern/s)
und public/atemweg/song.mp3 (nicht im Repository).
"""
import json
import subprocess
import sys
import numpy as np
from scipy.signal import correlate, resample_poly, stft

SR, HOP, LANG = 22050, 256, 34.2
NAHT, SCHLUSS = 31.1, 17.5  # die Aufnahme bricht vor "Plan wegnehmen" ab; der Refrain ist gleich, also dort aus dem ersten Durchgang ergaenzen
HQ = 48000
roh = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-ac", "2", "-ar", str(HQ), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2)
# genauer Abstand der beiden Durchgaenge
m = roh.mean(1)
stueck = m[int((NAHT - 1.5) * HQ) : int((NAHT + 0.1) * HQ)]
suche = m[int((NAHT - 1.5 - 15.3) * HQ) : int((NAHT + 0.1 - 14.9) * HQ)]
k = correlate(suche, stueck, mode="valid")
norm = np.sqrt(np.convolve(suche**2, np.ones(len(stueck)), "valid") * (stueck**2).sum())
i = int(np.argmax(k / norm))
vers = 15.3 - i / HQ
print(f"Abstand {vers:.4f} s, Aehnlichkeit {(k / norm)[i]:.3f}")
v, n = int(round(vers * HQ)), int(NAHT * HQ)
ende = int(SCHLUSS * HQ) + v
lied = np.zeros((int(LANG * HQ), 2), np.float32)
lied[:n] = roh[:n]
lied[n:ende] = roh[n - v : ende - v]
bl = int(0.03 * HQ)
r = np.linspace(0, 1, bl)[:, None]
lied[n - bl : n] = roh[n - bl : n] * (1 - r) + roh[n - bl - v : n - v] * r
lied[ende - 480 : ende] *= np.linspace(1, 0, 480)[:, None]
print(f"Lied endet bei {ende / HQ:.2f} s")
x = resample_poly(lied.mean(1), SR, HQ).astype(np.float32)
f, t, Z = stft(x, SR, nperseg=1024, noverlap=1024 - HOP)
M = np.abs(Z)
bild = np.arange(int(LANG * 60)) / 60


def kurve(von, bis, anstieg=False):
    v = np.sqrt((M[(f >= von) & (f < bis)] ** 2).sum(0))
    if anstieg:
        l = np.log1p(60 * M[(f >= von) & (f < bis)])
        v = np.maximum(0, np.diff(l, axis=1, prepend=0)).mean(0)
        v = np.maximum(0, v - np.convolve(v, np.ones(43) / 43, "same"))
    n = 3
    v = np.convolve(v, np.ones(n) / n, "same")
    return np.round(np.clip(np.interp(bild, t, v, right=0) / np.percentile(v, 98), 0, 1), 3).tolist()


json.dump({"bpm": 127.0, "bass": kurve(20, 140), "snare": kurve(1500, 5000, True), "hihat": kurve(7000, 11000, True), "laut": kurve(20, 11000)}, open("src/atemweg/takt.json", "w"), separators=(",", ":"))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(HQ), "-ac", "2", "-i", "-", "-b:a", "320k", "public/atemweg/song.mp3"], input=lied.tobytes(), check=True)
