import "@fontsource/passion-one/900.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/barlow-condensed/800.css";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { Card, ease, RED, TEXT } from "../russland/graphics";
import {
  camera,
  Atmosphere,
  BloomFilter,
  glitchAt,
  lookOf,
  Dissolve,
  Lens,
  LENS,
  LensFilter,
  Overlay,
  Rays,
  ShadowReveal,
  Shadows,
} from "./effects";
import * as sets from "./sets";
import shots from "./shots.json";
import { Title } from "./text";
import { beat, FPS, TIMED, TOTAL } from "./timing";

type Shot = {
  scene: number;
  on: number;
  kind: string;
  title: string;
  who?: number;
  v?: number;
  n?: number;
  lines?: [string, string][];
  bg?: string;
  count?: [number, string];
};
const startOf = (s: Shot) =>
  Math.round(
    (TIMED[s.scene].from + (s.on ? TIMED[s.scene].words[s.on].start : 0)) * FPS,
  );
const SHOTS = (shots as unknown as Shot[]).map((s, i, all) => ({
  ...s,
  i,
  from: startOf(s),
  end: i + 1 < all.length ? startOf(all[i + 1]) : TOTAL,
}));

const Caption: React.FC<{ f: number; card: boolean }> = ({ f, card }) => {
  const t = f / FPS,
    scene = TIMED.findLast((s) => s.from <= t + 0.001)!,
    lt = t - scene.from + 0.05;
  const groups: { text: string; start: number }[][] = [[]];
  for (const w of scene.words) {
    const g = groups.at(-1)!,
      len = g.reduce((n, x) => n + x.text.length + 1, 0);
    if (
      g.length &&
      (len + w.text.length > 27 ||
        /^(?!St\.)[a-zäöüß’-]+[.!?:]$/i.test(g.at(-1)!.text))
    )
      groups.push([w]);
    else g.push(w);
  }
  const g = groups.findLast((q) => q[0].start <= lt) ?? groups[0],
    now = g.findLast((x) => x.start <= lt);
  return (
    <div
      style={{
        position: "absolute",
        left: 65,
        right: 65,
        top: card ? 1060 : 1188,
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
            display: "inline-block",
            whiteSpace: "pre",
            opacity: ease(lt, w.start - 0.05, w.start + 0.05),
            transform: `translateY(${-9 * Math.exp(-Math.max(0, lt - w.start) * 9) * (w.start <= lt ? 1 : 0)}px) scale(${1 + (w.start <= lt ? 0.07 * Math.exp(-(lt - w.start) * 9) : 0)})`,
            color: w === now ? "#fff" : undefined,
            borderRadius: 10,
            background: `linear-gradient(${card ? "#120003,#120003" : "#d8141b,#d8141b"}) no-repeat 0 60%/${w === now ? 100 * ease(lt, w.start, w.start + 0.12) : 0}% 88%`,
            padding: "2px 9px",
          }}
        >
          {w.text}
        </span>
      ))}
    </div>
  );
};

/** Fünf Arten von Wisch-Übergängen, passend zum Geräusch */
const Wipe: React.FC<{ f: number; k: number }> = ({ f, k }) => {
  const p = interpolate(f / FPS, [0, 0.3], [0, 1], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  if (p >= 1) return null;
  const x = p * 1500;
  if (k % 4 === 3)
    return (
      <AbsoluteFill style={{ background: "#fff", opacity: 0.5 * (1 - p) }} />
    );
  return (
    <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
      {[
        ["#120407", 0],
        [RED, -70],
        ["#f3e7d2", -120],
      ].map(([c, d], i) => (
        <path
          key={i}
          fill={c as string}
          d={
            k % 4 === 0
              ? `M${x + (d as number)} -20L${x + 90 + (d as number)} 480L${x - 30 + (d as number)} 960L${x + 80 + (d as number)} 1440L${x + (d as number)} 1940H${x + (d as number) + (i ? 60 : 1700)}V-20Z`
              : k % 4 === 1
                ? `M-20 ${1940 - p * 2400 - (d as number)}L540 ${1880 - p * 2400 - (d as number)}L1100 ${1940 - p * 2400 - (d as number)}V${1940 - p * 2400 - (d as number) - (i ? 60 : 2600)}H-20Z`
                : `M${1080 - x - (d as number)} -20L${1000 - x - (d as number)} 960L${1080 - x - (d as number)} 1940H${1080 - x - (d as number) - (i ? 60 : 1700)}V-20Z`
          }
        />
      ))}
    </svg>
  );
};

const View: React.FC<{ s: (typeof SHOTS)[number] }> = ({ s }) => {
  const lf = useCurrentFrame(),
    f = lf + s.from,
    t = lf / FPS,
    b = beat(f / FPS),
    dur = (s.end - s.from) / FPS;
  const card = s.kind === "card" || s.kind === "end",
    slow = s.kind === "Bullet";
  const C = sets[s.kind as keyof typeof sets] as React.FC<sets.P>;
  const mode = card || slow ? undefined : LENS[s.i % 4];
  const look = lookOf(s.kind, s.i, card),
    gl = look.glitch ? glitchAt(t) : 0;
  const cam = camera(t, dur, s.i, slow, mode);
  const lens = Math.max(cam.v, gl * 0.6);
  const n = s.count
    ? Math.round(s.count[0] * ease(t, 0, Math.min(0.9, dur * 0.6))) + s.count[1]
    : s.title;
  return (
    <AbsoluteFill>
      {lens > 0.02 ? (
        <LensFilter
          id={`lens${s.i}`}
          bx={cam.bx}
          by={cam.by}
          split={cam.split + gl * 24}
        />
      ) : null}
      <AbsoluteFill
        style={{
          transform: cam.transform,
          filter:
            lens > 0.02
              ? `url(#lens${s.i})`
              : look.bloom
                ? "url(#bloom)"
                : undefined,
          transformOrigin: "50% 36%",
        }}
      >
        {card ? (
          <Card t={t} b={b} lines={["rings", "diag", "stripes"][s.i % 3]} />
        ) : (
          <svg
            viewBox="0 0 1080 1920"
            style={{ position: "absolute", inset: 0, overflow: "visible" }}
          >
            <Lens.Provider value={{ mode, neon: look.neon, t, dur }}>
              <C
                t={t}
                b={b}
                dur={dur}
                who={s.who}
                n={s.n}
                v={s.v}
                lines={s.lines}
              />
            </Lens.Provider>
          </svg>
        )}
      </AbsoluteFill>
      {card ? null : (
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(circle at 50% 34%,transparent 34%,rgba(8,0,2,.66) 100%),linear-gradient(transparent 50%,rgba(8,0,2,.62) 62%,rgba(8,0,2,.7))",
          }}
        />
      )}
      {!card && s.i % 3 === 0 ? <Rays t={t} i={s.i} /> : null}
      {!card && s.i % 3 === 1 ? <Shadows t={t} i={s.i} /> : null}
      {mode === "shadow" ? <ShadowReveal t={t} /> : null}
      {card ? null : <Atmosphere t={t} b={b} i={s.i} look={look} />}
      <Overlay t={t} b={b} i={s.i} kind={s.kind} card={card} dur={dur} />
      <Img
        src={staticFile("heist/grain.png")}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          mixBlendMode: "overlay",
          opacity: 0.3,
          transform: `translate(${(Math.floor(lf / 6) % 3) * 9 - 9}px,${(Math.floor(lf / 6) % 2) * 12 - 6}px) scale(1.04)`,
        }}
      />
      <Title text={n} t={t} b={b} card={card} i={s.i} />
      <Caption f={f} card={card} />
      {slow ? null : s.i % 5 === 2 ? (
        <Dissolve t={t} i={s.i} />
      ) : mode === "shadow" ? null : (
        <Wipe f={lf} k={s.i} />
      )}
    </AbsoluteFill>
  );
};

export const TATORT_FRAMES = TOTAL;
export const Tatort: React.FC = () => (
  <AbsoluteFill style={{ background: "#000" }}>
    <svg width={0} height={0} style={{ position: "absolute" }}>
      {/* Heller Schnittrand und Schatten wie bei ausgeschnittenem Papier */}
      <filter id="paper" x="-30%" y="-15%" width="160%" height="130%">
        <feMorphology
          in="SourceAlpha"
          operator="dilate"
          radius="6"
          result="o"
        />
        <feFlood floodColor="#f6ecd9" />
        <feComposite in2="o" operator="in" result="rim" />
        <feGaussianBlur in="o" stdDeviation="9" />
        <feOffset dx="12" dy="14" result="sh" />
        {/* Kantenlicht: warmer Streifen an der lichtzugewandten Seite */}
        <feOffset in="SourceAlpha" dx="-9" dy="7" result="sl" />
        <feComposite in="SourceAlpha" in2="sl" operator="out" result="em" />
        <feFlood floodColor="#ffc27a" floodOpacity="0.7" />
        <feComposite in2="em" operator="in" result="edge" />
        <feFlood floodColor="#000" floodOpacity="0.55" />
        <feComposite in2="sh" operator="in" result="s" />
        <feMerge>
          <feMergeNode in="s" />
          <feMergeNode in="rim" />
          <feMergeNode in="SourceGraphic" />
          <feMergeNode in="edge" />
        </feMerge>
      </filter>
      <BloomFilter />
      {/* Neon-Kontur: leuchtender roter Rand */}
      <filter id="neon" x="-35%" y="-20%" width="170%" height="140%">
        <feMorphology
          in="SourceAlpha"
          operator="dilate"
          radius="6"
          result="o"
        />
        <feGaussianBlur in="o" stdDeviation="20" result="g" />
        <feFlood floodColor="#ff1a2e" />
        <feComposite in2="g" operator="in" result="halo" />
        <feFlood floodColor="#ff4a55" />
        <feComposite in2="o" operator="in" result="rim" />
        <feMerge>
          <feMergeNode in="halo" />
          <feMergeNode in="halo" />
          <feMergeNode in="rim" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <filter id="card" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="8" />
        <feOffset dx="8" dy="10" result="sh" />
        <feFlood floodColor="#000" floodOpacity="0.5" />
        <feComposite in2="sh" operator="in" result="s" />
        <feMerge>
          <feMergeNode in="s" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </svg>
    {SHOTS.map((s) => (
      <Sequence key={s.i} from={s.from} durationInFrames={s.end - s.from}>
        <View s={s} />
      </Sequence>
    ))}
    <Audio src={staticFile("tatort/sound.mp3")} volume={0.5} />
    {TIMED.map((s, i) => (
      <Sequence key={i} from={Math.round(s.from * FPS)}>
        <Audio src={staticFile(`tatort/${String(i).padStart(2, "0")}.mp3`)} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
