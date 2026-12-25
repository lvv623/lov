"""Geräusche und Lied mischen: python3 scripts/atemweg/sound.py

Vorher analyse.py (song.mp3) und geraeusche.mjs (fx/) ausfuehren. Ergebnis: public/atemweg/mix.mp3.
Das Lied bleibt vorn: Geraeusche liegen im Mittel deutlich darunter und weichen dem Gesang aus.
"""
import subprocess
from pathlib import Path
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

R, D = 48000, 34.2
PUB = Path(__file__).resolve().parents[2] / "public/atemweg"
L = int(D * R)
rng = np.random.default_rng(4)
fx = np.zeros((L, 2))
T = lambda d: np.arange(int(d * R)) / R
N = lambda d: rng.standard_normal(int(d * R))
F = lambda s, f, k: sosfilt(butter(2, f, k, fs=R, output="sos"), s, axis=0)
norm = lambda s: s / (np.abs(s).max() + 1e-9)


def lade(p, ch=1):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-f", "f32le", "-ac", str(ch), "-ar", str(R), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float).reshape(-1, ch) if ch > 1 else np.frombuffer(raw, np.float32).astype(float)


def clip(n, schlag=False):
    s = norm(lade(PUB / f"fx/{n}.mp3"))
    if schlag:  # Aufnahme beginnt exakt mit dem Einschlag
        s = s[max(0, int(np.argmax(np.abs(s) > 0.35)) - 150) :]
    return s


def add(s, at, g=1.0, pan=0.0, aus=0.0):
    s = s.copy()
    if aus:
        k = min(len(s), int(aus * R))
        s[-k:] *= np.linspace(1, 0, k)
    i = int(round(at * R))
    if i < 0:
        s, i = s[-i:], 0
    n = min(len(s), L - i)
    if n > 0:
        fx[i : i + n, 0] += g * s[:n] * min(1, 1 - pan)
        fx[i : i + n, 1] += g * s[:n] * min(1, 1 + pan)


def rauschen(d, f0, f1, breite=0.4):
    """Rauschen, dessen Tonhoehe von f0 nach f1 gleitet"""
    n, B = int(d * R), 1024
    X, o, w, fr = N(d), np.zeros(n), np.hanning(B), np.fft.rfftfreq(B, 1 / R)
    for i in range(0, n - B, B // 2):
        o[i : i + B] += np.fft.irfft(np.fft.rfft(X[i : i + B] * w) * np.exp(-((np.log((fr + 1) / (f0 * (f1 / f0) ** (i / n))) / breite) ** 2)))
    return norm(o)


wusch = lambda d, a, b: rauschen(d, a, b) * np.sin(np.pi * T(d) / d) ** 2
rueck = lambda d, a=300, b=5200: rauschen(d, a, b) * (T(d) / d) ** 2.6
x = T(1.8)
boom = np.sin(2 * np.pi * (36 * x + 9 * (1 - np.exp(-x * 13)))) * np.exp(-x * 2.6) + 0.35 * norm(F(N(1.8), 260, "low")) * np.exp(-x * 6)
sub = np.sin(2 * np.pi * (70 * x - 14 * x**2)) * np.exp(-x * 1.7)
x = T(0.8)
metall = sum(np.sin(2 * np.pi * f * x) * np.exp(-x * k) for f, k in ((187, 9), (463, 12), (1130, 17), (2210, 26), (3570, 34))) / 5 + 0.5 * norm(F(N(0.8), [900, 7000], "band")) * np.exp(-x * 60)


def stoerung(d):
    s = np.zeros(int(d * R))
    i = 0
    while i < len(s):
        k = int(rng.uniform(0.008, 0.04) * R)
        a = np.arange(k) / R
        s[i : i + k] = (np.sign(np.sin(2 * np.pi * rng.uniform(90, 2400) * a)) * rng.uniform(0, 1) * (rng.random() > 0.3))[: len(s) - i]
        i += k
    return norm(F(s, [200, 6500], "band"))


tipp = lambda: norm(F(N(0.03), [1500, 6000], "band")) * np.exp(-T(0.03) * 190)
K = {n: clip(n) for n in "zug ausatmen reifen kratzen spray geld herz sirene regen".split()}
S = {n: clip(n, True) for n in "schuss glas huelse stein buendel kette donner zerbrechen".split()}

# ---- Einstieg: Zug, Sog, Drop ----
add(K["zug"], -0.15, 0.95, aus=0.4)
add(rueck(1.05), 0.03, 0.55)
add(boom, 1.08, 0.9)
add(S["donner"], 1.09, 0.42, aus=1)
add(K["ausatmen"], 1.14, 0.38, aus=0.5)
# ---- Schnitte ----
for i, q in enumerate([2.43, 3.36, 6.26, 7.44, 9.98, 11.24, 13.7, 15.55, 17.45, 18.5, 19.5, 20.46, 21.36, 22.55, 23.5, 25.08, 26.36, 28.75, 30.1]):
    a, b = ((400, 3400), (3000, 420), (700, 5200))[i % 3]
    add(wusch(0.36, a, b), q - 0.2, 0.26, pan=(-0.45, 0.45)[i % 2])
# ---- Herz ----
add(K["herz"], 2.44, 0.6, aus=0.4)
add(boom, 2.96, 0.6)
add(S["zerbrechen"], 3.23, 0.5, aus=0.6)
# ---- Strasse ----
add(K["spray"], 4.5, 0.32, aus=0.3)
r = K["reifen"]
add(r[: int(1.35 * R)], 4.28, 0.42, pan=0.2, aus=0.45)
add(boom, 4.86, 0.75)
add(metall, 4.86, 0.22)
add(K["sirene"], 3.5, 0.1, pan=-0.3, aus=1.4)
# ---- Lunge ----
add(K["zug"], 6.3, 0.5, aus=0.6)
add(rauschen(1.0, 120, 420) * np.sin(np.pi * T(1.0)) ** 2, 6.4, 0.25)
# ---- Zelle ----
add(K["kratzen"], 7.5, 0.3, aus=0.2)
add(K["kratzen"], 8.42, 0.34, pan=0.2, aus=0.4)
add(metall, 8.64, 0.28)
# ---- Bank, Bargeld ----
add(K["geld"][: int(0.95 * R)], 10.04, 0.3, aus=0.15)
for q in (10.04, 10.18, 10.34, 10.56, 10.84, 11.04):
    add(wusch(0.09, 2500, 6000), q - 0.03, 0.22)
add(stoerung(0.18), 10.9, 0.18)
add(boom, 12.44, 0.55)
for i, q in enumerate([12.44, 12.5, 12.58, 12.67, 12.75, 12.84, 12.9, 13.0, 13.07, 13.13, 13.2, 13.28, 13.34, 13.42]):
    add(S["buendel"], q, 0.3 * (1 if i % 3 == 0 else 0.6), pan=(-0.4, 0.3, 0.1)[i % 3], aus=0.3)
add(K["geld"], 12.4, 0.2, aus=0.8)
# ---- Steine ----
for q, g in ((14.24, 0.8), (14.55, 0.5), (14.8, 0.62), (15.02, 0.5), (28.94, 0.6), (29.4, 0.8), (29.93, 0.62)):
    add(S["stein"], q, g, pan=rng.uniform(-0.25, 0.25), aus=0.9)
# ---- Plan ----
for q in np.arange(15.6, 16.4, 0.075):
    add(tipp(), q, 0.2)
add(stoerung(0.26), 16.44, 0.24)
add(rueck(0.45, 500, 6000), 16.47, 0.28)
add(boom, 16.92, 0.45)
add(np.sin(2 * np.pi * 6100 * T(0.35)) * np.exp(-T(0.35) * 5), 16.92, 0.07)
# ---- Ketten ----
add(K["herz"], 17.5, 0.4, aus=0.6)
add(S["kette"], 18.08, 0.55, aus=0.5)
add(boom, 18.08, 0.5)
add(S["zerbrechen"], 18.37, 0.36, aus=0.7)
# ---- Navi, Pistole, Scheibe ----
for q in np.concatenate([np.linspace(18.5, 18.86, 7), np.linspace(18.94, 19.4, 9), np.linspace(19.42, 19.7, 5)]):
    add(tipp(), q, 0.2)
add(rueck(0.44, 200, 3800), 19.53, 0.45)
add(metall, 19.97, 0.4)
add(S["schuss"], 19.98, 0.95, aus=0.8)
add(boom, 19.98, 0.7)
add(np.sin(2 * np.pi * 7400 * T(0.7)) * np.exp(-T(0.7) * 4), 20.0, 0.05)
add(S["huelse"], 20.3, 0.3, pan=0.4, aus=0.5)
for q in (20.5, 20.69, 20.98):
    add(S["glas"], q, 0.42, pan=rng.uniform(-0.4, 0.4), aus=0.6)
add(K["sirene"], 20.4, 0.16, pan=0.3, aus=1.8)
# ---- Rauch, Monitor, Uhr ----
add(K["ausatmen"], 21.58, 0.62, aus=0.5)
for q in np.linspace(22.56, 23.3, 14):
    add(tipp(), q, 0.18)
add(stoerung(0.12), 23.4, 0.2)
add(S["donner"], 23.77, 0.5, aus=1)
q, d = 23.55, 0.24
while q < 25:  # Ticken wird schneller
    add(norm(F(N(0.02), [2600, 7000], "band")) * np.exp(-T(0.02) * 260), q, 0.24)
    q += d
    d = max(0.045, d * 0.9)
add(rauschen(0.4, 900, 200) * np.linspace(1, 0, int(0.4 * R)), 24.68, 0.24)
# ---- Tuerme, Geldwirbel ----
add(rauschen(1.1, 70, 300) * np.sin(np.pi * T(1.1) / 1.1), 25.05, 0.5)
add(K["geld"], 26.4, 0.2, aus=0.5)
add(boom, 27.56, 0.55)
xx = T(1.3)
add(sum(np.sin(2 * np.pi * f * xx) * np.exp(-xx * 5) for f in (3136, 4699, 6272, 7902)) / 4, 27.6, 0.1)
# ---- Finale ----
add(stoerung(0.16), 31.3, 0.2)
add(boom, 31.3, 0.55)
add(stoerung(0.2), 31.6, 0.2)
add(sub, 32.62, 0.9, aus=0.4)
add(K["zug"], 32.7, 0.75, aus=0.5)
for q in (33.12, 33.75):
    add(K["herz"][: int(0.55 * R)], q, 0.42, aus=0.1)
regen = np.concatenate([K["regen"][int(0.4 * R) : int(7.4 * R)]] * 6)[:L]
fx += (regen * 0.022)[:, None] * np.stack([np.ones(L), np.roll(np.ones(L), 1)], 1)

# Raumhall
ir = np.stack([F(N(1.6) * np.exp(-T(1.6) * 3.6), 4200, "low") for _ in range(2)], 1)
ir /= np.sqrt((ir**2).sum(0))
fx += 0.13 * np.stack([fftconvolve(fx[:, c], ir[:, c])[:L] for c in range(2)], 1)

lied = lade(PUB / "song.mp3", 2)[:L]
lied = np.concatenate([lied, np.zeros((L - len(lied), 2))])
h = np.abs(lied).mean(1)
huelle = np.sqrt(np.convolve(h**2, np.ones(4800) / 4800, "same"))
duck = 1 - 0.42 * np.clip(huelle / np.percentile(huelle, 90), 0, 1)
fx *= duck[:, None] * 0.62
lied *= 0.98
rms = lambda s: 20 * np.log10(np.sqrt((s[int(1.1 * R) : int(32.6 * R)] ** 2).mean()) + 1e-9)
print(f"Lied {rms(lied):.1f} dB, Geraeusche {rms(fx):.1f} dB")
mix = lied + fx
mix[-int(0.12 * R) :] *= np.linspace(1, 0, int(0.12 * R))[:, None]
p = subprocess.run(["ffmpeg", "-y", "-hide_banner", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "-", "-af", "volume=0.3dB,alimiter=limit=0.84:attack=3:release=60:level=0,ebur128=peak=true", "-ar", str(R), "-b:a", "320k", str(PUB / "mix.mp3")], input=mix.astype(np.float32).tobytes(), capture_output=True)
print("\n".join(l for l in p.stderr.decode().split("\n")[-14:] if "I:" in l or "Peak:" in l))
