import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import {
  AbsoluteFill,
  interpolate,
  random,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { Particles, Slam } from "../heist/fx";
import { FONT, SAFE } from "../layout";
import { SCENES } from "./scenes";
import { beatsIn, FPS, pulse, TIMED } from "./timing";
import { Dissolve, Stage, type V } from "./world";

const RED = "#ff1526";
const DISSOLVE = 0.5;

/** Titel je Szene, die Zeilen schlagen mit dem genannten Wort ein: [Text, Größe, Wort, rot] */
const TITLES: [string, number, number, boolean?][][] = [
  [
    ["WARUM LÄSST", 128, 0],
    ["DU NICHT", 128, 2],
    ["LOS?", 190, 5, true],
  ],
  [
    ["MAL NÄHE,", 140, 1],
    ["MAL KÄLTE.", 140, 3, true],
  ],
  [
    ["ZURÜCKWEISUNG", 104, 1],
    ["SCHMERZT.", 160, 8, true],
  ],
  [
    ["TRAUMA", 200, 1],
    ["BONDING", 180, 6, true],
  ],
  [["DOPAMIN", 190, 1, true]],
  [
    ["LOVE", 250, 1, true],
    ["BOMBING", 180, 2],
  ],
  [
    ["GAS-", 210, 1],
    ["LIGHTING", 180, 1, true],
  ],
  [
    ["VERLUST-", 170, 1],
    ["ANGST", 230, 1, true],
  ],
  [
    ["DAUER-", 200, 1],
    ["STRESS", 220, 1, true],
  ],
  [
    ["KOGNITIVE", 152, 1],
    ["DISSONANZ", 148, 2, true],
  ],
  [
    ["EMOTIONALE", 134, 1],
    ["ABHÄNGIGKEIT", 118, 2, true],
  ],
  [
    ["DU KANNST", 146, 8],
    ["LOSLASSEN.", 146, 12, true],
  ],
];

const aim = (c: PerspectiveCamera, p: V, t: V, fov: number, roll: number) => {
  c.position.set(...p);
  c.fov = fov;
  c.near = 0.1;
  c.far = 40;
  c.lookAt(...t);
  c.rotateZ(roll);
  // Bild nach unten versetzt, damit der Titel oben Platz hat
  c.setViewOffset(720, 1280, 0, -135, 720, 1280);
  c.updateProjectionMatrix();
};
const Camera: React.FC<{ p: V; t: V; fov: number; roll: number }> = ({
  p,
  t,
  fov,
  roll,
}) => {
  aim(useThree((s) => s.camera) as PerspectiveCamera, p, t, fov, roll);
  return null;
};

/** EKG-Linie, die mit jedem Herzschlag ausschlägt */
const Ecg: React.FC<{ now: number }> = ({ now }) => {
  const span = 3.2,
    x = (s: number) => ((s - now + span) / span) * 900;
  const pts = beatsIn(now - span, now).flatMap((s) =>
    [
      [-0.05, 0],
      [-0.02, -18],
      [0.01, 26],
      [0.045, -120],
      [0.08, 62],
      [0.12, 0],
      [0.2, -24],
      [0.28, 0],
    ]
      .filter(([d]) => s + d <= now)
      .map(([d, y]) => `${x(s + d)},${150 + y}`),
  );
  return (
    <svg
      viewBox="0 0 1080 300"
      style={{
        position: "absolute",
        left: 0,
        top: 1440,
        width: 1080,
        filter: `drop-shadow(0 0 14px ${RED})`,
      }}
    >
      <polyline
        points={`0,150 ${pts.join(" ")} 900,150`}
        fill="none"
        stroke={RED}
        strokeWidth={7}
        strokeLinejoin="round"
      />
      <circle cx={900} cy={150} r={12 + pulse(now) * 14} fill="white" />
    </svg>
  );
};

const Words: React.FC<{
  t: number;
  words: { text: string; start: number; end: number }[];
}> = ({ t, words }) => {
  // Zu kurzen Blöcken bündeln, Satzzeichen beenden einen Block
  const pages = words.reduce<(typeof words)[]>((all, w) => {
    const cur = all.at(-1);
    const full =
      !cur ||
      /[.,?]$/.test(cur.at(-1)!.text) ||
      cur.map((x) => x.text).join(" ").length + w.text.length > 22;
    return full ? [...all, [w]] : [...all.slice(0, -1), [...cur, w]];
  }, []);
  const page = pages.findLast((p) => t >= p[0].start);
  if (!page || t > page.at(-1)!.end + 0.45) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE.left,
        right: SAFE.right,
        top: 1165,
        textAlign: "center",
        fontSize: 70,
        fontWeight: 850,
        letterSpacing: "-0.03em",
        lineHeight: 1.1,
        WebkitTextStroke: "14px black",
        paintOrder: "stroke",
      }}
    >
      {page.map((w, i) => (
        <span
          key={i}
          style={{
            color: t >= w.start && t < w.end + 0.08 ? RED : "white",
            opacity: t >= w.start - 0.03 ? 1 : 0.28,
          }}
        >
          {w.text}{" "}
        </span>
      ))}
    </div>
  );
};

export const BlackRed: React.FC = () => {
  const f = useCurrentFrame();
  const now = f / FPS;
  const i = TIMED.findLastIndex((s) => now >= s.from - 1e-6);
  const { from, dur, words } = TIMED[i];
  const t = now - from,
    k = t / dur,
    b = pulse(now);
  const isLast = i === TIMED.length - 1;
  // Adrenalin steigt bis kurz vor Schluss und fällt dann ab
  const stress = isLast ? Math.max(0, 0.6 - t * 0.4) : now / TIMED.at(-1)!.from;
  const scene = SCENES[i];
  const [p, target, fov] = scene.cam;
  const to = scene.to ?? p;
  const shake =
    (0.004 + 0.02 * stress) * b + (i ? Math.max(0, 1 - t / 0.3) * 0.05 : 0);
  const cam = p.map(
    (x, j) => x + (to[j] - x) * k + (random(`${j}${f}`) - 0.5) * shake * 2,
  ) as V;
  const dissolve = Math.max(
    i
      ? interpolate(t, [0, DISSOLVE], [1, 0], { extrapolateRight: "clamp" })
      : 0,
    interpolate(t, [dur - (isLast ? 1.1 : DISSOLVE), dur], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    }),
  );
  const endCard = isLast
    ? interpolate(t, [words.at(-1)!.end + 0.5, words.at(-1)!.end + 1], [0, 1], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  return (
    <AbsoluteFill
      style={{
        background: "black",
        color: "white",
        fontFamily: FONT,
        overflow: "hidden",
      }}
    >
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 48%, rgba(${120 + b * 90},0,14,${0.35 + b * 0.35 * (0.5 + stress)}), transparent 62%)`,
        }}
      />
      <AbsoluteFill
        style={{
          scale: String(1 + b * (0.012 + 0.035 * stress)),
          filter: `contrast(${1.05 + b * 0.12})`,
        }}
      >
        <div
          style={{
            width: 720,
            height: 1280,
            scale: "1.5",
            transformOrigin: "0 0",
          }}
        >
          <ThreeCanvas width={720} height={1280} dpr={1} flat shadows>
            <Camera
              p={cam}
              t={target}
              fov={fov * 1.4}
              roll={
                Math.sin(now * 0.7) * 0.015 +
                (random(`r${f}`) - 0.5) * shake * 0.6
              }
            />
            <Dissolve.Provider value={dissolve}>
              <Stage key={i} beat={b * (0.5 + stress)} red={scene.red}>
                <scene.el k={k} t={t} b={b} at={(n) => words[n].start} />
              </Stage>
            </Dissolve.Provider>
          </ThreeCanvas>
        </div>
      </AbsoluteFill>
      {/* Glut, wird beim Auflösen dichter */}
      <AbsoluteFill style={{ opacity: 0.55 + dissolve * 0.45 }}>
        <Particles
          f={f}
          n={26 + Math.round(dissolve * 60)}
          seed="ember"
          color={RED}
          up
          speed={3 + stress * 5}
          size={8}
        />
      </AbsoluteFill>
      {/* Tunnelblick */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 46%, transparent ${58 - stress * 12}%, rgba(${70 * b * stress},0,0,.92) 105%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background: RED,
          opacity: i && !isLast ? Math.max(0, 0.6 - t * 5) : 0,
        }}
      />

      <Ecg now={now} />
      <div
        style={{
          position: "absolute",
          left: SAFE.left,
          right: SAFE.right,
          top: SAFE.top,
          fontWeight: 900,
          letterSpacing: "-0.045em",
          lineHeight: 1.02,
          whiteSpace: "nowrap",
        }}
      >
        {i > 0 && !isLast ? (
          <div
            style={{
              position: "absolute",
              right: 0,
              top: -90,
              fontSize: 300,
              lineHeight: 1,
              color: "transparent",
              WebkitTextStroke: `5px ${RED}`,
              opacity: 0.35 + b * 0.4,
            }}
          >
            {i}
          </div>
        ) : null}
        {TITLES[i].map(([text, size, word, red]) => (
          <Slam
            key={text}
            f={f}
            on={Math.round((from + words[word].start) * FPS)}
            size={size}
            color={red ? RED : "white"}
          >
            {text}
          </Slam>
        ))}
      </div>
      {endCard > 0 ? (
        <div
          style={{
            position: "absolute",
            left: SAFE.left,
            right: SAFE.right,
            top: 1130,
            textAlign: "center",
            opacity: endCard,
            textShadow: "0 0 24px black, 0 0 24px black",
          }}
        >
          <div style={{ fontSize: 46, fontWeight: 800 }}>
            Du bist nicht allein.
          </div>
          <div style={{ fontSize: 36, fontWeight: 600, marginTop: 10 }}>
            TelefonSeelsorge: 0800 111 0 111
          </div>
        </div>
      ) : (
        <Words t={t} words={words} />
      )}

      {TIMED.map((s, n) => (
        <Sequence
          key={n}
          name={`Stimme ${n}`}
          from={Math.round(s.from * FPS)}
          layout="none"
        >
          <Audio
            src={staticFile(`blackred/${String(n).padStart(2, "0")}.mp3`)}
            volume={1}
          />
        </Sequence>
      ))}
      <Audio src={staticFile("blackred/sound.mp3")} volume={0.42} />
    </AbsoluteFill>
  );
};
