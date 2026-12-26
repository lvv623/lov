"""Schnittplan auf den Bass -> src/batzen/plan.json:  python3 plan.py <Ordner mit zeiten.json>"""
import json
import math
import os

AB, BIS = 0.9, 24.3
# Kennung, Szene, von, bis (Lied), Ausschnitt im Film, Schwung (Mitte langsamer), Bildmitte x/y (von oben), Zoom
S = [
    ("s0", "wand", 0.9, 2.31, 3.1, 3.72, 0, 0.42, 0.5, 1.12), ("s1", "zeig", 2.31, 2.9, 0.0, 0.3, 0.4, 0.5, 0.42, 1.18), ("s2", "nacht", 2.9, 3.84, 2.17, 2.75, 0, 0.5, 0.52, 1.1),
    ("s3", "fahrt", 3.84, 4.72, 1.1, 1.85, 0, 0.46, 0.46, 1.04), ("s4", "kueche", 4.72, 6.45, 6.08, 7.6, 0, 0.5, 0.5, 1.0), ("s5", "geh", 6.45, 7.39, 0.4, 1.07, 0.3, 0.45, 0.45, 1.1),
    ("s6", "wand", 7.39, 8.73, 3.65, 4.33, 0, 0.45, 0.48, 1.08), ("s7", "zwei", 8.73, 9.95, 4.4, 5.2, 0, 0.45, 0.58, 1.14), ("s8", "zeig", 9.95, 10.75, 0.3, 0.0, 0, 0.49, 0.38, 1.28),
    ("s9", "nacht", 10.75, 11.84, 2.5, 3.07, 0, 0.5, 0.55, 1.3), ("s10", "geh", 11.84, 12.65, 0.6, 1.07, 0, 0.45, 0.4, 1.35), ("s11", "fahrt", 12.65, 13.5, 1.5, 2.13, 0, 0.48, 0.44, 1.14),
    ("s12", "kueche", 13.5, 14.5, 6.12, 6.85, 0, 0.53, 0.44, 1.2), ("s13", "wand", 14.5, 15.66, 3.2, 3.9, 0, 0.4, 0.44, 1.2), ("s14", "zwei", 15.66, 17.02, 5.1, 6.0, 0, 0.45, 0.55, 1.05),
    ("s15", "fahrt", 17.02, 18.02, 1.12, 2.0, 0, 0.5, 0.48, 1.08), ("s16", "wand", 18.02, 18.92, 3.55, 4.33, 0, 0.42, 0.5, 1.1), ("s17", "nacht", 18.92, 20.62, 2.17, 3.07, 0, 0.52, 0.56, 1.2),
    ("s18", "geh", 20.62, 21.5, 0.37, 1.0, 0, 0.46, 0.46, 1.15), ("s19", "zwei", 21.5, 22.7, 4.7, 5.9, 0, 0.45, 0.62, 1.3), ("s20", "kueche", 22.7, BIS, 6.9, 8.13, 0, 0.53, 0.5, 1.06),
]
spuren = []
for id, clip, a, b, p, q, sw, x, y, z in S:
    f0, f1 = round((a - AB) * 60), round((b - AB) * 60)
    k = [v + sw * math.sin(2 * math.pi * v) / (2 * math.pi) for v in (f / (f1 - f0) for f in range(f1 - f0))]
    spuren.append(dict(id=id, clip=clip, von=f0, aus=[x, round(1 - y, 3), z], q=[round(p + (q - p) * v, 4) for v in k]))
json.dump(dict(ab=AB, bilder=round((BIS - AB) * 60), mosh=["s7", "s14"], spuren=spuren), open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/batzen/plan.json", "w"), separators=(",", ":"))
print(round((BIS - AB) * 60), "Bilder")
