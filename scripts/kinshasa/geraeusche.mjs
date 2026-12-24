// Erzeugt schwer synthetisierbare Geräusche über ElevenLabs. Vorhandene Dateien werden übersprungen.
// Aufruf: ELEVENLABS_API_KEY=... node scripts/kinshasa/geraeusche.mjs
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
const DIR = new URL("../../public/kinshasa/fx/", import.meta.url).pathname;
mkdirSync(DIR, { recursive: true });
const LIST = [
  ["jubel", 6, "Huge stadium crowd roaring and cheering wildly, boxing match, 60000 people, continuous"],
  ["menge", 6, "Large outdoor stadium crowd ambience, excited murmur and distant chanting, night, continuous loop"],
  ["sprechchor", 5, "Large African stadium crowd chanting rhythmically two syllables together, clapping, no music"],
  ["glocke", 2.5, "Vintage boxing ring bell struck three times quickly, clean"],
  ["treffer", 1, "Single heavy boxing glove punch impact on body, thick leather thud, close-up"],
  ["seile", 1.5, "Boxing ring ropes stretching and creaking under weight"],
  ["fall", 1.5, "Heavy body falling onto boxing ring canvas floor, deep hollow wooden thud"],
];
for (const [name, sec, text] of LIST) {
  const file = `${DIR}${name}.mp3`;
  if (existsSync(file)) continue;
  const res = await fetch("https://api.elevenlabs.io/v1/sound-generation", {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ text, duration_seconds: sec, prompt_influence: 0.5 }),
  });
  if (!res.ok) { console.error(name, res.status, (await res.text()).slice(0, 300)); process.exit(1); }
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  console.log(name, "Zeichen:", res.headers.get("character-cost"));
}
