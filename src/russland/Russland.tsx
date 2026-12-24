import "@fontsource/passion-one/900.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import {
  AbsoluteFill,
  interpolate,
  random,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import type * as THREE from "three";
import {
  Card,
  Clocks,
  DayNight,
  Depth,
  ease,
  HEAD,
  Lines,
  Paws,
  RED,
  RussiaMap,
  TEXT,
  Thermo,
} from "./graphics";
import { Cutout, Flag } from "./reveal";
import * as scenes from "./scenes";
import shots from "./shots.json";
import { beat, FPS, TIMED, TOTAL } from "./timing";

type Shot = {
  scene: number;
  on: number;
  kind: string;
  title: string;
  cam?: number[];
  to?: number[];
  lines?: string;
  pin?: string;
  z?: number;
  count?: [number, string];
};
const startOf = (s: Shot) =>
  Math.round(
    (TIMED[s.scene].from + (s.on ? TIMED[s.scene].words[s.on].start : 0)) * FPS,
  );
const SHOTS = (shots as Shot[]).map((s, i, all) => ({
  ...s,
  from: startOf(s),
  to_: i + 1 < all.length ? startOf(all[i + 1]) : TOTAL,
}));
const LINE = ["rings", "diag", "stripes"];

const aim = (camera: THREE.Camera, c: number[]) => {
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(c[0], c[1], c[2]);
  cam.lookAt(c[3], c[4], c[5]);
  cam.setViewOffset(720, 1280, 0, 195, 720, 1280);
  cam.updateMatrixWorld(true);
};
const Cam: React.FC<{ c: number[] }> = ({ c }) => {
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => aim(camera, c));
  aim(camera, c);
  return null;
};
const Snowfall: React.FC<{ t: number }> = ({ t }) => (
  <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
    {Array.from({ length: 90 }, (_, i) => {
      const r = (k: string) => random(`s${i}${k}`);
      return (
        <circle
          key={i}
          cx={
            ((((r("x") * 1200 - t * (90 + r("w") * 160)) % 1200) + 1200) %
              1200) -
            60
          }
          cy={((r("y") * 1960 + t * (190 + r("v") * 330)) % 1960) - 20}
          r={2 + r("s") * 6}
          fill="#fff"
          opacity={0.3 + r("o") * 0.5}
        />
      );
    })}
  </svg>
);
const DRY = [
  "River",
  "Under",
  "Metro",
  "Pyramids",
  "Volcano",
  "LeopardWalk",
  "People",
];

const Scene3D: React.FC<{ s: Shot; t: number; b: number; k: number }> = ({
  s,
  t,
  b,
  k,
}) => {
  const C = scenes[s.kind as keyof typeof scenes];
  const c = s.cam!.map((v, i) => v + (s.to![i] - v) * k);
  const water = s.kind === "Under",
    fog = water ? "#3a3f4c" : s.kind === "Pyramids" ? "#8a7058" : "#565058";
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ filter: "url(#ru-duo)" }}>
        <AbsoluteFill
          style={{ background: `linear-gradient(#16141a 0%,${fog} 42%)` }}
        />
        <div
          style={{
            width: 720,
            height: 1280,
            transform: "scale(1.5)",
            transformOrigin: "0 0",
          }}
        >
          <ThreeCanvas
            width={720}
            height={1280}
            flat
            shadows
            dpr={1}
            camera={{ fov: 40, near: 0.1, far: 80 }}
          >
            <Cam c={c} />
            <fog attach="fog" args={[fog, water ? 4 : 9, water ? 14 : 34]} />
            <hemisphereLight args={["#ffffff", "#50404a", 1.1]} />
            <directionalLight
              position={[5, 8, 6]}
              intensity={2.3 + b * 0.5}
              castShadow
              shadow-mapSize={[1024, 1024]}
              shadow-camera-left={-6}
              shadow-camera-right={6}
              shadow-camera-top={7}
              shadow-camera-bottom={-5}
              shadow-bias={-0.0006}
              shadow-normalBias={0.03}
            />
            <directionalLight
              position={[-5, 4, -5]}
              intensity={1.4}
              color="#ffb0a0"
            />
            <C t={t} b={b} />
          </ThreeCanvas>
        </div>
        {DRY.includes(s.kind) ? null : <Snowfall t={t} />}
      </AbsoluteFill>
      <Lines
        kind={LINE[(s.scene + s.on) % 3]}
        t={t}
        color={RED}
        o={0.3 + b * 0.25}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 34%,transparent 35%,rgba(10,0,2,.72) 100%),linear-gradient(transparent 48%,rgba(10,0,2,.62) 62%,rgba(10,0,2,.8))",
        }}
      />
    </AbsoluteFill>
  );
};

export const Headline: React.FC<{
  text: string;
  t: number;
  b: number;
  card: boolean;
  mid: boolean;
}> = ({ text, t, b, card, mid }) => {
  const rows = text.split("\n");
  const size = Math.min(
    card && mid ? 290 : rows.length > 1 ? 150 : 176,
    ...rows.map((r) => 940 / (r.length * 0.64)),
  );
  const h = size * 0.84 * rows.length,
    y = mid ? 760 : 1165 - h / 2;
  const s = interpolate(t, [0, 0.1, 0.2], [1.5, 0.96, 1], {
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: y - h / 2,
        textAlign: "center",
        fontFamily: HEAD,
        fontWeight: 900,
        fontSize: size,
        lineHeight: 0.84,
        whiteSpace: "pre",
        textTransform: "uppercase",
        color: card ? "#060001" : "#fff",
        WebkitTextStroke: card ? undefined : "14px #0a0001",
        paintOrder: "stroke fill",
        transform: `scale(${s * (1 + b * 0.025 + t * 0.008)})`,
        opacity: ease(t, 0, 0.07),
      }}
    >
      {text}
    </div>
  );
};
/** Mitlaufender Text: immer die gerade gesprochenen Wörter */
const Caption: React.FC<{ f: number; card: boolean; mid: boolean }> = ({
  f,
  card,
  mid,
}) => {
  const t = f / FPS,
    scene = TIMED.findLast((s) => s.from <= t)!,
    lt = t - scene.from;
  const groups: { text: string; start: number }[][] = [[]];
  for (const w of scene.words) {
    const g = groups.at(-1)!,
      len = g.reduce((n, x) => n + x.text.length + 1, 0);
    if (
      g.length &&
      (len + w.text.length > 27 || /[.!?:]$/.test(g.at(-1)!.text))
    )
      groups.push([w]);
    else g.push(w);
  }
  const g = groups.findLast((q) => q[0].start <= lt + 0.05) ?? groups[0];
  return (
    <div
      style={{
        position: "absolute",
        left: 65,
        right: 65,
        top: mid ? 1060 : 1188,
        textAlign: "center",
        fontFamily: TEXT,
        fontWeight: 800,
        fontSize: 60,
        lineHeight: 1,
        color: card ? "#160002" : "#fff",
        textShadow: card ? undefined : "0 0 14px #000,0 3px 0 #000",
      }}
    >
      {g.map((w, i) => (
        <span
          key={i}
          style={{
            opacity: w.start <= lt + 0.05 ? 1 : 0.4,
            color:
              !card && w === g.findLast((x) => x.start <= lt + 0.05)
                ? "#ff4a4a"
                : undefined,
          }}
        >
          {w.text}{" "}
        </span>
      ))}
    </div>
  );
};

const View: React.FC<{ s: (typeof SHOTS)[number] }> = ({ s }) => {
  const lf = useCurrentFrame(),
    f = lf + s.from,
    t = lf / FPS,
    b = beat(f / FPS),
    dur = (s.to_ - s.from) / FPS;
  const card = ["card", "green", "dots", "end"].includes(s.kind),
    mid = card && s.kind !== "dots";
  const g = { t, b, dur };
  const n = s.count
    ? Math.round(
        s.count[0] * ease(t, 0, Math.min(1, dur * 0.7)),
      ).toLocaleString("de-DE") + s.count[1]
    : s.title;
  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{ transform: `scale(${1.02 + t * 0.006 + b * 0.012})` }}
      >
        {card ? (
          <Card
            t={t}
            b={b}
            lines={s.lines ?? "diag"}
            green={s.kind === "green"}
          />
        ) : s.kind === "map" ? (
          <RussiaMap {...g} pin={s.pin} z={s.z} />
        ) : s.kind === "clocks" ? (
          <Clocks {...g} />
        ) : s.kind === "daynight" ? (
          <DayNight {...g} east={s.on === 14} />
        ) : s.kind === "thermo" ? (
          <Thermo {...g} />
        ) : s.kind === "Flag" ? (
          <Flag t={t} b={b} at={0.9} />
        ) : s.kind === "arms" ? (
          <Cutout
            t={t}
            b={b}
            pic="wappen.png"
            shape="wappen-form.png"
            ratio={1385 / 1216}
            w={690}
            top={215}
            at={0.75}
            gold
          />
        ) : s.kind === "portrait" ? (
          <Cutout
            t={t}
            b={b}
            pic="portrait.png"
            shape="portrait.png"
            ratio={333 / 250}
            w={640}
            top={235}
            at={1.15}
          />
        ) : s.kind === "depth" ? (
          <Depth {...g} />
        ) : (
          <Scene3D s={s} t={t} b={b} k={ease(t, -dur * 0.25, dur * 1.1)} />
        )}
        {s.kind === "dots" ? <Paws {...g} /> : null}
      </AbsoluteFill>
      <Headline text={n} t={t} b={b} card={card} mid={mid} />
      {s.kind === "end" ? (
        <svg
          viewBox="-100 -100 200 200"
          style={{
            position: "absolute",
            width: 230,
            left: 425,
            top: 330,
            transform: `scale(${ease(t, 0.1, 0.35) * (1 + b * 0.12)}) rotate(${Math.sin(t * 6) * 6}deg)`,
          }}
        >
          <path
            d="M-70 -72H70Q88 -72 88 -54V26Q88 44 70 44H2L-38 84V44H-70Q-88 44 -88 26V-54Q-88 -72 -70 -72Z"
            fill="#060001"
          />
          {[-40, 0, 40].map((x, i) => (
            <circle
              key={x}
              cx={x}
              cy={-14 - Math.max(0, Math.sin(t * 8 - i)) * 12}
              r={12}
              fill={RED}
            />
          ))}
        </svg>
      ) : null}
      <Caption f={f} card={card} mid={mid} />
      <AbsoluteFill
        style={{
          background: "#fff",
          opacity: interpolate(lf, [0, 4], [0.4, 0], {
            extrapolateRight: "clamp",
          }),
        }}
      />
    </AbsoluteFill>
  );
};

export const RUSSLAND_FRAMES = TOTAL;
export const Russland: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <svg width={0} height={0} style={{ position: "absolute" }}>
      {/* Schwarz-Rot-Verlauf nach Helligkeit, mit einem Rest der echten Farben */}
      <filter
        id="ru-duo"
        colorInterpolationFilters="sRGB"
        x="0"
        y="0"
        width="1"
        height="1"
      >
        <feColorMatrix
          type="matrix"
          values=".3 .59 .11 0 0 .3 .59 .11 0 0 .3 .59 .11 0 0 0 0 0 1 0"
          result="g"
        />
        <feComponentTransfer in="g" result="d">
          <feFuncR type="table" tableValues="0.03 0.5 0.93 1 1" />
          <feFuncG type="table" tableValues="0 0.02 0.1 0.45 0.96" />
          <feFuncB type="table" tableValues="0.01 0.03 0.1 0.4 0.93" />
        </feComponentTransfer>
        <feComposite
          in="SourceGraphic"
          in2="d"
          operator="arithmetic"
          k1={0}
          k2={0.34}
          k3={0.7}
          k4={0}
        />
      </filter>
    </svg>
    {SHOTS.map((s) => (
      <Sequence key={s.from} from={s.from} durationInFrames={s.to_ - s.from}>
        <View s={s} />
      </Sequence>
    ))}
    <Audio src={staticFile("russland/sound.mp3")} volume={0.42} />
    {TIMED.map((s, i) => (
      <Sequence key={i} from={Math.round(s.from * FPS)}>
        <Audio
          src={staticFile(`russland/${String(i).padStart(2, "0")}.mp3`)}
          volume={1}
        />
      </Sequence>
    ))}
  </AbsoluteFill>
);
