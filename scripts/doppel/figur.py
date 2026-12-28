"""Soldatenfigur aus Soldier.glb (three.js-Beispiele) in Pose bringen: ruhiger Stand, rechte Hand hebt sich stufenlos zum Gruß (k = 0…1)"""
import json
import struct

import numpy as np

TYP = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
ZAHL = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def drehung(q):
    x, y, z, w = q / np.linalg.norm(q)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def achse(a, w):
    a = a / np.linalg.norm(a)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(w) * K + (1 - np.cos(w)) * K @ K


def richte(a, b, k=1.0):
    """Drehung, die Richtung a um den Anteil k auf b dreht"""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    c = np.cross(a, b)
    if np.linalg.norm(c) < 1e-6:
        return np.eye(3)
    return achse(c, k * np.arctan2(np.linalg.norm(c), a @ b))


class Figur:
    def __init__(self, pfad):
        b = open(pfad, "rb").read()
        n = struct.unpack("<I", b[12:16])[0]
        self.j, self.d = json.loads(b[20 : 20 + n]), b[28 + n :]
        self.N = self.j["nodes"]
        self.eltern = {c: i for i, x in enumerate(self.N) for c in x.get("children", [])}
        self.name = {x.get("name", "").split(":")[-1]: i for i, x in enumerate(self.N)}
        self.lokal = []
        for i, x in enumerate(self.N):
            self.lokal.append({"translation": np.array(x.get("translation", [0, 0, 0]), float), "rotation": np.array(x.get("rotation", [0, 0, 0, 1]), float), "scale": np.array(x.get("scale", [1, 1, 1]), float)})
        self.stand("TPose", 0)

    def stand(self, name, z):
        """Gelenke auf den Zeitpunkt z (Sekunden, läuft im Kreis) einer Bewegung stellen; gibt deren Dauer zurück"""
        an = next(a for a in self.j["animations"] if a["name"] == name)
        ende = 0
        for c in an["channels"]:
            q = an["samplers"][c["sampler"]]
            t, v = self.acc(q["input"])[:, 0].astype(float), self.acc(q["output"]).astype(float)
            ende = max(ende, t[-1])
            x = z % t[-1] if t[-1] > 0 else 0
            i = int(np.clip(np.searchsorted(t, x) - 1, 0, max(0, len(t) - 2)))
            k = np.clip((x - t[i]) / (t[i + 1] - t[i]), 0, 1) if len(t) > 1 else 0
            a, b = v[i], v[min(i + 1, len(v) - 1)]
            w = a * (1 - k) + (-b if c["target"]["path"] == "rotation" and a @ b < 0 else b) * k
            self.lokal[c["target"]["node"]][c["target"]["path"]] = w
        return ende

    def acc(self, i):
        a = self.j["accessors"][i]
        v = self.j["bufferViews"][a["bufferView"]]
        t, z = np.dtype(TYP[a["componentType"]]), ZAHL[a["type"]]
        o, st = v.get("byteOffset", 0) + a.get("byteOffset", 0), v.get("byteStride", t.itemsize * z)
        if st == t.itemsize * z:
            return np.frombuffer(self.d, t, a["count"] * z, o).reshape(-1, z)
        return np.stack([np.frombuffer(self.d, t, z, o + st * k) for k in range(a["count"])])

    def textur(self, k):
        """Farbtextur (1) oder Normalenkarte (0) als BGR-Bild"""
        import cv2

        v = self.j["bufferViews"][self.j["images"][self.j["textures"][k].get("source", k)]["bufferView"]]
        return cv2.imdecode(np.frombuffer(self.d, np.uint8, v["byteLength"], v.get("byteOffset", 0)), 1)

    def welt(self):
        W = {}

        def w(i):
            if i not in W:
                L = self.lokal[i]
                M = np.eye(4)
                M[:3, :3] = drehung(L["rotation"]) * L["scale"]
                M[:3, 3] = L["translation"]
                W[i] = w(self.eltern[i]) @ M if i in self.eltern else M
            return W[i]

        for i in range(len(self.N)):
            w(i)
        return W

    def unter(self, i):
        return [i] + [k for c in self.N[i].get("children", []) for k in self.unter(c)]

    def gehen(self, z):
        self.stand("Walk", z)
        return self.pose(0, frei=True)

    def stramm(self, k, blick=0.0):
        self.stand("TPose", 0)
        return self.pose(k, blick=blick)

    def pose(self, k, frei=False, blick=0.0):
        """Netze [(Punkte, Normalen, Dreiecke, Texturkoordinaten)] in Metern, Füße auf y = 0"""
        W, n = self.welt(), self.name
        p = lambda q: W[n[q]][:3, 3]

        def dreh(q, R):
            m = p(q).copy()
            for i in self.unter(n[q]):
                W[i] = W[i].copy()
                W[i][:3, 3] = R @ (W[i][:3, 3] - m) + m
                W[i][:3, :3] = R @ W[i][:3, :3]

        re = p("RightArm") - p("LeftArm")
        re /= np.linalg.norm(re)
        auf = np.array([0, 1.0, 0])
        vor = np.cross(auf, re)
        if (p("RightToeBase") - p("RightFoot")) @ vor < 0:
            vor = -vor
        # Kopf hoch, Blick geradeaus
        R = achse(re, 0.20)
        dreh("Head", R if (R @ vor)[1] > 0 else R.T)
        if blick:
            dreh("Head", achse(auf, blick))
        gerade = p("HeadTop_End") - p("Head")
        for q, v in () if frei else (("Left", -1), ("Right", 1)):  # Arme anlegen, Hände gestreckt an der Hosennaht
            n1 = -auf + re * v * 0.20 + vor * 0.02
            dreh(q + "Arm", richte(p(q + "ForeArm") - p(q + "Arm"), n1))
            dreh(q + "ForeArm", richte(p(q + "Hand") - p(q + "ForeArm"), -auf + re * v * 0.03 + vor * 0.16))
            dreh(q + "Hand", richte(p(q + "HandMiddle1") - p(q + "Hand"), -auf + vor * 0.06))
            for g in ("Index", "Middle", "Ring", "Pinky"):
                for u in (1, 2, 3):
                    x, y = f"{q}Hand{g}{u}", f"{q}Hand{g}{u + 1}"
                    dreh(x, richte(p(y) - p(x), -auf + vor * (0.10 + 0.12 * u)))
        self.kopf = (p("Head"), np.linalg.norm(gerade))
        if k > 0:
            m = np.linalg.norm(p("HeadTop_End") - p("Head"))
            ziel = p("Head") + re * 0.62 * m + auf * 0.36 * m + vor * 0.5 * m
            s, a, b = p("RightArm"), np.linalg.norm(p("RightForeArm") - p("RightArm")), np.linalg.norm(p("RightHand") - p("RightForeArm"))
            hand = np.linalg.norm(p("RightHandMiddle4") - p("RightHand"))
            elle = s + re * a * 0.93 + auf * a * 0.12 + vor * a * 0.3
            zug = ziel - elle
            gelenk = elle + zug / np.linalg.norm(zug) * b
            dreh("RightArm", richte(p("RightForeArm") - s, elle - s, k))
            dreh("RightForeArm", richte(p("RightHand") - p("RightForeArm"), gelenk - elle, k))
            f = p("RightHandMiddle1") - p("RightHand")
            dreh("RightHand", richte(f, zug, k))
            for q in ("Index", "Middle", "Ring", "Pinky"):  # Finger strecken
                for u in (1, 2, 3):
                    x, y = f"RightHand{q}{u}", f"RightHand{q}{u + 1}"
                    dreh(x, richte(p(y) - p(x), zug, k))
            f = zug / np.linalg.norm(zug)  # Handfläche schräg nach unten
            quer = p("RightHandIndex1") - p("RightHandPinky1")
            quer -= quer @ f * f
            z = vor * 0.75 + auf * 0.65
            z = z - z @ f * f
            w = np.arctan2(np.cross(quer, z) @ f, quer @ z)
            dreh("RightHand", achse(f, w * k))
        aus = []
        for x in self.N:
            if "mesh" not in x:
                continue
            sk = self.j["skins"][x["skin"]]
            inv = self.acc(sk["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
            J = np.stack([W[g] @ inv[i] for i, g in enumerate(sk["joints"])])
            for q in self.j["meshes"][x["mesh"]]["primitives"]:
                A = q["attributes"]
                P, N = self.acc(A["POSITION"]).astype(float), self.acc(A["NORMAL"]).astype(float)
                g = self.acc(A["WEIGHTS_0"]).astype(float)
                g /= g.sum(1, keepdims=True)
                M = np.einsum("vk,vkab->vab", g, J[self.acc(A["JOINTS_0"]).astype(int)])
                P = np.einsum("vab,vb->va", M[:, :3, :3], P) + M[:, :3, 3]
                N = np.einsum("vab,vb->va", M[:, :3, :3], N)
                aus.append([P, N / np.linalg.norm(N, axis=1, keepdims=True), self.acc(q["indices"]).reshape(-1, 3).astype(np.uint32), self.acc(A["TEXCOORD_0"]).astype(float)])
        u = min(a[0][:, 1].min() for a in aus)
        mitte = p("Hips") * [1, 0, 1]
        o = max(a[0][:, 1].max() for a in aus) if k == 0 else None
        for a in aus:
            a[0][:, 1] -= u
            a[0] -= mitte
        self.kopf = (self.kopf[0] - [0, u, 0] - mitte, self.kopf[1])
        return aus, vor, o
