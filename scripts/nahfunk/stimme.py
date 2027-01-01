"""Spricht src/nahfunk/texte.json mit Supertonic 3 (läuft lokal, kostenlos).

Aufruf: python3 scripts/nahfunk/stimme.py MODELLORDNER
Der Ordner enthält die entpackten npm-Pakete @3sln/donki-lle-voice-multi, -2 und -3.
Braucht: pip install sherpa-onnx numpy soundfile, dazu ffmpeg.
Schreibt public/nahfunk/stimme.mp3 und src/nahfunk/zeiten.json.
"""
import base64
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import sherpa_onnx as so
import soundfile as sf

ordner = Path(sys.argv[1])
sprecher = int(sys.argv[2]) if len(sys.argv) > 2 else 8
VOR, SATZ, NACH = 0.45, 0.28, 0.55

info = (ordner / "donki-lle-voice-multi/package/voice.js").read_text()
info = json.loads(info[info.index("{"):info.rindex("}") + 1])
modell = ordner / "modell"
modell.mkdir(exist_ok=True)
for name, d in info["files"].items():
    if not (modell / name).exists():
        roh = b""
        for teil in d["parts"]:
            paket, pfad = re.match(r"@3sln/(.*?)@[\d.]+/(.*)", teil).groups()
            roh += base64.b64decode((ordner / paket / "package" / pfad).read_text().split('"')[1])
        assert len(roh) == d["size"], name
        (modell / name).write_bytes(roh)

m = lambda n: str(modell / n)  # noqa: E731
k = so.OfflineTtsConfig()
k.model.supertonic = so.OfflineTtsSupertonicModelConfig(
    m("duration_predictor.onnx"), m("text_encoder.onnx"), m("vector_estimator.onnx"),
    m("vocoder.onnx"), m("tts.json"), m("unicode_indexer.bin"), m("voice.bin"))
k.model.num_threads = 4
tts = so.OfflineTts(k)
print("Stimmen:", tts.num_speakers, "Rate:", tts.sample_rate)


def sprich(text, sid=sprecher):
    g = so.GenerationConfig()
    g.sid, g.num_steps, g.speed = sid, 12, 1.06
    g.extra = {"lang": "de"}
    a = tts.generate(text, g)
    x = np.array(a.samples, np.float32)
    laut = np.flatnonzero(np.abs(x) > 0.01)
    return x[max(0, laut[0] - 800):laut[-1] + 2500]


if __name__ == "__main__":
    rate = tts.sample_rate
    spur, zeiten, t = [], [], 0.0

    def dazu(x):
        global t
        spur.append(x)
        t += len(x) / rate
    for szene in json.loads(Path("src/nahfunk/texte.json").read_text()):
        z = {"id": szene["id"], "von": t, "saetze": []}
        dazu(np.zeros(int(VOR * rate), np.float32))
        for i, s in enumerate(szene["saetze"]):
            if i:
                dazu(np.zeros(int(SATZ * rate), np.float32))
            a = t
            dazu(sprich(s[-1]))
            z["saetze"].append({"text": s[0], "von": round(a, 3), "bis": round(t, 3)})
        dazu(np.zeros(int(NACH * rate), np.float32))
        z["bis"] = t
        zeiten.append(z)
    sf.write(ordner / "stimme.wav", np.concatenate(spur), rate)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", ordner / "stimme.wav", "-af",
                    "loudnorm=I=-15:TP=-1.5", "-ar", "44100", "-b:a", "160k", "public/nahfunk/stimme.mp3"], check=True)
    Path("src/nahfunk/zeiten.json").write_text(json.dumps(zeiten, ensure_ascii=False, indent=1) + "\n")
    print("Länge", round(t, 1))
