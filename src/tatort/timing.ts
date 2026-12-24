import segments from "./segments.json";
export const FPS = 30;
const GAP = 0.45,
  TAIL = 2.8;
export const TIMED = segments.reduce<
  {
    from: number;
    dur: number;
    words: { text: string; start: number; end: number }[];
  }[]
>((all, s, i) => {
  const p = all.at(-1);
  return [
    ...all,
    {
      from: p ? p.from + p.dur : 0,
      dur: s.words.at(-1)!.end + (i === segments.length - 1 ? TAIL : GAP),
      words: s.words,
    },
  ];
}, []);
const last = TIMED.at(-1)!;
export const TOTAL = Math.round((last.from + last.dur) * FPS);
/** Herzschlag: 96 Schläge pro Minute */
export const BEAT = 0.625;
export const beat = (t: number) => Math.exp(-(((t % BEAT) + BEAT) % BEAT) * 6);
