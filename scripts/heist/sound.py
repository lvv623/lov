"""Erzeugt Musik und Soundeffekte (eigene Synthese, keine fremden Samples).
Aufruf: python3 scripts/heist/sound.py  (braucht numpy, scipy, ffmpeg)"""
import json, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
R = 44100
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
W = [w["startMs"] / 1000 for w in json.load(open(root + "/src/heist/words.json"))]
D = 67.5
N = int(D * R)
rng = np.random.default_rng(7)
mix = np.zeros(N + R * 6)
t = np.arange(N) / R
filt = lambda x, f, k: sosfilt(butter(2, f, k, fs=R, output="sos"), x)
def add(s, at, g=1.0):
    i = max(0, int(at * R)); mix[i:i + len(s)] += g * s[: len(mix) - i]
T = lambda d: np.arange(int(d * R)) / R
noise = lambda d: rng.standard_normal(int(d * R))
def boom(d=2.2):
    x = T(d); return np.sin(2*np.pi*(38*x + 14*(1-np.exp(-x*9)))) * np.exp(-x*2.4) + .35*filt(noise(d), 900, "low")*np.exp(-x*14)
def whoosh(d=.5):
    x = T(d); return filt(noise(d), [500, 5000], "band") * np.sin(np.pi*x/d)**3
def riser(d=1.4):
    x = T(d); return (filt(noise(d), 2500, "high")*.5 + .3*np.sin(2*np.pi*(180*x+160*x**2))) * (x/d)**3
def glass(d=1.4):
    x = T(d); s = filt(noise(d), 3500, "high")*np.exp(-x*9)
    for _ in range(45):
        f, o = rng.uniform(2500, 9000), rng.uniform(0, .5)
        s += (x > o)*.12*np.sin(2*np.pi*f*x)*np.exp(-np.clip(x-o, 0, None)*rng.uniform(12, 40))
    return s
def tick(): x = T(.05); return np.sin(2*np.pi*1900*x)*np.exp(-x*110)
def ding(f=1760): x = T(1.2); return (np.sin(2*np.pi*f*x)+.5*np.sin(2*np.pi*f*2.76*x))*np.exp(-x*5)
def clank(): x = T(.9); return sum(np.sin(2*np.pi*f*x) for f in (523, 1187, 1741, 2690))*np.exp(-x*9)*.4
def saw(d):
    x = T(d); return filt(noise(d), [2500, 6500], "band")*(.55+.45*np.sin(2*np.pi*14*x))*np.minimum(1, x*8)
def fire(d):
    x = T(d); c = np.zeros(len(x)); c[rng.integers(0, len(x), int(d*28))] = rng.uniform(1, 5, int(d*28))
    return (filt(noise(d), 350, "low")*1.5 + fftconvolve(c, np.exp(-T(.01)*600))[:len(x)]*.35)*np.minimum(1, x*2)*np.minimum(1, (d-x)*2)
def siren(d):
    x = T(d); f = np.where((x % 1.0) < .5, 440, 587); return filt(np.sign(np.sin(2*np.pi*np.cumsum(f)/R)), 1100, "low")*np.minimum(1, x*2)*np.minimum(1, (d-x)*1.5)
# Musikbett: Drone in d-Moll, Puls, Uhrticken
chords = [(36.7, 73.4, 110, 174.6), (36.7, 73.4, 116.5, 174.6), (32.7, 65.4, 98, 155.6), (36.7, 73.4, 110, 164.8)]
bed = np.zeros(N)
for i, start in enumerate(np.arange(0, D, 4)):
    a, b = int(start*R), min(N, int((start+5)*R)); x = np.arange(b-a)/R
    env = np.minimum(1, x)*np.clip(5-x, 0, 1)
    for k, f in enumerate(chords[i % 4]):
        bed[a:b] += env*sum(np.sin(2*np.pi*f*h*(1+.002*s)*x)/h for h in (1, 2, 3) for s in (-1, 1))*(.5, .35, .16, .12)[k]
mix[:N] += .13*bed
beat = .5
for i in range(int((W[114]-W[5])/beat)):
    at = W[5]+i*beat; x = T(.22)
    add(np.sin(2*np.pi*(48*x+3*(1-np.exp(-x*30))))*np.exp(-x*16), at, .55 if i % 2 == 0 else .3)
    add(filt(noise(.05), 7000, "high")*np.exp(-T(.05)*90), at+.25, .08)
for at in np.arange(0, W[5], .5): add(tick(), at, .25)
for at in np.arange(W[114], D-1, 1.0):  # Herzschlag am Ende
    for o, g in ((0, .9), (.22, .6)):
        x = T(.3); add(np.sin(2*np.pi*50*x)*np.exp(-x*14), at+o, g)
for i in (0, 15, 36, 45, 50, 67, 70, 73, 82, 90, 98, 114, 129): add(boom(), W[i], .85)
for i in (5, 50, 70, 98, 129): add(riser(), W[i]-1.4, .5)
for i in (5, 12, 16, 24, 28, 32, 48, 55, 59, 75, 80, 94, 102, 104, 112, 120, 125): add(whoosh(), W[i]-.2, .55)
add(saw(W[28]-W[24]-.3), W[24], .28); add(clank(), W[27]+.25, .5)
for i in (38, 42, 44): add(glass(), W[i], .5); add(clank(), W[i], .25)
for k in range(5): add(ding(1400+k*180), W[45]+k*.17, .16); add(ding(1400+k*180), W[82]+k*.17, .16)
add(siren(W[59]-W[51]), W[51], .10); add(fire(W[67]-W[59]), W[59], .4)
for k in range(5): add(clank(), W[102]+k*.13, .28); add(boom(.8), W[102]+k*.13, .3)
add(ding(1976), W[112], .3); add(ding(2349), W[120], .25); add(boom(), W[131]+.75, 1); add(clank(), W[131]+.75, .4)
ir = noise(1.6)*np.exp(-T(1.6)*4); ir /= np.sqrt((ir**2).sum())
mix = mix + .22*fftconvolve(mix, ir)[:len(mix)]
mix = mix[:N]*np.clip((D-t)/1.2, 0, 1)
mix = np.tanh(mix*.8)*.8
wavfile.write("/tmp/heist.wav", R, (mix*32767).astype(np.int16))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/heist.wav", "-b:a", "192k", root+"/public/heist/sound.mp3"], check=True)
