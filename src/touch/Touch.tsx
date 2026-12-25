/** Lyrics-Edit in Schwarz-Weiß mit räumlicher Schrift und Gegenständen, die zum Text passen */
import { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Regie } from "./regie";

/** Ausschnitt im Lied */
const AB = 3.0, LANG = 27.45;
export const TOUCH_FRAMES = Math.floor(LANG * 60);

export const Touch: React.FC = () => {
  const n = useCurrentFrame(), { fps } = useVideoConfig(), ref = useRef<HTMLCanvasElement>(null), [regie, setRegie] = useState<Regie | null>(null), [warte] = useState(() => delayRender("Touch laden", { timeoutInMilliseconds: 280000 }));
  useEffect(() => { const r = new Regie(document.createElement("canvas")); r.lade().then(() => setRegie(r)).catch(cancelRender); }, []);
  useEffect(() => {
    const c = ref.current?.getContext("2d", { alpha: false }); if (!regie || !c) return;
    const t = AB + n / fps, a = regie.anfang(t); let { eile, blitz } = regie.zeichne(t);
    // Bewegungsunschärfe: Zwischenbilder mitteln, nie über einen Schnitt hinweg
    const m = eile > 0.5 ? 10 : eile > 0.05 ? 6 : 1; c.globalCompositeOperation = "copy"; c.globalAlpha = 1; c.drawImage(regie.r.domElement, 0, 0); c.globalCompositeOperation = "source-over";
    for (let i = 1; i < m; i++) { const z = regie.zeichne(Math.max(a, t - (i / m) * (0.6 / fps))); eile = Math.max(eile, z.eile); c.globalAlpha = 1 / (i + 1); c.drawImage(regie.r.domElement, 0, 0); }
    c.globalAlpha = 1; if (blitz > 0.01) { blitz = Math.min(1, blitz); c.fillStyle = `rgba(255,255,255,${blitz})`; c.fillRect(0, 0, 1080, 1920); }
    continueRender(warte);
  }, [regie, n, fps, warte]);
  return <AbsoluteFill style={{ background: "#000" }}><canvas ref={ref} width={1080} height={1920} /><Audio src={staticFile("touch/song.mp3")} /></AbsoluteFill>;
};
