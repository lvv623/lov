"""Schnittplan (Zeiten im Lied) -> src/musso/plan.json und Liste der benötigten Bilder:  python3 plan.py <Ordner>"""
import json
import math
import os
import sys

A, AB, BIS = sys.argv[1], 0.6, 25.0
Z = json.load(open(f"{A}/zeiten.json"))
# Kennung, Szene, von, bis (Lied), Ausschnitt im Film, Schwung (Mitte langsamer)
S = [
    ("s0", "lauf", 0.6, 2.44, 0.36, 2.2, 0), ("s1", "fahrt", 2.44, 3.86, 2.5, 3.92, 0), ("s2", "brust", 3.86, 4.87, 19.0, 20.0, 0), ("s3", "weit", 4.87, 6.3, 4.96, 5.9, 0.5),
    ("s4", "auto", 6.3, 6.84, 12.2, 13.3, 0.5), ("s5", "vorn", 6.84, 8.42, 7.41, 8.5, 0), ("s6", "ruecken", 8.42, 10.11, 23.4, 25.05, 0.4), ("s7", "nah", 10.11, 12.42, 25.25, 27.48, 0),
    ("s8", "wand", 12.42, 13.8, 10.22, 11.25, 0.6), ("s9", "kueche", 13.8, 17.1, 13.8, 17.02, 0), ("s10", "nacht", 17.1, 18.97, 17.11, 18.87, 0), ("s11", "brust", 18.97, 20.7, 18.98, 20.7, 0),
    ("s12", "fahrt", 20.7, 21.42, 4.0, 4.82, 0.5), ("s13", "auto", 21.42, 22.0, 11.4, 12.4, 0.5), ("s14", "brust", 22.0, 22.76, 20.8, 21.45, 0), ("s15", "ruecken", 22.76, 23.54, 22.76, 23.5, 0), ("s16", "nah", 23.54, BIS, 25.3, 26.05, 0),
]
spuren, brauch = [], set()
for id, clip, a, b, p, q, sw in S:
    f0, f1 = round((a - AB) * 60), round((b - AB) * 60)
    k = [x + sw * math.sin(2 * math.pi * x) / (2 * math.pi) for x in (f / (f1 - f0) for f in range(f1 - f0))]
    q_ = [round(p + (q - p) * x, 4) for x in k]
    spuren.append(dict(id=id, clip=clip, von=f0, q=q_))
    z = Z[clip]
    i0 = max(0, sum(x <= q_[0] for x in z) - 2)
    i1 = min(len(z), sum(x <= q_[-1] for x in z) + 2)
    brauch |= {f"{clip}_{i:03d}" for i in range(i0, i1)}
json.dump(dict(ab=AB, bilder=round((BIS - AB) * 60), mosh=["s6", "s11"], spuren=spuren), open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/musso/plan.json", "w"), separators=(",", ":"))
open(f"{A}/brauch.txt", "w").write("\n".join(sorted(brauch)))
print(len(brauch), "Quellbilder,", round((BIS - AB) * 60), "Bilder")
