/** Zeichenwerkzeug für den Vektor-Look: Bänder, Ranken, Raster, Ringe, Sterne, Boxen, Kleckse. Alles wächst mit p von 0 nach 1. */
import { klemm, zuf } from "../atemweg/physik";

export type C = CanvasRenderingContext2D;
export type P = [number, number];
export const raus = (x: number) => 1 - Math.pow(1 - klemm(x), 3);
export const weich01 = (x: number) => { const k = klemm(x); return k * k * (3 - 2 * k); };
export const feder = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-8 * x) * Math.cos(13 * x));
export const TAU = Math.PI * 2;

const bez = (q: P[], u: number): P => { const a = 1 - u, w = [a * a * a, 3 * a * a * u, 3 * a * u * u, u * u * u]; return [0, 1].map((k) => w.reduce((s, x, i) => s + x * q[i][k], 0)) as P; };
/** Punkt auf einem Zug aus Bezierstücken (4, 7, 10 … Punkte) */
export const zug = (q: P[], u: number): P => { const n = (q.length - 1) / 3, s = klemm(u) * n, i = Math.min(n - 1, Math.floor(s)); return bez(q.slice(i * 3, i * 3 + 4), s - i); };
/** Band entlang eines Zuges von u0 bis u1; die Spitze läuft beim Wachsen aus */
export function band(c: C, q: P[], b: number, u0: number, u1: number, f: string, spitz = 0.3) {
  if (u1 - u0 < 0.004) return; const L: P[] = [], R: P[] = [], N = 60; for (let i = 0; i <= N; i++) { const u = u0 + ((u1 - u0) * i) / N, [x, y] = zug(q, u), [X, Y] = zug(q, u + 0.004), [A, B] = zug(q, u - 0.004), l = Math.hypot(X - A, Y - B) || 1, w = (b / 2) * (u1 > 0.999 ? 1 : Math.pow(klemm((u1 - u) / spitz), 0.75)) * (u0 < 0.001 ? 1 : klemm((u - u0) / 0.02)); L.push([x - ((Y - B) / l) * w, y + ((X - A) / l) * w]); R.push([x + ((Y - B) / l) * w, y - ((X - A) / l) * w]); }
  c.fillStyle = f; c.beginPath(); L.forEach(([x, y]) => c.lineTo(x, y)); R.reverse().forEach(([x, y]) => c.lineTo(x, y)); c.fill();
}
/** Punktraster, das nach außen kleiner wird */
export function raster(c: C, X: number, Y: number, R: number, f: string, p: number, st = 19, sx = 1) {
  if (p <= 0) return; const r = R * (0.5 + 0.5 * p); c.fillStyle = f; c.beginPath(); for (let j = -Math.ceil(r / st); j * st <= r; j++) for (let i = -Math.ceil((r * sx) / st); i * st <= r * sx; i++) { const x = (i + (j & 1) / 2) * st, y = j * st * 0.87, d = Math.hypot(x / sx, y) / r; if (d >= 1) continue; const g = st * 0.62 * Math.pow(1 - d, 0.7) * p; if (g < 0.8) continue; c.moveTo(X + x + g, Y + y); c.arc(X + x, Y + y, g, 0, TAU); } c.fill();
}
function blatt(c: C, x: number, y: number, w: number, l: number) { c.save(); c.translate(x, y); c.rotate(w); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * 0.3, -l * 0.42, l * 0.8, -l * 0.3, l, 0); c.bezierCurveTo(l * 0.75, l * 0.18, l * 0.3, l * 0.22, 0, 0); c.fill(); c.restore(); }
export function bluete(c: C, x: number, y: number, r: number, w: number, f: string, n = 5) { c.save(); c.translate(x, y); c.rotate(w); c.fillStyle = f; for (let i = 0; i < n; i++) { c.rotate(TAU / n); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(r * 0.7, -r * 0.55, r * 1.1, -r * 0.2, r * 0.92, 0); c.bezierCurveTo(r * 1.1, r * 0.2, r * 0.7, r * 0.55, 0, 0); c.fill(); } c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, r * 0.2, 0, TAU); c.fill(); c.restore(); }
export function falter(c: C, x: number, y: number, r: number, w: number, f: string, t: number) { c.save(); c.translate(x, y); c.rotate(w); c.fillStyle = f; const k = 0.55 + 0.45 * Math.abs(Math.sin(t * 9)); for (const s of [-1, 1]) { c.save(); c.scale(s * k, 1); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(r * 0.3, -r * 1.1, r * 1.2, -r, r, -r * 0.2); c.bezierCurveTo(r * 0.9, r * 0.1, r * 0.4, r * 0.1, 0, r * 0.05); c.bezierCurveTo(r * 0.7, r * 0.1, r * 0.9, r * 0.8, r * 0.45, r * 0.85); c.bezierCurveTo(r * 0.2, r * 0.85, r * 0.05, r * 0.4, 0, 0); c.fill(); c.restore(); } c.beginPath(); c.ellipse(0, r * 0.05, r * 0.07, r * 0.5, 0, 0, TAU); c.fill(); c.restore(); }
/** Schnörkelranke: Stiel rollt sich zur Spirale ein und treibt Seitenranken, Blätter und Blüten */
export function ranke(c: C, x: number, y: number, w: number, L: number, dreh: number, f: string, p: number, seed = 1, tiefe = 2, dick = 9) {
  if (p <= 0) return; const N = 90, st = L / N, q: [number, number, number][] = []; let X = x, Y = y, a = w; for (let i = 0; i <= N; i++) { q.push([X, Y, a]); const s = i / N; a += dreh * (0.1 + 5.2 * Math.pow(s, 3.2)) * (6.4 / N) + 0.35 * Math.sin(s * 5 + seed) / N; X += Math.cos(a) * st * (1 - 0.55 * s); Y += Math.sin(a) * st * (1 - 0.55 * s); }
  const n = Math.max(1, Math.floor(N * klemm(p * 1.35))), b = (i: number) => dick * (0.16 + 0.84 * Math.pow(1 - i / N, 1.1)) * klemm((n - i) / 9 + 0.12) * 0.5; c.fillStyle = f; c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(q[i][0] - Math.sin(q[i][2]) * b(i), q[i][1] + Math.cos(q[i][2]) * b(i)); for (let i = n; i >= 0; i--) c.lineTo(q[i][0] + Math.sin(q[i][2]) * b(i), q[i][1] - Math.cos(q[i][2]) * b(i)); c.fill(); { const [A, B] = q[n]; c.beginPath(); c.arc(A, B, dick * 0.42 * klemm(p * 2), 0, TAU); c.fill(); }
  for (let k = 0; k < 7; k++) { const i = Math.floor(N * (0.12 + 0.105 * k)), e = raus((p * 1.35 - i / N) * 3.2); if (e <= 0) continue; const s = k % 2 ? 1 : -1, [A, B, W] = q[i]; c.fillStyle = f; blatt(c, A, B, W + s * (0.75 + 0.3 * zuf(seed + k)), L * 0.085 * e * (1 - 0.07 * k)); }
  if (tiefe > 0) for (let k = 0; k < 4; k++) { const i = Math.floor(N * (0.14 + 0.16 * k)), e = klemm((p * 1.35 - i / N) * 1.5); if (e > 0) ranke(c, q[i][0], q[i][1], q[i][2] + (k % 2 ? 0.7 : -0.7) * Math.sign(dreh), L * (0.5 - 0.07 * k) * (0.85 + 0.3 * zuf(seed + k * 3)), k % 2 ? dreh : -dreh, f, e, seed + 7 * k + 3, tiefe - 1, dick * 0.62); }
  if (tiefe === 1) { const e = feder(p * 1.35 - 0.62); if (e > 0) { const i = Math.floor(N * 0.5); bluete(c, q[i][0], q[i][1], L * 0.075 * e, seed, f); } }
}
/** Ornamentkreise in mehreren Bauarten */
export function ring(c: C, x: number, y: number, r: number, art: number, f: string, h: string, p: number, t: number) {
  const e = feder(p); if (e <= 0) return; const R = r * e, kreis = (q: number, F: string, voll = true, b = 1) => { c.beginPath(); c.arc(0, 0, q * R, 0, TAU); if (voll) { c.fillStyle = F; c.fill(); } else { c.strokeStyle = F; c.lineWidth = b * R; c.stroke(); } }; c.save(); c.translate(x, y); c.rotate(t * (art % 2 ? 0.7 : -0.5));
  if (art === 0) { kreis(1, f); kreis(0.78, h); kreis(0.6, f); kreis(0.4, h); kreis(0.2, f); }
  else if (art === 1) { kreis(0.94, f, false, 0.1); for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; c.fillStyle = f; c.beginPath(); c.arc(Math.cos(a) * R * 0.73, Math.sin(a) * R * 0.73, R * 0.075, 0, TAU); c.fill(); } kreis(0.5, f); kreis(0.3, h); }
  else if (art === 2) { c.fillStyle = f; for (let i = 0; i < 16; i++) { c.save(); c.rotate((i / 16) * TAU); c.beginPath(); c.ellipse(R * 0.66, 0, R * 0.34, R * 0.1, 0, 0, TAU); c.fill(); c.restore(); } kreis(0.42, f); kreis(0.26, h); kreis(0.12, f); }
  else if (art === 3) { kreis(1, f); kreis(0.55, h); }
  else { for (let i = 0; i < 4; i++) kreis(0.95 - i * 0.24, f, false, 0.07); kreis(0.1, f); }
  c.restore();
}
export function stern(c: C, x: number, y: number, r: number, w: number, F: string[], p: number) { const e = feder(p); if (e <= 0) return; c.save(); c.translate(x, y); c.rotate(w + (1 - e) * 2); F.forEach((f, k) => { const R = r * e * (1 - k * 0.24); c.fillStyle = f; c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, q = i % 2 ? R * 0.46 : R; c.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } c.lineJoin = "round"; c.fill(); }); c.restore(); }
/** Lautsprecher mit pumpender Membran */
export function box(c: C, x: number, y: number, r: number, f: string, p: number, bass: number) {
  const e = feder(p); if (e <= 0) return; const R = r * e; c.save(); c.translate(x, y); c.strokeStyle = f; c.fillStyle = f; c.lineWidth = R * 0.045; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, R * 1.02, i * (TAU / 4) + 0.12, (i + 1) * (TAU / 4) - 0.12); c.stroke(); const a = i * (TAU / 4); c.beginPath(); c.arc(Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02, R * 0.06, 0, TAU); c.fill(); }
  c.beginPath(); c.arc(0, 0, R * 0.92, 0, TAU); c.fill(); const m = R * (0.62 + 0.1 * bass); c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, m, 0, TAU); c.fill(); c.fillStyle = f; c.beginPath(); c.arc(0, 0, m * 0.9, Math.PI * 1.08, Math.PI * 1.92); c.quadraticCurveTo(0, -m * 0.12, -m * 0.87, -m * 0.24); c.fill(); c.beginPath(); c.arc(0, 0, m * (0.34 + 0.12 * bass), 0, TAU); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(-m * 0.1, -m * 0.12, m * 0.09, 0, TAU); c.fill(); c.restore();
}
/** Farbklecks mit Spritzern und Läufern */
export function klecks(c: C, x: number, y: number, r: number, f: string, p: number, seed = 1) {
  const e = raus(p); if (e <= 0) return; c.fillStyle = f; c.beginPath(); const n = 26, q: P[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = r * e * (0.62 + 0.2 * zuf(seed + i) + (i % 3 ? 0 : 0.34 * zuf(seed + i * 5))); q.push([x + Math.cos(a) * k, y + Math.sin(a) * k]); } q.forEach((_, i) => { const a = q[i], b = q[(i + 1) % n]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }); c.fill();
  for (let i = 0; i < 34; i++) { const a = zuf(seed + i * 3) * TAU, d = r * e * (0.85 + 0.75 * zuf(seed + i * 7)), g = r * 0.075 * Math.pow(zuf(seed + i * 11), 2) + 2.5; c.beginPath(); c.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, g * 1.7, g, a, 0, TAU); c.fill(); }
  for (let i = 0; i < 5; i++) { const X = x + r * (zuf(seed + i * 13) - 0.5) * 1.1, l = r * (0.5 + 0.9 * zuf(seed + i * 17)) * weich01(p * 0.8), b = r * 0.028 + 2; c.beginPath(); c.roundRect(X - b, y + r * 0.3, 2 * b, r * 0.3 + l, b); c.fill(); c.beginPath(); c.arc(X, y + r * 0.6 + l, b * 1.7, 0, TAU); c.fill(); }
}
export const MONO = "'Share Tech Mono'";
export interface Wort { w: string; a: number }
/** getippter Text: jedes Wort blendet auf seine Liedzeit ein */
export function tippe(c: C, zeilen: Wort[][], x: number, y: number, g: number, f: string, t: number, aus = 99, abstand = 1.28) {
  c.save(); c.font = `400 ${g}px ${MONO}`; c.textAlign = "left"; c.fillStyle = f; c.strokeStyle = f; c.lineWidth = g * 0.022; const ab = 1 - klemm((t - aus) / 0.14); zeilen.forEach((z, j) => { let X = x; for (const { w, a } of z) { const e = klemm((t - a + 0.03) / 0.13); if (e > 0 && ab > 0) { c.globalAlpha = e * ab; if (e < 1) c.filter = `blur(${((1 - e) * 7).toFixed(1)}px)`; const Y = y + j * g * abstand + (1 - e) * 10; if (w === "*****") sternchen(c, X, Y - g * 0.3, g * 0.52); else { c.fillText(w, X, Y); c.strokeText(w, X, Y); } c.filter = "none"; } X += w === "*****" ? g * 2.9 : c.measureText(w + " ").width; } }); c.restore();
}
/** zensiertes Wort wie im Video: fünf Rosetten */
export function sternchen(c: C, x: number, y: number, d: number) { for (let i = 0; i < 5; i++) { const X = x + d * (0.5 + i * 1.06); c.beginPath(); for (let k = 0; k <= 48; k++) { const a = (k / 48) * TAU, r = d * (0.42 + 0.06 * Math.cos(a * 8)); c.lineTo(X + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); } }
/** großes, gestrecktes Wort, Buchstabe für Buchstabe */
export function gross(c: C, w: string, x: number, y: number, breite: number, hoehe: number, f: string, t: number, a: number, aus = 99) {
  const q = 1 - klemm((t - aus) / 0.14); if (t < a - 0.02 || q <= 0) return; c.save(); c.font = `400 200px ${MONO}`; c.textAlign = "center"; c.fillStyle = f; c.strokeStyle = f; c.lineWidth = 5; const n = w.length, z = breite / n, s = z / 100, h = hoehe / 138; [...w].forEach((b, i) => { const e = feder(t - a - i * 0.03); if (e <= 0) return; c.save(); c.globalAlpha = q * klemm(e * 1.5); c.translate(x + z * (i + 0.5), y); c.scale(s * (0.6 + 0.4 * e), h * e); c.fillText(b, 0, 0); c.strokeText(b, 0, 0); c.restore(); }); c.restore();
}
/** Rauchverbot als Zensurzeichen wie im Video */
export function verbot(c: C, x: number, y: number, r: number, p: number) { const e = feder(p); if (e <= 0) return; c.save(); c.translate(x, y); c.scale(e, e); c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.fillStyle = "#15131f"; c.fillRect(-r * 0.6, -r * 0.02, r * 0.86, r * 0.2); c.fillStyle = "#e0861c"; c.fillRect(r * 0.3, -r * 0.02, r * 0.18, r * 0.2); c.strokeStyle = "#15131f"; c.lineWidth = r * 0.08; c.beginPath(); c.moveTo(r * 0.4, -r * 0.12); c.bezierCurveTo(r * 0.4, -r * 0.35, r * 0.15, -r * 0.25, r * 0.2, -r * 0.5); c.stroke(); c.strokeStyle = "#e01b2c"; c.lineWidth = r * 0.19; c.beginPath(); c.arc(0, 0, r * 0.9, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(-r * 0.63, -r * 0.63); c.lineTo(r * 0.63, r * 0.63); c.stroke(); c.restore(); }
