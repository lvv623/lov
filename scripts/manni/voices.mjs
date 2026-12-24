// Erzeugt pro Dialogzeile eine MP3 in public/manni/ und die Längen in src/manni/lines.json.
// Aufruf: node --env-file=.env scripts/manni/voices.mjs   (braucht ffmpeg)
import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";

const VOICES = {
  n: "N2lVS1w4EtoT3dr4eOWO", // Manni als Erzähler
  m: "N2lVS1w4EtoT3dr4eOWO", // Manni
  k: "pFZP5JQG7iQjIQuC4Bku", // Frau Krause
  v: "iP95p4xoKVk53GoZ742B", // Verkäufer
  u: "pqHfZKP75CvOlQylNhV4", // Uwe
};
// [Sprecher, gesprochener Text, Untertitel]
const LINES = [
  ["n", "Montag, bei der Krause. Der Wasserhahn tropft.", "Montag bei der Krause.\nDer Wasserhahn tropft."],
  ["n", "Fehlt bloß eine Dichtung. Neunzehn Cent.", "Fehlt bloß 'ne Dichtung.\n19 Cent."],
  ["k", "[impatient] Wird das heute noch was?", "Wird das heut noch was?"],
  ["m", "[grumbling] Nu. Erst mal 'n Kaffee.", "Nu. Erst ma 'n Gaffee."],
  ["n", "Also ab in den Baumarkt.", "Also ab in'n Baumarkt."],
  ["m", "Eine Dichtung, bitte.", "Eene Dichtung, bitte."],
  ["v", "[bored] Gibt's nur im Tausenderpack.", "Gibt's nur im Tausenderpack."],
  ["m", "[annoyed] Ich brauch aber nur eine.", "Ich brauch aber nur eene."],
  ["v", "[deadpan] Dann brauchen Sie neunhundertneunundneunzig Freunde.", "Dann brauchen Sie\n999 Freunde."],
  ["n", "Blieb nur der Großhandel.", "Blieb nur der Großhandel."],
  ["n", "Geschlossen. Wegen Wasserschaden.", "Geschlossen.\nWegen Wasserschaden."],
  ["m", "[dry] Da fehlt bestimmt 'ne Dichtung.", "Da fehlt bestimmt\n'ne Dichtung."],
  ["m", "Uwe. Ich brauch 'ne Dichtung.", "Uwe. Ich brauch 'ne Dichtung."],
  ["u", "[cheerful] Hab ich nicht. Aber ich hab 'n Eimer!", "Hab'sch nich.\nAber 'n Eimer!"],
  ["m", "[confused] Was soll ich denn mit 'nem Eimer?", "Was soll'sch denn mit 'nem Eimer?"],
  ["u", "[proud] Na, drunterstellen!", "Na, drunterstellen!"],
  ["m", "Uwe. Du bist ein Genie.", "Uwe. Du bist 'n Genie."],
  ["u", "[touched] Wirklich?", "Wirklich?"],
  ["m", "[flat] Nee.", "Nee."],
  ["k", "Die Dichtung? Die hab ich Ihnen doch vorhin hingelegt!", "Die Dichtung? Die hab ich\nIhnen doch hingelegt!"],
  ["k", "[smug] Da steht Ihr Kaffee drauf.", "Da steht Ihr Kaffee drauf."],
  ["m", "[sighs] Nu. Dann erst mal 'n Kaffee.", "Nu. Dann erst ma 'n Gaffee."],
];
const out = [];
for (const [i, [who, text, sub]] of LINES.entries()) {
  const id = String(i).padStart(2, "0");
  const file = `public/manni/${id}.mp3`;
  if (!existsSync(file)) {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${VOICES[who]}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json" },
        body: JSON.stringify({ text, model_id: "eleven_v3", language_code: "de" }),
      },
    );
    if (!res.ok) throw new Error(`${id}: ${res.status} ${await res.text()}`);
    const cut = "silenceremove=start_periods=1:start_threshold=-45dB";
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", "pipe:0", "-af", `${cut},areverse,${cut},areverse,loudnorm=I=-16:TP=-2`, "-ar", "44100", "-b:a", "128k", file], { input: Buffer.from(await res.arrayBuffer()) });
  }
  const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]));
  out.push({ who, sub, seconds });
}
writeFileSync("src/manni/lines.json", JSON.stringify(out, null, 2));
console.log(out.map((l, i) => `${i} ${l.who} ${l.seconds.toFixed(2)}`).join("\n"));
