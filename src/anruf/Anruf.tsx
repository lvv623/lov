/** Lyrics-Edit „Anruf“: ein schwebendes Telefon, auf dem jede Textstelle als App läuft. Hochformat */
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/inter/800.css";
import "@fontsource/inter/900.css";
import { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { klemm, zuf } from "../atemweg/physik";
import { weich01 } from "../vektor/werkzeug";
import { akku, App, APPS } from "./apps";
import { C } from "./figuren";
import { Handy, Haltung, SH, SW } from "./handy";
import { BASS, KLICK, STIMMUNG } from "./regie";
import { leiste, Zeilen } from "./schirm";

const W = 1080, H = 1920, DAUER = 49.8;
export const ANRUF_FRAMES = Math.round(DAUER * 60);
const flaeche = (w: number, h: number) => { const a = document.createElement("canvas"); a.width = w; a.height = h; return a.getContext("2d")!; };
const misch = (a: number, b: number, k: number) => a + (b - a) * k;
class Buehne {
  private s = flaeche(SW, SH); private a = flaeche(SW, SH); private b = flaeche(SW, SH); private z = flaeche(W, H); private klein = flaeche(W / 8, H / 8); private korn = flaeche(W, H); private handy = new Handy(this.s.canvas); private w!: Record<string, Zeilen>;
  async lade() { this.w = await (await fetch(staticFile("anruf/worte.json"))).json(); const d = this.korn.createImageData(W, H); let s = 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; d.data[i] = d.data[i + 1] = d.data[i + 2] = (s >> 12) & 255; d.data[i + 3] = 13; } this.korn.putImageData(d, 0, 0); }
  private app(c: C, a: App, t: number, bass: number) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.filter = "none"; c.globalCompositeOperation = "source-over"; c.save(); a.mal(c, t, t - a.ab, this.w[a.id], bass); c.restore(); leiste(c, a.dunkel ? "#2a1020" : "#fff", akku(t)); }
  /** Bildschirm: App-Wechsel als Wischen, als Karte nach oben oder als Sprung aus einem Symbol */
  private schirm(t: number, bass: number) {
    const i = APPS.findLastIndex((a) => t >= a.ab), x = t - APPS[i].ab, c = this.s, art = STIMMUNG[i].wechsel, D = 0.36; this.app(this.a, APPS[i], t, bass); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = "#07060d"; c.fillRect(0, 0, SW, SH);
    if (i && x < D && art !== "dreh" && art !== "linse") { this.app(this.b, APPS[i - 1], t, bass); const p = weich01(x / D), q = Math.sin(p * Math.PI), karte = (b: HTMLCanvasElement, dx: number, dy: number, s: number, r: number) => { c.save(); c.translate(SW / 2 + dx, SH / 2 + dy); c.scale(s, s); c.beginPath(); c.roundRect(-SW / 2, -SH / 2, SW, SH, r); c.clip(); c.drawImage(b, -SW / 2, -SH / 2); c.restore(); }; if (art === "wisch") { karte(this.b.canvas, -p * (SW + 60), 0, 1 - 0.12 * q, 110); karte(this.a.canvas, (1 - p) * (SW + 60), 0, 1 - 0.12 * q, 110); } else if (art === "hoch") { karte(this.b.canvas, 0, -p * (SH + 60), 1 - 0.14 * q, 110); karte(this.a.canvas, 0, (1 - p) * (SH + 60), 1 - 0.14 * q, 110); } else { karte(this.b.canvas, 0, 0, 1 + 0.25 * p, 110); c.globalAlpha = klemm(p * 3); karte(this.a.canvas, 0, (1 - p) * 420, 0.16 + 0.84 * p, 240 - 130 * p); c.globalAlpha = 1; } } else c.drawImage(this.a.canvas, 0, 0);
    if (t < 1.0) { const k = 1 - weich01((t - 0.62) / 0.3); c.fillStyle = `rgba(0,0,0,${k})`; c.fillRect(0, 0, SW, SH); } const aus = (t - 49.2) / 0.22; if (aus > 0) { c.fillStyle = "#000"; c.globalAlpha = klemm(aus * 1.4); c.fillRect(0, 0, SW, SH); c.globalAlpha = klemm(aus * 4) * klemm(2.4 - aus); c.fillStyle = "#fff"; const h = Math.max(4, SH * 0.2 * (1 - klemm(aus)) ** 3), b = SW * (1 - klemm(aus - 0.6) * 0.99); c.fillRect((SW - b) / 2, SH / 2 - h / 2, b, h); c.globalAlpha = 1; }
    this.handy.neu();
  }
  /** Lage des Telefons: Grundhaltung je App, dazu Schweben, Bassstoß, volle Drehung oder Fahrt durch die Linse */
  private lage(zeit: number): Haltung {
    const t = Math.max(0, zeit);
    const i = APPS.findLastIndex((a) => t >= a.ab), x = t - APPS[i].ab, dauer = (APPS[i + 1]?.ab ?? DAUER) - APPS[i].ab, S = STIMMUNG[i], V = STIMMUNG[Math.max(0, i - 1)], p = weich01((x + 0.02) / 0.62), u = klemm(x / dauer), ende = (s: typeof S) => [s.x, s.y, s.z + s.fahrt, s.rx, s.ry + s.schwenk, s.rz], jetzt = [S.x, S.y, S.z + S.fahrt * u, S.rx, S.ry + S.schwenk * u, S.rz], v = i ? ende(V) : jetzt, q = jetzt.map((n, k) => misch(v[k], n, p)); let bass = 0; for (const b of BASS) if (t >= b && t < b + 0.5) bass += Math.exp(-(t - b) * 9);
    const h: Haltung = { x: q[0] + 0.025 * Math.sin(t * 1.1), y: q[1] + 0.045 * Math.sin(t * 1.35 + 1), z: q[2] + 0.55 + 0.13 * bass, rx: q[3] + 0.028 * Math.sin(t * 0.9), ry: q[4] + 0.045 * Math.sin(t * 0.8 + 2), rz: q[5] + 0.014 * Math.sin(t * 1.2) };
    if (t < 1.35) { const k = 1 - weich01((t - 0.1) / 1.1); h.ry += Math.PI * k; h.z += 1.6 * k * k; h.rz -= 0.35 * k; h.x -= 0.5 * k; } // Anfang: Rückseite dreht sich nach vorn
    const n = APPS[i + 1], w = n && STIMMUNG[i + 1].wechsel; if (w === "dreh" && n.ab - t < 0.3) h.ry += Math.PI * 0.5 * ((0.3 - (n.ab - t)) / 0.3) ** 2; if (S.wechsel === "dreh" && x < 0.42) { const k = 1 - x / 0.42; h.ry -= Math.PI * 1.5 * k * k - 0; } if (w === "linse" && n.ab - t < 0.36) { const k = weich01((0.36 - (n.ab - t)) / 0.22), r = klemm((0.22 - (n.ab - t)) / 0.22) ** 2; h.ry = misch(h.ry, Math.PI, k); h.rx *= 1 - k; h.rz *= 1 - k; h.x = misch(h.x, 0.68, k); h.y = misch(h.y, -1.34, r + (1 - r) * k * 0.6); h.z += 8.9 * r - h.z * r; }
    if (S.wechsel === "linse" && x < 0.5) { const k = 1 - weich01(x / 0.5); h.z += 5.2 * k * k; h.rz += 0.25 * k; } if (S.stoss && t > S.stoss) { const k = Math.exp(-(t - S.stoss) * 5); h.x += 0.12 * k * Math.sin(t * 83); h.y += 0.1 * k * Math.cos(t * 71); h.rz += 0.06 * k * Math.sin(t * 60); } if (t > 49.2) h.z -= 2.2 * weich01((t - 49.2) / 0.6); return h;
  }
  private hinten(c: C, t: number, bass: number) {
    const i = APPS.findLastIndex((a) => t >= a.ab), p = weich01((t - APPS[i].ab) / 0.5), k = this.klein, w = W / 8, h = H / 8, mal = (f: string[], a: number) => { k.globalAlpha = a; const g = k.createLinearGradient(0, 0, w, h); g.addColorStop(0, f[0]); g.addColorStop(0.5, f[1]); g.addColorStop(1, f[2]); k.fillStyle = g; k.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) { const X = w * (0.5 + 0.55 * Math.sin(t * 0.35 + j * 1.9)), Y = h * (0.5 + 0.5 * Math.cos(t * 0.28 + j * 2.3)), r = k.createRadialGradient(X, Y, 0, X, Y, w * 0.75); r.addColorStop(0, f[(j + 1) % 3]); r.addColorStop(1, "rgba(0,0,0,0)"); k.fillStyle = r; k.fillRect(0, 0, w, h); } }; if (i && p < 1) mal(STIMMUNG[i - 1].farben, 1); mal(STIMMUNG[i].farben, i ? p : 1); k.globalAlpha = 1; c.imageSmoothingQuality = "high"; c.drawImage(k.canvas, 0, 0, W, H); c.save(); c.globalCompositeOperation = "screen"; for (let j = 0; j < 20; j++) { const X = ((zuf(j) * 1.3 + t * 0.012 * (zuf(j + 5) - 0.5)) % 1.2) * W, Y = (((zuf(j * 3) - t * 0.03 * (0.4 + zuf(j + 2))) % 1) + 1) % 1 * H, r = 12 + 62 * zuf(j + 9) ** 2, a = (0.05 + 0.09 * zuf(j + 4)) * (1 + 0.8 * bass), g = c.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(255,225,240,${a})`); g.addColorStop(0.8, `rgba(255,225,240,${a * 0.7})`); g.addColorStop(1, "rgba(255,225,240,0)"); c.fillStyle = g; c.fillRect(X - r, Y - r, 2 * r, 2 * r); } c.restore();
  }
  male(ziel: C, n: number) {
    const t = n / 60, c = this.z, i = APPS.findLastIndex((a) => t >= a.ab); let bass = 0; for (const b of BASS) if (t >= b) bass += Math.exp(-(t - b) * 7); this.schirm(t, bass); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.filter = "none"; this.hinten(c, t, bass); const A = this.lage(t - 1 / 240), Z = this.lage(t + 1 / 240), weg = Math.abs(Z.ry - A.ry) * 260 + Math.hypot(Z.x - A.x, Z.y - A.y) * 420 + Math.abs(Z.z - A.z) * 130, N = weg < 9 ? 1 : weg < 26 ? 4 : 8, F = STIMMUNG[i].farben, h0 = this.lage(t);
    const g = c.createRadialGradient(W / 2 + h0.x * 190 + 30, H / 2 + 70, 200, W / 2 + h0.x * 190 + 30, H / 2 + 70, 900); g.addColorStop(0, "rgba(0,0,0,.62)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (N === 1) { this.handy.male(h0, F[0], F[2]); c.drawImage(this.handy.bild, 0, 0); } else { const o = this.a; o.canvas.width = W; o.canvas.height = H; o.globalCompositeOperation = "lighter"; for (let k = 0; k < N; k++) { this.handy.male(this.lage(t + ((k + 0.5) / N - 0.5) / 110), F[0], F[2]); o.globalAlpha = 1 / N; o.drawImage(this.handy.bild, 0, 0); } c.drawImage(o.canvas, 0, 0); o.canvas.width = SW; o.canvas.height = SH; } // Verwischung nur bei schneller Bewegung
    const d = APPS[i + 1] && STIMMUNG[i + 1].wechsel === "linse" ? klemm((0.09 - (APPS[i + 1].ab - t)) / 0.09) : STIMMUNG[i].wechsel === "linse" ? 1 - klemm((t - APPS[i].ab) / 0.12) : 0; if (d > 0) { c.fillStyle = `rgba(4,5,12,${d})`; c.fillRect(0, 0, W, H); } for (const k of KLICK) { const e = (t - k) / 0.3; if (e > 0 && e < 1) { c.fillStyle = `rgba(255,255,255,${0.22 * (1 - e) ** 2})`; c.fillRect(0, 0, W, H); } }
    const v = c.createRadialGradient(W / 2, H / 2, 620, W / 2, H / 2, 1240); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.5)"); c.fillStyle = v; c.fillRect(0, 0, W, H); c.globalCompositeOperation = "overlay"; c.drawImage(this.korn.canvas, -Math.floor(zuf(n) * 300), -Math.floor(zuf(n + 5) * 500), W * 1.3, H * 1.3); c.globalCompositeOperation = "source-over"; const e = 1 - klemm(n / 12) + weich01((t - 49.45) / 0.3); if (e > 0) { c.fillStyle = `rgba(0,0,0,${Math.min(1, e)})`; c.fillRect(0, 0, W, H); } ziel.drawImage(c.canvas, 0, 0);
  }
}
export const Anruf: React.FC = () => {
  const n = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null), [b] = useState(() => new Buehne()), [da, setDa] = useState(false), [warte] = useState(() => delayRender("Schrift laden"));
  useEffect(() => { Promise.all([...[500, 600, 700, 800, 900].map((d) => document.fonts.load(`${d} 90px 'Inter'`, "Aäß€")), b.lade()]).then(() => { setDa(true); continueRender(warte); }).catch(cancelRender); }, [b, warte]);
  useEffect(() => { if (!da) return; const h = delayRender(`Bild ${n}`); try { b.male(ref.current!.getContext("2d")!, n); } catch (e) { cancelRender(e); } continueRender(h); }, [da, b, n]);
  return <AbsoluteFill style={{ background: "#000" }}><canvas ref={ref} width={W} height={H} /><Audio src={staticFile("anruf/mix.mp3")} /></AbsoluteFill>;
};
