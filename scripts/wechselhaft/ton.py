"""python ton.py <Lied-Quelle> <Ziel mix.mp3> – Lied ohne TikTok-Abspann, dazu wenige leise Geräusche passend zum Bild"""
import subprocess, sys
import numpy as np
R = 48000; E = 21.36; D = 21.6
a = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-vn", "-ac", "2", "-ar", str(R), "-f", "f32le", "-"], capture_output=True).stdout, np.float32).reshape(-1, 2).copy()[: int(E * R)]
n = int(0.7 * R); a[-n:] *= (np.cos(np.linspace(0, np.pi / 2, n)) ** 1.3)[:, None]
m = np.zeros((int(D * R), 2)); m[: len(a)] = a
g = np.random.default_rng(3)
def T(d): return np.arange(int(d * R)) / R
def band(x, u, o):
    f = np.fft.rfft(x); q = np.fft.rfftfreq(len(x), 1 / R); f *= 1 / (1 + (u / np.maximum(q, 1)) ** 4) / (1 + (q / o) ** 4); return np.fft.irfft(f, len(x))
def dazu(t, x, v, p=0.0):
    i = int(t * R); x = x[: len(m) - i]; m[i : i + len(x), 0] += x * v * (1 - max(p, 0)); m[i : i + len(x), 1] += x * v * (1 + min(p, 0))
def wisch(d=0.34): t = T(d); return band(g.standard_normal(len(t)), 500, 4200) * np.sin(np.pi * t / d) ** 2
def tipp(): t = T(0.05); return np.sin(2 * np.pi * 1750 * t) * np.exp(-t * 130) + 0.5 * band(g.standard_normal(len(t)), 1500, 7000) * np.exp(-t * 190)
def plopp(f=520): t = T(0.16); return np.sin(2 * np.pi * (f * t + 420 * t * t * 3)) * np.exp(-t * 26)
def glas():
    t = T(0.9); x = band(g.standard_normal(len(t)), 2200, 12000) * np.exp(-t * 26) * 1.2
    for _ in range(16):
        s = g.uniform(0, 0.28); u = np.maximum(t - s, 0); x += (t > s) * np.sin(2 * np.pi * g.uniform(2300, 7600) * u) * np.exp(-u * g.uniform(18, 46)) * g.uniform(0.1, 0.32)
    return x
def bums(f=95): t = T(0.3); return np.sin(2 * np.pi * (f * t - 60 * t * t)) * np.exp(-t * 17) + 0.25 * band(g.standard_normal(len(t)), 300, 2500) * np.exp(-t * 60)
for z in (2.72, 3.90, 6.70, 9.56, 14.12, 16.36): dazu(z, wisch(), 0.05)
for z in (6.2, 7.46, 9.46, 14.34, 15.26, 15.98): dazu(z, tipp(), 0.075)
dazu(8.77, glas(), 0.15); dazu(10.06, band(glas(), 3000, 14000), 0.05); dazu(11.12, wisch(0.5), 0.06)
t = T(0.24); dazu(13.17, np.sign(np.sin(2 * np.pi * 62 * t)) * (np.sin(2 * np.pi * 23 * t) > 0) * np.exp(-t * 7), 0.035)
for z, v in ((15.06, 0.06), (15.12, 0.05), (15.17, 0.05), (15.22, 0.035)): dazu(z, bums(170), v)
dazu(15.48, bums(), 0.17); t = T(0.5); dazu(15.48, (np.sin(2 * np.pi * 2093 * t) + 0.6 * np.sin(2 * np.pi * 3340 * t)) * np.exp(-t * 13), 0.018)
dazu(16.44, plopp(), 0.07); dazu(17.04, plopp(560), 0.05); dazu(17.58, plopp(600), 0.05); dazu(18.32, tipp(), 0.075)
t = T(0.22); dazu(19.94, np.sin(2 * np.pi * 172 * t) * ((t % 0.11) < 0.075), 0.075); dazu(20.34, tipp(), 0.16)
sp = np.abs(m).max(); m *= min(1, 0.89 / sp)
p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(R), "-i", "-", "-af", "volume=1.6dB,alimiter=limit=0.86:level=0", "-b:a", "256k", sys.argv[2]], stdin=subprocess.PIPE); p.communicate(m.astype(np.float32).tobytes()); print("Spitze", round(sp, 3))
