/** Satz als Schriftblock in einer eigenen Welt (Pixel, Mitte 0/0): Zeilen setzen, Kamera von Wort zu Wort führen, Wörter aufeinander reagieren lassen */
import { klemm, raus, weich } from "../freierfall/glas";

/** Wort: Text, Zeit, Wirkung */
export type Eintrag = [string, number, string?];
/** g = große Zeile; ding = Gegenstand hinter dem letzten Wort; auf = Gegenstand, der oben auf dem ersten Wort landet; einzel = jede Zeile füllt allein das Bild und wird von der nächsten abgelöst */
export type Satz = { ab: number; /** Ausschnitte aus der Aufnahme gemessen (scripts/doppel/sicht.py), sonst aus satzszenen.ts */ sicht?: [number, number, ([number, number, number] | undefined)?][]; einzel?: boolean; /** kleine Zeilen vor der freigestellten Person */ vorn?: boolean; zeilen: { g?: number; w: Eintrag[]; ding?: string; auf?: string }[] };
export type Wort = { w: string; t: number; fx?: string; g: boolean; x: number; y: number; b: number; h: number; zeile: number; /** nur bei einzel: Streckung nach oben, Ende, danach Lücke bis zum nächsten Wort */ sy?: number; bis?: number; luecke?: boolean };
export type Block = { ab: number; bis: number; W: Wort[]; b: number; h: number; ding?: { n: string; x: number; y: number; h: number; wort: number; auf: boolean }; ziele: Ziel[]; ende: number };
type Ziel = { t: number; x: number; y: number; z: number };
export const GROSS = "400 $ Anton";
/** Schrift der kleinen Zeilen wie in Doppel.tsx: fett im Doppelbild, Schreibschrift oder Serif hinter der freigestellten Person */
export const KLEIN = { fett: "400 $ 'Archivo Black'", schreib: "400 $ 'Great Vibes'", serif: "500 $ 'Bodoni Moda'" };
export type Art = keyof typeof KLEIN;
const mess = new Map<string, [number, number]>();
let flaeche: CanvasRenderingContext2D | null = null;
/** Breite und Versalhöhe bei 400 px */
export const mass = (w: string, schrift: string): [number, number] => {
  const k = schrift + w, g = schrift === GROSS; let v = mess.get(k);
  if (!v) { flaeche ??= document.createElement("canvas").getContext("2d")!; flaeche.font = schrift.replace("$", "400px"); flaeche.letterSpacing = g ? "6px" : "0px"; v = [flaeche.measureText(w).width - (g ? 6 : 0), flaeche.measureText("H").actualBoundingBoxAscent]; mess.set(k, v); }
  return v;
};
/** Seitenverhältnis der Gegenstände */
export const FORM: Record<string, number> = { mikro: 700 / 800, krone: 800 / 640, herz: 800 / 720, sanduhr: 1, wuerfel: 900 / 700, flugzeug: 1000 / 560, eiffel: 620 / 900, rose: 700 / 800, parfum: 640 / 760, diamant: 800 / 700, fussball: 1 };

export const setze = (s: Satz, bis: number, breite: number, hoehe: number, art: Art): Block => {
  if (s.einzel) return einzeln(s, bis);
  // jede große Zeile füllt die Breite, kleine Zeilen sind gleich hoch; danach alles gemeinsam in den Rahmen einpassen
  if (!s.zeilen.length) return { ab: s.ab, bis, W: [], b: 0, h: 0, ziele: [{ t: s.ab, x: 0, y: 0, z: 1 }], ende: s.ab };
  const Z = s.zeilen.map((z) => {
    const g = !!z.g, m = z.w.map((q) => mass(q[0], g ? GROSS : KLEIN[art])), ver = m[0][1], laenge = m.reduce((a, q) => a + q[0] / ver, 0), luecke = g ? 0.22 : 0.42, ding = z.ding ? FORM[z.ding] * 1.45 + 0.1 : 0, summe = laenge + luecke * (z.w.length - 1) + ding;
    return { z, g, m, ver, luecke, h: g ? Math.min(breite / summe, 330) : Math.min(breite / summe, art === "fett" ? 104 : art === "schreib" ? 120 : 104), ding };
  });
  let y = 0; const W: Wort[] = [], roh: { n: string; x: number; y: number; h: number; wort: number; auf: boolean }[] = [];
  Z.forEach(({ z, g, m, ver, luecke, h, ding }, i) => {
    y += i ? (g || Z[i - 1].g ? 46 : 58) + (g ? 0 : 14) : 0; if (z.auf) y += h * 0.6; if (g && i && /[ÄÖÜ]/.test(z.w.map((q) => q[0]).join(""))) y += h * 0.2;
    const f = h / ver, voll = m.reduce((a, q) => a + q[0] * f, 0) + luecke * h * (z.w.length - 1) + ding * h; let x = -voll / 2;
    z.w.forEach((q, k) => { const b = m[k][0] * f; W.push({ w: q[0], t: q[1], fx: q[2], g, x: x + b / 2, y: y + h / 2, b, h, zeile: i }); if (z.auf && !k) roh.push({ n: z.auf, x: x + b / 2, y: y - h * 0.27, h: h * 1.05, wort: W.length - 1, auf: true }); x += b + luecke * h; });
    if (z.ding) roh.push({ n: z.ding, x: x - luecke * h + 0.1 * h + (FORM[z.ding] * h * 1.45) / 2, y: y + h / 2, h: h * 1.45, wort: W.length - 1, auf: false });
    y += h;
  });
  const k = Math.min(1, hoehe / y), o = y / 2; for (const q of [...W, ...roh]) { q.x *= k; q.y = (q.y - o) * k; q.h *= k; } for (const q of W) q.b *= k;
  const ding = roh[0], links = Math.min(...W.map((q) => q.x - q.b / 2)), rechts = Math.max(...W.map((q) => q.x + q.b / 2), ...(ding ? [ding.x + (ding.h * FORM[ding.n]) / 2] : [])), b = Math.max(rechts, -links) * 2;
  // Kamera: jedes Wort anfahren; kurze Füllwörter teilen sich eine ruhigere Einstellung
  const ziele: Ziel[] = W.map((q, i) => {
    const mit = ding && ding.wort === i, gx = mit && !ding.auf ? (q.x - q.b / 2 + ding.x + ding.h * FORM[ding.n] * 0.5) / 2 : q.x, gb = mit && !ding.auf ? q.b + ding.h * FORM[ding.n] : q.b, gy = mit && ding.auf ? q.y - ding.h * 0.36 : q.y, gh = mit ? Math.max(q.h * 1.5, ding.h * 1.15) : q.h;
    const zoom = klemm(Math.min(1330 / gb, 560 / gh), 1.02, q.g ? 2 : 1.75), nachb = W.filter((r) => r.zeile === q.zeile), mx = nachb.reduce((a, r) => a + r.x, 0) / nachb.length;
    return { t: q.t - 0.07, x: q.g ? gx : gx * 0.72 + mx * 0.28, y: gy, z: zoom };
  });
  const letzt = W[W.length - 1].t, frei = bis - letzt, ende = letzt + (frei < 0.62 ? 0.03 : klemm(frei * 0.36, 0.2, 0.45));
  ziele.push({ t: ende, x: 0, y: 0, z: Math.min(1, 1800 / b) });
  return { ab: s.ab, bis, W, b, h: y * k, ding, ziele, ende };
};
/** Einzelne Wörter: jede Zeile füllt für sich das Doppelbild, wie in Doppel.tsx */
const einzeln = (s: Satz, bis: number): Block => {
  const W: Wort[] = [], voll = 1600, hoch = 660; let ding: Block["ding"];
  s.zeilen.forEach((z, i) => {
    const m = z.w.map((q) => mass(q[0], GROSS)), ver = m[0][1], summe = m.reduce((a, q) => a + q[0] / ver, 0) + 0.24 * (z.w.length - 1), dh = 840, db = z.ding ? dh * FORM[z.ding] * 0.94 : 0, platz = voll - db + (z.ding ? 60 : 0);
    const h = Math.min(platz / summe, 560), sy = klemm(hoch / h, 1, 1.75), letzt = z.w[z.w.length - 1][1], naechst = s.zeilen[i + 1]?.w[0][1] ?? bis, ende = Math.min(naechst, letzt + (z.ding ? 1.6 : 1.05));
    let x = -(summe * h + db) / 2;
    z.w.forEach((q, k) => { const b = (m[k][0] / ver) * h; W.push({ w: q[0], t: q[1], fx: q[2], g: true, x: x + b / 2, y: 0, b, h, zeile: i, sy, bis: ende, luecke: ende < naechst - 0.05 || i === s.zeilen.length - 1 }); x += b + 0.24 * h; });
    if (z.ding) ding = { n: z.ding, x: x - 0.24 * h + db / 2, y: 0, h: dh, wort: W.length - 1, auf: false };
  });
  return { ab: s.ab, bis, W, b: voll, h: hoch, ding, ziele: s.zeilen.map((z) => ({ t: z.w[0][1] - 0.05, x: 0, y: 0, z: 1 })), ende: bis };
};
/** Stand der Kamera (x, y, Zoom): gedämpftes Anfahren jedes Ziels ohne Überschwingen */
export const fahrt = (B: Block, t: number): [number, number, number] => {
  let p = [B.ziele[0].x, B.ziele[0].y, Math.log(B.ziele[0].z * 0.9)], zuletzt = B.ab;
  B.ziele.forEach((q, i) => {
    if (t <= q.t && i) return; const e = B.ziele[i + 1]?.t ?? 1e9, d = Math.max(0, Math.min(t, e) - q.t), om = i === B.ziele.length - 1 ? 15 : 17, k = (1 + om * d) * Math.exp(-om * d), z = [q.x, q.y, Math.log(q.z)];
    p = p.map((v, m) => z[m] + (v - z[m]) * k); zuletzt = q.t;
  });
  const lang = Math.max(0, t - zuletzt), aus = klemm((t - B.bis + 0.13) / 0.13);
  return [p[0], p[1], Math.exp(p[2]) * (1 + 0.035 * lang) * (1 + 0.55 * aus * aus)];
};
/** Stoß eines neuen Wortes auf die schon stehenden: sie weichen kurz aus und federn zurück */
export const stoss = (B: Block, i: number, t: number): [number, number, number] => {
  let x = 0, y = 0, r = 0; const a = B.W[i];
  for (let j = i + 1; j < B.W.length; j++) {
    const q = B.W[j], p = t - q.t; if (p < 0) break; if (p > 0.6) continue;
    const dx = a.x - q.x, dy = a.y - q.y, d = Math.hypot(dx, dy) + 1, e = (q.g ? 22 : 9) * Math.exp(-d / 620) * Math.exp(-p * 8) * Math.cos(p * 26) * klemm(p / 0.02);
    x += (dx / d) * e; y += (dy / d) * e; r += (dx > 0 ? 1 : -1) * e * 0.0009;
  }
  return [x, y, r];
};
/** Auftritt eines Wortes: schlägt etwas zu groß ein und zittert kurz nach (x, y, Größe, Drehung) */
export const einschlag = (q: Wort, t: number, saat: number): [number, number, number, number] => {
  const p = Math.max(0, t - q.t + 0.02), e = Math.exp(-p * 12) * klemm(p / 0.012), a = q.g ? 26 : 15;
  return [e * a * Math.sin(p * 104 + saat * 2.1), e * a * 0.8 * Math.sin(p * 89 + saat * 1.3 + 1), 1 + (q.g ? 0.42 : 0.3) * (1 - raus(p / 0.17, 3)), e * 0.028 * Math.sin(p * 83 + saat)];
};
/** Herz: 0 = ganz, 1 = zersprungen (gleiche Kurve wie im Render, Zeit ab Einsatz des Gegenstands) */
export const riss = (z: number): number => weich((z - 0.3) / 0.16) * (1 - weich((z - 1.02) / 0.26));
