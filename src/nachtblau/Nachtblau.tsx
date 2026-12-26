/** Clip-Edit „Nachtblau“, Querformat, ohne Text */
import { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { NACHTBLAU_FRAMES, Regie } from "./regie";

export { NACHTBLAU_FRAMES };
export const Nachtblau: React.FC = () => {
  const n = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null), [regie] = useState(() => new Regie(document.createElement("canvas")));
  useEffect(() => { const h = delayRender(`Bild ${n}`); let weg = false; regie.zeichne(n).then(() => { if (!weg) ref.current?.getContext("2d")?.drawImage(regie.r.domElement, 0, 0); continueRender(h); }).catch(cancelRender); return () => { weg = true; continueRender(h); }; }, [regie, n]);
  return <AbsoluteFill style={{ background: "#000" }}><canvas ref={ref} width={1920} height={1080} /><Audio src={staticFile("nachtblau/mix.mp3")} /></AbsoluteFill>;
};
