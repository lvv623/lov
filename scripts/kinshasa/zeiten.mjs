// Schreibt alle Zeitpunkte aus dem Drehbuch (Treffer, Schnitte, Glocke …) für den Ton
import { build } from "esbuild";
import { writeFileSync } from "node:fs";
const here = new URL(".", import.meta.url).pathname;
const r = await build({ entryPoints: [here + "../../src/kinshasa/ablauf.ts"], bundle: true, format: "esm", write: false });
const m = await import("data:text/javascript;base64," + Buffer.from(r.outputFiles[0].text).toString("base64"));
writeFileSync(here + "zeiten.json", JSON.stringify({ hits: m.HITS, shots: m.SHOTS.map((s) => ({ id: s.id, a: s.a, b: s.b })), voices: m.STARTS, bell: m.BELL, count: m.COUNT, lights: m.LIGHTS, fall: m.FALL, greatest: m.GREATEST, length: m.LENGTH }, null, 1));
console.log(m.HITS.map((h) => `${h.shot} ${h.t} ${h.hand} ${h.goal}`).join("\n"), "\nSturz", m.FALL);
