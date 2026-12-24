"""Musik, Herzschlag und Effekte für "Herne" (eigene Synthese). Schreibt auch beats.json.
Aufruf: python3 scripts/herne/sound.py  (braucht numpy, scipy, ffmpeg)"""
import json, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
R = 44100
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
seg = json.load(open(root+"/src/herne/segments.json"))
start, t0 = [], 0
for i, s in enumerate(seg):
    start.append(t0); t0 += s["words"][-1]["end"] + (3.6 if i == len(seg)-1 else .55)
D = t0; calm = start[-1]
# Puls: 58 bis 138 Schläge pro Minute, am Ende beruhigt er sich
beats, x = [], .25
while x < D-.4:
    beats.append(round(x, 3)); k = x/calm
    x += 60/(58+80*k**1.3 if x < calm else max(60, 138-26*(x-calm)))
json.dump(beats, open(root+"/src/herne/beats.json", "w"))
rng = np.random.default_rng(5); mix = np.zeros(int((D+4)*R))
T = lambda d: np.arange(int(d*R))/R
N = lambda d: rng.standard_normal(int(d*R))
F = lambda s, f, k: sosfilt(butter(2, f, k, fs=R, output="sos"), s)
def add(s, at, g):
    i = max(0, int(at*R)); n = min(len(s), len(mix)-i); mix[i:i+n] += g*s[:n]
def thump(f=46): x = T(.32); return np.sin(2*np.pi*(f*x+3.5*(1-np.exp(-x*35))))*np.exp(-x*13)
def boom(): x = T(2.2); return np.sin(2*np.pi*(36*x+13*(1-np.exp(-x*9))))*np.exp(-x*2.3)+.3*F(N(2.2), 900, "low")*np.exp(-x*12)
def riser(d): x = T(d); return (.5*F(N(d), 2500, "high")+.25*np.sin(2*np.pi*(150*x+190*x**2)))*(x/d)**3
def hiss(d=1.): x = T(d); return F(N(d), [1800, 9000], "band")*np.sin(np.pi*x/d)**2
for b in beats: add(thump(), b, .75); add(thump(52), b+.16, .42)
t = T(D); bed = np.zeros(len(t))
chords = [(36.7, 73.4, 110, 146.8, 174.6), (34.6, 69.3, 116.5, 138.6, 174.6), (32.7, 65.4, 98, 130.8, 155.6), (36.7, 73.4, 110, 138.6, 164.8)]
end = (43.65, 87.3, 130.8, 174.6, 220)
for i, s in enumerate(start):
    e = start[i+1] if i+1 < len(start) else D
    c = end if i == len(start)-1 else chords[i % 4]
    a, z = int(s*R), min(len(t), int((e+.8)*R)); x = np.arange(z-a)/R; env = np.minimum(1, x*1.5)*np.clip((e+.8-s-x)*1.5, 0, 1)
    for k, f in enumerate(c): bed[a:z] += env*(.5, .35, .2, .16, .13)[k]*sum(np.sin(2*np.pi*f*h*(1+.0025*q)*x)/h for h in (1, 2, 3) for q in (-1, 1))
mix[:len(bed)] += .12*bed
# Einsames Klavier, Echo durch den Hall
for i, s in enumerate(start):
    notes = (69, 72, 76, 77, 81) if i == len(start)-1 else ((74, 69, 65), (73, 69, 65), (72, 67, 63), (73, 69, 64))[i % 4]
    for j, n in enumerate(notes):
        x = T(2.4); f = 440*2**((n-69)/12); add(sum(np.sin(2*np.pi*f*h*x)/h**1.6*np.exp(-x*(1.6+h)) for h in (1, 2, 3, 4)), s+.9+j*.75, .13)
for i, s in enumerate(start):
    if i: add(hiss(1.0), s-.5, .3)
    if i != 4: add(boom(), s, .6)
    if 0 < i < len(start)-1 and i != 4: add(riser(1.0), s-1.0, .22+.02*i)
# Anspannung: schneller werdendes Ticken in der zweiten Hälfte
for b, c in zip(beats, beats[1:]):
    if start[5] < b < calm:
        for q in (.25, .5, .75): add(F(N(.04), 6000, "high")*np.exp(-T(.04)*110), b+q*(c-b), .12*(b/calm)**2)
x = T(3.5); add(F(N(3.5), 500, 'low')*np.exp(-x*1.6)*3, start[3]+seg[3]['words'][4]['start'], .8)
ir = N(2.2)*np.exp(-T(2.2)*3); ir /= np.sqrt((ir**2).sum()); mix += .3*fftconvolve(mix, ir)[:len(mix)]
mix = mix[:int(D*R)]; mix *= np.clip((D-np.arange(len(mix))/R)/1.5, 0, 1); # Szene 4 (Gedenken) leise halten
a, z = int(start[4]*R), int(start[5]*R); e = np.ones(len(mix)); e[a:z] = .35; w = np.hanning(int(.8*R)); mix *= np.convolve(e, w/w.sum(), 'same')
mix = np.tanh(mix*.8)*.8
wavfile.write("/tmp/br.wav", R, (mix*32767).astype(np.int16))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/br.wav", "-b:a", "192k", root+"/public/herne/sound.mp3"], check=True)
print(f"{D:.1f} s, {len(beats)} Schläge")
