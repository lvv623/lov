/** Liedtext in verschiedenen Schriftwelten; jedes Wort ist eine plastische Tafel mit eigener Bewegung */
import * as THREE from "three";
import { Tafel, tafelbild, type Tafelbild } from "./objekt";
import { klemm, misch, nachfedern, stoss, wackel, weich, zuf } from "./physik";
export const BLOCK = "'Sofia Sans Extra Condensed'",
  GOTISCH = "'UnifrakturCook'",
  SPRAY = "'Permanent Marker'",
  MONO = "'Share Tech Mono'";
const ZEITUNG = ["'Abril Fatface'", "'Special Elite'", "'Alfa Slab One'", BLOCK, "Georgia"];
export type Stil = "block" | "gotisch" | "beton" | "chrom" | "zeitung" | "rauch";
export const leinwand = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return c.getContext("2d", { willReadFrequently: false })!;
};
const messen = (s: string, f: string) => {
  const c = leinwand(4, 4);
  c.font = f;
  const m = c.measureText(s);
  return { l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, o: m.actualBoundingBoxAscent, u: m.actualBoundingBoxDescent };
};
/** raue Kanten: kleine Ausbrüche und Kratzer */
const rau = (c: CanvasRenderingContext2D, s: number, staerke: number) => {
  const { width: w, height: h } = c.canvas;
  c.save();
  c.globalCompositeOperation = "destination-out";
  for (let i = 0; i < staerke * 340; i++) {
    c.globalAlpha = 0.25 + zuf(s + i) * 0.75;
    c.beginPath();
    const r = Math.pow(zuf(s + i * 3), 7) * 4.5 + 0.6;
    c.ellipse(zuf(s + i * 5) * w, zuf(s + i * 7) * h, r * (1 + zuf(i) * 2), r, zuf(i * 9) * 3, 0, 7);
    c.fill();
  }
  c.lineCap = "round";
  for (let i = 0; i < staerke * 15; i++) {
    c.globalAlpha = 0.35 + zuf(i + s) * 0.5;
    c.lineWidth = 0.6 + zuf(i * 2 + s) * 2;
    const x = zuf(s + i * 11) * w, y = zuf(s + i * 13) * h, l = 30 + zuf(i * 4 + s) * 190, a = -0.35 + zuf(i + s) * 0.3;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  c.restore();
};
const koernung = (c: CanvasRenderingContext2D, s: number, n: number, dunkel: string, hell: string) => {
  const { width: w, height: h } = c.canvas;
  c.save();
  c.globalCompositeOperation = "source-atop";
  for (let i = 0; i < n; i++) {
    c.globalAlpha = 0.05 + zuf(i * 3 + s) * 0.3;
    c.fillStyle = zuf(i + s) > 0.5 ? dunkel : hell;
    const r = Math.pow(zuf(i * 7 + s), 6) * 16 + 0.7;
    c.beginPath();
    c.arc(zuf(i * 11 + s) * w, zuf(i * 13 + s) * h, r, 0, 7);
    c.fill();
  }
  c.restore();
};
const lager = new Map<string, Tafelbild>();
export const wortbild = (text: string, stil: Stil, rot = false, unscharf = 0): Tafelbild => {
  const key = [text, stil, rot, unscharf].join("|");
  let b = lager.get(key);
  if (b) return b;
  const got = stil === "gotisch",
    f = `${got ? 700 : 900} 260px ${got ? GOTISCH : BLOCK}`,
    s = got ? text : text.toUpperCase(),
    m = messen(s, f),
    r = 14 + unscharf * 2,
    c = leinwand(m.l + m.r + r * 2, m.o + m.u + r * 2),
    x = r + m.l, y = r + m.o, saat = text.length * 31 + text.charCodeAt(0);
  c.font = f;
  if (unscharf) c.filter = `blur(${unscharf}px)`;
  const v = c.createLinearGradient(0, r, 0, c.canvas.height - r);
  if (stil === "beton") { v.addColorStop(0, "#b9b6b0"); v.addColorStop(1, "#6d6a66"); }
  else if (stil === "chrom") { v.addColorStop(0, "#fff"); v.addColorStop(1, "#bbb"); }
  else if (rot) { v.addColorStop(0, "#ff2a22"); v.addColorStop(1, "#a80610"); }
  else { v.addColorStop(0, "#ffffff"); v.addColorStop(1, "#cfcbc8"); }
  c.fillStyle = v;
  c.fillText(s, x, y);
  c.filter = "none";
  if (!unscharf) {
    if (stil === "block" || stil === "rauch") rau(c, saat, stil === "block" ? 1 : 0.4);
    if (stil === "beton") { koernung(c, saat, 2600, "#1c1a19", "#efeae2"); rau(c, saat, 0.8); }
  }
  b = tafelbild(c.canvas, c.canvas.width, c.canvas.height, got ? 0.012 : stil === "chrom" ? 0.03 : 0.012, stil === "beton" ? 2.5 : 0.4);
  lager.set(key, b);
  return b;
};
/** ein aus der Zeitung gerissener Buchstabe */
const schnipsel = (z: string, i: number): Tafelbild => {
  const key = `z${z}${i}`;
  let b = lager.get(key);
  if (b) return b;
  const s = i * 17.3 + z.charCodeAt(0),
    fam = ZEITUNG[Math.floor(zuf(s) * ZEITUNG.length)],
    gr = 200, t = zuf(s + 1) > 0.35 ? z.toUpperCase() : z.toLowerCase(),
    f = `${fam === BLOCK ? 900 : 400} ${gr}px ${fam}`,
    m = messen(t, f), r = 30,
    c = leinwand(m.l + m.r + r * 2, Math.max(m.o + m.u, 120) + r * 2), w = c.canvas.width, h = c.canvas.height,
    art = zuf(s + 2),
    [papier, tinte] = art < 0.45 ? ["#d9d0ba", "#15110e"] : art < 0.65 ? ["#1b1817", "#eee6d6"] : art < 0.85 ? ["#a30d12", "#f3e9da"] : ["#c9c5bd", "#a30d12"];
  c.beginPath();
  for (let k = 0; k < 28; k++) {
    const e = Math.floor(k / 7), q = (k % 7) / 7, j = 2 + zuf(s + k) * 11,
      p = [[q * w, j], [w - j, q * h], [w - q * w, h - j], [j, h - q * h]][e];
    if (k) c.lineTo(p[0], p[1]);
    else c.moveTo(p[0], p[1]);
  }
  c.closePath();
  c.fillStyle = papier;
  c.fill();
  c.save();
  c.clip();
  // durchscheinende Zeitungszeilen
  c.globalAlpha = 0.13;
  c.fillStyle = tinte;
  for (let k = 0; k < 14; k++) for (let x = 6; x < w; x += 9 + zuf(k + x) * 20) c.fillRect(x, k * 15 + 5, 5 + zuf(k * 3 + x) * 12, 5);
  c.globalAlpha = 1;
  c.fillStyle = tinte;
  c.font = f;
  c.fillText(t, r + m.l, (h - m.o - m.u) / 2 + m.o);
  c.restore();
  koernung(c, s, 500, "#4a3f30", "#fff8e8");
  b = tafelbild(c.canvas, w, h, 0.02, 0.5);
  lager.set(key, b);
  return b;
};

export type Rein = "schuss" | "knall" | "rauch" | "glitch" | "fall" | "dreh" | "links" | "rechts" | "tipp" | "tief";
export type Raus = "zerfall" | "splitter" | "glitch" | "zoom" | "rauch" | "schnitt" | "fallen";
export interface Wort {
  w: string;
  a: number;
  rot?: boolean;
  rein?: Rein;
  stil?: Stil;
  /** Größe innerhalb der Reihe */
  g?: number;
}
export interface Block {
  stil: Stil;
  reihen: Wort[][];
  bis: number;
  /** Mitte und Breite (Bild: x ±1,02, y ±1,82) */
  y: number;
  x?: number;
  breite?: number;
  hoch?: number;
  rein?: Rein;
  raus?: Raus;
  neig?: [number, number, number];
  /** Text steht hinter allem, was näher als dieser Abstand ist */
  hinter?: number;
  /** Farbe des Leuchtrands, sonst Rot */
  glut?: [number, number, number];
  /** nachlaufende, unscharfe Kopien */
  echo?: number;
  bruchBei?: number;
  zeilenabstand?: number;
}
interface Glied {
  t: Tafel;
  x: number;
  y: number;
  b: number;
  w: Wort;
  i: number;
  stil: Stil;
  echos: Tafel[];
  zeichen?: number;
}
export class Liedtext {
  szene = new THREE.Scene();
  kamera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 40);
  private bl: { b: Block; g: Glied[]; an: number; gr: THREE.Group }[] = [];
  constructor(bloecke: Block[], tiefe: Record<string, THREE.IUniform>) {
    this.kamera.position.z = 5;
    for (const b of bloecke) {
      const g: Glied[] = [], gr = new THREE.Group(), W = b.breite ?? 1.8, L = 0.035;
      const reihen = b.reihen.map((r) => {
        const teile = r.map((w, i) => {
          const stil = w.stil ?? b.stil,
            bilder = stil === "zeitung" ? [...w.w].map((z, k) => schnipsel(z, k + i * 10 + Math.round(w.a * 3))) : [wortbild(w.w, stil, w.rot)];
          return { w, stil, bilder, gr: w.g ?? 1, br: bilder.map((q) => (1 / q.seite) * (w.g ?? 1) * (stil === "zeitung" ? 0.85 + zuf(w.a + q.seite) * 0.3 : 1)) };
        });
        const summe = teile.reduce((s, t) => s + t.br.reduce((a, c) => a + c, 0), 0),
          luecken = (r.length - 1) * L * 1.6;
        return { teile, h: Math.min(b.hoch ?? 0.62, (W - luecken) / summe), summe, luecken };
      });
      const za = b.zeilenabstand ?? 0.05,
        H = reihen.reduce((s, r) => s + r.h, 0) + za * (reihen.length - 1);
      let y = H / 2;
      reihen.forEach((r) => {
        let x = -(r.summe * r.h + r.luecken) / 2;
        r.teile.forEach((t) => {
          t.bilder.forEach((bi, k) => {
            const br = t.br[k] * r.h,
              ta = new Tafel(bi, {
                nx: t.stil === "zeitung" ? 6 : Math.min(44, Math.round(14 / bi.seite)),
                tiefe, hell: t.stil !== "beton",
                dick: t.stil === "chrom" ? 0.05 : 0.015,
                lagen: t.stil === "zeitung" ? 0 : t.stil === "beton" ? 9 : t.stil === "gotisch" ? 3 : 6,
                lagenabstand: ((t.stil === "beton" ? 0.022 : 0.009) * r.h) / br,
              }),
              echos = b.echo && t.stil !== "zeitung" ? Array.from({ length: b.echo }, (_, e) => new Tafel(wortbild(t.w.w, t.stil, t.w.rot || e % 2 === 0, 5 + e * 5), { nx: 6, tiefe, hell: true, dick: 0 })) : [];
            if (b.hinter) ta.u.hinter.value = b.hinter;
            for (const e of echos) { if (b.hinter) e.u.hinter.value = b.hinter; gr.add(e.gruppe); }
            gr.add(ta.gruppe);
            g.push({ t: ta, x: x + br / 2, y: y - r.h / 2, b: br, w: t.w, i: g.length, stil: t.stil, echos, zeichen: t.stil === "zeitung" ? k : undefined });
            x += br;
          });
          x += L * 1.6;
        });
        y -= r.h + za;
      });
      this.szene.add(gr);
      this.bl.push({ b, g, an: Math.min(...b.reihen.flat().map((w) => w.a)), gr });
    }
  }
  setze(t: number, bass: number) {
    this.bl.forEach(({ b, g, an, gr }, bi) => {
      const raus = klemm((t - b.bis) / 0.16);
      gr.visible = t > an - 0.12 && raus < 1;
      if (!gr.visible) return;
      const n = b.neig ?? [0, 0, 0],
        lauf = t - an;
      gr.position.set((b.x ?? 0) + wackel(t * 1.1, bi) * 0.012, b.y + wackel(t * 1.3, bi + 5) * 0.012 + bass * 0.012 * Math.sin(t * 90), lauf * 0.035);
      gr.rotation.set(n[0] + wackel(t * 0.7, bi + 2) * 0.03, n[1] * (1 - lauf * 0.22) + wackel(t * 0.6, bi + 3) * 0.05, n[2]);
      for (const q of g) {
        const k = q.zeichen ?? 0,
          x = t - q.w.a + 0.05 - k * 0.028, u = q.t.u, o = q.t.gruppe, s0 = q.i * 3 + bi * 17;
        o.visible = x > 0;
        for (const e of q.echos) e.gruppe.visible = x > 0;
        if (x <= 0) continue;
        const rein = q.w.rein ?? b.rein ?? "schuss", d = klemm(x / 0.13), e = Math.pow(1 - d, 2), nach = nachfedern(x - 0.13, 1, 1, 420, 15);
        const p = new THREE.Vector3(q.x, q.y, 0), r = new THREE.Vector3((zuf(s0) - 0.5) * 0.04, 0, (zuf(s0 + 1) - 0.5) * 0.035);
        let sk = q.b;
        u.zeit.value = t; u.deck.value = 1; u.mode.value = 0; u.streu.value = 0; u.bruch.value = 0; u.gli.value = 0; u.bew.value.set(0, 0); u.sil.value = 0; u.kon.value = 0;
        u.blitz.value = 0.9 * stoss(x - 0.06, 0.16);
        u.hell.value = q.w.rot && q.stil !== "gotisch" ? 1.75 : 1;
        if (b.glut) u.kf.value.setRGB(...b.glut);
        u.chrom.value = q.stil === "chrom" ? 1 : 0;
        u.kon.value = q.stil === "gotisch" ? 0.75 + bass * 0.5 : q.w.rot ? 0.22 + bass * 0.3 : 0;
        if (rein === "schuss") { p.z += e * 3.2; sk *= 1 - nach * 1.6; u.deck.value = klemm(d * 2.5); u.bew.value.set(0, e * 0.25); r.z += e * 0.2 * (zuf(s0 + 2) - 0.5); }
        else if (rein === "knall") { sk *= 1 + e * 0.9 - nach * 2.4; u.deck.value = klemm(d * 3); }
        else if (rein === "links" || rein === "rechts") { const v = rein === "links" ? -1 : 1; p.x += v * (e * 2.2 - nach * 1.6); u.bew.value.set(e * 0.5, 0); r.y += v * e * 0.9; }
        else if (rein === "rauch") { u.mode.value = 2; u.auf.value = weich(x, 0, 0.42); u.deck.value = weich(x, 0, 0.1); p.y -= (1 - weich(x, 0, 0.6)) * 0.12; sk *= 1 + (1 - weich(x, 0, 0.6)) * 0.12; }
        else if (rein === "glitch") { u.gli.value = x < 0.22 ? 1 - x * 3 : stoss((t * 2.1 + q.i * 0.37) % 1, 0.09) * 0.6; if (x < 0.2) { const z = Math.floor(t * 30); p.x += (zuf(z) - 0.5) * 0.3; p.y += (zuf(z + 4) - 0.5) * 0.12; u.deck.value = zuf(z + 7) > 0.25 ? 1 : 0; } }
        else if (rein === "fall") { const h = x < 0.16 ? Math.pow(1 - x / 0.16, 1) : 0; p.y += h * (1.1 + h) * 1.4; u.bew.value.set(0, h * 0.35); p.y += Math.abs(nachfedern(x - 0.16, 1.1, 1.5, 420, 15)); r.z += nachfedern(x - 0.16, 1, 1.4, 260, 12) * (zuf(s0) - 0.5) * 2.5; }
        else if (rein === "dreh") { r.y += Math.pow(1 - klemm(x / 0.32), 2) * 3.6; r.x += nach; u.deck.value = klemm(d * 2); }
        else if (rein === "tief") { p.z -= Math.pow(1 - klemm(x / 0.3), 2) * 8; u.deck.value = klemm(x / 0.15); }
        if (q.stil === "chrom") { r.y += Math.sin(t * 2.4 + q.i) * 0.28; r.x += Math.sin(t * 1.9) * 0.1; }
        if (q.stil === "zeitung") {
          // Stop-Motion: nur zwölf Lagen je Sekunde
          const z = Math.floor(t * 12);
          r.z += (zuf(s0 + z) - 0.5) * 0.11 + (zuf(s0) - 0.5) * 0.22; p.x += (zuf(s0 + z * 3) - 0.5) * 0.012; p.y += (zuf(s0 + z * 5) - 0.5) * 0.012 + (zuf(s0 + 4) - 0.5) * 0.07;
          sk *= 1 + (x < 0.1 ? 0.5 : 0); p.z += q.i * 0.002; u.deck.value = 1;
        }
        sk *= 1 + bass * (q.w.rot ? 0.05 : 0.018);
        if (b.bruchBei && t > b.bruchBei) { const v = t - b.bruchBei; u.bruch.value = Math.pow(v, 0.75) * 1.5; u.deck.value *= 1 - weich(v, 0.35, 0.6); }
        if (raus > 0) {
          const a = b.raus ?? "zoom";
          if (a === "zerfall") u.streu.value = raus * 0.9;
          else if (a === "splitter") u.bruch.value = raus * 0.8;
          else if (a === "glitch") { u.gli.value = 0.5 + raus * 0.5; u.mode.value = 3; u.auf.value = 1 - raus; }
          else if (a === "zoom") { p.z += raus * raus * 2.6; p.multiplyScalar(1 + raus * 0.4); }
          else if (a === "rauch") { u.mode.value = 2; u.auf.value = 1 - raus; }
          else if (a === "fallen") { p.y -= raus * raus * 2.6; r.z += (zuf(s0) - 0.5) * raus * 2; u.bew.value.set(0, raus * 0.3); }
          if (a !== "schnitt") u.deck.value *= 1 - weich(raus, 0.55, 1);
          else o.visible = false;
        }
        o.position.copy(p);
        o.rotation.set(r.x, r.y, r.z);
        o.scale.setScalar(sk);
        q.echos.forEach((ec, i) => {
          const v = 1 + i, z = klemm(x / (0.25 + i * 0.12));
          ec.u.zeit.value = t; ec.u.deck.value = (0.34 / v + 0.08) * z * (1 - raus); ec.u.um.value = 0.9;
          ec.gruppe.position.set(p.x + Math.sin(t * (0.9 + i * 0.5) + i) * 0.07 * v, p.y + (i % 2 ? -1 : 1) * v * misch(0.1, 0.26, klemm(x / 1.2)), -0.35 * v - x * 0.2 * v);
          ec.gruppe.scale.setScalar(sk * (1 + v * 0.12));
          ec.gruppe.renderOrder = -10;
          ec.netz.renderOrder = -10 - i;
        });
      }
    });
  }
}
