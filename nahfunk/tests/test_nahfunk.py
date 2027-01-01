import json
import sys
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from detektor import Detektor, Lage  # noqa: E402
from nahfunk import STANDARD, Dienst, server  # noqa: E402
from quellen import Programm, tetra_burst  # noqa: E402

MITTE, RATE = 381_250_000, 2_500_000


def messe(signal, sekunden=3, mitte=MITTE, rate=RATE, rauschen=0.01, saat=1):
    rng = np.random.default_rng(saat)
    d = Detektor(mitte, rate, 380e6, 385e6)
    aus = []
    for b in range(int(sekunden * rate / d.block)):
        t = (np.arange(d.block) + b * d.block) / rate
        x = rng.standard_normal(d.block) + 1j * rng.standard_normal(d.block)
        aus += d.verarbeite((x * rauschen + signal(t, b * d.block)).astype(np.complex64))
    return aus


def funkgeraet(freq, amp, mitte=MITTE, rate=RATE):
    s = tetra_burst(rate, np.random.default_rng(5))
    rahmen = int(rate * 1020 / 18000)

    def f(t, n):
        i = (np.arange(len(t)) + n) % rahmen
        return np.where(i < len(s), s[np.minimum(i, len(s) - 1)], 0) * amp * np.exp(2j * np.pi * (freq - mitte) * t)
    return f


class Erkennung(unittest.TestCase):
    def test_rauschen_gibt_keinen_alarm(self):
        self.assertEqual(messe(lambda t, n: 0, sekunden=20), [])

    def test_burst_auf_richtigem_kanal(self):
        for amp in (0.01, 0.1, 1.0):
            b = messe(funkgeraet(380.4125e6, amp))
            self.assertEqual({f for f, _ in b}, {380.4125e6}, amp)
            self.assertAlmostEqual(len(b), 3 / 0.05667, delta=5)

    def test_pegel_folgt_der_staerke(self):
        p = [np.median([d for _, d in messe(funkgeraet(380.4125e6, a))]) for a in (0.01, 0.1)]
        self.assertAlmostEqual(p[1] - p[0], 20, delta=1)

    def test_airspy_rate_und_bandgrenze(self):
        b = messe(funkgeraet(384.9875e6, 0.1, 382.5e6, 6e6), 1.5, 382.5e6, 6e6)
        self.assertEqual({f for f, _ in b}, {384.9875e6})
        self.assertEqual(messe(funkgeraet(379.9375e6, 0.1, 382.5e6, 6e6), 1, 382.5e6, 6e6), [])

    def test_frequenzfehler(self):
        b = messe(funkgeraet(380.4125e6 + 800, 0.1))
        self.assertEqual({f for f, _ in b}, {380.4125e6})

    def test_stoerer_geben_keinen_alarm(self):
        def traeger(t, n):       # getakteter Sinuston
            return 0.1 * np.exp(2j * np.pi * -337_500 * t) * ((t % 0.056) < 0.014)

        def dauer(t, n):         # sendet ab Sekunde 1 durchgehend
            return funkgeraet_dauer(t, n) * (t > 1)

        s = np.concatenate([tetra_burst(RATE, np.random.default_rng(i)) for i in range(4)])

        def funkgeraet_dauer(t, n):
            return 0.1 * s[(np.arange(len(t)) + n) % len(s)] * np.exp(2j * np.pi * -337_500 * t)

        def zuendung(t, n):      # breitbandige Impulse
            return np.random.default_rng(n).standard_normal(len(t)) * 0.3 * ((t % 0.05) < 0.012)
        for name, f in (("Träger", traeger), ("Dauersender", dauer), ("Zündung", zuendung)):
            with self.subTest(name):
                self.assertLessEqual(len(messe(f)), 1)


class Anzeige(unittest.TestCase):
    def test_lage(self):
        lage = Lage(2)
        lage.melde([(380.4125e6, 30)], 0)
        self.assertEqual(lage.kanaele(0.1), [])
        lage.melde([(380.4125e6, 30)], 0.1)
        self.assertEqual(lage.kanaele(0.1), [{"f": 380.4125, "db": 30, "n": 2}])
        self.assertEqual(lage.kanaele(6), [])

    def test_server(self):
        d = Dienst({**STANDARD, "empfaenger": "simulation"})
        s = server(d, 0, "127.0.0.1")
        threading.Thread(target=s.serve_forever, daemon=True).start()
        u = f"http://127.0.0.1:{s.server_port}"
        self.assertFalse(json.load(urllib.request.urlopen(u + "/api/stand"))["ok"])
        d.starte()
        with urllib.request.urlopen(u + "/api/live") as r:
            for zeile in r:
                if zeile.startswith(b"data:") and json.loads(zeile[5:])["ok"]:
                    break
        self.assertIn(b'data-quelle="pi"', urllib.request.urlopen(u + "/").read())
        for boese in ("/../nahfunk.py", "/%2e%2e/nahfunk.py", "/../../../etc/passwd"):
            with self.assertRaises(urllib.error.HTTPError):
                urllib.request.urlopen(u + boese)
        s.shutdown()
        s.server_close()

    def test_empfaengerprogramm(self):
        q = Programm("Test", ["sh", "-c", "head -c 4000 /dev/zero"], MITTE, RATE, "u8")
        self.assertEqual(len(next(q.bloecke(1000))), 1000)


if __name__ == "__main__":
    unittest.main()
