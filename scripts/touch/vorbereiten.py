"""Schrift, Pistole, Kamera, Brille und Weltkarte fuer die Komposition Touch aufbereiten.

python3 vorbereiten.py <AntiqueCamera.glb> <SunglassesKhronos.glb> <land-110m.json>
"""
import io
import json
import struct
import sys
import cv2
import numpy as np
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
from PIL import Image

# Schrift: Umrisse im Format des three.js-FontLoader
f = TTFont("public/sera/bebas.woff2")
gs, cm, em = f.getGlyphSet(), f.getBestCmap(), f["head"].unitsPerEm
gl = {}
for z in "ABCDEFGHIJKLMNOPQRSTUVWXYZ’?!.":
    p = DecomposingRecordingPen(gs)
    gs[cm[ord(z)]].draw(p)
    o = []
    for art, a in p.value:
        n = [round(v) for q in a if q for v in q]
        if art == "moveTo":
            o += ["m", *n]
        elif art == "lineTo":
            o += ["l", *n]
        elif art == "curveTo":
            o += ["b", *n[4:6], *n[0:4]]
        elif art == "qCurveTo":
            for i in range(len(a) - 1):
                e = a[i + 1] if i == len(a) - 2 else ((a[i][0] + a[i + 1][0]) / 2, (a[i][1] + a[i + 1][1]) / 2)
                o += ["q", round(e[0]), round(e[1]), *a[i]]
    gl[z] = {"ha": gs[cm[ord(z)]].width, "o": " ".join(map(str, o))}
json.dump({"glyphs": gl, "resolution": em, "familyName": "Bebas Neue", "boundingBox": {"yMin": 0, "yMax": em}, "underlineThickness": 0}, open("src/touch/schrift.json", "w"), ensure_ascii=False, separators=(",", ":"))

# Pistole: gerade drehen, Umriss fuer Schlitten und Griffstueck
b = Image.open("public/atemweg/pistole.png").rotate(-37.2, expand=True, resample=Image.BICUBIC)
b = b.crop(b.getchannel("A").point(lambda v: 255 * (v > 40)).getbbox())
b.save("public/touch/pistole.png")
a = np.array(b)[..., 3]
print("Pistole", b.size)
TEILUNG = float(sys.argv[4]) if len(sys.argv) > 4 else 0.185
teile = {}
y, x = np.mgrid[0 : a.shape[0], 0 : a.shape[1]]
oben = (y < TEILUNG * a.shape[0]) | (x < 125)
for name, m in (("schlitten", oben), ("griff", ~oben)):
    k = cv2.morphologyEx(((a > 110) & m).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    c, hi = cv2.findContours(k, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    g = max((i for i in range(len(c)) if hi[0][i][3] < 0), key=lambda i: cv2.contourArea(c[i]))
    fein = lambda q: cv2.approxPolyDP(q, 1.6, True)[:, 0].tolist()
    teile[name] = {"aussen": fein(c[g]), "loch": [fein(c[i]) for i in range(len(c)) if hi[0][i][3] == g and cv2.contourArea(c[i]) > 900]}
    print(name, len(teile[name]["aussen"]), len(teile[name]["loch"]))
json.dump({"b": b.size[0], "h": b.size[1], **teile}, open("public/touch/pistole.json", "w"), separators=(",", ":"))


def glb(pfad, ziel, gross):
    r = open(pfad, "rb").read()
    n = struct.unpack("<I", r[12:16])[0]
    j, bi = json.loads(r[20 : 20 + n]), r[28 + n :]
    teile, neu = [], 0
    bild = {i["bufferView"]: i for i in j.get("images", [])}
    for i, v in enumerate(j["bufferViews"]):
        d = bi[v.get("byteOffset", 0) : v.get("byteOffset", 0) + v["byteLength"]]
        if i in bild:
            p = Image.open(io.BytesIO(d))
            if max(p.size) > gross:
                p = p.resize((gross, gross), Image.LANCZOS)
            o = io.BytesIO()
            p.convert("RGB").save(o, "JPEG", quality=90)
            d, bild[i]["mimeType"] = o.getvalue(), "image/jpeg"
        v["byteOffset"], v["byteLength"] = neu, len(d)
        d += b"\0" * (-len(d) % 4)
        teile.append(d)
        neu += len(d)
    j["buffers"] = [{"byteLength": neu}]
    k = json.dumps(j, separators=(",", ":")).encode()
    k += b" " * (-len(k) % 4)
    open(ziel, "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(k) + neu) + struct.pack("<I4s", len(k), b"JSON") + k + struct.pack("<I4s", neu, b"BIN\0") + b"".join(teile))
    print(ziel, 28 + len(k) + neu)


glb(sys.argv[1], "public/touch/kamera.glb", 1024)
glb(sys.argv[2], "public/touch/brille.glb", 512)

# Land als Laenge/Breite-Vielecke (Natural Earth, gemeinfrei)
t = json.load(open(sys.argv[3]))
s, tr = t["transform"]["scale"], t["transform"]["translate"]
arcs = []
for q in t["arcs"]:
    x = np.cumsum(np.array(q), 0)
    arcs.append(np.round(x * s + tr, 2).tolist())
land = []
for g in t["objects"]["land"]["geometries"]:
    for vieleck in g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]]:
        for ring in vieleck:
            p = []
            for i in ring:
                q = arcs[i] if i >= 0 else arcs[~i][::-1]
                p += q if not p else q[1:]
            land.append(p)
json.dump(land, open("src/touch/land.json", "w"), separators=(",", ":"))
print("Land", len(land))
