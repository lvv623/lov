"""Musik und Geräusche für "Kinshasa 1974". Erst zeiten.mjs, dann: python3 scripts/kinshasa/sound.py (numpy, scipy, ffmpeg)"""
import json, os, subprocess, tempfile, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
R = 48000; here = os.path.dirname(os.path.abspath(__file__)); root = here+"/../.."; pub = root+"/public/kinshasa/"
Z = json.load(open(here+"/zeiten.json")); seg = json.load(open(root+"/src/kinshasa/segments.json")); D = Z["length"]
rng = np.random.default_rng(5); L = int(D*R); fx, crowd, music = (np.zeros((L, 2)) for _ in range(3))
T = lambda d: np.arange(int(d*R))/R
N = lambda d: rng.standard_normal(int(d*R))
F = lambda s, f, k, n=2: sosfilt(butter(n, f, k, fs=R, output="sos"), s, axis=0)
norm = lambda s: s/(np.abs(s).max()+1e-9)
sm = lambda x, a, b: np.clip((x-a)/(b-a), 0, 1)**2*(3-2*np.clip((x-a)/(b-a), 0, 1))
def add(s, at, g=1, b=None, pan=0):
    b = fx if b is None else b; i = int(at*R); s = s if s.ndim == 2 else np.stack([s*min(1, 1-pan), s*min(1, 1+pan)], 1)
    if i < 0: s = s[-i:]; i = 0
    n = min(len(s), L-i)
    if n > 0: b[i:i+n] += g*s[:n]
def clip(n):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", pub+f"fx/{n}.mp3", "-f", "f32le", "-ac", "1", "-ar", str(R), "-"], capture_output=True, check=True).stdout; return norm(np.frombuffer(raw, np.float32).astype(float))
def pitch(s, k): return np.interp(np.arange(0, len(s)-1, k), np.arange(len(s)), s)  # k < 1 = tiefer und länger
def loop(s, d, x=.5):
    n, k = int(d*R), int(x*R); s = s[int(.15*R):-int(.15*R)]; w = np.ones(len(s)); w[:k] = np.linspace(0, 1, k)**.5; w[-k:] = np.linspace(1, 0, k)**.5; o = np.zeros(n+len(s))
    for i in range(0, n, len(s)-k): o[i:i+len(s)] += s*w
    return o[:n]
def sweep(d, f0, f1, k=.4):
    n = int(d*R); X = N(d); o = np.zeros(n); B = 1024; w = np.hanning(B); fr = np.fft.rfftfreq(B, 1/R)
    for i in range(0, n-B, B//2): o[i:i+B] += np.fft.irfft(np.fft.rfft(X[i:i+B]*w)*np.exp(-(np.log((fr+1)/(f0*(f1/f0)**(i/n)))/k)**2))
    return norm(o)
ir = np.stack([F(N(2.4)*np.exp(-T(2.4)*2.6), 3800, "low") for _ in range(2)], 1); ir /= np.sqrt((ir**2).sum(0))
hall = lambda b, g: b+g*np.stack([fftconvolve(b[:, c], ir[:, c])[:len(b)] for c in range(2)], 1)
x = T(.7); beat1 = np.sin(2*np.pi*(46*x+3.4*(1-np.exp(-x*32))))*np.exp(-x*11)
def heart(at, g): add(beat1, at, g); add(beat1, at+.21, g*.66); add(F(N(.05), 300, "low")*np.exp(-T(.05)*60), at, g*.5)
x = T(2.4); boom = np.sin(2*np.pi*(33*x+10*(1-np.exp(-x*12))))*np.exp(-x*2.1)+.4*norm(F(N(2.4), 240, "low"))*np.exp(-x*5)+.35*norm(F(N(2.4), [300, 3000], "band"))*np.exp(-x*20)
sub = lambda d, f=48: np.sin(2*np.pi*(f*T(d)+5*(1-np.exp(-T(d)*28))))*np.exp(-T(d)*9)
slap = lambda: norm(F(N(.16), [900, 5200], "band"))*np.exp(-T(.16)*55)+.8*norm(F(N(.16), [160, 900], "band"))*np.exp(-T(.16)*30)
woosh = lambda d, a, b: sweep(d, a, b)*np.sin(np.pi*T(d)/d)**2
treffer, glocke, seile, fall, atmen, schritte, menge, jubel, chor = (clip(n) for n in ("treffer", "glocke", "seile", "fall", "atmen", "schritte", "menge", "jubel", "sprechchor"))
treffer = treffer[max(0, int(np.argmax(np.abs(treffer) > .25))-int(.004*R)):]; glocke = glocke[max(0, int(np.argmax(np.abs(glocke) > .25))-200):]; fall = fall[max(0, int(np.argmax(np.abs(fall) > .3))-200):]
t = np.arange(L)/R; at = {s["id"]: s for s in Z["shots"]}
# Publikum: gedämpft im Dunkeln, voll in der Halle, plötzlich weg beim Sturz, Explosion beim Sieg
full = np.stack([loop(menge, D), np.roll(loop(menge, D), int(2.1*R))], 1); far = F(full, 420, "low"); roar = np.stack([loop(jubel, D), np.roll(loop(jubel, D), int(1.7*R))], 1); ch = np.stack([loop(chor, D, .3)]*2, 1)
mute = 1-sm(t, Z["fall"]-.55, Z["fall"]-.35)*(1-sm(t, 57.9, 58.1)); kv = lambda p: np.interp(t, *zip(*p))
crowd += far*(kv([(0, .05), (4.6, .25), (5.2, 0), (50.6, 0), (51.2, .2), (57.8, .3), (58.1, 0), (66, 0)]))[:, None]
crowd += full*(kv([(0, 0), (4.8, 0), (5.3, .5), (8.6, .4), (15, .3), (22, .26), (27.4, .1), (31.6, .1), (32.2, .24), (40, .3), (42, .5), (50, .5), (66, .4)])*mute)[:, None]
crowd += roar*(kv([(0, 0), (4.8, 0), (5.4, .42), (8.4, .18), (9, .08), (15.8, .12), (16.6, .24), (21, .12), (22, .03), (41.5, .06), (42.4, .42), (47.4, .45), (48.4, .16), (49.1, .2), (49.35, .62), (50.7, .5), (57.95, .2), (58.15, .85), (62, .65), (64.6, .5), (66, 0)])*mute)[:, None]
crowd += ch*(kv([(0, 0), (9, 0), (12.3, .16), (14.5, .05), (33, .0), (36, .2), (41, .34), (47, .34), (48.5, .1), (50, .2), (58, 0), (59.5, .3), (66, .3)])*mute)[:, None]
# Herzschlag und Scheinwerfer
for q in (.45, 1.35, 2.25, 3.15, 4.05): heart(q, .95)
for q in (22.1, 22.95, 23.7): heart(q, .4)
for q in np.arange(27.7, 31.6, .92): heart(q, .62)
for q in np.arange(51.9, 57.6, .86): heart(q, .9)
xx = T(1.2); clank = sum(np.sin(2*np.pi*f*xx)*np.exp(-xx*k) for f, k in ((143, 9), (371, 11), (822, 16), (1530, 24)))/4+.8*norm(F(N(1.2), [200, 2400], "band"))*np.exp(-xx*38)
for q in Z["lights"]: add(clank, q, .55); add(F(np.sign(np.sin(2*np.pi*100*T(.8))), [90, 900], "band")*np.exp(-T(.8)*3.5), q+.05, .08)
# Schnitte
for i, s in enumerate(Z["shots"][1:]):
    if s["id"] in ("handschuhe", "duell", "augen", "zaehlen", "zaehlen2"): add(woosh(.8, 160, 420), s["a"]-.4, .3); continue
    a, b = ((400, 3200), (2600, 450), (700, 4500))[i % 3]; add(woosh(.42, a, b), s["a"]-.21, .32, pan=(-.4, .4)[i % 2])
add(sweep(1.9, 120, 3200)*(T(1.9)/1.9)**2.2, 3.1, .5); add(woosh(3.6, 140, 900), 4.9, .55)
for q, g in ((2.95, .75), (8.72, .85), (12.2, .85), (36.1, .85), (40.85, .8), (59.0, .5)): add(boom, q, g)
add(sweep(1.7, 200, 5200)*(T(1.7)/1.7)**2.4, Z["greatest"]-1.7, .5); add(boom, Z["greatest"], 1.15); add(boom, 58.05, 1.0)
for i, q in enumerate(Z["bell"]): add(glocke, q, .8 if i == 0 else .6)
add(glocke, 40.9, .5)
# Schläge
for i, h in enumerate(Z["hits"]):
    p = h["power"]; slow = h["shot"] in ("zeitlupe", "rechte"); tired = p < .5; pan = (-.25, .25)[i % 2]; k = rng.uniform(.92, 1.08)*(.62 if slow else .85 if tired else 1)*(.88 if h["goal"] == "body" else 1)
    d = .5 if slow else .26; add(woosh(d, 350, 1900 if slow else 3400), h["t"]-d*.75, .34 if tired else .5, pan=pan)
    g = min(1.25, .55+.4*p); add(pitch(treffer, k), h["t"], g, pan=pan*.6); add(sub(.5, 42 if slow else 54), h["t"], g*.8)
    if h["goal"] != "guard": add(slap(), h["t"], g*.55, pan=pan*.6)
    if slow or p > 1.8: add(boom, h["t"], .55*min(1.6, p))
    if h["goal"] == "body": add(pitch(atmen, 1.25)[:int(.35*R)]*np.linspace(1, 0, int(.35*R)), h["t"]+.05, .3)
for s in ("schlag1", "koerper", "seile", "konter", "kreis1", "kreis2"): add(schritte[:int((at[s]["b"]-at[s]["a"])*R)], at[s]["a"], .3)
for q, g in ((24.55, .75), (25.95, .45), (26.5, .4), (36.6, .5), (38.6, .45)): add(pitch(seile, .85), q, g)
for q in (27.75, 48.55): add(woosh(1.6, 700, 90), q-.5, .5)
br = np.concatenate([atmen, atmen]); add(br[:int(3.9*R)]*np.minimum(1, np.minimum(T(3.9)*4, (3.9-T(3.9))*4)), 32.0, .42); add(pitch(atmen, .92), 37.4, .38); add(pitch(br, .8)[:int(5.6*R)], 52.2, .33)
# Sturz und Anzählen
add(fall, Z["fall"], 1.1); add(boom, Z["fall"], 1.05)
xx = T(3); ring = np.sin(2*np.pi*3150*xx)*np.exp(-xx*1.5); add(ring, Z["fall"]+.05, .035)
for i, q in enumerate(Z["count"]): add(sub(.6, 58), q, .8); add(slap(), q, .18); add(clank, q, .1+.012*i)
# Musik: tiefes Dröhnen, Trommeln im Kampf, goldenes Finale
hz = lambda n: 440*2**((n-69)/12)
def pad(notes, d, bright, a=.4, r=.6):
    x = T(d); o = np.zeros((len(x), 2)); e = np.minimum(1, x/a)*np.minimum(1, (d-x)/r)
    for n in notes:
        for c, dt in ((0, -.004), (1, .004), (0, .0015), (1, -.0015)):
            ph = (hz(n)*(1+dt)*x+rng.random()) % 1; o[:, c] += 2*ph-1
    return F(o, bright, "low")*e[:, None]/len(notes)/2
for a, d, n, g in ((0, 5, (26, 33), .5), (4.9, 4, (26, 38, 41), .5), (8.7, 3.5, (26, 38, 45), .5), (12.1, 3, (29, 41, 48), .5), (15.9, 6, (26, 33, 38), .45), (21.8, 5.6, (24, 36, 39), .45), (27.2, 5, (22, 34, 41), .5), (31.9, 4.2, (26, 38, 41), .4), (35.9, 4.6, (26, 38, 45), .45), (40.3, 7.2, (26, 38, 45, 50), .55), (47.3, 3.3, (22, 34, 41, 46), .55)): add(pad([q+12 for q in n], d+.5, 520 if a < 40 else 900), a, g, music)
drum = lambda f: np.sin(2*np.pi*(f*T(.5)+4*(1-np.exp(-T(.5)*40))))*np.exp(-T(.5)*9)+.25*norm(F(N(.5), [200, 1500], "band"))*np.exp(-T(.5)*45)
def drums(a, b, bpm, g, pat):
    q = a; i = 0
    while q < b-.05:
        if pat[i % len(pat)] == "x": add(drum(62), q, g, music, -.15)
        elif pat[i % len(pat)] == "o": add(drum(104), q, g*.6, music, .3)
        q += 60/bpm/2; i += 1
drums(4.9, 8.6, 120, .3, "x.o.x.oo"); drums(15.95, 21.8, 126, .4, "x.oox.o."); drums(31.9, 40.3, 92, .3, "x...o..."); drums(41.7, 47.3, 138, .45, "x.oox.oo")
add(sweep(1.9, 90, 2600)*(T(1.9)/1.9)**2, 47.35, .45)
for a, d, n in ((58.05, 2.1, (38, 50, 57, 62, 66)), (60.15, 2.1, (43, 50, 59, 62, 67)), (62.25, 3.75, (38, 45, 50, 57, 62, 66, 69, 74))): add(pad(n, min(d+.4, D-a), 2600, .12, .5), a, .95, music)
drums(58.05, 62.2, 116, .35, "x.o.x.oo")
for i in range(60): q = 58.3+rng.random()*6.8; f = hz(rng.choice([86, 90, 93, 98, 102])); add(np.sin(2*np.pi*f*T(.9))*np.exp(-T(.9)*6), q, .022, music, rng.uniform(-.8, .8))
fx = hall(fx, .16); music = hall(music, .3)
duck = np.ones(L)
for a, s in zip(Z["voices"], seg): e = s["words"][-1]["end"]; duck = np.minimum(duck, 1-.62*sm(t, a-.15, a+.1)*(1-sm(t, a+e, a+e+.35)))
mix = crowd*.5*duck[:, None]+music*.42*(duck[:, None]*.9+.1)+fx*.5*(duck[:, None]*.72+.28)
mix *= (np.minimum(1, (D-t)/.7))[:, None]; mix = np.tanh(mix*1.25)*.8
f = tempfile.mktemp(".wav"); wavfile.write(f, R, (mix*32767).astype(np.int16)); subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f, "-c:a", "libmp3lame", "-b:a", "192k", pub+"sound.mp3"], check=True); os.remove(f)
# Messung: Stimme gegen Hintergrund
for i, (a, s) in enumerate(zip(Z["voices"], seg)):
    v = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", pub+f"{i:02d}.mp3", "-f", "f32le", "-ac", "1", "-ar", str(R), "-"], capture_output=True).stdout, np.float32); b = mix[int(a*R):int(a*R)+len(v)].mean(1); db = lambda q: 20*np.log10(np.sqrt((q**2).mean())+1e-9); print(i, "Stimme", round(db(v), 1), "Hintergrund", round(db(b), 1))
print("Spitze", np.abs(mix).max().round(2))
