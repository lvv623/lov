"""Musik und Geräusche für "Tatort Deutschland", vollständig selbst erzeugt.
Aufruf: python3 scripts/tatort/sound.py  (braucht numpy, scipy, ffmpeg)"""
import json, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
R = 44100; root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
seg = json.load(open(root+"/src/tatort/segments.json")); shots = json.load(open(root+"/src/tatort/shots.json"))
start, D = [], 0
for i, s in enumerate(seg): start.append(D); D += s["words"][-1]["end"]+(2.8 if i == len(seg)-1 else .45)
for c in shots: c["t"] = start[c["scene"]]+(seg[c["scene"]]["words"][c["on"]]["start"] if c["on"] else 0)
for a, b in zip(shots, shots[1:]+[dict(t=D)]): a["d"] = b["t"]-a["t"]
rng = np.random.default_rng(7); L = int((D+4)*R); music, fx, duck = np.zeros(L), np.zeros(L), np.ones(L)
T = lambda d: np.arange(int(d*R))/R
N = lambda d: rng.standard_normal(int(d*R))
F = lambda s, f, k, n=2: sosfilt(butter(n, f, k, fs=R, output="sos"), s)
env = lambda x, d, a=.01, r=.05: np.minimum(1, x/a)*np.minimum(1, np.maximum(0, d-x)/r)
def add(s, at, g=1, b=None):
    b = fx if b is None else b; i = int(at*R)
    if i < 0: s = s[-i:]; i = 0
    n = min(len(s), len(b)-i)
    if n > 0: b[i:i+n] += g*s[:n]
norm = lambda s: s/(np.abs(s).max()+1e-9)
def sweep(d, f0, f1, k=.35):  # gefiltertes Rauschen mit wandernder Tonhöhe
    n = int(d*R); X = N(d); out = np.zeros(n); B = 1024; w = np.hanning(B)
    for i in range(0, n-B, B//2):
        f = f0*(f1/f0)**(i/n); q = np.fft.rfft(X[i:i+B]*w); fr = np.fft.rfftfreq(B, 1/R)
        out[i:i+B] += np.fft.irfft(q*np.exp(-(np.log((fr+1)/f)/k)**2))
    return norm(out)
hz = lambda n: 440*2**((n-69)/12)
ir = N(2.2)*np.exp(-T(2.2)*3.2); ir = F(ir, 4500, "low"); ir /= np.sqrt((ir**2).sum())
# --- Geräusche ---
x = T(.5); whooshes = [sweep(.5, a, b)*np.sin(np.pi*x/.5)**1.6 for a, b in ((500, 3800), (3200, 500), (900, 5200), (5200, 900))]
x = T(1.4); boom = np.sin(2*np.pi*(38*x+9*(1-np.exp(-x*14))))*np.exp(-x*3.2)+.25*norm(F(N(1.4), 300, "low"))*np.exp(-x*9)
x = T(1.6); crack = np.sign(N(1.6))*np.exp(-x*85); body = norm(F(N(1.6), [120, 2600], "band"))*np.exp(-x*15); tail = norm(F(N(1.6), 900, "low"))*np.exp(-x*4.2)
gun = norm(.8*F(crack, 1200, "high")+1.1*body+.6*tail+.9*np.sin(2*np.pi*(55*x+6*(1-np.exp(-x*30))))*np.exp(-x*13)); gun = np.tanh(gun*2.6)
shell = lambda: sum(np.pad(np.sin(2*np.pi*f*T(.16))*np.exp(-T(.16)*32), (int(o*R), 0))[:int(.6*R)] if False else np.concatenate([np.zeros(int(o*R)), np.sin(2*np.pi*f*T(.16))*np.exp(-T(.16)*32), np.zeros(int((.44-o)*R))])[:int(.59*R)] for o, f in ((0, 4300), (.13, 4700), (.22, 4500), (.28, 4900)))
def slowmo(d):  # tiefes Dröhnen, Vorbeiflug mit Doppler, einzelne Herzschläge
    x = T(d+.5); k = x/d; f = 210*np.where(k < .72, 1+.12*k, 1.09-.55*np.minimum(1, (k-.72)/.16))
    whir = np.sign(np.sin(2*np.pi*np.cumsum(f)/R))*.35+norm(F(N(d+.5), [500, 2400], "band"))
    near = np.exp(-((k-.74)/.13)**2)+.12*np.minimum(1, k*4)*(k < .9)
    s = whir*near+.55*np.sin(2*np.pi*(46-9*k)*x)*np.minimum(1, x*5)*np.minimum(1, np.maximum(0, d+.5-x)*2)
    for q in np.arange(.15, d, .8): i = int(q*R); h = T(.3); s[i:i+len(h)] += .9*(np.sin(2*np.pi*52*h)*np.exp(-h*16))[:len(s)-i]
    return s
x = T(.35); thud = (np.sin(2*np.pi*(95*x+4*(1-np.exp(-x*50))))+.5*norm(F(N(.35), [500, 2500], "band"))*np.exp(-x*40))*np.exp(-x*16)
gavel = norm(np.sin(2*np.pi*310*x)*np.exp(-x*38)+.6*np.sin(2*np.pi*740*x)*np.exp(-x*55)+.4*norm(F(N(.35), 1500, "high"))*np.exp(-x*120))
key = lambda: norm(F(N(.035), [1800, 6500], "band"))*np.exp(-T(.035)*130)
def crackle(d):
    s = .25*norm(F(N(d), 420, "low"))
    for q in rng.uniform(0, d, int(d*26)): add(F(N(.02), 1500, "high")*np.exp(-T(.02)*260), q, rng.uniform(.1, .45), s)
    return s*env(T(d), d, .3, .3)[:len(s)]
def siren(d): x = T(d); f = np.where((x % 1.3) < .65, 435, 580); return F(np.sign(np.sin(2*np.pi*np.cumsum(f)/R)), [350, 1900], "band")*env(x, d, .2, .3)
x = T(2); clang = sum(np.sin(2*np.pi*f*x)*np.exp(-x*k) for f, k in ((187, 4), (311, 5), (523, 6), (811, 8), (1307, 11)))/3+.8*norm(F(N(2), 900, "low"))*np.exp(-x*17)
x = T(.4); blade = sweep(.4, 1500, 6500)*(x/.4)**2; metal = sum(np.sin(2*np.pi*f*T(1.1))*np.exp(-T(1.1)*7) for f in (1720, 2630, 3910))/3
clink = sum(np.sin(2*np.pi*f*T(.7))*np.exp(-T(.7)*k) for f, k in ((2350, 8), (3720, 12), (5210, 17)))/3
glass = sum(np.concatenate([np.zeros(int(o*R)), np.sin(2*np.pi*f*T(.35))*np.exp(-T(.35)*17), np.zeros(int((.7-o)*R))])[:int(1.0*R)] for o, f in zip(rng.uniform(0, .6, 34), rng.uniform(2200, 7800, 34)))/7+np.pad(norm(F(N(.4), 2500, "high"))*np.exp(-T(.4)*14), (0, int(1.0*R)-int(.4*R)))
beep = np.sin(2*np.pi*960*T(.09))*env(T(.09), .09, .004, .02)
noise = lambda d, lo, hi: norm(F(N(d), [lo, hi], "band"))*env(T(d), d, .3, .4)
stepS = norm(F(N(.09), [180, 1300], "band"))*np.exp(-T(.09)*48)
for i, c in enumerate(shots):
    t, d, k, v = c["t"], c["d"], c["kind"], c.get("v")
    if k != "Bullet": add(whooshes[i % 4], t-.2, .42)
    if k in ("card", "end"): add(boom, t, .85); add(metal[::-1][-int(.3*R):], t-.3, .05)
    if k == "Akte":
        add(noise(.3, 1500, 7000), t, .12); n = sum(len(a[1])+3 for a in c["lines"])
        for q in np.arange(0, min(n/42, d-.35), .075): add(key(), t+.25+q+rng.uniform(0, .02), .2)
        if v: add(thud, t+.88, .9)
    if k == "Board" and not v:
        for q in range(6): add(thud, t+.3+q*.22, .4)
    if k == "School":
        for q, f in ((.35, 190), (.85, 240), (1.35, 210), (2.1, 250)):
            for j in range(4): h = T(.13); add(F(np.sign(np.sin(2*np.pi*f*(1-.05*j)*h))+.5*N(.13), [650, 1500], "band")*np.sin(np.pi*h/.13), t+q+j*.17, .16)
    if k == "Plan": [add(noise(.16, 2500, 7000)*1., t+q, .1) for q in np.arange(.2, d-.2, .24)]
    if k == "DarkHouse": add(noise(d, 120, 420), t, .16); add(thud, t+1.0, .35)
    if k == "Train":
        add(noise(d, 60, 260), t, .3); [add(norm(F(N(.13), [300, 2200], "band"))*np.exp(-T(.13)*22), t+q, .3) for q in np.arange(.1, d-.1, .21)]
        h = T(.9); add(sum(np.sin(2*np.pi*f*h) for f in (622, 740, 932))/3*env(h, .9, .08, .3), t+.5, .13)
    if k in ("VillageFire", "AtticFire"): add(crackle(d), t, .65)
    if k == "AtticFire": add(siren(min(d, 3.2)), t+.2, .055); add(noise(d, 1500, 5000), t, .05)
    if k == "Shoot": add(gun, t+c["n"], 1.15); add(shell(), t+c["n"]+.5, .16); add(key(), t+.12, .5); add(key(), t+.2, .6)
    if k == "Bullet":
        add(slowmo(d), t, .62); a, b = int((t-.05)*R), int((t+d)*R); duck[a:b] = .16
        if v == 2: add(glass, t+d*.32, .5)
    if k == "Mob": add(noise(d, 250, 900), t, .22); [add(thud, t+q, .35) for q in (.25, .6, .95)]
    if k == "Court" and not v: [add(gavel, t+q, .7) for q in (.88, 1.79, 2.7) if q < d-.1]
    if k == "Cell": add(clang, t+.05, .42)
    if k in ("Market", "Bar", "Station"): add(noise(d, 260, 1100), t, .1)
    if k == "Station": add(noise(1.4, 2500, 9000), t+.3, .13)
    if k == "Bar": add(clink, t+.35, .28); add(clink, t+1.2, .16)
    if k in ("Alley", "Lamp", "Ruins", "Robbery", "Police"): [add(stepS, t+q, .5) for q in np.arange(.15, d-.1, .24 if k == "Robbery" else .46)]
    if k == "Robbery" and not v: add(glass, t+.12, .4); h = T(d); add(np.sign(np.sin(2*np.pi*1150*h))*((h*13) % 1 < .5)*env(h, d), t, .028)
    if k == "Clothes": add(noise(d, 300, 900), t, .1)
    if k in ("River", "Home"): h = T(d); add(noise(d, 250, 1600)*(.55+.45*np.sin(2*np.pi*.45*h)), t, .17)
    if k == "River": add(boom, t+c["d"]*.62, .35)
    if k == "Guillotine": at = min(d-.5, d*.62); add(blade, t+at-.24, .4); add(metal, t+at+.16, .2); add(thud, t+at+.16, 1.); add(boom, t+at+.16, .7)
    if k == "Jar": h = T(d); add(np.sin(2*np.pi*98*h)*env(h, d, .5, .6), t, .09)
    if k == "Kids": [add(stepS, t+.12+q*.09, .35) for q in range(13)]
    if k == "News": add(sweep(.55, 700, 3500)*(.5+.5*np.sin(2*np.pi*11*T(.55))), t, .35); add(thud, t+.55, .75)
    if k == "Couple" and v: add(boom, t+.62, .55)
    if k == "Couple" and not v: [add(key(), t+q, .35) for q in np.arange(.2, d, .5)]
    if k == "Church": add(clang[:int(.5*R)]*np.linspace(1, 0, int(.5*R)), t+.62, .3); h = T(2.4); add(sum(np.sin(2*np.pi*f*h)*np.exp(-h*q) for f, q in ((220, 1.2), (277, 1.6), (440, 2.2), (554, 3)))/3, t+.1, .26)
    if k in ("Siege",): add(siren(d), t, .07)
    if k == "Siege" and v: [add(gun*rng.uniform(.6, 1), t+q, .6) for q in (.12, .38, .52, .9, 1.12, 1.3, 1.7, 1.86) if q < d-.1]
    if k == "Candles": [add(np.sin(2*np.pi*hz(n)*T(1.6))*np.exp(-T(1.6)*3), t+.1+j*.24, .11) for j, n in enumerate((74, 77, 81, 86))]
    if k == "Ward":
        q = .2
        while q < d:
            if v == 1 and q > .5: break
            add(beep, t+q, .22); q += .62
        if v == 1: h = T(max(.1, d-.5)); add(np.sin(2*np.pi*960*h)*env(h, d-.5, .01, .05), t+.5, .15)
    if k == "Caught": add(clang[:int(.6*R)]*np.linspace(1, 0, int(.6*R)), t+.15, .35); h = T(1.2); add(sum(np.sin(2*np.pi*hz(n)*h) for n in (62, 63, 68, 69))/4*np.exp(-h*2.2), t+.6, .4)
    if k == "Graves": h = T(d); add(noise(d, 200, 700)*(.6+.4*np.sin(2*np.pi*.6*h)), t, .2); [add(thud, t+.2+q*.12, .16) for q in range(15)]
# --- Musik: dunkler Puls, 96 Schläge pro Minute, eigene Tonfolge ---
B = .625; x = T(.4); kick = np.sin(2*np.pi*(44*x+5*(1-np.exp(-x*26))))*np.exp(-x*9)
piano = lambda f, d=2.4: sum(np.sin(2*np.pi*f*h*(1+.0004*h*h)*T(d))*np.exp(-T(d)*(1.6+h*.9))/h**1.35 for h in range(1, 7))
bars = [(38, (62, 65, 69)), (38, (62, 65, 68)), (34, (58, 62, 65)), (33, (57, 61, 64))]; tune = [74, None, 73, None, 69, None, 70, 69, 65, None, 64, None, 62, None, None, None]
for k in range(int(D/B)):
    t = k*B; bar = (k//4) % 4; root_, ch = bars[bar]
    add(kick, t, .62, music); add(kick, t+.19, .3, music) if k % 2 == 0 else None
    add(norm(F(N(.04), 6500, "high"))*np.exp(-T(.04)*90), t+B/2, .06, music)
    for q in (0, .5): h = T(.3); add(F(np.sign(np.sin(2*np.pi*hz(root_)*h)), 260, "low")*np.exp(-h*7), t+q*B, .3, music)
    if k % 4 == 0:
        h = T(4*B+.6); pad = sum(np.sin(2*np.pi*hz(n)*h+np.sin(2*np.pi*.3*h+n)) for n in ch)/3; add(pad*env(h, 4*B+.6, .5, .6), t, .11, music)
    n = tune[k % 16]
    if n and (k//16) % 3 != 2: add(piano(hz(n)), t, .12, music)
music += .4*fftconvolve(music, ir)[:L]; fx += .16*fftconvolve(fx, ir)[:L]
smooth = np.convolve(duck, np.ones(int(.12*R))/int(.12*R), "same")
mix = (.62*music*smooth+fx)[:int(D*R)]; mix *= np.clip((D-np.arange(len(mix))/R)/1.4, 0, 1); mix = np.tanh(mix*.8)*.88
wavfile.write("/tmp/ta.wav", R, (mix*32767).astype(np.int16))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "/tmp/ta.wav", "-b:a", "192k", root+"/public/tatort/sound.mp3"], check=True); os.remove("/tmp/ta.wav"); print(f"{D:.1f} s, Spitze {np.abs(mix).max():.2f}, NaN {np.isnan(mix).any()}")
