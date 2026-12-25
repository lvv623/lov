/** Lyrics-Edit „Atemweg“ aus dem Musikvideo, im Stil von „Fliegen“ */
import "@fontsource/sofia-sans-extra-condensed/900.css";
import "@fontsource/unifrakturcook";
import "@fontsource/jost/500.css";
import "@fontsource/jost/700.css";
import { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { MUSSO_FRAMES, Regie } from "./regie";

export { MUSSO_FRAMES };
export const Musso: React.FC<{ quer?: boolean }> = ({ quer = false }) => {
  const n = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null), [regie, setRegie] = useState<Regie | null>(null), [warte] = useState(() => delayRender("Regie laden"));
  useEffect(() => { Promise.all(["900 90px 'Sofia Sans Extra Condensed'", "700 90px 'UnifrakturCook'", "500 90px 'Jost'", "700 90px 'Jost'"].map((f) => document.fonts.load(f, "Aä"))).then(() => { const r = new Regie(document.createElement("canvas"), quer); return r.lade().then(() => { setRegie(r); continueRender(warte); }); }).catch(cancelRender); }, [warte, quer]);
  useEffect(() => { if (!regie) return; const h = delayRender(`Bild ${n}`); let weg = false; regie.zeichne(n).then(() => { if (!weg) ref.current?.getContext("2d")?.drawImage(regie.r.domElement, 0, 0); continueRender(h); }).catch(cancelRender); return () => { weg = true; continueRender(h); }; }, [regie, n]);
  return <AbsoluteFill style={{ background: "#000" }}><canvas ref={ref} width={quer ? 1920 : 1080} height={quer ? 1080 : 1920} /><Audio src={staticFile("musso/mix.mp3")} /></AbsoluteFill>;
};
