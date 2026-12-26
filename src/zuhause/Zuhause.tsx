/** Animiertes Lyrics-Edit „Zuhause“ */
import "@fontsource/anton/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/700.css";
import { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { B, H, Regie, ZUHAUSE_FRAMES } from "./regie";

export { ZUHAUSE_FRAMES };
export const Zuhause: React.FC = () => {
  const n = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null), [regie, setRegie] = useState<Regie | null>(null), [warte] = useState(() => delayRender("Regie laden"));
  useEffect(() => { Promise.all(["400 90px Anton", "500 30px Inter", "700 30px Inter"].map((f) => document.fonts.load(f, "AÖ"))).then(() => { const r = new Regie(ref.current!); return r.lade().then(() => { setRegie(r); continueRender(warte); }); }).catch(cancelRender); }, [warte]);
  useEffect(() => { regie?.zeichne(n); }, [regie, n]);
  return <AbsoluteFill style={{ background: "#000" }}><canvas ref={ref} width={B} height={H} /><Audio src={staticFile("zuhause/mix.mp3")} /></AbsoluteFill>;
};
