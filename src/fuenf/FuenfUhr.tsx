import "@fontsource/sofia-sans-extra-condensed/800.css";
import "@fontsource/sofia-sans-extra-condensed/900.css";
import { Audio } from "@remotion/media";
import { useLayoutEffect, useRef, useState } from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { film } from "./film";
import { DAUER, H, W } from "./malen";
import { Wort } from "./schrift";

export const FUENF_FPS = 60;
export const FUENF_FRAMES = Math.round(DAUER * FUENF_FPS);
const PROBE = "Тёмный";

/** Animiertes Lyrics-Video zu „5 A.M.“, komplett auf eine Leinwand gezeichnet */
export const FuenfUhr: React.FC = () => {
  const t = useCurrentFrame() / FUENF_FPS,
    ref = useRef<HTMLCanvasElement>(null),
    [text, setText] = useState<Wort[][] | null>(null),
    [warten] = useState(() => delayRender("Schrift und Liedtext laden"));
  useLayoutEffect(() => {
    Promise.all([
      fetch(staticFile("fuenf/worte.json")).then((r) => r.json()),
      document.fonts.load(
        "900 100px 'Sofia Sans Extra Condensed'",
        PROBE + "A0",
      ),
      document.fonts.load(
        "800 100px 'Sofia Sans Extra Condensed'",
        PROBE + "A0",
      ),
    ]).then(([w]) => setText(w as Wort[][]));
  }, []);
  useLayoutEffect(() => {
    if (!text || !ref.current) return;
    film(ref.current.getContext("2d")!, t, text);
    continueRender(warten);
  }, [t, text, warten]);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <canvas ref={ref} width={W} height={H} style={{ width: W, height: H }} />
      <Audio src={staticFile("fuenf/song.mp3")} />
    </AbsoluteFill>
  );
};
