"""Querformat: Ausschnitt 16:9 je Quellbild und Lage des Hochkant-Ausschnitts darin

python3 quer.py <Ordner> -> src/musso/quer.json
"""
import json
import os
import sys


def ausschnitt(r, c, i):
    oben, hoch = (90, 498) if c == "fahrt" else (r["oben"], r["hoch"])  # bei der Fahrt liegt oben eine Einblendung
    b = min(1045, hoch * 16 / 9)
    x = r["x"][i] + r["breit"] / 2 - b / 2
    return min(max(0, x), 1045 - b), oben, hoch, b


if __name__ == "__main__":
    A, D = sys.argv[1], f"{os.path.dirname(os.path.abspath(__file__))}/../../src/musso"
    R, Z = (json.load(open(f"{A}/{n}.json")) for n in ("rahmen", "zeiten"))
    o = {}
    for s in json.load(open(f"{D}/plan.json"))["spuren"]:
        r, z = R[s["clip"]], Z[s["clip"]]
        li = []
        for q in s["q"]:
            i = min(range(len(z)), key=lambda k: abs(z[k] - q))
            x, _, _, b = ausschnitt(r, s["clip"], i)
            li.append(round((r["x"][i] - x) / b, 4))
        o[s["id"]] = dict(s=round(r["breit"] / b, 4), v=li)
    json.dump(o, open(f"{D}/quer.json", "w"), separators=(",", ":"))
