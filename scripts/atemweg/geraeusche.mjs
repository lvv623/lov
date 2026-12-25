// Erzeugt schwer synthetisierbare Geräusche über ElevenLabs. Vorhandene Dateien werden übersprungen.
// Aufruf: ELEVENLABS_API_KEY=... node scripts/atemweg/geraeusche.mjs
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
const DIR = new URL("../../public/atemweg/fx/", import.meta.url).pathname;
mkdirSync(DIR, { recursive: true });
const LIST = [
  ["zug", 2, "Close-up: a person inhales deeply from a hand-rolled cigarette, soft paper crackle of burning ember, intimate, dry"],
  ["ausatmen", 2, "Close-up slow heavy exhale of smoke through the mouth, breathy, intimate, dry"],
  ["schuss", 2.5, "Single powerful pistol gunshot outdoors at night with long city echo tail, cinematic"],
  ["glas", 1.5, "Car windshield glass cracking from sharp impacts, crisp crackle, close-up"],
  ["huelse", 1.5, "Brass bullet shell casing dropping and bouncing on concrete floor, close-up"],
  ["reifen", 2, "Sports car tires screeching to a hard stop on wet asphalt, engine rev, close-up"],
  ["stein", 2, "Massive concrete block slamming onto asphalt, heavy deep impact with debris and dust"],
  ["kratzen", 2, "Sharp nail scratching tally marks into a concrete wall, fast repeated strokes, close-up"],
  ["spray", 1.5, "Graffiti spray can spraying in quick strokes, close-up hiss"],
  ["geld", 2, "Money counting machine rapidly counting banknotes, fast paper flutter"],
  ["buendel", 1, "Stack of banknotes thrown on hard floor, short heavy paper thud"],
  ["kette", 1.5, "Heavy metal chain snapping and breaking, links scattering on floor"],
  ["herz", 2, "Deep slow human heartbeat, two beats, cinematic, very low"],
  ["sirene", 4, "Distant police siren in a rainy city at night, muffled"],
  ["regen", 8, "Steady rain on asphalt in the city at night, no thunder"],
  ["donner", 2.5, "Sharp close lightning crack followed by rolling thunder"],
  ["zerbrechen", 1.8, "Large glass object shattering into many pieces, powerful, cinematic"],
];
for (const [name, sec, text] of LIST) {
  const file = `${DIR}${name}.mp3`;
  if (existsSync(file)) continue;
  const res = await fetch("https://api.elevenlabs.io/v1/sound-generation", {
    method: "POST",
    headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ text, duration_seconds: sec, prompt_influence: 0.5 }),
  });
  if (!res.ok) {
    console.error(name, res.status, (await res.text()).slice(0, 300));
    process.exit(1);
  }
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  console.log(name, "Zeichen:", res.headers.get("character-cost"));
}
