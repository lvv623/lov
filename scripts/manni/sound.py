"""Geräusche und Musik für das Manni-Video, komplett synthetisch.
Aufruf: python3 scripts/manni/sound.py  (braucht numpy, scipy, ffmpeg)"""
import os, subprocess, numpy as np
from scipy.signal import butter, sosfilt
from scipy.io import wavfile
R = 44100
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "manni")
rng = np.random.default_rng(3)
T = lambda d: np.arange(int(d * R)) / R
N = lambda d: rng.standard_normal(int(d * R))
F = lambda x, f, k: sosfilt(butter(2, f, k, fs=R, output="sos"), x)
sin = lambda f, x: np.sin(2 * np.pi * f * x)
def save(name, s, peak=.7):
    s = s / np.abs(s).max() * peak
    n = min(400, len(s) // 4); s[:n] *= np.linspace(0, 1, n); s[-n:] *= np.linspace(1, 0, n)
    wavfile.write("/tmp/m.wav", R, (s * 32767).astype(np.int16))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/m.wav", "-b:a", "128k", f"{out}/fx-{name}.mp3"], check=True)
x = T(.25); save("drip", np.sin(2*np.pi*np.cumsum(700+1500*(x/.25)**.6)/R)*np.exp(-x*26), .5)
x = T(.5); save("clink", (sin(2300, x)+.6*sin(3710, x)+.4*sin(5200, x))*np.exp(-x*16)+.4*F(N(.5), 500, "low")*np.exp(-x*40), .45)
x = T(.8); save("slurp", F(N(.8), [900, 3800], "band")*(.5+.5*sin(23, x))*np.sin(np.pi*x/.8), .4)
x = T(5); save("engine", (np.sign(sin(31, x))*.4+sin(62, x)+.5*F(N(5), 300, "low"))*(1+.2*sin(9, x)), .4)
x = T(1.4); save("bell", sin(1318, x)*np.exp(-x*4)+np.where(x > .3, sin(1046, x)*np.exp(-(x-.3)*4), 0), .4)
x = T(1.4); save("cricket", sin(4300, x)*(sin(28, x) > 0)*((x % .7) < .35), .16)
x = T(5); s = np.zeros(len(x))
for k in np.arange(.05, 4.8, 11.2/30): i = int(k*R); b = F(N(.12), 700, "low")*np.exp(-T(.12)*35); s[i:i+len(b)] += b
save("steps", s, .5)
x = T(6); save("water", F(N(6), [500, 4200], "band")*(1+.3*sin(3.1, x)+.2*sin(7.7, x)), .3)
x = T(.35); save("squeak", np.sign(np.sin(2*np.pi*np.cumsum(900+500*np.sin(np.pi*x/.35))/R))*np.sin(np.pi*x/.35), .3)
x = T(.5); save("dial", (sin(697, x)+sin(1336, x))*((x % .16) < .09), .3)
x = T(5); s = np.zeros(len(x))
for k in np.sort(rng.uniform(0, 4.6, 14)):
    y = T(.14); b = np.sin(2*np.pi*np.cumsum(rng.uniform(2600, 3800)+900*np.sin(2*np.pi*y*14))/R)*np.sin(np.pi*y/.14); i = int(k*R); s[i:i+len(b)] += b
save("birds", s, .25)
# Gemütliche Tuba-Polka
D, beat = 80, 60/112
mus = np.zeros(int((D+2)*R)); mid = lambda n: 440*2**((n-69)/12)
def note(at, n, d, g, kind):
    y = T(d); f = mid(n)
    w = {"tuba": sin(f, y)+.5*sin(2*f, y)+.25*sin(3*f, y), "akk": sum(sin(f*h*(1+.003*(h % 2)), y)/h for h in (1, 2, 3, 4, 5)), "pfeif": sin(f, y+.0008*sin(5.5, y))}[kind]
    e = np.minimum(1, y*60)*np.minimum(1, (d-y)*25)*np.exp(-y*(4 if kind == "tuba" else 1.5)); i = int(at*R); mus[i:i+len(y)] += g*w*e
prog = [(41, (65, 69, 72)), (36, (64, 67, 70)), (36, (64, 67, 70)), (41, (65, 69, 72)), (46, (65, 70, 74)), (41, (65, 69, 72)), (36, (64, 67, 70)), (41, (65, 69, 72))]
mel = [77, 81, 84, 81, 79, 82, 84, None, 82, 79, 76, 79, 77, None, 84, None, 86, 82, 86, 89, 84, 81, 77, None, 79, 82, 81, 79, 77, None, 77, None]
for b in range(int(D/beat)):
    bass, ch = prog[(b//4) % 8]; at = b*beat
    note(at, bass+(0 if b % 2 == 0 else -5 if bass > 40 else 7), beat*.8, .8, "tuba")
    for n in ch: note(at+beat/2, n-12, beat*.35, .16, "akk")
    m = mel[b % 32]
    if m and (b//32) % 2 == 0: note(at, m, beat*.9, .22, "pfeif")
save("musik", mus[:D*R], .7)
