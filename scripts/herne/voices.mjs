// Erzeugt die Sprechtexte für das Video "Herne" samt Wortzeiten.
// Aufruf: node --env-file=.env scripts/herne/voices.mjs   (braucht ffmpeg)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const VOICE = process.env.ELEVENLABS_VOICE_ID || "nPczCjzI2devNBz1zQrb";
const TEXTS = [
  "Herne. Eine der kleinsten Großstädte Deutschlands. Aber ihre Akte ist verdammt dunkel.",
  "1878. Eine Mordserie erschüttert die Region. Zwei der Opfer sterben hier, in der Herner Mark.",
  "1882 wird ein Mann dafür hingerichtet. Doch das Morden geht weiter. Ganz aufgeklärt wurde die Serie nie.",
  "1921. Zeche Mont Cenis. Explosion unter Tage. 85 Bergleute sterben. Das schwerste Grubenunglück der Stadt.",
  "1938 wird die Synagoge zerstört. Rund 400 jüdische Menschen aus Herne und Wanne-Eickel werden Opfer der Shoah.",
  "1979. Der Ölkönig von Wanne taucht unter. Hunderte Millionen Mark Steuern fehlen.",
  "Sogar Aktenzeichen XY sucht ihn. 1980 wird er gefasst. Später bekommt er zwölf Jahre für Steuerhinterziehung.",
  "2001. Ein Mann liegt erstochen in seinem Wohncontainer. Das Motiv der Täter? Sie wollten es einfach mal machen.",
  "März 2017. Ein neunjähriger Junge wird ermordet. Der Täter: sein Nachbar, 19 Jahre alt. Fotos der Tat landen im Internet.",
  "Drei Tage Fahndung. Über 1400 Hinweise. Dann geht er in einen Imbiss und sagt: Ich bin der Gesuchte.",
  "Auch einen Bekannten hatte er getötet. Das Urteil: lebenslang.",
  "Aber Herne ist mehr als das. Zur Cranger Kirmes kommen rund vier Millionen Menschen. Welchen Fall kanntest du schon?"
];
const segments = [];
for (const [i, text] of TEXTS.entries()) {
  const base = `public/herne/${String(i).padStart(2, "0")}`;
  let data;
  try {
    // Unveränderte Zeilen kosten keine neuen Credits
    const old = JSON.parse(readFileSync("src/herne/segments.json", "utf8"))[i];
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
  writeFileSync("src/herne/segments.json", JSON.stringify(segments, null, 1));
}
writeFileSync("src/herne/segments.json", JSON.stringify(segments, null, 1));
for (const s of segments) console.log(s.words.map((w) => `${w.text}@${w.start.toFixed(1)}`).join(" "), "|", s.words.at(-1).end.toFixed(2));
