// Erzeugt die Sprechtexte für das Video "Kinshasa 1974" samt Wortzeiten.
// Aufruf: node --env-file=.env scripts/kinshasa/voices.mjs   (braucht ffmpeg)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const VOICE = process.env.ELEVENLABS_VOICE_ID || "nPczCjzI2devNBz1zQrb";
const TEXTS = [
  "Stell dir vor, du stehst in einem Boxring.",
  "Vor dir steht der gefürchtetste Schwergewichtsboxer seiner Zeit. George Foreman. Fast niemand glaubt, dass Muhammad Ali diesen Kampf gewinnen kann.",
  "Die Glocke ertönt. Foreman schlägt immer wieder zu.",
  "Doch Ali hat einen Plan. Er lehnt sich gegen die Seile, schützt sich und lässt Foreman seine Kraft verbrauchen.",
  "Runde für Runde wird Foreman langsamer.",
  "Dann kommt die achte Runde. Ali greift an.",
  "Foreman fällt. Der Ringrichter zählt.",
  "Und in dieser Nacht beweist Muhammad Ali der Welt, warum er sich The Greatest nennt.",
];
// einmal am Anfang lesen, weil die Datei unterwegs überschrieben wird
const OLD = JSON.parse(readFileSync("src/kinshasa/segments.json", "utf8"));
const segments = [];
for (const [i, text] of TEXTS.entries()) {
  const base = `public/kinshasa/${String(i).padStart(2, "0")}`;
  let data;
  try {
    // Unveränderte Zeilen kosten keine neuen Credits
    const old = OLD.find((o) => o?.text === text && OLD.indexOf(o) === i) ?? {};
    if (old.text === text) {
      segments.push(old);
      continue;
    }
  } catch {
    /* noch nichts erzeugt */
  }
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: {
        "xi-api-key": process.env.ELEVENLABS_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_v3",
        language_code: "de",
      }),
    },
  );
  if (!res.ok) throw new Error(`${i}: ${res.status} ${await res.text()}`);
  data = await res.json();
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-i",
      "pipe:0",
      "-af",
      "loudnorm=I=-15:TP=-2",
      "-ar",
      "44100",
      "-b:a",
      "160k",
      `${base}.mp3`,
    ],
    { input: Buffer.from(data.audio_base64, "base64") },
  );
  const words = [];
  let word = null;
  data.alignment.characters.forEach((c, j) => {
    if (/^\s*$/.test(c)) {
      word = null;
      return;
    }
    if (!word)
      words.push(
        (word = {
          text: "",
          start: data.alignment.character_start_times_seconds[j],
          end: 0,
        }),
      );
    word.text += c;
    word.end = data.alignment.character_end_times_seconds[j];
  });
  segments.push({ text, words });
  writeFileSync("src/kinshasa/segments.json", JSON.stringify(segments, null, 1));
}
writeFileSync("src/kinshasa/segments.json", JSON.stringify(segments, null, 1));
for (const s of segments)
  console.log(
    s.words.map((w) => `${w.text}@${w.start.toFixed(1)}`).join(" "),
    "|",
    s.words.at(-1).end.toFixed(2),
  );
