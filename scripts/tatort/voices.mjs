// Erzeugt die Sprechtexte für das Video "Tatort Deutschland" samt Wortzeiten.
// Aufruf: node --env-file=.env scripts/tatort/voices.mjs   (braucht ffmpeg)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const VOICE = process.env.ELEVENLABS_VOICE_ID || "nPczCjzI2devNBz1zQrb";
const TEXTS = [
  "Sechs Täter aus Deutschland. Sechs Fälle, die das ganze Land erschüttert haben. Und der letzte ist erst ein paar Jahre her.",
  "Fall eins: Ernst August Wagner. Lehrer, 39 Jahre alt, vier Kinder. Jahrelang glaubt er, ein ganzes Dorf würde ihn verspotten. Heimlich plant er seine Rache.",
  "Am 4. September 1913 tötet er in Degerloch seine Frau und seine Kinder. Dann fährt er nach Mühlhausen an der Enz. Nachts legt er Feuer. Und dann schießt er. Neun weitere Menschen sterben.",
  "Bewohner überwältigen ihn. Doch verurteilt wird er nie: Gutachter erklären ihn für geisteskrank. Er kommt in die Heilanstalt Winnental. Dort stirbt er 1938, nach rund 24 Jahren.",
  "Fall zwei: Fritz Haarmann aus Hannover. Nach außen ein einfacher Händler. Sogar die Polizei nutzt ihn als Spitzel. Das macht ihn lange unverdächtig.",
  "Am Hauptbahnhof spricht er Jungen und junge Männer an und lockt sie in seine Wohnung. Ihre Kleidung verkauft er weiter. Im Mai 1924 finden Kinder am Fluss Leine einen Schädel.",
  "Das Urteil: 24 Morde. Am 15. April 1925 wird er mit dem Fallbeil hingerichtet, mit 45 Jahren. Sein Kopf lag danach fast 90 Jahre in der Göttinger Rechtsmedizin. Erst 2014 wurde er eingeäschert.",
  "Fall drei: Peter Kürten. Eines von 13 Kindern, aufgewachsen in Armut und Gewalt. Viele Jahre seines Lebens sitzt er im Gefängnis.",
  "1929 versetzt er Düsseldorf in Panik. Die Presse nennt ihn den Vampir von Düsseldorf. Und zu Hause? Da ahnt seine eigene Frau nichts.",
  "Im Mai 1930 gesteht er ihr alles. Sie geht zur Polizei. An einer Kirche wird er festgenommen. Neun Morde, neunmal die Todesstrafe. Am 2. Juli 1931 wird er in Köln hingerichtet, mit 48 Jahren.",
  "Fall vier: Berlin, 1948. Die Stadt liegt in Trümmern. Werner Gladow ist erst 17 und will sein wie Al Capone. Er gründet eine Bande.",
  "Sie überfallen Geschäfte und Banken, mitten in der geteilten Stadt. Und sie schießen. Es gibt Tote.",
  "1949 stellt ihn die Polizei in der Wohnung seiner Eltern. Es kommt zum Feuergefecht, dann ist es vorbei. 1950 stirbt Gladow unter dem Fallbeil. Er war gerade mal 19.",
  "Fall fünf: Fritz Honka, Hamburg. Nachtwächter und schwerer Trinker. Seine Opfer trifft er in Kneipen auf St. Pauli, auch im Goldenen Handschuh.",
  "Zwischen 1970 und 1975 tötet er vier Frauen. Sie leben am Rand der Gesellschaft. Kaum jemand sucht nach ihnen.",
  "Im Juli 1975 brennt es in seinem Haus. Feuerwehrleute finden unter dem Dach die Toten. Das Urteil: 15 Jahre und Psychiatrie, weil er vermindert schuldfähig war. 1993 kommt er frei, lebt unter neuem Namen im Altenheim. 1998 stirbt er.",
  "Fall sechs: Niels Högel, Krankenpfleger in Oldenburg und Delmenhorst. Er spritzt Patienten heimlich Herzmedikamente, bis ihr Herz versagt. Dann belebt er sie wieder, um als Held dazustehen.",
  "2005 wird er auf frischer Tat ertappt. Doch erst Jahre später kommt alles raus. Ermittler lassen rund 130 Tote exhumieren.",
  "2019 das Urteil: 85 Morde. Lebenslange Haft. 2026 entscheidet ein Gericht: mindestens 28 Jahre muss er sitzen.",
  "Hinter jeder Zahl steht ein Mensch und eine Familie. Die Opfer dürfen wir nie vergessen. Welchen Fall kanntest du noch nicht? Schreib es in die Kommentare.",
];
// einmal am Anfang lesen, weil die Datei unterwegs überschrieben wird
const OLD = JSON.parse(readFileSync("src/tatort/segments.json", "utf8"));
const segments = [];
for (const [i, text] of TEXTS.entries()) {
  const base = `public/tatort/${String(i).padStart(2, "0")}`;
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
  writeFileSync("src/tatort/segments.json", JSON.stringify(segments, null, 1));
}
writeFileSync("src/tatort/segments.json", JSON.stringify(segments, null, 1));
for (const s of segments)
  console.log(
    s.words.map((w) => `${w.text}@${w.start.toFixed(1)}`).join(" "),
    "|",
    s.words.at(-1).end.toFixed(2),
  );
