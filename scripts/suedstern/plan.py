"""Szenen: Name, Beginn im Lied, Ausschnitt im Quellvideo, Bildausschnitt x, y, Breite, Maske (f Figur, h Himmel) -> src/suedstern/plan.json"""
import json
import os
import sys

ENDE = 12.5
S = [
    ("jacke", 0, 279.66, 280.56, (0, 57, 592), "f"), ("nike", 1.36, 162.6, 163.05, (40, 74, 533), "-"), ("tee", 2.08, 128.17, 128.95, (0, 66, 592), "-"), ("jungs", 2.76, 42.13, 42.95, (0, 70, 592), "f"),
    ("berg", 3.84, 131.45, 132.52, (0, 0, 592), "h"), ("auto", 5.0, 129.56, 130.49, (0, 60, 592), "-"), ("schild", 6.6, 210.95, 211.9, (0, 0, 592), "h"), ("rad", 7.36, 65.6, 66.33, (0, 40, 592), "f"),
    ("berlin", 8.6, 58.32, 59.3, (0, 0, 592), "h"), ("frueh", 9.24, 4.55, 5.6, (0, 0, 592), "f"), ("fahrt", 10.2, 23.9, 25.05, (0, 60, 592), "-"), ("katze", 11.3, 125.0, 126.25, (0, 36, 592), "-"),
]
if __name__ == "__main__":
    Z, L = json.load(open(f"{sys.argv[1]}/zeiten.json")), []
    for i, (n, t, *_) in enumerate(S):
        a, b, z = round(t * 60), round((S[i + 1][1] if i + 1 < len(S) else ENDE) * 60), Z[n]
        # 12 Bilder Nachlauf für weiche Übergänge
        N = b - a + (12 if i + 1 < len(S) else 0)
        L.append(dict(id=n, von=a, bis=b, maske=S[i][5] != "-", q=[round(z[0] + (z[-1] - z[0]) * f / (N - 1), 4) for f in range(N)]))
    json.dump(dict(bilder=round(ENDE * 60), spuren=L), open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/suedstern/plan.json", "w"), separators=(",", ":"))
