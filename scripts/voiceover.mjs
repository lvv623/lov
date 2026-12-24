// Erzeugt aus einer Textdatei Voiceover (MP3) und Untertitel (JSON) in public/.
// Aufruf: npm run voiceover -- mein-text.txt
import { readFile, writeFile } from "node:fs/promises";
import { basename, extname } from "node:path";

const file = process.argv[2];
if (!file) {
  console.error("Aufruf: npm run voiceover -- mein-text.txt");
  process.exit(1);
}

const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) {
  console.error("ELEVENLABS_API_KEY fehlt. Siehe .env.example");
  process.exit(1);
}
const voiceId = process.env.ELEVENLABS_VOICE_ID || "JBFqnCBsd6RMkjVDRZzb";

const text = (await readFile(file, "utf8")).trim();
const res = await fetch(
  `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`,
  {
    method: "POST",
    headers: { "xi-api-key": apiKey, "content-type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
  },
);
if (!res.ok) {
  console.error(`ElevenLabs-Fehler ${res.status}: ${await res.text()}`);
  process.exit(1);
}
const { audio_base64, alignment } = await res.json();

// Zeitstempel pro Zeichen zu Wörtern zusammenfassen
const captions = [];
let word = null;
alignment.characters.forEach((char, i) => {
  if (/^\s*$/.test(char)) {
    word = null;
    return;
  }
  if (!word) {
    word = {
      text: " ",
      startMs: Math.round(alignment.character_start_times_seconds[i] * 1000),
      endMs: 0,
      timestampMs: null,
      confidence: null,
    };
    captions.push(word);
  }
  word.text += char;
  word.endMs = Math.round(alignment.character_end_times_seconds[i] * 1000);
});

const name = basename(file, extname(file));
await writeFile(`public/${name}.mp3`, Buffer.from(audio_base64, "base64"));
await writeFile(`public/${name}.json`, JSON.stringify(captions, null, 2));

const seconds = (captions.at(-1)?.endMs ?? 0) / 1000;
console.log(`public/${name}.mp3 und public/${name}.json erstellt.`);
console.log(`Länge: ${seconds.toFixed(1)} s. Die Szenen sollten zusammen mindestens so lang sein.`);
