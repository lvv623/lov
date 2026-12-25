/** Liedtext: Wörter erscheinen einzeln zum Gesang, Schlüsselwörter farbig. */
import { SCHRIFT } from "./dinge";
import {
  C,
  CYAN,
  GOLD,
  LILA,
  PINK,
  ROT,
  W,
  aus,
  clamp,
  ein,
  farbe,
  feder,
  hash,
  leinwand,
  misch,
  puls,
  sm,
} from "./malen";

/** ein gesungenes Wort: Text, Anfang, Ende (Sekunden im Video), Farbe */
export interface Wort {
  w: string;
  a: number;
  e: number;
  f?: "rot" | "pink" | "cyan" | "gold" | "lila";
}
const FARBEN = { rot: ROT, pink: PINK, cyan: CYAN, gold: GOLD, lila: LILA };
const G = 188,
  RAND = 70;
interface Bildwort {
  b: HTMLCanvasElement;
  breite: number;
}
const fertig = new Map<string, Bildwort>();
/** fette Schrift mit farbiger Tiefe, schwarzem Schatten und Verlauf, einmal gemalt */
const wortbild = (w: Wort): Bildwort => {
  const s = w.w.toUpperCase(),
    key = s + w.f;
  let r = fertig.get(key);
  if (r) return r;
  const m = leinwand(4, 4);
  m.font = `900 ${G}px ${SCHRIFT}`;
  const breite = m.measureText(s).width,
    c = leinwand(Math.ceil(breite) + RAND * 2, G + RAND * 2),
    h = w.f ? FARBEN[w.f] : null;
  c.font = m.font;
  c.textBaseline = "alphabetic";
  c.lineJoin = "round";
  const y = RAND + G * 0.8;
  c.save();
  c.shadowColor = "rgba(0,0,0,.95)";
  c.shadowBlur = 30;
  c.shadowOffsetY = 12;
  c.fillStyle = "#000";
  c.fillText(s, RAND, y);
  c.fillText(s, RAND, y);
  if (h) {
    c.shadowColor = farbe(h, 0.8);
    c.shadowBlur = 44;
    c.shadowOffsetY = 0;
    c.fillText(s, RAND, y);
  }
  c.restore();
  // Tiefe: Schichten nach rechts unten
  c.strokeStyle = "#07030a";
  c.lineWidth = 13;
  for (let i = 9; i >= 0; i -= 3) c.strokeText(s, RAND + i * 0.75, y + i);
  c.fillStyle = farbe(
    h ? misch(h, "#12000c", 0.62) : misch(ROT, "#30000c", 0.25),
  );
  for (let i = 9; i > 0; i--) c.fillText(s, RAND + i * 0.75, y + i);
  const g = c.createLinearGradient(0, y - G * 0.72, 0, y);
  if (h) {
    g.addColorStop(0, farbe(misch(h, "#ffffff", 0.62)));
    g.addColorStop(0.5, farbe(misch(h, "#ffffff", 0.08)));
    g.addColorStop(1, farbe(misch(h, "#200010", 0.2)));
  } else {
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#ffe6ea");
  }
  c.fillStyle = g;
  c.fillText(s, RAND, y);
  r = { b: c.canvas, breite };
  fertig.set(key, r);
  return r;
};

/** zeichnet die gerade gesungene Zeile in das obere Bilddrittel */
export const liedtext = (c: C, t: number, zeilen: Wort[][], versatz = 0) => {
  zeilen.forEach((z, zi) => {
    const naechste = zeilen[zi + 1]?.[0].a ?? 1e9,
      ende = Math.min(naechste - 0.2, z[z.length - 1].e + 0.75);
    if (t < z[0].a - 0.06 || t > ende + 0.16) return;
    const raus = ein((t - ende + 0.02) / 0.16),
      raum = G * 0.2;
    // Umbruch auf höchstens 940 Pixel
    const reihen: { w: Wort; b: Bildwort; i: number }[][] = [[]];
    let br = 0;
    z.forEach((w, i) => {
      const b = wortbild(w);
      if (br && br + raum + b.breite > 940) {
        reihen.push([]);
        br = 0;
      }
      br += (br ? raum : 0) + b.breite;
      reihen[reihen.length - 1].push({ w, b, i });
    });
    const hoehe = G * 0.86,
      y0 = 390 - ((reihen.length - 1) * hoehe) / 2;
    reihen.forEach((r, ri) => {
      // die Zeile rückt weich zur Mitte, während Wörter dazukommen
      const da = r.map((q) => aus((t - q.w.a + 0.06) / 0.2)),
        breite = r.reduce(
          (s, q, i) => s + (q.b.breite + (i ? raum : 0)) * da[i],
          0,
        ),
        voll = r.reduce((s, q, i) => s + q.b.breite + (i ? raum : 0), 0),
        eng = Math.min(1, 940 / voll);
      let x = -breite / 2;
      r.forEach((q, i) => {
        const al = t - q.w.a + 0.06;
        if (i) x += raum * da[i];
        const b = q.b.breite * da[i],
          mitte = x + b / 2;
        x += b;
        if (al <= 0) return;
        const f = feder(al, 2.6, 13),
          singt = t < q.w.e + 0.05 ? 1 : 0,
          gr =
            (1.55 - 0.55 * f + (q.w.f ? 0.035 * puls(t) * singt : 0)) *
            (1 + raus * 0.25),
          k = clamp(al / 0.09),
          nach = Math.max(0, 1 - al / 0.16),
          s = hash(zi * 9 + q.i) - 0.5;
        const mal = (dx: number, dy: number, a: number) => {
          if (a <= 0.01) return;
          c.save();
          c.globalAlpha = a;
          c.translate(
            W / 2 +
              versatz +
              (mitte + dx) * eng +
              nach * nach * 190 * (i ? 1 : s * 2),
            y0 + ri * hoehe + dy - raus * 46 + Math.sin(t * 1.7 + q.i) * 2.5,
          );
          c.rotate(s * 0.035 + nach * 0.16 * (s > 0 ? 1 : -1));
          c.scale(gr * eng, gr * eng);
          c.drawImage(q.b.b, -q.b.breite / 2 - RAND, -G * 0.5 - RAND);
          c.restore();
        };
        // Bewegungsunschärfe beim Einfliegen
        if (nach > 0.05)
          for (let j = 1; j <= 5; j++)
            mal(j * 16 * nach, 0, k * 0.16 * (1 - raus));
        mal(0, 0, k * (1 - raus) * (1 - nach * 0.4));
        // dezenter Farbversatz im Moment des Einschlags
        if (q.w.f && al < 0.22) {
          c.save();
          c.globalCompositeOperation = "lighter";
          const v = (1 - sm(0, 0.22, al)) * 14;
          mal(-v, 0, 0.3 * k);
          mal(v, 0, 0.3 * k);
          c.restore();
        }
      });
    });
  });
};
