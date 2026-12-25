import "@fontsource/sofia-sans-extra-condensed/900.css";
import "@fontsource/unifrakturcook";
import "@fontsource/permanent-marker";
import "@fontsource/share-tech-mono";
import "@fontsource/abril-fatface";
import "@fontsource/special-elite";
import "@fontsource/alfa-slab-one";
import { Audio } from "@remotion/media";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AbsoluteFill, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { LAENGE, Regie, type Worte } from "./regie";

export const ATEMWEG_FRAMES = Math.round(LAENGE * 60);
const SCHRIFTEN = ["900 90px 'Sofia Sans Extra Condensed'", "700 90px 'UnifrakturCook'", "400 90px 'Permanent Marker'", "400 90px 'Share Tech Mono'", "400 90px 'Abril Fatface'", "400 90px 'Special Elite'", "400 90px 'Alfa Slab One'"];
const daten = (p: string) => fetch(staticFile(p)).then((r) => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r; });
const bild = async (p: string) => { const i = new Image(); i.src = staticFile(p); await i.decode(); return i; };

export const Atemweg: React.FC<{ ton?: boolean }> = ({ ton = true }) => {
  const t = useCurrentFrame() / 60,
    ref = useRef<HTMLCanvasElement>(null),
    regie = useRef<Regie | null>(null),
    [da, setDa] = useState(false),
    [warte] = useState(() => delayRender("Atemweg laden", { timeoutInMilliseconds: 280000 }));
  useEffect(() => {
    let weg = false;
    Promise.all([
      daten("atemweg/modelle.bin").then((r) => r.arrayBuffer()),
      daten("kinshasa/3d/bewegung.bin").then((r) => r.arrayBuffer()),
      bild("atemweg/auto.png"),
      bild("atemweg/pistole.png"),
      daten("atemweg/worte.json").then((r) => r.json() as Promise<Worte>),
      ...SCHRIFTEN.map((f) => document.fonts.load(f, "Aä")),
    ])
      .then(([modelle, mocap, auto, pistole, worte]) => {
        if (weg || !ref.current) return;
        regie.current = new Regie(ref.current, { modelle, mocap, auto, pistole, worte });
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
    regie.current!.render(t);
    continueRender(warte);
  }, [t, da, warte]);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <canvas ref={ref} width={1080} height={1920} style={{ width: "100%", height: "100%" }} />
      {ton ? <Audio src={staticFile("atemweg/mix.mp3")} /> : null}
    </AbsoluteFill>
  );
};
