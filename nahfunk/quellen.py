"""Empfänger: Airspy und RTL-SDR über ihre Kommandozeilenprogramme, dazu ein Simulator."""
import math
import queue
import subprocess
import threading
import time

import numpy as np


class Programm:
    """Liest IQ-Daten von einem Empfängerprogramm und startet es bei Ausfall neu."""

    def __init__(self, name, befehl, mitte, rate, typ):
        self.name, self.befehl, self.mitte, self.rate, self.typ = name, befehl, mitte, rate, typ
        self.fehler = None

    def _iq(self, roh):
        if self.typ == "u8":
            x = (np.frombuffer(roh, np.uint8).astype(np.float32) - 127.5) / 128
        else:
            x = np.frombuffer(roh, np.int16).astype(np.float32) / 32768
        return x.view(np.complex64)

    def _lies(self, laenge, ziel):
        groesse = laenge * (2 if self.typ == "u8" else 4)
        while True:
            zuletzt = [time.monotonic()]
            meldungen = []
            try:
                p = subprocess.Popen(self.befehl, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            except OSError as e:
                self.fehler = f"{self.befehl[0]} lässt sich nicht starten: {e.strerror}"
                time.sleep(3)
                continue

            def protokoll():
                for zeile in p.stderr:
                    text = zeile.decode(errors="replace").strip()
                    if text:
                        meldungen.append(text)
                        del meldungen[:-20]

            def waechter():
                while p.poll() is None:
                    if time.monotonic() - zuletzt[0] > 6:
                        p.kill()
                    time.sleep(1)

            threading.Thread(target=protokoll, daemon=True).start()
            threading.Thread(target=waechter, daemon=True).start()
            while True:
                roh = p.stdout.read(groesse)
                if len(roh) < groesse:
                    break
                zuletzt[0] = time.monotonic()
                self.fehler = None
                try:
                    ziel.put_nowait(roh)
                except queue.Full:   # Pi kommt nicht hinterher: lieber Lücke als Verzögerung
                    pass
            p.kill()
            p.wait()
            p.stdout.close()
            print(f"{self.name}: Programm beendet.", " | ".join(meldungen[-5:]), flush=True)
            self.fehler = f"{self.name} antwortet nicht. Steckt der Empfänger?"
            time.sleep(3)

    def bloecke(self, laenge):
        q = queue.Queue(maxsize=5)
        threading.Thread(target=self._lies, args=(laenge, q), daemon=True).start()
        while True:
            yield self._iq(q.get())


def tetra_burst(rate, rng, symbole=255):
    """Ein Zeitschlitz TETRA: pi/4-DQPSK, 18 kSymbole/s, RRC-Filter mit 0,35."""
    b = 0.35
    phase = np.cumsum(rng.choice([1, 3, -1, -3], symbole) * np.pi / 4)
    a = np.exp(1j * phase)
    t = np.arange(int(symbole / 18000 * rate)) / rate * 18000
    k0 = np.floor(t).astype(int)
    s = np.zeros(len(t), complex)
    for d in range(-6, 7):
        k = k0 + d
        ok = (k >= 0) & (k < symbole)
        x = t - k + 1e-7
        h = np.sin(np.pi * x * (1 - b)) + 4 * b * x * np.cos(np.pi * x * (1 + b))
        nenner = np.pi * x * (1 - (4 * b * x) ** 2)
        h = h / np.where(np.abs(nenner) < 1e-9, 1e-9, nenner)
        s[ok] += a[k[ok]] * h[ok]
    return s.astype(np.complex64)


class Simulation:
    """Erfundene Funkgeräte, die näher kommen und wieder verschwinden."""

    name = "Simulation"
    fehler = None

    def __init__(self, mitte=381_250_000, rate=2_500_000, echtzeit=True, saat=None):
        self.mitte, self.rate, self.echtzeit = mitte, rate, echtzeit
        self.rng = np.random.default_rng(saat)
        self.vorrat = [tetra_burst(rate, self.rng) for _ in range(4)]

    def bloecke(self, laenge):
        rng, rate = self.rng, self.rate
        rahmen = int(rate * 4 * 255 / 18000)
        geraete, n, start = [], 0, time.monotonic()
        while True:
            x = (rng.standard_normal((laenge, 2), np.float32) * 0.01).view(np.complex64)[:, 0]
            sek = n / rate
            geraete = [g for g in geraete if sek < g["ende"]]
            if len(geraete) < 3 and rng.random() < 0.02:
                dauer = rng.uniform(6, 20)
                geraete.append({"start": sek, "ende": sek + dauer, "dauer": dauer,
                                "df": (rng.integers(-40, 40) + 0.5) * 25_000,
                                "db": rng.uniform(5, 32), "schlitz": int(rng.integers(rahmen))})
            for g in geraete:
                db = g["db"] * math.sin(math.pi * (sek - g["start"]) / g["dauer"])
                r = (n - g["schlitz"]) // rahmen
                while (pos := g["schlitz"] + r * rahmen - n) < laenge:
                    s = self.vorrat[r % 4]
                    i, j = max(pos, 0), min(pos + len(s), laenge)
                    if j > i:
                        t = (np.arange(i, j) + n) / rate
                        x[i:j] += (s[i - pos:j - pos] * 0.0014 * 10 ** (db / 20)
                                   * np.exp(2j * np.pi * g["df"] * t)).astype(np.complex64)
                    r += 1
            n += laenge
            if self.echtzeit:
                time.sleep(max(0, start + n / rate - time.monotonic()))
            yield x


def aus_einstellungen(e):
    art = e["empfaenger"]
    if art == "simulation":
        return [Simulation()]
    if art == "airspy":
        befehl = ["airspy_rx", "-r", "/dev/stdout", "-f", "382.5", "-a", "6000000", "-t", "2",
                  "-g", str(e["airspy_verstaerkung"]), "-b", "1" if e["airspy_bias_tee"] else "0"]
        return [Programm("Airspy", befehl, 382_500_000, 6_000_000, "s16")]
    if art == "rtlsdr":
        mitten = [381_250_000, 383_750_000][:e["rtlsdr_anzahl"]]
        return [Programm(f"RTL-SDR {i + 1}",
                         ["rtl_sdr", "-d", str(i), "-f", str(m), "-s", "2500000",
                          "-g", str(e["rtlsdr_verstaerkung"]), "-p", str(e["rtlsdr_ppm"]), "-"],
                         m, 2_500_000, "u8") for i, m in enumerate(mitten)]
    raise ValueError(f"Unbekannter Empfänger: {art}")
