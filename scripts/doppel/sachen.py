"""Realistische Gegenstände für die Einblendungen mit Mitsuba 3 (Pfadverfolgung) und OIDN rechnen, freigestellt als WebP mit Alpha

python3 sachen.py <Soldier.glb> <Ziel> <Name> i n [Proben] [Bilder…]     -> <Ziel>/<Name>/NNN.webp
"""
import functools
import os
import sys
import tempfile

import cv2
import mitsuba as mi
import numpy as np

mi.set_variant("llvm_ad_rgb")
import oidn  # noqa: E402

from figur import Figur, achse  # noqa: E402

GLB, ZIEL, NAME, I, N = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
SPP = int(sys.argv[6]) if len(sys.argv) > 6 else 48
# Bilder bei 60/s, Größe, Kamera (Höhe des Blickpunkts, Abstand, Höhe der Kamera, Winkel)
PLAN = {
    "stern": (72, (640, 720), (0.70, 5.6, 1.0, 17)),
    "blaulicht": (126, (720, 640), (0.5, 5.2, 1.15, 16)),
    "sanduhr": (108, (760, 760), (0.86, 6.0, 1.35, 20)),
    "soldat": (236, (660, 900), (1.23, 6.6, 1.42, 12.2)),
    "grab": (90, (700, 760), (0.72, 6.0, 1.15, 17.5)),
    "hammer": (108, (900, 760), (0.66, 5.6, 1.5, 21)),
    "mikro": (96, (700, 800), (0.80, 6.0, 1.05, 17.5)),
    "krone": (76, (800, 640), (0.50, 5.6, 1.75, 17)),
    "herz": (104, (800, 720), (0.08, 6.0, 0.6, 27)),
    "wuerfel": (84, (900, 700), (0.62, 6.0, 2.3, 19)),
    "flugzeug": (90, (1000, 560), (0.0, 7.0, 0.55, 17.5)),
    "eiffel": (80, (620, 900), (1.53, 9.0, 0.9, 22.0)),
    "rose": (96, (700, 800), (0.55, 6.0, 2.1, 24)),
    "parfum": (80, (640, 760), (0.86, 6.0, 1.35, 20.5)),
    "diamant": (80, (800, 700), (-0.24, 6.0, 1.3, 20.5)),
    "fussball": (80, (720, 720), (0.62, 6.0, 1.2, 17)),
}
ANZ, (B, H), (ZY, AB, KY, FOV) = PLAN[NAME]
rng = np.random.default_rng(4)
T = mi.ScalarTransform4f


def w(x):
    x = float(np.clip(x, 0, 1))
    return x * x * (3 - 2 * x)


TMP = tempfile.mkdtemp()
zahl = [0]
kipp = [np.eye(3), np.zeros(3)]  # zusätzliche Drehung um einen Punkt für den ganzen Gegenstand


def netz(P, F, N=None, uv=None, mat=None, licht=None):
    """Netz als PLY ablegen und mit Material laden"""
    zahl[0] = (zahl[0] + 1) % 40
    f = f"{TMP}/{zahl[0]}.ply"
    P = (np.asarray(P) - kipp[1]) @ kipp[0].T + kipp[1]
    N = None if N is None else np.asarray(N) @ kipp[0].T
    q = [np.asarray(P, np.float32)] + ([np.asarray(N, np.float32)] if N is not None else []) + ([np.asarray(uv, np.float32)] if uv is not None else [])
    k = ["x", "y", "z"] + (["nx", "ny", "nz"] if N is not None else []) + (["u", "v"] if uv is not None else [])
    F = np.asarray(F, np.int32)
    d = np.empty(len(F), dtype=[("n", "u1"), ("i", "<i4", 3)])
    d["n"], d["i"] = 3, F
    with open(f, "wb") as o:
        o.write(("ply\nformat binary_little_endian 1.0\n" + f"element vertex {len(P)}\n" + "".join(f"property float {x}\n" for x in k) + f"element face {len(F)}\nproperty list uchar int vertex_indices\nend_header\n").encode())
        o.write(np.concatenate(q, 1).astype("<f4").tobytes())
        o.write(d.tobytes())
    m = {"type": "ply", "filename": f, "face_normals": N is None, "b": mat}
    if licht:
        m["e"] = licht
    return mi.load_dict(m)


def dreher(prof, n=128, R=None, um=None, glatt=30, rille=None, **k):
    """Drehkörper aus [(Radius, Höhe), …]; Kanten über `glatt` Grad bleiben scharf"""
    prof = np.array(prof, float)
    a = np.linspace(0, 2 * np.pi, n + 1)
    P, NN, UV, F = [], [], [], []
    d = np.diff(prof, axis=0)
    nn = np.stack([d[:, 1], -d[:, 0]], 1) / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-9)
    s = np.r_[0, np.cumsum(np.linalg.norm(d, axis=1))]
    for i in range(len(d)):
        na = nn[i] + nn[i - 1] if i and nn[i] @ nn[i - 1] > np.cos(np.radians(glatt)) else nn[i]
        nb = nn[i] + nn[i + 1] if i + 1 < len(d) and nn[i] @ nn[i + 1] > np.cos(np.radians(glatt)) else nn[i]
        o = sum(len(x) for x in P)
        for (r, y), q, v in ((prof[i], na, s[i]), (prof[i + 1], nb, s[i + 1])):
            q = q / np.linalg.norm(q)
            P.append(np.stack([r * np.cos(a), np.full_like(a, y), r * np.sin(a)], 1))
            NN.append(np.stack([q[0] * np.cos(a), np.full_like(a, q[1]), q[0] * np.sin(a)], 1))
            UV.append(np.stack([a / (2 * np.pi), np.full_like(a, v / s[-1])], 1))
        j = np.arange(n)
        F += [np.stack([o + j, o + n + 1 + j, o + j + 1], 1), np.stack([o + j + 1, o + n + 1 + j, o + n + 2 + j], 1)]
    P, NN = np.concatenate(P), np.concatenate(NN)
    if rille:  # senkrechte Rillen: Zahl, Tiefe
        w = np.arctan2(P[:, 2], P[:, 0])
        oben = np.clip(np.hypot(P[:, 0], P[:, 2]) / rille[2], 0, 1) ** 2
        P[:, [0, 2]] *= (1 + rille[1] * oben * np.cos(rille[0] * w))[:, None]
        k0 = (rille[0] * rille[1] * oben * np.sin(rille[0] * w))[:, None]
        NN = NN + k0 * np.stack([-np.sin(w), 0 * w, np.cos(w)], 1)
        NN /= np.linalg.norm(NN, axis=1, keepdims=True)
    if R is not None:
        P, NN = P @ R.T, NN @ R.T
    if um is not None:
        P = P + np.array(um)
    return netz(P, np.concatenate(F), NN, np.concatenate(UV), **k)


def rund(r, h, f=0.03, y=0.0, n=6):
    """Profil einer Scheibe mit gerundeten Kanten"""
    a = np.linspace(0, np.pi / 2, n)
    return [(1e-4, y)] + [(r - f + f * np.sin(x), y + f - f * np.cos(x)) for x in a] + [(r - f + f * np.cos(x), y + h - f + f * np.sin(x)) for x in a] + [(1e-4, y + h)]


def bild(a, roh=False):
    return {"type": "bitmap", "bitmap": mi.Bitmap(a.astype(np.float32)), "raw": roh, "filter_type": "bilinear", "wrap_mode": "mirror"}


def rau(h, b, st, saat=1):
    r = np.random.default_rng(saat)
    o = np.zeros((h, b), np.float32)
    for sx, sy, g in st:
        o += g * cv2.GaussianBlur(r.standard_normal((h, b)).astype(np.float32), (0, 0), sigmaX=sx, sigmaY=sy) * np.sqrt(sx * sy) * 3.5
    return o


@functools.lru_cache
def holz(dunkel=1.0):
    u = np.linspace(0, 1, 512)[:, None]
    ring = rau(512, 512, [(90, 3, 0.35), (200, 9, 0.4), (30, 0.9, 0.18)], 3)
    k = np.clip(0.5 + 0.3 * np.sin(u * 60 + ring * 5) + 0.35 * ring, 0, 1)[..., None]
    poren = np.clip(rau(512, 512, [(16, 0.7, 1.0)], 6) - 0.75, 0, 1)[..., None]
    return (np.array([0.030, 0.009, 0.004]) * (1 - k) + np.array([0.175, 0.056, 0.019]) * k) * dunkel * (1 - 0.65 * poren)


def lack(farbe, r=0.25, klar=0.6):
    return {"type": "principled", "base_color": farbe, "roughness": r, "specular": 0.5, "clearcoat": klar, "clearcoat_gloss": 0.92}


rgb = lambda *c: {"type": "rgb", "value": list(c)}
metall = lambda c, r=0.12: {"type": "principled", "base_color": rgb(*c), "metallic": 1.0, "roughness": r}


# Farbe der Kantenlichter links/rechts, passend zum Bild dahinter, und Stärke des Hauptlichts
STIMMUNG = {
    "stern": ((1.0, 0.62, 0.30), (0.32, 0.55, 1.0), 1.0),
    "blaulicht": ((1.0, 0.52, 0.48), (1.0, 0.86, 0.74), 0.7),
    "sanduhr": ((1.0, 0.66, 0.30), (0.35, 0.50, 1.0), 0.9),
    "soldat": ((0.80, 0.92, 0.70), (0.55, 0.72, 1.0), 0.75),
    "grab": ((0.50, 0.64, 1.0), (0.95, 0.74, 0.62), 0.6),
    "hammer": ((1.0, 0.66, 0.32), (0.35, 0.52, 1.0), 0.9),
    "mikro": ((1.0, 0.72, 0.38), (0.40, 0.55, 1.0), 0.9),
    "krone": ((1.0, 0.45, 0.42), (1.0, 0.86, 0.66), 0.8),
    "herz": ((0.45, 1.0, 0.72), (0.72, 0.50, 1.0), 0.75),
    "wuerfel": ((1.0, 0.72, 0.60), (0.45, 0.55, 1.0), 0.95),
    "flugzeug": ((1.0, 0.72, 0.45), (0.45, 0.62, 1.0), 0.95),
    "eiffel": ((1.0, 0.70, 0.42), (0.55, 0.62, 1.0), 1.0),
    "rose": ((1.0, 0.70, 0.55), (0.60, 0.62, 1.0), 0.95),
    "parfum": ((1.0, 0.62, 0.55), (0.62, 0.66, 1.0), 0.9),
    "diamant": ((1.0, 0.74, 0.45), (0.40, 0.55, 1.0), 1.0),
    "fussball": ((0.80, 0.90, 1.0), (0.50, 0.60, 1.0), 0.8),
}


def studio(hinten=False):
    """Umgebung: dunkler Boden, Horizont, weiches Hauptlicht, farbige Kantenlichter und viele kleine Lichter der Stadt zum Spiegeln"""
    h, b = 512, 1024
    y, x = np.mgrid[:h, :b]
    az, el = (x + 0.5) / b * 360 - 180, 90 - (y + 0.5) / h * 180
    li, re, st = STIMMUNG[NAME]
    E = (0.012 + 0.07 * np.clip((el + 8) / 98, 0, 1) + 0.16 * np.exp(-(((el - 3) / 7) ** 2)))[..., None] * np.array([0.8, 0.9, 1.15])

    def feld(a, e, ba, be, s, f, k=4.0):
        d = np.abs((az - a + 180) % 360 - 180)
        m = np.clip((ba - d) / k, 0, 1) * np.clip((be - np.abs(el - e)) / k, 0, 1)
        E[:] = E + (m * s)[..., None] * np.array(f)

    feld(48, 42, 24, 17, 9.5 * st, (1, 0.96, 0.9))
    feld(-38, 18, 5, 40, 2.6 * st, (0.92, 0.96, 1.0))
    feld(0, 80, 180, 8, 1.6 * st, (1, 1, 1))
    feld(-112, 18, 20, 44, 11, li)
    feld(118, 18, 20, 44, 11, re)
    if NAME in ("parfum", "diamant"):  # helle Fläche hinter dem Glas, damit es von innen leuchtet
        feld(180, -4, 62, 44, 0.8 if NAME == "parfum" else 0.5, (1, 0.93, 0.86), 34)
        feld(0, -4, 62, 44, 0.25, (1, 0.93, 0.86), 34)
    q = np.random.default_rng(12)
    for _ in range(150):
        a, e, d = q.uniform(-180, 180), q.normal(6, 9), q.uniform(0.5, 1.9)
        f = np.array([(1, 0.72, 0.42), (1, 0.9, 0.78), (0.55, 0.72, 1), li, re][q.integers(5)])
        dd = np.hypot(((az - a + 180) % 360 - 180) * np.cos(np.radians(el)), el - e)
        E[:] = E + (np.clip((d - dd) / 0.3, 0, 1) * q.uniform(1.5, 9))[..., None] * f
    return {"type": "envmap", "bitmap": mi.Bitmap(E.astype(np.float32)), "to_world": T().rotate([0, 1, 0], 180), "scale": 1.0, **({} if hinten else {"visibility": "secondary"})}


def stern(z, D):
    n, a, i, t = 5, 0.52, 0.215, 0.17
    P = []
    F = []
    m = np.array([0, 0.9, 0])
    r = [np.array([np.sin(np.pi * k / n), np.cos(np.pi * k / n), 0]) * (a if k % 2 == 0 else i) + m for k in range(2 * n)]
    for s in (1, -1):
        for k in range(2 * n):
            q = [m + [0, 0, s * t], r[k], r[(k + 1) % (2 * n)]]
            q = q if s < 0 else [q[0], q[2], q[1]]
            F.append([len(P), len(P) + 1, len(P) + 2])
            P += q
    P = np.array(P)
    Q = P.reshape(-1, 3, 3)
    nn = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0])
    nn /= np.linalg.norm(nn, axis=1, keepdims=True)
    NN = (nn[:, None] + 0.75 * (Q - Q.mean(1, keepdims=True))).reshape(-1, 3)
    NN /= np.linalg.norm(NN, axis=1, keepdims=True)
    P, NN = P @ D.T, NN @ D.T
    c = {"type": "roughconductor", "material": "Cr", "alpha": 0.035, "distribution": "ggx"}
    return [netz(P, np.array(F), NN, mat=c), dreher([(1e-4, 0.0), (0.285, 0.0), (0.295, 0.012), (0.295, 0.04)] + [(0.295 - 0.265 * np.sin(x) ** 0.8, 0.04 + 0.30 * (1 - np.cos(x)) ** 1.5) for x in np.linspace(0.12, np.pi / 2, 30)] + [(0.028, 0.42), (0.03, 0.80)], R=D, glatt=40, mat=c)]


def blaulicht(z, D):
    dom = [(0.40, 0.24)] + [(0.40 * np.cos(x) ** 0.55 if x < np.pi / 2 - 1e-3 else 1e-4, 0.52 + 0.42 * np.sin(x)) for x in np.linspace(0, np.pi / 2, 28)]
    # umlaufender Lichtkegel als Leuchttextur
    u = np.linspace(0, 1, 512)[None, :]
    v = np.linspace(0, 1, 128)[:, None]
    ph = (z * 2.05 + 0.25) % 1
    d = np.abs((u - ph + 0.5) % 1 - 0.5)
    k = np.exp(-((d / 0.075) ** 2)) * 8 + np.exp(-((d / 0.19) ** 2)) * 1.1 + 0.03
    k = k * (0.75 + 0.25 * np.cos(u * 2 * np.pi * 56)) * np.exp(-(((v - 0.42) / 0.33) ** 2))
    L = np.stack([0.015 * k + 0.18 * np.maximum(0, k - 1.8), 0.13 * k + 0.35 * np.maximum(0, k - 1.8), 1.0 * k], -1)
    s = lack(rgb(0.012, 0.012, 0.014), 0.3)
    return [
        dreher(dom, n=896, rille=(56, 0.0045, 0.40), mat={"type": "principled", "base_color": rgb(0.002, 0.008, 0.085), "roughness": 0.12, "specular": 0.6, "clearcoat": 1.0, "clearcoat_gloss": 0.97}, licht={"type": "area", "radiance": bild(L[::-1], True)}),
        dreher(rund(0.52, 0.17, 0.04), R=D, mat=s),
        dreher(rund(0.455, 0.09, 0.02, 0.165), R=D, mat=metall((0.9, 0.91, 0.93), 0.1)),
    ]


def sanduhr(z, D):
    k = 0.10 + 0.50 * max(0, z - 0.35)  # Anteil, der schon durch ist
    q = np.clip(z / 0.62, 0, 1)  # wird umgedreht, schwingt kurz nach und steht
    kipp[:] = achse(np.array([0, 0, 1.0]), np.pi * (1 - q) ** 2.2 - 0.05 * np.sin(np.clip((z - 0.45) * 9, 0, np.pi))), np.array([0, 0.86, 0])
    a = np.linspace(-1, 1, 110)
    r = 0.032 + 0.35 * np.sin(np.pi * 0.80 * np.abs(a) ** 0.92) ** 1.35
    y = 0.86 + a * 0.62
    glas = np.stack([r, y], 1)
    innen = lambda h: np.interp(h, y, r) - 0.012
    m = bild(np.clip(np.array([0.72, 0.47, 0.2]) * (1 + 0.22 * rau(256, 256, [(0.6, 0.6, 1.0)], 5)[..., None]), 0, 1))
    sand = {"type": "diffuse", "reflectance": m}
    h0 = 1.36 - 0.42 * k
    oben = [(1e-4, 0.862)] + [(innen(q), q) for q in np.linspace(0.875, h0, 24)] + [(innen(h0) * 0.5, h0 - 0.03), (1e-4, h0 - 0.075)]
    h1 = 0.27 + 0.10 + 0.24 * k
    q = np.linspace(0.262, h1 - 0.09, 18)
    unten = [(1e-4, 0.262)] + [(innen(x), x) for x in q] + [(innen(q[-1]) * 0.45, h1 - 0.03), (1e-4, h1 + 0.03)]
    hz, ms = lack(bild(holz()), 0.3, 0.8), metall((0.85, 0.6, 0.28), 0.2)
    o = [
        dreher(oben, mat=sand),
        dreher(unten, mat=sand),
        dreher([(0.009, h1), (0.007, 0.87)], n=16, mat=sand),
        dreher(glas, R=D, mat={"type": "thindielectric", "int_ior": 1.45}),
        dreher(rund(0.52, 0.12, 0.035, 0.0), R=D, mat=hz),
        dreher(rund(0.52, 0.12, 0.035, 1.6), R=D, mat=hz),
        dreher(rund(0.37, 0.07, 0.02, 0.18), R=D, mat=ms),
        dreher(rund(0.37, 0.07, 0.02, 1.47), R=D, mat=ms),
    ]
    for g in range(3):
        c = D @ np.array([0.45 * np.cos(g * 2.094 + 0.5), 0, 0.45 * np.sin(g * 2.094 + 0.5)])
        o.append(dreher([(0.028, 0.1), (0.028, 0.5), (0.042, 0.56), (0.028, 0.62), (0.028, 1.1), (0.042, 1.16), (0.028, 1.22), (0.028, 1.62)], n=32, um=c, mat=ms))
    return o


fig = Figur(GLB) if NAME == "soldat" else None


def kleidung():
    """Farbtextur der Figur in Oliv umfärben (helle Lackflächen und rote Streifen), Abrieb, Gurte und Stoff bleiben; dazu Rauheit und Normalenkarte"""
    c = (fig.textur(1)[..., ::-1] / 255.0) ** 2.2
    hsv = cv2.cvtColor(fig.textur(1), cv2.COLOR_BGR2HSV).astype(float)
    hell = c.max(-1)
    lack_ = np.clip((hell - 0.16) / 0.18, 0, 1) * (np.abs(hsv[..., 0] - 14) < 14)
    rot = ((hsv[..., 0] < 6) | (hsv[..., 0] > 172)) & (hsv[..., 1] > 150) & (hsv[..., 2] > 60)
    m = cv2.GaussianBlur(np.maximum(lack_, rot * 1.0).astype(np.float32), (0, 0), 0.8)[..., None]
    lum = np.where(rot, 0.42, np.clip(c @ [0.3, 0.55, 0.15], 0, 1))[..., None]
    dreck = np.clip(rau(1024, 1024, [(2, 2, 0.5), (14, 14, 0.7), (60, 60, 0.8)], 31), -2, 2)[..., None]
    oliv = np.array([0.058, 0.056, 0.027]) * (0.25 + 1.6 * lum) * (1 + 0.16 * dreck)
    aus = np.clip(c * 0.55 * (1 - m) + oliv * m, 0.004, 1)
    rh = np.clip(0.78 - 0.30 * m + 0.05 * dreck, 0.3, 0.95)
    n = fig.textur(0)[..., ::-1] / 255.0
    return aus, np.repeat(rh, 3, 2), n


if fig:
    FARBE, RAUH, NORM = kleidung()
    STOFF = mi.load_dict({"type": "twosided", "a": {"type": "normalmap", "normalmap": bild(NORM, True), "b": {"type": "principled", "base_color": bild(FARBE), "roughness": bild(RAUH, True), "specular": 0.45}}})
    r0 = rau(1024, 1024, [(1.0, 1.0, 0.35), (5, 5, 0.4), (40, 26, 0.6)], 41)
    kr = np.clip((rau(1024, 1024, [(7, 0.7, 0.6), (0.8, 5, 0.4), (3, 3, 0.7)], 42) - 2.1) / 0.15, 0, 1)[..., None]
    HELM = mi.load_dict({"type": "twosided", "a": {"type": "bumpmap", "t": bild(np.repeat(rau(1024, 1024, [(0.9, 0.9, 1.0)], 43)[..., None], 3, 2) * 0.5 + 0.5, True), "scale": 0.0016, "b": {"type": "principled", "base_color": bild(np.clip(np.array([0.040, 0.041, 0.020]) * (1 + 0.16 * r0[..., None]) * (1 - kr) + np.array([0.13, 0.12, 0.10]) * kr, 0.005, 1)), "roughness": bild(np.repeat(np.clip(0.55 + 0.08 * r0[..., None] - 0.2 * kr, 0.25, 0.9), 3, 2), True), "specular": 0.5}}})


def soldat(z, D):
    """marschiert von links herein, dreht sich zur Kamera, blickt zur Person und salutiert"""
    ry = np.array([0, 1.0, 0])

    def vorn(x):
        netze, v, _ = x
        M = achse(ry, -np.arctan2(v[0], v[2]))
        return [(P @ M.T, Q @ M.T, F, uv) for P, Q, F, uv in netze], M @ fig.kopf[0], fig.kopf[1]

    steht = w((z - 0.92) / 0.42)
    blick = 0.42 * w((z - 2.32) / 0.28) * (1 - w((z - 2.72) / 0.22))
    gruss = w((z - 2.78) / 0.34) + 0.05 * np.sin(np.clip((z - 3.12) * 10, 0, np.pi)) * (z > 3.12)
    A = vorn(fig.stramm(gruss, blick)) if steht > 0 else None
    G = vorn(fig.gehen(0.12 + z * 0.95)) if steht < 1 else None
    if A and G:
        netze = [(a[0] * steht + g[0] * (1 - steht), a[1] * steht + g[1] * (1 - steht), a[2], a[3]) for a, g in zip(A[0], G[0])]
        m, l = A[1] * steht + G[1] * (1 - steht), A[2]
    else:
        netze, m, l = A or G
    # Drehung zur Kamera, danach leichtes Wiegen und Atmen
    M = achse(ry, np.radians(72 - 60 * w((z - 0.80) / 0.62) + 1.6 * np.sin(z * 1.7)))
    atem = 0.005 * np.sin(z * 2.6)
    netze = [(P + ry * (atem * np.clip((P[:, 1:2] - 0.9) / 0.5, 0, 1)), Q / np.linalg.norm(Q, axis=1, keepdims=True), F, uv) for P, Q, F, uv in netze]
    o = [netz(P @ M.T, F, Q @ M.T, uv, mat=STOFF) for P, Q, F, uv in netze]
    # klassischer Stahlhelm: Kuppel mit leicht ausgestelltem Rand
    e = np.linspace(0, np.pi / 2, 30)
    hx, hy = 0.70 * l, 0.62 * l
    aussen = [(hx * 1.17, 0.0), (hx * 1.18, 0.006), (hx * 1.07, 0.030)] + [(hx * np.cos(x) if x < 1.57 else 1e-4, 0.04 + hy * np.sin(x)) for x in e]
    innen = [(1e-4, hy * 0.9), (hx * 0.8, hy * 0.4), (hx * 0.98, 0.01), (hx * 1.17, 0.0)]
    nick = achse(np.array([1.0, 0, 0]), 0.10)
    um = M @ (m + [0, 0.55 * l + atem, 0.10 * l])
    o.append(dreher(innen + aussen[1:], R=M @ achse(ry, blick) @ nick @ np.diag([1.0, 1.0, 1.14]), um=um, glatt=35, mat=HELM))
    return o


@functools.lru_cache
def granit():
    """grauer Granit: helle und dunkle Kristalle, Regenspuren von oben, Moos und Erde am Fuß"""
    q = np.random.default_rng(8)
    korn = lambda s, k: np.clip((rau(1024, 1024, [(s, s, 1.0)], k) - 0.9) / 0.25, 0, 1)
    v = np.linspace(0, 1, 1024)[:, None]
    st = 0.115 + 0.016 * rau(1024, 1024, [(0.8, 0.8, 0.6), (30, 30, 0.6), (90, 90, 0.7)], 8)
    st = st * (1 - 0.72 * korn(1.6, 51)) + 0.17 * korn(1.5, 52) + 0.10 * korn(0.8, 53)
    regen = np.clip(rau(1024, 1024, [(7, 160, 0.6), (22, 260, 0.6)], 54), 0, 2) * np.clip(1.25 - v, 0, 1)
    st = np.clip(st * (1 - 0.30 * regen), 0.012, 0.5)[..., None] * np.array([1.0, 0.985, 0.95])
    fleck = rau(1024, 1024, [(3, 3, 0.5), (12, 10, 0.7), (40, 30, 0.7)], 55)
    moos = np.clip((fleck + (v - 0.86) * 9) / 0.7, 0, 1)[..., None] * 0.85
    st = st * (1 - moos) + np.array([0.040, 0.052, 0.018]) * (1 + 0.5 * q.standard_normal((1024, 1024, 1))).clip(0.2, 2) * moos
    hoch = np.repeat((rau(1024, 1024, [(0.9, 0.9, 0.5), (3, 3, 0.4)], 9)[..., None] * 0.5 + 1.6 * moos * (1 + 0.4 * q.standard_normal((1024, 1024, 1)))), 3, 2)
    rh = np.repeat(np.clip(0.42 + 0.45 * moos + 0.10 * regen[..., None], 0.2, 1), 3, 2)
    return {"type": "bumpmap", "a": bild(hoch, True), "b": {"type": "principled", "base_color": bild(st), "roughness": bild(rh, True), "specular": 0.5}, "scale": 0.0035}


def grab(z, D):
    b, t, h = 0.46, 0.13, 0.92
    um = [(-b, 0.1), (b, 0.1), (b, h)] + [(b * np.cos(x), h + 0.40 * np.sin(x)) for x in np.linspace(0, np.pi, 48)[1:-1]] + [(-b, h)]
    um = np.array(um)
    m = um.mean(0)
    P, F, UV = [], [], []
    ringe = [(0.965, t), (1.0, t - 0.03), (1.0, -t + 0.03), (0.965, -t)]
    n = len(um)

    def teil(X, f):
        o = sum(len(p) for p in P)
        P.append(X)
        UV.append(np.stack([(X[:, 0] + X[:, 2]) * 0.6 + 0.5, 0.96 - X[:, 1] * 0.66], 1))
        F.append(np.array(f) + o)

    R = [np.c_[(um - m) * s + m, np.full(n, q)] for s, q in ringe]
    i = np.arange(n)
    e = (i + 1) % n
    for A, C in zip(R, R[1:]):
        teil(np.concatenate([A, C]), np.concatenate([np.stack([i, n + i, e], 1), np.stack([e, n + i, n + e], 1)]))
    for A, v in ((R[0], 1), (R[-1], -1)):
        X = np.concatenate([A, [[*m, A[0, 2]]]])
        teil(X, np.stack([i, e, np.full(n, n)], 1) if v > 0 else np.stack([e, i, np.full(n, n)], 1))
    stein = granit()
    zwei = lambda x: {"type": "twosided", "x": x}
    o = [netz(np.concatenate(P) @ D.T, np.concatenate(F), uv=np.concatenate(UV), mat=zwei(stein))]
    dunkel = zwei({"type": "principled", "base_color": rgb(0.50, 0.33, 0.13), "metallic": 1.0, "roughness": 0.34})

    def quader(x0, x1, y0, y1, z0, z1, mat):
        X = np.array([[x, y, q] for x in (x0, x1) for y in (y0, y1) for q in (z0, z1)])
        f = np.array([[0, 1, 3], [0, 3, 2], [4, 7, 5], [4, 6, 7], [0, 5, 1], [0, 4, 5], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]])
        X2 = np.concatenate([X[q] for q in f])
        return netz(X2 @ D.T, np.arange(36).reshape(-1, 3), uv=np.stack([(X2[:, 0] + X2[:, 2]) * 0.6 + 0.5, 0.96 - X2[:, 1] * 0.66 - X2[:, 2] * 0.3], 1), mat=mat)

    o += [quader(-0.03, 0.03, 0.62, 1.12, t - 0.01, t + 0.028, dunkel), quader(-0.15, 0.15, 0.90, 0.96, t - 0.01, t + 0.028, dunkel)]
    o += [quader(-0.62, 0.62, 0.0, 0.11, -0.24, 0.36, zwei(stein))]
    c = D @ np.array([0.40, 0, 0.255])
    fl = 1 + 0.16 * np.sin(z * 23) + 0.1 * np.sin(z * 41 + 1)
    v = np.linspace(0, 1, 64)[:, None] * np.ones((1, 8))
    L = np.stack([0.95 * np.exp(-(((v - 0.60) / 0.26) ** 2)) + 0.05, 0.16 * np.exp(-(((v - 0.66) / 0.13) ** 2)), 0.02 * np.exp(-(((v - 0.66) / 0.1) ** 2))], -1) * fl
    o += [dreher([(0.10, 0.115), (0.118, 0.16), (0.118, 0.40), (0.098, 0.44)], um=c, mat={"type": "diffuse", "reflectance": rgb(0.16, 0.003, 0.003)}, licht={"type": "area", "radiance": bild(L, True)})]
    o += [dreher([(0.106, 0.112), (0.126, 0.16), (0.126, 0.41), (0.106, 0.45)], um=c, mat={"type": "thindielectric", "int_ior": 1.5})]
    o += [dreher([(0.112, 0.435), (0.118, 0.45), (0.112, 0.475), (0.075, 0.51), (0.045, 0.525), (0.02, 0.55), (1e-4, 0.555)], um=c, mat=metall((0.9, 0.66, 0.3), 0.22))]
    return o


def hammer(z, D):
    hz, ms = lack(bild(holz()), 0.24, 1.0), metall((0.93, 0.68, 0.32), 0.16)
    T0 = 0.62  # Schlagzeitpunkt im Stück
    if z < T0:
        k = z / T0
        wi = 0.42 * w(k / 0.62) if k < 0.62 else 0.42 * (1 - ((k - 0.62) / 0.38) ** 2.2)
    else:
        q = z - T0
        wi = 0.09 * np.abs(np.sin(q * 17)) * np.exp(-q * 8)
    y0 = 0.225
    kopf = [(1e-4, -0.36), (0.13, -0.36), (0.185, -0.335), (0.195, -0.30), (0.195, -0.25), (0.165, -0.225), (0.172, -0.20), (0.172, 0.20), (0.165, 0.225), (0.195, 0.25), (0.195, 0.30), (0.185, 0.335), (0.13, 0.36), (1e-4, 0.36)]
    # Kopf steht senkrecht auf dem Block, Stiel zeigt nach rechts und liegt in der Drehachse am Griffende
    griff = np.array([1.0, 0.36 + y0 + 0.02, 0])
    K = achse(np.array([0, 0, 1.0]), -wi)
    lage = lambda q: D @ (K @ (np.array(q) - griff) + griff)
    M = D @ K
    ruhe = np.array([-0.42, 0, 0])
    mitte = np.array([0, y0 + 0.36, 0]) + ruhe
    q = achse(np.array([0, 0, 1.0]), -np.pi / 2)  # y-Achse -> x-Achse
    stiel = [(1e-4, 0.0), (0.045, 0.0), (0.045, 0.22), (0.06, 0.26), (0.04, 0.32), (0.036, 0.6), (0.052, 0.95), (0.062, 1.15), (0.05, 1.27), (0.066, 1.32), (0.05, 1.38), (1e-4, 1.40)]
    return [
        dreher(kopf, R=M, um=lage(mitte), mat=hz),
        dreher([(0.174, -0.06), (0.182, -0.05), (0.182, 0.05), (0.174, 0.06)], R=M, um=lage(mitte), mat=ms),
        dreher(stiel, n=64, R=M @ q, um=lage(mitte), mat=hz),
        dreher(rund(0.42, 0.12, 0.035), R=D, um=D @ ruhe, mat=hz),
        dreher(rund(0.33, 0.10, 0.03, 0.12), R=D, um=D @ ruhe, mat=hz),
        dreher([(0.334, 0.150), (0.338, 0.156), (0.338, 0.176), (0.334, 0.182)], R=D, um=D @ ruhe, mat=ms),
    ]


def mikro(z, D):
    """Gesangsmikrofon: Drahtkorb über dunklem Schaumstoff, mattschwarzer Griff"""
    M = achse(np.array([0, 0, 1.0]), -0.50 + 0.035 * np.sin(z * 2.2)) @ D
    um = np.array([0.10, 0.78, 0]) - M @ np.array([0, 0.95, 0])
    e = np.linspace(-0.92, np.pi / 2, 60)
    kugel = lambda r: [(max(r * np.cos(x), 1e-4), 1.36 + r * 0.98 * np.sin(x)) for x in e]
    u, v = np.meshgrid(np.arange(2048), np.arange(768))
    # Drahtgeflecht: abwechselnd oben und unten liegende Drähte
    a, b = u / 2048 * 92, v / 768 * 40
    da, db = np.abs((a + 0.5) % 1 - 0.5), np.abs((b + 0.5) % 1 - 0.5)
    draht = np.maximum(np.clip((0.20 - da) / 0.05, 0, 1), np.clip((0.20 - db) / 0.05, 0, 1))
    hoch = np.maximum(np.clip(1 - (da / 0.21) ** 2, 0, 1) * (0.7 + 0.3 * np.cos(np.pi * (b + np.round(a)))), np.clip(1 - (db / 0.21) ** 2, 0, 1) * (0.7 - 0.3 * np.cos(np.pi * (a + np.round(b)))))
    netz_ = {"type": "mask", "opacity": bild(draht[..., None], True), "a": {"type": "twosided", "a": {"type": "bumpmap", "t": bild(np.repeat(hoch[..., None], 3, 2), True), "scale": 0.02, "b": metall((0.74, 0.75, 0.78), 0.24)}}}
    schwarz = {"type": "principled", "base_color": rgb(0.016, 0.016, 0.018), "roughness": 0.42, "specular": 0.5}
    chrom = metall((0.82, 0.83, 0.86), 0.14)
    return [
        dreher(kugel(0.365), R=M, um=um, mat=netz_),
        dreher(kugel(0.335), R=M, um=um, mat={"type": "diffuse", "reflectance": rgb(0.012, 0.012, 0.013)}),
        dreher([(0.366, 1.31), (0.388, 1.315), (0.394, 1.33), (0.394, 1.39), (0.388, 1.405), (0.366, 1.41)], R=M, um=um, mat=chrom),
        dreher([(0.20, 1.02), (0.236, 1.03), (0.244, 1.045), (0.244, 1.075), (0.236, 1.09), (0.20, 1.10)], R=M, um=um, mat=chrom),
        dreher([(1e-4, -0.32), (0.10, -0.32), (0.118, -0.30), (0.122, -0.26), (0.150, 0.45), (0.176, 0.80), (0.215, 0.98), (0.225, 1.03), (0.10, 1.04)], R=M, um=um, mat=schwarz),
        dreher([(0.1235, -0.18), (0.1275, -0.175), (0.1275, -0.155), (0.1240, -0.15)], R=M, um=um, mat=chrom),
    ]


def krone(z, D):
    """goldene Krone mit Zacken, Perlen und Edelsteinen; schwingt nach dem Aufsetzen kurz nach"""
    q = max(0.0, z - 0.20)
    M = achse(np.array([0, 0, 1.0]), 0.10 * np.exp(-q * 6) * np.cos(q * 24) * (z > 0.20) + 0.10 * (z <= 0.20)) @ D
    n, m, zk = 640, 40, 8
    a = np.linspace(0, 2 * np.pi, n + 1)
    f = np.abs(((a * zk / (2 * np.pi)) % 1) * 2 - 1)  # 1 in der Mitte der Zacke
    oben = 0.40 + 0.46 * f**1.7
    v = np.linspace(0, 1, m)[:, None]
    P, F, NN = [], [], []
    for s, d in ((1, 0.0), (-1, 0.022)):
        y = v * oben
        rr = 0.62 + 0.13 * y**1.4 - d
        X = np.stack([rr * np.cos(a), y, rr * np.sin(a)], -1).reshape(-1, 3)
        N_ = np.stack([np.cos(a) * np.ones_like(y), -0.18 * np.ones_like(y * a), np.sin(a) * np.ones_like(y)], -1).reshape(-1, 3) * s
        j, i = np.meshgrid(np.arange(m - 1), np.arange(n), indexing="ij")
        k = (j * (n + 1) + i).ravel() + sum(len(x) for x in P)
        g = [np.stack([k, k + n + 1, k + 1], 1), np.stack([k + 1, k + n + 1, k + n + 2], 1)]
        F += g if s > 0 else [x[:, ::-1] for x in g]
        P.append(X)
        NN.append(N_ / np.linalg.norm(N_, axis=1, keepdims=True))
    gold = metall((0.95, 0.66, 0.24), 0.17)
    uv = np.concatenate([np.stack([np.arctan2(x[:, 2], x[:, 0]) * 3, x[:, 1] * 3], 1) for x in P])
    getrieben = {"type": "twosided", "a": {"type": "bumpmap", "t": bild(np.repeat(rau(512, 512, [(9, 9, 0.4), (26, 26, 0.6)], 61)[..., None], 3, 2) * 0.5 + 0.5, True), "scale": 0.0028, "b": gold}}
    o = [netz(np.concatenate(P) @ M.T, np.concatenate(F), np.concatenate(NN) @ M.T, uv, mat=getrieben)]
    ring = lambda y, r, d: dreher([(r + d * np.cos(x), y + d * np.sin(x)) for x in np.linspace(-np.pi, np.pi, 20)], n=192, R=M, mat=gold)
    o += [ring(0.02, 0.622, 0.034), ring(0.25, 0.638, 0.024)]
    kugel = [(max(np.cos(x), 1e-4), np.sin(x)) for x in np.linspace(-np.pi / 2, np.pi / 2, 24)]
    steine = [(0.55, 0.004, 0.018), (0.010, 0.05, 0.55), (0.55, 0.004, 0.018), (0.004, 0.30, 0.09)]
    for k in range(zk):
        w0 = k * 2 * np.pi / zk
        c = M @ np.array([0.732 * np.cos(w0), 0.885, 0.732 * np.sin(w0)])
        o.append(dreher([(x * 0.056, y * 0.056) for x, y in kugel], n=48, um=c, mat={"type": "principled", "base_color": rgb(0.80, 0.76, 0.70), "roughness": 0.16, "specular": 0.7, "clearcoat": 1.0, "clearcoat_gloss": 0.95}))
        aus = np.array([np.cos(w0), 0, np.sin(w0)])
        B_ = np.stack([np.cross([0, 1.0, 0], aus), aus, np.array([0, 1.0, 0])], 1)  # y-Achse zeigt nach außen
        lage = M @ (aus * 0.632 + [0, 0.135, 0])
        o.append(dreher([(x * 0.074, y * 0.045) for x, y in kugel], n=48, R=M @ B_ @ np.diag([1.25, 1, 0.85]), um=lage, mat={"type": "principled", "base_color": rgb(*steine[k % 4]), "roughness": 0.05, "specular": 0.9, "clearcoat": 1.0, "clearcoat_gloss": 0.98}))
        o.append(dreher([(0.074, -0.01), (0.092, 0.0), (0.094, 0.012), (0.074, 0.022)], n=48, R=M @ B_ @ np.diag([1.25, 1, 0.85]), um=lage, mat=gold))
    return o


def wuerfel(z, D):
    """zwei rote Würfel mit weißen Augen: fallen, springen einmal nach und bleiben liegen"""
    n, h, r = 26, 0.40, 0.085
    u = np.linspace(-1, 1, n)
    P, F = [], []
    for a in range(3):
        for s in (-1, 1):
            X, Y = np.meshgrid(u, u, indexing="ij")
            p = np.zeros((n, n, 3))
            p[..., a], p[..., (a + 1) % 3], p[..., (a + 2) % 3] = s * h, X * h, Y * h
            j, i = np.meshgrid(np.arange(n - 1), np.arange(n - 1), indexing="ij")
            k = (j * n + i).ravel() + len(P) * n * n
            g = [np.stack([k, k + n, k + 1], 1), np.stack([k + 1, k + n, k + n + 1], 1)]
            F += g if s > 0 else [x[:, ::-1] for x in g]
            P.append(p.reshape(-1, 3))
    P = np.concatenate(P)
    kern = np.clip(P, -(h - r), h - r)
    N_ = (P - kern) / (np.linalg.norm(P - kern, axis=1, keepdims=True) + 1e-9)
    P, F = kern + N_ * r, np.concatenate(F)
    q = 0.21
    augen = {1: [(0, 0)], 2: [(-q, -q), (q, q)], 3: [(-q, -q), (0, 0), (q, q)], 4: [(-q, -q), (q, q), (-q, q), (q, -q)], 5: [(-q, -q), (q, q), (-q, q), (q, -q), (0, 0)], 6: [(-q, -q), (q, q), (-q, q), (q, -q), (-q, 0), (q, 0)]}
    seite = {6: (0, 1, 0), 1: (0, -1, 0), 5: (0, 0, 1), 2: (0, 0, -1), 4: (1, 0, 0), 3: (-1, 0, 0)}
    rot = {"type": "principled", "base_color": rgb(0.50, 0.006, 0.016), "roughness": 0.10, "specular": 0.6, "clearcoat": 1.0, "clearcoat_gloss": 0.97}
    weiss = {"type": "principled", "base_color": rgb(0.86, 0.83, 0.78), "roughness": 0.22, "specular": 0.5}
    kugel = [(max(0.072 * np.cos(x), 1e-4), 0.016 * np.sin(x)) for x in np.linspace(-np.pi / 2, np.pi / 2, 14)]
    o = []
    for k, (ort, dreh, ax, ab) in enumerate((((-0.50, 0.40, 0.10), 0.66, (0.3, 0.1, 1.0), 0.0), ((0.50, 0.40, -0.12), -0.55, (1.0, 0.2, -0.5), 0.05))):
        t = max(0.0, z - ab)
        # Fall, dann zwei kleiner werdende Sprünge
        hoch, start = 0.72 * max(0.0, 1 - (t / 0.24) ** 2) if t < 0.24 else 0.0, 0.24
        for d, g in ((0.24, 0.30), (0.14, 0.07)):
            v = (t - start) / d
            if 0 <= v < 1:
                hoch = g * 4 * v * (1 - v)
            start += d
        rest = np.clip(1 - t / 0.62, 0, 1)
        ax = np.array(ax) / np.linalg.norm(ax)
        kipp_ = 0.08 * np.sin(t * 26) * np.exp(-max(0, t - 0.6) * 9) * (t > 0.6)
        M = D @ achse(ax, (6.6 if k == 0 else -7.4) * rest**1.5 + kipp_) @ achse(np.array([0, 1.0, 0]), dreh) @ (np.eye(3) if k == 0 else achse(np.array([1.0, 0, 0]), np.pi / 2))
        um = D @ np.array(ort) + [0.25 * rest**2 * (1 if k else -1), hoch + 0.16 * np.sin(np.pi * np.clip(rest * 1.3, 0, 1)), 0]
        o.append(netz(P @ M.T + um, F, N_ @ M.T, mat=rot))
        for zahl_, nn in seite.items():
            nn = np.array(nn, float)
            t1 = np.array([1.0, 0, 0]) if abs(nn[0]) < 0.5 else np.array([0, 0, 1.0])
            B_ = np.stack([t1, nn, np.cross(t1, nn)], 1)
            for a, b in augen[zahl_]:
                o.append(dreher(kugel, n=28, R=M @ B_, um=M @ (B_ @ np.array([a, h - 0.004, b])) + um, mat=weiss))
    return o


@functools.lru_cache
def herzteile():
    """Herz als implizite Fläche, an einer gezackten Linie geteilt; dazu die goldene Naht"""
    from skimage.measure import marching_cubes

    g = np.linspace(-1.45, 1.45, 170)
    x, y, zz = np.meshgrid(g, g, g, indexing="ij")
    e = x**2 + 2.6 * zz**2 + y**2 - 1
    f = e - y * np.cbrt(x**2 + 0.11 * zz**2)
    k = np.interp(y, [-1.1, -0.75, -0.5, -0.2, 0.05, 0.35, 0.6, 1.1], [0.0, -0.06, 0.12, -0.13, 0.11, -0.12, 0.08, 0.0])
    aus = []
    for q in (np.maximum(f, x - k), np.maximum(f, k - x), np.maximum(f - 0.03, np.abs(x - k) - 0.016)):
        P, F, N_, _ = marching_cubes(q, 0.0, spacing=(g[1] - g[0],) * 3)
        P = P - 1.45
        aus.append((P, F[:, ::-1]))
    return aus


def herz(z, D):
    """glänzendes Herz zerspringt in zwei Hälften und wächst mit goldener Naht wieder zusammen"""
    auf = w((z - 0.30) / 0.16) * (1 + 0.18 * np.exp(-max(0, z - 0.46) * 7) * np.sin(max(0, z - 0.46) * 30)) * (1 - w((z - 1.02) / 0.26))
    L_, R_, naht = herzteile()
    rot = lack(rgb(0.50, 0.004, 0.012), 0.16, 1.0)
    puls = 1 + 0.03 * np.exp(-((z - 1.30) / 0.09) ** 2)
    o = []
    for (P, F), s in ((L_, 1), (R_, -1)):
        A = achse(np.array([0, 0, 1.0]), s * 0.20 * auf)
        fuss = np.array([0, -1.0, 0])
        Q = ((P - fuss) @ A.T + fuss + np.array([-s * 0.10 * auf, -0.02 * auf, 0])) * puls
        o.append(glattnetz(Q @ D.T, F, {"type": "twosided", "a": rot}))
    if z > 1.12:
        P, F = naht
        o.append(netz(P * puls @ D.T, F, mat={"type": "twosided", "a": metall((1.0, 0.70, 0.26), 0.2)}))
    return o


def glattnetz(P, F, mat):
    """Normalen aus den Flächen mitteln, an der Bruchkante scharf lassen"""
    a = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    N_ = np.zeros_like(P)
    for q in range(3):
        np.add.at(N_, F[:, q], a)
    N_ /= np.linalg.norm(N_, axis=1, keepdims=True) + 1e-12
    fl = a / (np.linalg.norm(a, axis=1, keepdims=True) + 1e-12)
    E = N_[F]  # je Dreieck eigene Ecken
    hart = (E * fl[:, None]).sum(-1) < 0.85
    E = np.where(hart[..., None], fl[:, None], E)
    return netz(P[F].reshape(-1, 3), np.arange(len(F) * 3).reshape(-1, 3), E.reshape(-1, 3), mat=mat)


ior = [0]
zwei = lambda m: {"type": "twosided", "a": m}


def gitter(P, rund_=False):
    """Fläche aus einem Punktgitter (Zeilen, Spalten, 3) mit weichen Normalen"""
    a, b = P.shape[:2]
    N_ = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))
    if rund_:
        N_[:, 0] = N_[:, -1] = N_[:, 0] + N_[:, -1]
    N_ /= np.linalg.norm(N_, axis=2, keepdims=True) + 1e-12
    j, i = np.meshgrid(np.arange(a - 1), np.arange(b - 1), indexing="ij")
    k = (j * b + i).ravel()
    v, u = np.meshgrid(np.linspace(0, 1, a), np.linspace(0, 1, b), indexing="ij")
    return P.reshape(-1, 3), np.concatenate([np.stack([k, k + 1, k + b], 1), np.stack([k + 1, k + b + 1, k + b], 1)]), N_.reshape(-1, 3), np.stack([u.ravel(), v.ravel()], 1)


@functools.lru_cache
def aussenhaut():
    """Lack des Flugzeugs: weiß, dunkelblauer Bauch, Fensterreihen, Türen und Blechstöße"""
    h, b = 2048, 1024  # längs, rundum
    v, u = np.mgrid[:h, :b]
    v, w_ = (v + 0.5) / h, (u + 0.5) / b * 360
    c = np.ones((h, b, 3)) * np.array([0.80, 0.81, 0.83])
    bauch = np.clip((np.abs((w_ - 270 + 180) % 360 - 180) * -1 + 62) / 1.5, 0, 1)[..., None]
    c = c * (1 - bauch) + np.array([0.03, 0.07, 0.24]) * bauch
    c *= 1 - 0.18 * (np.abs((v * 26) % 1 - 0.5) > 0.488)[..., None]
    for seite in (0, 180):  # Winkel 0/180 liegen seitlich
        d = np.abs((w_ - seite - (14 if seite == 0 else -14) + 180) % 360 - 180)
        f = (np.abs((v * 96) % 1 - 0.5) < 0.23) & (d < 6.0) & (v > 0.17) & (v < 0.80)
        c[f] = (0.012, 0.016, 0.026)
        for t0 in (0.145, 0.825):
            rand = (np.abs(v - t0) < 0.012) & (d < 16) & ~((np.abs(v - t0) < 0.0105) & (d < 15))
            c[rand] = (0.25, 0.26, 0.28)
    d = np.abs((w_ - 90 + 180) % 360 - 180)
    fr = (v > 0.052) & (v < 0.074) & (d < 58) & (np.abs((d / 19.5) % 1 - 0.5) < 0.45)
    c[fr] = (0.010, 0.013, 0.02)
    return c


def tragflaeche(wurzel, spitze, t0, t1, dick, hoch=(0, 1.0, 0)):
    """Flügel mit Profil: Vorderkante an Wurzel und Spitze, Tiefe t0 -> t1 nach hinten (-x)"""
    q = np.linspace(0, 1, 40)
    f = dick * 5 * (0.2969 * np.sqrt(q) - 0.126 * q - 0.3516 * q**2 + 0.2843 * q**3 - 0.1036 * q**4)
    um_x, um_y = np.r_[q[::-1], q[1:]], np.r_[f[::-1], -f[1:] * 0.6]
    v = np.linspace(0, 1, 24)[:, None, None]
    kante = np.array(wurzel) * (1 - v) + np.array(spitze) * v
    t = t0 * (1 - v) + t1 * v
    enden = np.concatenate([kante[..., :] - um_x[None, :, None] * t * np.array([1.0, 0, 0]) + um_y[None, :, None] * t * np.array(hoch)], 0)
    return gitter(enden)


def flugzeug(z, D):
    """Verkehrsflugzeug kommt aus der Tiefe, legt sich in die Kurve und schwebt"""
    an = 1 - (1 - np.clip(z / 0.62, 0, 1)) ** 3
    roll, gier, nick = np.radians(34 * (1 - an) + 13 - 5 * z), np.radians(-40 + 9 * z - 16 * (1 - an)), np.radians(9 - 7 * (1 - an) + 1.2 * np.sin(z * 3))
    M = achse(np.array([0, 1.0, 0]), gier) @ achse(np.array([0, 0, 1.0]), nick) @ achse(np.array([1.0, 0, 0]), roll)
    um = np.array([1.9, 0.8, -13.0]) * (1 - an) + [0.06, 0.02 + 0.015 * np.sin(z * 4), 0]
    A = np.stack([[0, 0, -1.0], [-1.0, 0, 0], [0, 1.0, 0]], 1)  # Drehachse y des Rumpfs zeigt nach hinten, Winkel 90° nach oben
    s = np.linspace(0, 1, 90)
    lang, rr = 2.9, 0.158
    prof = [(max(1e-4, rr * (np.sqrt(max(0.0, 1 - (1 - x / 0.13) ** 2)) ** 1.15 if x < 0.13 else 1 - 0.90 * (max(0.0, x - 0.70) / 0.30) ** 1.7)), x * lang) for x in s**1.15]
    hinten = np.array([[1.0, 0, 0], [0, 1.0, 0], [0, 0, 1.0]])
    lack_ = {"type": "principled", "base_color": bild(aussenhaut()), "roughness": 0.22, "specular": 0.5, "clearcoat": 0.8, "clearcoat_gloss": 0.95}
    weiss, blau, grau = lack(rgb(0.76, 0.77, 0.80), 0.25, 0.7), lack(rgb(0.022, 0.055, 0.21), 0.2, 0.9), lack(rgb(0.42, 0.44, 0.47), 0.32, 0.4)
    lage = lambda p: (np.asarray(p) @ hinten.T) @ M.T + um
    o = [dreher(prof, n=128, R=M @ A, um=um + M @ np.array([lang * 0.47, 0, 0]), mat=lack_)]

    def flaeche(q, mat):
        P, F, N_, uv = q
        o.append(netz(lage(P), F, N_ @ M.T, uv, mat=zwei(mat)))

    for r_ in (-1, 1):
        flaeche(tragflaeche((0.36, -0.075, 0.06 * r_), (-0.52, 0.10, 1.42 * r_), 0.62, 0.17, 0.115), grau)
        flaeche(tragflaeche((-0.52, 0.10, 1.42 * r_), (-0.70, 0.30, 1.47 * r_), 0.17, 0.07, 0.09, (0, 0.1, -1.0 * r_)), blau)
        flaeche(tragflaeche((-1.12, 0.05, 0.03 * r_), (-1.42, 0.11, 0.52 * r_), 0.32, 0.13, 0.10), grau)
        ort = np.array([0.30, -0.215, 0.47 * r_])
        gondel = [(0.074, 0.02), (0.088, 0.0), (0.098, 0.012), (0.106, 0.10), (0.103, 0.24), (0.078, 0.38), (0.070, 0.38)]
        o.append(dreher(gondel[2:], n=72, R=M @ A, um=lage(ort), mat=zwei(weiss)))
        o.append(dreher(gondel[:3], n=72, R=M @ A, um=lage(ort), mat=zwei(metall((0.86, 0.87, 0.9), 0.1))))
        o.append(dreher([(0.074, 0.02), (0.080, 0.07)], n=72, R=M @ A, um=lage(ort), mat=zwei(metall((0.3, 0.3, 0.32), 0.4))))
        o.append(dreher([(1e-4, 0.035), (0.012, 0.045), (0.024, 0.066), (0.080, 0.07)], n=72, R=M @ A, um=lage(ort), mat=zwei(metall((0.10, 0.10, 0.12), 0.35))))
        for k in range(20):
            w0 = k * 2 * np.pi / 20 + z * 40
            c, q = np.array([0, np.cos(w0), np.sin(w0)]), np.array([0, -np.sin(w0), np.cos(w0)])
            B4 = np.array([ort + c * 0.022 + q * 0.004, ort + c * 0.077 + q * 0.012, ort + c * 0.077 - q * 0.008 - [0.02, 0, 0], ort + c * 0.022 - q * 0.004 - [0.02, 0, 0]]) - [0.045, 0, 0]
            o.append(netz(lage(B4), [[0, 1, 2], [0, 2, 3]], mat=zwei(metall((0.45, 0.46, 0.5), 0.25))))
        o.append(dreher([(1e-4, 0.52), (0.02, 0.47), (0.045, 0.36), (0.050, 0.30)], n=48, R=M @ A, um=lage(ort), mat=zwei(metall((0.35, 0.32, 0.30), 0.35))))
        flaeche(tragflaeche((0.10, -0.10, 0.47 * r_), (0.06, -0.02, 0.47 * r_), 0.42, 0.40, 0.06, (0, 0, 1.0)), weiss)
    flaeche(tragflaeche((-1.02, 0.10, 0), (-1.46, 0.60, 0), 0.40, 0.19, 0.09, (0, 0, 1.0)), blau)
    return o


@functools.lru_cache
def turmteile():
    """Eiffelturm als Fachwerk aus einzelnen Stäben (Höhe 3, Mitte unten 0/0/0)"""
    P, F = [], []

    def stab(a, b, d):
        a, b = np.array(a, float), np.array(b, float)
        v = b - a
        n = np.linalg.norm(v)
        if n < 1e-6:
            return
        v /= n
        x = np.cross(v, [0, 1.0, 0] if abs(v[1]) < 0.9 else [1.0, 0, 0])
        x /= np.linalg.norm(x)
        y = np.cross(v, x)
        o = sum(len(q) for q in P)
        P.append(np.array([e + (sx * x + sy * y) * d for e in (a, b) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))
        F.append(np.array([[0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7], [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7]]) + o)

    def kasten(y0, y1, h):
        o = sum(len(q) for q in P)
        P.append(np.array([[sx * h, y, sz * h] for y in (y0, y1) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))
        F.append(np.array([[0, 5, 1], [0, 4, 5], [1, 6, 2], [1, 5, 6], [2, 7, 3], [2, 6, 7], [3, 4, 0], [3, 7, 4], [0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6]]) + o)

    aussen = lambda y: float(np.interp(y, [0, 0.12, 0.30, 0.52, 0.80, 1.06, 1.4, 1.9, 2.4, 2.72], [0.600, 0.530, 0.440, 0.352, 0.262, 0.200, 0.148, 0.098, 0.066, 0.052]))
    breit = lambda y: float(np.interp(y, [0, 0.52, 1.06, 1.30], [0.215, 0.165, 0.125, 0.13]))
    ys = np.r_[np.linspace(0, 0.52, 7), np.linspace(0.56, 1.06, 8)[0:]]
    for sx in (-1, 1):
        for sz in (-1, 1):
            ecke = lambda y, i, k: (sx * (aussen(y) - i * breit(y)), y, sz * (aussen(y) - k * breit(y)))
            for y0, y1 in zip(ys, ys[1:]):
                for i, k in ((0, 0), (0, 1), (1, 0), (1, 1)):
                    stab(ecke(y0, i, k), ecke(y1, i, k), 0.0125)
                for a, b in (((0, 0), (0, 1)), ((0, 0), (1, 0)), ((1, 1), (0, 1)), ((1, 1), (1, 0))):
                    stab(ecke(y0, *a), ecke(y1, *b), 0.0058)
                    stab(ecke(y0, *b), ecke(y1, *a), 0.0058)
                    stab(ecke(y1, *a), ecke(y1, *b), 0.0065)
                    m = (y0 + y1) / 2
                    stab(ecke(m, *a), ecke(m, *b), 0.0035)
            o = sum(len(q) for q in P)
            P.append(np.array([[sx * (0.49 + a * 0.155), y, sz * (0.49 + b * 0.155)] for y in (-0.05, 0.015) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))
            F.append(np.array([[0, 5, 1], [0, 4, 5], [1, 6, 2], [1, 5, 6], [2, 7, 3], [2, 6, 7], [3, 4, 0], [3, 7, 4], [4, 6, 5], [4, 7, 6]]) + o)
    yo = np.linspace(1.10, 2.72, 22) ** 1.0
    for y0, y1 in zip(yo, yo[1:]):
        for (ax, az), (bx, bz) in zip(((-1, -1), (1, -1), (1, 1), (-1, 1)), ((1, -1), (1, 1), (-1, 1), (-1, -1))):
            h0, h1 = aussen(y0), aussen(y1)
            stab((ax * h0, y0, az * h0), (ax * h1, y1, az * h1), 0.011 - 0.0022 * (y0 - 1.1))
            stab((ax * h0, y0, az * h0), (bx * h1, y1, bz * h1), 0.0052)
            stab((bx * h0, y0, bz * h0), (ax * h1, y1, az * h1), 0.0052)
            stab((ax * h1, y1, az * h1), (bx * h1, y1, bz * h1), 0.0048)
            if y0 < 1.9:
                stab(((ax * 0.62 + bx * 0.38) * h0, y0, (az * 0.62 + bz * 0.38) * h0), ((ax * 0.62 + bx * 0.38) * h1, y1, (az * 0.62 + bz * 0.38) * h1), 0.0052)
                stab(((ax * 0.38 + bx * 0.62) * h0, y0, (az * 0.38 + bz * 0.62) * h0), ((ax * 0.38 + bx * 0.62) * h1, y1, (az * 0.38 + bz * 0.62) * h1), 0.0052)
    # Plattformen mit Geländer, Bögen unter der ersten
    for y0, h, hh in ((0.52, 0.405, 0.045), (1.06, 0.235, 0.04), (2.72, 0.085, 0.05)):
        kasten(y0, y0 + hh * 0.55, h)
        for q in np.linspace(-h, h, int(h * 90)):
            for a, b in ((q, h), (q, -h), (h, q), (-h, q)):
                stab((a, y0 + hh * 0.55, b), (a, y0 + hh * 1.25, b), 0.0022)
        for a, b, c, d in ((-h, h, h, h), (-h, -h, h, -h), (h, -h, h, h), (-h, -h, -h, h)):
            stab((a, y0 + hh * 1.25, b), (c, y0 + hh * 1.25, d), 0.0042)
    kasten(0.565, 0.62, 0.30)
    kasten(1.10, 1.145, 0.16)
    kasten(2.76, 2.83, 0.055)
    kasten(2.83, 2.88, 0.034)
    stab((0, 2.86, 0), (0, 3.10, 0), 0.009)
    stab((0, 3.08, 0), (0, 3.24, 0), 0.0045)
    w_ = np.linspace(0.06, np.pi - 0.06, 27)
    for tx, tz, nx, nz in ((1, 0, 0, 1), (1, 0, 0, -1), (0, 1, 1, 0), (0, 1, -1, 0)):
        for tief in (0.0, 0.06):
            pkt = lambda r, x: (tx * r * np.cos(x) + nx * (aussen(0.06 + 0.44 * np.sin(x)) - 0.01 - tief), 0.06 + (r + 0.045) * np.sin(x) * 0.98, tz * r * np.cos(x) + nz * (aussen(0.06 + 0.44 * np.sin(x)) - 0.01 - tief))
            for a, b in zip(w_, w_[1:]):
                stab(pkt(0.36, a), pkt(0.36, b), 0.0075)
                stab(pkt(0.405, a), pkt(0.405, b), 0.0075)
                stab(pkt(0.36, a), pkt(0.405, b), 0.0035)
                stab(pkt(0.405, a), pkt(0.36, b), 0.0035)
    return np.concatenate(P), np.concatenate(F)


def eiffel(z, D):
    """Eiffelturm wächst beim Auftauchen kurz aus dem Boden und dreht sich langsam"""
    P, F = turmteile()
    f = 1 + 0.05 * np.exp(-z * 9) * np.sin(z * 26)
    eisen = {"type": "principled", "base_color": rgb(0.27, 0.155, 0.085), "metallic": 0.35, "roughness": 0.42, "specular": 0.5}
    return [netz((P * [1, f, 1]) @ D.T, F, mat=zwei(eisen))]


def rose(z, D):
    """Rose: die Blütenblätter falten sich von innen nach außen auf"""
    auf = 0.14 + 0.86 * w(z / 1.15)
    rs = np.random.default_rng(9)
    o = []
    samt = rau(256, 256, [(1.0, 9, 0.35), (2.2, 2.2, 0.35)], 21)
    n = 34
    for i in range(n):
        q = (i + 0.5) / n
        phi = i * 2.39996 + rs.normal(0, 0.10)
        offen = auf * np.clip(q * 1.25 - 0.10, 0, 1) ** 1.15
        lang = 0.42 + 0.50 * q**0.8
        weit = np.radians(100 - 46 * q)
        a, b = 34, 41
        v, u = np.linspace(0, 1, a)[:, None], np.linspace(-1, 1, b)[None]
        # Winkel gegen die Senkrechte längs des Blatts: geschlossen eiförmig, offen nach außen gelegt, Rand rollt sich um
        winkel = np.radians((1 - offen) * (62 - 118 * v) + offen * (38 + 62 * v)) + np.radians(95) * offen * np.clip((v - 0.80) / 0.20, 0, 1) ** 1.6
        winkel = winkel + 0.10 * np.sin(u * 5 + i) * v**2
        kante = 1 - 0.30 * np.abs(u) ** 2.6 + 0.02 * np.sin(u * 9 + i * 2) + 0.05 * np.exp(-((u / 0.16) ** 2)) * (q > 0.4)
        ds = lang * kante / (a - 1)
        r_ = 0.02 + 0.07 * q + np.cumsum(np.sin(winkel) * ds, 0)
        y = np.cumsum(np.cos(winkel) * ds, 0) - 0.10 * q
        r_ = np.maximum(r_, 0.012 + 0.05 * q)
        w_ = phi + u * weit * (0.45 + 0.55 * np.sin(np.clip(v * 1.25, 0, 1) * np.pi / 2)) * (1 - 0.42 * offen)
        P = np.stack([r_ * np.cos(w_), y + 0.62, r_ * np.sin(w_)], -1)
        P, F, N_, uv = gitter(P)
        tief = (0.55 + 0.45 * q) * (1 + 0.10 * rs.normal())
        bl = np.clip(0.75 + 0.25 * np.linspace(0, 1, 256)[:, None] + 0.10 * samt, 0.35, 1.25)[..., None] * np.array([0.30, 0.003, 0.012]) * tief
        o.append(netz(P @ D.T, F, N_ @ D.T, uv, mat=zwei({"type": "principled", "base_color": bild(bl), "roughness": 0.62, "specular": 0.25, "sheen": 0.6, "sheen_tint": 0.7})))
    gruen = {"type": "principled", "base_color": rgb(0.035, 0.115, 0.022), "roughness": 0.45, "specular": 0.4}
    o.append(dreher([(1e-4, 0.44), (0.09, 0.48), (0.125, 0.55), (0.10, 0.62), (0.04, 0.65)], n=48, R=D, mat=zwei(gruen)))
    o.append(dreher([(0.040, -0.95), (0.034, -0.2), (0.036, 0.30), (0.055, 0.46)], n=36, R=D, mat=zwei(gruen)))

    def blatt(fuss, richt, lang, breit_, hang):
        v, u = np.linspace(0, 1, 40)[:, None], np.linspace(-1, 1, 25)[None]
        form = np.sin(np.pi * v**0.8) ** 0.85 * (1 + 0.05 * np.sin(v * 70)) * breit_
        x, s_ = v * lang, u * form
        y = 0.35 * lang * v - hang * v**2 + np.abs(u) * form * 0.35 + 0.010 * np.sin(v * 40 - np.abs(u) * 9)
        c, d = np.cos(richt), np.sin(richt)
        P, F, N_, uv = gitter(np.stack([fuss[0] + (x * c - s_ * d), fuss[1] + y + 0 * u, fuss[2] + (x * d + s_ * c)], -1))
        g = np.linspace(0, 1, 256)
        ader = np.exp(-(((g - 0.5) / 0.012) ** 2))[None] + 0.6 * (np.abs(((np.linspace(0, 1, 256)[:, None] * 11 - np.abs(g - 0.5)[None] * 7) % 1) - 0.5) < 0.04)
        bl = np.array([0.028, 0.095, 0.020]) * (1 + 0.8 * np.clip(ader, 0, 1))[..., None]
        o.append(netz(P @ D.T, F, N_ @ D.T, uv, mat=zwei({"type": "principled", "base_color": bild(bl), "roughness": 0.36, "specular": 0.5})))

    for k in range(5):
        blatt((0.07 * np.cos(k * 1.257), 0.50, 0.07 * np.sin(k * 1.257)), k * 1.257, 0.42, 0.06, 0.30 + 0.25 * auf)
    blatt((0.02, 0.10, 0.02), 0.45, 0.72, 0.20, 0.32)
    blatt((-0.02, -0.12, 0.02), 2.75, 0.66, 0.19, 0.30)
    return o


def quader(hx, hy, hz, r_, n=22):
    """Quader mit runden Kanten"""
    u = np.linspace(-1, 1, n)
    H_, P, F = np.array([hx, hy, hz]), [], []
    for a in range(3):
        for s in (-1, 1):
            X, Y = np.meshgrid(u, u, indexing="ij")
            p = np.zeros((n, n, 3))
            p[..., a], p[..., (a + 1) % 3], p[..., (a + 2) % 3] = s, X, Y
            j, i = np.meshgrid(np.arange(n - 1), np.arange(n - 1), indexing="ij")
            k = (j * n + i).ravel() + len(P) * n * n
            g = [np.stack([k, k + n, k + 1], 1), np.stack([k + 1, k + n, k + n + 1], 1)]
            F += g if s > 0 else [x[:, ::-1] for x in g]
            # Stützstellen in die Rundung legen: äußere Punkte dicht am Rand
            t = np.sign(p) * np.where(np.abs(p) > 0.999, 1.0, np.abs(p) ** 0.45)
            P.append((t * H_).reshape(-1, 3))
    P = np.concatenate(P)
    kern = np.clip(P, -(H_ - r_), H_ - r_)
    N_ = (P - kern) / (np.linalg.norm(P - kern, axis=1, keepdims=True) + 1e-9)
    return kern + N_ * r_, np.concatenate(F), N_


def parfum(z, D):
    """Parfümflakon aus dickem Glas mit bernsteinfarbenem Duft, der beim Auftauchen schwappt"""
    neig = achse(np.array([0, 0, 1.0]), -0.10 + 0.05 * np.exp(-z * 4) * np.cos(z * 13)) @ D
    um = np.array([0, 0.62, 0])
    o = []
    P, F, N_ = quader(0.56, 0.62, 0.25, 0.10)
    glas = {"type": "dielectric", "int_ior": 1.5, "ext_ior": 1.0}
    o.append(netz(P @ neig.T + um, F, N_ @ neig.T, mat=glas))
    P, F, N_ = quader(0.46, 0.50, 0.150, 0.06)
    welle = 0.10 * np.exp(-z * 2.6) * np.sin(z * 12) + 0.10
    P = P + [0, 0.02, 0]
    oben = 0.22 + welle * P[:, 0] * 1.0
    P[:, 1] = np.where(P[:, 1] > oben, oben, P[:, 1])  # Flüssigkeitsspiegel
    a = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    F = F[np.linalg.norm(a, axis=1) > 1e-10]
    o.append(netz(P @ neig.T + um, F, mat={"type": "dielectric", "int_ior": 1.36, "ext_ior": 1.5, "specular_transmittance": rgb(1.0, 0.50, 0.22)}))
    silber, gold = metall((0.90, 0.90, 0.92), 0.10), metall((0.98, 0.76, 0.42), 0.16)
    ko = um + neig @ np.array([0, 0.60, 0])
    o.append(dreher([(0.20, 0.0), (0.205, 0.02), (0.205, 0.07), (0.17, 0.09), (0.12, 0.09)], n=96, R=neig, um=ko, mat=gold))
    o.append(dreher([(1e-4, 0.52), (0.150, 0.52), (0.172, 0.50), (0.178, 0.47), (0.178, 0.12), (0.172, 0.10), (0.10, 0.10)], n=128, R=neig, um=ko, mat={"type": "principled", "base_color": rgb(0.02, 0.02, 0.024), "roughness": 0.12, "specular": 0.6, "clearcoat": 1.0, "clearcoat_gloss": 0.97}))
    o.append(dreher([(0.180, 0.13), (0.186, 0.135), (0.186, 0.165), (0.180, 0.17)], n=128, R=neig, um=ko, mat=silber))
    o.append(dreher([(0.012, -1.02), (0.012, 0.0)], n=16, R=neig, um=ko, mat=zwei({"type": "diffuse", "reflectance": rgb(0.7, 0.7, 0.7)})))
    return o


def diamant(z, D):
    """geschliffener Diamant (Brillant) dreht sich, gekippt zur Kamera"""
    from scipy.spatial import ConvexHull

    ring = lambda n, r_, y, v=0.0: [(r_ * np.cos((k + v) * 2 * np.pi / n), y, r_ * np.sin((k + v) * 2 * np.pi / n)) for k in range(n)]
    P = np.array(ring(8, 0.56, 0.325) + ring(8, 0.80, 0.195, 0.5) + ring(16, 1.0, 0.018) + ring(16, 1.0, -0.018) + ring(8, 0.225, -0.70, 0.5) + [(0, -0.875, 0)])
    h = ConvexHull(P)
    F = h.simplices.copy()
    falsch = (np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]) * h.equations[:, :3]).sum(1) < 0
    F[falsch] = F[falsch][:, ::-1]
    M = achse(np.array([1.0, 0, 0]), 0.42 + 0.05 * np.sin(z * 3)) @ achse(np.array([0, 0, 1.0]), -0.16) @ D @ achse(np.array([0, 1.0, 0]), z * 0.9)
    P = P[F].reshape(-1, 3) @ M.T  # jede Facette mit eigener, ebener Normale
    N_ = np.cross(P[1::3] - P[::3], P[2::3] - P[::3])
    N_ = np.repeat(N_ / np.linalg.norm(N_, axis=1, keepdims=True), 3, 0)
    F = np.arange(len(P)).reshape(-1, 3)
    return [netz(P, F, N_, mat={"type": "dielectric", "int_ior": ior[0], "ext_ior": 1.0})]


@functools.lru_cache
def ballhaut():
    """klassischer Ball aus 12 Fünfecken und 20 Sechsecken: Farbe und Höhe (Nähte)"""
    g = (1 + 5**0.5) / 2
    E = np.array([(0, s, t * g) for s in (-1, 1) for t in (-1, 1)] + [(s, t * g, 0) for s in (-1, 1) for t in (-1, 1)] + [(t * g, 0, s) for s in (-1, 1) for t in (-1, 1)], float)
    E /= np.linalg.norm(E[0])
    S_ = []
    for a in range(12):
        for b in range(a):
            for c in range(b):
                if min(E[a] @ E[b], E[b] @ E[c], E[a] @ E[c]) > 0.4:
                    m = E[a] + E[b] + E[c]
                    S_.append(m / np.linalg.norm(m))
    h, b = 1024, 2048
    v, u = np.mgrid[:h, :b]
    t, w_ = (v + 0.5) / h * np.pi - np.pi / 2, (u + 0.5) / b * 2 * np.pi
    d = np.stack([np.cos(t) * np.cos(w_), np.sin(t), np.cos(t) * np.sin(w_)], -1)
    q = np.concatenate([(d @ E.T) / 0.9393, (d @ np.array(S_).T) / 0.9149], -1)
    art = q.argmax(-1)
    s = np.sort(q, -1)
    naht = np.clip((s[..., -1] - s[..., -2]) / 0.022, 0, 1)
    f = np.where((art < 12)[..., None], np.array([0.014, 0.014, 0.017]), np.array([0.80, 0.80, 0.79]))
    f = f * (0.35 + 0.65 * np.clip(naht * 1.6, 0, 1))[..., None]
    return f, naht * (2 - naht)


def fussball(z, D):
    """Fußball fällt herein, springt zweimal auf und rollt aus"""
    hoch, start = 1.5 * max(0.0, 1 - (z / 0.20) ** 2) if z < 0.20 else 0.0, 0.20
    for d, g in ((0.30, 0.34), (0.18, 0.10), (0.10, 0.03)):
        v = (z - start) / d
        if 0 <= v < 1:
            hoch = g * 4 * v * (1 - v)
        start += d
    platt = 1 - 0.14 * np.exp(-(((z - 0.21) / 0.025) ** 2)) - 0.06 * np.exp(-(((z - 0.51) / 0.025) ** 2))
    M = np.diag([1 / platt**0.5, platt, 1 / platt**0.5]) @ achse(np.array([0.35, 0.2, -1.0]) / np.linalg.norm([0.35, 0.2, 1.0]), 1.2 + 5.2 * (1 - np.exp(-z * 1.9)))
    f, n_ = ballhaut()
    leder = {"type": "bumpmap", "t": bild(np.repeat((n_ + 0.012 * rau(1024, 2048, [(1.6, 1.6, 1.0)], 5))[..., None], 3, 2), True), "scale": 0.05, "b": {"type": "principled", "base_color": bild(f), "roughness": 0.30, "specular": 0.5, "clearcoat": 0.6, "clearcoat_gloss": 0.85}}
    x = np.linspace(-np.pi / 2, np.pi / 2, 120)
    return [dreher([(max(0.62 * np.cos(q), 1e-4), 0.62 * np.sin(q)) for q in x], n=240, glatt=60, R=M, um=[0, 0.62 * platt + hoch, 0], mat=leder)]


GRAD = {"stern": (-330, 24), "blaulicht": (0, 0), "sanduhr": (-14, 16), "soldat": (30, -14), "grab": (24, 6), "hammer": (-34, -20), "mikro": (-30, 24), "krone": (-42, 14), "herz": (-16, 10), "wuerfel": (-20, 14), "flugzeug": (0, 0), "eiffel": (18, 40), "rose": (-20, 14), "parfum": (-38, -14), "diamant": (-40, 26), "fussball": (0, 0)}[NAME]
dev = oidn.NewDevice()
oidn.CommitDevice(dev)


def film(x):
    """Filmkurve (ACES-Näherung): satte Schatten, weiche Lichter"""
    return np.clip(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0, 1)


def ruhig(a):
    a = np.ascontiguousarray(a.astype(np.float32))
    o = np.zeros_like(a)
    f = oidn.NewFilter(dev, "RT")
    oidn.SetSharedFilterImage(f, "color", a, oidn.FORMAT_FLOAT3, a.shape[1], a.shape[0])
    oidn.SetSharedFilterImage(f, "output", o, oidn.FORMAT_FLOAT3, a.shape[1], a.shape[0])
    try:
        oidn.SetFilter1b(f, "hdr", True)
    except AttributeError:
        pass
    oidn.CommitFilter(f)
    oidn.ExecuteFilter(f)
    oidn.ReleaseFilter(f)
    return o


GLAS = NAME in ("parfum", "diamant")
UMG = mi.load_dict(studio())
UMG2 = mi.load_dict(studio(True)) if GLAS else None  # durch Glas muss die Umgebung auch direkt zu sehen sein
KAM = mi.load_dict({"type": "perspective", "fov": FOV, "fov_axis": "y", "to_world": T().look_at([0, KY, AB], [0, ZY, 0], [0, 1, 0]), "film": {"type": "hdrfilm", "width": B, "height": H, "pixel_format": "rgba", "rfilter": {"type": "box"}}, "sampler": {"type": "independent", "sample_count": SPP}})
os.makedirs(f"{ZIEL}/{NAME}", exist_ok=True)


def belichte(j, D, farbe):
    s = {"type": "scene", "i": {"type": "path", "max_depth": 18 if GLAS else 9}, "kam": KAM, "u": UMG}
    for q, o in enumerate(globals()[NAME](j / 60, D)):
        s[f"o{q}"] = o
    if not GLAS:
        return np.array(mi.render(mi.load_dict(s), spp=SPP, seed=j))
    form = np.array(mi.render(mi.load_dict(s), spp=12, seed=j))[..., 3:] if farbe in (0, 1) else np.ones((H, B, 1))
    s["u"] = UMG2
    x = np.array(mi.render(mi.load_dict(s), spp=SPP, seed=j * 3 + farbe))
    return np.concatenate([x[..., :3] * form, form], -1) if NAME == "parfum" else np.concatenate([x[..., :3], form], -1)


for j in [int(x) for x in sys.argv[7:]] or range(I, min(ANZ, int(os.environ.get("BIS", ANZ))), N):
    ziel = f"{ZIEL}/{NAME}/{j:03d}.webp"
    if os.path.exists(ziel) and len(sys.argv) < 8:
        continue
    k = j / (ANZ - 1)
    D = achse(np.array([0, 1.0, 0]), np.radians(GRAD[0] + (GRAD[1] - GRAD[0]) * (1 - (1 - k) ** (3.2 if NAME == "stern" else 1.6))))
    kanal = []
    for farbe, ior[0] in enumerate((2.38, 2.42, 2.47) if NAME == "diamant" else (0,)):  # Diamant: Rot, Grün und Blau brechen verschieden stark
        kanal.append(belichte(j, D, farbe))
    if len(kanal) == 3:
        for q in kanal:
            q[..., :3] *= kanal[1][..., 3:]
    x = np.dstack([kanal[0][..., 0], kanal[1][..., 1], kanal[2][..., 2], kanal[1][..., 3]]) if len(kanal) == 3 else kanal[0]
    a = np.clip(x[..., 3], 0, 1)
    c = np.nan_to_num(x[..., :3])
    # erst zusammendrücken, dann entrauschen: helle Glanzstellen bleiben ruhig
    c = ruhig(film(np.maximum(c, 0) * 1.15))
    c = np.where(c <= 0.0031308, 12.92 * c, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055)
    a = np.maximum(a, np.clip(c.max(-1) * 0.9, 0, 1) * (a > 0.002))
    c = np.clip(c / np.maximum(a, 0.02)[..., None], 0, 1) * (a > 0.004)[..., None]
    # Farbe über den Rand ziehen, damit keine dunklen Säume entstehen
    m = (a > 0.5).astype(np.float32)
    f = cv2.GaussianBlur(c * m[..., None], (0, 0), 3) / np.maximum(cv2.GaussianBlur(m, (0, 0), 3), 1e-3)[..., None]
    c = np.where((a > 0.03)[..., None], c, f)
    cv2.imwrite(ziel, (np.dstack([c[..., ::-1], a]) * 255 + 0.5).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 93])
