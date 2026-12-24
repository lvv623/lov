// "Herne – die dunkle Akte" im Stil black-red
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
import { Dissolve, Stage, type V } from "../blackred/world";
import { DarkMap, GERMANY, HERNE, mix, RUHR, type View } from "./Map";
import * as S from "./scenes";
import { beatsIn, FPS, pulse, TIMED } from "./timing";

const RED = "#ff1526";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
type Args = S.P & { f: number };
type Shot = {
  /** Wort, ab dem die Einstellung läuft */
  on: number;
  el?: React.FC<S.P>;
  cam?: [V, V, V, number];
  red?: number;
  flat?: React.FC<Args>;
};
/** [ab Wort, bis Wort, Zeilen: [Text, Größe, Wort, rot]] */
type Title = [number, number, [string, number, number, boolean?][]];
const END = 99;

const pinMap = (
  lon: number,
  lat: number,
  label: string,
  len: number,
): React.FC<Args> =>
  function PinMap({ t, b }) {
    const view: View = { lon, lat, w: 0.105 };
    const z = S.ramp(t, 0, len);
    return (
      <DarkMap
        v={mix({ ...RUHR, w: 0.35 }, view, z)}
        beat={b}
        glow={0.6}
        pin={{ lon, lat, label, on: S.ramp(t, len * 0.45, 0.35) }}
      />
    );
  };

const Intro: React.FC<Args> = ({ t, b }) => {
  const v =
    t < 1.9
      ? mix(GERMANY, { ...RUHR, w: 1.3 }, S.ramp(t, 0.15, 1.5))
      : mix({ ...RUHR, w: 1.3 }, HERNE, S.ramp(t, 2.5, 1.2));
  return (
    <>
      <DarkMap v={v} beat={b} />
      <div
        style={{
          position: "absolute",
          left: 65,
          top: 1420,
          fontSize: 38,
          fontWeight: 700,
          color: RED,
          fontVariantNumeric: "tabular-nums",
          lineHeight: 1.35,
        }}
      >
        51,53° N &nbsp; 7,22° O<br />
        ZOOM {Math.round((GERMANY.w / v.w) * 10)}×
      </div>
    </>
  );
};

/** 85 Grubenlampen, die nacheinander erlöschen */
const Lamps: React.FC<Args> = ({ t, at }) => (
  <AbsoluteFill style={{ background: "#060507" }}>
    {Array.from({ length: 85 }, (_, i) => {
      const off = at(7) + 0.5 + random(`lamp${i}`) * 2.6;
      const on = t < off ? 1 : Math.max(0, 1 - (t - off) * 3);
      const flick = 0.85 + 0.15 * Math.sin(t * 9 + i);
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: 105 + (i % 10) * 90,
            top: 690 + Math.floor(i / 10) * 88,
            width: 46,
            height: 60,
            borderRadius: "46% 46% 12px 12px",
            border: "4px solid #55555f",
            background: `rgba(255,176,80,${on * flick})`,
            boxShadow: on
              ? `0 0 ${36 * on}px rgba(255,150,50,${0.9 * on})`
              : "none",
          }}
        />
      );
    })}
  </AbsoluteFill>
);

/** Gedenken: 400 Lichter, ruhig, ohne Effekte */
const Lights: React.FC<Args> = ({ t, at }) => (
  <AbsoluteFill style={{ background: "#050506" }}>
    {Array.from({ length: 400 }, (_, i) => {
      const x = i % 20,
        y = Math.floor(i / 20);
      const on = S.ramp(t, at(5) - 0.4 + random(`o${i}`) * 2.6, 0.9);
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: 74 + x * 47,
            top: 640 + y * 40,
            width: 22,
            height: 22,
            borderRadius: "50%",
            background: `rgba(255,236,205,${0.06 + on * (0.72 + 0.2 * Math.sin(t * 1.3 + i))})`,
            boxShadow:
              on > 0.05
                ? `0 0 ${22 * on}px rgba(255,205,130,${0.75 * on})`
                : "none",
          }}
        />
      );
    })}
  </AbsoluteFill>
);

/** Fahndung: Radar über dem Ruhrgebiet, Hinweise zählen hoch */
const Hunt: React.FC<Args> = ({ t, b, at }) => {
  const n = Math.round(1400 * S.ramp(t, at(3), 1.7));
  return (
    <>
      <DarkMap
        v={mix({ ...RUHR, w: 0.5 }, { ...RUHR, w: 1.1 }, S.ramp(t, 0, 4.4))}
        beat={b}
      />
      <svg viewBox="0 0 1080 1920" style={{ position: "absolute" }}>
        {[0, 1, 2].map((i) => {
          const x = (t * 0.6 + i / 3) % 1;
          return (
            <circle
              key={i}
              cx={540}
              cy={1000}
              r={x * 800}
              fill="none"
              stroke={RED}
              strokeWidth={6}
              opacity={1 - x}
            />
          );
        })}
        {Array.from({ length: Math.floor(n / 10) }, (_, i) => {
          const a = random(`a${i}`) * 6.28,
            r = 60 + random(`r${i}`) ** 0.7 * 560;
          return (
            <circle
              key={i}
              cx={540 + Math.cos(a) * r}
              cy={1000 + Math.sin(a) * r * 0.85}
              r={7}
              fill="white"
              opacity={0.35 + random(`q${i}${Math.floor(t * 6)}`) * 0.65}
            />
          );
        })}
      </svg>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 890,
          textAlign: "center",
          fontSize: 230,
          fontWeight: 900,
          letterSpacing: "-0.05em",
          fontVariantNumeric: "tabular-nums",
          WebkitTextStroke: "24px black",
          paintOrder: "stroke",
          opacity: n ? 1 : 0,
        }}
      >
        {n.toLocaleString("de-DE")}
      </div>
    </>
  );
};

const SHOTS: Shot[][] = [
  [{ on: 0, flat: Intro }],
  [
    {
      on: 0,
      el: S.Forest,
      cam: [[0.6, 1.25, 5.4], [0.2, 1.3, 4.5], [0.1, 1.28, 0], 38],
    },
  ],
  [
    {
      on: 0,
      el: S.Chained,
      red: 1.3,
      cam: [[-0.5, 1.2, 3.6], [0.3, 1.3, 3.9], [0.1, 0.95, 0], 37],
    },
  ],
  [
    { on: 0, flat: pinMap(7.2545, 51.5375, "Zeche Mont Cenis", 1.8) },
    {
      on: 3,
      el: S.Mine,
      red: 0.6,
      cam: [[-0.3, 1.3, 4.6], [0.1, 1.5, 4.1], [0, 1.45, -0.6], 40],
    },
    { on: 7, flat: Lamps },
  ],
  [{ on: 0, flat: Lights }],
  [
    { on: 0, flat: pinMap(7.166, 51.533, "Wanne-Eickel", 1.4) },
    {
      on: 2,
      el: S.Oil,
      cam: [[0.1, 1.3, 4.9], [-0.2, 1.3, 4.5], [0.02, 1.25, 0], 37],
    },
  ],
  [
    {
      on: 0,
      el: S.Tv,
      cam: [[0.9, 1.3, 4.4], [-0.15, 0.95, 2.6], [-0.08, 0.92, 0], 37],
    },
  ],
  [
    {
      on: 0,
      el: S.Container,
      cam: [[-0.9, 1.3, 4.6], [0.2, 1.15, 3.8], [0, 0.98, -0.4], 38],
    },
  ],
  [
    {
      on: 0,
      el: S.Swing,
      red: 0.7,
      cam: [[0.9, 1.1, 4.4], [0.3, 1, 3.8], [0, 1.1, -0.3], 37],
    },
    {
      on: 7,
      el: S.Computer,
      cam: [[0.7, 1.75, 3.7], [0.05, 1.6, 1.75], [0, 1.3, -0.5], 40],
    },
  ],
  [
    { on: 0, flat: Hunt },
    {
      on: 6,
      el: S.Snack,
      red: 0.5,
      cam: [[0.6, 1.3, 4.5], [0, 1.25, 3.7], [0, 1.15, -0.2], 38],
    },
  ],
  [
    {
      on: 0,
      el: S.Court,
      cam: [[0.3, 1.35, 4.6], [0, 1.2, 3.9], [0, 0.95, 0], 38],
    },
  ],
  [
    { on: 0, flat: pinMap(7.162, 51.5435, "Crange", 1.6) },
    {
      on: 6,
      el: S.Fair,
      red: 0.6,
      cam: [[0.4, 1.2, 5.2], [-0.2, 1.4, 4.7], [0, 1.6, -0.6], 42],
    },
  ],
];

const TITLES: Title[][] = [
  [
    [0, 6, [["HERNE.", 260, 0]]],
    [
      6,
      END,
      [
        ["DIE DUNKLE", 160, 7],
        ["AKTE.", 260, 8, true],
      ],
    ],
  ],
  [
    [
      0,
      6,
      [
        ["1878", 330, 0],
        ["MORDSERIE", 154, 2, true],
      ],
    ],
    [
      6,
      END,
      [
        ["ZWEI OPFER", 152, 6],
        ["HERNER MARK", 122, 13, true],
      ],
    ],
  ],
  [
    [
      0,
      6,
      [
        ["1882", 300, 0],
        ["HINGERICHTET.", 116, 5, true],
      ],
    ],
    [
      6,
      END,
      [
        ["DAS MORDEN", 142, 7],
        ["GEHT WEITER.", 134, 9, true],
      ],
    ],
  ],
  [
    [0, 4, [["1921", 330, 0]]],
    [
      4,
      7,
      [
        ["EXPLOSION", 160, 4, true],
        ["UNTER TAGE", 146, 5],
      ],
    ],
    [7, END, [["85 TOTE", 220, 7, true]]],
  ],
  [
    [0, 5, [["1938", 200, 0]]],
    [
      5,
      END,
      [
        ["RUND 400 MENSCHEN", 90, 5],
        ["Opfer der Shoah aus Herne und Wanne-Eickel", 43, 9],
      ],
    ],
  ],
  [
    [
      0,
      7,
      [
        ["1979", 280, 0],
        ["DER ÖLKÖNIG", 140, 2, true],
      ],
    ],
    [
      7,
      END,
      [
        ["HUNDERTE MIO.", 118, 7, true],
        ["MARK FEHLEN", 134, 9],
      ],
    ],
  ],
  [
    [0, 5, [["GESUCHT", 190, 3, true]]],
    [
      5,
      12,
      [
        ["1980", 240, 5],
        ["GEFASST.", 180, 8, true],
      ],
    ],
    [
      12,
      END,
      [
        ["12 JAHRE", 200, 12],
        ["HAFT", 250, 13, true],
      ],
    ],
  ],
  [
    [
      0,
      8,
      [
        ["2001", 300, 0],
        ["ERSTOCHEN", 162, 4, true],
      ],
    ],
    [8, 12, [["DAS MOTIV?", 158, 9]]],
    [
      12,
      END,
      [
        ["„EINFACH", 180, 15],
        ["MAL MACHEN.“", 114, 16, true],
      ],
    ],
  ],
  [
    [
      0,
      7,
      [
        ["2017", 300, 1],
        ["EIN KIND STIRBT.", 108, 6, true],
      ],
    ],
    [
      7,
      14,
      [
        ["DER NACHBAR", 134, 9],
        ["19 JAHRE ALT", 134, 11, true],
      ],
    ],
    [
      14,
      END,
      [
        ["FOTOS", 220, 14],
        ["IM INTERNET", 142, 18, true],
      ],
    ],
  ],
  [
    [
      0,
      6,
      [
        ["3 TAGE", 210, 0],
        ["FAHNDUNG", 164, 2, true],
      ],
    ],
    [6, 14, [["IM IMBISS", 180, 10]]],
    [
      14,
      END,
      [
        ["„ICH BIN DER", 140, 14],
        ["GESUCHTE.“", 142, 17, true],
      ],
    ],
  ],
  [
    [0, 6, [["ZWEI OPFER.", 146, 2]]],
    [
      6,
      END,
      [
        ["URTEIL:", 190, 7],
        ["LEBENSLANG", 146, 8, true],
      ],
    ],
  ],
  [
    [
      0,
      6,
      [
        ["HERNE IST", 170, 1],
        ["MEHR.", 270, 3, true],
      ],
    ],
    [
      6,
      14,
      [
        ["4 MILLIONEN", 142, 11, true],
        ["BESUCHER", 172, 13],
      ],
    ],
    [
      14,
      END,
      [
        ["WELCHEN FALL", 122, 14],
        ["KANNTEST DU?", 114, 16, true],
      ],
    ],
  ],
];
const CREDIT = "Fakten: Stadt Herne, Hist. Verein Herne/Wanne-Eickel, Presse";
const QUIET = 4;

const aim = (c: PerspectiveCamera, p: V, t: V, fov: number, roll: number) => {
  c.position.set(...p);
  c.fov = fov;
  c.near = 0.1;
  c.far = 40;
  c.lookAt(...t);
  c.rotateZ(roll);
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

const Ecg: React.FC<{ now: number }> = ({ now }) => {
  const span = 3.2,
    x = (s: number) => ((s - now + span) / span) * 900;
  const pts = beatsIn(now - span, now).flatMap((s) =>
    [
      [-0.05, 0],
      [-0.02, -14],
      [0.01, 20],
      [0.045, -90],
      [0.08, 46],
      [0.12, 0],
      [0.2, -18],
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
        top: 1560,
        width: 1080,
        filter: `drop-shadow(0 0 14px ${RED})`,
      }}
    >
      <polyline
        points={`0,150 ${pts.join(" ")} 900,150`}
        fill="none"
        stroke={RED}
        strokeWidth={6}
        strokeLinejoin="round"
      />
      <circle cx={900} cy={150} r={11 + pulse(now) * 12} fill="white" />
    </svg>
  );
};

type Word = { text: string; start: number; end: number };
const Words: React.FC<{ t: number; words: Word[]; calm: boolean }> = ({
  t,
  words,
  calm,
}) => {
  const pages = words.reduce<Word[][]>((all, w) => {
    const cur = all.at(-1);
    const full =
      !cur ||
      /[.,?:]$/.test(cur.at(-1)!.text) ||
      cur.map((x) => x.text).join(" ").length + w.text.length > 21;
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
        top: 1330,
        textAlign: "center",
        fontSize: 68,
        fontWeight: 850,
        letterSpacing: "-0.03em",
        lineHeight: 1.1,
        WebkitTextStroke: "14px black",
        paintOrder: "stroke",
        overflowWrap: "anywhere",
      }}
    >
      {page.map((w, i) => (
        <span
          key={i}
          style={{
            color: !calm && t >= w.start && t < w.end + 0.08 ? RED : "white",
            opacity: t >= w.start - 0.03 ? 1 : 0.28,
          }}
        >
          {w.text}{" "}
        </span>
      ))}
    </div>
  );
};

const Stamp: React.FC<{ t: number; text: string; top: number }> = ({
  t,
  text,
  top,
}) =>
  t < 0 ? null : (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top,
        textAlign: "center",
      }}
    >
      <span
        style={{
          display: "inline-block",
          rotate: "-9deg",
          scale: String(1 + Math.max(0, 1 - t / 0.16) * 1.6),
          opacity: Math.min(1, t / 0.08),
          color: RED,
          border: `14px solid ${RED}`,
          borderRadius: 18,
          padding: "10px 40px",
          fontSize: 130,
          fontWeight: 900,
          letterSpacing: "0.02em",
          background: "rgba(0,0,0,.45)",
        }}
      >
        {text}
      </span>
    </div>
  );

export const Herne: React.FC = () => {
  const f = useCurrentFrame();
  const now = f / FPS;
  const i = TIMED.findLastIndex((s) => now >= s.from - 1e-6);
  const { from, dur, words } = TIMED[i];
  const t = now - from;
  const isLast = i === TIMED.length - 1,
    calm = i === QUIET;
  const b = pulse(now) * (calm ? 0 : 1);
  const at = (n: number) => words[n].start;
  const stress = calm ? 0 : isLast ? 0.15 : now / TIMED.at(-1)!.from;

  // aktuelle Einstellung innerhalb der Szene
  const shots = SHOTS[i];
  const n = shots.findLastIndex((s) => s.on === 0 || t >= at(s.on));
  const shot = shots[n];
  const begin = shot.on ? at(shot.on) : 0;
  const finish = shots[n + 1] ? at(shots[n + 1].on) : dur;
  const st = t - begin,
    k = st / (finish - begin);
  const props = { t, k, b, at };
  const cut = Math.max(0, 1 - st / 0.3) * (f > 5 && !calm ? 1 : 0);
  const shake = (0.003 + 0.016 * stress) * b + cut * 0.05;
  const boom = i === 3 && t > at(4) ? Math.exp(-(t - at(4)) * 2.2) : 0;
  const out = interpolate(
    st,
    [finish - begin - 0.4, finish - begin],
    [0, 1],
    clamp,
  );
  const dissolve = Math.max(
    interpolate(st, [0, 0.45], [1, 0], clamp),
    isLast ? 0 : out,
  );
  const jitter = (key: string) =>
    (random(`${key}${f}`) - 0.5) * (shake + boom * 0.25);
  const [p0, p1, target, fov] = shot.cam ?? [
    [0, 0, 5],
    [0, 0, 5],
    [0, 0, 0],
    40,
  ];
  const e = k * k * (3 - 2 * k);
  const cam = p0.map((x, j) => x + (p1[j] - x) * e + jitter(`${j}`) * 2) as V;
  const fade = calm
    ? interpolate(t, [0, 0.6, dur - 0.6, dur], [0, 1, 1, 0], clamp)
    : 1;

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
          opacity: fade,
          scale: String(1 + b * (0.01 + 0.025 * stress) + cut * 0.07),
          translate: shot.flat
            ? `${jitter("x") * 500}px ${jitter("y") * 500}px`
            : undefined,
        }}
      >
        {shot.flat ? (
          <shot.flat {...props} f={f} />
        ) : (
          <>
            <AbsoluteFill
              style={{
                background: `radial-gradient(circle at 50% 52%, rgba(${110 + b * 90},0,14,${0.4 + b * 0.3 * (0.5 + stress)}), transparent 64%)`,
              }}
            />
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
                  roll={Math.sin(now * 0.7) * 0.012 + jitter("r") * 0.6}
                />
                <Dissolve.Provider value={dissolve}>
                  <Stage
                    key={`${i}${n}`}
                    beat={b * (0.5 + stress)}
                    red={shot.red}
                  >
                    {shot.el ? <shot.el {...props} /> : null}
                  </Stage>
                </Dissolve.Provider>
              </ThreeCanvas>
            </div>
          </>
        )}
      </AbsoluteFill>
      {calm ? null : (
        <>
          <AbsoluteFill
            style={{ opacity: 0.45 + (shot.flat ? 0 : dissolve * 0.5) }}
          >
            <Particles
              f={f}
              n={24 + Math.round(shot.flat ? 0 : dissolve * 50)}
              seed="ember"
              color={RED}
              up
              speed={3 + stress * 5}
              size={8}
            />
          </AbsoluteFill>
          <AbsoluteFill
            style={{
              background: `radial-gradient(circle at 50% 50%, transparent ${60 - stress * 10}%, rgba(${60 * b * stress},0,0,.92) 108%)`,
            }}
          />
          <AbsoluteFill
            style={{
              background: "linear-gradient(rgba(0,0,0,.75), transparent 36%)",
            }}
          />
          <AbsoluteFill
            style={{ background: "#fff2e0", opacity: boom * 0.9 }}
          />
          <AbsoluteFill style={{ background: RED, opacity: cut * 0.45 }} />
          <Ecg now={now} />
        </>
      )}
      {i === 2 ? <Stamp t={t - at(12)} text="UNGEKLÄRT" top={1000} /> : null}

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
          opacity: fade,
        }}
      >
        {TITLES[i]
          .filter(
            ([a, z]) => (a === 0 || t >= at(a)) && (z === END || t < at(z)),
          )
          .map(([a, , lines]) => (
            <div key={`${i}${a}`}>
              {lines.map(([text, size, word, red]) =>
                calm ? (
                  <div
                    key={text}
                    style={{
                      fontSize: size,
                      opacity: S.ramp(t, at(word), 0.7),
                      letterSpacing: "-0.03em",
                      marginTop: 12,
                    }}
                  >
                    {text}
                  </div>
                ) : (
                  <Slam
                    key={text}
                    f={f}
                    on={Math.round((from + at(word)) * FPS)}
                    size={size}
                    color={red ? RED : "white"}
                  >
                    {text}
                  </Slam>
                ),
              )}
            </div>
          ))}
      </div>
      <Words t={t} words={words} calm={calm} />
      {isLast && t > at(18) + 0.9 ? (
        <div
          style={{
            position: "absolute",
            left: SAFE.left,
            right: SAFE.right,
            top: 1340,
            textAlign: "center",
            opacity: S.ramp(t, at(18) + 0.9, 0.4),
            textShadow: "0 0 24px black, 0 0 12px black",
          }}
        >
          <div style={{ fontSize: 62, fontWeight: 900 }}>
            Schreib es in die Kommentare
          </div>
          <div
            style={{
              fontSize: 26,
              fontWeight: 600,
              marginTop: 14,
              opacity: 0.8,
            }}
          >
            {CREDIT}
          </div>
        </div>
      ) : null}

      {TIMED.map((s, j) => (
        <Sequence
          key={j}
          name={`Stimme ${j}`}
          from={Math.round(s.from * FPS)}
          layout="none"
        >
          <Audio
            src={staticFile(`herne/${String(j).padStart(2, "0")}.mp3`)}
            volume={0.95}
          />
        </Sequence>
      ))}
      <Audio src={staticFile("herne/sound.mp3")} volume={0.38} />
    </AbsoluteFill>
  );
};
