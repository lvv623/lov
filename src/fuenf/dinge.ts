/** Eigenständige animierte Gegenstände. */
import { figur, herzPfad } from "./figur";
import {
  BLAU,
  C,
  CYAN,
  GOLD,
  LILA,
  P2,
  PINK,
  RGB,
  ROT,
  TAU,
  aus,
  bild,
  clamp,
  farbe,
  hash,
  kegel,
  leinwand,
  misch,
  neon,
  poly,
  schein,
  verlauf,
} from "./malen";

export const SCHRIFT = "'Sofia Sans Extra Condensed'";

// ---------- Herz ----------
/** Risse laufen von der Kerbe nach unten und verzweigen sich (Einheit: r = 1) */
const RISSE: P2[][] = [
  [
    [0, -0.46],
    [0.1, -0.28],
    [-0.09, -0.12],
    [0.08, 0.1],
    [-0.07, 0.3],
    [0.05, 0.52],
    [0, 0.92],
  ],
  [
    [-0.09, -0.12],
    [-0.3, -0.2],
    [-0.42, -0.02],
    [-0.66, -0.1],
    [-0.98, -0.2],
  ],
  [
    [0.08, 0.1],
    [0.3, 0.02],
    [0.42, 0.16],
    [0.72, 0.1],
  ],
  [
    [-0.07, 0.3],
    [-0.3, 0.26],
    [-0.44, 0.42],
  ],
  [
    [0.1, -0.28],
    [0.34, -0.42],
    [0.46, -0.6],
    [0.6, -0.78],
  ],
  [
    [-0.42, -0.02],
    [-0.46, -0.3],
    [-0.6, -0.52],
    [-0.56, -0.8],
  ],
];
const herzBild = () =>
  bild("herz", 520, 520, (c) => {
    c.translate(260, 268);
    const r = 200;
    herzPfad(c, r);
    const g = c.createRadialGradient(-70, -90, 10, 0, 0, 260);
    g.addColorStop(0, "#ffb3d6");
    g.addColorStop(0.22, "#ff5fa6");
    g.addColorStop(0.6, "#ea1f74");
    g.addColorStop(1, "#8c0a4c");
    c.fillStyle = g;
    c.fill();
    c.save();
    c.clip();
    // Unterkante dunkler, Glanz links oben, Lichtbogen rechts unten
    c.fillStyle = verlauf(c, -40, 190, [
      [0, "#5a0436", 0],
      [1, "#5a0436", 0.55],
    ]);
    c.fillRect(-260, -260, 520, 520);
    c.save();
    c.translate(-98, -96);
    c.rotate(-0.62);
    c.beginPath();
    c.ellipse(0, 0, 54, 26, 0, 0, TAU);
    c.fillStyle = "rgba(255,255,255,.72)";
    c.fill();
    c.restore();
    c.beginPath();
    c.arc(-150, -28, 11, 0, TAU);
    c.fillStyle = "rgba(255,255,255,.6)";
    c.fill();
    c.beginPath();
    c.moveTo(168, -40);
    c.quadraticCurveTo(140, 60, 40, 138);
    c.strokeStyle = "rgba(255,190,225,.5)";
    c.lineWidth = 12;
    c.lineCap = "round";
    c.stroke();
    c.restore();
    herzPfad(c, r);
    c.lineWidth = 9;
    c.strokeStyle = "#ffc4e2";
    c.stroke();
  });
/** ganzes Herz, riss 0..1 öffnet die Risse, kalt 0..1 nimmt ihm die Wärme */
export const herz = (
  c: C,
  x: number,
  y: number,
  r: number,
  rot = 0,
  riss = 0,
  kalt = 0,
) => {
  schein(c, x, y, r * 3.1, misch(PINK, LILA, kalt), 0.5 - kalt * 0.2);
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.drawImage(herzBild(), -1.3 * r, -1.34 * r, 2.6 * r, 2.6 * r);
  if (riss > 0) {
    herzPfad(c, r);
    c.clip();
    c.fillStyle = farbe("#1a0530", kalt * 0.45);
    c.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
    RISSE.forEach((z, i) => {
      const k = clamp(riss * 1.7 - i * 0.14) * (z.length - 1),
        pts: P2[] = [];
      z.forEach((q, j) => {
        if (j <= k) pts.push([q[0] * r, q[1] * r]);
        else if (j - 1 < k) {
          const a = z[j - 1],
            m = k - (j - 1);
          pts.push([
            (a[0] + (q[0] - a[0]) * m) * r,
            (a[1] + (q[1] - a[1]) * m) * r,
          ]);
        }
      });
      if (pts.length < 2) return;
      poly(c, pts);
      c.lineJoin = "miter";
      c.strokeStyle = "#1b0216";
      c.lineWidth = r * (i ? 0.05 : 0.085);
      c.stroke();
      c.strokeStyle = farbe("#ffe9f6", 0.9);
      c.lineWidth = r * 0.016;
      c.stroke();
    });
  }
  c.restore();
};
interface Scherbe {
  p: P2[];
  m: P2;
}
/** Splittermuster: Strahlen um einen Einschlagpunkt, Ringe dazwischen */
const muster = (strahlen: number, ringe: number[], saat: number): Scherbe[] => {
  const pkt = (i: number, j: number): P2 => {
      if (j < 0) return [0, 0];
      const a =
          ((i + (hash((i % strahlen) * 7 + j * 31 + saat) - 0.5) * 0.7) /
            strahlen) *
          TAU,
        q =
          ringe[j] * (0.82 + 0.36 * hash((i % strahlen) * 13 + j * 17 + saat));
      return [Math.cos(a) * q, Math.sin(a) * q];
    },
    out: Scherbe[] = [];
  for (let j = 0; j < ringe.length; j++)
    for (let i = 0; i < strahlen; i++) {
      const p = j
        ? [pkt(i, j - 1), pkt(i, j), pkt(i + 1, j), pkt(i + 1, j - 1)]
        : [pkt(0, -1), pkt(i, 0), pkt(i + 1, 0)];
      const m = p.reduce(
        (a, b) => [a[0] + b[0] / p.length, a[1] + b[1] / p.length],
        [0, 0],
      ) as P2;
      out.push({ p, m });
    }
  return out;
};
const HERZ_SPLITTER = muster(11, [0.34, 0.72, 1.7], 3);
/** zerspringendes Herz; k = Flugzeit in (gedehnten) Sekunden */
export const herzSplitter = (
  c: C,
  x: number,
  y: number,
  r: number,
  k: number,
  a: number,
) => {
  HERZ_SPLITTER.forEach((s, i) => {
    const l = Math.hypot(s.m[0], s.m[1]) || 1,
      v = 1.5 + 1.9 * hash(i * 3 + 1),
      weg = aus(k / 2.6) * v,
      mx = (s.m[0] + (s.m[0] / l) * weg) * r,
      my = (s.m[1] + (s.m[1] / l) * weg * 0.9 - 0.7 * k + 0.75 * k * k) * r,
      an = a * clamp(1.25 - k / (1.5 + hash(i)));
    if (an <= 0) return;
    if (l > 1.05) return;
    c.save();
    c.globalAlpha *= an;
    c.translate(x + mx, y + my);
    c.rotate((hash(i * 5) - 0.5) * 5 * k);
    c.scale(Math.cos(k * (1.5 + hash(i + 40) * 3)) * 0.9 + 0.1, 1);
    poly(
      c,
      s.p.map(([p, q]): P2 => [(p - s.m[0]) * r, (q - s.m[1]) * r]),
      true,
    );
    c.save();
    c.clip();
    c.drawImage(
      herzBild(),
      (-1.3 - s.m[0]) * r,
      (-1.34 - s.m[1]) * r,
      2.6 * r,
      2.6 * r,
    );
    c.restore();
    c.strokeStyle = farbe("#ffd3ea", 0.85);
    c.lineWidth = 3;
    c.stroke();
    c.restore();
    schein(c, x + mx, y + my, r * 0.4, PINK, 0.32 * an);
  });
  // Glut und Staub
  for (let i = 0; i < 130; i++) {
    const w = hash(i * 1.9) * TAU,
      v = (0.6 + 3.8 * hash(i * 2.7) ** 1.6) * aus(k / 2.2),
      px = x + Math.cos(w) * v * r,
      py = y + Math.sin(w) * v * r + (0.35 * k * k - 0.2 * k) * r,
      an =
        a *
        clamp(1.5 - k / (0.8 + hash(i * 4) * 2)) *
        (0.6 + 0.4 * Math.sin(k * 20 + i));
    if (an <= 0) continue;
    const g = 2 + 5 * hash(i * 9);
    schein(c, px, py, g * 5, i % 3 ? PINK : "#ffb0d8", an * 0.5);
    c.fillStyle = farbe("#ffe4f2", an);
    c.fillRect(px - g / 2, py - g / 2, g, g);
  }
};

// ---------- Glasbruch über das ganze Bild ----------
const GLAS = muster(17, [150, 330, 560, 860, 1500], 11);
export const glasbruch = (
  c: C,
  quelle: HTMLCanvasElement,
  k: number,
  x0 = 540,
  y0 = 860,
) => {
  GLAS.forEach((s, i) => {
    const l = Math.hypot(...s.m),
      warte = l / 5200 + hash(i) * 0.05,
      q = Math.max(0, k - warte);
    const v = (0.25 + hash(i * 3)) * 900,
      nah = 1 + q * (0.5 + hash(i * 8) * 1.4),
      mx = x0 + s.m[0] * (1 + q * 0.75),
      my = y0 + s.m[1] * (1 + q * 0.6) - v * 0.35 * q + 1900 * q * q,
      an = clamp(1.7 - q * 1.9);
    if (an <= 0 || my > 2700) return;
    c.save();
    c.globalAlpha = an;
    c.translate(mx, my);
    c.rotate((hash(i * 5) - 0.5) * 3.4 * q);
    c.scale(nah * (Math.cos(q * (1 + hash(i * 6) * 4)) * 0.94 + 0.06), nah);
    poly(
      c,
      s.p.map(([a, b]): P2 => [a - s.m[0], b - s.m[1]]),
      true,
    );
    c.save();
    c.clip();
    c.drawImage(quelle, -s.m[0] - x0, -s.m[1] - y0);
    c.fillStyle = farbe("#bfeaff", 0.05 + 0.2 * hash(i * 2) * clamp(q * 4));
    c.fillRect(-900, -900, 1800, 1800);
    c.restore();
    c.strokeStyle = farbe("#d9f4ff", 0.85);
    c.lineWidth = 2.6;
    c.stroke();
    c.restore();
  });
};
/** Sprünge im Glas kurz vor dem Bruch */
export const glasrisse = (c: C, k: number, x0 = 540, y0 = 860) => {
  c.save();
  c.translate(x0, y0);
  c.beginPath();
  GLAS.forEach((s) => {
    if (Math.hypot(...s.m) > k * 1500) return;
    s.p.forEach(([a, b], j) => (j ? c.lineTo(a, b) : c.moveTo(a, b)));
    c.closePath();
  });
  c.strokeStyle = "rgba(225,246,255,.8)";
  c.lineWidth = 2.4;
  c.stroke();
  c.restore();
};

// ---------- Handy und Nachrichten ----------
export const handy = (
  c: C,
  x: number,
  y: number,
  s: number,
  rot: number,
  licht: number,
  t: number,
  schirm = true,
) => {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  schein(c, 0, 0, 210, CYAN, 0.55 * licht);
  c.beginPath();
  c.roundRect(-34, -62, 68, 124, 13);
  c.fillStyle = "#0b0d16";
  c.fill();
  neon(c, CYAN, 4, 1);
  if (schirm) {
    c.beginPath();
    c.roundRect(-28, -55, 56, 110, 8);
    c.fillStyle = verlauf(c, -55, 55, [
      [0, "#c9f4ff"],
      [1, "#4aa9ff"],
    ]);
    c.fill();
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.roundRect(i % 2 ? -4 : -22, -44 + i * 22 - ((t * 10) % 4), 26, 14, 6);
      c.fillStyle = i % 2 ? "#ff6fb4" : "#ffffff";
      c.fill();
    }
  } else {
    c.beginPath();
    c.arc(-18, -46, 7, 0, TAU);
    neon(c, CYAN, 2.5, 0.8);
  }
  c.restore();
};
export const nachricht = (
  c: C,
  x: number,
  y: number,
  s: number,
  text: string,
  mein: boolean,
  k: number,
  rot: number,
  a: number,
  h: string = mein ? CYAN : PINK,
) => {
  if (k <= 0 || a <= 0) return;
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s * k, s * k);
  c.globalAlpha *= a;
  c.font = `800 62px ${SCHRIFT}`;
  const b = c.measureText(text).width + 84,
    q = mein ? 1 : -1;
  schein(c, 0, 0, b * 0.75, h, 0.3, 120);
  c.beginPath();
  c.roundRect(-b / 2, -52, b, 104, 40);
  c.moveTo(q * (b / 2 - 66), 50);
  c.quadraticCurveTo(q * (b / 2 - 24), 58, q * (b / 2 - 6), 88);
  c.quadraticCurveTo(q * (b / 2 - 4), 58, q * (b / 2 - 20), 34);
  const g = c.createLinearGradient(0, -52, 0, 60);
  g.addColorStop(0, farbe(misch(h, "#ffffff", 0.12), 0.42));
  g.addColorStop(1, farbe(misch(h, "#05060f", 0.65), 0.72));
  c.fillStyle = g;
  c.fill();
  c.beginPath();
  c.roundRect(-b / 2, -52, b, 104, 40);
  neon(c, h, 3.6, 1);
  c.beginPath();
  c.moveTo(-b / 2 + 40, -40);
  c.lineTo(b / 2 - 60, -40);
  c.strokeStyle = "rgba(255,255,255,.32)";
  c.lineWidth = 4;
  c.stroke();
  c.fillStyle = "#fff";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, 0, 5);
  c.restore();
};

// ---------- Digitaluhr ----------
const SEG = [
  "abcdef",
  "bc",
  "abged",
  "abgcd",
  "fgbc",
  "afgcd",
  "afgedc",
  "abc",
  "abcdefg",
  "abcdfg",
];
const BALKEN: Record<string, [number, number, number]> = {
  a: [0, -1, 0],
  g: [0, 0, 0],
  d: [0, 1, 0],
  f: [-0.5, -0.5, 1],
  b: [0.5, -0.5, 1],
  e: [-0.5, 0.5, 1],
  c: [0.5, 0.5, 1],
};
/** h = Ziffernhöhe */
export const digitaluhr = (
  c: C,
  x: number,
  y: number,
  h: number,
  zeit: string,
  f: string | RGB,
  a: number,
  punkte = 1,
) => {
  const b = h * 0.55,
    dick = h * 0.115,
    schritt = b * 1.36,
    breite = schritt * 2 + h * 0.2;
  c.save();
  c.translate(x, y);
  c.transform(1, 0, -0.06, 1, 0, 0);
  const ziffer = (z: number, mx: number) => {
    for (const s of "abcdefg") {
      const an = SEG[z].includes(s),
        [sx, sy, hoch] = BALKEN[s],
        L = (hoch ? h / 2 : b) - dick * 0.62;
      c.save();
      c.translate(mx + sx * b, (sy * h) / 2);
      if (hoch) c.rotate(Math.PI / 2);
      poly(
        c,
        [
          [-L / 2, 0],
          [-L / 2 + dick / 2, -dick / 2],
          [L / 2 - dick / 2, -dick / 2],
          [L / 2, 0],
          [L / 2 - dick / 2, dick / 2],
          [-L / 2 + dick / 2, dick / 2],
        ],
        true,
      );
      if (an) {
        c.fillStyle = farbe(f, a * 0.95);
        c.fill();
        neon(c, f, dick * 0.16, a, 0.8);
      } else {
        c.fillStyle = farbe(f, a * 0.06);
        c.fill();
      }
      c.restore();
    }
  };
  schein(c, 0, 0, breite * 0.95, f, 0.34 * a, h * 1.15);
  const z = zeit.replace(":", "").split("").map(Number);
  const m = h * 0.2;
  ziffer(z[0], -schritt * 1.5 - m / 2);
  ziffer(z[1], -schritt * 0.5 - m / 2);
  ziffer(z[2], schritt * 0.5 + m / 2);
  ziffer(z[3], schritt * 1.5 + m / 2);
  for (const q of [-1, 1]) {
    c.beginPath();
    c.arc(0, q * h * 0.22, dick * 0.62, 0, TAU);
    c.fillStyle = farbe(f, a * punkte);
    c.fill();
    schein(c, 0, q * h * 0.22, dick * 2.6, f, 0.5 * a * punkte);
  }
  c.restore();
};

// ---------- Straßenlaterne ----------
export const laterne = (
  c: C,
  x: number,
  y: number,
  s: number,
  q: number,
  an: number,
  f: string | RGB,
) => {
  const X = (v: number) => x + v * s * q,
    Y = (v: number) => y + v * s;
  c.beginPath();
  c.moveTo(X(0), Y(0));
  c.lineTo(X(0), Y(-760));
  c.bezierCurveTo(X(0), Y(-850), X(60), Y(-850), X(130), Y(-838));
  c.strokeStyle = "#0a0a14";
  c.lineWidth = 20 * s;
  c.stroke();
  neon(c, misch(LILA, "#1b1838", 0.35), 3.2 * s, 0.85, 0.2);
  c.beginPath();
  c.roundRect(X(q > 0 ? 100 : 190), Y(-850), 90 * s, 24 * s, 8 * s);
  c.fillStyle = farbe(misch(f, "#ffffff", 0.6), 0.2 + 0.8 * an);
  c.fill();
  kegel(c, X(145), Y(-826), 34 * s, 260 * s, 830 * s, f, 0.36 * an);
  schein(c, X(145), Y(-835), 200 * s, f, 0.75 * an);
  schein(c, X(145), Y(0), 330 * s, f, 0.42 * an, 62 * s);
};

// ---------- Hologramme ----------
/** kleine Erinnerungsbilder, 240 x 300 um den Nullpunkt */
const MOTIV: ((c: C, t: number) => void)[] = [
  (c, t) => {
    c.fillStyle = verlauf(c, -150, 150, [
      [0, "#3a1040"],
      [0.6, "#c03a6a"],
      [1, "#ffb060"],
    ]);
    c.fillRect(-120, -150, 240, 300);
    schein(c, 0, 60, 130, GOLD, 0.8);
    figur(c, "er", -42, 132, 0.34, { h: GOLD, t, dreh: 0.6, augen: "froh" });
    figur(c, "sie", 44, 132, 0.33, { h: PINK, t, dreh: -0.6, augen: "froh" });
  },
  (c, t) => {
    c.fillStyle = verlauf(c, -150, 150, [
      [0, "#2a0830"],
      [1, "#6a1048"],
    ]);
    c.fillRect(-120, -150, 240, 300);
    herz(c, 0, 0, 72 + 5 * Math.sin(t * 7));
  },
  (c, t) => {
    c.fillStyle = verlauf(c, -150, 150, [
      [0, "#081a34"],
      [1, "#0f3a5a"],
    ]);
    c.fillRect(-120, -150, 240, 300);
    handy(c, 0, 4, 1.5, -0.12, 0.8, t);
  },
  (c, t) => {
    // Riesenrad
    c.fillStyle = verlauf(c, -150, 150, [
      [0, "#140a34"],
      [1, "#4a1a5a"],
    ]);
    c.fillRect(-120, -150, 240, 300);
    c.beginPath();
    c.arc(0, -10, 84, 0, TAU);
    c.moveTo(-50, 140);
    c.lineTo(0, -10);
    c.lineTo(50, 140);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 + t * 0.4;
      c.moveTo(0, -10);
      c.lineTo(Math.cos(a) * 84, -10 + Math.sin(a) * 84);
    }
    neon(c, LILA, 3);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8 + t * 0.4;
      c.beginPath();
      c.roundRect(Math.cos(a) * 84 - 10, Math.sin(a) * 84 - 8, 20, 18, 6);
      c.fillStyle = i % 2 ? PINK : GOLD;
      c.fill();
    }
  },
  (c, t) => {
    // Sonne über dem Meer
    c.fillStyle = verlauf(c, -150, 30, [
      [0, "#30104a"],
      [1, "#ff7a50"],
    ]);
    c.fillRect(-120, -150, 240, 180);
    c.beginPath();
    c.arc(0, 30, 52, Math.PI, 0);
    c.fillStyle = "#ffe08a";
    c.fill();
    c.fillStyle = "#1a1040";
    c.fillRect(-120, 30, 240, 120);
    for (let i = 0; i < 7; i++) {
      c.fillStyle = farbe(GOLD, 0.8 - i * 0.1);
      const b = 50 - i * 3 + Math.sin(t * 3 + i) * 12;
      c.fillRect(-b, 38 + i * 15, b * 2, 5);
    }
  },
  (c, t) => {
    // Schirm im Regen
    c.fillStyle = verlauf(c, -150, 150, [
      [0, "#081430"],
      [1, "#16304a"],
    ]);
    c.fillRect(-120, -150, 240, 300);
    for (let i = 0; i < 22; i++) {
      const y = ((hash(i) * 300 + t * 260) % 300) - 150;
      c.fillStyle = farbe(CYAN, 0.5);
      c.fillRect(hash(i * 3) * 240 - 120, y, 2, 18);
    }
    figur(c, "er", -34, 138, 0.3, { h: CYAN, t, dreh: 0.5 });
    figur(c, "sie", 32, 138, 0.29, { h: PINK, t, dreh: -0.5 });
    c.beginPath();
    c.moveTo(0, 60);
    c.lineTo(0, -84);
    neon(c, "#ffffff", 3, 0.8);
    c.beginPath();
    c.moveTo(-96, -44);
    c.bezierCurveTo(-80, -120, 80, -120, 96, -44);
    c.quadraticCurveTo(72, -60, 48, -44);
    c.quadraticCurveTo(24, -60, 0, -44);
    c.quadraticCurveTo(-24, -60, -48, -44);
    c.quadraticCurveTo(-72, -60, -96, -44);
    c.fillStyle = "#a81838";
    c.fill();
    neon(c, ROT, 3.4);
  },
];
export const MOTIVE = MOTIV.length;
const holoLeinwand: C[] = [];
/** weg 0..1: Störung, Zerlegung in Zeilen, Verschwinden */
export const hologramm = (
  c: C,
  x: number,
  y: number,
  s: number,
  breit: number,
  nr: number,
  t: number,
  weg: number,
  a: number,
) => {
  if (weg >= 1 || a <= 0) return;
  const q = (holoLeinwand[nr] ??= leinwand(260, 320));
  q.clearRect(0, 0, 260, 320);
  q.save();
  q.translate(130, 160);
  q.save();
  q.beginPath();
  q.roundRect(-120, -150, 240, 300, 16);
  q.clip();
  MOTIV[nr](q, t);
  q.fillStyle = farbe(BLAU, 0.2);
  q.fillRect(-120, -150, 240, 300);
  q.fillStyle = "rgba(4,8,24,.34)";
  for (let i = -150; i < 150; i += 6) q.fillRect(-120, i, 240, 2.4);
  q.restore();
  q.beginPath();
  q.roundRect(-120, -150, 240, 300, 16);
  neon(q, nr % 2 ? PINK : CYAN, 4);
  q.restore();
  const b = q.canvas,
    flack =
      weg > 0
        ? hash(Math.floor(t * 30) + nr) > weg * 0.8
          ? 1
          : 0.25
        : 0.93 + 0.07 * Math.sin(t * 31 + nr);
  c.save();
  c.globalAlpha *= a * flack * (1 - weg ** 2);
  c.translate(x, y);
  schein(c, 0, 0, 250 * s, nr % 2 ? PINK : CYAN, 0.26);
  c.scale(breit * s, s);
  const n = 32;
  for (let i = 0; i < n; i++) {
    const v =
        weg > 0
          ? (hash(i * 3 + Math.floor(t * 24)) - 0.5) * 420 * weg ** 1.4
          : 0,
      hoch = weg > 0 ? -weg * weg * 260 * hash(i) : 0;
    c.drawImage(
      b,
      0,
      i * 10,
      260,
      10,
      -130 + v,
      -160 + i * 10 + hoch,
      260,
      10.4 * (1 - weg * 0.6),
    );
  }
  c.restore();
};

// ---------- Fortschrittslinie ----------
const SYMBOL: ((c: C) => void)[] = [
  (c) => {
    c.arc(0, 0, 11, 0, TAU);
    c.moveTo(0, -7);
    c.lineTo(0, 0);
    c.lineTo(5, 3);
  },
  (c) => {
    c.roundRect(-7, -12, 14, 24, 3);
    c.moveTo(-2, 8);
    c.lineTo(2, 8);
  },
  (c) => {
    herzPfad(c, 11);
  },
  (c) => {
    herzPfad(c, 11);
    c.moveTo(0, -5);
    c.lineTo(3, -1);
    c.lineTo(-3, 3);
    c.lineTo(0, 9);
  },
  (c) => {
    c.arc(0, 0, 11, 0.6, 4.1);
    c.bezierCurveTo(-3, -4, 1, 6, 9, 6.2);
  },
  (c) => {
    c.roundRect(-12, -10, 24, 20, 3);
    c.moveTo(-11, 6);
    c.lineTo(-4, -1);
    c.lineTo(2, 5);
    c.lineTo(6, 1);
    c.lineTo(11, 6);
    c.moveTo(7, -5);
    c.arc(5, -5, 2, 0, TAU);
  },
  (c) => {
    c.moveTo(-12, 8);
    c.lineTo(12, 8);
    c.moveTo(7, 5);
    c.arc(0, 5, 7, 0, Math.PI, true);
    for (const a of [-2.6, -2.1, -Math.PI / 2, -1.04, -0.54]) {
      c.moveTo(Math.cos(a) * 10, 5 + Math.sin(a) * 10);
      c.lineTo(Math.cos(a) * 14, 5 + Math.sin(a) * 14);
    }
  },
];
const SYMBOLFARBE = [LILA, CYAN, PINK, ROT, BLAU, LILA, GOLD];
export const fortschritt = (
  c: C,
  t: number,
  szenen: number[],
  ende: number,
  impuls: number,
  a: number,
) => {
  const y0 = 1560,
    x = (i: number) => 104 + i * 145.4,
    akt = szenen.filter((s) => t >= s).length - 1,
    naechste = szenen[akt + 1] ?? ende,
    k = (t - szenen[akt]) / (naechste - szenen[akt]),
    px = akt < 6 ? x(akt) + k * 145.4 : x(6) + k * 60,
    wy = (q: number) => y0 + Math.sin(q * 0.011 + t * 0.9) * 5;
  c.save();
  c.globalAlpha = a;
  const linie = (bis: number, h: string | RGB, w: number, an: number) => {
    c.beginPath();
    for (let q = 24; q <= bis; q += 12) c.lineTo(q, wy(q));
    neon(c, h, w, an);
  };
  linie(1056, "#7a6f9c", 2, 0.4);
  linie(px, SYMBOLFARBE[akt], 3.6, 1);
  schein(c, px, wy(px), 46 + impuls * 26, SYMBOLFARBE[akt], 0.9);
  c.beginPath();
  c.arc(px, wy(px), 6, 0, TAU);
  c.fillStyle = "#fff";
  c.fill();
  SYMBOL.forEach((mal, i) => {
    const seit = t - szenen[i],
      an = i === akt ? 1 : 0,
      g =
        i === akt
          ? 1 +
            0.75 * (1 - Math.exp(-6 * seit) * Math.cos(seit * 13)) +
            impuls * 0.12
          : i < akt
            ? 1 + 0.75 * Math.exp(-(t - szenen[i + 1]) * 7)
            : 1,
      h = i <= akt ? SYMBOLFARBE[i] : "#8a82a8";
    c.save();
    c.translate(x(i), wy(x(i)));
    if (an) schein(c, 0, 0, 105 + impuls * 34, h, 0.55);
    c.scale(g, g);
    c.beginPath();
    c.arc(0, 0, 24, 0, TAU);
    c.fillStyle = "#08060f";
    c.fill();
    neon(c, h, 2.6, i <= akt ? 1 : 0.55, an ? 0.8 : 0.2);
    c.beginPath();
    mal(c);
    c.lineJoin = c.lineCap = "round";
    c.strokeStyle = an ? "#fff" : farbe(h, i < akt ? 0.9 : 0.6);
    c.lineWidth = 2.3;
    c.stroke();
    c.restore();
  });
  c.restore();
};
