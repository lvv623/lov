"""Aus der Spracherkennung (ElevenLabs Scribe, JSON mit Wortzeiten) public/fuenf/worte.json bauen.

  python3 scripts/fuenf/worte.py scribe.json

Der Liedtext gehoert den Urhebern und liegt deshalb nicht im Repository. ZEILEN sagt, wie viele
Woerter zusammen im Bild stehen, FARBEN faerbt Woerter nach ihrer Nummer.
"""
import json
import sys

ZEILEN = [3, 3, 3, 2, 3, 3, 3, 2, 4, 3, 1, 3, 2, 4, 2, 4]
FARBEN = {0: "cyan", 1: "cyan", 5: "rot", 7: "cyan", 10: "cyan", 13: "pink", 16: "gold", 19: "gold", 24: "pink", 28: "rot", 29: "cyan", 32: "rot", 34: "pink", 38: "rot", 40: "cyan", 41: "rot"}
MIT_JO = {"Темным": "Тёмным", "темным": "тёмным", "звездам": "звёздам", "ведет": "ведёт", "Все": "Всё"}

start = json.load(open("src/fuenf/zeitleiste.json"))["start"]
worte = []
for w in json.load(open(sys.argv[1]))["words"]:
    if w["type"] != "word":
        continue
    teile = w["text"].split("-")
    for i, s in enumerate(teile):  # Doppelwoerter einzeln einblenden
        d = (w["end"] - w["start"]) / len(teile)
        kern = s.strip(".,")
        worte.append({"w": s.replace(kern, MIT_JO.get(kern, kern)) + ("-" if i < len(teile) - 1 else ""), "a": round(w["start"] + i * d - start, 3), "e": round(w["start"] + (i + 1) * d - start, 3)})
assert sum(ZEILEN) == len(worte), (sum(ZEILEN), len(worte))
out, k = [], 0
for n in ZEILEN:
    z = worte[k : k + n]
    for i, w in enumerate(z):
        if k + i in FARBEN:
            w["f"] = FARBEN[k + i]
    out.append(z)
    k += n
json.dump(out, open("public/fuenf/worte.json", "w"), ensure_ascii=False)
for z in out:
    print(z[0]["a"], " ".join(w["w"] + ("*" if "f" in w else "") for w in z))
