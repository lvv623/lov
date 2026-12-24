// Erzeugt die Sprechtexte für den Stil "black-red" samt Wortzeiten.
// Aufruf: node --env-file=.env scripts/blackred/voices.mjs   (braucht ffmpeg)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const VOICE = process.env.ELEVENLABS_VOICE_ID || "nPczCjzI2devNBz1zQrb";
const TEXTS = [
  "Warum lässt du jemanden nicht los, der dich verletzt?",
  "Eins. Mal Nähe, mal Kälte. Genau dieses Unvorhersehbare lässt dich weiter hoffen.",
  "Zwei. Zurückweisung kann ähnliche Hirnregionen aktivieren wie körperlicher Schmerz.",
  "Drei. Erst die Verletzung, dann die Versöhnung. Dieser Kreislauf kann euch aneinander ketten.",
  "Vier. Dopamin. Schon das Warten auf Zuneigung kann dein Belohnungssystem aktivieren.",
  "Fünf. Love Bombing. Zu viel. Zu früh. Zu perfekt. Das kann Manipulation sein.",
  "Sechs. Gaslighting. Bis du deiner eigenen Wahrnehmung nicht mehr traust.",
  "Sieben. Verlustangst. Um jemanden zu halten, gibst du deine Grenzen auf.",
  "Acht. Dauerstress. Dein Schlaf leidet. Deine Konzentration. Dein Körper.",
  "Neun. Kognitive Dissonanz. Du entschuldigst, was dich verletzt, um das schöne Bild zu retten.",
  "Zehn. Emotionale Abhängigkeit. Dein Glück hängt am Verhalten eines anderen.",
  "Das ist keine Schwäche. Das ist Psychologie. Und du kannst dich daraus lösen.",
];
const segments = [];
for (const [i, text] of TEXTS.entries()) {
  const base = `public/blackred/${String(i).padStart(2, "0")}`;
  let data;
  try {
    // Unveränderte Zeilen kosten keine neuen Credits
    const old = JSON.parse(readFileSync("src/blackred/segments.json", "utf8"))[i];
    if (old.text === text) { segments.push(old); continue; }
  } catch { /* noch nichts erzeugt */ }
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_v3", language_code: "de" }),
  });
  if (!res.ok) throw new Error(`${i}: ${res.status} ${await res.text()}`);
  data = await res.json();
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", "pipe:0", "-af", "loudnorm=I=-15:TP=-2", "-ar", "44100", "-b:a", "160k", `${base}.mp3`], { input: Buffer.from(data.audio_base64, "base64") });
  const words = [];
  let word = null;
  data.alignment.characters.forEach((c, j) => {
    if (/^\s*$/.test(c)) { word = null; return; }
    if (!word) words.push((word = { text: "", start: data.alignment.character_start_times_seconds[j], end: 0 }));
    word.text += c;
    word.end = data.alignment.character_end_times_seconds[j];
  });
  segments.push({ text, words });
  writeFileSync("src/blackred/segments.json", JSON.stringify(segments, null, 1));
}
writeFileSync("src/blackred/segments.json", JSON.stringify(segments, null, 1));
for (const s of segments) console.log(s.words.map((w) => `${w.text}@${w.start.toFixed(1)}`).join(" "), "|", s.words.at(-1).end.toFixed(2));
