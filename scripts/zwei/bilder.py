"""Bereitet das Ausgangsmaterial auf.

python3 bilder.py auszug  <Arbeitsordner> <Video>   Einstellungen ausschneiden, doppelte Bilder entfernen
python3 bilder.py hoch    <Arbeitsordner> i n       Teil i von n auf 1920x1080 hochrechnen (esr.onnx)
python3 bilder.py maske   <Arbeitsordner>           Figur freistellen (rvm.onnx)
python3 bilder.py film    <Arbeitsordner> <Ziel> i n  Zwischenbilder auf 60 fps nach plan.json
"""
import json
import os
import sys

import cv2
import numpy as np

modus, A = sys.argv[1], sys.argv[2]
cv2.setNumThreads(1)
# Name: Anfang, Ende im Ausgangsvideo
SCHNITTE = dict(
    auto=(67.4, 72.0), dunkel=(75.2, 78.2), markt=(95.3, 98.45), meth=(3.9, 6.8), wurf=(10.86, 11.63), haus=(11.92, 12.36), boom=(12.42, 15.58),
    hut=(86.95, 88.48), brille=(89.3, 93.4), lehrer=(82.0, 84.6), leder=(78.3, 79.9), beutel=(18.6, 21.4), waffe=(72.12, 73.9), starr=(59.9, 61.12),
    spiegel=(127.2, 130.2), schlag1=(131.6, 135.0), schlag2=(135.06, 135.42), schlag3=(135.47, 135.84), schlag4=(135.93, 136.26), schlag5=(136.55, 136.9), strasse=(23.6, 28.2), koffer=(112.6, 116.0),
    rauch=(31.5, 34.4), jacke=(120.0, 125.6), wueste=(58.05, 59.8),
)


# hier wird die Figur nicht freigestellt
OHNE = "auto dunkel markt waffe schlag1 schlag2 schlag3 schlag4 schlag5".split()


def lies(p, f=cv2.IMREAD_COLOR):
    return cv2.imread(p, f)


if modus == "auszug":
    os.makedirs(f"{A}/f", exist_ok=True)
    c, zeiten = cv2.VideoCapture(sys.argv[3]), {}
    for name, (a, b) in sorted(SCHNITTE.items(), key=lambda q: q[1]):
        c.set(cv2.CAP_PROP_POS_MSEC, max(0, a - 0.3) * 1000)
        alt, z = None, []
        while True:
            ok, x = c.read()
            t = c.get(cv2.CAP_PROP_POS_MSEC) / 1000
            if not ok or t > b:
                break
            if t < a:
                continue
            x = x[2:590, 118:1163]
            k = cv2.cvtColor(cv2.resize(x, (262, 148), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32)
            if alt is not None and np.abs(k - alt).mean() < 0.12:
                continue
            cv2.imwrite(f"{A}/f/{name}_{len(z):03d}.png", x)
            z.append(round(t, 4))
            alt = k
        zeiten[name] = z
        print(name, len(z), round(len(z) / (b - a), 1), "Bilder je Sekunde")
    json.dump(zeiten, open(f"{A}/zeiten.json", "w"))
elif modus == "hoch":
    import onnxruntime as ort

    i0, n = int(sys.argv[3]), int(sys.argv[4])
    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    s = ort.InferenceSession(f"{A}/esr.onnx", o)
    for f in open(f"{A}/brauch.txt").read().split()[i0::n]:
        p = f"{A}/up/{f}.jpg"
        if os.path.exists(p):
            continue
        a = lies(f"{A}/f/{f}.png")
        k = cv2.resize(a, (800, 450), interpolation=cv2.INTER_AREA)  # Vorlage ist weich: weniger Punkte reichen
        H, W = k.shape[:2]
        x = k[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255
        y = np.zeros((H * 4, W * 4, 3), np.float32)
        for t in range(0, H, 150):
            e, u, v = min(H, t + 150), max(0, t - 16), min(H, t + 166)
            q = s.run(None, {"x": x[:, :, u:v]})[0][0].transpose(1, 2, 0)
            y[t * 4:e * 4] = q[(t - u) * 4:(e - u) * 4]
        y = cv2.resize(y.clip(0, 1)[:, :, ::-1], (1920, 1080), interpolation=cv2.INTER_AREA) * 255
        l = cv2.resize(a, (1920, 1080), interpolation=cv2.INTER_CUBIC).astype(np.float32)
        cv2.imwrite(p + ".t.jpg", (y * 0.72 + l * 0.28).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])
        os.replace(p + ".t.jpg", p)
elif modus == "maske":
    import onnxruntime as ort

    os.makedirs(f"{A}/m", exist_ok=True)
    o = ort.SessionOptions()
    o.intra_op_num_threads = 1
    r = ort.InferenceSession(f"{A}/rvm.onnx", o)
    for name, z in json.load(open(f"{A}/zeiten.json")).items():
        if name in OHNE or len(sys.argv) > 3 and name not in sys.argv[3:]:
            continue
        M = 0
        B = [lies(f"{A}/f/{name}_{i:03d}.png")[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255 for i in range(len(z))]
        for folge in (range(len(z)), range(len(z) - 1, -1, -1)):
            st, R = [np.zeros((1, 1, 1, 1), np.float32)] * 4, [None] * len(z)
            for d in (0, 1):  # erster Durchgang nur zum Einschwingen
                for i in folge:
                    q = r.run(None, dict(src=B[i], r1i=st[0], r2i=st[1], r3i=st[2], r4i=st[3], downsample_ratio=np.array([0.5], np.float32)))
                    st, R[i] = q[2:], q[1][0, 0]
            M = M + np.array(R) / 2
        for i, m in enumerate(M):
            cv2.imwrite(f"{A}/m/{name}_{i:03d}.png", (cv2.resize(m, (960, 540), interpolation=cv2.INTER_AREA) * 255).astype(np.uint8))
        print(name, "fertig")
else:
    Z, i0, n = sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
    plan, zeiten = json.load(open(f"{os.path.dirname(os.path.abspath(__file__))}/../../src/zwei/plan.json")), json.load(open(f"{A}/zeiten.json"))
    os.makedirs(f"{Z}/b", exist_ok=True)
    os.makedirs(f"{Z}/m", exist_ok=True)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    lager, fluss = {}, {}

    def hol(name, i):
        k = (name, i)
        if k not in lager:
            if len(lager) > 5:
                lager.pop(next(iter(lager)))
            gut = lies(f"{A}/up/{name}_{i:03d}.jpg") if not os.environ.get("PROBE") else cv2.resize(lies(f"{A}/f/{name}_{i:03d}.png"), (1920, 1080), interpolation=cv2.INTER_CUBIC)
            m = lies(f"{A}/m/{name}_{i:03d}.png", 0)
            lager[k] = gut, np.zeros((540, 960), np.uint8) if m is None and (os.environ.get("PROBE") or name in OHNE) else m, cv2.cvtColor(cv2.resize(lies(f"{A}/f/{name}_{i:03d}.png"), (640, 360), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
        return lager[k]

    def zieh(b, f, k):
        h, w = b.shape[:2]
        g = cv2.resize(f, (w, h)) * (w / 640) * k
        x, y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
        return cv2.remap(b, x - g[..., 0], y - g[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

    def bild(name, t):
        z = zeiten[name]
        t = min(max(t, z[0]), z[-1] - 1e-4)
        i = max(0, int(np.searchsorted(z, t, "right")) - 1)
        i = min(i, len(z) - 2)
        k = (t - z[i]) / (z[i + 1] - z[i])
        a = hol(name, i)
        if k < 0.04:
            return a[0], a[1]
        b = hol(name, i + 1)
        if k > 0.96:
            return b[0], b[1]
        q = (name, i)
        if q not in fluss:
            fluss.clear()
            fluss[q] = dis.calc(a[2], b[2], None), dis.calc(b[2], a[2], None)
        v, r = fluss[q]
        return [cv2.addWeighted(zieh(a[j], v, k), 1 - k, zieh(b[j], r, 1 - k), k, 0) for j in (0, 1)]

    auftrag = [(s, f) for s in plan["spuren"] for f in range(len(s["q"]))]
    if os.environ.get("PROBE"):  # nur bestimmte Bilder des fertigen Videos
        w = {int(x) for x in os.environ["PROBE"].split(",")}
        auftrag, i0, n = [(s, f) for s, f in auftrag if s["von"] + f in w], 0, 1
    for s, f in auftrag[len(auftrag) * i0 // n:len(auftrag) * (i0 + 1) // n]:
        p = f"{s['id']}_{f:04d}.jpg"
        if os.path.exists(f"{Z}/m/{p}"):
            continue
        t, v = s["q"][f], (s["q"][min(f + 1, len(s["q"]) - 1)] - s["q"][max(0, f - 1)]) / 2
        # bei schneller Rampe mehrere Zeitpunkte mitteln
        w = min(5, max(1, round(abs(v) * 60 / 1.6)))
        T = [bild(s["clip"], t + v * 0.7 * (j / w - 0.35 * (w > 1))) for j in range(w)]
        cv2.imwrite(f"{Z}/b/{p}", np.mean([x[0].astype(np.float32) for x in T], 0).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 93])
        cv2.imwrite(f"{Z}/m/{p}", np.mean([x[1].astype(np.float32) for x in T], 0).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
