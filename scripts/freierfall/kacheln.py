"""Hintergrundkacheln für den ersten Edit: Hochhausfassade bei Nacht und CDs auf blauem Stoff

python3 kacheln.py <Zielordner>
"""
import sys

import cv2
import numpy as np

Z = sys.argv[1]
z = np.random.default_rng(11)


def rausch(h, b, s, n=5):
    a = np.zeros((h, b), np.float32)
    for k in range(n):
        g = z.standard_normal((max(2, int(h / s * 2**k)) + 1, max(2, int(b / s * 2**k)) + 1)).astype(np.float32)
        a += cv2.resize(g, (b, h), interpolation=cv2.INTER_CUBIC) / 2**k
    return a / 1.4


# ---------------------------------------------------------------- Fassade, oben und unten nahtlos
def fassade():
    B, H, ss = 1920, 1920, 1
    putz = 70 + rausch(H, B, 300) * 5 + z.standard_normal((H, B)) * 2.2
    a = np.repeat(putz[..., None], 3, 2).astype(np.float32) * np.array([1.18, 0.86, 0.80], np.float32)
    licht = np.zeros_like(a)
    EH, EB = 320, 384
    for e in range(6):
        for s in range(5):
            x, y = s * EB, e * EH
            a[y : y + 5, x : x + EB] *= 0.45  # Fuge zwischen den Platten
            a[y + 5 : y + 9, x : x + EB] *= 1.25
            a[y : y + EH, x : x + 4] *= 0.5
            fx, fy, fb, fh = x + 40, y + 46, 196, 190
            bx = x + 262
            for X, Y, W, HH, tuer in ((fx, fy, fb, fh, 0), (bx, fy, 88, 250, 1)):
                an = z.random() < (0.42 if not tuer else 0.3)
                yy, xx = np.mgrid[0:HH, 0:W].astype(np.float32)
                if an:
                    c = np.array(((90, 190, 255), (120, 205, 250), (200, 220, 235), (70, 150, 245))[z.integers(4)], np.float32)
                    v = 0.75 + 0.25 * np.sin(xx * z.uniform(0.18, 0.35) + 3 * np.sin(xx * 0.05))  # Vorhangfalten
                    offen = z.uniform(0.25, 0.6)
                    vh = np.clip((np.abs(xx / W - 0.5) - offen * 0.5) * 30, 0, 1)
                    lampe = np.exp(-(((xx - W * z.uniform(0.3, 0.7)) / (W * 0.4)) ** 2 + ((yy - HH * 0.2) / (HH * 0.55)) ** 2))
                    t = c * ((0.35 + 0.9 * lampe) * (vh * v * 0.8 + (1 - vh) * 0.95))[..., None]
                    if z.random() < 0.45:  # Pflanze oder Lampe auf der Fensterbank
                        px = int(W * z.uniform(0.25, 0.75))
                        for _ in range(16):
                            w = z.uniform(-2.7, -0.4)
                            l = z.uniform(18, 52)
                            cv2.line(t, (px, HH - 14), (int(px + l * np.cos(w)), int(HH - 14 + l * np.sin(w))), (18, 30, 26), 4, cv2.LINE_AA)
                        cv2.rectangle(t, (px - 13, HH - 18), (px + 13, HH), (26, 34, 52), -1)
                else:
                    t = np.stack([26 + 34 * (1 - yy / HH), 13 + 15 * (1 - yy / HH), 10 + 10 * (1 - yy / HH)], 2)
                    t = t * (1 + 0.5 * np.clip(np.sin((xx + yy * 0.7) * 0.022 + z.uniform(0, 6)), 0, 1))[..., None]
                    if z.random() < 0.5:  # Rollo halb unten
                        r = int(HH * z.uniform(0.25, 0.9))
                        t[:r] = (np.array([92, 74, 68]) * (0.6 + 0.4 * ((yy[:r] % 11) / 11))[..., None]) * 0.7
                t = cv2.GaussianBlur(t.astype(np.float32), (0, 0), 0.8)
                a[Y - 9 : Y + HH + 9, X - 9 : X + W + 9] = np.array([150, 138, 134]) * 0.62
                a[Y : Y + HH, X : X + W] = t
                if an:
                    licht[Y : Y + HH, X : X + W] = t * 0.7
                for u in (W // 2,) if not tuer else ():
                    a[Y : Y + HH, X + u - 4 : X + u + 4] = np.array([150, 138, 134]) * 0.66
                a[Y : Y + 7, X : X + W] *= 0.45
                if not tuer:
                    a[Y + HH + 6 : Y + HH + 18, X - 14 : X + W + 14] = np.array([150, 138, 134]) * 0.8
                    a[Y + HH + 18 : Y + HH + 30, X - 14 : X + W + 14] *= 0.5
            # Balkon mit Gitter
            u, o = y + 300, y + 204
            a[u : u + 14, bx - 26 : bx + 116] = np.array([110, 98, 94])
            a[o : o + 7, bx - 26 : bx + 116] = np.array([170, 156, 150])
            for g in range(bx - 24, bx + 116, 11):
                a[o:u, g : g + 3] = np.array([140, 126, 120]) * (0.7 + 0.3 * z.random())
    for r in (9, 34):
        a += cv2.GaussianBlur(np.concatenate([licht] * 3), (0, 0), r)[H : 2 * H] * 0.42
    b = a.clip(0, 255) / 255
    b[..., 0] = b[..., 0] ** 0.8
    return (b * 255).astype(np.uint8)


# ---------------------------------------------------------------- CDs
def cds():
    B, H = 1920, 1920
    f = rausch(H, B, 420, 6)
    gy, gx = np.gradient(cv2.GaussianBlur(f, (0, 0), 14))
    falte = np.clip(0.5 + (gx * 60 + gy * 38), 0, 1.4)
    fein = 1 + 0.05 * np.sin(np.mgrid[0:H, 0:B][1] * 1.6) * np.sin(np.mgrid[0:H, 0:B][0] * 1.6)
    a = np.array([150, 26, 40], np.float32) * (0.25 + falte * fein * 0.95)[..., None] + np.array([50, 26, 34]) * (np.clip(falte - 0.75, 0, 1) ** 2)[..., None] * 3
    a = a.astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:B].astype(np.float32)
    for cx, cy, R, kipp, dreh, l0 in ((330, 420, 390, 0.93, 0.3, 0.4), (1160, 250, 370, 0.86, -0.5, 1.9), (1700, 800, 400, 0.95, 0.9, 3.0), (820, 960, 380, 0.9, 1.4, 0.9), (180, 1360, 390, 0.88, -0.2, 2.4), (1290, 1500, 400, 0.94, 0.5, 4.0), (690, 1800, 350, 0.9, 2.0, 5.2)):
        for wy in (-H, 0, H):
            dx, dy = xx - cx, yy - cy - wy
            c, s = np.cos(dreh), np.sin(dreh)
            u, v = c * dx + s * dy, (-s * dx + c * dy) / kipp
            r = np.sqrt(u * u + v * v) / R
            if r.min() > 1.3:
                continue
            sh = np.sqrt((dx - 16) ** 2 + ((dy - 26) / kipp) ** 2) / R
            a *= (1 - 0.62 * np.clip((1.09 - sh) / 0.12, 0, 1) * (r > 0.98))[..., None]
            w = np.arctan2(v, u)
            # Beugung: Lichtkeile, in denen die Farbe mit dem Radius wandert
            q = np.zeros((H, B, 3), np.float32)
            for k, st in ((l0, 1.0), (l0 + np.pi, 0.85), (l0 + 1.25, 0.45), (l0 + 1.25 + np.pi, 0.4)):
                d = np.angle(np.exp(1j * (w - k)))
                g = np.exp(-((d / 0.42) ** 2)) * st
                ph = (r * 1.15 + np.abs(d) * 1.5) * 2 * np.pi * 1.1
                far = np.stack([0.5 + 0.5 * np.cos(ph + 4.2), 0.5 + 0.5 * np.cos(ph + 2.1), 0.5 + 0.5 * np.cos(ph)], 2)
                q += g[..., None] * (0.42 + 0.62 * far)
                q += (np.exp(-((d / 0.07) ** 2)) * st * 0.7)[..., None]
            m = np.array([132, 118, 116]) * (0.62 + 0.32 * np.cos(w * 2 - l0 * 2))[..., None] + q * 175
            m *= (1 + 0.03 * np.sin(r * 900))[..., None]
            m = np.where((r < 0.385)[..., None], np.array([120, 96, 92]) * (0.7 + 0.25 * np.cos(w - l0))[..., None] + q * 40, m)
            m = np.where(((r > 0.285) & (r < 0.3) | (r > 0.375) & (r < 0.388))[..., None], np.array([225, 215, 210]), m)
            m = np.where((r > 0.975)[..., None], np.array([205, 190, 186]) * (0.6 + 0.4 * np.cos(w - l0))[..., None], m)
            k = np.clip((1 - r) * R, 0, 1) * np.clip((r - 0.125) * R, 0, 1)
            k = k * np.where(r < 0.285, 0.55, 1)
            a = a * (1 - k[..., None]) + m.astype(np.float32) * k[..., None]
    return cv2.GaussianBlur(a, (0, 0), 0.7).clip(0, 255).astype(np.uint8)


cv2.imwrite(f"{Z}/fassade.jpg", fassade(), [cv2.IMWRITE_JPEG_QUALITY, 93])
cv2.imwrite(f"{Z}/cds.jpg", cds(), [cv2.IMWRITE_JPEG_QUALITY, 93])
