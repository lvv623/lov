/** Haltung des Telefons, Hintergrundfarben und Wechselart je App; Bassschläge aus dem Lied gemessen */
export interface Stimmung { x: number; y: number; z: number; rx: number; ry: number; rz: number; fahrt: number; schwenk: number; wechsel: "wisch" | "hoch" | "karte" | "dreh" | "linse"; farben: [string, string, string]; stoss?: number }
const s = (wechsel: Stimmung["wechsel"], farben: Stimmung["farben"], x: number, y: number, z: number, rx: number, ry: number, rz: number, fahrt = 0.5, schwenk = 0.2, stoss?: number): Stimmung => ({ wechsel, farben, x, y, z, rx, ry, rz, fahrt, schwenk, stoss });
export const STIMMUNG: Stimmung[] = [
  s("wisch", ["#3a2a9c", "#23124f", "#b0456e"], 0, 0, -0.15, -0.1, -0.26, 0.05, 0.6, 0.34),
  s("wisch", ["#7a2456", "#3b1236", "#c85a58"], 0.05, -0.1, 0.35, 0.06, 0.26, -0.05, 0.5, -0.24),
  s("hoch", ["#8a1238", "#30060f", "#e0403c"], 0, 0, 0.1, -0.04, -0.2, 0.03, 0.7, 0.36),
  s("dreh", ["#2f7fc0", "#0d2a5a", "#a8dcf4"], 0, 0, 0.1, 0.07, 0.2, -0.04, 0.6, -0.3),
  s("karte", ["#e08a72", "#8a3450", "#ffc29a"], 0, 0.05, 0.1, -0.08, -0.24, 0.05, 0.5, 0.3),
  s("wisch", ["#7a1f9a", "#2a0b52", "#ff6a4a"], 0, 0, 0.2, 0.12, 0.14, 0, 0.7, -0.2, 15.94),
  s("linse", ["#5a2a7c", "#241038", "#d0784a"], 0, 0, 0.1, -0.04, -0.22, -0.04, 0.5, 0.4),
  s("hoch", ["#8c1f4c", "#2a0716", "#e84a5c"], 0, 0, 0.2, 0.08, 0.24, 0.05, 0.6, -0.36),
  s("wisch", ["#2b3f9a", "#141a4a", "#a03a78"], 0, 0, 0, -0.06, -0.24, 0.03, 0.7, 0.42),
  s("dreh", ["#d08a3a", "#1c1c52", "#3a4aa0"], 0, 0, 0.1, 0.05, 0.18, -0.04, 0.6, -0.34),
  s("karte", ["#1f8a62", "#07261f", "#a83a3a"], 0, 0, 0.1, -0.09, -0.26, 0.05, 0.5, 0.32),
  s("hoch", ["#4a48c4", "#1c1450", "#d89a3a"], 0, 0, 0.15, 0.06, 0.24, -0.03, 0.5, -0.4),
  s("wisch", ["#8a8a92", "#2c2c34", "#c06a5a"], 0, 0, 0, -0.05, -0.2, 0.03, 0.6, 0.34),
  s("linse", ["#2a3a8a", "#0a0e2a", "#c08a3a"], 0, 0, 0.1, 0.05, 0.2, -0.03, 0.7, -0.38),
  s("karte", ["#2a7ac0", "#1a1a5a", "#9a4ac0"], 0, 0, 0.1, -0.08, -0.24, 0.05, 0.6, 0.44),
  s("dreh", ["#2a5ac8", "#2a0a28", "#e0304a"], 0, 0, 0.25, 0.04, 0.12, 0.03, 0.4, -0.24, 46.68),
  s("hoch", ["#5a2458", "#160a20", "#a8406a"], 0, 0, 0.1, -0.05, -0.16, -0.03, 0.4, 0.3),
];
const takt = Array.from({ length: 21 }, (_, i) => 1.81 + i * 2.4);
export const BASS = [...takt, ...takt.flatMap((t) => [t + 0.9, t + 1.35])].filter((t) => t < 49.3).sort((a, b) => a - b);
/** kurzes Aufleuchten bei harten Wechseln */
export const KLICK = [8.86, 25.21, 45.01];
