"""Kamerasprünge auf den Beat; die Aufnahme läuft lippensynchron mit -> src/maybach/plan.json:  python3 plan.py"""
import json
import os

AB, BIS = 0.0, 12.4
# von, bis (Lied), Film von, bis (None: läuft mit dem Lied), Bildmitte x/y (von oben), Zoom
S = [
    (0, 0.72, None, 0.5, 0.45, 1.0), (0.72, 1.5, None, 0.52, 0.36, 1.32), (1.5, 2.13, None, 0.5, 0.47, 1.06), (2.13, 2.8, None, 0.62, 0.36, 1.25), (2.8, 3.57, None, 0.44, 0.45, 1.25),
    (3.57, 4.4, None, 0.5, 0.46, 1.02), (4.4, 5.39, None, 0.55, 0.42, 1.25), (5.39, 6.49, None, 0.5, 0.47, 1.0), (6.49, 7.37, None, 0.5, 0.45, 1.04), (7.37, 8.03, None, 0.68, 0.36, 1.3),
    (8.03, 8.95, None, 0.45, 0.42, 1.08), (8.95, 9.85, None, 0.52, 0.47, 1.0), (9.85, 10.74, None, 0.58, 0.38, 1.3), (10.74, 11.16, (10.74, 11.0), 0.5, 0.46, 1.04), (11.16, 11.6, (9.05, 9.45), 0.5, 0.48, 1.02), (11.6, BIS, (10.45, 11.0), 0.55, 0.44, 1.06),
]
spuren = []
for i, (a, b, film, x, y, z) in enumerate(S):
    f0, f1 = round((a - AB) * 60), round((b - AB) * 60)
    p, q = film or (a, b)
    spuren.append(dict(id=f"s{i}", clip="film", von=f0, aus=[x, round(1 - y, 3), z], q=[round(p + (q - p) * f / (f1 - f0), 4) for f in range(f1 - f0)]))
json.dump(dict(ab=AB, bilder=round((BIS - AB) * 60), mosh=["s7", "s14"], spuren=spuren), open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/maybach/plan.json", "w"), separators=(",", ":"))
print(round((BIS - AB) * 60), "Bilder")
