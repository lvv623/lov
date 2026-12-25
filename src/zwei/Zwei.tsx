/** Serien-Edit „Two Faced“: gesprochener Anfang mit Wörtern in der Mitte, danach Schnitte auf den Schlag */
import { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { Regie, ZWEI_FRAMES } from "./regie";

export { ZWEI_FRAMES };
export const Zwei: React.FC = () => {
  const n = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null), [regie, setRegie] = useState<Regie | null>(null), [warte] = useState(() => delayRender("Regie laden"));
  useEffect(() => { const r = new Regie(document.createElement("canvas")); r.lade().then(() => { setRegie(r); continueRender(warte); }).catch(cancelRender); }, [warte]);
  useEffect(() => {
    if (!regie) return; const h = delayRender(`Bild ${n}`); let weg = false;
    regie.zeichne(n).then(() => { if (!weg) ref.current?.getContext("2d")?.drawImage(regie.r.domElement, 0, 0); continueRender(h); }).catch(cancelRender);
    return () => { weg = true; continueRender(h); };
  }, [regie, n]);
  return <AbsoluteFill style={{ background: "#000" }}><canvas ref={ref} width={1920} height={1080} /><Audio src={staticFile("zwei/ton.mp3")} /></AbsoluteFill>;
};
