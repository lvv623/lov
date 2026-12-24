"""Beat, Bass und Effekte für das Video "Russland" (eigene Synthese, 120 Schläge pro Minute).
Aufruf: python3 scripts/russland/sound.py  (braucht numpy, scipy, ffmpeg)"""
import json, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
R = 44100; root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
seg = json.load(open(root+"/src/russland/segments.json")); shots = json.load(open(root+"/src/russland/shots.json"))
GAP, TAIL = .45, 2.6
start, t0 = [], 0
for i, s in enumerate(seg): start.append(t0); t0 += s["words"][-1]["end"]+(TAIL if i == len(seg)-1 else GAP)
D = t0; rng = np.random.default_rng(3); mix = np.zeros(int((D+3)*R)); side = np.ones(len(mix))
for c in shots: c["t"] = start[c["scene"]]+(seg[c["scene"]]["words"][c["on"]]["start"] if c["on"] else 0); c["card"] = c["kind"] in ("card", "green", "end")
T = lambda d: np.arange(int(d*R))/R
N = lambda d: rng.standard_normal(int(d*R))
F = lambda s, f, k: sosfilt(butter(2, f, k, fs=R, output="sos"), s)
def add(s, at, g, b=mix):
    i = max(0, int(at*R)); n = min(len(s), len(b)-i)
    if n > 0: b[i:i+n] += g*s[:n]
x = T(.4); kick = np.tanh(2.2*np.sin(2*np.pi*(47*x+7*(1-np.exp(-x*28))))*np.exp(-x*8))
x = T(.22); clap = F(N(.22), [900, 5000], "band")*(np.exp(-x*22)+.5*np.exp(-((x-.02)/.006)**2))
hat = F(N(.05), 7000, "high")*np.exp(-T(.05)*80)
bell = lambda f, d=.9: sum(np.sin(2*np.pi*f*h*T(d)+.4*np.sin(2*np.pi*f*2.01*T(d))*np.exp(-T(d)*9))*np.exp(-T(d)*(4+h*2))/h for h in (1, 2, 3))
hz = lambda n: 440*2**((n-69)/12)
tonal = np.zeros(len(mix)); beat = .5
roots = [38, 38, 34, 33]                       # d-Moll, eigene Tonfolge
mel = [74, None, 77, 76, 74, None, 69, None, 70, None, 74, 72, 70, None, 69, 67, 65, None, 70, 69, 67, None, 65, None, 64, None, 67, 65, 64, 61, 62, None]
for k in range(int(D/beat)):
    t = k*beat; bar = k//4
    add(kick, t, .85); i = int(t*R); d = T(.3); side[i:i+len(d)] = np.minimum(side[i:i+len(d)], .35+.65*np.minimum(1, d/.28))[:len(side[i:i+len(d)])]
    if k % 2: add(clap, t, .33)
    for q in (.25,) if bar % 4 < 2 else (.125, .25, .375): add(hat, t+q, .1)
    f = hz(roots[bar % 4])
    for q in (0, .25): x = T(.24); add(np.tanh(2.5*np.sin(2*np.pi*f*x)+1.1*np.sin(4*np.pi*f*x))*np.exp(-x*3)*np.minimum(1, (.24-x)*60), t+q, .3, tonal)
    for q in (0, 1):
        n = mel[(k*2+q) % 32]
        if n and bar % 8 >= 2: add(bell(hz(n)), t+q*.25, .085, tonal)
ir = N(1.8)*np.exp(-T(1.8)*3.6); ir /= np.sqrt((ir**2).sum())
tonal += .35*fftconvolve(tonal, ir)[:len(tonal)]; mix += tonal*side
for c in shots:                                 # Schnitte: Zischen davor, Schlag darauf
    x = T(.45); add(F(N(.45), [700, 8000], "band")*(x/.45)**3, c["t"]-.45, .32)
    x = T(1.3); add(np.sin(2*np.pi*(40*x+10*(1-np.exp(-x*12))))*np.exp(-x*3.4), c["t"], .7 if c["card"] else .4)
# Tiergeräusche aus Rauschen: Brummen und Heulen, nur angedeutet
def growl(d=1.3): x = T(d); return F(np.sign(np.sin(2*np.pi*(62*x+3*np.sin(9*x))))*(1+.8*np.sin(2*np.pi*27*x)), 700, "low")*np.sin(np.pi*x/d)**.7
def howl(d=2.6): x = T(d); f = 330+190*np.sin(np.pi*np.minimum(1, x/1.8))**.6; ph = 2*np.pi*np.cumsum(f)/R; return (np.sin(ph)+.25*np.sin(2*ph))*np.sin(np.pi*x/d)**.8
w = lambda s, i: start[s]+seg[s]["words"][i]["start"]
add(growl(), w(4, 6), .35); add(growl(1.1), w(6, 4), .3); add(howl(), w(9, 0), .16)
x = T(3); add(F(N(3), 260, "low")*np.exp(-x*1.1)*4, w(5, 9), .6)
mix = mix[:int(D*R)]; mix *= np.clip((D-np.arange(len(mix))/R)/1.2, 0, 1); mix = np.tanh(mix*.75)*.8
wavfile.write("/tmp/ru.wav", R, (mix*32767).astype(np.int16))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/ru.wav", "-b:a", "192k", root+"/public/russland/sound.mp3"], check=True); print(f"{D:.1f} s")
