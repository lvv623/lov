"""Schnittplan -> src/blau/plan.json:  python3 plan.py <Ordner>   (Szenen laufen lippensynchron zum Lied, der Schluss ist neu geschnitten)"""
import json
import os
import sys

A, AB, ENDE = sys.argv[1], 0.1, 39.95
Z = json.load(open(f"{A}/zeiten.json"))
N = list(Z)
S = []
for i, n in enumerate(N):
    bis = Z[N[i + 1]][0] if i + 1 < len(N) else 38.565
    S.append((n, n, Z[n][0], bis, Z[n][0], bis))
S += [("x0", "c31", 38.565, 39.04, 34.62, 35.1), ("x1", "c33", 39.04, 39.48, 37.5, 37.94), ("x2", "c34", 39.48, ENDE, 38.3, 38.53), ("ab", "c22", ENDE, 44.6, 25.12, 27.88)]
spuren = []
for id, clip, a, b, p, q in S:
    f0, f1 = round((a - AB) * 60), round((b - AB) * 60)
    spuren.append(dict(id=id, clip=clip, von=f0, q=[round(p + (q - p) * k / (f1 - f0), 4) for k in range(f1 - f0)]))
json.dump(dict(ab=AB, bilder=spuren[-1]["von"] + len(spuren[-1]["q"]), abspann=ENDE, mosh=["c10", "c18", "c28"], spuren=spuren), open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/blau/plan.json", "w"), separators=(",", ":"))
print(spuren[-1]["von"] + len(spuren[-1]["q"]), "Bilder")
