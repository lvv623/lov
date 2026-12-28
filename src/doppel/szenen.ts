/** Szenen der drei Edits: Farben f = Hintergrund dunkel/mittel/hell, Person dunkel/mittel/hell, Schrift dunkel/mittel/hell */
export type Szene = {
  id: string; ab: number; typ: 0 | 1; art: "grob" | "fett" | "schreib" | "serif"; f: string[]; zoom: number; /** Helligkeit und Schwarzpunkt von Hintergrund (h) und Person (p) */ gh: number; gp: number; hs?: number; ps?: number; ein: "mosaik" | "person" | "hart";
  k?: "fassade" | "cds" | "lichter" | "perlen"; spiegel?: boolean; hell?: number; farbe?: string;
  /** Bildmitte links/rechts ab einer Zeit, wenn nicht der Person gefolgt wird */ sicht?: [number, number, number][];
  /** nutzbarer Bereich der Aufnahme (ohne Logo) */ rand?: [number, number]; /** Kopf über der Bildmitte, Person neben der Bildmitte */ tief?: number; links?: number;
};
const S = "#000000";
const ORANGE = ["#2b1206", "#d9791f", "#ffe0ad", "#0d0f14", "#6f665f", "#fff1e2", "#03105e", "#0a46e6", "#2f8dff"];
const GRUEN = ["#1c1003", "#9a6a17", "#ffe48f", "#07090d", "#3f4650", "#ffe9cf", "#04382e", "#17c98f", "#5cffef"];
const ROT = ["#4d3a30", "#cfa988", "#fff0dc", "#2a0410", "#d8203f", "#ffb3a6", "#0c0d4a", "#2c35c9", "#5a74ff"];
const frei = (schrift: string): string[] => [S, S, S, "#04041a", "#4335c4", "#e6e6ff", S, schrift, S];
const L: [number, number] = [0.12, 0.89];
export const SZENEN: Record<"eins" | "zwei" | "drei", Szene[]> = {
  eins: [
    { id: "a", ab: -1, typ: 0, art: "grob", ein: "hart", f: ORANGE, zoom: 0.64, gh: 2.2, gp: 4.4, hs: 0.08, ps: 0.06, tief: 0.2 },
    { id: "b", ab: 2.87, typ: 0, art: "grob", ein: "mosaik", spiegel: true, f: GRUEN, zoom: 0.66, gh: 2.2, gp: 4.4, hs: 0.08, ps: 0.06, tief: 0.24 },
    { id: "c", ab: 6.26, typ: 0, art: "fett", ein: "person", f: ROT, zoom: 0.66, gh: 2.2, gp: 3.8, hs: 0.08, ps: 0.075, tief: 0.24 },
    { id: "d", ab: 8.9, typ: 1, art: "schreib", k: "fassade", ein: "person", f: frei("#1f9bff"), zoom: 0.62, gh: 2.2, gp: 5.4, hs: 0.08, ps: 0.05, links: 0.16 },
    { id: "e", ab: 12.24, typ: 0, art: "grob", ein: "mosaik", f: ORANGE, zoom: 0.68, gh: 2.2, gp: 4.4, hs: 0.08, ps: 0.06, tief: 0.24 },
  ],
  zwei: [
    { id: "a", ab: -1, typ: 0, art: "grob", ein: "hart", f: ORANGE, zoom: 0.97, gh: 2.6, gp: 3.6, hs: 0.03, ps: 0.035, rand: L, sicht: [[0, 0.36, 0.42], [0.56, 0.42, 0.66], [1.68, 0.56, 0.56]] },
    { id: "b", ab: 2.18, typ: 0, art: "fett", ein: "person", f: ROT, zoom: 0.9, gh: 2.6, gp: 3.6, hs: 0.03, ps: 0.035, rand: L, sicht: [[0, 0.56, 0.56]] },
    { id: "c", ab: 4.93, typ: 0, art: "grob", ein: "mosaik", spiegel: true, f: GRUEN, zoom: 0.95, gh: 2.6, gp: 3.6, hs: 0.03, ps: 0.035, rand: L, sicht: [[0, 0.56, 0.56], [5.63, 0.5, 0.5]] },
    { id: "d", ab: 7.38, typ: 1, art: "serif", k: "lichter", ein: "person", f: frei("#ffc51f"), zoom: 0.86, gh: 2.6, gp: 5.2, hs: 0.03, ps: 0.034, links: 0.08, farbe: "#ffffff" },
    { id: "e", ab: 8.85, typ: 0, art: "fett", ein: "hart", f: ORANGE.slice(0, 6).concat(["#0c0d4a", "#2c35c9", "#5a74ff"]), zoom: 0.96, gh: 2.6, gp: 3.6, hs: 0.03, ps: 0.035, rand: L, sicht: [[0, 0.4, 0.68]] },
    { id: "f", ab: 10.08, typ: 1, art: "schreib", k: "fassade", ein: "mosaik", f: frei("#1f9bff"), zoom: 0.92, gh: 2.6, gp: 5.2, hs: 0.03, ps: 0.034, links: 0.08 },
    { id: "g", ab: 12.12, typ: 0, art: "fett", ein: "person", f: ROT, zoom: 0.95, gh: 2.6, gp: 3.6, hs: 0.03, ps: 0.035, rand: L, sicht: [[0, 0.55, 0.55], [13.56, 0.52, 0.52], [14.35, 0.36, 0.72]] },
    { id: "h", ab: 15.22, typ: 0, art: "grob", ein: "mosaik", f: GRUEN, zoom: 0.95, gh: 2.6, gp: 3.6, hs: 0.03, ps: 0.035, rand: L, sicht: [[0, 0.52, 0.52], [16.15, 0.45, 0.6], [16.81, 0.4, 0.62]] },
  ],
  drei: [
    { id: "a", ab: -1, typ: 0, art: "grob", ein: "hart", f: ORANGE, zoom: 0.97, gh: 3.6, gp: 5.2, hs: 0.04, ps: 0.058, rand: L },
    { id: "b", ab: 2.62, typ: 0, art: "fett", ein: "person", f: ROT, zoom: 0.95, gh: 3.6, gp: 5.2, hs: 0.04, ps: 0.058, rand: L },
    { id: "c", ab: 4.68, typ: 0, art: "grob", ein: "mosaik", spiegel: true, f: GRUEN, zoom: 0.96, gh: 3.6, gp: 5.2, hs: 0.04, ps: 0.058, rand: L },
    { id: "d", ab: 9.25, typ: 1, art: "schreib", k: "lichter", ein: "person", f: frei("#1f9bff"), zoom: 0.96, gh: 3.6, gp: 5.2, hs: 0.04, ps: 0.058, links: 0.12, tief: 0.13 },
    { id: "e", ab: 13.42, typ: 0, art: "fett", ein: "mosaik", f: ROT, zoom: 0.95, gh: 3.6, gp: 5.2, hs: 0.04, ps: 0.058, rand: L },
    { id: "f", ab: 17.92, typ: 1, art: "serif", k: "perlen", ein: "person", f: frei("#ffffff").map((x, i) => (i === 7 ? "#4a0d1c" : x)), zoom: 0.96, gh: 3.6, gp: 5.2, hs: 0.04, ps: 0.058, links: 0.12, tief: 0.13, farbe: "#5a1020" },
    { id: "g", ab: 22.28, typ: 0, art: "grob", ein: "mosaik", spiegel: true, f: ORANGE, zoom: 0.97, gh: 3.6, gp: 5.2, hs: 0.04, ps: 0.058, rand: L },
  ],
};
