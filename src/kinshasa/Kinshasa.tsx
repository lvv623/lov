import "@fontsource/passion-one/900.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import { Audio } from "@remotion/media";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { FPS, LENGTH, VOICES } from "./ablauf";
import { sm, Stage } from "./buehne";

export const KINSHASA_FRAMES = LENGTH * FPS;
/** gleicht die Lautstärke der Sprachaufnahmen an */
const GAIN = [1.5, 1.1, 1.12, 1.18, 1.4, 1.55, 1.4, 1.12];
const RED =
  /foreman|ali|niemand|greatest|boxring|glocke|seile|kraft|achte|fällt|zählt|langsamer/i;

const World: React.FC<{ t: number }> = ({ t }) => {
  const ref = useRef<HTMLCanvasElement>(null),
    stage = useRef<Stage | null>(null),
    [ready, setReady] = useState(false),
    [wait] = useState(() =>
      delayRender("3D-Arena laden", { timeoutInMilliseconds: 240000 }),
    );
  useEffect(() => {
    let off = false;
    Promise.all([
      fetch(staticFile("kinshasa/3d/figuren.bin")).then((r) => r.arrayBuffer()),
      fetch(staticFile("kinshasa/3d/bewegung.bin")).then((r) =>
        r.arrayBuffer(),
      ),
      document.fonts.load("900 100px 'Passion One'"),
    ]).then(([a, b]) => {
      if (off || !ref.current) return;
      stage.current = new Stage(ref.current, a, b);
      setReady(true);
    });
    return () => {
      off = true;
      stage.current?.renderer.dispose();
    };
  }, []);
  useLayoutEffect(() => {
    if (!ready) return;
    stage.current!.render(t);
    continueRender(wait);
  }, [t, ready, wait]);
  return (
    <canvas
      ref={ref}
      width={1080}
      height={1920}
      style={{ width: "100%", height: "100%" }}
    />
  );
};

/** Untertitel Wort für Wort, höchstens zwei Zeilen */
const Captions: React.FC<{ t: number }> = ({ t }) => {
  const v = VOICES.findLast((x) => x.from <= t + 0.05);
  if (!v) return null;
  const lt = t - v.from + 0.05,
    groups: (typeof v.words)[] = [[]];
  for (const w of v.words) {
    const g = groups.at(-1)!,
      n = g.reduce((q, x) => q + x.text.length + 1, 0);
    if (g.length && (n + w.text.length > 25 || /[.!?]$/.test(g.at(-1)!.text)))
      groups.push([w]);
    else g.push(w);
  }
  if (lt > v.words.at(-1)!.end + 0.35) return null;
  const g = groups.findLast((q) => q[0].start <= lt) ?? groups[0],
    now = g.findLast((x) => x.start <= lt);
  return (
    <div
      style={{
        position: "absolute",
        left: 65,
        right: 65,
        top: 1188,
        textAlign: "center",
        fontFamily: "'Barlow Condensed'",
        fontWeight: 800,
        fontSize: 66,
        lineHeight: 1.05,
        color: "#fff",
        textShadow:
          "0 0 18px rgba(0,0,0,.95),0 0 5px #000,0 4px 0 rgba(0,0,0,.8)",
      }}
    >
      {g.map((w, i) => {
        const a = sm(lt, w.start - 0.05, w.start + 0.07),
          on = w === now,
          gold = v.from >= 58;
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              whiteSpace: "pre",
              opacity: a,
              transform: `translateY(${(1 - a) * 22}px) scale(${on ? 1.06 : 1})`,
              color: RED.test(w.text) ? (gold ? "#ffc545" : "#ff5a45") : "#fff",
            }}
          >
            {w.text + (i < g.length - 1 ? " " : "")}
          </span>
        );
      })}
    </div>
  );
};

export const Kinshasa: React.FC = () => {
  const t = useCurrentFrame() / FPS,
    note = sm(t, 0.3, 0.8) * (1 - sm(t, 2.4, 2.8));
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <World t={t} />
      <Captions t={t} />
      <div
        style={{
          position: "absolute",
          left: 65,
          right: 65,
          top: 282,
          textAlign: "center",
          fontFamily: "'Barlow Condensed'",
          fontWeight: 700,
          fontSize: 34,
          letterSpacing: 2,
          color: "#cfd3dc",
          opacity: note * 0.8,
          textShadow: "0 0 8px #000",
        }}
      >
        Dramatisierte 3D-Rekonstruktion
      </div>
      <Audio src={staticFile("kinshasa/sound.mp3")} />
      {VOICES.map((v, i) => (
        <Sequence key={i} from={Math.round(v.from * FPS)} layout="none">
          <Audio
            src={staticFile(`kinshasa/${String(i).padStart(2, "0")}.mp3`)}
            volume={GAIN[i]}
          />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
