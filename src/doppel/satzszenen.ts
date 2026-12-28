/** Szenen der Satz-Edits: je Satz eine Einstellung im Doppelbild-Stil (typ 0) oder mit freigestellter Person (typ 1). Farben wie in szenen.ts */
import type { Art } from "./kamera";
const S = "#000000";
const ORANGE = ["#2b1206", "#d9791f", "#ffe0ad", "#0d0f14", "#6f665f", "#fff1e2", "#03105e", "#0a46e6", "#2f8dff"];
const GRUEN = ["#1c1003", "#9a6a17", "#ffe48f", "#07090d", "#3f4650", "#ffe9cf", "#04382e", "#17c98f", "#5cffef"];
const ROT = ["#4d3a30", "#cfa988", "#fff0dc", "#2a0410", "#d8203f", "#ffb3a6", "#0c0d4a", "#2c35c9", "#5a74ff"];
const LILA = ["#160a33", "#7a4fd6", "#f1dcff", "#0a0812", "#5c5370", "#fff0f4", "#4a2a02", "#f0a51c", "#ffe27a"];
const frei = (schrift: string): string[] => [S, S, S, "#04041a", "#4335c4", "#e6e6ff", S, schrift, S];
export type Bild = {
  typ: 0 | 1; art: Art; f: string[]; k?: "lichter" | "fassade" | "perlen" | "tarn"; ein: "mosaik" | "hart" | "blitz" | "wisch" | "wischl"; spiegel?: boolean; hell?: number; farbe?: string;
  /** Ausschnitt ab einer Zeit: Zoom der beiden Hälften und feste Mitte links/rechts (x, x, y); ohne Mitte folgt das Bild der Person (Mitte weit außerhalb = noch niemand da) */ sicht: [number, number, ([number, number, number] | undefined)?][];
  polizei?: number;
};
export const BILDER: Record<"fuenf" | "sechs", Bild[]> = {
  fuenf: [
    { typ: 0, art: "fett", f: ORANGE, ein: "hart", sicht: [[0, 0.9, [0.45, 0.6, 0.5]], [0.38, 0.74], [2.1, 0.8, [0.37, 0.63, 0.55]]] },
    { typ: 0, art: "fett", f: ROT, ein: "mosaik", sicht: [[2.1, 0.8, [0.37, 0.63, 0.55]], [3.42, 0.95], [4.67, 0.98, [0.36, 0.64, 0.5]]] },
    { typ: 1, art: "schreib", f: frei("#ff3d4f"), k: "lichter", ein: "blitz", farbe: "#ffd36b", sicht: [[0, 1, [-3, 0, 0.5]], [5.94, 1]] },
    { typ: 0, art: "fett", f: GRUEN, ein: "mosaik", spiegel: true, sicht: [[0, 0.95], [8.14, 0.9, [0.46, 0.78, 0.5]]] },
    { typ: 0, art: "fett", f: ORANGE, ein: "wisch", sicht: [[0, 0.86, [0.45, 0.78, 0.46]], [11.75, 0.95]] },
    { typ: 0, art: "fett", f: ROT, ein: "mosaik", sicht: [[0, 0.95], [13.54, 0.8, [0.37, 0.66, 0.55]], [14.46, 0.9, [0.3, 0.62, 0.55]]] },
    { typ: 0, art: "fett", f: LILA, ein: "wischl", sicht: [[0, 0.9, [0.3, 0.62, 0.55]], [16.46, 0.74, [0.42, 0.72, 0.6]]] },
    { typ: 0, art: "fett", f: GRUEN, ein: "blitz", spiegel: true, sicht: [[0, 0.66, [0.4, 0.7, 0.55]], [19.54, 0.95]] },
    { typ: 1, art: "serif", f: frei("#ffc51f"), k: "fassade", ein: "hart", farbe: "#ffffff", sicht: [[0, 1.0]] },
    { typ: 0, art: "fett", f: ORANGE, ein: "mosaik", sicht: [[0, 0.95], [23.38, 0.98, [0.4, 0.62, 0.45]], [23.86, 0.98, [0.3, 0.66, 0.5]], [24.5, 0.98, [0.32, 0.68, 0.5]]] },
    { typ: 0, art: "fett", f: ROT, ein: "wisch", sicht: [[0, 0.98, [0.32, 0.68, 0.5]], [25.58, 0.96, [0.4, 0.55, 0.5]], [26.86, 0.98, [0.4, 0.66, 0.6]]] },
    { typ: 0, art: "fett", f: GRUEN, ein: "blitz", polizei: 0.75, sicht: [[0, 0.98, [0.4, 0.6, 0.55]], [29.1, 0.95, [0.4, 0.62, 0.5]]] },
    { typ: 1, art: "schreib", f: frei("#1f9bff"), k: "perlen", ein: "mosaik", farbe: "#ffffff", sicht: [[0, 1.0]] },
    { typ: 0, art: "fett", f: LILA, ein: "mosaik", sicht: [[0, 0.98, [0.28, 0.68, 0.52]], [33.8, 0.98, [0.5, 0.5, 0.5]]] },
    { typ: 0, art: "fett", f: GRUEN, ein: "wischl", spiegel: true, sicht: [[0, 0.92], [37.15, 0.98, [0.4, 0.42, 0.45]], [37.5, 0.98, [0.4, 0.45, 0.45]], [37.78, 0.96, [0.35, 0.6, 0.5]]] },
    { typ: 0, art: "fett", f: ORANGE, ein: "blitz", sicht: [[0, 0.96, [0.35, 0.6, 0.5]], [39.02, 0.8]] },
  ],
  sechs: [
    { typ: 0, art: "fett", f: ORANGE, ein: "hart", sicht: [[0, 0.8, [0.34, 0.6, 0.6]], [0.43, 0.8, [0.5, 0.54, 0.6]]] },
    { typ: 0, art: "fett", f: ROT, ein: "mosaik", sicht: [[0, 0.92, [0.3, 0.5, 0.5]], [2.6, 0.92, [0.3, 0.7, 0.5]]] },
    { typ: 0, art: "fett", f: LILA, ein: "wisch", sicht: [[0, 0.9]] },
    { typ: 0, art: "fett", f: GRUEN, ein: "blitz", sicht: [[0, 0.98, [0.45, 0.75, 0.5]], [5.3, 0.96, [0.27, 0.68, 0.5]], [6.68, 0.96, [0.45, 0.62, 0.5]]] },
    { typ: 0, art: "fett", f: GRUEN, ein: "mosaik", spiegel: true, sicht: [[0, 0.96, [0.45, 0.62, 0.5]]] },
    { typ: 0, art: "fett", f: ORANGE, ein: "wischl", sicht: [[0, 0.96, [0.3, 0.7, 0.5]], [9.19, 0.96, [0.27, 0.76, 0.5]]] },
    { typ: 1, art: "schreib", f: frei("#ff3d4f"), k: "lichter", ein: "blitz", farbe: "#ffd36b", sicht: [[0, 1, [0.47, 0.5, 0.5]], [11.6, 1, [0.5, 0.5, 0.5]]] },
    { typ: 0, art: "fett", f: ROT, ein: "mosaik", sicht: [[0, 0.95], [13.94, 0.95, [0.5, 0.66, 0.5]], [14.53, 0.96, [0.4, 0.7, 0.55]], [14.94, 0.96, [0.28, 0.6, 0.5]]] },
    { typ: 0, art: "fett", f: ORANGE, ein: "wisch", sicht: [[0, 0.95, [0.35, 0.56, 0.5]], [16.4, 0.98, [0.46, 0.52, 0.5]]] },
    { typ: 0, art: "fett", f: LILA, ein: "blitz", sicht: [[0, 0.96, [0.34, 0.72, 0.52]]] },
    { typ: 0, art: "fett", f: GRUEN, ein: "mosaik", spiegel: true, sicht: [[0, 0.96, [0.36, 0.74, 0.52]], [20.32, 0.96, [0.42, 0.5, 0.5]], [20.78, 0.95]] },
    { typ: 0, art: "fett", f: ROT, ein: "wischl", sicht: [[0, 0.96, [0.28, 0.72, 0.5]], [23.33, 0.96, [0.32, 0.62, 0.6]], [23.75, 0.95], [24.25, 0.96, [0.3, 0.66, 0.5]]] },
    { typ: 1, art: "serif", f: frei("#ffc51f"), k: "fassade", ein: "hart", farbe: "#ffffff", sicht: [[0, 1.0]] },
    { typ: 0, art: "fett", f: GRUEN, ein: "mosaik", sicht: [[0, 0.96, [0.4, 0.6, 0.5]], [27.87, 0.96, [0.36, 0.72, 0.5]]] },
    { typ: 0, art: "fett", f: LILA, ein: "blitz", sicht: [[0, 0.96, [0.42, 0.62, 0.5]], [30.0, 0.96, [0.28, 0.72, 0.5]], [30.79, 0.96, [0.4, 0.78, 0.52]], [31.25, 0.96, [0.38, 0.62, 0.5]]] },
    { typ: 0, art: "fett", f: ORANGE, ein: "wisch", sicht: [[0, 0.96, [0.4, 0.6, 0.5]], [32.92, 0.96, [0.42, 0.5, 0.5]], [33.59, 0.96, [0.28, 0.7, 0.52]]] },
  ],
};
