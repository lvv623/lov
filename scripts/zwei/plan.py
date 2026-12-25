"""Schnittplan: welche Einstellung wann mit welchem Tempo läuft -> src/zwei/plan.json, dazu Liste der benötigten Bilder

python3 plan.py <Arbeitsordner>
"""
import json
import math
import os
import sys

A = sys.argv[1]
B = 0.5075  # ein Schlag
zeiten = json.load(open(f"{A}/zeiten.json"))
rede = [("i1", "auto", 67.55, 71.95), ("i2", "dunkel", 75.4, 76.95), ("i3", "markt", 95.8, 98.4), ("i4", "meth", 3.95, 6.78), ("i5", "wurf", 10.88, 11.6)]
spuren, ton, t = [], [], 0.0


def spur(id, clip, von, bis, a, b, schwung=0.0, tempo=1.0):
    """schwung: Anfang und Ende schnell, Mitte Zeitlupe; tempo < 1: vorne schnell, hinten langsam"""
    f0, f1 = round(von * 60), round(bis * 60)
    n = f1 - f0
    q = []
    for f in range(n):
        x = f / n
        x = x + schwung * math.sin(2 * math.pi * x) / (2 * math.pi)
        x = 1 - (1 - x) ** (1 / tempo)
        q.append(round(a + (b - a) * x, 4))
    spuren.append(dict(id=id, clip=clip, von=f0, q=q))


for id, clip, a, b in rede:
    spur(id, clip, t, t + b - a, a, b)
    ton.append([round(t, 4), a, b])
    t += b - a
T0 = round(t * 60) / 60
d = lambda id, clip, v, b, *r, **k: spur(id, clip, T0 + v * B, T0 + b * B, *r, **k)
d("haus", "haus", 0, 0.9, 11.95, 12.35)
d("boom", "boom", 0.9, 3.5, 12.45, 14.7, tempo=0.5)
d("hut", "hut", 3.5, 5, 86.97, 87.8, schwung=0.8)
d("teilL", "lehrer", 5, 8, 82.02, 83.6)
d("teilR", "hut", 5, 8, 87.35, 88.46)
d("beutel", "beutel", 8, 9, 19.7, 20.6, tempo=0.6)
d("waffe", "waffe", 9, 10, 72.13, 72.95, tempo=0.6)
d("starr", "starr", 10, 12.5, 59.92, 61.1)
d("spiegel", "spiegel", 12.5, 14.5, 128.0, 129.5, schwung=0.7)
d("s1", "schlag1", 14.5, 15, 134.45, 134.98)
d("s2", "schlag2", 15, 15.5, 135.07, 135.41)
d("s3", "schlag3", 15.5, 16, 135.48, 135.83)
d("brille", "brille", 16, 18.5, 89.7, 92.9, schwung=0.75)
d("koffer", "koffer", 18.5, 20, 112.7, 115.2, schwung=0.8)
d("rauch", "rauch", 20, 21, 31.9, 32.9, tempo=0.6)
d("leder", "leder", 21, 22.5, 78.4, 79.6, schwung=0.6)
d("strasse", "strasse", 22.5, 24, 24.2, 26.9, schwung=0.85)
d("d1", "lehrer", 24, 26, 83.5, 84.5)
d("d2", "jacke", 24, 26, 122.0, 123.2)
d("d3", "hut", 24, 26, 86.97, 88.0)
d("wueste", "wueste", 26, 27, 58.3, 59.1, tempo=0.7)
d("s4", "schlag4", 27, 27.5, 135.94, 136.25)
d("s5", "schlag5", 27.5, 28, 136.56, 136.89)
d("beutel2", "beutel", 28, 29, 20.55, 21.35, tempo=0.6)
d("ende", "dunkel", 29, 32, 76.95, 78.15)
gesamt = max(s["von"] + len(s["q"]) for s in spuren)
json.dump(dict(start=T0, schlag=B, bilder=gesamt, ton=ton, spuren=spuren), open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/zwei/plan.json", "w"), separators=(",", ":"))
brauch = set()
for s in spuren:
    z = zeiten[s["clip"]]
    a, b = s["q"][0] - 0.05, s["q"][-1] + 0.09
    brauch |= {f"{s['clip']}_{i:03d}" for i, x in enumerate(z) if a <= x <= b or i < 2 and b >= x or i >= len(z) - 2 and a <= x}
open(f"{A}/brauch.txt", "w").write("\n".join(sorted(brauch)))
print("Drop bei", T0, "| Bilder", gesamt, "| Quelle", len(brauch))
