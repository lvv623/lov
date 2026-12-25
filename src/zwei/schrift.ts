/** Wörter mit Elementkacheln aus dem Periodensystem (Ordnungszahlen und Massen sind echt) */
import { klemm, zuf } from "../atemweg/physik";

export type Teil = string | [zeichen: string, zahl: string, masse: string];
export const El = { Th: ["Th", "90", "232.04"], H: ["H", "1", "1.008"], B: ["B", "5", "10.81"], Co: ["Co", "27", "58.933"], Ra: ["Ra", "88", "226"], He: ["He", "2", "4.0026"], W: ["W", "74", "183.84"], F: ["F", "9", "18.998"], Y: ["Y", "39", "88.906"] } satisfies Record<string, Teil>;
type Ctx = CanvasRenderingContext2D;
export const raus = (x: number) => 1 - Math.pow(1 - klemm(x), 4);
/** Versalhöhe von Anton im Verhältnis zur Schriftgröße */
const VERSAL = 0.86;

export function kachel(c: Ctx, x: number, y: number, g: number, e: Teil, an = 1, farbe = true) {
  const [z, n, m] = e as [string, string, string]; c.save(); c.translate(x, y); const s = c.shadowBlur, f = c.shadowColor;
  const v = c.createLinearGradient(-g / 2, -g / 2, g / 2, g / 2); v.addColorStop(0, "#2f8f55"); v.addColorStop(0.5, "#15603a"); v.addColorStop(1, "#08331f");
  c.shadowColor = `rgba(70,255,150,${0.75 * an})`; c.shadowBlur = g * 0.3; c.fillStyle = farbe ? v : "#0b0b0b"; c.fillRect(-g / 2, -g / 2, g, g); c.shadowBlur = 0; c.lineWidth = Math.max(2, g * 0.018); c.strokeStyle = "rgba(255,255,255,.88)"; c.strokeRect(-g / 2, -g / 2, g, g);
  c.fillStyle = "#fff"; c.textBaseline = "alphabetic"; c.textAlign = "center"; c.font = `${g * (z.length > 1 ? 0.66 : 0.74)}px Anton`; const b = c.measureText(z), k = Math.min(1, (g * 0.84) / b.width); c.save(); c.scale(k, 1); c.fillText(z, 0, g * 0.4); c.restore();
  c.font = `${g * 0.13}px Oswald`; c.textAlign = "right"; c.fillText(n, g * 0.44, -g * 0.33); c.textAlign = "left"; c.font = `${g * 0.085}px Oswald`; c.fillText(m, -g * 0.44, -g * 0.36);
  c.shadowBlur = s; c.shadowColor = f; c.restore();
}
interface Stil { gr: number; an: number; ab?: number; farbe?: string; umriss?: boolean; kachel?: boolean; ruhig?: boolean }
export function breite(c: Ctx, t: Teil[], gr: number) { c.font = `${gr}px Anton`; const k = gr * VERSAL * 1.12; return t.reduce((a, p) => a + (typeof p === "string" ? [...p].reduce((b, z) => b + c.measureText(z).width + gr * 0.018, 0) : k + gr * 0.07), 0) - gr * 0.018; }
/** großes Wort um (x, y) zentriert; an/ab: Sekunden seit Einsatz bzw. seit Beginn des Verschwindens */
export function gross(c: Ctx, t: Teil[], x: number, y: number, o: Stil) {
  const { gr, an, ab = -1 } = o, b = breite(c, t, gr), k = gr * VERSAL * 1.12; let p = x - b / 2, n = 0; c.save(); c.textAlign = "center"; c.textBaseline = "alphabetic";
  const stueck = (w: number, malen: () => void) => {
    const e = o.ruhig ? 1 : raus((an - n * 0.022) / 0.3), q = ab > 0 ? klemm((ab - n * 0.008) / 0.16) : 0, bl = (1 - e) * 30 + q * q * 34; n++;
    if (e > 0.01 && q < 1) { c.save(); c.globalAlpha *= e * (1 - q); c.translate(p + w / 2 + (p + w / 2 - x) * ((1 - e) * 0.5 + q * 0.35), y + (1 - e) * 24 - q * 40 * zuf(n * 3)); const s = 1 + (1 - e) * 0.7 + q * 0.2; c.scale(s, s); c.rotate(q * (zuf(n) - 0.5) * 0.5); if (bl > 0.6) c.filter = `blur(${bl.toFixed(1)}px)`; malen(); c.restore(); }
    p += w;
  };
  for (const q of t) if (typeof q === "string") for (const z of q) { c.font = `${gr}px Anton`; const w = c.measureText(z).width + gr * 0.018; stueck(w, () => { c.font = `${gr}px Anton`; if (o.umriss) { c.strokeStyle = o.farbe ?? "#fff"; c.lineWidth = gr * 0.008; c.strokeText(z, 0, (gr * VERSAL) / 2); } else { c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = gr * 0.12; c.fillStyle = o.farbe ?? "#fff"; c.fillText(z, 0, (gr * VERSAL) / 2); } }); }
    else stueck(k + gr * 0.07, () => kachel(c, 0, 0, k, q, 1, o.kachel !== false));
  c.restore();
}
/** kleine Kursivzeile, Wort für Wort zur Stimme */
export function klein(c: Ctx, w: [string, number][], t: number, x: number, y: number, gr: number, ab = -1) {
  c.save(); c.font = `italic 600 ${gr}px Playfair`; c.textAlign = "left"; c.textBaseline = "alphabetic"; const l = c.measureText(" ").width; let p = x - (w.reduce((a, [s]) => a + c.measureText(s).width, 0) + l * (w.length - 1)) / 2;
  for (const [s, a] of w) { const b = c.measureText(s).width, e = raus((t - a) / 0.26), q = ab > 0 ? klemm(ab / 0.16) : 0, bl = (1 - e) * 16 + q * 18; if (e > 0.01 && q < 1) { c.save(); c.globalAlpha = e * (1 - q); c.translate(0, (1 - e) * 22 - q * 14); if (bl > 0.6) c.filter = `blur(${bl.toFixed(1)}px)`; c.shadowColor = "rgba(0,0,0,.7)"; c.shadowBlur = 18; c.fillStyle = "#f4f1e6"; c.fillText(s, p, y); c.restore(); } p += b + l; }
  c.restore();
}
