import { weich } from "./glas";
export type Lage = [number, number, number, number];
/** Puls im Takt: sanftes Heranzoomen (4. Wert) auf jeden Schlag und ein feines Vibrieren (x, y, Drehung), das bis zum nächsten Schlag abklingt */
export const schlag = (z: number, ph: number, takt: number, ab: number): Lage => {
  const k = Math.floor((z - ab) / takt), d = z - ab - k * takt, st = k % 2 === 0 ? 1 : 0.7, an = weich(d / 0.09), e = an * Math.exp(-d * 4.2) * st, v = 0.35 + 0.65 * weich(d / 0.03) * Math.exp(-d * 3.6) * st;
  return [v * (Math.sin(z * 83 + ph) + 0.6 * Math.sin(z * 131 + ph * 2)), v * (Math.sin(z * 91 + ph * 3) + 0.6 * Math.sin(z * 119 + ph)), v * Math.sin(z * 73 + ph), e];
};
/** abklingendes Kamerawackeln nach Stößen [Zeit, Stärke] */
export const wackel = (stoss: [number, number][], t: number, ph: number): Lage => {
  let x = 0, y = 0, r = 0, z = 0; for (const [h, a] of stoss) { const d = t - h; if (d <= 0 || d > 0.9) continue; const e = a * Math.exp(-d * 7.5) * weich(d / 0.03); x += e * Math.sin(d * 58 + ph + h); y += e * Math.sin(d * 49 + ph * 2 + h * 3); r += e * Math.sin(d * 41 + h * 5 + ph); z += a * Math.exp(-d * 6.5) * weich(d / 0.05); }
  return [x, y, r, z];
};
