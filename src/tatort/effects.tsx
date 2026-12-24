// Bildeffekte über den Bühnen: Kamerafahrt, Bewegungsunschärfe, Farbversatz, Funken, Licht
import { createContext } from "react";
import { random } from "remotion";
import { ease, RED } from "../russland/graphics";

const arr = (n: number) => Array.from({ length: n }, (_, i) => i);
const r = (k: string) => random(`fx${k}`);
/** Kameraeffekte, die abwechselnd auf die Einstellungen verteilt sind */
export const LENS = ["orbit", "rack", "dolly", "shadow"] as const;
export const Lens = createContext<{
  mode?: (typeof LENS)[number];
  neon?: boolean;
  t: number;
  dur: number;
}>({ t: 0, dur: 1 });
/** Dolly-Zoom: Hintergrund wächst, während die Kamera zurückfährt. Schärfeverlagerung: vom Hintergrund auf die Figur */
export const depthOf = (l: { mode?: string; t: number; dur: number }) => {
  const k = ease(l.t, 0.15, Math.min(l.dur * 0.8, 2.2)),
    f = ease(l.t, 0.35, 0.85);
  return {
    grow: l.mode === "dolly" ? 1 + k * 0.42 : 1,
    back: l.mode === "rack" ? f * 9 : 0,
    front: l.mode === "rack" ? (1 - f) * 9 : 0,
  };
};
const HOT = ["VillageFire", "AtticFire", "Shoot", "Mob", "Siege", "Guillotine"];

/** Kamera: schneller Einflug mit weichem Auslauf, danach langsame Fahrt; am Ende reißt sie zum nächsten Bild weg */
export const camera = (
  t: number,
  dur: number,
  i: number,
  slow: boolean,
  mode?: string,
) => {
  const d = ease(t, 0.15, Math.min(dur * 0.8, 2.2)),
    turn =
      mode === "orbit" ? (i % 2 ? 1 : -1) * (15 - 30 * ease(t, 0, dur)) : 0;
  const inn = slow ? 0 : Math.exp(-t * 8.5);
  const out = slow ? 0 : Math.pow(Math.max(0, 1 - (dur - t) / 0.2), 2.4);
  const k = t / dur,
    s = i % 2 ? 1 : -1,
    dir = i % 3;
  const x = (dir === 0 ? s : 0) * (inn * 300 - out * 240) + s * (k - 0.5) * 34;
  const y =
    (dir === 1 ? s : 0) * (inn * 260 - out * 200) + Math.sin(t * 0.9 + i) * 7;
  const zoom =
    (mode === "orbit" ? 1.13 : mode === "dolly" ? 1.24 - d * 0.2 : 1.07) +
    (dir === 2 ? inn * 0.7 + out * 0.5 : inn * 0.5 + out * 0.42) +
    k * 0.05;
  const rot = s * (inn * 5 - out * 3) + Math.sin(t * 0.7 + i) * 0.45;
  const v = Math.min(1, inn * 1.15 + out);
  return {
    transform: `perspective(1500px) rotateY(${turn}deg) rotateX(${turn * 0.2}deg) translate(${x}px,${y}px) rotate(${rot}deg) scale(${zoom})`,
    v,
    bx: dir === 1 ? 0 : v * (dir ? 9 : 26),
    by: dir === 0 ? 0 : v * (dir === 1 ? 26 : 9),
    split: v * 16,
  };
};

/** Bewegungsunschärfe in Fahrtrichtung und getrennte Farbkanäle */
export const LensFilter: React.FC<{
  id: string;
  bx: number;
  by: number;
  split: number;
}> = ({ id, bx, by, split }) => (
  <svg width={0} height={0} style={{ position: "absolute" }}>
    <filter
      id={id}
      x="0"
      y="0"
      width="100%"
      height="100%"
      colorInterpolationFilters="sRGB"
    >
      <feGaussianBlur stdDeviation={`${bx} ${by}`} result="m" />
      <feColorMatrix
        in="m"
        values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"
        result="r"
      />
      <feOffset in="r" dx={split} result="r2" />
      <feColorMatrix
        in="m"
        values="0 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 1 0"
        result="c"
      />
      <feOffset in="c" dx={-split} result="c2" />
      <feBlend in="r2" in2="c2" mode="screen" />
    </filter>
  </svg>
);

/** Vordergrund: schwebender Staub oder Glut, Lichtstreifen, Druckwelle beim Schnitt */
export const Overlay: React.FC<{
  t: number;
  b: number;
  i: number;
  kind: string;
  card: boolean;
  dur: number;
}> = ({ t, b, i, kind, card, dur }) => {
  const hot = HOT.includes(kind),
    cold = ["Ward", "Caught", "Jar", "Police"].includes(kind);
  const c = card ? "#ffe9c8" : hot ? "#ffb24a" : cold ? "#c4f0ee" : "#ffdcae";
  const sweep = -500 + ((t + 0.1) / Math.min(1.5, dur)) * 2300,
    ring = ease(t, 0, 0.75);
  return (
    <svg
      viewBox="0 0 1080 1920"
      style={{ position: "absolute", inset: 0, mixBlendMode: "screen" }}
    >
      <defs>
        <radialGradient id={`bk${i}`}>
          <stop offset="0" stopColor={c} stopOpacity="0.95" />
          <stop offset="0.45" stopColor={c} stopOpacity="0.4" />
          <stop offset="1" stopColor={c} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`sw${i}`}>
          <stop offset="0" stopColor={c} stopOpacity="0" />
          <stop offset="0.5" stopColor={c} stopOpacity="0.17" />
          <stop offset="1" stopColor={c} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`lk${i}`}>
          <stop
            offset="0"
            stopColor={hot || card ? "#ff7a2a" : RED}
            stopOpacity="0.5"
          />
          <stop offset="1" stopColor={RED} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse
        cx={(i % 2 ? 1080 : 0) + Math.sin(t * 0.8 + i) * 130}
        cy={330 + Math.cos(t * 0.6 + i) * 120}
        rx={430}
        ry={620}
        fill={`url(#lk${i})`}
        opacity={0.5 + b * 0.25}
      />
      <path d={`M${sweep} -50h260l-620 2050h-260Z`} fill={`url(#sw${i})`} />
      {arr(34).map((j) => {
        const z = r(`z${j}`),
          sp = (hot ? 150 : 34) * (0.4 + z),
          y = 1300 - ((r(`y${i}-${j}`) * 1300 + t * sp) % 1300);
        const x =
            r(`x${i}-${j}`) * 1080 +
            Math.sin(t * (0.7 + z) + j) * (26 + z * 50),
          a = 0.3 + 0.5 * (0.5 + 0.5 * Math.sin(t * (2 + z * 3) + j * 2));
        const rad = z > 0.86 ? 26 + z * 24 : 5 + z * 10;
        return (
          <circle
            key={j}
            cx={x}
            cy={y}
            r={rad}
            fill={`url(#bk${i})`}
            opacity={a * (z > 0.86 ? 0.4 : 0.85)}
          />
        );
      })}
      {ring < 1
        ? [0, 1].map((j) => (
            <circle
              key={j}
              cx={540}
              cy={620}
              r={80 + ring * (900 - j * 260)}
              fill="none"
              stroke={j ? "#fff" : RED}
              strokeWidth={(j ? 8 : 26) * (1 - ring)}
              opacity={(1 - ring) * 0.7}
            />
          ))
        : null}
      {ring < 1
        ? arr(22).map((j) => {
            const a = (j / 22) * 6.283 + r(`a${j}`),
              d0 = 260 + ring * (520 + r(`d${j}`) * 420),
              l = 150 * (1 - ring);
            return (
              <path
                key={j}
                d={`M${540 + Math.cos(a) * d0} ${620 + Math.sin(a) * d0}l${Math.cos(a) * l} ${Math.sin(a) * l}`}
                stroke={c}
                strokeWidth={5}
                strokeLinecap="round"
                opacity={0.75 * (1 - ring)}
              />
            );
          })
        : null}
    </svg>
  );
};

/** Licht, das in Bahnen durch den Raum fällt */
export const Rays: React.FC<{ t: number; i: number }> = ({ t, i }) => {
  const left = i % 2 === 0;
  return (
    <svg
      viewBox="0 0 1080 1920"
      style={{
        position: "absolute",
        inset: 0,
        mixBlendMode: "screen",
        opacity: ease(t, 0, 0.6),
      }}
    >
      <defs>
        <radialGradient
          id={`ry${i}`}
          gradientUnits="userSpaceOnUse"
          cx={left ? -60 : 1140}
          cy={-80}
          r={1550}
        >
          <stop offset="0" stopColor="#ffe2ae" stopOpacity="0.62" />
          <stop offset="1" stopColor="#ffb060" stopOpacity="0" />
        </radialGradient>
      </defs>
      {arr(6).map((j) => {
        const a = (18 + j * 11 + Math.sin(t * 0.7 + j * 1.7) * 4) / 57.3,
          w = (1.6 + r(`w${j}`) * 2.6) / 57.3,
          s = left ? 1 : -1,
          x = left ? -60 : 1140;
        return (
          <path
            key={j}
            fill={`url(#ry${i})`}
            opacity={0.55 + 0.45 * Math.sin(t * 1.3 + j * 2.1)}
            d={`M${x} -80L${x + s * Math.cos(a - w) * 1900} ${-80 + Math.sin(a - w) * 1900}L${x + s * Math.cos(a + w) * 1900} ${-80 + Math.sin(a + w) * 1900}Z`}
          />
        );
      })}
    </svg>
  );
};

/** Wandernde Schatten: Jalousie oder Äste */
export const Shadows: React.FC<{ t: number; i: number }> = ({ t, i }) => (
  <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
    {i % 2 ? (
      <g
        transform={`translate(${-260 + t * 55} ${Math.sin(t * 0.8) * 20}) skewY(-14)`}
        opacity={0.34}
      >
        {arr(12).map((j) => (
          <path
            key={j}
            d={`M-300 ${150 + j * 112}H1700v52H-300Z`}
            fill="#050002"
          />
        ))}
      </g>
    ) : (
      <g opacity={0.42} fill="none" stroke="#050002" strokeLinecap="round">
        {arr(5).map((j) => (
          <g
            key={j}
            transform={`translate(${j * 270 - 60} 60) rotate(${Math.sin(t * 1.3 + j) * 7 + (j - 2) * 9})`}
          >
            <path d="M0 -200Q30 200 -20 620" strokeWidth={34} />
            <path
              d="M10 120Q120 200 160 380M0 260Q-110 340 -150 520M-6 420Q70 500 90 640"
              strokeWidth={16}
            />
          </g>
        ))}
      </g>
    )}
  </svg>
);

/** Das Bild setzt sich aus einem Partikelschleier frei */
export const Dissolve: React.FC<{ t: number; i: number }> = ({ t, i }) =>
  t > 0.95 ? null : (
    <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
      {arr(18 * 32).map((j) => {
        const x = (j % 18) * 60,
          y = Math.floor(j / 18) * 60,
          k = ease(
            t,
            (x / 1080) * 0.32 + r(`p${j}`) * 0.18,
            (x / 1080) * 0.32 + 0.24 + r(`p${j}`) * 0.4,
          );
        if (k >= 1) return null;
        const s = 62 * (1 - k * 0.85),
          a = r(`q${j}`) * 6.28;
        return (
          <path
            key={j}
            fill={
              r(`c${j}`) < 0.1 ? RED : r(`c${j}`) > 0.92 ? "#f3e7d2" : "#120407"
            }
            opacity={1 - k * k}
            transform={`translate(${x + 30 + k * (190 + Math.cos(a) * 240)} ${y + 30 - k * 130 + Math.sin(a) * 220 * k}) rotate(${k * 260 * (i % 2 ? 1 : -1)})`}
            d={`M${-s / 2} ${-s / 2}h${s}v${s}h${-s}Z`}
          />
        );
      })}
    </svg>
  );

/** Schattenenthüllung: die Szene liegt im Dunkeln, ein Lichtrand wandert darüber */
export const ShadowReveal: React.FC<{ t: number }> = ({ t }) => {
  const p = ease(t, 0.12, 0.85) * 150 - 25,
    m = `linear-gradient(105deg,transparent ${p - 14}%,#000 ${p + 8}%)`;
  return p >= 124 ? null : (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "#050002",
          opacity: 0.94,
          maskImage: m,
          WebkitMaskImage: m,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          mixBlendMode: "screen",
          background: `linear-gradient(105deg,transparent ${p - 13}%,rgba(255,190,110,.65) ${p - 3}%,transparent ${p + 5}%)`,
        }}
      />
    </>
  );
};

/** Welche Licht- und Störeffekte eine Einstellung bekommt */
export const lookOf = (kind: string, i: number, card: boolean) => ({
  neon: !card && ["Gang", "Capone", "Shoot", "Bar", "Robbery"].includes(kind),
  bloom: [
    "VillageFire",
    "AtticFire",
    "Candles",
    "Bar",
    "Ward",
    "Lamp",
  ].includes(kind),
  flicker: [
    "Cell",
    "Bar",
    "Lamp",
    "Police",
    "Couple",
    "Jar",
    "Caught",
    "DarkHouse",
    "Plan",
  ].includes(kind),
  fog: [
    "Graves",
    "Ruins",
    "Alley",
    "Train",
    "Guillotine",
    "River",
    "DarkHouse",
    "Gang",
  ].includes(kind),
  smoke: [
    "Siege",
    "Shoot",
    "Mob",
    "VillageFire",
    "AtticFire",
    "Capone",
    "Robbery",
  ].includes(kind),
  flare: !card && (i % 5 === 1 || ["Caught", "Church", "Home"].includes(kind)),
  glitch: ["News", "Caught", "Siege", "Court", "Clothes"].includes(kind),
});
/** Kurzer Bildfehler: 0 = ruhig */
export const glitchAt = (t: number) =>
  Math.exp(-Math.pow((t - 1.05) / 0.07, 2)) +
  Math.exp(-Math.pow((t - 2.6) / 0.07, 2));
export const flickerAt = (t: number, i: number) =>
  Math.max(
    0,
    0.05 + 0.06 * Math.sin(t * 7 + i) + 0.05 * Math.sin(t * 11.3 + i * 2),
  ) +
  0.3 * Math.exp(-Math.pow((t - 0.8) / 0.06, 2)) +
  0.22 * Math.exp(-Math.pow((t - 1.9) / 0.09, 2));

/** Überstrahlen der hellen Stellen */
export const BloomFilter: React.FC = () => (
  <filter
    id="bloom"
    x="0"
    y="0"
    width="100%"
    height="100%"
    colorInterpolationFilters="sRGB"
  >
    <feColorMatrix
      in="SourceGraphic"
      values="2.1 0 0 0 -1.05 0 2.1 0 0 -1.05 0 0 2.1 0 -1.05 0 0 0 1 0"
    />
    <feGaussianBlur stdDeviation="24" result="g" />
    <feBlend in="g" in2="SourceGraphic" mode="screen" />
  </filter>
);

/** Wanderndes Licht, Nebel, Rauchschwaden, Linsenreflexe, Störstreifen */
export const Atmosphere: React.FC<{
  t: number;
  b: number;
  i: number;
  look: ReturnType<typeof lookOf>;
}> = ({ t, b, i, look }) => {
  const lx = 540 + Math.sin(t * 1.1 + i * 2) * 330,
    ly = 540 + Math.cos(t * 0.8 + i) * 190;
  const fx = i % 2 ? 900 - t * 45 : 180 + t * 45,
    fy = 330 + Math.sin(t + i) * 24,
    g = look.glitch ? glitchAt(t) : 0;
  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at ${lx}px ${ly}px,rgba(8,0,3,0) 260px,rgba(8,0,3,.26) 900px)`,
        }}
      />
      {look.flicker ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "#050002",
            opacity: flickerAt(t, i),
          }}
        />
      ) : null}
      <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id={`fg${i}`}>
            <stop
              offset="0"
              stopColor={look.smoke ? "#b89a8c" : "#d9cfd0"}
              stopOpacity="0.5"
            />
            <stop offset="1" stopColor="#d9cfd0" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`fl${i}`}>
            <stop offset="0" stopColor="#fff" stopOpacity="1" />
            <stop offset="0.12" stopColor="#ffe6b0" stopOpacity="0.75" />
            <stop offset="1" stopColor="#ff8a3a" stopOpacity="0" />
          </radialGradient>
        </defs>
        {look.fog
          ? arr(9).map((j) => (
              <ellipse
                key={j}
                cx={
                  ((r(`fo${j}`) * 1900 + t * (40 + r(`fv${j}`) * 80)) % 1900) -
                  400
                }
                cy={860 + r(`fh${j}`) * 260 + Math.sin(t * 0.8 + j) * 22}
                rx={400}
                ry={100 + r(`fr${j}`) * 90}
                fill={`url(#fg${i})`}
                opacity={0.62}
              />
            ))
          : null}
        {look.smoke
          ? arr(12).map((j) => {
              const k = (t * 0.17 + j / 12) % 1;
              return (
                <ellipse
                  key={j}
                  cx={
                    r(`sm${j}`) * 1080 +
                    Math.sin(t * 0.9 + j * 2) * 70 +
                    k * 120
                  }
                  cy={1080 - k * 950}
                  rx={120 + k * 210}
                  ry={90 + k * 150}
                  fill={`url(#fg${i})`}
                  opacity={0.5 * Math.sin(k * Math.PI)}
                  transform={`rotate(${Math.sin(t * 0.5 + j) * 20} 540 640)`}
                />
              );
            })
          : null}
        {look.flare ? (
          <g
            style={{ mixBlendMode: "screen" }}
            opacity={ease(t, 0, 0.4) * (0.75 + b * 0.25)}
          >
            <circle cx={fx} cy={fy} r={210} fill={`url(#fl${i})`} />
            <ellipse cx={fx} cy={fy} rx={900} ry={9} fill={`url(#fl${i})`} />
            {[0.45, 0.8, 1.25, 1.6].map((q, j) => (
              <circle
                key={j}
                cx={fx + (540 - fx) * q}
                cy={fy + (720 - fy) * q}
                r={[26, 58, 36, 92][j]}
                fill={["#ff5a3a", "#ffc46a", "#6ad0ff", "#ff3a4a"][j]}
                opacity={0.17}
              />
            ))}
          </g>
        ) : null}
        {g > 0.04
          ? arr(9).map((j) => (
              <path
                key={j}
                d={`M${(r(`gx${j}`) - 0.3) * 700} ${r(`gy${j}`) * 1150 + Math.sin(t * 40 + j) * 30}h${240 + r(`gw${j}`) * 700}v${8 + r(`gh${j}`) * 34}h-1400Z`}
                fill={["#ff1f3a", "#19e3ff", "#f3e7d2"][j % 3]}
                opacity={0.6 * Math.min(1, g)}
                style={{ mixBlendMode: "screen" }}
              />
            ))
          : null}
      </svg>
    </>
  );
};
