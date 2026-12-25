"""Ton: Lied aus der Aufnahme, wenige leise Akzente, Schluss klingt wie unter Wasser aus:  python3 ton.py <Video>"""
import os
import subprocess
import sys

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt, sosfiltfilt

R, AB, ENDE, L = 44100, 0.1, 39.95, 44.5
x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-ac", "2", "-ar", str(R), "-f", "f32le", "-"], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float)
z = np.random.default_rng(5)
n = int(L * R)
y = np.zeros((n, 2))
e = int(ENDE * R)
y[:e] = x[:e]
# Das Lied wiederholt sich alle 5,333 s im Takt: am Schluss dieselbe Stelle weiter vorn, stark gedämpft
v = int((ENDE - 5 * 16 / 3) * R)
w = x[v : v + n - e]
w = sosfiltfilt(butter(4, 330, "low", fs=R, output="sos"), w, axis=0)
k = np.arange(int(1.6 * R)) / R
h = z.normal(size=(len(k), 2)) * np.exp(-k * 3.6)[:, None]
h = sosfilt(butter(2, 900, "low", fs=R, output="sos"), h, axis=0)
h /= np.sqrt((h**2).sum(0))
hall = np.stack([fftconvolve(x[e - R : e, c], h[:, c]) for c in (0, 1)], 1)[R:][: n - e] * 0.5
y[e:] += w * 1.15
y[e : e + len(hall)] += hall
g = int(0.02 * R)
y[e - g : e] *= np.linspace(1, 0.5, g)[:, None]
fx = np.zeros_like(y)
T = lambda d: np.arange(int(d * R)) / R
f = lambda s, a, b: sosfilt(butter(2, [a, b], "band", fs=R, output="sos"), s)


def rein(t, s, p=0.0):
    i = int(t * R)
    s = s[: n - i]
    fx[i : i + len(s), 0] += s * (1 - max(0, p))
    fx[i : i + len(s), 1] += s * (1 + min(0, p))


for t in (0.62, 1.29, 16.4):  # Vibrieren des Telefons
    k = T(0.4)
    rein(t, 0.05 * np.sign(np.sin(2 * np.pi * 158 * k)) * np.minimum(1, np.minimum(k, 0.4 - k) * 40) * 0.6, 0.5 if t < 5 else -0.5)
for t in (3.77, 5.455, 12.423, 18.262, 31.088):  # Eintauchen
    k = T(0.6)
    rein(t, 0.11 * f(z.normal(size=len(k)), 180, 900) * np.minimum(1, k * 40) * np.exp(-k * 6))
for t, a in ((33.2, 0.1), (37.02, 0.17), (39.48, 0.2)):  # Bruch
    k = T(0.7)
    rein(t, a * f(z.normal(size=len(k)), 2200, 10000) * (np.exp(-k * 30) + 0.35 * np.exp(-k * 7) * (z.random(len(k)) > 0.97) * 3))
print("Akzente gegen Song (dB):", round(20 * np.log10(0.38 * np.abs(fx).max() / np.abs(x).max()), 1))
y = (y + 0.38 * fx)[int(AB * R) :]
y[: int(0.05 * R)] *= np.linspace(0, 1, int(0.05 * R))[:, None]
a = int(2.2 * R)
y[-a:] *= np.linspace(1, 0, a)[:, None] ** 1.5
y *= 0.95 / np.abs(y).max()
y = np.tanh(y * 1.25) / np.tanh(1.25) * 0.86
p = f"{os.path.dirname(os.path.abspath(__file__))}/../../public/blau/mix.mp3"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", "-b:a", "320k", p], input=y.astype(np.float32).tobytes(), check=True)
