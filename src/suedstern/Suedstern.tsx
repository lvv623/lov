/** Lyrics-Edit „Südstern“: Collage aus Clips, leuchtenden Wörtern und freigestellten Gegenständen, Querformat */
import "@fontsource/inter/800.css";
import "@fontsource/pinyon-script";
import { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { klemm, zuf } from "../atemweg/physik";
import { C, weich01 } from "../vektor/werkzeug";
import PLAN from "./plan.json";
import { bereit, flaeche, H, Lage, Szene, SZENEN, W, Wort } from "./szenen";

export const SUEDSTERN_FRAMES = PLAN.bilder;
const BASS = [0.19, 1.72, 3.71, 4.63, 6.62, 7.08, 9.07, 9.99, 11.46], DINGE: Record<string, [number, string[]]> = { box: [36, ["jacke", "rad"]], pferd: [16, ["auto"]], auto: [24, ["schild"]], brille: [36, ["rad"]], uhr: [36, ["rad"]], schuh: [36, ["rad"]], flasche: [36, ["rad"]] }, TR = 12;
const lade = async (p: string) => { const b = new Image(); b.src = staticFile(`suedstern/${p}`); await b.decode(); return b; };
class Buehne {
  private a!: C; private b!: C; private z!: C; private korn!: C; private w!: Record<string, Wort>; private dinge = new Map<string, HTMLImageElement>();
  async lade(m: number) { this.korn = document.createElement("canvas").getContext("2d")!; this.korn.canvas.width = W; this.korn.canvas.height = H; bereit(m); this.a = flaeche(); this.b = flaeche(); this.z = flaeche(); this.w = await (await fetch(staticFile("suedstern/worte.json"))).json(); const d = this.korn.createImageData(W, H); let s = 7; for (let i = 0; i < d.data.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; d.data[i] = d.data[i + 1] = d.data[i + 2] = (s >> 12) & 255; d.data[i + 3] = 15; } this.korn.putImageData(d, 0, 0); }
  private async szene(c: C, i: number, n: number) {
    const p = PLAN.spuren[i], s: Szene = SZENEN[i], g = n - p.von, t = n / 60, x = g / 60, k = `${p.id}_${String(g).padStart(4, "0")}`, [bild, fig] = await Promise.all([lade(`b/${k}.jpg`), p.maske && p.id !== "jungs" ? lade(`m/${k}.webp`) : undefined]);
    await Promise.all(Object.entries(DINGE).filter(([, [, w]]) => w.includes(p.id)).flatMap(([d, [z]]) => Array.from({ length: z }, async (_, j) => { const q = `${d}_${String(j).padStart(2, "0")}`; if (!this.dinge.has(q)) this.dinge.set(q, await lade(`o/${q}.png`)); })));
    let bass = 0; for (const a of BASS) if (t >= a) bass += Math.exp(-(t - a) * 7); const [z0, dz, sx, sy] = s.zoom ?? [1, 0, 0, 0], k2 = z0 + dz * x + 0.012 * bass, l: Lage = { bild, fig, bass, w: this.w, ding: (d, j) => this.dinge.get(`${d}_${String(j).padStart(2, "0")}`)!, zeige: (c2, b) => { c2.save(); c2.filter = s.farbe; c2.drawImage(b, 0, 0, W, H); c2.restore(); } };
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.filter = "none"; c.fillStyle = "#000"; c.fillRect(0, 0, W, H); c.translate(W / 2 + sx + 5 * Math.sin(t * 1.2), H / 2 + sy + 4 * Math.sin(t * 1.5)); c.scale(k2, k2); c.translate(-W / 2, -H / 2); l.zeige(c, bild); s.mal(c, t, x, l);
  }
  /** Übergang über 12 Bilder: beide Szenen laufen weiter und bewegen sich gemeinsam */
  async male(z: C, n: number) {
    const S = PLAN.spuren, i = S.findLastIndex((s) => n >= s.von), g = n - S[i].von, c = this.z; await this.szene(this.a, i, n); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.filter = "none";
    if (i && g < TR) { const art = SZENEN[i - 1].ab, p = weich01((g + 0.5) / TR), q = 1 - p, v = 4 * p * q; await this.szene(this.b, i - 1, n); const A = this.b.canvas, B = this.a.canvas; c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
      if (art === "weich") { c.filter = `blur(${(v * 14).toFixed(1)}px)`; const k = 1 + 0.12 * p; c.drawImage(A, (W * (1 - k)) / 2, (H * (1 - k)) / 2, W * k, H * k); c.globalAlpha = p; const r = 1.14 - 0.14 * p; c.drawImage(B, (W * (1 - r)) / 2, (H * (1 - r)) / 2, W * r, H * r); c.filter = "none"; }
      else for (let j = 0; j < 18; j++) { const o = klemm(p + ((j - 8.5) / 18) * 0.17 * v); c.globalAlpha = 1 / (j + 1); if (art === "zoom") { const k = 1 + 0.9 * o, r = 0.55 + 0.45 * o; c.drawImage(A, (W * (1 - k)) / 2, (H * (1 - k)) / 2, W * k, H * k); c.globalAlpha = (1 / (j + 1)) * weich01((p - 0.25) * 2); c.drawImage(B, (W * (1 - r)) / 2, (H * (1 - r)) / 2, W * r, H * r); } else { const d = art === "links" ? [-1, 0] : art === "rechts" ? [1, 0] : [0, -1]; c.drawImage(A, d[0] * o * W, d[1] * o * H); c.drawImage(B, d[0] * (o - 1) * W, d[1] * (o - 1) * H); } } c.globalAlpha = 1; }
    else c.drawImage(this.a.canvas, 0, 0);
    if (S[i].id !== "schild" || g < TR) { const r = c.createRadialGradient(W / 2, H / 2, 480, W / 2, H / 2, 1180); r.addColorStop(0, "rgba(0,0,0,0)"); r.addColorStop(1, `rgba(0,0,0,${S[i].id === "schild" ? 0.25 : 0.5})`); c.fillStyle = r; c.fillRect(0, 0, W, H); }
    c.globalCompositeOperation = "overlay"; const ox = Math.floor(zuf(n) * 400), oy = Math.floor(zuf(n + 5) * 300); c.drawImage(this.korn.canvas, -ox, -oy, W * 1.4, H * 1.4); c.globalCompositeOperation = "source-over"; const d = 1 - klemm(n / 10) + weich01((n - (SUEDSTERN_FRAMES - 16)) / 15); if (d > 0) { c.fillStyle = `rgba(0,0,0,${Math.min(1, d)})`; c.fillRect(0, 0, W, H); } z.drawImage(c.canvas, 0, 0);
  }
}
/** mass 2 = 3840×2160 */
export const Suedstern: React.FC<{ mass?: number }> = ({ mass = 1 }) => {
  const n = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null), [b] = useState(() => new Buehne()), [da, setDa] = useState(false), [warte] = useState(() => delayRender("Schrift laden"));
  useEffect(() => { Promise.all([document.fonts.load("800 90px 'Inter'", "Aäçş"), document.fonts.load("400 90px 'Pinyon Script'", "Aäü"), b.lade(mass)]).then(() => { setDa(true); continueRender(warte); }).catch(cancelRender); }, [b, warte, mass]);
  useEffect(() => { if (!da) return; const h = delayRender(`Bild ${n}`); let weg = false; b.male(ref.current!.getContext("2d")!, n).then(() => { if (!weg) continueRender(h); }).catch(cancelRender); return () => { weg = true; continueRender(h); }; }, [da, b, n]);
  return <AbsoluteFill style={{ background: "#000" }}><canvas ref={ref} width={W * mass} height={H * mass} /><Audio src={staticFile("suedstern/mix.mp3")} /></AbsoluteFill>;
};
