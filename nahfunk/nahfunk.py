#!/usr/bin/env python3
"""Nahfunk: misst TETRA-Signale in der Umgebung und zeigt sie im Browser an."""
import argparse
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from detektor import Detektor, Lage
from quellen import aus_einstellungen

WEB = Path(__file__).resolve().parent / "web"
TYPEN = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
         ".css": "text/css; charset=utf-8", ".png": "image/png", ".woff2": "font/woff2",
         ".webmanifest": "application/manifest+json"}
STANDARD = {
    "empfaenger": "auto",          # auto, airspy, rtlsdr, simulation
    "von_mhz": 380.0, "bis_mhz": 385.0,
    "min_bursts": 2,
    "airspy_verstaerkung": 14,     # 0 bis 21
    "airspy_bias_tee": False,      # nur für Antennenverstärker, die Strom brauchen
    "rtlsdr_anzahl": 1, "rtlsdr_verstaerkung": 30, "rtlsdr_ppm": 0,
}


def finde_empfaenger(e):
    """Erkennt an den USB-Kennungen, was angesteckt ist. Wartet, bis etwas da ist."""
    while True:
        usb = []
        for p in Path("/sys/bus/usb/devices").glob("*/idVendor"):
            try:
                usb.append(p.read_text().strip() + ":" + (p.parent / "idProduct").read_text().strip())
            except OSError:
                pass
        if "1d50:60a1" in usb:
            return {**e, "empfaenger": "airspy"}
        rtl = sum(u in ("0bda:2838", "0bda:2832") for u in usb)
        if rtl:
            return {**e, "empfaenger": "rtlsdr", "rtlsdr_anzahl": min(rtl, 2)}
        time.sleep(2)


class Dienst:
    def __init__(self, einstellungen):
        self.e = einstellungen
        self.lage = Lage(einstellungen["min_bursts"])
        self.quellen = []
        self.daten = {}         # Quelle -> Zeitpunkt des letzten Blocks
        self.uebersteuert = {}
        self.abbruch = None

    def starte(self):
        threading.Thread(target=self._starte, daemon=True).start()

    def _starte(self):
        try:
            e = finde_empfaenger(self.e) if self.e["empfaenger"] == "auto" else self.e
            self.quellen = aus_einstellungen(e)
        except Exception as x:
            self.abbruch = f"Einstellungen: {x}"
            return
        for q in self.quellen:
            threading.Thread(target=self._miss, args=(q,), daemon=True).start()

    def _miss(self, q):
        try:
            d = Detektor(q.mitte, q.rate, self.e["von_mhz"] * 1e6, self.e["bis_mhz"] * 1e6)
            for iq in q.bloecke(d.block):
                self.lage.melde(d.verarbeite(iq))
                self.daten[q.name] = time.monotonic()
                self.uebersteuert[q.name] = 0.8 * self.uebersteuert.get(q.name, 0) + 0.2 * d.uebersteuert
        except Exception as x:
            self.abbruch = f"{q.name}: {x}"
            raise

    def stand(self):
        jetzt = time.monotonic()
        fehler = self.abbruch
        if not fehler and not self.quellen:
            fehler = "Kein Empfänger gefunden. Steck den Airspy oder RTL-SDR an."
        for q in self.quellen:
            if not fehler and jetzt - self.daten.get(q.name, 0) > 2:
                fehler = q.fehler or f"{q.name} startet"
        return {"ok": not fehler, "fehler": fehler,
                "empfaenger": ", ".join(q.name for q in self.quellen),
                "simulation": any(q.name == "Simulation" for q in self.quellen),
                "uebersteuert": any(v > 0.1 for v in self.uebersteuert.values()),
                "von": self.e["von_mhz"], "bis": self.e["bis_mhz"],
                "kanaele": self.lage.kanaele(jetzt) if not fehler else []}


def server(dienst, port, adresse="0.0.0.0"):
    class Anfrage(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def _sende(self, inhalt, typ):
            self.send_response(200)
            self.send_header("Content-Type", typ)
            self.send_header("Content-Length", str(len(inhalt)))
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(inhalt)

        def do_GET(self):
            pfad = self.path.split("?")[0]
            try:
                if pfad == "/api/live":
                    return self._live()
                if pfad == "/api/stand":
                    return self._sende(json.dumps(dienst.stand()).encode(), "application/json")
                datei = (WEB / (pfad.lstrip("/") or "index.html")).resolve()
                if datei.parent != WEB or not datei.is_file():
                    return self.send_error(404)
                inhalt = datei.read_bytes()
                if datei.name == "index.html":   # auf dem Pi niemals Demodaten zeigen
                    inhalt = inhalt.replace(b'data-quelle="demo"', b'data-quelle="pi"')
                self._sende(inhalt, TYPEN.get(datei.suffix, "application/octet-stream"))
            except (ConnectionError, TimeoutError):
                pass

        def _live(self):
            self.connection.settimeout(10)
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            while True:
                self.wfile.write(f"data: {json.dumps(dienst.stand())}\n\n".encode())
                self.wfile.flush()
                time.sleep(0.2)

    s = ThreadingHTTPServer((adresse, port), Anfrage)
    s.daemon_threads = True
    return s


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--einstellungen", default="/etc/nahfunk.json")
    p.add_argument("--empfaenger", choices=["auto", "airspy", "rtlsdr", "simulation"])
    p.add_argument("--port", type=int, default=8080)
    a = p.parse_args()
    e = dict(STANDARD)
    datei = Path(a.einstellungen)
    if datei.exists():
        eigene = json.loads(datei.read_text())
        unbekannt = set(eigene) - set(STANDARD)
        if unbekannt:
            p.error(f"Unbekannte Einstellung in {datei}: {', '.join(sorted(unbekannt))}")
        e.update(eigene)
    if a.empfaenger:
        e["empfaenger"] = a.empfaenger
    dienst = Dienst(e)
    dienst.starte()
    print(f"Nahfunk läuft auf Port {a.port}, Empfänger: {e['empfaenger']}", flush=True)
    server(dienst, a.port).serve_forever()


if __name__ == "__main__":
    main()
