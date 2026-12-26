"""Schnittliste auf den Takt (145 BPM) -> src/nachtblau/plan.json

Takt n liegt bei 0,036 + 0,41414 n Sekunden. Kennung: Beginn (Takt), Ausschnitt im Quellvideo, Bildausschnitt, Blauton-Fenster, Balken
"""
import json
import os

T0, TAKT, ENDE = 0.036, 0.41414, 27.0
V, A = (0, 57, 592), (40, 78, 533)  # Bildausschnitt x, y, Breite; A meidet Logo und Einblendung
# Takt, von, bis, Ausschnitt, blaue Takte (von, bis relativ), Balken oben/unten
S = [
    (0, 204.15, 204.95, A, None, 1), (2, 293.0, 293.45, V, None, 0), (3, 75.95, 76.75, V, (0.5, 2), 0), (5, 147.33, 148.05, V, None, 0), (7, 45.25, 45.85, V, (1, 2), 0), (9, 155.3, 156.2, A, None, 0), (11, 162.1, 162.6, A, (0, 1), 0),
    (12, 65.9, 66.7, V, None, 0), (14, 68.85, 69.6, V, (0.5, 2), 0), (16, 110.26, 110.6, V, None, 1), (17, 113.95, 114.35, V, None, 1), (18, 239.2, 239.6, V, (1, 2), 0), (20, 162.3, 163.05, A, None, 0), (22, 79.08, 79.55, V, None, 0),
    (23, 187.95, 188.45, A, None, 0), (24, 57.9, 58.75, V, (0, 1), 1), (26, 274.1, 275.0, V, None, 0), (28, 42.25, 43.0, V, (0.5, 2), 0), (30, 112.6, 113.0, V, None, 0), (31, 294.25, 295.1, V, None, 1), (33, 129.18, 129.52, V, (0, 1), 0),
    (34, 129.55, 130.4, V, (1, 2), 0), (36, 169.2, 169.65, V, None, 0), (37, 148.1, 148.5, V, (0, 1), 0), (38, 49.8, 50.75, V, None, 1), (40, 236.95, 237.85, V, (0, 1), 0), (42, 177.1, 178.3, A, (1.5, 2.2), 0), (45, 211.0, 211.85, A, (1, 2), 0),
    (47, 222.6, 223.5, V, None, 1), (49, 32.05, 32.85, V, None, 0), (51, 62.55, 63.05, V, None, 0), (52, 58.6, 59.1, V, (0, 1), 0), (53, 278.8, 279.4, V, None, 0), (55, 160.3, 161.2, A, (1, 2), 0), (57, 34.6, 35.1, V, None, 0),
    (58, 192.65, 193.4, A, None, 0), (60, 234.2, 235.0, V, (0.5, 2), 0), (62, 219.0, 219.6, V, None, 1), (63, 40.05, 40.9, V, (1, 2), 0),
]
t = lambda n: T0 + TAKT * n
L = []
for i, (n, a, b, aus, bl, bk) in enumerate(S):
    f0, f1 = (0 if i == 0 else round(t(n) * 60)), (round(t(S[i + 1][0]) * 60) if i + 1 < len(S) else round(ENDE * 60))
    L.append(dict(id=f"s{i}", clip=f"s{i}", von=f0, takt=n, q=[a, b], aus=aus, blau=[round((t(n + v) - t(n)) * 60) for v in bl] if bl else None, balken=bk, n=f1 - f0))
if __name__ == "__main__":
    import sys

    Z = json.load(open(f"{sys.argv[1]}/zeiten.json"))
    for s in L:
        z = Z[s["clip"]]
        s["q"] = [round(z[0] + (z[-1] - z[0]) * f / (s["n"] - 1), 4) for f in range(s["n"])]
    json.dump(dict(bilder=round(ENDE * 60), t0=T0, takt=TAKT, mosh=[], spuren=L), open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/nachtblau/plan.json", "w"), separators=(",", ":"))
    print(round(ENDE * 60), "Bilder", len(L), "Schnitte")
