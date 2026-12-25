/** Lyrics-Video in Schwarz-Weiß: Wörter erscheinen auf die Silbe, die Kamera schneidet, wischt nach rechts oder springt heran */
import { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

/** Ausschnitt des Liedes: beginnt und endet auf einem Taktanfang */
const AB = 4.823, LANG = 44.38, TAKT = 1.23275, EINS = 1.13;
export const SERA_FRAMES = Math.floor(LANG * 60);
const W = 1080, H = 1920, RAND = 40, GROESSE = 100;
type Art = "schnitt" | "wisch" | "ruck";
interface Satz { von: number; hell: number; worte: [string, number][]; kam: [number, number, number, Art, number?][]; inv?: number[] }
interface Glyphe { z: string; x: number; b: number; t: number; wort: number; nr: number }
interface Fertig extends Satz { g: Glyphe[]; feld: [number, number][] }

const klemm = (x: number) => Math.min(1, Math.max(0, x)), weich = (x: number) => { const k = klemm(x); return k * k * k * (k * (k * 6 - 15) + 10); };
const raus = (x: number) => 1 - Math.pow(1 - klemm(x), 4);
/** ruhiges Zittern aus wenigen Sinuswellen, −1 … 1 */
const wackel = (t: number, n: number) => (Math.sin(t * 1.9 + n * 7.3) + 0.6 * Math.sin(t * 3.1 + n * 3.1) + 0.3 * Math.sin(t * 5.3 + n * 11.7)) / 1.9;

/** Anfangs großes Maß für die Kamera: Mitte und Schriftgröße, damit die Wörter i–j passen */
const blick = (s: Fertig, k: Satz["kam"][number]) => {
  const a = s.feld[k[1]][0], e = s.feld[k[2]][1], voll = k[4];
  return { x: (a + e) / 2, f: Math.min(voll ? 5.8 : 3.1, (voll ?? 900) / (e - a)) };
};
const kamera = (s: Fertig, t: number) => {
  let p = blick(s, s.kam[0]), fokus = s.kam[0], i = 0, ruck = 0, eile = 0;
  for (const k of s.kam) {
    const z = blick(s, k);
    if (k[3] === "schnitt") { if (t >= k[0]) { p = z; fokus = k; ruck = 0.035 * (1 - raus((t - k[0]) / 0.16)); i = k[0]; eile = 0; } }
    else if (k[3] === "wisch") {
      // steht still, reißt kurz vor der Silbe los und federt am Ziel nach
      const q = (t - k[0] + 0.17) / 0.34;
      if (q > 0) { const e = weich(q), nach = q > 1 ? Math.exp(-(q - 1) * 3.2) * Math.sin((q - 1) * 7) * 0.02 : 0; p = { x: p.x + (z.x - p.x) * (e + nach), f: p.f * Math.pow(z.f / p.f, e) * (1 - 0.16 * Math.sin(Math.PI * klemm(q))) }; ruck = 0; fokus = k; i = k[0]; eile = Math.sin(Math.PI * klemm(q)); }
    } else if (t >= k[0] - 0.03) {
      // plötzlicher Zoom: in fünf Bildern da, leicht darüber hinaus
      const q = t - k[0] + 0.03, e = raus(q / 0.13), ueber = 0.085 * Math.exp(-q * 9) * klemm(q / 0.05);
      p = { x: p.x + (z.x - p.x) * e, f: p.f * Math.pow(z.f / p.f, e) }; ruck = ueber; fokus = k; i = k[0]; eile = Math.exp(-q * 11);
    }
  }
  // gehaltene Töne: ganz langsam weiter heran
  return { x: p.x, f: p.f * (1 + ruck) * (1 + 0.04 * (1 - Math.exp(-0.4 * Math.max(0, t - i)))), eile, fokus };
};
/** Bass: großer Schlag alle zwei Takte, kleiner dazwischen */
const bass = (t: number) => { const n = (t - EINS) / TAKT, i = Math.floor(n + 0.02), x = Math.max(0, (n - i) * TAKT); return (i % 2 ? 0.45 : 1) * Math.exp(-x * 7) * klemm(x / 0.02 + 0.3); };

const male = (c: CanvasRenderingContext2D, saetze: Fertig[], t: number) => {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "source-over";
  c.clearRect(0, 0, W + 2 * RAND, H);
  const s = saetze.findLast((x) => t >= x.von);
  if (!s) return 0;
  const k = kamera(s, t), b = bass(t), f = k.f * (1 + b * 0.022), zit = 1 + b * 0.9;
  // Wackeln wie in der Vorlage: langsames Schweben, Neigen und Kippen
  const dx = wackel(t, 1) * 11 * zit, dy = wackel(t * 0.9, 2) * 13 * zit + b * 5 * Math.sin(t * 60), dreh = wackel(t * 0.8, 3) * 0.017 + k.eile * 0.012, scher = wackel(t * 0.75, 4) * 0.026 - k.eile * 0.09, breit = 1 + wackel(t * 0.7, 5) * 0.015;
  c.translate(RAND + W / 2 + dx, H / 2 + dy);
  c.transform(breit, 0, scher, 1, 0, 0);
  c.rotate(dreh);
  c.scale(f, f);
  c.translate(-k.x, GROESSE * 0.35);
  c.font = `${GROESSE}px Bebas`; c.fillStyle = c.strokeStyle = "#fff"; c.lineWidth = GROESSE * 0.016; c.lineJoin = "round"; c.textAlign = "center"; c.textBaseline = "alphabetic";
  for (const g of s.g) {
    const vor = s.kam.some((q) => q[3] === "wisch" && q[1] === g.wort) ? 0.2 : 0, an = t - g.t + vor;
    if (an < 0) continue;
    // Wörter außerhalb des Ausschnitts verschwinden, sobald die Kamera angekommen ist
    const da = g.wort >= k.fokus[1] && g.wort <= k.fokus[2] ? 1 : k.fokus[3] === "schnitt" ? 0 : 1 - klemm((t - k.fokus[0] - 0.02) / 0.09);
    if (da <= 0) continue;
    const pop = vor ? 0 : 0.14 * (1 - raus(an / 0.13)), n = g.nr + s.von;
    c.save(); c.globalAlpha = da;
    c.translate(g.x + g.b / 2 + wackel(t * 1.25, n) * 0.55, -35 + wackel(t * 1.1, n + 40) * 0.95);
    c.rotate(wackel(t * 1.05, n + 80) * 0.011);
    c.scale(1 + pop, 1 + pop);
    c.fillText(g.z, 0, 35); c.strokeText(g.z, 0, 35);
    c.restore();
  }
  return k.eile;
};

export const Sera: React.FC = () => {
  const n = useCurrentFrame(), { fps } = useVideoConfig(), ref = useRef<HTMLCanvasElement>(null), [satz, setSatz] = useState<Fertig[] | null>(null), [warte] = useState(() => delayRender("Schrift und Text laden"));
  useEffect(() => {
    (async () => {
      const schrift = new FontFace("Bebas", `url(${staticFile("sera/bebas.woff2")})`);
      await schrift.load();
      (document.fonts as unknown as Set<FontFace>).add(schrift);
      const roh = (await (await fetch(staticFile("sera/worte.json"))).json()) as Satz[], c = document.createElement("canvas").getContext("2d")!;
      c.font = `${GROESSE}px Bebas`;
      setSatz(roh.map((s) => {
        let x = 0, nr = 0; const g: Glyphe[] = [], feld: [number, number][] = [];
        s.worte.forEach(([w, t], wort) => {
          const W0 = w.toUpperCase(); feld.push([x, x + c.measureText(W0).width]);
          [...W0].forEach((z, i) => { const a = c.measureText(W0.slice(0, i)).width, e = c.measureText(W0.slice(0, i + 1)).width; g.push({ z, x: x + a, b: e - a, t, wort, nr: nr++ }); });
          x = feld[wort][1] + GROESSE * 0.2;
        });
        return { ...s, g, feld };
      }));
    })().catch(cancelRender);
  }, []);
  useEffect(() => {
    const c = ref.current?.getContext("2d", { alpha: false });
    if (!satz || !c) return;
    const t = AB + n / fps, h = document.createElement("canvas"); h.width = W + 2 * RAND; h.height = H;
    const q = h.getContext("2d")!, m = document.createElement("canvas"); m.width = W + 2 * RAND; m.height = H;
    const f = m.getContext("2d")!;
    c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.fillStyle = "#000"; c.fillRect(0, 0, W, H); c.globalCompositeOperation = "lighter";
    // echte Bewegungsunschärfe: Zwischenbilder aufaddieren, nie über einen Schnitt hinweg
    const s = satz.findLast((x) => t >= x.von), anfang = Math.max(s?.von ?? 0, ...(s?.kam ?? []).filter((x) => x[3] === "schnitt" && x[0] <= t).map((x) => x[0]));
    const SCHRITTE = s && kamera(s, t).eile > 0.04 ? 32 : 8;
    for (let i = 0; i < SCHRITTE; i++) {
      const eile = male(q, satz, Math.max(anfang, t - (i / SCHRITTE) * (0.7 / fps)));
      if (eile < 0.06) { c.globalAlpha = 1 / SCHRITTE; c.drawImage(h, -RAND, 0); continue; }
      // feiner Farbsaum nur im Schwung
      for (const [farbe, r] of [["#f00", 1], ["#0f0", 0], ["#00f", -1]] as [string, number][]) {
        f.globalCompositeOperation = "copy"; f.drawImage(h, 0, 0); f.globalCompositeOperation = "source-in"; f.fillStyle = farbe; f.fillRect(0, 0, W + 2 * RAND, H);
        c.globalAlpha = 1 / SCHRITTE; c.drawImage(m, r * eile * 5 - RAND, 0);
      }
    }
    c.globalAlpha = 1;
    const hell = s ? (s.hell + (s.inv ?? []).filter((x) => t >= x - 0.03).length) % 2 : 0;
    if (hell) { c.globalCompositeOperation = "difference"; c.fillStyle = "#fff"; c.fillRect(0, 0, W, H); }
    continueRender(warte);
  }, [satz, n, fps, warte]);
  return <AbsoluteFill style={{ background: "#000" }}><canvas ref={ref} width={W} height={H} /><Audio src={staticFile("sera/song.mp3")} /></AbsoluteFill>;
};
