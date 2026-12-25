/** Die sieben Szenen. Jede zeichnet ihr Bild für den Zeitpunkt t (Sekunden im Video). */
import {
  MOTIVE,
  SCHRIFT,
  digitaluhr,
  handy,
  herz,
  herzSplitter,
  hologramm,
  laterne,
  nachricht,
} from "./dinge";
import { Haltung, blinzeln, figur, gang } from "./figur";
import {
  BLAU,
  C,
  CYAN,
  GOLD,
  H,
  Kamera,
  LILA,
  P2,
  PINK,
  RGB,
  ROT,
  SZ,
  TAU,
  W,
  aus,
  beatNr,
  beatZeit,
  bild,
  clamp,
  farbe,
  feder,
  flaeche,
  funken,
  hash,
  kegel,
  leinwand,
  lerp,
  misch,
  nebel,
  neon,
  poly,
  puls,
  rausch,
  regen,
  schein,
  sm,
  stoss,
  verlauf,
} from "./malen";

const fuell = (
  c: C,
  y0: number,
  y1: number,
  st: [number, string | RGB, number?][],
) => {
  c.fillStyle = verlauf(c, y0, y1, st);
  c.fillRect(-300, y0, W + 600, y1 - y0);
};
/** Boden läuft nach unten ins Schwarz, dort liegt die Fortschrittslinie */
const bodenDunkel = (c: C, y = 1340, bis = 1640, a = 1) =>
  fuell(c, y, H + 200, [
    [0, "#030208", 0],
    [(bis - y) / (H + 200 - y), "#030208", 0.94 * a],
    [1, "#020106", 1],
  ]);
const wolke = (
  c: C,
  x: number,
  y: number,
  b: number,
  h: string | RGB,
  a: number,
) => {
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.moveTo(-b, 0);
  c.bezierCurveTo(
    -b * 1.05,
    -b * 0.2,
    -b * 0.72,
    -b * 0.3,
    -b * 0.56,
    -b * 0.2,
  );
  c.bezierCurveTo(
    -b * 0.5,
    -b * 0.5,
    -b * 0.02,
    -b * 0.54,
    b * 0.08,
    -b * 0.28,
  );
  c.bezierCurveTo(b * 0.26, -b * 0.46, b * 0.62, -b * 0.34, b * 0.6, -b * 0.14);
  c.bezierCurveTo(b * 0.86, -b * 0.22, b * 1.06, -b * 0.08, b, 0);
  c.closePath();
  const g = c.createLinearGradient(0, -b * 0.45, 0, 0);
  g.addColorStop(0, farbe(h, a * 0.5));
  g.addColorStop(1, farbe(h, 0.02));
  c.fillStyle = g;
  c.fill();
  neon(c, h, 2.6, a * 0.55, 0.15);
  c.restore();
};
const leuchtschrift = (
  c: C,
  s: string,
  x: number,
  y: number,
  g: number,
  h: string,
  a: number,
  rot = 0,
) => {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.font = `900 ${g}px ${SCHRIFT}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  c.strokeStyle = farbe(h, 0.24 * a);
  c.lineWidth = g * 0.16;
  c.strokeText(s, 0, 0);
  c.strokeStyle = farbe(h, a);
  c.lineWidth = g * 0.045;
  c.strokeText(s, 0, 0);
  c.fillStyle = farbe(misch(h, "#ffffff", 0.6), a * 0.35);
  c.fillText(s, 0, 0);
  schein(c, 0, 0, g * 1.7, h, 0.3 * a);
  c.restore();
};
const flackern = (t: number, saat: number) =>
  hash(Math.floor(t * 17) + saat * 77) > 0.86 ? 0.25 : 1;

// ---------- 1: Straße um fünf ----------
let spiegel: C | null = null,
  wellen: C | null = null;
const haeuser = (c: C, k: Kamera, t: number, fein: boolean) => {
  for (let i = 8; i >= 0; i--)
    for (const q of [-1, 1]) {
      const z0 = 380 + i * 940,
        z1 = z0 + 800,
        n = i * 2 + (q > 0 ? 1 : 0),
        ho = -(1050 + hash(n + 3) * 1300),
        X = q * 640,
        f = [LILA, BLAU, PINK, CYAN][Math.floor(hash(n * 5) * 4)],
        fern = clamp(1.1 - i * 0.1, 0.25, 1);
      if (z1 < k.z + 60) continue;
      const zv = Math.max(z0, k.z + 60);
      // Stirnseite
      if (z0 > k.z + 60) {
        flaeche(c, k, [
          [X, 0, z0],
          [X, ho, z0],
          [q * 1900, ho, z0],
          [q * 1900, 0, z0],
        ]);
        c.fillStyle = farbe(misch("#0b0918", f, 0.05));
        c.fill();
        neon(c, f, 3, 0.4 * fern, 0.2);
      }
      flaeche(c, k, [
        [X, 0, zv],
        [X, ho, zv],
        [X, ho, z1],
        [X, 0, z1],
      ]);
      const [ax] = k.p(X, 0, zv),
        [bx] = k.p(X, 0, z1),
        g = c.createLinearGradient(ax, 0, bx, 0);
      g.addColorStop(0, farbe(misch("#070612", f, 0.05)));
      g.addColorStop(1, farbe(misch("#0d0a20", f, 0.16)));
      c.fillStyle = g;
      c.fill();
      neon(c, f, 3.4, 0.75 * fern, 0.4);
      const reihen = Math.floor(-ho / 190);
      for (let r = 1; r < reihen; r++)
        for (let s = 0; s < 4; s++) {
          const w = hash(n * 41 + r * 7 + s * 3),
            zf = z0 + 70 + s * 180,
            y = -r * 190 - 60;
          if (zf < k.z + 80) continue;
          flaeche(c, k, [
            [X, y, zf],
            [X, y - 105, zf],
            [X, y - 105, zf + 100],
            [X, y, zf + 100],
          ]);
          if (w > 0.7) {
            const an =
              (0.5 + 0.5 * hash(w * 99)) *
              fern *
              (hash(w * 31) > 0.9 ? flackern(t, n) : 1);
            c.fillStyle = farbe(
              w > 0.92 ? CYAN : w > 0.86 ? PINK : "#ffb45e",
              0.72 * an,
            );
            c.fill();
          } else if (fein) {
            c.strokeStyle = farbe(f, 0.22 * fern);
            c.lineWidth = 1.6;
            c.stroke();
          }
        }
      // Ladenfront
      flaeche(c, k, [
        [X, -20, Math.max(z0 + 90, k.z + 70)],
        [X, -170, Math.max(z0 + 90, k.z + 70)],
        [X, -170, z0 + 620],
        [X, -20, z0 + 620],
      ]);
      c.fillStyle = farbe(f, 0.12 * fern);
      c.fill();
      neon(c, f, 2.6, 0.5 * fern, 0.2);
    }
  for (let i = 6; i >= 0; i--)
    for (const q of [-1, 1]) {
      const z = 1150 + i * 1080 + (q > 0 ? 500 : 0);
      if (z < k.z + 140) continue;
      const [x, y, s] = k.p(q * 470, 0, z),
        an =
          (i === 0 && q > 0 ? flackern(t, 5) * flackern(t + 9, 2) : 1) *
          (0.86 + 0.24 * puls(t));
      laterne(
        c,
        x,
        y,
        k.spiegel ? s : s,
        -q,
        an,
        i % 2 ? "#ffb060" : "#ffc98a",
      );
    }
};
export const strasse = (c: C, t: number) => {
  const k = new Kamera(),
    u = t - SZ[0],
    d = SZ[1] - SZ[0];
  const zu = sm(0, d, u);
  k.z = lerp(-520, 640, zu);
  k.y = lerp(-560, -400, zu);
  k.x = Math.sin(u * 0.5) * 50;
  const hori = k.p(0, 0, 90000)[1];
  fuell(c, -200, hori, [
    [0, "#05050f"],
    [0.6, "#110a2c"],
    [1, "#3a1550"],
  ]);
  for (let i = 0; i < 46; i++)
    schein(
      c,
      hash(i) * W,
      hash(i * 2.2) * 620,
      7,
      "#cfe0ff",
      0.4 + 0.4 * Math.sin(t * 2 + i),
    );
  for (let i = 0; i < 5; i++)
    wolke(
      c,
      ((hash(i * 3) * 1500 + t * (9 + i * 3)) % 1500) - 200,
      300 + i * 84,
      190 + 50 * hash(i),
      misch(LILA, BLAU, hash(i)),
      0.42,
    );
  schein(
    c,
    540 - k.x * 0.2,
    hori - 40,
    620,
    "#ff3f86",
    0.4 + 0.18 * puls(t),
    330,
  );
  // nasse Straße
  fuell(c, hori, H + 200, [
    [0, "#2a1140"],
    [0.12, "#120a24"],
    [0.5, "#080612"],
    [1, "#030208"],
  ]);
  haeuserSpiegel(c, k, t, hori);
  haeuser(c, k, t, true);
  // Bordstein und Mittelstreifen
  for (const x of [-430, 430]) {
    flaeche(
      c,
      k,
      [
        [x, 0, k.z + 70],
        [x, 0, 9000],
      ],
      false,
    );
    neon(c, LILA, 3.4, 0.7);
  }
  for (let i = 0; i < 16; i++) {
    const z = 300 + i * 420;
    if (z < k.z + 90) continue;
    flaeche(c, k, [
      [-9, 0, z],
      [9, 0, z],
      [9, 0, z + 190],
      [-9, 0, z + 190],
    ]);
    c.fillStyle = farbe("#d9c8ff", 0.2);
    c.fill();
  }
  // Oberleitungen
  for (const [z, y] of [
    [1500, -1150],
    [2500, -1250],
    [900, -1240],
  ]) {
    if (z < k.z + 100) continue;
    const a = k.p(-640, y, z),
      b = k.p(640, y - 60, z);
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.quadraticCurveTo(
      (a[0] + b[0]) / 2,
      a[1] + 150 * a[2] + Math.sin(t + z) * 6,
      b[0],
      b[1],
    );
    c.strokeStyle = "rgba(20,16,40,.95)";
    c.lineWidth = 5 * a[2];
    c.stroke();
  }
  // Leuchtreklamen
  const [sx, sy, ss] = k.p(-500, -610, 1400);
  leuchtschrift(
    c,
    "АПТЕКА",
    sx,
    sy,
    96 * ss,
    "#4dffb0",
    0.95 * flackern(t * 0.7, 3),
    -0.05,
  );
  const [tx, ty, ts] = k.p(515, -760, 1750);
  leuchtschrift(
    c,
    "24 ЧАСА",
    tx,
    ty,
    100 * ts,
    ROT,
    0.85 + 0.3 * puls(t),
    0.05,
  );
  const [ux, uy, us] = k.p(-440, -500, 2700);
  leuchtschrift(c, "КАФЕ", ux, uy, 120 * us, GOLD, 0.9);
  nebel(c, t, hori + 70, 230, "#7a4ad0", 0.17, 26);

  // Schritte liegen auf den Beats, jeder Tritt schickt einen Lichtring über den Boden
  const b = beatNr(t),
    z = lerp(1900, 1610, u / d),
    [fx, fy, fs] = k.p(0, 0, z);
  for (let i = 0; i < 3; i++) {
    const n = Math.floor(b) - i,
      al = (b - n) / 2.4;
    if (n < 0 || al > 1) continue;
    c.beginPath();
    c.ellipse(
      fx + (n % 2 ? 34 : -34) * fs,
      fy,
      (50 + 250 * aus(al)) * fs,
      (12 + 52 * aus(al)) * fs,
      0,
      0,
      TAU,
    );
    neon(c, n % 2 ? CYAN : ROT, 3, (1 - al) * 0.85);
  }
  const ph = b * Math.PI,
    p: Haltung = {
      ...gang(ph),
      h: LILA,
      h2: "#ff5c86",
      t,
      kopf: [0, 5 + 3 * Math.cos(ph * 2)],
      kippen: 0.03 * Math.sin(ph),
      dreh: 0.35 * sm(3.2, 4, u) * (1 - sm(5.6, 6.4, u)) - 0.14,
      blick: [0, 0.55],
      lid: Math.max(0.12, blinzeln(t, 1)),
      traurig: 0.75,
      wind: Math.sin(t * 2) * 0.25,
    };
  c.save();
  c.translate(fx, fy);
  c.scale(1, -1);
  c.globalAlpha = 0.22;
  figur(c, "er", 0, 0, fs * 1.02, { ...p, neige: -(p.neige ?? 0) });
  c.restore();
  schein(c, fx, fy - 300 * fs, 440 * fs, "#7a3cff", 0.2);
  figur(c, "er", fx, fy, fs * 1.02, p);

  // Aufprall der Tropfen
  c.beginPath();
  for (let i = 0; i < 60; i++) {
    const q = Math.floor(t * 3.4 + hash(i)) + i * 17,
      al = (t * 3.4 + hash(i)) % 1,
      wz = k.z + 260 + hash(q) ** 2 * 2600,
      [x, y, s] = k.p((hash(q * 3) - 0.5) * 1500, 0, wz);
    c.moveTo(x + 46 * al * s, y);
    c.ellipse(x, y, 46 * al * s, 11 * al * s, 0, 0, TAU);
  }
  c.strokeStyle = farbe("#b9c6ff", 0.3);
  c.lineWidth = 2;
  c.stroke();
  bodenDunkel(c, 1390, 1680);
  regen(c, t, "#b4c8ff", 0.85, 0.12);
};
/** Spiegelung im nassen Asphalt: gespiegelte Welt, weich und in Wellen versetzt */
const haeuserSpiegel = (c: C, k: Kamera, t: number, hori: number) => {
  spiegel ??= leinwand(W / 2, H / 2);
  wellen ??= leinwand(W / 2, H / 2);
  const s = spiegel,
    o = wellen;
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.clearRect(0, 0, W / 2, H / 2);
  s.scale(0.5, 0.5);
  k.spiegel = true;
  haeuser(s, k, t, false);
  k.spiegel = false;
  o.clearRect(0, 0, W / 2, H / 2);
  const h0 = Math.floor(hori / 2);
  for (let y = h0; y < H / 2; y++) {
    const tief = (y - h0) / 400,
      v =
        (Math.sin(y * 0.16 + t * 3.1) * 9 +
          Math.sin(y * 0.37 - t * 2.2) * 4 +
          rausch(y * 0.07 + t * 1.6) * 12) *
        tief;
    o.drawImage(s.canvas, 0, y, W / 2, 1, v, y, W / 2, 1);
  }
  c.save();
  c.beginPath();
  c.rect(-300, hori, W + 600, H);
  c.clip();
  c.globalCompositeOperation = "screen";
  c.filter = "blur(5px)";
  c.globalAlpha = 0.72;
  c.drawImage(o.canvas, 0, 0, W, H);
  c.restore();
};

// ---------- 2: Zimmer, Handy, alte Nachrichten ----------
const NACHRICHTEN: [string, boolean, number, number, number, number][] = [
  // Text, von ihm?, Beat, x, y, Größe
  ["Ты спишь?", false, 18, -300, -345, 0.92],
  ["Скучаю по тебе", true, 20, 262, -330, 0.86],
  ["Доброе утро", false, 21.5, -318, -200, 0.86],
  ["Ты где?", true, 23, 318, -170, 0.9],
  ["Навсегда?", false, 24.5, -352, -50, 0.8],
];
export const zimmer = (c: C, t: number) => {
  const u = t - SZ[1],
    d = SZ[2] - SZ[1],
    k = new Kamera(),
    rein = sm(d - 1.15, d, u) ** 2;
  k.f = 1080;
  k.z = lerp(-190, 60, sm(0, d, u)) + rein * 640;
  k.x = Math.sin(u * 0.6 - 0.8) * 60 * (1 - rein);
  k.y = lerp(-470, -430, u / d) + rein * 90;
  const zw = 1500,
    B = 760,
    D = -1500;
  // Rückwand, Seitenwände, Decke, Boden
  c.fillStyle = "#060610";
  c.fillRect(-300, -300, W + 600, H + 600);
  const wand = (p: [number, number, number][], a: string, e = 0.5) => {
    flaeche(c, k, p);
    c.fillStyle = a;
    c.fill();
    neon(c, "#3f6bff", 3, e, 0.2);
  };
  const vz = k.z + 70;
  const [, wy0] = k.p(0, D, zw),
    [, wy1] = k.p(0, 0, zw);
  flaeche(c, k, [
    [-B, D, zw],
    [B, D, zw],
    [B, 0, zw],
    [-B, 0, zw],
  ]);
  c.fillStyle = verlauf(c, wy0, wy1, [
    [0, "#070a1e"],
    [0.7, "#10143a"],
    [1, "#171240"],
  ]);
  c.fill();
  neon(c, "#3f6bff", 3.4, 0.6, 0.2);
  wand(
    [
      [-B, D, vz],
      [-B, D, zw],
      [-B, 0, zw],
      [-B, 0, vz],
    ],
    "#080a1c",
  );
  wand(
    [
      [B, D, vz],
      [B, D, zw],
      [B, 0, zw],
      [B, 0, vz],
    ],
    "#080a1c",
  );
  wand(
    [
      [-B, 0, vz],
      [-B, 0, zw],
      [B, 0, zw],
      [B, 0, vz],
    ],
    "#0a0a1c",
    0.4,
  );
  for (let i = -5; i <= 5; i++) {
    flaeche(
      c,
      k,
      [
        [i * 140, 0, vz],
        [i * 140, 0, zw],
      ],
      false,
    );
    c.strokeStyle = farbe(BLAU, 0.13);
    c.lineWidth = 2;
    c.stroke();
  }
  // Fenster mit Stadt, Mond und Regentropfen
  const [fx, fy, fs] = k.p(-330, -980, zw);
  c.save();
  c.translate(fx, fy);
  c.scale(fs, fs);
  c.save();
  c.beginPath();
  c.rect(-220, -290, 440, 580);
  c.clip();
  c.fillStyle = verlauf(c, -290, 290, [
    [0, "#0a1240"],
    [0.6, "#2b1a68"],
    [1, "#7a2a78"],
  ]);
  c.fillRect(-220, -290, 440, 580);
  schein(c, 96, -170, 200, "#bcd4ff", 0.7);
  c.beginPath();
  c.arc(96, -170, 44, 0, TAU);
  c.fillStyle = "#eef3ff";
  c.fill();
  for (let i = 0; i < 9; i++) {
    const h = 130 + hash(i * 4) * 210,
      x = -230 + i * 54 - k.x * 0.22;
    c.fillStyle = "#070718";
    c.fillRect(x, 290 - h, 50, h);
    for (let j = 0; j < h / 24 - 1; j++)
      for (const m of [8, 28])
        if (hash(i * 9 + j * 3 + m) > 0.55) {
          c.fillStyle = farbe(hash(i + j) > 0.8 ? PINK : "#ffc070", 0.85);
          c.fillRect(x + m, 304 - h + j * 24, 12, 11);
        }
  }
  for (let i = 0; i < 26; i++) {
    const v = 26 + hash(i) * 120,
      y = ((hash(i * 7) * 620 + t * v) % 620) - 310,
      x = hash(i * 3) * 430 - 215 + Math.sin(y * 0.05 + i) * 5;
    c.strokeStyle = "rgba(170,205,255,.35)";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, y - v * 0.35);
    c.lineTo(x, y);
    c.stroke();
    c.beginPath();
    c.arc(x, y, 4.6, 0, TAU);
    c.fillStyle = "rgba(225,238,255,.85)";
    c.fill();
  }
  c.restore();
  c.beginPath();
  c.rect(-220, -290, 440, 580);
  c.moveTo(0, -290);
  c.lineTo(0, 290);
  c.moveTo(-220, -40);
  c.lineTo(220, -40);
  neon(c, "#7fb4ff", 7, 1);
  for (const q of [-1, 1]) {
    c.beginPath();
    c.moveTo(q * 300, -340);
    c.lineTo(q * 170, -340);
    c.bezierCurveTo(
      q * (215 + 8 * Math.sin(t)),
      -120,
      q * 200,
      100,
      q * (250 + 10 * Math.sin(t * 0.9)),
      350,
    );
    c.lineTo(q * 318, 350);
    c.closePath();
    c.fillStyle = "#1a0f38";
    c.fill();
    neon(c, LILA, 4, 0.8, 0.3);
  }
  c.restore();
  // Mondlicht fällt ins Zimmer
  c.save();
  c.globalCompositeOperation = "lighter";
  const ml = c.createLinearGradient(fx, fy, fx + 500, fy + 1000);
  ml.addColorStop(0, farbe("#6f9cff", 0.2));
  ml.addColorStop(1, farbe("#6f9cff", 0));
  c.fillStyle = ml;
  poly(
    c,
    [
      [fx - 170 * fs, fy + 250 * fs],
      [fx + 200 * fs, fy - 260 * fs],
      [fx + 980 * fs, fy + 900 * fs],
      [fx + 330 * fs, fy + 1120 * fs],
    ],
    true,
  );
  c.fill();
  c.restore();
  // Poster und Lichterkette
  for (const [x, y, b, h, f, i] of [
    [250, -1080, 210, 280, PINK, 0],
    [530, -960, 190, 250, CYAN, 1],
    [380, -720, 150, 130, GOLD, 2],
  ] as const) {
    const [px, py, ps] = k.p(x, y, zw);
    c.save();
    c.translate(px, py);
    c.scale(ps, ps);
    c.rotate((i - 1) * 0.05);
    c.beginPath();
    c.rect(-b / 2, -h / 2, b, h);
    c.fillStyle = farbe(misch("#0a0818", f, 0.13));
    c.fill();
    neon(c, f, 4, 0.75, 0.3);
    if (i === 0) {
      c.beginPath();
      c.arc(0, -30, 56, 0, TAU);
      c.moveTo(0, -30);
      c.arc(0, -30, 18, 0, TAU);
      c.moveTo(-60, 78);
      c.lineTo(60, 78);
      c.moveTo(-36, 104);
      c.lineTo(36, 104);
    } else if (i === 1)
      for (let j = 0; j < 7; j++) {
        const q = 24 + 60 * hash(j * 3 + 1) * (0.7 + 0.5 * puls(t));
        c.moveTo(-60 + j * 20, -q);
        c.lineTo(-60 + j * 20, q);
      }
    else {
      c.moveTo(-50, 40);
      c.lineTo(-10, -20);
      c.lineTo(20, 20);
      c.lineTo(36, 0);
      c.lineTo(58, 40);
    }
    neon(c, f, 3.4, 0.6, 0.3);
    c.restore();
  }
  c.beginPath();
  const kette: P2[] = [];
  for (let i = 0; i <= 24; i++) {
    const [x, y] = k.p(
      -740 + i * 61,
      -1390 + Math.sin((i / 24) * Math.PI * 3) ** 2 * 80,
      zw - 10,
    );
    c.lineTo(x, y);
    kette.push([x, y]);
  }
  c.strokeStyle = "#1c2350";
  c.lineWidth = 3;
  c.stroke();
  kette.forEach(([x, y], i) => {
    const f = [GOLD, PINK, CYAN][i % 3],
      an = 0.4 + 0.6 * (Math.floor(beatNr(t)) % 3 === i % 3 ? 1 : 0.2);
    schein(c, x, y + 8, 34, f, 0.75 * an);
    c.beginPath();
    c.arc(x, y + 8, 5, 0, TAU);
    c.fillStyle = farbe(misch(f, "#ffffff", 0.5), an);
    c.fill();
  });
  // Bett: Kopfteil, Matratze, Decke
  const bx = 60;
  flaeche(c, k, [
    [bx - 470, -520, zw - 20],
    [bx + 470, -520, zw - 20],
    [bx + 470, 0, zw - 20],
    [bx - 470, 0, zw - 20],
  ]);
  c.fillStyle = "#0d0c24";
  c.fill();
  neon(c, LILA, 4.4, 0.9);
  for (const q of [-1, 1]) {
    const [x, y, s] = k.p(bx + q * 215, -330, zw - 90);
    c.beginPath();
    c.roundRect(x - 165 * s, y - 62 * s, 330 * s, 130 * s, 46 * s);
    c.fillStyle = "#1a1c48";
    c.fill();
    neon(c, "#8fb0ff", 4, 0.85);
  }
  flaeche(c, k, [
    [bx - 450, -250, 1020],
    [bx + 450, -250, 1020],
    [bx + 450, -270, zw - 40],
    [bx - 450, -270, zw - 40],
  ]);
  c.fillStyle = "#15173e";
  c.fill();
  neon(c, "#6f8cff", 4, 0.9);
  flaeche(c, k, [
    [bx - 450, -250, 1020],
    [bx + 450, -250, 1020],
    [bx + 450, -40, 1020],
    [bx - 450, -40, 1020],
  ]);
  const [, by0] = k.p(0, -250, 1020),
    [, by1] = k.p(0, -40, 1020);
  c.fillStyle = verlauf(c, by0, by1, [
    [0, "#20225a"],
    [1, "#0a0a22"],
  ]);
  c.fill();
  neon(c, "#6f8cff", 4.4, 1);
  for (let i = -3; i <= 3; i++) {
    const [x0, y0] = k.p(bx + i * 128, -246, 1020),
      [x1, y1] = k.p(bx + i * 128 + 18, -44, 1020);
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo(x0 + 22, (y0 + y1) / 2, x1, y1);
    c.strokeStyle = farbe("#8fa6ff", 0.32);
    c.lineWidth = 3;
    c.stroke();
  }
  // Teppich
  const [ex, ey, es] = k.p(0, 0, 900);
  for (const [r, f] of [
    [430, ROT],
    [360, GOLD],
    [280, LILA],
  ] as const) {
    c.beginPath();
    c.ellipse(ex, ey, r * es, r * 0.23 * es, 0, 0, TAU);
    neon(c, f, 3.4, 0.55, 0.25);
  }
  // Nachttisch mit Wecker
  const [nx, ny, ns] = k.p(620, 0, 1150);
  c.beginPath();
  c.roundRect(nx - 95 * ns, ny - 260 * ns, 190 * ns, 256 * ns, 12 * ns);
  c.fillStyle = "#0c0b20";
  c.fill();
  neon(c, LILA, 4, 0.8);
  c.beginPath();
  c.roundRect(nx - 84 * ns, ny - 346 * ns, 168 * ns, 84 * ns, 14 * ns);
  c.fillStyle = "#0a0612";
  c.fill();
  neon(c, ROT, 3, 0.7);
  digitaluhr(
    c,
    nx,
    ny - 304 * ns,
    46 * ns,
    "04:58",
    ROT,
    1,
    Math.floor(t * 2) % 2 ? 1 : 0.15,
  );

  // Er sitzt auf der Bettkante und liest
  const [x, y, s] = k.p(0, 0, 960),
    g = s * 1.16,
    atem = Math.sin(t * 2.1) * 3,
    wisch = Math.sin(t * 5) * 4 * sm(0.4, 0.8, rausch(t * 1.3)),
    seufz = sm(2.4, 3.1, u) * (1 - sm(3.9, 4.6, u)),
    hx = x,
    hy = y - (272 - atem) * g;
  schein(c, hx, hy - 60 * g, 520 * g, "#3fb8ff", 0.34 + 0.12 * puls(t));
  figur(c, "er", x, y, g, {
    h: "#5fa8ff",
    h2: "#9fd8ff",
    t,
    huefte: [0, -22],
    knieL: [-66, -196],
    knieR: [66, -196],
    fussL: [-54, 0],
    fussR: [56, 2],
    neige: 0.012 * Math.sin(t),
    kopf: [0, 26 + atem + seufz * 9],
    kippen: 0.05 * Math.sin(t * 0.8) + seufz * 0.06,
    dreh: 0.05,
    handL: [-32, -232 + atem],
    handR: [32, -230 + atem + wisch],
    blick: [0, 1.1],
    lid: Math.max(0.24, blinzeln(t, 2)),
    traurig: 0.95,
    traene: u > 3.2 ? (u - 3.2) * 0.55 : 0,
    licht: ["#58d0ff", 0.85],
  });
  // Lichtkegel aus dem Handy trägt die Nachrichten
  c.save();
  c.translate(0, 2 * (hy - 40 * g));
  c.scale(1, -1);
  kegel(
    c,
    hx,
    hy - 40 * g,
    34 * g,
    430 * g,
    780 * g,
    "#59cfff",
    0.2 + 0.08 * puls(t),
  );
  c.restore();
  handy(c, hx, hy + 8 * g, 0.74 * g, 0.03 * Math.sin(t), 1, t, false);
  const nb = beatNr(t);
  NACHRICHTEN.forEach(([text, mein, ab, mx, my, gr], i) => {
    const al = (nb - ab) * 0.545,
      weg = sm(d - 1, d - 0.35, u);
    if (al <= 0) return;
    const f = aus(al / 1.1),
      px = lerp(
        hx,
        540 + mx + Math.sin(t * 0.9 + i * 2) * 14 - k.x * (0.4 + i * 0.12),
        f,
      ),
      py = lerp(hy, 1010 + my - al * 7 + Math.cos(t * 1.1 + i) * 10, f);
    nachricht(
      c,
      lerp(px, hx, weg),
      lerp(py, hy, weg),
      gr * (1 - weg * 0.8),
      text,
      mein,
      clamp(feder(al, 1.6, 5), 0, 1.2),
      (i % 2 ? 0.05 : -0.05) + 0.02 * Math.sin(t + i),
      1 - weg,
    );
  });
  // Nebel zieht durch das Zimmer und um seine Hände
  nebel(c, t, 1290, 230, "#6f7cff", 0.2, 46, 3);
  nebel(c, t, hy + 60, 120, "#8fd8ff", 0.08 + 0.06 * sm(1.6, 3, u), -60, 7);
  funken(c, t, 26, [CYAN, LILA], 0.5, 2, 20);
  bodenDunkel(c, 1400, 1690);
  // Eintauchen in das Licht des Handys
  if (rein > 0) {
    schein(c, hx, hy, 300 + 1500 * rein, "#ffb070", rein * 0.95);
    schein(c, hx, hy, 200 + 1300 * rein, "#ff5fa0", rein * 0.7);
  }
};

// ---------- 3 und 4: Erinnerung und Bruch ----------
export const RISS1 = beatZeit(41),
  BRUCH = beatZeit(44);
/** Zeit nach dem Bruch: schnell, dann Zeitlupe, dann wieder schnell */
const gedehnt = (q: number) =>
  q < 0.16
    ? q * 1.9
    : q < 1.5
      ? 0.304 + (q - 0.16) * 0.42
      : 0.867 + (q - 1.5) * 1.25;

let siePunkte: { x: number; y: number; h: RGB; w: number }[] | null = null,
  sieBild: C | null = null;
const SIE_B = 460,
  SIE_H = 720;
export const erinnerung = (c: C, t: number) => {
  const u = t - SZ[2],
    k = new Kamera(),
    kalt = clamp(
      0.14 * Math.floor(clamp(beatNr(t) - 40, 0, 3)) * (t >= RISS1 ? 1 : 0) +
        sm(BRUCH, BRUCH + 0.5, t) * 0.9,
    ),
    F = (w: string, q: string) => misch(w, q, kalt),
    nach = t - BRUCH,
    q = gedehnt(Math.max(0, nach));
  k.z =
    lerp(-260, 60, sm(0, RISS1 - SZ[2], u)) +
    90 * sm(RISS1, BRUCH, t) -
    230 * sm(0.1, 3, nach);
  k.x = lerp(-90, 60, sm(0, SZ[4] - SZ[2], u));
  k.y = -430;
  const hz = 1010;
  fuell(c, -250, hz, [
    [0, F("#160a34", "#04060f")],
    [0.45, F("#5a1a5e", "#0a1030")],
    [0.78, F("#d8485e", "#1a2458")],
    [1, F("#ffb45a", "#2f4a8a")],
  ]);
  const son: P2 = [540 - k.x * 0.25, 905 + kalt * 70];
  // Sonnenstrahlen
  c.save();
  c.translate(...son);
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + t * 0.06,
      b = 0.05 + 0.04 * hash(i),
      g = c.createRadialGradient(0, 0, 120, 0, 0, 1000);
    g.addColorStop(
      0,
      farbe(F("#ffcf80", "#5f8cff"), (0.2 + 0.14 * puls(t)) * (1 - kalt * 0.6)),
    );
    g.addColorStop(1, farbe("#ff8060", 0));
    c.fillStyle = g;
    poly(
      c,
      [
        [0, 0],
        [Math.cos(a - b) * 1100, Math.sin(a - b) * 1100],
        [Math.cos(a + b) * 1100, Math.sin(a + b) * 1100],
      ],
      true,
    );
    c.fill();
  }
  c.restore();
  schein(c, son[0], son[1], 640, F("#ff9a50", "#3a62d0"), 0.62 - kalt * 0.3);
  c.beginPath();
  c.arc(son[0], son[1], 168, 0, TAU);
  c.fillStyle = verlauf(c, son[1] - 168, son[1] + 168, [
    [0, F("#fff3c4", "#c6d8ff")],
    [1, F("#ff9d50", "#5a78c8")],
  ]);
  c.globalAlpha = 1 - kalt * 0.45;
  c.fill();
  c.globalAlpha = 1;
  for (let i = 0; i < 7; i++)
    wolke(
      c,
      ((hash(i * 5) * 1700 + t * (10 + 5 * i)) % 1700) - 300 - k.x * 0.4,
      420 + hash(i * 2) * 400,
      130 + 110 * hash(i * 8),
      F(i % 2 ? "#ff8fae" : "#ffd08a", i % 2 ? "#5a70c0" : "#4a5aa0"),
      0.62,
    );
  // Meer
  fuell(c, hz, 1420, [
    [0, F("#ff9a5a", "#25407c")],
    [0.35, F("#8a2c62", "#101c48")],
    [1, F("#2a0f36", "#070a1c")],
  ]);
  for (let i = 0; i < 26; i++) {
    const y = hz + 4 + (i / 26) ** 1.5 * 200,
      b = (150 - i * 2 + 60 * Math.sin(t * 2.4 + i * 1.9)) * (0.6 + i * 0.05);
    c.fillStyle = farbe(F("#ffe0a0", "#a9c4ff"), 0.6 - i * 0.016 - kalt * 0.2);
    c.fillRect(son[0] - b + 26 * Math.sin(i * 3 + t), y, b * 2, 2 + i * 0.22);
  }
  // ferne Hügel
  for (const [y, h, f, m] of [
    [1016, 90, F("#7a2560", "#101a40"), 0.5],
    [1040, 60, F("#4a1648", "#0b1230"), 0.8],
  ] as const) {
    c.beginPath();
    c.moveTo(-100, 1420);
    for (let x = -100; x <= 1200; x += 30) {
      const r = Math.abs(x - 540) / 540;
      c.lineTo(
        x - k.x * m,
        y + 20 - h * r * r * (1.1 + 0.5 * rausch(x * 0.008, y)),
      );
    }
    c.lineTo(1200, 1420);
    c.fillStyle = farbe(f);
    c.fill();
    neon(c, F("#ff7aa0", "#4a6cd0"), 3, 0.55, 0.2);
  }
  // Wiese
  const wy = (x: number) => k.p(0, 0, 1500)[1] + 14 * Math.sin(x * 0.006 + 1);
  c.beginPath();
  c.moveTo(-60, H);
  for (let x = -60; x <= 1140; x += 30) c.lineTo(x, wy(x));
  c.lineTo(1140, H);
  c.fillStyle = verlauf(c, wy(0) - 20, 1700, [
    [0, F("#4a1a44", "#0f1836")],
    [0.3, F("#220d2a", "#080c20")],
    [1, "#030208"],
  ]);
  c.fill();
  neon(c, F("#ffb070", "#6f94ff"), 3.6, 0.9);
  for (let i = 0; i < 120; i++) {
    const z = 900 + hash(i) * 600,
      [x, y, s] = k.p((hash(i * 3) - 0.5) * 1500, 0, z),
      w = Math.sin(t * 1.8 + x * 0.01) * 10 * s,
      h = (24 + 34 * hash(i * 7)) * s;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + w * 0.2, y - h * 0.6, x + w, y - h);
    c.strokeStyle = farbe(F("#ff9a80", "#5a80e0"), 0.55);
    c.lineWidth = 2.6;
    c.stroke();
    if (i % 5 === 0) {
      c.beginPath();
      c.arc(x + w, y - h, 5 * s, 0, TAU);
      c.fillStyle = farbe(F(i % 2 ? "#ffd27a" : "#ff7fb8", "#8fa8ff"));
      c.fill();
      schein(c, x + w, y - h, 26 * s, F(i % 2 ? GOLD : PINK, BLAU), 0.5);
    }
  }
  // zwei Bäume mit Lichterkette rahmen das Bild
  for (const m of [-1, 1]) {
    const [bx, by, bs] = k.p(m * 610, 0, 1330);
    c.save();
    c.translate(bx, by);
    c.scale(bs * m, bs);
    c.beginPath();
    c.moveTo(30, 0);
    c.bezierCurveTo(10, -260, 50, -420, 10, -760);
    c.lineTo(70, -760);
    c.bezierCurveTo(90, -420, 66, -240, 110, 0);
    c.closePath();
    c.fillStyle = "#0b0612";
    c.fill();
    neon(c, F("#ff9a70", "#4a68c0"), 4, 0.7, 0.2);
    for (let i = 0; i < 9; i++) {
      const a = hash(i * 3 + m) * TAU,
        r = 60 + 150 * hash(i * 5 + m),
        w = Math.sin(t * 1.3 + i) * 8;
      c.beginPath();
      c.ellipse(
        30 + Math.cos(a) * r + w,
        -850 + Math.sin(a) * r * 0.75,
        130,
        104,
        0,
        0,
        TAU,
      );
      c.fillStyle = farbe(F("#3a0f34", "#0a1230"), 0.92);
      c.fill();
      neon(
        c,
        F(i % 2 ? "#ff6a8a" : "#ff9f60", i % 2 ? "#3f5cc0" : "#5a7ad8"),
        3.2,
        0.5,
        0.2,
      );
    }
    c.restore();
  }
  const l0 = k.p(-600, -760, 1330),
    l1 = k.p(600, -760, 1330);
  for (let i = 0; i <= 20; i++) {
    const f = i / 20,
      x = lerp(l0[0], l1[0], f),
      y = l0[1] + Math.sin(f * Math.PI) * 130 + Math.sin(t * 1.6 + i * 0.6) * 4,
      an =
        kalt > 0.5
          ? hash(i) > 0.75
            ? flackern(t, i) * 0.5
            : 0.08
          : 0.75 + 0.35 * puls(t);
    schein(c, x, y, 52, F(GOLD, BLAU), 0.65 * an);
    c.beginPath();
    c.arc(x, y, 7, 0, TAU);
    c.fillStyle = farbe(F("#fff0c8", "#a8beff"), clamp(an + 0.1));
    c.fill();
  }

  // Figuren: sie gehen aufeinander zu, das Herz schwebt zwischen ihnen
  const nah = sm(0.2, 3.2, u),
    ab = lerp(330, 218, nah),
    [ex, ey, s0] = k.p(-ab, 0, 1130),
    [sx, sy] = k.p(ab, 0, 1130),
    s = s0 * 1.04,
    b = beatNr(t),
    wipp = Math.sin(b * Math.PI) ** 2 * 7 * (1 - kalt),
    geht = 1 - sm(2.6, 3.2, u),
    hub = 1 - sm(0, 2.4, nach);
  const hrz: P2 = [(ex + sx) / 2, ey - 400 * s - Math.sin(t * 1.7) * 14];
  const schritt = geht > 0.02 ? gang(b * Math.PI, geht) : {};
  const reich = sm(1.4, 2.8, u) * hub,
    froh = u > 1.6 && t < RISS1,
    schreck = t >= RISS1 && nach < 0.1;
  for (const [x, y] of [
    [ex, ey],
    [sx, sy],
  ]) {
    if (x === sx && nach > 1.4) continue;
    c.beginPath();
    c.ellipse(x, y + 4, 150 * s, 32 * s, 0, 0, TAU);
    neon(c, F(x === ex ? GOLD : PINK, CYAN), 3, 0.35 + 0.5 * puls(t), 0.4);
  }
  const zitt = schreck ? (hash(Math.floor(t * 40)) - 0.5) * 5 : 0;
  figur(c, "er", ex + zitt, ey, s, {
    h: F(GOLD, "#4f9dff"),
    h2: F("#ff6fa8", "#7fd4ff"),
    t,
    ...schritt,
    huefte: [0, -wipp + 14 * sm(1.6, 3, nach)],
    dreh: lerp(0.75, 0.2, sm(1.6, 2.8, nach)),
    kippen: 0.07 * Math.sin(t * 1.4) * (1 - kalt) + 0.06 * kalt,
    kopf: [6, wipp * 0.3 + 22 * sm(1.4, 2.8, nach)],
    neige: 0.05 * reich + 0.1 * sm(0, 0.5, nach) * hub,
    handR: [
      lerp(108, 134, reich),
      lerp(-196, -292, reich) + 8 * Math.sin(t * 2),
    ],
    handL: [-104, lerp(-196, -186, kalt)],
    augen: froh ? "froh" : "normal",
    blick: [0.6, nach > 1.8 ? 1 : 0],
    lid: froh ? 0 : Math.max(nach > 1.6 ? 0.25 : 0, blinzeln(t, 3)),
    traurig: sm(BRUCH - 0.4, BRUCH + 0.6, t),
    traene: nach > 1.2 ? (nach - 1.2) * 0.6 : 0,
    licht: [F(PINK, BLAU), 0.55 * (1 - kalt * 0.7)],
    wind: 0.2 * Math.sin(t * 1.3) + 0.4 * stoss(t, BRUCH, 2),
  });
  const sie: Haltung = {
    h: F(PINK, "#c07aff"),
    h2: F("#ff9ad0", "#8f9aff"),
    t,
    ...(geht > 0.02 ? gang(b * Math.PI + Math.PI, geht) : {}),
    huefte: [0, -(Math.sin(b * Math.PI + 1) ** 2) * 7 * (1 - kalt)],
    dreh: -0.75,
    kippen: -0.07 * Math.sin(t * 1.4 + 1) * (1 - kalt),
    kopf: [-5, 0],
    neige: -0.05 * reich,
    handL: [
      lerp(-104, -130, reich),
      lerp(-190, -286, reich) + 8 * Math.sin(t * 2 + 1),
    ],
    handR: [98, -190],
    augen: froh ? "froh" : "normal",
    lid: froh ? 0 : Math.max(sm(0.1, 0.9, nach), blinzeln(t, 5)),
    traurig: sm(RISS1, BRUCH, t) * 0.8,
    blick: [-0.6, 0],
    licht: [F(PINK, LILA), 0.5 * (1 - kalt * 0.7)],
    wind: 0.25 * Math.sin(t * 1.2 + 1) + 0.6 * sm(0, 2, nach),
  };
  if (nach < 0) figur(c, "sie", sx + zitt, sy, s, sie);
  else aufloesen(c, sx, sy, s, sie, nach);

  // Herz
  if (nach < 0) {
    const riss = clamp((Math.floor(b - 40) + 0.0) / 3) * (t >= RISS1 ? 1 : 0),
      frisch = t >= RISS1 ? stoss(t, beatZeit(Math.floor(b)), 9) : 0,
      r = (74 + 16 * puls(t, 7) + 20 * frisch) * feder(u - 0.7, 1.3, 3.4) * s;
    if (r > 1) {
      for (let i = 0; i < 2; i++) {
        const al = (b + i * 0.5) % 1;
        c.save();
        c.translate(...hrz);
        c.scale(1 + al * 1.1, 1 + al * 1.1);
        c.beginPath();
        c.arc(0, 0, r * 1.25, 0, TAU);
        neon(c, F(PINK, LILA), 2.4, (1 - al) * 0.4, 0.2);
        c.restore();
      }
      herz(
        c,
        hrz[0] + zitt * 1.6,
        hrz[1] + zitt,
        r * 1.25,
        0.05 * Math.sin(t * 1.6) + zitt * 0.012,
        riss,
        kalt,
      );
    }
  } else {
    const al = nach / 0.9;
    if (al < 1) {
      c.beginPath();
      c.arc(hrz[0], hrz[1], 90 + 1000 * aus(al), 0, TAU);
      neon(c, "#ffd0ea", 12 * (1 - al) + 1, (1 - al) * 0.9);
      schein(c, hrz[0], hrz[1], 760, "#ff6fb6", 0.7 * Math.exp(-nach * 5));
    }
    herzSplitter(c, hrz[0], hrz[1], 105 * s, q, 1 - sm(2.4, 3.2, nach));
  }
  funken(
    c,
    t,
    46,
    [F(GOLD, CYAN), F(PINK, BLAU), F("#ffffff", "#bcd0ff")],
    0.95 - kalt * 0.5,
    4,
    30,
    420,
    1420,
  );
  nebel(c, t, 1330, 190, F("#ff7a80", "#4a6ad8"), 0.13 + kalt * 0.07, 22, 9);
  if (nach > 0.6) regen(c, t, "#a9c4ff", sm(0.6, 2, nach) * 0.7, 0.08);
  bodenDunkel(c, 1390, 1690);
};
/** Partikelauflösung: Löcher fressen sich durch das Bild, aus jedem steigt ein Lichtpunkt */
const aufloesen = (
  c: C,
  x: number,
  y: number,
  s: number,
  p: Haltung,
  nach: number,
) => {
  sieBild ??= leinwand(SIE_B, SIE_H);
  const o = sieBild,
    mal = (h: Haltung) => {
      o.setTransform(1, 0, 0, 1, 0, 0);
      o.globalCompositeOperation = "source-over";
      o.clearRect(0, 0, SIE_B, SIE_H);
      figur(o, "sie", SIE_B / 2, SIE_H - 40, 1, h);
    };
  if (!siePunkte) {
    // feste Haltung, damit jedes parallel gerenderte Teilstück dieselben Punkte hat
    mal({ h: PINK, t: 0, dreh: -0.75, handL: [-130, -286], handR: [98, -190] });
    const px = o.getImageData(0, 0, SIE_B, SIE_H).data;
    siePunkte = [];
    for (let i = 0; i < 60; i++)
      for (let j = 0; j < 38; j++) {
        const a = 6 + j * 12,
          b = 6 + i * 12,
          q = (b * SIE_B + a) * 4;
        if (a >= SIE_B || b >= SIE_H || px[q + 3] < 120) continue;
        const n = i * 41 + j;
        siePunkte.push({
          x: a,
          y: b,
          h: misch([px[q], px[q + 1], px[q + 2]], "#ff8fd0", 0.55),
          // von rechts unten nach links oben, mit Zufall
          w:
            0.2 +
            1.15 * (1 - a / SIE_B) +
            0.55 * (1 - b / SIE_H) +
            0.5 * hash(n) +
            0.25 * rausch(j * 0.5, i),
        });
      }
  }
  mal(p);
  o.globalCompositeOperation = "destination-out";
  o.fillStyle = "#000";
  o.beginPath();
  for (const q of siePunkte) {
    const r = sm(q.w - 0.12, q.w + 0.3, nach) * 13;
    if (r > 0.4) {
      o.moveTo(q.x + r, q.y);
      o.arc(q.x, q.y, r, 0, TAU);
    }
  }
  o.fill();
  c.save();
  c.translate(x - (SIE_B / 2) * s, y - (SIE_H - 40) * s);
  c.scale(s, s);
  if (nach < 2.9) c.drawImage(o.canvas, 0, 0);
  c.globalCompositeOperation = "lighter";
  siePunkte.forEach((q, i) => {
    const al = nach - q.w;
    if (al <= 0) return;
    const leben = 1.1 + 1.3 * hash(i * 3);
    if (al > leben) return;
    const a = 1 - al / leben,
      px =
        q.x +
        (60 + 190 * hash(i * 7)) * al * (0.4 + al * 0.5) +
        26 * rausch(al * 1.6 + i, 3),
      py =
        q.y -
        (50 + 210 * hash(i * 9)) * al * (0.5 + al * 0.4) +
        22 * rausch(al * 1.4 + i, 8),
      g = (2.2 + 4.6 * hash(i * 5)) * (0.4 + 0.6 * a);
    c.fillStyle = farbe(q.h, a * 0.24);
    c.beginPath();
    c.arc(px, py, g * 3, 0, TAU);
    c.fill();
    c.fillStyle = farbe(misch(q.h, "#ffffff", 0.45), a);
    c.beginPath();
    c.arc(px, py, g * 0.62, 0, TAU);
    c.fill();
  });
  c.restore();
};

// ---------- 5: Hochhausdach ----------
const STADT_B = 1900;
/** eine Häuserzeile als wiederverwendbares Bild; nur = nur aufleuchtende Fenster */
const zeile = (e: number, nur: boolean) =>
  bild(`stadt${e}${nur}`, STADT_B, 900, (c) => {
    let x = -20,
      i = 0;
    const f = ["#3a4a9a", "#4a5fd0", "#7a5cff"][e],
      b0 = [52, 84, 130][e];
    while (x < STADT_B) {
      const n = i + e * 100,
        b = b0 * (0.7 + 0.9 * hash(n * 3)),
        h = [330, 400, 470][e] * (0.45 + 0.95 * hash(n * 7) ** 1.3),
        y = 900 - h,
        h2 = hash(n * 11) > 0.72 ? [PINK, CYAN, ROT][i % 3] : f;
      if (!nur) {
        c.beginPath();
        c.rect(x, y, b, h + 10);
        c.fillStyle = verlauf(c, y, 900, [
          [0, misch("#06060f", f, 0.07)],
          [1, misch("#0c0a20", f, 0.3)],
        ]);
        c.fill();
        neon(c, h2, 2 + e * 0.7, 0.75, 0.3);
        const typ = Math.floor(hash(n * 13) * 4);
        c.beginPath();
        if (typ === 0) {
          c.moveTo(x + b / 2, y);
          c.lineTo(x + b / 2, y - 60 - e * 20);
        } else if (typ === 1) {
          c.moveTo(x + b * 0.2, y);
          c.lineTo(x + b * 0.2, y - 24);
          c.lineTo(x + b * 0.8, y - 24);
          c.lineTo(x + b * 0.8, y);
        } else if (typ === 2) {
          c.moveTo(x, y);
          c.lineTo(x + b / 2, y - 44 - e * 14);
          c.lineTo(x + b, y);
        }
        neon(c, h2, 2 + e * 0.7, 0.75, 0.3);
      }
      const w = [6, 9, 13][e],
        l = [11, 17, 25][e];
      for (let q = y + l; q < 900; q += l)
        for (let p = x + l * 0.6; p < x + b - w; p += l) {
          const z = hash(p * 1.7 + q * 3.1 + n);
          if (nur ? z > 0.62 && z < 0.72 : z > 0.72) {
            c.fillStyle = farbe(
              nur ? "#fff0d0" : z > 0.95 ? CYAN : z > 0.91 ? PINK : "#ffb866",
              nur ? 1 : 0.4 + 0.5 * hash(z * 77),
            );
            c.fillRect(p, q, w * 0.72, w);
          }
        }
      x += b + 4 + 16 * hash(n * 5);
      i++;
    }
  });
export const dach = (c: C, t: number) => {
  const u = t - SZ[4],
    d = SZ[5] - SZ[4],
    weit = aus(u / 1.7),
    m = lerp(1.42, 1, weit) + 0.05 * sm(1.7, d, u),
    fahrt = lerp(-150, 120, u / d);
  fuell(c, -250, 1500, [
    [0, "#03050f"],
    [0.35, "#0a0f30"],
    [0.62, "#2c1a66"],
    [0.8, "#7a2a7c"],
    [1, "#c03a72"],
  ]);
  c.save();
  c.translate(540, 1100);
  c.scale(m, m);
  c.translate(-540, -1100);
  for (let i = 0; i < 80; i++)
    schein(
      c,
      hash(i) * 1300 - 110,
      hash(i * 2.2) * 800 - 60,
      6 + 5 * hash(i * 3),
      "#dfe8ff",
      0.35 + 0.45 * Math.sin(t * (1 + hash(i)) + i),
    );
  // Mond
  const mx = 806 - fahrt * 0.1,
    my = 610;
  schein(c, mx, my, 430, "#8fb4ff", 0.55 + 0.12 * puls(t));
  c.beginPath();
  c.arc(mx, my, 92, 0, TAU);
  c.fillStyle = "#e9f0ff";
  c.fill();
  c.save();
  c.clip();
  for (const [a, b, r] of [
    [-30, -22, 20],
    [26, 12, 27],
    [-8, 44, 15],
    [44, -44, 12],
  ]) {
    c.beginPath();
    c.arc(mx + a, my + b, r, 0, TAU);
    c.fillStyle = "rgba(120,146,205,.35)";
    c.fill();
  }
  c.restore();
  for (let i = 0; i < 9; i++)
    wolke(
      c,
      ((hash(i * 7) * 1900 + t * (16 + 9 * (i % 3))) % 1900) -
        400 -
        fahrt * 0.15,
      520 + 330 * hash(i * 3),
      170 + 130 * hash(i * 9),
      i % 3 ? "#6a62d8" : "#c05aa8",
      0.55,
    );
  // Suchscheinwerfer
  for (const [x, v, f] of [
    [210, 0.5, CYAN],
    [880, -0.4, PINK],
    [520, 0.33, LILA],
  ] as const) {
    c.save();
    c.translate(x - fahrt * 0.3, 1160);
    c.rotate(Math.PI + Math.sin(t * v + x) * 0.42);
    kegel(c, 0, 0, 6, 74, 960, f, 0.3 + 0.24 * puls(t));
    c.restore();
  }
  // drei Häuserzeilen mit Parallaxe, einzelne Fenster blitzen im Takt
  for (let e = 0; e < 3; e++) {
    const x = -410 - fahrt * [0.3, 0.65, 1.15][e],
      y = [330, 380, 455][e];
    c.drawImage(zeile(e, false), x, y);
    c.globalAlpha = clamp(puls(t, 6) * [0.7, 0.9, 1][e]);
    c.drawImage(zeile(e, true), x, y);
    c.globalAlpha = 1;
    nebel(
      c,
      t,
      [1130, 1210, 1310][e],
      150,
      ["#c04a9a", "#6a4ad0", "#3a4ab8"][e],
      0.17,
      [14, 22, 34][e],
      e * 9,
    );
  }
  leuchtschrift(
    c,
    "КИНО",
    170 - fahrt * 0.8,
    1010,
    84,
    ROT,
    0.9 * flackern(t * 0.6, 8) + 0.2 * puls(t),
  );
  leuchtschrift(c, "ОТЕЛЬ", 940 - fahrt * 0.8, 960, 60, CYAN, 0.9);
  // Flugzeug
  const px = 1100 - u * 150,
    py = 470 + u * 9;
  c.fillStyle = "#dfe6ff";
  c.fillRect(px, py, 16, 3);
  schein(c, px, py, 26, Math.floor(t * 2.5) % 2 ? ROT : "#ffffff", 0.9);
  c.restore();

  // Dachkante im Vordergrund
  c.save();
  c.translate(540, 1240);
  const n = lerp(1.7, 1, weit);
  c.scale(n, n);
  c.translate(-540 - fahrt * 0.35, -1240);
  c.beginPath();
  c.rect(-500, 1236, 2100, 900);
  c.fillStyle = verlauf(c, 1236, 1560, [
    [0, "#171338"],
    [0.16, "#0a0818"],
    [1, "#030208"],
  ]);
  c.fill();
  c.beginPath();
  c.moveTo(-500, 1236);
  c.lineTo(1600, 1236);
  c.moveTo(-500, 1276);
  c.lineTo(1600, 1276);
  neon(c, LILA, 4, 1);
  // Lüftung, Antenne, Rohre
  c.beginPath();
  c.rect(92, 1096, 190, 142);
  c.fillStyle = "#0b091a";
  c.fill();
  neon(c, BLAU, 4, 0.9);
  c.beginPath();
  c.arc(187, 1167, 50, 0, TAU);
  for (let i = 0; i < 4; i++) {
    const a = t * 5 + (i * TAU) / 4;
    c.moveTo(187, 1167);
    c.lineTo(187 + 46 * Math.cos(a), 1167 + 46 * Math.sin(a));
  }
  neon(c, BLAU, 3, 0.8);
  c.beginPath();
  c.moveTo(930, 1236);
  c.lineTo(930, 850);
  for (const [y, b] of [
    [890, 64],
    [940, 84],
    [990, 50],
  ]) {
    c.moveTo(930 - b, y);
    c.lineTo(930 + b, y);
  }
  neon(c, "#8a7cff", 4, 0.9);
  schein(c, 930, 848, 60, ROT, Math.floor(beatNr(t)) % 2 ? 1 : 0.15);
  // Pfütze spiegelt den Himmel
  schein(c, 590, 1372, 330, "#6a5cff", 0.35 + 0.2 * puls(t), 34);
  const ph = 540,
    wi = 0.5 + 0.35 * rausch(t * 1.4),
    fy = 1292;
  schein(c, ph, fy - 260, 460, "#8a6cff", 0.3);
  figur(c, "er", ph, fy, 0.92, {
    h: "#6f9cff",
    h2: "#ff6fae",
    t,
    ruecken: true,
    neige: 0.012 * Math.sin(t * 1.1),
    kopf: [2 * Math.sin(t * 0.8), -4 * sm(0.6, 2, u) + 10 * sm(2.4, 3.6, u)],
    kippen: -0.05 * sm(0.4, 1.6, u) + 0.12 * sm(2.2, 3.4, u),
    handL: [-100 - 6 * wi, -190],
    handR: [100 + 6 * wi, -192],
    wind: wi,
  });
  c.restore();
  // Windstreifen
  for (let i = 0; i < 9; i++) {
    const x = 1300 - ((t * (520 + 300 * hash(i)) + hash(i * 3) * 1900) % 1900),
      y = 700 + hash(i * 5) * 620;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 90, y - 10, x + 210, y + 4);
    c.strokeStyle = "rgba(200,214,255,.16)";
    c.lineWidth = 3;
    c.stroke();
  }
  funken(c, t, 22, [CYAN, PINK], 0.5, 8, 26);
  bodenDunkel(c, 1400, 1680);
};

// ---------- 6: fünf Uhr, die Erinnerungen verlöschen ----------
export const uhrraum = (c: C, t: number) => {
  const u = t - SZ[5],
    d = SZ[6] - SZ[5],
    b = beatNr(t) - 58,
    k = new Kamera();
  k.z = lerp(-60, 120, sm(0, d, u));
  k.y = -400;
  const p = puls(t),
    // letzter Takt: die Musik setzt aus, das Licht geht mit
    still = sm(7.6, 8.2, b);
  fuell(c, -250, H + 200, [
    [0, "#020409"],
    [0.42, "#07102a"],
    [0.6, "#0c1a40"],
    [1, "#020308"],
  ]);
  schein(c, 540, 760, 760, "#2a5cff", (0.36 + 0.24 * p) * (1 - still * 0.7));
  const hz = k.p(0, 0, 60000)[1];
  // Leuchtgitter am Boden
  for (let i = -9; i <= 9; i++) {
    flaeche(
      c,
      k,
      [
        [i * 210, 0, k.z + 120],
        [i * 210, 0, 9000],
      ],
      false,
    );
    c.strokeStyle = farbe(CYAN, 0.2 * (1 - still));
    c.lineWidth = 2;
    c.stroke();
  }
  for (let i = 0; i < 20; i++) {
    const z = k.z + 260 + ((((i * 260 - t * 190) % 5200) + 5200) % 5200),
      [, y, s] = k.p(0, 0, z);
    c.beginPath();
    c.moveTo(-100, y);
    c.lineTo(1180, y);
    c.strokeStyle = farbe(CYAN, 0.4 * clamp(s * 1.4) * (1 - still));
    c.lineWidth = 2;
    c.stroke();
  }
  schein(c, 540, hz + 14, 720, CYAN, 0.24 * (1 - still), 60);
  // Zahnkränze hinter der Uhr
  c.save();
  c.translate(540, 760);
  for (const [r, z, v, f] of [
    [430, 60, 0.05, BLAU],
    [372, 12, -0.08, LILA],
  ] as const) {
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    for (let i = 0; i < z; i++) {
      const a =
          (i / z) * TAU + (Math.floor(b) + feder((b % 1) * 0.545, 4, 14)) * v,
        l = i % 5 ? 16 : 34;
      c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      c.lineTo(Math.cos(a) * (r - l), Math.sin(a) * (r - l));
    }
    neon(c, f, 3, 0.5 * (1 - still * 0.6), 0.25);
  }
  c.restore();
  const um = b >= 1,
    schlag = um ? stoss(t, beatZeit(59), 4) : 0;
  digitaluhr(
    c,
    540,
    742,
    236 * (1 + 0.14 * schlag + 0.025 * p),
    um ? "05:00" : "04:59",
    um ? misch(ROT, "#ffffff", schlag * 0.6) : "#ff5060",
    (1 - still * 0.5) * (still > 0.2 ? flackern(t, 4) : 1),
    Math.floor(b * 2) % 2 ? 1 : 0.2,
  );
  // Spiegelung der Uhr
  c.save();
  c.translate(0, 2 * 1052);
  c.scale(1, -1);
  c.globalAlpha = 0.15;
  digitaluhr(c, 540, 742, 236, um ? "05:00" : "04:59", ROT, 1 - still);
  c.restore();

  const [x, y, s0] = k.p(0, 0, 1220),
    s = s0 * 0.95,
    // Erinnerungen kreisen um ihn und verschwinden nacheinander auf dem Beat
    karten = Array.from({ length: MOTIVE }, (_, i) => {
      const a = (i / MOTIVE) * TAU + u * 0.62 + 0.5,
        weg = clamp((b - 2.5 - i * 0.92) / 1.1),
        da = feder(u - 0.1 - i * 0.07, 1.5, 5);
      return {
        i,
        weg,
        da,
        x: Math.sin(a) * 455,
        z: 1220 + Math.cos(a + Math.PI) * 330,
        a,
      };
    }).sort((q, w) => w.z - q.z);
  const karte = (q: (typeof karten)[0]) => {
    const [kx, ky, ks] = k.p(q.x, -300 - 40 * Math.sin(t * 1.2 + q.i * 2), q.z);
    hologramm(
      c,
      kx,
      ky,
      ks * 0.98 * q.da,
      0.5 + 0.5 * Math.abs(Math.cos(q.a)),
      q.i,
      t,
      q.weg,
      q.z > 1220 ? 0.72 : 0.34 + 0.66 * sm(120, 330, Math.abs(q.x)),
    );
    if (q.weg > 0 && q.weg < 1)
      for (let j = 0; j < 26; j++) {
        const al = q.weg,
          px =
            kx + (hash(j * 3 + q.i) - 0.5) * 260 * ks + rausch(al * 3 + j) * 40,
          py =
            ky +
            (hash(j * 7 + q.i) - 0.5) * 320 * ks -
            al * (120 + 260 * hash(j));
        schein(c, px, py, 16, q.i % 2 ? PINK : CYAN, (1 - al) * 0.9);
      }
  };
  karten.filter((q) => q.z > 1220).forEach(karte);
  for (const [r, f] of [
    [250, CYAN],
    [190, PINK],
  ] as const) {
    c.beginPath();
    c.ellipse(x, y, (r + 24 * p) * s, (r + 24 * p) * 0.2 * s, 0, 0, TAU);
    neon(c, f, 3.4, 0.75 * (1 - still));
  }
  const suche = Math.sin(u * 1.25 + 0.4) * 0.75 * (1 - still);
  figur(c, "er", x, y, s, {
    h: misch("#4fb8ff", "#2a4a80", still * 0.6),
    h2: misch(LILA, "#2a3a80", still * 0.6),
    t,
    huefte: [0, -3 * p + 4 * still],
    dreh: suche,
    kippen: suche * 0.1,
    kopf: [0, 20 * still],
    handL: [
      -108 + 8 * Math.sin(u),
      lerp(-196, -262, sm(1.5, 2.6, u) * (1 - sm(3.8, 4.6, u))),
    ],
    handR: [108, lerp(-196, -274, sm(0.6, 1.6, u) * (1 - sm(3.4, 4.4, u)))],
    blick: [suche, -0.2 + still],
    lid: Math.max(still * 0.97, blinzeln(t, 1.4)),
    traurig: 0.6 + 0.3 * still,
    licht: [CYAN, 0.4 * (1 - still)],
  });
  karten.filter((q) => q.z <= 1220).forEach(karte);
  funken(c, t, 30, [CYAN, LILA, PINK], 0.7 * (1 - still), 12, 26);
  nebel(c, t, 1330, 160, "#2f6cff", 0.17 * (1 - still * 0.6), 30, 5);
  bodenDunkel(c, 1400, 1680);
};

// ---------- 7: Tunnel ins blaue Licht ----------
export const tunnel = (c: C, t: number) => {
  const u = t - SZ[6],
    d = 42 - SZ[6],
    k = new Kamera(),
    p = puls(t),
    hell = sm(0, d, u);
  // Kamera bleibt zurück, er geht weiter
  k.z = lerp(60, -420, sm(0, d, u));
  k.y = lerp(-380, -450, u / d);
  k.x = Math.sin(u * 0.45) * 34;
  c.fillStyle = "#02040a";
  c.fillRect(-300, -300, W + 600, H + 600);
  const [ex, ey] = k.p(0, -330, 14000),
    R = 640;
  schein(c, ex, ey, 900, "#1f6cff", 0.5 + 0.22 * p + 0.3 * hell);
  const bogen = (z: number) => {
    c.beginPath();
    const a: P2[] = [];
    a.push([-R, 0], [-R, -520]);
    for (let i = 0; i <= 18; i++) {
      const w = Math.PI + (i / 18) * Math.PI;
      a.push([Math.cos(w) * R, -520 + Math.sin(w) * R * 0.82]);
    }
    a.push([R, 0]);
    a.forEach(([x, y]) => {
      const [px, py] = k.p(x, y, z);
      c.lineTo(px, py);
    });
  };
  // Röhre von hinten nach vorn, dazwischen Lampen und Fugen
  const N = 17;
  for (let i = N; i >= 0; i--) {
    const z = 130 + i * 520;
    if (z < k.z + 90) continue;
    const nah = 1 - i / N,
      lauf = Math.exp(-((((beatNr(t) * 2.1 - (N - i)) % N) + N) % N) * 0.55);
    bogen(z);
    c.lineTo(...(k.p(R, 0, z).slice(0, 2) as P2));
    if (i < N) {
      c.strokeStyle = farbe("#050a18", 0.9);
      c.lineWidth = 58 * k.p(0, 0, z)[2];
      c.stroke();
    }
    bogen(z);
    neon(
      c,
      misch(misch(LILA, CYAN, 1 - nah), "#ffffff", lauf * 0.35),
      3 + 5 * nah,
      0.3 + 0.35 * (1 - nah) + 0.55 * lauf * clamp(p * 1.6 + 0.3),
      0.5,
    );
    for (const q of [-1, 1]) {
      const a = k.p(q * (R - 14), -430, z + 90),
        b = k.p(q * (R - 14), -430, z + 330);
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(b[0], b[1]);
      const fl = i === 3 && q > 0 ? flackern(t, 6) : 1;
      neon(
        c,
        q > 0 ? CYAN : "#5a8cff",
        9 * a[2],
        (0.55 + 0.5 * lauf) * fl,
        0.9,
      );
      schein(c, a[0], a[1], 150 * a[2], CYAN, 0.3 * fl);
      const m = k.p(q * (R - 60), 0, z + 200);
      schein(c, m[0], m[1], 260 * m[2], "#3f9cff", 0.3 * fl, 34 * m[2]);
    }
  }
  // Boden mit Lichtbahn
  c.save();
  c.globalCompositeOperation = "lighter";
  const y0 = k.p(0, 0, 14000)[1],
    lb = c.createLinearGradient(0, y0, 0, 1500);
  lb.addColorStop(0, farbe("#8fd8ff", 0.75));
  lb.addColorStop(0.35, farbe("#2f7cff", 0.3));
  lb.addColorStop(1, farbe("#1a3cff", 0));
  c.fillStyle = lb;
  const kante = (y: number, m: number) => {
    const q = (y - y0) / 500;
    return (
      ex +
      m *
        (26 +
          330 * q +
          (16 * Math.sin(y * 0.09 - t * 3 + m) +
            16 * rausch(y * 0.05 + t * 2, m + 2)) *
            q *
            2)
    );
  };
  c.beginPath();
  for (let y = y0; y <= 1500; y += 5) c.lineTo(kante(y, -1), y);
  for (let y = 1500; y >= y0; y -= 5) c.lineTo(kante(y, 1), y);
  c.closePath();
  c.filter = "blur(22px)";
  c.fill();
  c.restore();
  for (const x of [-R, -210, 210, R]) {
    flaeche(
      c,
      k,
      [
        [x, 0, k.z + 100],
        [x, 0, 14000],
      ],
      false,
    );
    neon(c, "#3f7cff", 3, 0.5, 0.3);
  }
  // Licht am Ende
  c.save();
  c.translate(ex, ey);
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU + t * 0.07 + 0.3 * rausch(t * 0.3 + i),
      b = 0.025 + 0.05 * hash(i),
      l = (520 + 620 * hash(i * 3)) * (0.7 + 0.5 * hell),
      g = c.createRadialGradient(0, 0, 20, 0, 0, l);
    g.addColorStop(0, farbe("#a9e4ff", 0.3 + 0.2 * p));
    g.addColorStop(1, farbe("#3f8cff", 0));
    c.fillStyle = g;
    poly(
      c,
      [
        [0, 0],
        [Math.cos(a - b) * l, Math.sin(a - b) * l],
        [Math.cos(a + b) * l, Math.sin(a + b) * l],
      ],
      true,
    );
    c.fill();
  }
  c.restore();
  schein(c, ex, ey, 210 + 170 * hell + 30 * p, "#dff6ff", 1.2);
  schein(c, ex, ey + 24, 130 + 260 * hell, "#ffd2a0", 0.7 * hell);
  nebel(c, t, 1010, 330, "#3f8cff", 0.15, 20, 2);
  // Er geht ins Licht, Schritt für Schritt im Takt
  const z = lerp(900, 2150, aus(u / d) * 0.35 + (u / d) * 0.65),
    [x, y, s] = k.p(0, 0, z),
    ph = beatNr(t) * Math.PI,
    h: Haltung = {
      ...gang(ph, 0.9),
      h: "#4fa8ff",
      h2: "#9fe4ff",
      t,
      ruecken: true,
      kopf: [0, lerp(16, 0, hell)],
      wind: 0.3 * Math.sin(t * 2),
    };
  // langer Schatten auf die Kamera zu
  c.save();
  c.translate(x, y);
  c.transform(1, 0, 0.05 * Math.sin(ph), 1, 0, 0);
  const sg = c.createLinearGradient(0, 0, 0, 620 * s);
  sg.addColorStop(0, "rgba(0,2,10,.85)");
  sg.addColorStop(1, "rgba(0,2,10,0)");
  c.fillStyle = sg;
  poly(
    c,
    [
      [-50 * s, 0],
      [50 * s, 0],
      [130 * s, 620 * s],
      [-130 * s, 620 * s],
    ],
    true,
  );
  c.fill();
  c.restore();
  figur(c, "er", x, y, s * 1.04, h);
  funken(c, t, 34, ["#9fe0ff", "#ffffff", CYAN], 0.8, 15, 18);
  bodenDunkel(c, 1400, 1700);
};
