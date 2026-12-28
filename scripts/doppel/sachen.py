"""Realistische Gegenstände für die Einblendungen mit Mitsuba 3 (Pfadverfolgung) und OIDN rechnen, freigestellt als WebP mit Alpha

python3 sachen.py <Soldier.glb> <Ziel> <Name> i n [Proben] [Bilder…]     -> <Ziel>/<Name>/NNN.webp
"""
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
    "sanduhr": (108, (560, 760), (0.86, 6.0, 1.35, 20)),
    "soldat": (216, (620, 900), (0.95, 6.6, 1.35, 18.8)),
    "grab": (90, (700, 760), (0.72, 6.0, 1.15, 17.5)),
    "hammer": (108, (900, 760), (0.66, 5.6, 1.5, 21)),
}
ANZ, (B, H), (ZY, AB, KY, FOV) = PLAN[NAME]
rng = np.random.default_rng(4)
T = mi.ScalarTransform4f


def w(x):
    x = float(np.clip(x, 0, 1))
    return x * x * (3 - 2 * x)


TMP = tempfile.mkdtemp()
zahl = [0]


def netz(P, F, N=None, uv=None, mat=None, licht=None):
    """Netz als PLY ablegen und mit Material laden"""
    zahl[0] = (zahl[0] + 1) % 40
    f = f"{TMP}/{zahl[0]}.ply"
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


def dreher(prof, n=128, R=None, um=None, glatt=30, **k):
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


def holz(dunkel=1.0):
    u = np.linspace(0, 1, 512)[:, None]
    ring = rau(512, 512, [(90, 3, 0.35), (200, 9, 0.4), (30, 0.9, 0.18)], 3)
    k = np.clip(0.5 + 0.3 * np.sin(u * 60 + ring * 5) + 0.35 * ring, 0, 1)[..., None]
    return (np.array([0.075, 0.022, 0.008]) * (1 - k) + np.array([0.30, 0.105, 0.036]) * k) * dunkel


def lack(farbe, r=0.25, klar=0.6):
    return {"type": "principled", "base_color": farbe, "roughness": r, "specular": 0.5, "clearcoat": klar, "clearcoat_gloss": 0.92}


rgb = lambda *c: {"type": "rgb", "value": list(c)}
metall = lambda c, r=0.12: {"type": "principled", "base_color": rgb(*c), "metallic": 1.0, "roughness": r}


def studio(kalt=1.0):
    """Umgebung: dunkler Raum mit weichen Lichtflächen, damit Chrom, Glas und Lack etwas zu spiegeln haben"""
    h, b = 256, 512
    y, x = np.mgrid[:h, :b]
    az, el = (x + 0.5) / b * 360 - 180, 90 - (y + 0.5) / h * 180
    E = np.ones((h, b, 3)) * 0.05 * (1 + 0.8 * np.clip(el / 90, -0.6, 1))[..., None]

    def feld(a, e, ba, be, s, f, k=3.0):
        d = np.abs((az - a + 180) % 360 - 180)
        m = np.clip((ba - d) / k, 0, 1) * np.clip((be - np.abs(el - e)) / k, 0, 1)
        E[:] = E + (m * s)[..., None] * np.array(f)

    feld(60, 38, 26, 22, 9, (1, 0.96, 0.9))
    feld(-62, 24, 9, 34, 7, (0.86, 0.93, 1.0))
    feld(0, 82, 180, 9, 3.2, (1, 1, 1))
    feld(150, 30, 14, 34, 8, (1, 0.9, 0.8))
    feld(-150, 30, 14, 34, 8, (0.8, 0.9, 1))
    feld(8, 5, 5, 46, 1.4, (1, 1, 1))
    E[:] = E + (0.75 * np.exp(-((az / 75) ** 2)) * np.clip((el + 35) / 80, 0, 1))[..., None] * np.array([0.95, 0.97, 1.0])
    return {"type": "envmap", "bitmap": mi.Bitmap((E * kalt).astype(np.float32)), "to_world": T().rotate([0, 1, 0], 180), "scale": 1.0, "visibility": "secondary"}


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
    P = np.array(P) @ D.T
    c = metall((0.93, 0.94, 0.96), 0.055)
    return [netz(P, np.array(F), mat=c), dreher([(1e-4, 0.0), (0.285, 0.0), (0.295, 0.012), (0.295, 0.04)] + [(0.295 - 0.265 * np.sin(x) ** 0.8, 0.04 + 0.30 * (1 - np.cos(x)) ** 1.5) for x in np.linspace(0.12, np.pi / 2, 30)] + [(0.028, 0.42), (0.03, 0.80)], R=D, glatt=40, mat=c)]


def blaulicht(z, D):
    dom = [(0.40, 0.24)] + [(0.40 * np.cos(x) ** 0.55 if x < np.pi / 2 - 1e-3 else 1e-4, 0.52 + 0.42 * np.sin(x)) for x in np.linspace(0, np.pi / 2, 28)]
    # umlaufender Lichtkegel als Leuchttextur
    u = np.linspace(0, 1, 512)[None, :]
    v = np.linspace(0, 1, 128)[:, None]
    ph = (z * 2.05 + 0.25) % 1
    d = np.abs((u - ph + 0.5) % 1 - 0.5)
    k = np.exp(-((d / 0.075) ** 2)) * 5 + np.exp(-((d / 0.2) ** 2)) * 0.8 + 0.05
    k = k * (0.68 + 0.32 * np.cos(u * 2 * np.pi * 48)) * np.exp(-(((v - 0.42) / 0.33) ** 2))
    L = np.stack([0.015 * k + 0.18 * np.maximum(0, k - 1.8), 0.13 * k + 0.35 * np.maximum(0, k - 1.8), 1.0 * k], -1)
    s = lack(rgb(0.012, 0.012, 0.014), 0.3)
    return [
        dreher(dom, mat={"type": "principled", "base_color": rgb(0.004, 0.02, 0.22), "roughness": 0.12, "specular": 0.6, "clearcoat": 1.0, "clearcoat_gloss": 0.97}, licht={"type": "area", "radiance": bild(L[::-1], True)}),
        dreher(rund(0.52, 0.17, 0.04), R=D, mat=s),
        dreher(rund(0.455, 0.09, 0.02, 0.165), R=D, mat=metall((0.9, 0.91, 0.93), 0.1)),
    ]


def sanduhr(z, D):
    k = 0.30 + 0.45 * z  # Anteil, der schon durch ist
    a = np.linspace(-1, 1, 60)
    r = 0.035 + 0.36 * np.clip(np.abs(a) * 1.35, 0, 1) ** 1.25 * np.sqrt(np.clip(1 - np.clip((np.abs(a) - 0.62) / 0.4, 0, 1) ** 2.2 * 0.75, 0, 1))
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


def soldat(z, D):
    g = w((z - 1.95) / 0.42) + 0.05 * np.sin(np.clip((z - 2.37) * 9, 0, np.pi)) * (z > 2.37)
    netze, vor, _ = fig.pose(g)
    dreh = achse(np.array([0, 1.0, 0]), -np.arctan2(vor[0], vor[2]))
    pl = {"type": "principled", "base_color": rgb(0.06, 0.125, 0.032), "roughness": 0.36, "specular": 0.5, "clearcoat": 0.25, "clearcoat_gloss": 0.8}
    o = []
    for P, Q, F in netze:
        M = D @ dreh
        o.append(netz((P + [0, 0.075, 0]) @ M.T, F, Q @ M.T, mat=pl))
    # klassischer Stahlhelm: Kuppel mit leicht ausgestelltem Rand
    m, l = fig.kopf
    M = D @ dreh
    e = np.linspace(0, np.pi / 2, 22)
    hx, hy = 0.70 * l, 0.62 * l
    aussen = [(hx * 1.17, 0.0), (hx * 1.18, 0.006), (hx * 1.07, 0.030)] + [(hx * np.cos(x) if x < 1.57 else 1e-4, 0.04 + hy * np.sin(x)) for x in e]
    innen = [(1e-4, hy * 0.9), (hx * 0.8, hy * 0.4), (hx * 0.98, 0.01), (hx * 1.17, 0.0)]
    nick = achse(np.array([1.0, 0, 0]), 0.10)
    vz = np.array([vor[0], 0, vor[2]]) / np.hypot(vor[0], vor[2])
    streck = np.diag([1.0, 1.0, 1.14])
    um = M @ (m + [0, 0.075 + 0.62 * l, 0] + vz * 0.10 * l)
    o.append(dreher(innen + aussen[1:], R=D @ nick @ streck, um=um, glatt=35, mat={"type": "twosided", "b": pl}))
    a = np.linspace(0, 2 * np.pi, 97)  # ovaler Sockel aus demselben Guss
    prof = np.array(rund(0.47, 0.085, 0.03))
    P = np.concatenate([np.stack([r * np.cos(a) * 1.12, np.full_like(a, y), r * np.sin(a) * 0.86], 1) for r, y in prof])
    F = np.concatenate([np.concatenate([np.stack([i * 97 + np.arange(96), (i + 1) * 97 + np.arange(96), i * 97 + np.arange(96) + 1], 1), np.stack([i * 97 + np.arange(96) + 1, (i + 1) * 97 + np.arange(96), (i + 1) * 97 + np.arange(96) + 1], 1)]) for i in range(len(prof) - 1)])
    o.append(netz(P @ D.T, F, mat={"type": "twosided", "b": pl}))
    return o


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
        UV.append(np.stack([(X[:, 0] + X[:, 2]) * 0.75, X[:, 1] * 0.75], 1))
        F.append(np.array(f) + o)

    R = [np.c_[(um - m) * s + m, np.full(n, q)] for s, q in ringe]
    i = np.arange(n)
    e = (i + 1) % n
    for A, C in zip(R, R[1:]):
        teil(np.concatenate([A, C]), np.concatenate([np.stack([i, n + i, e], 1), np.stack([e, n + i, n + e], 1)]))
    for A, v in ((R[0], 1), (R[-1], -1)):
        X = np.concatenate([A, [[*m, A[0, 2]]]])
        teil(X, np.stack([i, e, np.full(n, n)], 1) if v > 0 else np.stack([e, i, np.full(n, n)], 1))
    st = np.clip(0.23 + 0.055 * rau(1024, 1024, [(1, 1, 0.5), (3, 3, 0.35), (22, 22, 0.5), (70, 70, 0.6)], 8), 0.05, 0.6)[..., None] * np.array([1.0, 0.98, 0.95])
    stein = {"type": "bumpmap", "a": bild(np.repeat(rau(1024, 1024, [(1.2, 1.2, 0.5), (4, 4, 0.5)], 9)[..., None], 3, 2) * 0.5 + 0.5, True), "b": {"type": "principled", "base_color": bild(st), "roughness": 0.62, "specular": 0.4}, "scale": 0.012}
    zwei = lambda x: {"type": "twosided", "x": x}
    o = [netz(np.concatenate(P) @ D.T, np.concatenate(F), uv=np.concatenate(UV), mat=zwei(stein))]
    dunkel = zwei({"type": "principled", "base_color": rgb(0.62, 0.42, 0.16), "metallic": 1.0, "roughness": 0.3})

    def quader(x0, x1, y0, y1, z0, z1, mat):
        X = np.array([[x, y, q] for x in (x0, x1) for y in (y0, y1) for q in (z0, z1)])
        f = np.array([[0, 1, 3], [0, 3, 2], [4, 7, 5], [4, 6, 7], [0, 5, 1], [0, 4, 5], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]])
        X2 = np.concatenate([X[q] for q in f])
        return netz(X2 @ D.T, np.arange(36).reshape(-1, 3), uv=np.stack([(X2[:, 0] + X2[:, 2]) * 0.75, X2[:, 1] * 0.75 + X2[:, 2] * 0.5], 1), mat=mat)

    o += [quader(-0.03, 0.03, 0.62, 1.12, t - 0.01, t + 0.028, dunkel), quader(-0.15, 0.15, 0.90, 0.96, t - 0.01, t + 0.028, dunkel)]
    o += [quader(-0.62, 0.62, 0.0, 0.11, -0.24, 0.36, zwei(stein))]
    c = D @ np.array([0.40, 0, 0.255])
    fl = 1 + 0.16 * np.sin(z * 23) + 0.1 * np.sin(z * 41 + 1)
    v = np.linspace(0, 1, 64)[:, None] * np.ones((1, 8))
    L = np.stack([2.6 * np.exp(-(((v - 0.62) / 0.30) ** 2)) + 0.25, 0.20 * np.exp(-(((v - 0.66) / 0.17) ** 2)), 0.03 * np.exp(-(((v - 0.66) / 0.14) ** 2))], -1) * fl
    o += [dreher([(0.10, 0.115), (0.118, 0.16), (0.118, 0.40), (0.098, 0.44)], um=c, mat={"type": "diffuse", "reflectance": rgb(0.5, 0.01, 0.01)}, licht={"type": "area", "radiance": bild(L, True)})]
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


GRAD = {"stern": (-42, 46), "blaulicht": (0, 0), "sanduhr": (-14, 16), "soldat": (24, -18), "grab": (24, 6), "hammer": (-34, -20)}[NAME]
dev = oidn.NewDevice()
oidn.CommitDevice(dev)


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


UMG = mi.load_dict(studio(1.0 if NAME == "blaulicht" else 1.0))
KAM = mi.load_dict({"type": "perspective", "fov": FOV, "fov_axis": "y", "to_world": T().look_at([0, KY, AB], [0, ZY, 0], [0, 1, 0]), "film": {"type": "hdrfilm", "width": B, "height": H, "pixel_format": "rgba", "rfilter": {"type": "box"}}, "sampler": {"type": "independent", "sample_count": SPP}})
os.makedirs(f"{ZIEL}/{NAME}", exist_ok=True)
for j in [int(x) for x in sys.argv[7:]] or range(I, min(ANZ, int(os.environ.get("BIS", ANZ))), N):
    ziel = f"{ZIEL}/{NAME}/{j:03d}.webp"
    if os.path.exists(ziel) and len(sys.argv) < 8:
        continue
    k = j / (ANZ - 1)
    D = achse(np.array([0, 1.0, 0]), np.radians(GRAD[0] + (GRAD[1] - GRAD[0]) * (1 - (1 - k) ** 1.6)))
    s = {"type": "scene", "i": {"type": "path", "max_depth": 9}, "kam": KAM, "u": UMG}
    for q, o in enumerate(globals()[NAME](j / 60, D)):
        s[f"o{q}"] = o
    x = np.array(mi.render(mi.load_dict(s), spp=SPP, seed=j))
    a = np.clip(x[..., 3], 0, 1)
    c = np.nan_to_num(x[..., :3])
    # erst zusammendrücken, dann entrauschen: helle Glanzstellen bleiben ruhig
    c = ruhig(np.clip(1 - np.exp(-1.25 * np.maximum(c, 0)), 0, 1))
    c = np.where(c <= 0.0031308, 12.92 * c, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055)
    a = np.maximum(a, np.clip(c.max(-1) * 0.9, 0, 1) * (a > 0.002))
    c = np.clip(c / np.maximum(a, 0.02)[..., None], 0, 1) * (a > 0.004)[..., None]
    # Farbe über den Rand ziehen, damit keine dunklen Säume entstehen
    m = (a > 0.5).astype(np.float32)
    f = cv2.GaussianBlur(c * m[..., None], (0, 0), 3) / np.maximum(cv2.GaussianBlur(m, (0, 0), 3), 1e-3)[..., None]
    c = np.where((a > 0.03)[..., None], c, f)
    cv2.imwrite(ziel, (np.dstack([c[..., ::-1], a]) * 255 + 0.5).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 93])
