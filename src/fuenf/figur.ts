/** Wiederverwendbare Neon-Figuren (Junge mit roter Mütze, Mädchen mit langen Haaren). */
import {
  C,
  P2,
  RGB,
  TAU,
  clamp,
  farbe,
  lerp,
  misch,
  poly,
  schein,
} from "./malen";

/** Maße im Figurenraum: Füße bei y=0, Scheitel etwa bei y=-600. */
export interface Haltung {
  /** Umrissfarbe und zweite Farbe auf der Lichtseite */
  h: string | RGB;
  h2?: string | RGB;
  neige?: number;
  huefte?: P2;
  kopf?: P2;
  /** Kopfdrehung -1 (links) bis 1 (rechts) und Neigung in Radiant */
  dreh?: number;
  kippen?: number;
  handL?: P2;
  handR?: P2;
  fussL?: [number, number, number?];
  fussR?: [number, number, number?];
  knieL?: P2;
  knieR?: P2;
  blick?: P2;
  /** 0 offen, 1 zu */
  lid?: number;
  traurig?: number;
  augen?: "normal" | "froh" | "herz";
  traene?: number;
  ruecken?: boolean;
  /** Wind für Kordeln und Haare */
  wind?: number;
  t: number;
  /** Licht von vorn (Handy, Herz): Farbe und Stärke */
  licht?: [string | RGB, number];
  alpha?: number;
}

const gelenk = (a: P2, b: P2, l1: number, l2: number, s: number): P2 => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.5),
    m = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    q = Math.sqrt(Math.max(0, l1 * l1 - m * m)) * s,
    n = Math.hypot(dx, dy) || 1;
  return [
    a[0] + (dx * m) / n - (dy * q) / n,
    a[1] + (dy * m) / n + (dx * q) / n,
  ];
};
const SCHWARZ = "#07060c";

/** Laufzyklus von vorn oder hinten, ph in Radiant (ein Schritt = PI) */
export const gang = (ph: number, kraft = 1): Partial<Haltung> => {
  const f = (q: number): [number, number, number] => {
    const hoch = Math.max(0, Math.sin(ph + q));
    return [
      (q ? 34 : -34) * (1 - 0.12 * hoch),
      (Math.cos(ph + q) * 13 - hoch * 34) * kraft,
      1 + 0.09 * Math.cos(ph + q) * kraft,
    ];
  };
  const s = Math.cos(ph) * kraft;
  return {
    fussL: f(0),
    fussR: f(Math.PI),
    huefte: [Math.sin(ph) * -7 * kraft, -Math.abs(Math.sin(ph)) * 12 * kraft],
    handL: [-112 + 14 * Math.abs(s), -196 + 26 * s],
    handR: [112 - 14 * Math.abs(s), -196 - 26 * s],
    neige: Math.sin(ph) * 0.022 * kraft,
  };
};

export const figur = (
  c: C,
  wer: "er" | "sie",
  x: number,
  y: number,
  s: number,
  p: Haltung,
) => {
  const er = wer === "er",
    t = p.t,
    d = p.dreh ?? 0,
    r = 74,
    rand = 4.6,
    wind = p.wind ?? 0,
    [hx, hy] = p.huefte ?? [0, 0],
    L = p.licht;
  c.save();
  c.globalAlpha *= p.alpha ?? 1;
  c.translate(x, y);
  c.scale(s, s);
  c.lineJoin = c.lineCap = "round";
  const saum = c.createLinearGradient(-130, 0, 130, 0);
  saum.addColorStop(0, farbe(p.h));
  saum.addColorStop(1, farbe(p.h2 ?? p.h));
  const linie = (w = rand, a = 1) => {
    c.save();
    c.strokeStyle = saum;
    c.globalAlpha *= 0.15 * a;
    c.lineWidth = w * 4;
    c.stroke();
    c.restore();
    c.save();
    c.globalAlpha *= a;
    c.strokeStyle = saum;
    c.lineWidth = w;
    c.stroke();
    c.restore();
  };
  const fein = (a: number, w = 2.4) => {
    c.save();
    c.globalAlpha *= a;
    c.strokeStyle = saum;
    c.lineWidth = w;
    c.stroke();
    c.restore();
  };
  /** Arm oder Bein als dicke Röhre mit leuchtendem Rand */
  const glied = (pts: P2[], w: number) => {
    poly(c, pts);
    c.save();
    c.strokeStyle = saum;
    c.globalAlpha *= 0.15;
    c.lineWidth = w + rand * 5;
    c.stroke();
    c.restore();
    c.strokeStyle = saum;
    c.lineWidth = w + rand * 2;
    c.stroke();
    c.strokeStyle = SCHWARZ;
    c.lineWidth = w;
    c.stroke();
    // weicher Glanz gibt der Röhre Rundung
    c.save();
    poly(
      c,
      pts.map(([a, b]): P2 => [a - w * 0.2, b - w * 0.06]),
    );
    c.strokeStyle = farbe(misch(p.h, "#ffffff", 0.2), 0.11);
    c.lineWidth = w * 0.3;
    c.stroke();
    c.restore();
  };

  // Bodenkontakt
  c.save();
  c.scale(1, 0.2);
  const bs = c.createRadialGradient(0, 0, 10, 0, 0, 150);
  bs.addColorStop(0, "rgba(0,0,0,.75)");
  bs.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = bs;
  c.beginPath();
  c.arc(0, 0, 150, 0, TAU);
  c.fill();
  c.restore();

  // Oberkörper dreht sich um die Hüfte
  const nei = p.neige ?? 0,
    um = (q: P2): P2 => {
      const a = q[0],
        b = q[1] + 175;
      return [
        a * Math.cos(nei) - b * Math.sin(nei) + hx,
        a * Math.sin(nei) + b * Math.cos(nei) - 175 + hy,
      ];
    };
  const K = um([p.kopf?.[0] ?? 0, -432 + (p.kopf?.[1] ?? 0)]),
    kipp = nei + (p.kippen ?? 0);

  // Haare hinter dem Körper
  if (!er) {
    const w = (i: number) =>
      Math.sin(t * 1.9 + i * 1.3) * (7 + 12 * Math.abs(wind)) + wind * 30;
    const haar = () => {
      c.beginPath();
      c.moveTo(K[0] - 6, K[1] - 88);
      c.bezierCurveTo(
        K[0] - 104,
        K[1] - 92,
        K[0] - 100,
        K[1] + 20,
        K[0] - 98 + w(0) * 0.3,
        K[1] + 96,
      );
      c.bezierCurveTo(
        K[0] - 104 + w(1) * 0.6,
        K[1] + 160,
        K[0] - 118 + w(2),
        K[1] + 200,
        K[0] - 92 + w(3),
        K[1] + 238,
      );
      c.quadraticCurveTo(
        K[0] - 74 + w(3),
        K[1] + 214,
        K[0] - 60 + w(4),
        K[1] + 244,
      );
      c.lineTo(K[0] + 58 + w(5), K[1] + 242);
      c.quadraticCurveTo(
        K[0] + 76 + w(6),
        K[1] + 212,
        K[0] + 96 + w(6),
        K[1] + 234,
      );
      c.bezierCurveTo(
        K[0] + 116 + w(7),
        K[1] + 190,
        K[0] + 102 + w(8) * 0.5,
        K[1] + 150,
        K[0] + 98,
        K[1] + 90,
      );
      c.bezierCurveTo(
        K[0] + 102,
        K[1] + 16,
        K[0] + 100,
        K[1] - 92,
        K[0] - 6,
        K[1] - 88,
      );
    };
    haar();
    const g = c.createLinearGradient(0, K[1] - 90, 0, K[1] + 240);
    g.addColorStop(0, farbe(misch("#150812", p.h, 0.1)));
    g.addColorStop(1, farbe(misch("#1c0a18", p.h, 0.26)));
    c.fillStyle = g;
    c.fill();
    linie();
    c.beginPath();
    for (const q of [-78, -52, 54, 80]) {
      c.moveTo(K[0] + q * 0.95, K[1] + 40);
      c.bezierCurveTo(
        K[0] + q * 1.05,
        K[1] + 100,
        K[0] + q * 1.1 + w(q),
        K[1] + 160,
        K[0] + q + w(q + 1),
        K[1] + 220,
      );
    }
    fein(0.4);
  }

  // Beine
  const bein = (q: -1 | 1) => {
    const f = (q < 0 ? p.fussL : p.fussR) ?? [q * 36, 0, 1],
      fs = f[2] ?? 1,
      an: P2 = [q * 27 + hx, -178 + hy],
      fu: P2 = [f[0], f[1] - 22],
      kn = (q < 0 ? p.knieL : p.knieR) ?? gelenk(an, fu, 80, 78, -q);
    glied([an, kn, fu], er ? 41 : 33);
    // Turnschuh: von vorn gerundete Kappe, von hinten Ferse
    c.save();
    c.translate(f[0] + q * 4, f[1]);
    c.scale(fs, fs);
    c.beginPath();
    c.moveTo(-27, 0);
    c.bezierCurveTo(-31, -30, -20, -44, 0, -44);
    c.bezierCurveTo(20, -44, 31, -30, 27, 0);
    c.closePath();
    c.fillStyle = "#0c0a13";
    c.fill();
    linie(4);
    c.beginPath();
    c.roundRect(-29, -9, 58, 13, 6);
    c.fillStyle = farbe(misch("#f4f1ff", p.h, 0.12), 0.95);
    c.fill();
    if (!p.ruecken) {
      c.beginPath();
      c.moveTo(-10, -32);
      c.lineTo(10, -27);
      c.moveTo(-10, -24);
      c.lineTo(10, -19);
      c.strokeStyle = "rgba(255,255,255,.75)";
      c.lineWidth = 2.6;
      c.stroke();
    }
    c.restore();
  };
  bein(-1);
  bein(1);

  // Arme: Schulter, Ellbogen, Hand
  const arm = (q: -1 | 1) => {
    const h = (q < 0 ? p.handL : p.handR) ?? [q * 108, -190],
      sch = um([q * 58, -318]),
      ha: P2 = [h[0] + hx, h[1] + hy],
      el = gelenk(sch, ha, 76, 78, q * (h[1] < -330 ? -1 : 1));
    // Hand
    const vx = ha[0] - el[0],
      vy = ha[1] - el[1],
      n = Math.hypot(vx, vy) || 1;
    c.beginPath();
    c.arc(ha[0] + (vx / n) * 11, ha[1] + (vy / n) * 11, 16, 0, TAU);
    c.fillStyle = SCHWARZ;
    linie(rand * 2);
    c.fill();
    glied([sch, el, ha], er ? 36 : 30);
    // Bündchen
    c.beginPath();
    const nx = -vy / n,
      ny = vx / n,
      b = er ? 19 : 16;
    for (const o of [2, -9]) {
      c.moveTo(ha[0] + nx * b + (vx / n) * o, ha[1] + ny * b + (vy / n) * o);
      c.lineTo(ha[0] - nx * b + (vx / n) * o, ha[1] - ny * b + (vy / n) * o);
    }
    fein(0.7, 3);
  };
  const vorn = (h?: P2) => !!h && Math.abs(h[0]) < 88 && !p.ruecken;
  if (!vorn(p.handL)) arm(-1);
  if (!vorn(p.handR)) arm(1);

  // Rumpf
  c.save();
  c.translate(hx, hy - 175);
  c.rotate(nei);
  c.translate(0, 175);
  const u = er ? 76 : 60;
  c.beginPath();
  c.moveTo(-44, -350);
  c.bezierCurveTo(-74, -346, -80, -322, -78, -290);
  c.bezierCurveTo(-76, -240, -u - 4, -210, -u, -164);
  c.quadraticCurveTo(0, -152, u, -164);
  c.bezierCurveTo(u + 4, -210, 76, -240, 78, -290);
  c.bezierCurveTo(80, -322, 74, -346, 44, -350);
  c.closePath();
  const g = c.createRadialGradient(-30 + d * 30, -300, 10, 0, -250, 160);
  g.addColorStop(0, farbe(misch("#1a1724", p.h, 0.1)));
  g.addColorStop(0.55, "#0d0b14");
  g.addColorStop(1, "#060509");
  c.fillStyle = g;
  c.fill();
  c.save();
  c.clip();
  if (L) schein(c, d * 20, -300, 170, L[0], L[1] * 0.3);
  // Rundung: heller Saum innen
  c.save();
  c.globalAlpha *= 0.16;
  c.strokeStyle = saum;
  c.lineWidth = 26;
  c.stroke();
  c.restore();
  c.restore();
  linie();
  if (er) {
    // Bund, Bauchtasche, Falten, Kordeln
    c.beginPath();
    c.moveTo(-u + 1, -182);
    c.quadraticCurveTo(0, -170, u - 1, -182);
    for (let i = -6; i <= 6; i++) {
      c.moveTo(i * 11.4, -174 + Math.abs(i) * -1.1);
      c.lineTo(i * 11.2, -162 + Math.abs(i) * -0.5);
    }
    fein(0.42, 2.2);
    if (!p.ruecken) {
      c.beginPath();
      c.moveTo(-52 + d * 8, -192);
      c.lineTo(-34 + d * 8, -240);
      c.lineTo(34 + d * 8, -240);
      c.lineTo(52 + d * 8, -192);
      fein(0.55, 2.8);
      for (const q of [-1, 1]) {
        const sw = Math.sin(t * 3.1 + q) * 3 + wind * 16;
        c.beginPath();
        c.moveTo(q * 17 + d * 14, -338);
        c.quadraticCurveTo(
          q * 20 + d * 14,
          -310,
          q * 19 + d * 14 + sw,
          -282 + q * 5,
        );
        c.strokeStyle = "rgba(255,255,255,.92)";
        c.lineWidth = 3.6;
        c.stroke();
        c.beginPath();
        c.arc(q * 19 + d * 14 + sw, -280 + q * 5, 4, 0, TAU);
        c.fillStyle = "#fff";
        c.fill();
      }
    } else {
      c.beginPath();
      c.moveTo(-40, -262);
      c.quadraticCurveTo(-20, -220, -26, -186);
      c.moveTo(38, -270);
      c.quadraticCurveTo(24, -230, 32, -190);
      fein(0.3);
    }
  } else {
    // Faltenrock, Gürtel, Kragen
    const sw = Math.sin(t * 2.2) * 5 + wind * 18;
    c.beginPath();
    c.moveTo(-u + 2, -206);
    c.bezierCurveTo(-76, -180, -94, -150, -104 + sw, -122);
    c.quadraticCurveTo(sw, -100, 104 + sw, -122);
    c.bezierCurveTo(94, -150, 76, -180, u - 2, -206);
    c.closePath();
    const rk = c.createLinearGradient(0, -206, 0, -110);
    rk.addColorStop(0, "#0b0811");
    rk.addColorStop(1, farbe(misch("#1c0a18", p.h, 0.24)));
    c.fillStyle = rk;
    c.fill();
    linie();
    c.beginPath();
    for (const i of [-2, -1, 0, 1, 2]) {
      c.moveTo(i * 22, -200);
      c.lineTo(i * 39 + sw, -113 - Math.abs(i) * 2);
    }
    fein(0.5);
    c.beginPath();
    c.moveTo(-u + 3, -207);
    c.quadraticCurveTo(0, -198, u - 3, -207);
    c.strokeStyle = saum;
    c.lineWidth = 9;
    c.stroke();
    if (!p.ruecken) {
      c.beginPath();
      c.moveTo(-34 + d * 8, -346);
      c.lineTo(d * 14, -300);
      c.lineTo(34 + d * 8, -346);
      c.moveTo(d * 14, -300);
      c.lineTo(d * 12, -212);
      fein(0.6, 2.8);
    }
  }
  c.restore();

  if (vorn(p.handL)) arm(-1);
  if (vorn(p.handR)) arm(1);

  // Kapuze (liegt im Nacken)
  if (er) {
    const [kx, ky] = um([0, -345]);
    c.save();
    c.translate(kx, ky);
    c.rotate(nei);
    c.beginPath();
    if (p.ruecken) {
      c.moveTo(-66, -14);
      c.bezierCurveTo(-74, 30, -30, 66, 0, 68);
      c.bezierCurveTo(30, 66, 74, 30, 66, -14);
      c.quadraticCurveTo(0, 14, -66, -14);
    } else {
      c.moveTo(-62, 2);
      c.bezierCurveTo(-72, -34, 72, -34, 62, 2);
      c.bezierCurveTo(50, 30, 18 + d * 10, 24, d * 14, 22);
      c.bezierCurveTo(-18 + d * 10, 24, -50, 30, -62, 2);
    }
    c.closePath();
    c.fillStyle = "#0d0b14";
    c.fill();
    linie(4);
    c.restore();
  }

  // ---------- Kopf ----------
  c.translate(K[0], K[1]);
  c.rotate(kipp);
  c.beginPath();
  c.ellipse(0, 0, r, r * 0.98, 0, 0, TAU);
  const kg = c.createRadialGradient(-24 + d * 24, -22, 6, 0, 4, r * 1.05);
  kg.addColorStop(0, farbe(misch("#221d2e", p.h, 0.1)));
  kg.addColorStop(0.5, "#0f0d17");
  kg.addColorStop(1, "#050409");
  c.fillStyle = kg;
  c.fill();
  c.save();
  c.clip();
  if (L && !p.ruecken) schein(c, d * 14, 54, 120, L[0], L[1] * 0.8);
  c.restore();
  linie();

  if (!p.ruecken) {
    const [bx, by] = p.blick ?? [0, 0],
      zu = clamp(p.lid ?? 0),
      tr = p.traurig ?? 0;
    for (const q of [-1, 1]) {
      const ax = q * 25 * (1 - Math.abs(d) * 0.16) + d * 26 + bx * 5,
        ay = 12 + by * 7,
        br = 11.5 * (1 - (q * d < 0 ? 0.0 : Math.abs(d) * 0.22)),
        ho = 18.5;
      c.save();
      c.translate(ax, ay);
      if (p.augen === "froh") {
        c.beginPath();
        c.arc(0, 8, 13, Math.PI * 1.12, Math.PI * 1.88);
        c.strokeStyle = "#fff";
        c.lineWidth = 6.5;
        c.stroke();
        schein(c, 0, 0, 34, "#ffffff", 0.24);
      } else if (p.augen === "herz") {
        herzPfad(c, 15);
        c.fillStyle = "#ff5fae";
        c.fill();
        schein(c, 0, 0, 44, "#ff5fae", 0.45);
      } else if (zu > 0.86) {
        c.beginPath();
        c.moveTo(-12, 1);
        c.quadraticCurveTo(0, 8, 12, 1);
        c.strokeStyle = "#fff";
        c.lineWidth = 5;
        c.stroke();
      } else {
        schein(c, 0, 0, 46, "#ffffff", 0.32 * (1 - zu));
        c.beginPath();
        c.ellipse(0, 0, br, ho * (1 - zu * 0.9), 0, 0, TAU);
        c.fillStyle = "#fff";
        c.fill();
        if (tr > 0) {
          // schräges Lid: außen tiefer als innen
          c.beginPath();
          c.moveTo(-22, -26);
          c.lineTo(22, -26);
          c.lineTo(22, q > 0 ? -3 : -14);
          c.lineTo(-22, q > 0 ? -14 : -3);
          c.closePath();
          c.translate(0, lerp(-14, 3, tr));
          c.fillStyle = "#0b0912";
          c.fill();
        }
      }
      c.restore();
      if (!er && p.augen !== "herz") {
        // Wimpern
        c.beginPath();
        c.moveTo(ax + q * 8, ay - 14 + zu * 14);
        c.lineTo(ax + q * 18, ay - 21 + zu * 16);
        c.moveTo(ax + q * 11, ay - 8 + zu * 9);
        c.lineTo(ax + q * 21, ay - 12 + zu * 12);
        c.strokeStyle = saum;
        c.lineWidth = 3.4;
        c.stroke();
      }
    }
    if (p.traene) {
      const k = (p.traene * 1.1) % 1.1,
        tx = 25 * (1 - Math.abs(d) * 0.16) + d * 26 + 6;
      if (k < 1) {
        const ty = 34 + k * k * 60;
        schein(c, tx, ty, 26, "#7fdcff", 0.5 * (1 - k));
        c.beginPath();
        c.moveTo(tx, ty - 13);
        c.bezierCurveTo(tx + 9, ty + 1, tx + 5, ty + 9, tx, ty + 9);
        c.bezierCurveTo(tx - 5, ty + 9, tx - 9, ty + 1, tx, ty - 13);
        c.fillStyle = farbe("#bdefff", 1 - k * 0.6);
        c.fill();
      }
    }
  }

  if (er) {
    // rote Rippstrickmütze
    c.beginPath();
    c.moveTo(-r - 2, -26);
    c.bezierCurveTo(-r - 6, -96, -40, -122, d * 8, -123);
    c.bezierCurveTo(40, -122, r + 6, -96, r + 2, -26);
    c.quadraticCurveTo(0, p.ruecken ? -2 : -14, -r - 2, -26);
    c.closePath();
    const mg = c.createLinearGradient(-60, -120, 50, -10);
    mg.addColorStop(0, "#ff6a6f");
    mg.addColorStop(0.45, "#e0263a");
    mg.addColorStop(1, "#8d0e24");
    c.fillStyle = mg;
    c.fill();
    c.save();
    c.clip();
    for (let i = -7; i <= 7; i++) {
      const a = (i / 7) * 1.35 + d * 0.35,
        ux = Math.sin(a) * r * 1.05;
      for (const [o, f, w] of [
        [0, "rgba(90,4,20,.62)", 3.6],
        [3.4, "rgba(255,170,170,.26)", 2],
      ] as const) {
        c.beginPath();
        c.moveTo(ux + o, -16);
        c.bezierCurveTo(
          ux * 1.1 + o,
          -70,
          ux * 0.72 + o,
          -108,
          d * 8 + ux * 0.16,
          -123,
        );
        c.strokeStyle = f;
        c.lineWidth = w;
        c.stroke();
      }
    }
    schein(c, -34, -98, 52, "#ffd0d0", 0.3);
    c.restore();
    c.lineWidth = 4.4;
    c.strokeStyle = "#ff5c6e";
    c.stroke();
    // Umschlag
    const y0 = p.ruecken ? -50 : -56,
      bo = p.ruecken ? 20 : 15;
    c.beginPath();
    c.moveTo(-r - 7, y0 + 2);
    c.quadraticCurveTo(0, y0 + bo, r + 7, y0 + 2);
    c.quadraticCurveTo(r + 14, y0 + 20, r + 5, y0 + 38);
    c.quadraticCurveTo(0, y0 + 38 + bo, -r - 5, y0 + 38);
    c.quadraticCurveTo(-r - 14, y0 + 20, -r - 7, y0 + 2);
    c.closePath();
    const ug = c.createLinearGradient(-80, 0, 80, 0);
    ug.addColorStop(0, "#ff5563");
    ug.addColorStop(0.5, "#dc2338");
    ug.addColorStop(1, "#8a0d22");
    c.fillStyle = ug;
    c.fill();
    c.save();
    c.clip();
    for (let i = -11; i <= 11; i++) {
      const a = (i / 11) * 1.45 + ((d * 0.35) % 0.13),
        ux = Math.sin(a) * (r + 9),
        dy = Math.cos(a) * bo * 0.55;
      c.beginPath();
      c.moveTo(ux, y0 + dy - 4);
      c.lineTo(ux * 0.985, y0 + dy + 46);
      c.strokeStyle = "rgba(80,2,16,.6)";
      c.lineWidth = 3.4;
      c.stroke();
    }
    c.restore();
    c.strokeStyle = "#ff7583";
    c.lineWidth = 4.4;
    c.stroke();
    schein(c, 0, -70, 150, "#ff3048", 0.13);
  } else {
    // Pony und Scheitel
    c.beginPath();
    c.moveTo(-r - 8, 26);
    c.bezierCurveTo(-r - 18, -60, -46, -98, d * 10, -96);
    c.bezierCurveTo(48, -98, r + 18, -60, r + 8, 26);
    if (p.ruecken) {
      c.bezierCurveTo(60, 90, -60, 90, -r - 8, 26);
    } else {
      c.bezierCurveTo(r + 2, -10, 48 + d * 14, -34, 22 + d * 20, -50);
      c.bezierCurveTo(0 + d * 14, -20, -52 + d * 10, -14, -r - 8, 26);
    }
    c.closePath();
    const pg = c.createLinearGradient(0, -96, 0, 26);
    pg.addColorStop(0, farbe(misch("#2a0f22", p.h, 0.2)));
    pg.addColorStop(1, "#12070f");
    c.fillStyle = pg;
    c.fill();
    linie();
    c.beginPath();
    c.moveTo(-54, -58);
    c.quadraticCurveTo(-20, -84, 14, -78);
    c.moveTo(-60, -34);
    c.quadraticCurveTo(-30, -56, 4, -58);
    c.moveTo(48, -60);
    c.quadraticCurveTo(66, -40, 70, -10);
    fein(0.55, 2.8);
    // Sternspange
    if (!p.ruecken) {
      c.save();
      c.translate(50 + d * 6, -62);
      c.rotate(0.3);
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10 - Math.PI / 2,
          q = i % 2 ? 7 : 15;
        c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      }
      c.closePath();
      c.fillStyle = "#ffd9ec";
      c.fill();
      schein(c, 0, 0, 34, "#ff9fd0", 0.5);
      c.restore();
    }
  }
  c.restore();
};

/** Herzform um den Nullpunkt, Breite etwa 2r */
export const herzPfad = (c: C, r: number) => {
  c.beginPath();
  c.moveTo(0, r * 0.92);
  c.bezierCurveTo(-r * 0.42, r * 0.56, -r * 1.06, r * 0.16, -r, -r * 0.36);
  c.bezierCurveTo(-r * 0.94, -r * 0.94, -r * 0.24, -r * 1.02, 0, -r * 0.46);
  c.bezierCurveTo(r * 0.24, -r * 1.02, r * 0.94, -r * 0.94, r, -r * 0.36);
  c.bezierCurveTo(r * 1.06, r * 0.16, r * 0.42, r * 0.56, 0, r * 0.92);
  c.closePath();
};
/** natürliches Blinzeln */
export const blinzeln = (t: number, saat = 0) => {
  const n = 2.7 + saat * 0.4,
    k = (t + saat) % n;
  return k < 0.16 ? Math.sin((k / 0.16) * Math.PI) : 0;
};
