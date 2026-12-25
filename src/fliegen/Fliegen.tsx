import "@fontsource/sofia-sans-extra-condensed/900.css";
import "@fontsource/unifrakturcook";
import "@fontsource/alfa-slab-one";
import "@fontsource/abril-fatface";
import "@fontsource/share-tech-mono";
import "@fontsource/jost/500.css";
import "@fontsource/jost/700.css";
import { Audio } from "@remotion/media";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { LAENGE, Regie, type Worte } from "./regie";

export const FLIEGEN_FRAMES = Math.round(LAENGE * 60);
const SCHRIFTEN = ["900 90px 'Sofia Sans Extra Condensed'", "700 90px 'UnifrakturCook'", "400 90px 'Alfa Slab One'", "400 90px 'Abril Fatface'", "400 90px 'Share Tech Mono'", "500 90px 'Jost'", "700 90px 'Jost'"];

export const Fliegen: React.FC<{ ton?: boolean }> = ({ ton = true }) => {
  const t = useCurrentFrame() / 60,
    ref = useRef<HTMLCanvasElement>(null),
    regie = useRef<Regie | null>(null),
    [da, setDa] = useState(false),
    [warte] = useState(() => delayRender("Fliegen laden", { timeoutInMilliseconds: 280000 }));
  useEffect(() => {
    let weg = false;
    const auto = new Image();
    auto.src = staticFile("atemweg/auto.png");
    Promise.all([
      auto.decode(),
      fetch(staticFile("fliegen/worte.json")).then((r) => r.json() as Promise<Worte>),
      ...SCHRIFTEN.map((f) => document.fonts.load(f, "Aä")),
    ])
      .then(([, worte]) => {
        if (weg || !ref.current) return;
        regie.current = new Regie(ref.current, { auto, worte: worte as Worte });
        setDa(true);
      })
      .catch(cancelRender);
    return () => {
      weg = true;
      regie.current?.r.dispose();
    };
  }, []);
  useLayoutEffect(() => {
    if (!da) return;
    const h = delayRender(`Bild ${t.toFixed(2)}`, { timeoutInMilliseconds: 280000 });
    regie.current!.render(t).then(() => { continueRender(h); continueRender(warte); }).catch(cancelRender);
  }, [t, da, warte]);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <canvas ref={ref} width={1080} height={1920} style={{ width: "100%", height: "100%" }} />
      {ton ? <Audio src={staticFile("fliegen/mix.mp3")} /> : null}
    </AbsoluteFill>
  );
};
