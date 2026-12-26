/** Lyrics-Edit „Vektor“: weißer Grund, Schnörkel, Bänder und schwarze Schattenfiguren, 4:3 */
import "@fontsource/share-tech-mono";
import { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { klemm } from "../atemweg/physik";
import { ENDE, H, Lage, Szene, SZENEN, T0, TAKT, W, WORT } from "./szenen";
import { C, raus, weich01 } from "./werkzeug";

export const VEKTOR_FRAMES = ENDE * 60;
/** Zahl der Einzelbilder je Figur; laufen vor und zurück */
const FIG: Record<string, [number, number, number?]> = { rad: [50, 28], kopf: [13, 22, 11], rap: [13, 26], gruppe: [20, 24], buehne: [39, 26], laden: [20, 14], steht: [27, 26], ruecken: [29, 9] }, FEST = ["auto", "autorand", "schuh", "schild", "stadt"];
const lager = new Map<string, HTMLImageElement>();
async function hol(p: string) { let b = lager.get(p); if (!b) { b = new Image(); b.src = staticFile(`vektor/${p}.png`); await b.decode(); lager.set(p, b); if (lager.size > 16) { const k = [...lager.keys()].find((x) => x.startsWith("f/")); if (k) lager.delete(k); } } return b; }
const flaeche = () => { const a = document.createElement("canvas"); a.width = W; a.height = H; return a.getContext("2d")!; };
class Buehne {
  private a = flaeche(); private b = flaeche();
  private async szene(c: C, s: Szene, t: number) {
    const x = t - s.a, n = Math.floor(Math.max(0, x) * 60), da: Record<string, HTMLImageElement> = {}; await Promise.all([...FEST.map(async (k) => { da[k] = await hol(k); }), ...(s.figur ?? []).map(async (k) => { const [z, f, o = 0] = FIG[k], i = Math.floor((n / 60) * f) % (2 * z - 2); da[k] = await hol(`f/${k}_${String(o + (i < z ? i : 2 * z - 2 - i)).padStart(2, "0")}`); })]);
    const q = (t - T0) / TAKT, p = (q - Math.floor(q)) * TAKT, l: Lage = { bild: (k) => da[k], bass: Math.exp(-p * 9), schlag: Math.floor(q) }; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.filter = "none"; c.fillStyle = "#fff"; c.fillRect(0, 0, W, H);
    const k = 1.005 + 0.022 * x / 2 + 0.009 * l.bass; c.translate(W / 2 + 4 * Math.sin(t * 1.3), H / 2 + 3 * Math.sin(t * 1.7)); c.scale(k, k); c.rotate(0.004 * Math.sin(t * 1.1)); c.translate(-W / 2, -H / 2); s.mal(c, t, x, l);
  }
  async male(z: C, n: number) {
    const t = n / 60, i = SZENEN.findLastIndex((s) => t >= s.a), s = SZENEN[i], nx = SZENEN[i + 1], D = 0.16; await this.szene(this.a, s, t); const A = this.a.canvas; z.setTransform(1, 0, 0, 1, 0, 0); z.globalAlpha = 1; z.fillStyle = "#fff"; z.fillRect(0, 0, W, H);
    // Übergänge: Weißblende, Kameraschwenk oder Zoom, jeweils zur Hälfte vor und nach dem Schnitt
    const vor = nx ? klemm(1 - (nx.a - t) / D) : 0, nach = i ? klemm(1 - (t - s.a) / D) : 0, art = vor > 0 ? s.aus : nach > 0 ? SZENEN[i - 1].aus : "", v = vor > 0 ? vor * vor * vor : nach * nach * nach, r = vor > 0 ? -1 : 1;
    if (!art) z.drawImage(A, 0, 0);
    else if (art === "weiss") { const k = 1 + 0.1 * v; z.save(); z.globalAlpha = 1 - 0.97 * weich01(vor > 0 ? vor : nach); z.filter = `blur(${(v * 16).toFixed(1)}px)`; z.translate(W / 2, H / 2); z.scale(k, k); z.drawImage(A, -W / 2, -H / 2); z.restore(); }
    else { const M = 9, c = this.b; c.setTransform(1, 0, 0, 1, 0, 0); for (let j = 0; j < M; j++) { const o = v + (v * 0.32 * (j - M / 2)) / M; c.save(); c.globalAlpha = 1 / (j + 1); const k = art === "zoom" ? (r < 0 ? 1 + 1.5 * o : 1 - 0.55 * o) : 1, X = (W * (1 - k)) / 2 + (art === "links" ? r * o * W : 0), Y = (H * (1 - k)) / 2 + (art === "hoch" ? r * o * H : 0); c.drawImage(A, X, Y, W * k, H * k); c.fillStyle = "#fff"; c.beginPath(); c.rect(0, 0, W, H); c.rect(X, Y, W * k, H * k); c.fill("evenodd"); c.restore(); } z.drawImage(c.canvas, 0, 0); }
    const an = 1 - raus(t / 0.12), ab = weich01((t - (ENDE - 0.24)) / 0.2); if (an + ab > 0) { z.fillStyle = `rgba(255,255,255,${Math.min(1, an + ab)})`; z.fillRect(0, 0, W, H); }
  }
}
export const Vektor: React.FC = () => {
  const n = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null), [b] = useState(() => new Buehne()), [da, setDa] = useState(false), [warte] = useState(() => delayRender("Schrift laden"));
  useEffect(() => { Promise.all([document.fonts.load("400 90px 'Share Tech Mono'", "Aäß€"), fetch(staticFile("vektor/worte.json")).then((r) => r.json())]).then(([, l]) => { WORT.splice(0, WORT.length, ...l); setDa(true); continueRender(warte); }).catch(cancelRender); }, [warte]);
  useEffect(() => { if (!da) return; const h = delayRender(`Bild ${n}`); let weg = false; b.male(ref.current!.getContext("2d")!, n).then(() => { if (!weg) continueRender(h); }).catch(cancelRender); return () => { weg = true; continueRender(h); }; }, [da, b, n]);
  return <AbsoluteFill style={{ background: "#fff" }}><canvas ref={ref} width={W} height={H} /><Audio src={staticFile("vektor/mix.mp3")} /></AbsoluteFill>;
};
