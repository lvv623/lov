/** Schnitt, Übergänge und Kamera-Nachbearbeitung. film(ctx, t) malt ein fertiges Bild. */
import { fortschritt, glasbruch, glasrisse } from "./dinge";
import {
  BLAU,
  C,
  CYAN,
  DAUER,
  GOLD,
  H,
  PINK,
  ROT,
  SZ,
  W,
  aus,
  bass,
  beatZeit,
  clamp,
  ein,
  farbe,
  hash,
  leinwand,
  puls,
  rausch,
  schein,
  sm,
  stoss,
} from "./malen";
import { Wort, liedtext } from "./schrift";
import {
  BRUCH,
  RISS1,
  dach,
  erinnerung,
  strasse,
  tunnel,
  uhrraum,
  zimmer,
} from "./szenen";

const SZENE = [strasse, zimmer, erinnerung, erinnerung, dach, uhrraum, tunnel];
let S: C, Q: C, B1: C, B2: C, R: C, KORN: HTMLCanvasElement[];
const start = () => {
  if (S) return;
  S = leinwand(W, H);
  Q = leinwand(W, H);
  R = leinwand(W, H);
  B1 = leinwand(W / 4, H / 4);
  B2 = leinwand(W / 12, H / 12);
  KORN = [0, 1, 2, 3].map((n) => {
    const c = leinwand(720, 1280),
      d = c.createImageData(720, 1280);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = 128 + (hash(i * 0.37 + n * 991) - 0.5) * 210;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = 255;
    }
    c.putImageData(d, 0, 0);
    return c.canvas;
  });
};
const leer = (c: C) => {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
  c.filter = "none";
  c.fillStyle = "#020106";
  c.fillRect(0, 0, W, H);
};
const szene = (c: C, i: number, t: number) => {
  leer(c);
  c.save();
  SZENE[i](c, t);
  c.restore();
};

/** Wackeln und Beat-Zoom: [x, y, Drehung, Zoom] */
const kamera = (t: number): [number, number, number, number] => {
  const hart =
      34 * stoss(t, BRUCH, 4.2) +
      15 * stoss(t, SZ[4], 5) +
      13 * stoss(t, beatZeit(59), 6) +
      [41, 42, 43].reduce((s, n) => s + 11 * stoss(t, beatZeit(n), 9), 0),
    weich = t > SZ[4] && t < beatZeit(65) ? 5 * puls(t, 8) : 1.6 * puls(t, 8),
    a = hart + weich;
  return [
    rausch(t * 19, 1) * a + rausch(t * 0.7, 4) * 7,
    rausch(t * 21, 2) * a + rausch(t * 0.6, 5) * 7,
    rausch(t * 16, 3) * a * 0.0007 + rausch(t * 0.45, 6) * 0.004,
    1.028 +
      0.011 * puls(t, 7) +
      0.05 * stoss(t, BRUCH, 5) +
      0.03 * stoss(t, SZ[1], 6) +
      0.35 * stoss(t, SZ[2], 4.5) * (1 - aus((t - SZ[2]) / 1.4)),
  ];
};
/** legt das Szenenbild mit Kamerabewegung auf die Leinwand, schnelle Bewegung verwischt */
const auflegen = (c: C, q: HTMLCanvasElement, t: number, zoom: number) => {
  const a = kamera(t),
    b = kamera(t - 1 / 90),
    weg =
      Math.hypot(a[0] - b[0], a[1] - b[1]) +
      Math.abs(a[3] - b[3]) * 700 +
      zoom * 60,
    n = weg > 3 ? Math.min(9, 2 + Math.ceil(weg / 5)) : 1;
  leer(c);
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? i / (n - 1) : 0,
      s = (a[3] + (b[3] - a[3]) * k) * (1 + zoom * k * 0.16);
    c.save();
    c.globalAlpha = 1 / (i + 1);
    c.translate(
      W / 2 + a[0] + (b[0] - a[0]) * k,
      900 + a[1] + (b[1] - a[1]) * k,
    );
    c.rotate(a[2] + (b[2] - a[2]) * k);
    c.scale(s, s);
    c.drawImage(q, -W / 2, -900);
    c.restore();
  }
};
/** Bildstörung: versetzte Streifen und Farbblöcke */
const stoerung = (c: C, t: number, k: number) => {
  if (k <= 0) return;
  leer(R);
  R.drawImage(c.canvas, 0, 0);
  const n = Math.floor(t * 30);
  for (let i = 0; i < 16; i++) {
    const y = hash(n * 3 + i * 7) * H,
      h = 14 + hash(n + i * 5) ** 2 * 230,
      v = (hash(n * 5 + i) - 0.5) * 420 * k;
    c.drawImage(R.canvas, 0, y, W, h, v, y, W, h);
    if (hash(n + i * 11) > 0.72) {
      c.fillStyle = farbe([CYAN, PINK, ROT][i % 3], 0.3 * k);
      c.fillRect(
        hash(i + n) * 700,
        y,
        160 + hash(i * 3 + n) * 500,
        10 + h * 0.12,
      );
    }
  }
};
/** Farbränder: Rot nach außen, Blau nach innen */
const farbversatz = (c: C, v: number) => {
  if (v < 0.8) return;
  leer(R);
  R.drawImage(c.canvas, 0, 0);
  const teil = (f: string, z: number, x: number) => {
    Q.setTransform(1, 0, 0, 1, 0, 0);
    Q.globalCompositeOperation = "source-over";
    Q.globalAlpha = 1;
    Q.drawImage(R.canvas, 0, 0);
    Q.globalCompositeOperation = "multiply";
    Q.fillStyle = f;
    Q.fillRect(0, 0, W, H);
    Q.globalCompositeOperation = "source-over";
    c.drawImage(
      Q.canvas,
      -W * z * 0.5 + x,
      -H * z * 0.5,
      W * (1 + z),
      H * (1 + z),
    );
  };
  c.save();
  c.fillStyle = "#000";
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = "lighter";
  teil("#ff0000", v * 0.0011, v * 0.5);
  teil("#00ff00", v * 0.00055, 0);
  teil("#0000ff", 0, -v * 0.5);
  c.restore();
};
const bluete = (c: C, a: number) => {
  B1.globalCompositeOperation = "source-over";
  B1.filter = "contrast(1.5) brightness(0.92) blur(5px)";
  B1.drawImage(c.canvas, 0, 0, W / 4, H / 4);
  B1.filter = "none";
  B2.filter = "blur(4px)";
  B2.drawImage(B1.canvas, 0, 0, W / 12, H / 12);
  B2.filter = "none";
  c.save();
  c.globalCompositeOperation = "screen";
  c.imageSmoothingQuality = "high";
  c.globalAlpha = clamp(a);
  c.drawImage(B1.canvas, 0, 0, W, H);
  c.globalAlpha = clamp(a * 0.75);
  c.drawImage(B2.canvas, 0, 0, W, H);
  c.restore();
};
/** Lichteinfall am Bildrand */
const lichteinfall = (c: C, t: number, a: number) => {
  if (a <= 0) return;
  schein(
    c,
    1020 + 90 * Math.sin(t * 0.8),
    420 + 260 * Math.sin(t * 0.5),
    760,
    "#ff7a3c",
    a * 0.6,
  );
  schein(
    c,
    20 + 80 * Math.sin(t * 0.6 + 2),
    1080 + 200 * Math.sin(t * 0.4),
    620,
    PINK,
    a * 0.42,
  );
  schein(c, 760 + 320 * Math.sin(t * 0.33), -40, 560, GOLD, a * 0.4);
};
/** Linsenreflexe auf der Achse Lichtquelle zu Bildmitte */
const reflexe = (
  c: C,
  x: number,
  y: number,
  h: string,
  a: number,
  kreise = true,
) => {
  if (a <= 0.01) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  const g = c.createLinearGradient(x - 620, 0, x + 620, 0);
  g.addColorStop(0, farbe(h, 0));
  g.addColorStop(0.5, farbe("#ffffff", 0.55 * a));
  g.addColorStop(1, farbe(h, 0));
  c.fillStyle = g;
  c.fillRect(x - 620, y - 2, 1240, 4);
  c.globalAlpha = 0.35;
  c.fillRect(x - 620, y - 9, 1240, 18);
  c.globalAlpha = 1;
  for (const [k, r, s] of !kreise
    ? []
    : [
        [0.5, 34, 0.2],
        [0.9, 74, 0.1],
        [1.35, 26, 0.24],
        [1.8, 118, 0.07],
      ]) {
    const px = x + (540 - x) * k,
      py = y + (960 - y) * k;
    c.beginPath();
    c.arc(px, py, r, 0, Math.PI * 2);
    c.fillStyle = farbe(h, s * a);
    c.fill();
    c.strokeStyle = farbe(h, s * a * 1.4);
    c.lineWidth = 2;
    c.stroke();
  }
  c.restore();
};

export const film = (c: C, t: number, text: Wort[][]) => {
  start();
  const i = SZ.filter((s) => t >= s).length - 1,
    p = puls(t);
  szene(S, i, t);

  // 4 auf 5: das Glas der Erinnerung bricht aus dem Bild
  if (i === 3 && t > SZ[4] - 0.4) glasrisse(S, aus((t - SZ[4] + 0.4) / 0.4));
  if (i === 4 && t < SZ[4] + 1.35) {
    szene(Q, 3, SZ[4] - 1 / 60);
    glasrisse(Q, 1);
    S.save();
    glasbruch(
      S,
      Q.canvas,
      (t - SZ[4]) * (t < SZ[4] + 0.12 ? 1.6 : 0.8) +
        (t < SZ[4] + 0.12 ? 0 : 0.096),
    );
    S.restore();
  }
  const rein =
    t > SZ[2] - 0.55 && t < SZ[2] ? ein((t - SZ[2] + 0.55) / 0.55) : 0;
  auflegen(
    c,
    S.canvas,
    t,
    rein * 1.6 + 0.9 * stoss(t, SZ[2], 7) + 0.7 * stoss(t, BRUCH, 9),
  );

  // 5 auf 6: Reißschwenk nach oben
  const w = t - SZ[5];
  if (w > -0.2 && w < 0.3) {
    leer(R);
    R.drawImage(c.canvas, 0, 0);
    const ort = (q: number) =>
        q < 0 ? ein(1 + q / 0.2) * 1500 : -1500 * (1 - aus(q / 0.3)),
      a = ort(w),
      v = Math.min(
        520,
        Math.abs(a - ort(w - 0.012 * Math.sign(w || 1))) * 1.6 + 30,
      );
    leer(c);
    const n = Math.ceil(v / 13);
    for (let j = 0; j < n; j++) {
      c.globalAlpha = 1 / (j + 1);
      const y = a + (j / (n - 1) - 0.5) * v * 2;
      c.drawImage(R.canvas, 0, y);
      c.drawImage(R.canvas, 0, y - H * Math.sign(y));
    }
    c.globalAlpha = 1;
  }

  // Störungen: Szenenwechsel 1 auf 2, Risse, Uhrschlag
  const g1 =
    t > SZ[1] - 0.1 && t < SZ[1] + 0.2
      ? 1 - Math.abs(t - SZ[1] - 0.03) / 0.18
      : 0;
  stoerung(
    c,
    t,
    clamp(g1) +
      (t < beatZeit(59)
        ? 0
        : 0.7 * (stoss(t, beatZeit(59), 9) > 0.25 ? 1 : 0)) +
      (t > BRUCH && t < BRUCH + 0.07 ? 0.6 : 0),
  );

  // Licht
  const warm =
    i === 2 ? sm(SZ[2], SZ[2] + 0.6, t) * (1 - sm(RISS1, BRUCH, t)) : 0;
  lichteinfall(c, t, 0.2 * warm + 0.8 * stoss(t, SZ[2], 1.8));
  if (warm) reflexe(c, 560, 905, GOLD, warm * (0.6 + 0.4 * p));
  if (i === 4) reflexe(c, 800, 612, "#9fc0ff", 0.55 + 0.3 * p);
  if (i === 6)
    reflexe(
      c,
      540,
      790,
      CYAN,
      (0.6 + 0.5 * p) * sm(SZ[6], SZ[6] + 0.8, t),
      false,
    );
  bluete(c, 0.5 + 0.2 * p + 0.12 * stoss(t, BRUCH, 4));
  farbversatz(
    c,
    2.4 +
      2.2 * p * clamp(bass(t)) +
      26 * stoss(t, BRUCH, 5) +
      15 * clamp(g1) +
      12 * stoss(t, beatZeit(59), 6) +
      9 * stoss(t, SZ[4], 5) +
      (t >= RISS1 && t < BRUCH ? 5 : 0),
  );

  const blitz =
    0.5 * stoss(t, BRUCH, 12) +
    0.8 * stoss(t, SZ[2], 4.5) +
    0.3 * stoss(t, SZ[4], 8) +
    0.28 * stoss(t, SZ[1], 9) +
    rein * 0.4;
  if (blitz > 0.01) {
    c.save();
    c.globalCompositeOperation = "screen";
    // der Blitz sitzt in der Bildmitte, die Ränder bleiben schwarz
    const f = t < BRUCH - 1 ? "#ffb98a" : "#ffc4e6",
      g = c.createRadialGradient(540, 860, 60, 540, 860, 1050);
    g.addColorStop(0, farbe(f, blitz));
    g.addColorStop(0.5, farbe(f, blitz * 0.55));
    g.addColorStop(1, farbe(f, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.restore();
  }

  // 6 auf 7: in der Pause der Musik fällt das Bild zur Linie zusammen und geht als Tunnel auf
  const zu = ein((t - SZ[6] + 0.5) / 0.26),
    auf = aus((t - SZ[6] + 0.02) / 0.34);
  if (t > SZ[6] - 0.5 && auf < 1) {
    leer(R);
    R.drawImage(c.canvas, 0, 0);
    leer(c);
    const sy = Math.max(0.002, t < SZ[6] - 0.02 ? 1 - zu : auf),
      br =
        t < SZ[6] - 0.02
          ? W * (1 - 0.72 * sm(SZ[6] - 0.24, SZ[6] - 0.04, t))
          : W * (0.28 + 0.72 * auf);
    c.drawImage(R.canvas, 540 - br / 2, 900 - 900 * sy, br, H * sy);
    const li = 1 - clamp(sy * 1.6);
    schein(c, 540, 900, br * 0.6, BLAU, 0.9 * li, 60);
    c.fillStyle = farbe("#e8f6ff", li);
    c.fillRect(540 - br / 2, 898, br, 5);
  }

  // Vignette, Ende, Schrift, Korn
  const v = c.createRadialGradient(540, 860, 520, 540, 900, 1220);
  v.addColorStop(0, "rgba(0,0,4,0)");
  v.addColorStop(1, "rgba(0,0,4,.72)");
  c.fillStyle = v;
  c.fillRect(0, 0, W, H);
  c.fillStyle = verdunkler(c);
  c.fillRect(0, 0, W, 760);
  const schluss = 1 - sm(DAUER - 2.1, DAUER - 0.25, t),
    anfang = sm(0, 0.35, t);
  fortschritt(c, t, SZ, DAUER, p, anfang * 0.98);
  liedtext(c, t, text, rausch(t * 19, 1) * 10 * stoss(t, BRUCH, 4));
  if (schluss < 1 || anfang < 1) {
    c.fillStyle = farbe("#000000", 1 - schluss * anfang);
    c.fillRect(0, 0, W, H);
  }
  c.save();
  c.globalCompositeOperation = "overlay";
  c.globalAlpha = 0.085;
  const n = Math.floor(t * 24);
  c.drawImage(KORN[n % 4], -hash(n) * 90, -hash(n + 5) * 160, 1350, 2400);
  c.restore();
};
/** dunkler Verlauf oben hält den Text lesbar */
const verdunkler = (c: C) => {
  const g = c.createLinearGradient(0, 0, 0, 760);
  g.addColorStop(0, "rgba(2,1,8,.6)");
  g.addColorStop(0.6, "rgba(2,1,8,.34)");
  g.addColorStop(1, "rgba(2,1,8,0)");
  return g;
};
