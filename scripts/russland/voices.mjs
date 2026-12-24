// Erzeugt die Sprechtexte für das Video "Russland" samt Wortzeiten.
// Aufruf: node --env-file=.env scripts/russland/voices.mjs   (braucht ffmpeg)
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const VOICE = process.env.ELEVENLABS_VOICE_ID || "nPczCjzI2devNBz1zQrb";
const TEXTS = [
  "Russland. Das größte Land der Erde. Und in seiner Wildnis leben Tiere, die man kaum glauben kann.",
  "17 Millionen Quadratkilometer. Elf Zeitzonen. Wenn ganz im Westen der Tag beginnt, wird es ganz im Osten schon wieder Abend.",
  "Über 140 Millionen Menschen leben hier, aus mehr als 100 Völkern. Die meisten im Westen, rund um Städte wie Moskau.",
  "Die Flagge: Weiß, Blau und Rot. Das Wappen: ein goldener Doppeladler. Und der Präsident: Wladimir Putin. Zum ersten Mal kam er im Jahr 2000 ins Amt.",
  "Aber der Chef im Wald ist er: der Braunbär. Weit über 100.000 streifen durch Russland. Mehr als in jedem anderen Land der Welt.",
  "Auf der Halbinsel Kamtschatka leben sie zwischen rund 30 aktiven Vulkanen. Jedes Jahr ziehen dort bis zu 1,7 Millionen Lachse in den Kurilensee. Ein Festmahl.",
  "Ganz im Osten schleicht der Amurtiger durch den Schnee. Eine der größten Katzen der Welt. Nur noch rund 750 leben hier in Freiheit.",
  "Und es geht noch seltener: Vom Amurleoparden gibt es weltweit nur etwa 130 in freier Wildbahn.",
  "Sibirien. Im Dorf Oimjakon wurden fast minus 68 Grad gemessen. Automotoren laufen dort im Winter Tag und Nacht durch.",
  "Den Wolf stört das nicht. Im Rudel jagt er kilometerweit durch den Schnee.",
  "Und der Husky? Den haben die Tschuktschen gezüchtet, ein Volk im äußersten Nordosten Sibiriens. Als Schlittenhund für endlose Strecken.",
  "Ganz oben im Norden ziehen die Nenzen mit ihren Rentieren durch die Tundra. Hunderte Kilometer, jedes Jahr. Ihr Zuhause nehmen sie einfach mit.",
  "Der Baikalsee. Über 1600 Meter tief, der tiefste See der Erde. Hier schwimmt die Baikalrobbe. Die einzige Robbenart, die nur im Süßwasser lebt.",
  "Auf der Wrangelinsel bringen Eisbären ihre Jungen zur Welt. Und genau hier lebten die letzten Mammuts. Bis vor 4000 Jahren. Da standen die Pyramiden schon.",
  "Und mitten in Moskau? Da fahren Straßenhunde mit der U-Bahn. Kein Witz!",
  "Bär, Tiger, Robbe oder Mammut: Welches Tier hat dich am meisten überrascht? Schreib es in die Kommentare.",
];
// einmal am Anfang lesen, weil die Datei unterwegs überschrieben wird
const OLD = JSON.parse(readFileSync("src/russland/segments.json", "utf8"));
const segments = [];
for (const [i, text] of TEXTS.entries()) {
  const base = `public/russland/${String(i).padStart(2, "0")}`;
  let data;
  try {
    // Unveränderte Zeilen kosten keine neuen Credits
    const old = OLD[i];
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
  writeFileSync(
    "src/russland/segments.json",
    JSON.stringify(segments, null, 1),
  );
}
writeFileSync("src/russland/segments.json", JSON.stringify(segments, null, 1));
for (const s of segments)
  console.log(
    s.words.map((w) => `${w.text}@${w.start.toFixed(1)}`).join(" "),
    "|",
    s.words.at(-1).end.toFixed(2),
  );
