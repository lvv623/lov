"""3D-Modelle fuer das Atemweg-Video: maskierter Mann mit Kapuze, Lunge, Herz.

Aufruf im Ordner mit den MakeHuman-Grunddaten (CC0): python3 modelle.py
Kleidung, Lunge und Herz entstehen aus Abstandsfunktionen (mathematisch beschriebene, weich
verschmolzene Koerper) und werden per Marching Cubes in Netze verwandelt.
"""
import json
import sys
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from scipy.optimize import minimize
from skimage.measure import marching_cubes

ROOT = Path(__file__).resolve().parents[2]
quelle = (ROOT / "scripts/kinshasa/figuren/koerper.py").read_text().split("np.savez")[0]
exec(quelle)
rng = np.random.default_rng(7)
aus = open(ROOT / "public/atemweg/modelle.bin", "wb")
meta = {"teile": {}}


def put(a):
    b = a.tobytes()
    b += b"\0" * (-len(b) % 4)
    o = aus.tell()
    aus.write(b)
    return [o, int(a.size)]


def normalen(P, F):
    n = np.zeros_like(P)
    a = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for k in range(3):
        np.add.at(n, F[:, k], a)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def teil(name, P, F, N=None, w=None, art=None, ao=None, extra=None):
    N = normalen(P, F) if N is None else N
    m = {"n": len(P), "index": put(F.astype(np.uint32).ravel()), "pos": put(P.astype(np.float32).ravel()), "nor": put((N * 127).astype(np.int8).ravel())}
    if w is not None:
        top = np.argsort(-w, 1)[:, :4]
        q = np.take_along_axis(w, top, 1)
        q /= q.sum(1, keepdims=True)
        m["si"], m["sw"] = put(top.astype(np.uint8).ravel()), put(q.astype(np.float32).ravel())
    m["art"] = put((np.zeros(len(P)) if art is None else art).astype(np.float32))
    m["ao"] = put((np.ones(len(P)) if ao is None else ao).astype(np.float32))
    m["extra"] = put((np.zeros(len(P)) if extra is None else extra).astype(np.float32))
    meta["teile"][name] = m
    print(name, len(P), "Punkte", len(F), "Dreiecke")


# ---------- Werkzeuge ----------
def kap(p, a, b, r0, r1=None):
    """Kapsel von a nach b mit veraenderlichem Radius"""
    a, b = np.asarray(a, float), np.asarray(b, float)
    r1 = r0 if r1 is None else r1
    d = b - a
    t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (r0 + (r1 - r0) * t)


def ell(p, c, r):
    q = (p - np.asarray(c, float)) / np.asarray(r, float)
    k = np.linalg.norm(q, axis=-1)
    g = np.linalg.norm(q / np.asarray(r, float), axis=-1)
    return k * (k - 1) / (g + 1e-9)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


class Rausch:
    def __init__(s, saat):
        s.g = np.random.default_rng(saat).standard_normal((32, 32, 32))
        s.g = nd.gaussian_filter(s.g, 1, mode="wrap")
        s.g /= s.g.std()

    def __call__(s, p):
        return nd.map_coordinates(s.g, np.moveaxis(p, -1, 0).reshape(3, -1) % 32, order=1, mode="grid-wrap").reshape(p.shape[:-1])


R1, R2 = Rausch(1), Rausch(2)


def netz(f, lo, hi, h):
    ax = [np.arange(a, b, h) for a, b in zip(lo, hi)]
    G = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
    D = np.concatenate([f(G[i : i + 24]) for i in range(0, len(G), 24)])
    P, F, _, _ = marching_cubes(D, 0, spacing=(h, h, h))
    P = P + lo
    e = h * 0.7
    N = np.stack([f(P + e * np.eye(3)[k]) - f(P - e * np.eye(3)[k]) for k in range(3)], -1)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    if (normalen(P, F) * N).sum() < 0:
        F = F[:, ::-1]
    # Verschattung: wie viel freier Raum liegt vor der Flaeche?
    ao = np.mean([np.clip(f(P + N * s) / s, 0, 1) for s in (0.02, 0.05, 0.1)], 0)
    return P, F, N, ao


# ---------- Koerper ----------
w = "ref"
h, t = 1.84, {"universal-male-young-averagemuscle-averageweight": 0.75, "universal-male-young-maxmuscle-averageweight": 0.25, "african-male-young": 0.3, "head-oval": 0.4, "chin-width-incr": 0.2} | {k: 0.5 for k in LR("cheek-bones-incr")}
P = V.copy()
for n, k in t.items():
    P += T(n) * k
used = np.unique(body)
lo, hi = P[used, 1].min(), P[used, 1].max()
P = (P - [0, lo, 0]) * h / (hi - lo)
jp = {n: P[J[j]].mean(0) for n, _, j in bones}
gel = lambda j: P[J[j]].mean(0)
for s in "LR":
    jp["tip" + s] = gel(f"finger3-1.{s}____tail")
    jp["toe" + s] = gel(f"toe2-1.{s}____tail")
    jp["eye" + s] = gel(f"eye.{s}____head")
lippe = np.zeros(len(V))
for b, l in W.items():
    if b.startswith("oris"):
        for v, q in l:
            lippe[v] += q
mund = P[used][(lippe[used] > 0.5) & (abs(P[used, 0]) < 0.012)]
jp["mund"] = np.array([0, mund[:, 1].mean(), mund[:, 2].max()])
print({k: np.round(v, 3).tolist() for k, v in jp.items()})


def dreh(a, w):
    a = a / np.linalg.norm(a)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(w) * K + (1 - np.cos(w)) * K @ K


def hand(s, winkel, daumen):
    """Finger beugen: winkel = je Finger 3 Beugungen, daumen = (Drehung zur Handflaeche, seitlich, Beugung)"""
    hd = jp["hand" + s]
    zeig, klein = gel(f"finger2-1.{s}____head"), gel(f"finger5-1.{s}____head")
    laengs = (zeig + klein) / 2 - hd
    nrm = np.cross(zeig - hd, klein - hd) * (1 if s == "R" else -1)
    nrm /= np.linalg.norm(nrm)
    dm = gel(f"finger1-3.{s}____tail") - hd
    if dm @ nrm < 0:  # Handflaeche zeigt zur Daumenkuppe
        nrm = -nrm
    X = {}
    for f in range(1, 6):
        M, q = np.eye(3), np.zeros(3)
        for g in range(1, 4):
            k = f"finger{f}-{g}.{s}"
            a, b = gel(k + "____head"), gel(k + "____tail")
            r = b - a
            r /= np.linalg.norm(r)
            if f == 1:
                D = dreh(np.cross(r, nrm), daumen[2]) if g > 1 else dreh(laengs, daumen[0]) @ dreh(nrm, daumen[1])
            else:
                D = dreh(np.cross(r, nrm), winkel[f - 2][g - 1])
            q = q + M @ (a - D @ a)
            M = M @ D
            X[k] = (M.copy(), q.copy())
    return X, nrm, laengs / np.linalg.norm(laengs)


def punkt(X, k, p):
    M, q = X[k]
    return M @ p + q


def beugen(s, X):
    Q = np.zeros_like(P)
    g = np.zeros(len(P))
    for k, l in W.items():
        idx = np.array([v for v, _ in l], int)
        ww = np.array([q for _, q in l])
        if not len(idx):
            continue
        if k in X:
            M, q = X[k]
            Q[idx] += ww[:, None] * (P[idx] @ M.T + q)
        else:
            Q[idx] += ww[:, None] * P[idx]
        g[idx] += ww
    return np.where(g[:, None] > 0, Q / np.maximum(g, 1e-9)[:, None], P)


def kuppen(s, a):
    X, n, l = hand(s, [[a[0], a[1], a[2]]] + [[0.5, 0.6, 0.4]] * 3, a[3:6])
    z = punkt(X, f"finger2-3.{s}", gel(f"finger2-3.{s}____tail"))
    d = punkt(X, f"finger1-3.{s}", gel(f"finger1-3.{s}____tail"))
    return z, d, X, n, l


def ziel(a):
    z, d, *_ = kuppen("R", a)
    return (np.linalg.norm(z - d) - 0.017) ** 2 * 4e4 + ((a - [0.75, 0.7, 0.35, 0.5, 0, 0.3]) ** 2).sum() * 0.12


a = min((minimize(ziel, x0, method="Nelder-Mead", options=dict(maxiter=1500)) for x0 in ([0.75, 0.7, 0.35, 0.5, 0, 0.3], [0.8, 0.8, 0.4, -0.5, 0.3, 0.3], [0.7, 0.6, 0.3, 0.6, -0.5, 0.2])), key=lambda r: r.fun).x
z, d, _, n, l = kuppen("R", a)
print("Zeigefinger zu Daumen", round(np.linalg.norm(z - d) * 1000), "mm", np.round(a, 2))
griffX, *_ = hand("R", [[a[0], a[1], a[2]], [0.75, 0.85, 0.5], [1.05, 1.1, 0.7], [1.2, 1.2, 0.8]], a[3:6])
jp["griff"] = (z + d) / 2 - 0.004 * l
jp["flaeche"], jp["laengs"] = n, l
haende = {"handZiehen": ("R", griffX)}
for s in "LR":
    haende["hand" + s] = (s, hand(s, [[0.3, 0.45, 0.3], [0.38, 0.5, 0.35], [0.45, 0.55, 0.38], [0.5, 0.6, 0.4]], [0.15, 0, 0.25])[0])
    haende["faust" + s] = (s, hand(s, [[1.25, 1.5, 0.9]] * 4, [0.55, -0.2, 0.75])[0])


def fein(F, P, sk, n):
    for _ in range(n):
        e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
        u, i = np.unique(e, axis=0, return_inverse=True)
        i = i.ravel()
        o, k = len(P), len(F)
        a, b, c = i[:k] + o, i[k : 2 * k] + o, i[2 * k :] + o
        mi = lambda A: np.concatenate([A, (A[u[:, 0]] + A[u[:, 1]]) / 2])
        N = normalen(P, F)
        P2 = mi(P)
        # Kantenmitten leicht nach aussen, damit die Rundung erhalten bleibt
        e0, e1 = P[u[:, 0]], P[u[:, 1]]
        n0, n1 = N[u[:, 0]], N[u[:, 1]]
        P2[o:] += ((e1 - e0) * (n0 - n1)).sum(1)[:, None] * -0.125 * (n0 + n1) / 2 * -1
        P, sk = P2, mi(sk)
        F = np.concatenate([np.stack(t, 1) for t in ((F[:, 0], a, c), (a, F[:, 1], b), (c, b, F[:, 2]), (a, b, c))])
    return F, P, sk


def aus_koerper(name, F, Q, art=None, stufen=1):
    u, inv = np.unique(F, return_inverse=True)
    F2, P2, A = fein(inv.reshape(F.shape), Q[u], np.concatenate([sk[u], (np.zeros(len(u)) if art is None else art[u])[:, None]], 1), stufen)
    teil(name, P2, F2, w=A[:, :-1], art=A[:, -1])


hs = {s: sk[:, N.index("hand" + s)] for s in "LR"}
for name, (s, X) in haende.items():
    aus_koerper(name, body[(hs[s][body] > 0.25).any(1)], beugen(s, X))
kopf = sk[:, N.index("head")] + sk[:, N.index("jaw")] + sk[:, N.index("neck")]
aus_koerper("kopf", body[(kopf[body] > 0.2).all(1)], P, lippe, 2)
aus_koerper("augen", eyes, P, None, 1)

# ---------- Kleidung ----------
hals, kp = jp["neck"], jp["head"]
KM = np.array([0, (jp["eyeL"][1] + 0.028), kp[2] + 0.012])
yy = [0.80, 0.9, 1.0, 1.12, 1.25, 1.38, 1.47, 1.54]
aa = [0.196, 0.205, 0.196, 0.188, 0.198, 0.205, 0.165, 0.09]
bb = [0.146, 0.152, 0.148, 0.146, 0.152, 0.146, 0.118, 0.085]
zz = [np.interp(y, [0.95, 1.15, 1.35, 1.5], [jp["hip"][2] + 0.0, jp["spine"][2] + 0.02, jp["chest"][2] + 0.03, hals[2]]) for y in yy]
RUMPF, AERMEL, KAPUZE, HOSE, SCHUH, SOHLE, KORDEL, KAPPE, SCHIRM, TASCHE, RIEMEN = range(11)
OUTFIT = False  # False = Kapuze auf, True = tiefe Kappe, Trainingsanzug, Umhaengetasche, Laufschuhe


def falten(p, staerke):
    if OUTFIT:
        q = p * np.array([4.2, 10.5, 4.2]) + 0.7 * np.stack([R2(p * 5), R2(p * 5 + 9), R2(p * 5 + 17)], -1)
        return staerke * (0.72 * (1 - np.abs(R1(q)) * 1.3) + 0.3 * R1(p * 13))
    q = p * np.array([5.0, 13.0, 5.0]) + 0.6 * np.stack([R2(p * 6), R2(p * 6 + 9), R2(p * 6 + 17)], -1)
    return staerke * (0.6 * (1 - np.abs(R1(q)) * 1.3) + 0.4 * R1(p * 16))


def vorn(x, y):
    """Tiefe der Bauchseite an der Stelle x, y"""
    A, B, C = (np.interp(y, yy, q) for q in (aa, bb, zz))
    return C + B * np.sqrt(max(0.05, 1 - (x / A) ** 2))


TX, TY = -0.075, 0.985  # Mitte der Tasche


def zubehoer(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    # Kappe mit gebogenem Schirm
    c = KM + np.array([0, 0.021, -0.01])
    q = p - c
    ku = ell(q, [0, 0, 0], [0.0905, 0.088, 0.111])
    ku = smax(np.abs(ku) - 0.0052, 0.008 - 0.1 * np.clip(q[..., 2], -1, 1) * 0 - q[..., 1], 0.004)
    ku = ku + 0.0012 * np.exp(-((np.abs(np.sin(np.arctan2(q[..., 0], q[..., 2]) * 3)) / 0.05) ** 2))
    ku = np.minimum(ku, ell(q, [0, 0.091, 0], [0.009, 0.005, 0.009]))
    bogen = q[..., 1] - 0.012 + 4.2 * q[..., 0] ** 2 + 0.42 * (q[..., 2] - 0.095)
    u = np.stack([q[..., 0], q[..., 2] - 0.085], -1)
    si = np.maximum(np.abs(bogen) * 0.8 - 0.0048, (np.sqrt((u[..., 0] / 0.09) ** 2 + (u[..., 1] / 0.098) ** 2) - 1) * 0.09)
    si = smax(si, -ell(q, [0, 0, 0], [0.086, 0.2, 0.106]), 0.003)
    # Umhaengetasche und Riemen
    w = -0.16
    zf = vorn(TX, TY) + 0.048
    q = p - np.array([TX, TY, zf])
    b = np.stack([q[..., 0] * np.cos(w) + q[..., 1] * np.sin(w), -q[..., 0] * np.sin(w) + q[..., 1] * np.cos(w), q[..., 2] - 0.1 * q[..., 0]], -1)
    h = np.abs(b) - np.array([0.078, 0.102, 0.019])
    ta = np.linalg.norm(np.maximum(h, 0), axis=-1) + np.minimum(h.max(-1), 0) - 0.012
    h = np.abs(b - np.array([0, 0.052, 0.018])) - np.array([0.08, 0.052, 0.006])
    ta = np.minimum(ta, np.linalg.norm(np.maximum(h, 0), axis=-1) + np.minimum(h.max(-1), 0) - 0.007)
    ri = np.full(x.shape, 9.0)
    pts = [np.array([TX + 0.075, TY + 0.115, zf - 0.005])]
    for f in np.linspace(0.12, 1, 9):
        X, Y = TX + 0.075 + f * 0.135, TY + 0.115 + f * 0.37
        pts.append(np.array([X, Y, vorn(X, Y) + 0.031 + 0.012 * np.sin(f * 3.1) + 0.012 * f]))
    pts += [np.array([0.135, 1.575, 0.035]), np.array([0.13, 1.555, -0.06])]
    for a, b2 in zip(pts, pts[1:]):
        d = (b2 - a) / np.linalg.norm(b2 - a)
        v = p - (a + b2) / 2
        seit = np.cross(d, [0, 0, 1.0])
        seit /= np.linalg.norm(seit)
        n = np.cross(seit, d)
        k = np.stack([np.abs(v @ d) - np.linalg.norm(b2 - a) / 2 - 0.004, np.abs(v @ seit) - 0.013, np.abs(v @ n) - 0.0045], -1)
        ri = np.minimum(ri, np.linalg.norm(np.maximum(k, 0), axis=-1) + np.minimum(k.max(-1), 0) - 0.002)
    return ku, si, ta, ri


def kleidung(p, teile=False):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    A, B, C = (np.interp(y, yy, q) for q in (aa, bb, zz))
    if OUTFIT:
        A, B = A * np.interp(y, [0.92, 1.05], [1.02, 0.925]), B * np.interp(y, [0.92, 1.05], [1.0, 0.93])
    k = np.sqrt((x / A) ** 2 + ((z - C) / B) ** 2)
    ru = (k - 1) * np.minimum(A, B)
    ru = smax(ru, 0.815 - y, 0.02)
    ru = smax(ru, y - 1.53, 0.05)
    # Bauchtasche und Bund (Trainingsjacke: keine Bauchtasche)
    tasche = 1.0 + 0 * x if OUTFIT else np.maximum(np.abs(x) - 0.135 + 0.25 * np.clip(y - 0.98, 0, 1), np.abs(y - 0.985) - 0.075)
    ru = ru - 0.009 * np.clip(-tasche / 0.006, 0, 1) * (z > C)
    ru = ru + falten(p, 0.0085) * np.clip((y - 0.86) / 0.05, 0, 1) + 0.013 * np.exp(-(((y - 0.872) / 0.011) ** 2))
    ae = np.full(x.shape, 9.0)
    ho = np.full(x.shape, 9.0)
    sc = np.full(x.shape, 9.0)
    so = np.full(x.shape, 9.0)
    for s, m in (("L", 1), ("R", -1)):
        if (jp["arm" + s][0] > 0) != (m > 0):
            m = -m
        a, e, d = jp["arm" + s], jp["fore" + s], jp["hand" + s]
        l = d - e
        l = l / np.linalg.norm(l)
        q = smin(kap(p, a + [0, -0.004, 0], e, 0.084 - 0.014 * OUTFIT, 0.069 - 0.012 * OUTFIT), kap(p, e, d - l * 0.012, 0.071 - 0.014 * OUTFIT, 0.055 - 0.013 * OUTFIT), 0.03)
        t = (p - e) @ l
        g1 = 0.45 if OUTFIT else 1
        q = q + falten(p, 0.0085) + g1 * 0.008 * np.sin(t * 95 + R2(p * 8) * 2) * np.exp(-((t / 0.075) ** 2)) + g1 * 0.006 * np.sin(t * 120) * np.exp(-(((t - 0.2) / 0.05) ** 2))
        q = q + 0.012 * np.exp(-(((t - (np.linalg.norm(d - e) - 0.055)) / 0.008) ** 2))
        ae = np.minimum(ae, q)
        ru = smin(ru, kap(p, jp["clav" + s] + [0, 0.01, 0], a + [0, 0.0, 0], 0.075 - 0.012 * OUTFIT, 0.08 - 0.014 * OUTFIT), 0.06)
        h0, kn, fu = jp["leg" + s], jp["shin" + s], jp["foot" + s]
        eng = 0.80 if OUTFIT else 1.0
        q = smin(kap(p, h0 + [-0.018 * np.sign(h0[0]) * OUTFIT, 0.02, 0], kn, 0.116 - 0.018 * OUTFIT, 0.088 * eng), kap(p, kn, fu + [0, 0.045, 0.0], 0.09 * eng, 0.078 * eng * eng), 0.03)
        t = kn[1] - y
        q = q + falten(p, 0.009) + 0.009 * np.sin(y * 105 + R2(p * 7) * 2.4) * np.clip((0.33 - y) / 0.15, 0, 1) * (0.55 if OUTFIT else 1) + (0.003 if OUTFIT else 0.006) * np.sin(y * 85) * np.exp(-((t / 0.06) ** 2))
        q = q + (0.008 * np.exp(-(((y - 0.155) / 0.008) ** 2)) if OUTFIT else 0)
        q = smax(q, (0.105 if OUTFIT else 0.072) - y, 0.012)
        ho = smin(ho, q, 0.05)
        zeh = jp["toe" + s]
        r = zeh - fu
        r = np.array([r[0], 0, r[2]]) / np.hypot(r[0], r[2])
        u = np.stack([(p - fu) @ np.array([r[2], 0, -r[0]]), y, (p - fu) @ r], -1)
        q = smin(ell(u, [0, 0.055, 0.075], [0.052, 0.058, 0.155]), ell(u, [0, 0.085, -0.01], [0.05, 0.085, 0.075]), 0.04)
        q = smax(q, 0.02 - u[..., 1], 0.01)
        q = q - 0.004 * (np.abs(((u[..., 2] - 0.06) * 60) % 2 - 1) > 0.5) * (np.abs(u[..., 0]) < 0.018) * (u[..., 1] > 0.07) * (u[..., 2] < 0.14) * (u[..., 2] > 0.02)
        sc = np.minimum(sc, q)
        b = 0.05 * np.sqrt(np.clip(1 - ((u[..., 2] - 0.062) / 0.172) ** 2, 0, 1)) ** 0.6 + 0.012
        hs1 = 0.017 + (0.012 * np.clip((0.06 - u[..., 2]) / 0.12, 0, 1) if OUTFIT else 0)
        if OUTFIT:
            b = b + 0.004 + 0.003 * np.sin(u[..., 2] * 95) * np.exp(-(((y - 0.018) / 0.01) ** 2))
        so = np.minimum(so, smax(np.maximum(np.abs(u[..., 0]) - b, np.abs(u[..., 2] - 0.062) - 0.168), np.abs(y - hs1) - hs1, 0.01))
    ho = smax(ho, y - 0.92, 0.03)
    # Kapuze: Schale um den Kopf, vorn offen, mit Falten im Nacken
    q = p - KM
    au = ell(q, [0, 0.012, -0.022], [0.128, 0.158, 0.152])
    au = smin(au, ell(q, [0, 0.115, 0.045], [0.088, 0.05, 0.085]), 0.05)
    au = smin(au, ell(q, [0, -0.02, -0.105], [0.082, 0.11, 0.07]), 0.06)
    au = smin(au, kap(p, hals + [0, 0.03, -0.01], hals + [0, -0.035, 0.0], 0.108, 0.128), 0.07)
    au = au + falten(p * [1, 0.7, 1], 0.0075)
    ka = np.abs(au + 0.006) - 0.0075
    offen = ell(q, [0, -0.012, 0.15], [0.083, 0.122, 0.17])
    ka = smax(ka, -offen, 0.012)
    ka = smin(ka, np.sqrt((np.abs(offen)) ** 2 + (au + 0.004) ** 2) - 0.0085, 0.012)
    ka = smax(ka, -(kap(p, hals + [0, 0.2, 0.0], hals + [0, -0.08, 0.0], 0.082, 0.082)), 0.012)
    kr = np.stack([x, y - hals[1] + 0.012 + 0.25 * (z - hals[2]), z - hals[2] - 0.006], -1)
    wulst = np.sqrt((np.hypot(kr[..., 0] / 1.08, kr[..., 2]) - 0.105) ** 2 + kr[..., 1] ** 2) - 0.03
    ka = smin(ka, wulst + falten(p, 0.006), 0.03)
    if OUTFIT:  # Kapuze liegt im Nacken
        q = p - (hals + np.array([0, -0.005, -0.085]))
        ka = np.abs(ell(q, [0, 0, 0], [0.135, 0.085, 0.085]) + falten(p, 0.008)) - 0.009
        ka = smax(ka, q[..., 1] - 0.045 - 0.35 * q[..., 2], 0.02)
        ka = smin(ka, wulst + falten(p, 0.008) - 0.004, 0.03)
        ka = smax(ka, -kap(p, hals + [0, 0.2, 0.0], hals + [0, -0.08, 0.0], 0.078, 0.078), 0.012)
    ko = np.full(x.shape, 9.0)
    for m in (-1, 1):
        a = np.array([m * 0.045, hals[1] - 0.035, 0.0])
        a[2] = np.interp(a[1], yy, zz) + np.interp(a[1], yy, bb) + 0.022
        b = a + [m * 0.006, -0.17 - 0.02 * m, 0.0]
        b[2] = np.interp(b[1], yy, zz) + np.interp(b[1], yy, bb) * 0.985 + 0.004
        ko = np.minimum(ko, np.minimum(kap(p, a, b, 0.0042), kap(p, b, b + [0, -0.018, 0], 0.0062)))
    jacke = smin(smin(ru, ae, 0.045), ka, 0.022)
    if OUTFIT:
        ko = ko + 9
    alle = [ru, ae - 0.002, ka, ho, sc, so, ko]
    ganz = np.minimum(np.minimum(np.minimum(jacke, ho), np.minimum(sc, so)), ko)
    if OUTFIT:
        zu = zubehoer(p)
        alle += list(zu)
        for z1 in zu:
            ganz = np.minimum(ganz, z1)
    if teile:
        return np.argmin(np.stack(alle, -1), -1)
    return ganz


spann = max(abs(jp["handL"][0]), abs(jp["handR"][0])) + 0.1
for kleid, OUTFIT in (("kleidung", False), ("outfit", True)):
    PK, FK, NK, AO = netz(kleidung, np.array([-spann, -0.02, -0.36]), np.array([spann, 1.98, 0.36]), 0.0068)
    art = kleidung(PK, True)
    # Gewichte ueber den Abstand zu den Knochen
    paare = {"hip": ("hip", "spine"), "spine": ("spine", "chest"), "chest": ("chest", "neck"), "neck": ("neck", "head")}
    D = np.full((len(PK), len(N)), 9.0)
    for k, (i, j) in paare.items():
        D[:, N.index(k)] = kap(PK, jp[i], jp[j], 0.1)
    for s in "LR":
        for k, i, j, r in (("clav", "clav", "arm", 0.07), ("arm", "arm", "fore", 0.07), ("fore", "fore", "hand", 0.05), ("leg", "leg", "shin", 0.1), ("shin", "shin", "foot", 0.075), ("foot", "foot", "toe", 0.05)):
            D[:, N.index(k + s)] = kap(PK, jp[i + s], jp[j + s], r)
    g = np.exp(-np.clip(D - D.min(1, keepdims=True), 0, 1) / np.where(np.isin(art, [AERMEL, HOSE]), 0.04, 0.026)[:, None])
    maske = lambda *n: np.array([any(k.startswith(q) for q in n) for k in N])
    g[np.isin(art, [RUMPF, KORDEL, TASCHE, RIEMEN])] *= maske("hip", "spine", "chest", "neck", "clav", "arm") * 1.0
    g[art == AERMEL] *= maske("clav", "arm", "fore", "chest") * 1.0
    g[art == HOSE] *= maske("hip", "leg", "shin") * 1.0
    for q in (SCHUH, SOHLE):
        g[art == q] = maske("foot") * np.array([(k[-1] == "L") for k in N]) * 1.0 if False else g[art == q] * maske("foot")
    q = art == KAPUZE
    k = np.clip((PK[:, 1] - hals[1] - 0.03) / 0.09, 0, 1) * (0 if OUTFIT else 1)
    g[q] = 0
    g[q, N.index("head")] = k[q]
    g[q, N.index("chest")] = 1 - k[q]
    q = np.isin(art, [KAPPE, SCHIRM])
    g[q] = 0
    g[q, N.index("head")] = 1
    q = np.isin(art, [TASCHE])
    g[q] = 0
    g[q, N.index("spine")] = 1
    teil(kleid, PK, FK, NK, g + 1e-9 * (g.sum(1, keepdims=True) == 0), art, AO)

# ---------- Lunge ----------
aeste, tiefe = [], []


def ast(a, r, laenge, dick, stufe, weg):
    b = a + r * laenge
    aeste.append((a, b, dick, dick * 0.78))
    tiefe.append((weg, weg + laenge))
    if stufe == 0:
        return
    for i in range(2 if stufe > 1 else 3):
        q = r + rng.normal(0, 0.55, 3) + (0.55 if i else -0.55) * np.cross(r, rng.normal(0, 1, 3))
        q[1] -= 0.12
        q /= np.linalg.norm(q)
        ast(b, q, laenge * rng.uniform(0.66, 0.86), dick * 0.7, stufe - 1, weg + laenge)


gab = np.array([0, 0.36, -0.02])
aeste.append((np.array([0, 1.0, 0.0]), gab, 0.062, 0.058))
tiefe.append((0, 0.64))
for m in (-1, 1):
    r = np.array([m * 0.78, -0.62, 0])
    b = gab + r * 0.27
    aeste.append((gab, b, 0.05, 0.042))
    tiefe.append((0.64, 0.91))
    for q, l in (((m * 0.75, 0.66, 0.1), 0.2), ((m * 0.86, -0.2, 0.42), 0.2), ((m * 0.5, -0.86, -0.1), 0.26)):
        q = np.array(q) / np.linalg.norm(q)
        ast(b, q, l, 0.034, 4, 0.91)


def lungenform(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    d = np.full(x.shape, 9.0)
    for m in (-1, 1):
        c = m * (0.44 if m > 0 else 0.45)
        # Spitze oben schmal, unten breit, innen flach
        b = np.interp(y, [-0.72, -0.5, 0.0, 0.4, 0.66], [0.33, 0.35, 0.31, 0.22, 0.09])
        q = np.stack([(x - c + m * 0.03 * np.sin(y * 3)) / b, (y + 0.04) / 0.7, (z + 0.02) / (b * 0.95 + 0.03)], -1)
        e = (np.linalg.norm(q, axis=-1) - 1) * 0.26
        e = smax(e, 0.105 - m * x, 0.09)  # innen flach
        unt = -0.52 + 0.22 * np.exp(-(((x - c) / 0.25) ** 2)) - y  # Woelbung ueber dem Zwerchfell
        e = smax(e, unt, 0.06)
        if m > 0:  # Platz fuer das Herz
            e = smax(e, -ell(p, [0.1, -0.3, 0.2], [0.24, 0.3, 0.26]), 0.06)
        sp = np.abs(y + 0.02 + 0.55 * (z + 0.05) * 1 - 0.1 * m * 0) / 1.14
        e = e + 0.035 * np.exp(-((sp / 0.02) ** 2))
        if m < 0:
            e = e + 0.03 * np.exp(-(((y - 0.13 + 0.12 * z) / 0.018) ** 2)) * (z > -0.02)
        d = np.minimum(d, e)
    return d + 0.006 * R1(p * 9)


def baum(p, weg=False):
    d = np.full(p.shape[:-1], 9.0)
    w = np.zeros(p.shape[:-1])
    for (a, b, r, s), (t0, t1) in zip(aeste, tiefe):
        m = (a + b) / 2
        nah = np.linalg.norm(p - m, axis=-1) < np.linalg.norm(b - a) / 2 + r + 0.09
        if not nah.any():
            continue
        q = kap(p[nah], a, b, r, s)
        if weg:
            k = np.clip(((p[nah] - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
            w[nah] = np.where(q < d[nah], t0 + (t1 - t0) * k, w[nah])
        d[nah] = smin(d[nah], q, 0.016)
    if weg:
        return w
    y = p[..., 1]
    ring = 0.007 * np.cos(y * 95) * np.clip((y - 0.34) / 0.05, 0, 1) * (np.abs(p[..., 0]) < 0.09)
    return d - ring


PL, FL, NL, AL = netz(lungenform, np.array([-0.9, -0.85, -0.45]), np.array([0.9, 0.75, 0.45]), 0.0175)
teil("lunge", PL, FL, NL, ao=AL)
PB, FB, NB, AB = netz(baum, np.array([-0.95, -0.95, -0.55]), np.array([0.95, 1.08, 0.6]), 0.0115)
drin = lungenform(PB) < 0.03
gut = drin | (PB[:, 1] > 0.1) | (np.abs(PB[:, 0]) < 0.3)
teil("baum", PB, FB[gut[FB].all(1)], NB, ao=AB, extra=baum(PB, True))

# ---------- Herz (anatomisch) ----------
KR = [[(0.1, 0.3, 0.33), (0.02, 0.1, 0.44), (-0.06, -0.15, 0.45), (0.02, -0.42, 0.36), (0.16, -0.66, 0.2)], [(-0.06, -0.15, 0.45), (-0.22, -0.3, 0.33)], [(0.02, 0.1, 0.44), (0.26, 0.0, 0.42), (0.4, -0.22, 0.28), (0.4, -0.45, 0.12)], [(0.26, 0.0, 0.42), (0.27, -0.25, 0.38), (0.22, -0.45, 0.3)], [(-0.3, 0.24, 0.3), (-0.4, 0.05, 0.3), (-0.36, -0.2, 0.28)]]


def herzform(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    d = ell(p, [0.1, -0.16, 0.0], [0.42, 0.54, 0.38])
    d = smin(d, ell(p, [0.17, -0.42, 0.0], [0.28, 0.4, 0.27]), 0.14)
    d = smin(d, ell(p, [-0.15, -0.08, 0.1], [0.34, 0.42, 0.33]), 0.1)
    d = smin(d, ell(p, [-0.32, 0.26, 0.03], [0.21, 0.23, 0.22]), 0.07)
    d = smin(d, ell(p, [0.33, 0.3, -0.06], [0.2, 0.18, 0.2]), 0.07)
    # Aortenbogen, Lungenarterie, Hohlvene
    bogen = [(-0.03, 0.2, 0.0), (-0.07, 0.52, 0.03), (-0.01, 0.72, 0.0), (0.14, 0.78, -0.06), (0.27, 0.66, -0.13), (0.3, 0.42, -0.18)]
    g = np.full(x.shape, 9.0)
    for a, b in zip(bogen, bogen[1:]):
        g = smin(g, kap(p, a, b, 0.115, 0.108), 0.04)
    for a, b in (((-0.05, 0.7, 0.0), (-0.1, 0.98, 0.02)), ((0.07, 0.78, -0.03), (0.07, 1.02, -0.02)), ((0.19, 0.76, -0.08), (0.24, 0.99, -0.09))):
        g = smin(g, kap(p, a, b, 0.052, 0.046), 0.03)
    pul = [(0.1, 0.2, 0.22), (0.13, 0.42, 0.2), (0.24, 0.54, 0.08), (0.44, 0.56, 0.0)]
    for a, b in zip(pul, pul[1:]):
        g = np.minimum(g, kap(p, a, b, 0.1, 0.085))
    g = np.minimum(g, kap(p, (-0.32, 0.36, -0.02), (-0.33, 0.8, -0.05), 0.082, 0.078))
    d = smin(d, g, 0.05)
    # Oeffnungen der Gefaesse
    for a, b, r in (((-0.33, 0.76, -0.05), (-0.33, 0.95, -0.05), 0.055), ((0.42, 0.56, 0.0), (0.6, 0.57, 0), 0.058), ((-0.1, 0.96, 0.02), (-0.11, 1.1, 0.02), 0.03), ((0.07, 1.0, -0.02), (0.07, 1.1, -0.02), 0.03), ((0.24, 0.97, -0.09), (0.25, 1.1, -0.09), 0.03)):
        d = smax(d, -kap(p, a, b, r), 0.012)
    # Furchen und Kranzgefaesse auf der Oberflaeche
    v = np.full(x.shape, 9.0)
    for l in KR:
        for a, b in zip(l, l[1:]):
            v = np.minimum(v, kap(p, a, b, 0))
    v2 = np.abs(d) * 0
    d = d + 0.02 * np.exp(-((v / 0.075) ** 2)) - 0.04 * np.exp(-((v / 0.03) ** 2)) + v2
    return d + 0.008 * R1(p * 7) + 0.0035 * R2(p * 21)


PH, FH, NH, AH = netz(herzform, np.array([-0.72, -1.0, -0.6]), np.array([0.78, 1.12, 0.62]), 0.0165)
# Bruchstuecke: jedes Dreieck gehoert zur naechsten von 46 Zellen
keim = PH[rng.choice(len(PH), 46, replace=False)]
mi = PH[FH].mean(1) + 0.05 * np.stack([R1(PH[FH].mean(1) * 5 + 3 * k) for k in range(3)], -1)
zelle = np.argmin(((mi[:, None] - keim[None]) ** 2).sum(-1), 1)
PX, NX, AX = PH[FH].reshape(-1, 3), NH[FH].reshape(-1, 3), AH[FH].ravel()
teil("herz", PX, np.arange(len(PX)).reshape(-1, 3), NX, ao=AX, art=np.repeat(zelle, 3))
dd = np.sort(np.linalg.norm(PX[:, None] + 0.05 * np.stack([R1(PX * 5 + 3 * k) for k in range(3)], -1)[:, None] - keim[None], axis=-1), 1)
meta["teile"]["herz"]["extra"] = put((dd[:, 1] - dd[:, 0]).astype(np.float32))
meta["keime"] = [[round(float(c), 4) for c in k] for k in keim]
meta["knochen"] = N
meta["gelenke"] = {k: [round(float(c), 5) for c in v] for k, v in jp.items()}
json.dump(meta, open(ROOT / "src/atemweg/modelle.json", "w"))
print(aus.tell() // 1024, "KB")
