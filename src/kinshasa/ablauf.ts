// Drehbuch: Schnitte, Zeitlupen, Angriffe und Stimmen. Bild UND Ton lesen ihre Zeiten von hier.
import moves from "./bewegung.json";
import segments from "./segments.json";
import type { ClipName } from "./figur";

export const FPS = 60;
export const STARTS = [1.5, 4.9, 14.6, 21.8, 32.2, 40.3, 50.6, 58];
export const VOICES = STARTS.map((from, i) => ({
  from,
  words: segments[i].words,
}));
export const LENGTH = 66;
export const BELL = [15.15, 15.55, 15.95];
export const COUNT = Array.from({ length: 10 }, (_, i) => 52.7 + i * 0.57);
export const LIGHTS = [0.5, 1.4, 2.3];

export type Side = "A" | "F";
export type Goal = "guard" | "face" | "body";
type Attack = {
  by: Side;
  clip: ClipName;
  goals: Goal[];
  from?: number;
  to?: number;
  power?: number;
};
export type Shot = {
  id: string;
  a: number;
  b: number;
  /** Zeitkurve: [Videosekunde, Kampfsekunde]; flach = Zeitlupe */
  w: [number, number][];
  attack?: Attack;
};
export const SHOTS: Shot[] = [
  {
    id: "licht",
    a: 0,
    b: 2.75,
    w: [
      [0, 0],
      [2.75, 1.6],
    ],
  },
  {
    id: "handschuhe",
    a: 2.75,
    b: 4.9,
    w: [
      [2.75, 0.3],
      [4.9, 1.3],
    ],
  },
  {
    id: "flug",
    a: 4.9,
    b: 8.6,
    w: [
      [4.9, 0],
      [8.6, 3],
    ],
  },
  {
    id: "foreman",
    a: 8.6,
    b: 10.75,
    w: [
      [8.6, 0.2],
      [10.75, 1.5],
    ],
  },
  {
    id: "duell",
    a: 10.75,
    b: 12.15,
    w: [
      [10.75, 0.4],
      [12.15, 1.3],
    ],
  },
  {
    id: "ali",
    a: 12.15,
    b: 14.6,
    w: [
      [12.15, 0.4],
      [14.6, 1.9],
    ],
  },
  {
    id: "glocke",
    a: 14.6,
    b: 15.95,
    w: [
      [14.6, 0],
      [15.95, 1.35],
    ],
  },
  {
    id: "schlag1",
    a: 15.95,
    b: 17.65,
    w: [
      [15.95, 0.6],
      [17.65, 2.3],
    ],
    attack: {
      by: "F",
      clip: "wild",
      goals: ["guard", "guard", "face"],
      from: 0,
      to: 2.4,
    },
  },
  {
    id: "ego",
    a: 17.65,
    b: 19.2,
    w: [
      [17.65, 0.98],
      [18.15, 1.36],
      [18.9, 1.86],
      [19.2, 2.15],
    ],
    attack: {
      by: "F",
      clip: "kopf",
      goals: ["guard", "guard", "guard"],
      from: 0,
      to: 2.4,
    },
  },
  {
    id: "koerper",
    a: 19.2,
    b: 20.45,
    w: [
      [19.2, 0.8],
      [20.45, 1.95],
    ],
    attack: {
      by: "F",
      clip: "koerper",
      goals: ["body", "body", "face"],
      from: 0,
      to: 2,
    },
  },
  {
    id: "schulter",
    a: 20.45,
    b: 21.8,
    w: [
      [20.45, 0.5],
      [21.8, 1.8],
    ],
    attack: { by: "F", clip: "schnell", goals: ["guard", "face", "guard"] },
  },
  {
    id: "plan",
    a: 21.8,
    b: 23.6,
    w: [
      [21.8, 0.2],
      [23.6, 1.6],
    ],
  },
  {
    id: "seile",
    a: 23.6,
    b: 25.35,
    w: [
      [23.6, 0.3],
      [25.35, 1.9],
    ],
  },
  {
    id: "deckung",
    a: 25.35,
    b: 27.2,
    w: [
      [25.35, 4.12],
      [25.9, 4.47],
      [27.2, 5.1],
    ],
    attack: {
      by: "F",
      clip: "wild",
      goals: ["guard", "body", "guard"],
      from: 4,
    },
  },
  {
    id: "zeitlupe",
    a: 27.2,
    b: 31.9,
    w: [
      [27.2, 1.1],
      [27.75, 1.385],
      [28.9, 1.47],
      [29.3, 1.585],
      [30.6, 1.69],
      [30.95, 1.785],
      [31.9, 1.9],
    ],
    attack: {
      by: "F",
      clip: "kopf",
      goals: ["guard", "guard", "guard"],
      from: 0,
      to: 2.4,
      power: 1.5,
    },
  },
  {
    id: "muede",
    a: 31.9,
    b: 34.3,
    w: [
      [31.9, 2.9],
      [33.2, 3.25],
      [34.3, 3.62],
    ],
    attack: {
      by: "F",
      clip: "koerper",
      goals: ["guard", "guard"],
      from: 3,
      power: 0.35,
    },
  },
  {
    id: "augen",
    a: 34.3,
    b: 35.9,
    w: [
      [34.3, 0.4],
      [35.9, 1.4],
    ],
  },
  {
    id: "rope",
    a: 35.9,
    b: 40.3,
    w: [
      [35.9, 2.6],
      [37.3, 3.24],
      [38.3, 3.6],
      [40.3, 4.3],
    ],
    attack: {
      by: "F",
      clip: "wild",
      goals: ["guard"],
      from: 2.6,
      to: 4.2,
      power: 0.4,
    },
  },
  {
    id: "runde8",
    a: 40.3,
    b: 41.7,
    w: [
      [40.3, 0],
      [41.7, 1.2],
    ],
  },
  {
    id: "konter",
    a: 41.7,
    b: 43.2,
    w: [
      [41.7, 0.55],
      [42.3, 1.14],
      [43.2, 1.85],
    ],
    attack: { by: "A", clip: "konter", goals: ["face", "face", "face"] },
  },
  {
    id: "kreis1",
    a: 43.2,
    b: 45.3,
    w: [
      [43.2, 1.0],
      [43.8, 1.395],
      [44.3, 1.55],
      [45.3, 2.1],
    ],
    attack: {
      by: "A",
      clip: "kopf",
      goals: ["face", "body", "face"],
      from: 0,
      to: 2.4,
    },
  },
  {
    id: "kreis2",
    a: 45.3,
    b: 47.3,
    w: [
      [45.3, 0.4],
      [45.9, 0.86],
      [46.5, 1.14],
      [47.3, 1.75],
    ],
    attack: { by: "A", clip: "schnell", goals: ["face", "face", "face"] },
  },
  {
    id: "rechte",
    a: 47.3,
    b: 50.25,
    w: [
      [47.3, 0.62],
      [48.05, 1.085],
      [48.6, 1.2],
      [49.15, 1.3],
      [49.75, 1.345],
      [50.25, 1.52],
    ],
    attack: { by: "A", clip: "rechte", goals: ["face", "face"], power: 2.2 },
  },
  {
    id: "fall",
    a: 50.25,
    b: 52.4,
    w: [
      [50.25, 0.15],
      [51.1, 0.65],
      [51.75, 1.35],
      [52.4, 1.9],
    ],
  },
  {
    id: "zaehlen",
    a: 52.4,
    b: 55.4,
    w: [
      [52.4, 0],
      [55.4, 0.9],
    ],
  },
  {
    id: "zaehlen2",
    a: 55.4,
    b: 58,
    w: [
      [55.4, 0.9],
      [58, 2.6],
    ],
  },
  {
    id: "sieg",
    a: 58,
    b: 61.4,
    w: [
      [58, 0],
      [61.4, 2.9],
    ],
  },
  {
    id: "greatest",
    a: 61.4,
    b: 66,
    w: [
      [61.4, 0],
      [66, 3.3],
    ],
  },
];

/** Glatte, nie rückwärts laufende Kurve durch die Stützpunkte */
export const curve = (p: [number, number][], t: number) => {
  const n = p.length;
  if (t <= p[0][0]) return p[0][1];
  if (t >= p[n - 1][0]) return p[n - 1][1];
  let i = 0;
  while (t > p[i + 1][0]) i++;
  const d = (j: number) => (p[j + 1][1] - p[j][1]) / (p[j + 1][0] - p[j][0]),
    m = (j: number) =>
      j === 0
        ? d(0)
        : j === n - 1
          ? d(n - 2)
          : d(j - 1) * d(j) <= 0
            ? 0
            : (2 * d(j - 1) * d(j)) / (d(j - 1) + d(j));
  const h = p[i + 1][0] - p[i][0],
    s = (t - p[i][0]) / h,
    s2 = s * s,
    s3 = s2 * s;
  return (
    (2 * s3 - 3 * s2 + 1) * p[i][1] +
    (s3 - 2 * s2 + s) * h * m(i) +
    (3 * s2 - 2 * s3) * p[i + 1][1] +
    (s3 - s2) * h * m(i + 1)
  );
};
export const shotAt = (t: number) => SHOTS.findLast((s) => s.a <= t + 1e-6)!;

export type Hit = {
  shot: string;
  w: number;
  t: number;
  hand: "L" | "R";
  goal: Goal;
  by: Side;
  power: number;
};
export const HITS: Hit[] = SHOTS.flatMap((s) => {
  const k = s.attack;
  if (!k) return [];
  return (moves.clips[k.clip].hits as [number, "L" | "R", number[]][])
    .filter(([c]) => c >= (k.from ?? 0) && c <= (k.to ?? 99))
    .slice(0, k.goals.length)
    .map(([c, hand], i) => {
      let a = s.a,
        b = s.b;
      for (let q = 0; q < 40; q++) {
        const m = (a + b) / 2;
        if (curve(s.w, m) < c) a = m;
        else b = m;
      }
      return {
        shot: s.id,
        w: c,
        t: +a.toFixed(3),
        hand,
        goal: k.goals[i],
        by: k.by,
        power: (k.power ?? 1) * (k.goals[i] === "guard" ? 0.75 : 1),
      };
    });
});

/** Videozeit, zu der in einem Schnitt die Kampfsekunde w erreicht ist */
export const timeOf = (id: string, w: number) => {
  const s = SHOTS.find((q) => q.id === id)!;
  let a = s.a,
    b = s.b;
  for (let q = 0; q < 40; q++) {
    const m = (a + b) / 2;
    if (curve(s.w, m) < w) a = m;
    else b = m;
  }
  return a;
};
/** Foremans Rücken trifft die Matte */
export const FALL = timeOf("fall", 0.9);
/** „THE GREATEST.“ rastet ein */
export const GREATEST = 62.25;
