"""Lied und wenige leise Geraeusche mischen: python3 scripts/fliegen/sound.py -> public/fliegen/mix.mp3

Nur sechs Akzente im ganzen Video; alles andere traegt der Beat des Liedes.
"""
import json
import re
import subprocess
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

R, D = 48000, 24.0
PUB = Path(__file__).resolve().parents[2] / "public/fliegen"
L = int(D * R)
rng = np.random.default_rng(7)
T = lambda d: np.arange(int(d * R)) / R
F = lambda s, f, k: sosfilt(butter(2, f, k, fs=R, output="sos"), s, axis=0)
norm = lambda s: s / (np.abs(s).max() + 1e-9)
fx = np.zeros((L, 2))


def add(s, at, db, pan=0.0):
    i, g = int(at * R), 10 ** (db / 20)
    n = min(len(s), L - i)
    fx[i : i + n, 0] += g * s[:n] * min(1, 1 - pan)
    fx[i : i + n, 1] += g * s[:n] * min(1, 1 + pan)


def luft(d, f0, f1):
    """weiches, dunkles Luftrauschen mit gleitender Tonhoehe"""
    n, B = int(d * R), 2048
    X, o, w, fr = rng.standard_normal(n), np.zeros(n), np.hanning(B), np.fft.rfftfreq(B, 1 / R)
    for i in range(0, n - B, B // 2):
        o[i : i + B] += np.fft.irfft(np.fft.rfft(X[i : i + B] * w) * np.exp(-((np.log((fr + 1) / (f0 * (f1 / f0) ** (i / n))) / 0.6) ** 2)))
    return norm(o)


x = T(1.4)
tief = np.sin(2 * np.pi * (42 * x + 6 * (1 - np.exp(-x * 14)))) * np.exp(-x * 3.4)
stein = 0.8 * np.sin(2 * np.pi * 88 * x) * np.exp(-x * 18) + 0.5 * norm(F(rng.standard_normal(len(x)), 900, "low")) * np.exp(-x * 26)
d = 1.5
add(luft(d, 250, 2400) * (T(d) / d) ** 3, 4.77 - d, -21)  # Sog in den Drop
add(tief, 4.77, -15)
d = 0.9
add(luft(d, 1500, 350) * np.sin(np.pi * T(d) / d) ** 2, 13.62, -21, -0.2)  # Wagen
add(norm(stein), 16.5, -17, 0.1)  # Koenig faellt
d = 0.5
add(luft(d, 500, 1300) * np.sin(np.pi * T(d) / d) ** 2, 18.32, -25, 0.2)  # Suchlicht rastet ein
d = 1.4
add(luft(d, 900, 260) * np.sin(np.pi * T(d) / d) ** 2, 21.4, -27)  # Lampen gehen aus

lied = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(PUB / "song.mp3"), "-f", "f32le", "-ac", "2", "-ar", str(R), "-"], capture_output=True, check=True).stdout, np.float32).astype(float).reshape(-1, 2)
lied = np.pad(lied, ((0, max(0, L - len(lied))), (0, 0)))[:L].copy()
lied[-2400:] *= np.linspace(1, 0, 2400)[:, None]
m = lied + fx
filt = "loudnorm=I=-14:TP=-1:LRA=11"
roh = m.astype(np.float32).tobytes()
q = ["-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-"]
e = subprocess.run(["ffmpeg", "-hide_banner", *q, "-af", filt + ":print_format=json", "-f", "null", "-"], input=roh, capture_output=True).stderr.decode()
w = json.loads(re.search(r"\{[^{}]+\}\s*$", e).group())
g = min(-14 - float(w["input_i"]), 3)
subprocess.run(["ffmpeg", "-v", "error", "-y", *q, "-af", f"volume={g:.2f}dB,alimiter=limit=0.89:level=disabled:attack=2:release=60", "-b:a", "320k", str(PUB / "mix.mp3")], input=roh, check=True)
r = lambda a: 20 * np.log10(np.sqrt((a**2).mean()) + 1e-9)
print(f"Lied {w['input_i']} LUFS, Verstaerkung {g:.2f} dB, Geraeusche liegen {r(lied) - r(fx):.1f} dB unter dem Lied")
