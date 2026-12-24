// Erzeugt schwer synthetisierbare Geräusche über ElevenLabs. Vorhandene Dateien werden übersprungen.
// Aufruf: ELEVENLABS_API_KEY=... node scripts/tatort/geraeusche.mjs
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
const DIR = new URL("../../public/tatort/fx/", import.meta.url).pathname;
mkdirSync(DIR, { recursive: true });
const LIST = [
  ["zellentuer", 2.5, "Heavy steel prison cell door slamming shut with metal lock, large echoing corridor"],
  ["handschellen", 1, "Handcuffs clicking shut, close-up, metal ratchet"],
  ["schritte", 3, "Slow heavy boots footsteps walking in an empty concrete corridor, reverb"],
  ["funk", 3, "Police radio chatter, muffled unintelligible voices with static and beeps"],
  ["fluestern", 3, "Eerie unintelligible ghostly whispers, horror, reverb"],
  ["atmen", 3, "Heavy nervous breathing of a man in the dark, close-up"],
  ["donner", 3, "Distant rolling thunder, dark storm"],
  ["tuer", 2, "Old wooden door creaking open slowly"],
  ["tresor", 2.5, "Bank vault door unlocking and opening, heavy metal mechanism"],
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
