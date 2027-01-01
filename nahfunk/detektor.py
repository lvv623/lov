"""Erkennt TETRA-Bursts von Funkgeräten an ihrer Signalstärke und Zeitstruktur.

Es wird nur gemessen, auf welchem 25-kHz-Kanal wie stark gesendet wird.
Nichts wird demoduliert, entschlüsselt oder gespeichert.
"""
import threading
import time
from collections import deque

import numpy as np

KANAL = 25_000        # Hz, Kanalraster
BINS = 8              # FFT-Linien pro Kanal
BIN = KANAL / BINS    # 3125 Hz
MITTEL = 8            # FFTs pro Zeitschritt: 8 x 0,32 ms = 2,56 ms
SCHRITT = MITTEL / BIN
SCHRITTE = 40         # Zeitschritte pro Block (rund 0,1 s)

AKTIV_DB = 10         # so weit muss ein Kanal über dem Rauschen liegen
MIN_SCHRITTE = 3      # kürzer: Störimpuls (ein halber TETRA-Zeitschlitz dauert 7 ms)
MAX_SCHRITTE = 40     # länger als 0,1 s am Stück: Dauersignal, kein Burst
MAX_LINIE = 0.45      # steckt so viel Energie in einer Linie, ist es ein Störträger
NACHBAR_DB = 25       # Übersprechen eines starken Nachbarkanals
BREIT = 0.25          # so viele Kanäle gleichzeitig: Übersteuerung oder Zündfunken


class Detektor:
    """Ein Empfänger: bekommt IQ-Blöcke, liefert Bursts (Frequenz, dB)."""

    def __init__(self, mitte, rate, von, bis):
        self.n = round(rate / BIN)
        if abs(self.n * BIN - rate) > 1 or self.n % 2:
            raise ValueError(f"Abtastrate {rate} passt nicht zum Kanalraster")
        self.block = self.n * MITTEL * SCHRITTE
        unten = mitte - rate / 2
        erster = int(np.ceil(max(von, unten) / KANAL - 1e-6))
        letzter = int(np.floor(min(bis, unten + rate) / KANAL + 1e-6))
        if letzter <= erster:
            raise ValueError("Der Empfänger liegt außerhalb des Bandes")
        start = (erster * KANAL - unten) / BIN
        if abs(start - round(start)) > 1e-3:
            raise ValueError("Die Mittenfrequenz muss ein Vielfaches von 3125 Hz sein")
        self.start = round(start)
        self.kanaele = letzter - erster
        self.freq = (np.arange(erster, letzter) + 0.5) * KANAL
        # Um eine halbe Linie verschoben, damit die Linien symmetrisch im Kanal liegen
        t = np.arange(self.n)
        self.fenster = (np.hanning(self.n) * np.exp(-1j * np.pi * t / self.n)).astype(np.complex64)
        self.boden = None
        self.takt = 0
        self.verlauf = deque(maxlen=150)
        self.lauf = np.zeros(self.kanaele, int)
        self.summe = np.zeros((self.kanaele, BINS))
        self.uebersteuert = 0.0

    def leistung(self, iq):
        x = iq.reshape(-1, self.n) * self.fenster
        s = np.fft.fft(x, axis=1)
        p = (s.real**2 + s.imag**2).reshape(SCHRITTE, MITTEL, self.n).mean(axis=1)
        p = np.fft.fftshift(p, axes=1)
        m = self.n // 2   # Gleichspannungsspitze des Empfängers überdecken
        p[:, m - 1] = p[:, m - 2]
        p[:, m] = p[:, m + 1]
        return p[:, self.start:self.start + self.kanaele * BINS].reshape(SCHRITTE, -1, BINS)

    def verarbeite(self, iq):
        p = self.leistung(iq)
        kanal = p.sum(axis=2) + 1e-12
        # Ein Funkgerät sendet meist in einem von vier Zeitschlitzen, der Median ist also Rauschen
        self.verlauf.append(np.median(kanal, axis=0))
        self.takt += 1
        if self.takt < 10 or self.takt % 10 == 0:
            self.boden = np.percentile(np.array(self.verlauf), 25, axis=0)

        db = 10 * np.log10(kanal / self.boden)
        roh = 10 * np.log10(kanal)
        rand = np.pad(roh, ((0, 0), (2, 2)), constant_values=-999)
        nachbar = np.max([rand[:, i:i + self.kanaele] for i in (0, 1, 3, 4)], axis=0)
        ueber = db > AKTIV_DB
        breit = ueber.mean(axis=1) > BREIT
        self.uebersteuert = float(breit.mean())
        aktiv = ueber & (roh > nachbar - NACHBAR_DB) & ~breit[:, None]

        bursts = []
        for i in range(SCHRITTE):
            a = aktiv[i]
            fertig = np.flatnonzero(~a & (self.lauf >= MIN_SCHRITTE) & (self.lauf <= MAX_SCHRITTE))
            for k in fertig:
                linien = self.summe[k]
                if linien.max() / linien.sum() < MAX_LINIE:
                    pegel = 10 * np.log10(linien.sum() / self.lauf[k] / self.boden[k])
                    bursts.append((float(self.freq[k]), float(pegel)))
            self.lauf = np.where(a, self.lauf + 1, 0)
            self.summe = np.where(a[:, None], self.summe + p[i], 0)
        return bursts


class Lage:
    """Sammelt Bursts aller Empfänger zur aktuellen Lage."""

    HALTEN = 5.0
    ABFALL = 8.0   # dB pro Sekunde ohne neuen Burst

    def __init__(self, min_bursts=2):
        self.min_bursts = min_bursts
        self.bursts = {}
        self.sperre = threading.Lock()

    def melde(self, bursts, jetzt=None):
        jetzt = time.monotonic() if jetzt is None else jetzt
        with self.sperre:
            for f, db in bursts:
                self.bursts.setdefault(f, deque(maxlen=200)).append((jetzt, db))

    def kanaele(self, jetzt=None):
        jetzt = time.monotonic() if jetzt is None else jetzt
        aus = []
        with self.sperre:
            for f in list(self.bursts):
                q = self.bursts[f]
                while q and jetzt - q[0][0] > self.HALTEN:
                    q.popleft()
                if not q:
                    del self.bursts[f]
                    continue
                if len(q) < self.min_bursts:   # einzelne Ausreißer nicht melden
                    continue
                db = max(d - self.ABFALL * (jetzt - t) for t, d in q)
                if db > 0:
                    aus.append({"f": round(f / 1e6, 4), "db": round(db, 1), "n": len(q)})
        return sorted(aus, key=lambda k: -k["db"])
