import beats from "./beats.json";
import segments from "./segments.json";

export const FPS = 30;
const GAP = 0.55;
/** Startzeit, Sprechdauer und Wörter jeder Szene in Sekunden */
export const TIMED = segments.reduce<
  {
    from: number;
    dur: number;
    words: { text: string; start: number; end: number }[];
  }[]
>((all, s, i) => {
  const prev = all.at(-1);
  const from = prev ? prev.from + prev.dur : 0;
  const tail = i === segments.length - 1 ? 3.6 : GAP;
  return [...all, { from, dur: s.words.at(-1)!.end + tail, words: s.words }];
}, []);
const last = TIMED.at(-1)!;
export const TOTAL = Math.round((last.from + last.dur) * FPS);

/** Herzschlag 0..1, wird im Lauf des Videos schneller (Adrenalin) */
export const pulse = (t: number) => {
  const b = beats.findLast((x) => x <= t);
  if (b === undefined) return 0;
  const d = t - b;
  return Math.exp(-d * 11) + (d > 0.16 ? 0.55 * Math.exp(-(d - 0.16) * 11) : 0);
};
export const beatsIn = (a: number, b: number) =>
  beats.filter((x) => x >= a && x <= b);
