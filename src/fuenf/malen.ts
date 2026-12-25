/** Grundlagen: Mathe, Farben, Kamera mit Raumtiefe, Neonlinien, Licht. */
import zeit from "./zeitleiste.json";

export type C = CanvasRenderingContext2D;
export type P2 = [number, number];
export const W = 1080,
  H = 1920,
  TAU = Math.PI * 2;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** weicher Übergang von 0 nach 1 zwischen a und b */
export const sm = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
export const aus = (k: number) => 1 - (1 - clamp(k)) ** 3;
export const ein = (k: number) => clamp(k) ** 3;
/** Feder: schießt leicht über und schwingt ein */
export const feder = (t: number, hz = 2.2, d = 6) =>
  t <= 0 ? 0 : 1 - Math.exp(-d * t) * Math.cos(TAU * hz * t);
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const rausch = (x: number, saat = 0) => {
  const i = Math.floor(x),
    f = x - i;
  return (
    lerp(hash(i + saat * 57), hash(i + 1 + saat * 57), f * f * (3 - 2 * f)) *
      2 -
    1
  );
};

// ---------- Musik ----------
export const SZ = zeit.szenen;
export const DAUER = zeit.laenge;
const B0 = zeit.beats[0],
  SCHLAG = 60 / zeit.bpm;
/** fortlaufende Beatnummer, 12.5 = genau zwischen Beat 12 und 13 */
export const beatNr = (t: number) => (t - B0) / SCHLAG;
export const beatZeit = (n: number) => B0 + n * SCHLAG;
const kurve = (k: number[], t: number) =>
  k[clamp(Math.round(t * 60), 0, k.length - 1)];
export const bass = (t: number) => kurve(zeit.bass, t);
export const laut = (t: number) => kurve(zeit.laut, t);
/** Lichtimpuls auf jedem Beat, Taktanfänge stärker, folgt der echten Basslautstärke */
export const puls = (t: number, ab = 5) => {
  const b = beatNr(t);
  if (b < 0) return 0;
  const n = Math.floor(b);
  return (
    Math.exp(-(b - n) * SCHLAG * ab) *
    (n % 4 === 0 ? 1 : n % 2 ? 0.45 : 0.62) *
    clamp(bass(t) * 1.25)
  );
};
/** abklingender Schlag ab einem festen Zeitpunkt */
export const stoss = (t: number, wann: number, ab = 5) =>
  t < wann ? 0 : Math.exp(-(t - wann) * ab);

// ---------- Farben ----------
export type RGB = [number, number, number];
export const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
export const farbe = (h: string | RGB, a = 1) => {
  const c = typeof h === "string" ? hex(h) : h;
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp(a).toFixed(3)})`;
};
export const misch = (a: string | RGB, b: string | RGB, k: number): RGB => {
  const p = typeof a === "string" ? hex(a) : a,
    q = typeof b === "string" ? hex(b) : b;
  return [lerp(p[0], q[0], k), lerp(p[1], q[1], k), lerp(p[2], q[2], k)];
};
export const ROT = "#ff3048",
  PINK = "#ff4fa8",
  CYAN = "#4fd8ff",
  LILA = "#a06bff",
  GOLD = "#ffc257",
  BLAU = "#4a7dff";

// ---------- Leinwände ----------
export const leinwand = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c.getContext("2d")!;
};
const speicher = new Map<string, HTMLCanvasElement>();
/** einmal gezeichnetes Bild wiederverwenden */
export const bild = (
  name: string,
  w: number,
  h: number,
  malen: (c: C) => void,
) => {
  let b = speicher.get(name);
  if (!b) {
    const c = leinwand(w, h);
    malen(c);
    b = c.canvas;
    speicher.set(name, b);
  }
  return b;
};

// ---------- Kamera ----------
/** Welt: x rechts, y nach unten (Boden = 0, Höhe negativ), z in die Tiefe */
export class Kamera {
  x = 0;
  y = -420;
  z = 0;
  f = 1200;
  cy = 900;
  spiegel = false;
  p(x: number, y: number, z: number): [number, number, number] {
    const s = this.f / Math.max(40, z - this.z);
    return [
      W / 2 + (x - this.x) * s,
      this.cy + ((this.spiegel ? -y : y) - this.y) * s,
      s,
    ];
  }
}
export const flaeche = (
  c: C,
  k: Kamera,
  pts: [number, number, number][],
  zu = true,
) => {
  c.beginPath();
  pts.forEach((q, i) => {
    const [x, y] = k.p(...q);
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  });
  if (zu) c.closePath();
};
export const poly = (c: C, pts: P2[], zu = false) => {
  c.beginPath();
  pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
  if (zu) c.closePath();
};
/** Neonröhre: breiter Schein, farbige Linie, heller Kern */
export const neon = (c: C, h: string | RGB, w = 4, a = 1, kern = 0.55) => {
  c.lineJoin = c.lineCap = "round";
  c.strokeStyle = farbe(h, a * 0.16);
  c.lineWidth = w * 4.2;
  c.stroke();
  c.strokeStyle = farbe(h, a);
  c.lineWidth = w;
  c.stroke();
  if (kern) {
    c.strokeStyle = farbe(misch(h, "#ffffff", 0.75), a * kern);
    c.lineWidth = w * 0.38;
    c.stroke();
  }
};
/** runder Lichtschein, additiv */
export const schein = (
  c: C,
  x: number,
  y: number,
  r: number,
  h: string | RGB,
  a: number,
  ry = r,
) => {
  if (a <= 0.004 || r <= 0) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  c.translate(x, y);
  c.scale(1, ry / r);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, farbe(h, a));
  g.addColorStop(0.25, farbe(h, a * 0.52));
  g.addColorStop(0.55, farbe(h, a * 0.16));
  g.addColorStop(1, farbe(h, 0));
  c.fillStyle = g;
  c.fillRect(-r, -r, 2 * r, 2 * r);
  c.restore();
};
export const verlauf = (
  c: C,
  y0: number,
  y1: number,
  stufen: [number, string | RGB, number?][],
) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stufen.forEach(([p, h, a]) => g.addColorStop(p, farbe(h, a ?? 1)));
  return g;
};
/** Lichtkegel nach unten (oder mit w<0 nach oben) */
export const kegel = (
  c: C,
  x: number,
  y: number,
  oben: number,
  unten: number,
  h: number,
  f: string | RGB,
  a: number,
) => {
  c.save();
  c.globalCompositeOperation = "lighter";
  for (const [k, m] of [
    [1, 0.4],
    [0.72, 0.35],
    [0.44, 0.35],
  ]) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, farbe(f, a * m));
    g.addColorStop(1, farbe(f, 0));
    c.fillStyle = g;
    poly(
      c,
      [
        [x - oben * k, y],
        [x + oben * k, y],
        [x + unten * k, y + h],
        [x - unten * k, y + h],
      ],
      true,
    );
    c.fill();
  }
  c.restore();
};
/** ziehende Nebelschwaden */
export const nebel = (
  c: C,
  t: number,
  y: number,
  h: number,
  f: string | RGB,
  a: number,
  tempo = 40,
  saat = 0,
) => {
  for (let i = 0; i < 7; i++) {
    const r = 330 + hash(i + saat) * 260,
      x =
        ((((hash(i * 3 + saat) * 1900 +
          t * tempo * (0.6 + hash(i + 9 + saat))) %
          1900) +
          1900) %
          1900) -
        410;
    schein(
      c,
      x,
      y + (hash(i * 7 + saat) - 0.5) * h + Math.sin(t * 0.7 + i * 2) * 14,
      r,
      f,
      a * (0.6 + 0.4 * Math.sin(t * 0.5 + i)),
      h * 0.62,
    );
  }
};
/** schwebende Lichtpartikel, a(i) steuert die Helligkeit einzeln */
export const funken = (
  c: C,
  t: number,
  n: number,
  f: (string | RGB)[],
  a: number,
  saat = 0,
  steigen = 34,
  y0 = 300,
  y1 = 1500,
) => {
  const h = y1 - y0;
  for (let i = 0; i < n; i++) {
    const q = i + saat * 100,
      tiefe = 0.4 + hash(q * 1.7) ** 3 * 2.2,
      y = y1 - ((hash(q * 2.3) * h + t * steigen * (0.5 + tiefe)) % h),
      x = hash(q * 5.1) * W + Math.sin(t * (0.4 + hash(q)) + i) * 46 * tiefe,
      rand = Math.sin((Math.PI * (y - y0)) / h),
      an = a * rand * (0.45 + 0.55 * Math.sin(t * (1 + hash(q) * 2) + i * 2));
    schein(c, x, y, 9 * tiefe + 5, f[i % f.length], an * 0.8);
    if (an > 0.05) {
      c.fillStyle = farbe("#ffffff", an * 0.85);
      c.beginPath();
      c.arc(x, y, 1.5 * tiefe, 0, TAU);
      c.fill();
    }
  }
};
/** Regen in drei Tiefenebenen */
export const regen = (
  c: C,
  t: number,
  f: string | RGB,
  a: number,
  schraeg = 0.1,
  bis = 1500,
) => {
  for (let e = 0; e < 3; e++) {
    const n = [70, 46, 16][e],
      len = [46, 90, 190][e],
      v = [1500, 2300, 3500][e];
    c.strokeStyle = farbe(f, a * [0.28, 0.4, 0.26][e]);
    c.lineWidth = [1.5, 2.4, 4.5][e];
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const q = i * 1.37 + e * 91,
        y =
          ((hash(q) * 2300 + t * v * (0.85 + 0.3 * hash(q + 4))) % 2300) - 250,
        x = hash(q * 3.1) * 1400 - 160 - y * schraeg;
      if (y > bis) continue;
      c.moveTo(x, y);
      c.lineTo(x + len * schraeg, y - len);
    }
    c.stroke();
  }
};
