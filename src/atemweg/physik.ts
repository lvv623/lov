/** Bewegungsgesetze als reine Funktionen der Zeit: jedes Bild lässt sich unabhängig berechnen */
import { spring } from "remotion";
export const klemm = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const weich = (t: number, a: number, b: number) => {
  const k = klemm((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
export const misch = (a: number, b: number, k: number) => a + (b - a) * k;
/** Zufall aus einer Zahl, immer gleich */
export const zuf = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Ausschwingen eines gedämpften Feder-Masse-Systems nach einem Stoß mit Tempo v0 */
export const nachfedern = (t: number, v0: number, masse: number, feder: number, daempfung: number) => {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(feder / masse),
    z = Math.min(0.98, daempfung / (2 * Math.sqrt(feder * masse))),
    w = w0 * Math.sqrt(1 - z * z);
  return (v0 / w) * Math.exp(-z * w0 * t) * Math.sin(w * t);
};
/** Aufploppen mit Überschwingen (Remotion-Feder) */
export const plopp = (t: number, masse = 0.7, steif = 190, daempf = 11) =>
  t <= 0 ? 0 : spring({ frame: t * 60, fps: 60, config: { mass: masse, stiffness: steif, damping: daempf } });
/** Höhe über dem Ziel beim freien Fall, der genau bei t = 0 aufschlägt; danach Rückpraller mit Verlust */
export const fall = (t: number, g: number, rueckprall: number, v0 = 0) => {
  if (t < 0) return 0.5 * g * t * t - v0 * t;
  let v = 0.4 * rueckprall * Math.sqrt(g),
    r = t;
  for (let i = 0; i < 4; i++) {
    const d = (2 * v) / g;
    if (r < d) return v * r - 0.5 * g * r * r;
    r -= d;
    v *= rueckprall;
  }
  return 0;
};
/** kurzer Stoß: springt auf 1 und klingt ab */
export const stoss = (t: number, dauer: number) => (t < 0 ? 0 : Math.exp((-3.2 * t) / dauer));
/** unruhige, glatte Schwankung zwischen -1 und 1 */
export const wackel = (t: number, s = 0) => {
  const i = Math.floor(t),
    f = t - i,
    k = f * f * (3 - 2 * f);
  return misch(zuf(i + s * 57), zuf(i + 1 + s * 57), k) * 2 - 1;
};
