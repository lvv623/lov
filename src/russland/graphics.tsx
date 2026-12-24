import { useId } from "react";
import { AbsoluteFill, Easing, interpolate, random } from "remotion";
import map from "./map.json";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const RED = "#f3131b";
export const HEAD = "'Passion One', sans-serif";
export const TEXT = "'Barlow Condensed', sans-serif";
export const ease = (t: number, a: number, b: number) =>
  interpolate(t, [a, b], [0, 1], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });

/** Dünne Linien, die über Karten und Bilder wandern */
export const Lines: React.FC<{
  kind?: string;
  t: number;
  color: string;
  o: number;
}> = ({ kind = "rings", t, color, o }) => (
  <svg
    viewBox="0 0 1080 1920"
    style={{ position: "absolute", inset: 0, opacity: o }}
    fill="none"
    stroke={color}
    strokeWidth={2.5}
  >
    {kind === "rings"
      ? Array.from({ length: 16 }, (_, i) => (
          <circle
            key={i}
            cx={540}
            cy={860}
            r={((i * 85 + t * 110) % 1360) + 5}
          />
        ))
      : null}
    {kind === "diag"
      ? Array.from({ length: 34 }, (_, i) => (
          <path
            key={i}
            d={`M${-1900 + ((i * 95 + t * 120) % 3230)} 1920l1900 -1920`}
          />
        ))
      : null}
    {kind === "stripes"
      ? Array.from({ length: 28 }, (_, i) => {
          const y = (i * 72 + t * 90) % 2016;
          return (
            <path
              key={i}
              d={`M0 ${y}Q540 ${y + Math.sin(t * 2 + i * 0.4) * 34} 1080 ${y}`}
            />
          );
        })
      : null}
  </svg>
);
export const Card: React.FC<{
  t: number;
  b: number;
  lines?: string;
  green?: boolean;
}> = ({ t, b, lines, green }) => (
  <AbsoluteFill
    style={{
      background: green
        ? "radial-gradient(circle at 50% 45%,#3cf06a 0%,#12b83e 45%,#04551c 100%)"
        : `radial-gradient(circle at 50% 45%,#ff3a35 0%,${RED} 42%,#7c0309 100%)`,
      filter: `brightness(${0.86 + b * 0.3})`,
    }}
  >
    <Lines kind={lines} t={t} color="#000" o={0.36} />
  </AbsoluteFill>
);
const Dark: React.FC<{ children: React.ReactNode; b: number }> = ({
  children,
  b,
}) => (
  <AbsoluteFill
    style={{
      background:
        "radial-gradient(circle at 50% 38%,#4a0509 0%,#1b0204 55%,#080001 100%)",
      filter: `brightness(${0.92 + b * 0.2})`,
    }}
  >
    {children}
  </AbsoluteFill>
);

type G = { t: number; b: number; dur: number };
/** Landkarte mit Kamerafahrt zur Markierung */
export const RussiaMap: React.FC<G & { pin?: string; z?: number }> = ({
  t,
  b,
  pin,
  z = 1,
}) => {
  const p = pin ? map.at[pin as keyof typeof map.at] : [0, -120];
  const k = pin ? ease(t, 0.05, 0.75) : 0,
    draw = pin ? 1 : ease(t, 0, 0.9);
  const w0 = 1430 - (pin ? 0 : t * 25),
    w = w0 * Math.pow(1 / z, k),
    cx = p[0] * k,
    cy = -120 + (p[1] + 120) * k;
  const u = w / 1080,
    h = w * (16 / 9);
  return (
    <Dark b={b}>
      <svg
        viewBox={`${cx - w / 2} ${cy - h * 0.36} ${w} ${h}`}
        style={{ position: "absolute", inset: 0 }}
      >
        {Array.from({ length: 41 }, (_, i) => (
          <path
            key={i}
            d={`M${-2000 + i * 100} -2400V2600M-2000 ${-2400 + i * 125}H2000`}
            stroke="#ff2a30"
            strokeOpacity={0.13}
            strokeWidth={1.4 * u}
          />
        ))}
        <path
          d={map.others}
          fill="#2a0608"
          stroke="#5e1115"
          strokeWidth={1.3 * u}
        />
        <path
          d={map.russia}
          fill={RED}
          fillOpacity={0.25 + 0.6 * draw + b * 0.15}
          stroke="#ffd9d4"
          strokeWidth={2.4 * u}
          style={{
            strokeDasharray: pin
              ? undefined
              : `${draw * 700} ${700 - draw * 700}`,
          }}
        />
        <path
          d={map.lake}
          fill="#fff"
          fillOpacity={pin === "Baikalsee" ? k : 0.5}
          stroke="#000"
          strokeWidth={2 * u}
        />
        {pin ? (
          <g
            transform={`translate(${p[0]} ${p[1]}) scale(${u * ease(t, 0.35, 0.7)})`}
          >
            {[0, 0.5].map((o) => {
              const x = (t * 1.3 + o) % 1;
              return (
                <circle
                  key={o}
                  r={30 + x * 130}
                  fill="none"
                  stroke="#fff"
                  strokeWidth={6 * (1 - x)}
                  opacity={1 - x}
                />
              );
            })}
            <path
              d="M0 0C-16 -40 -46 -62 -46 -98A46 46 0 0 1 46 -98C46 -62 16 -40 0 0Z"
              fill="#fff"
              stroke="#000"
              strokeWidth={6}
            />
            <circle cy={-98} r={18} fill={RED} />
          </g>
        ) : null}
      </svg>
      <Lines kind="rings" t={t} color="#ff2a30" o={0.16} />
    </Dark>
  );
};

/** Elf Uhren, von UTC+2 bis UTC+12 */
export const Clocks: React.FC<G> = ({ t, b }) => (
  <Dark b={b}>
    <Lines kind="diag" t={t} color="#ff2a30" o={0.22} />
    {Array.from({ length: 11 }, (_, i) => {
      const row = i < 4 ? 0 : i < 7 ? 1 : 2,
        n = [4, 3, 4][row],
        j = i - [0, 4, 7][row],
        s = ease(t, i * 0.06, i * 0.06 + 0.25);
      const min = t * 60,
        hour = 7 + i + min / 60;
      return (
        <svg
          key={i}
          viewBox="-110 -110 220 250"
          style={{
            position: "absolute",
            width: 225,
            left: 540 + (j - (n - 1) / 2) * 238 - 112,
            top: 285 + row * 240,
            transform: `scale(${s * (1 + b * 0.03)})`,
          }}
        >
          <circle
            r={96}
            fill={hour >= 17 ? "#30070a" : "#f6ece6"}
            stroke={RED}
            strokeWidth={10}
          />
          {Array.from({ length: 12 }, (_, q) => (
            <path
              key={q}
              d="M0 -84V-70"
              stroke={hour >= 17 ? "#fff" : "#111"}
              strokeWidth={6}
              transform={`rotate(${q * 30})`}
            />
          ))}
          <path
            d="M0 8V-46"
            stroke={hour >= 17 ? "#fff" : "#111"}
            strokeWidth={13}
            strokeLinecap="round"
            transform={`rotate(${hour * 30})`}
          />
          <path
            d="M0 10V-68"
            stroke={RED}
            strokeWidth={8}
            strokeLinecap="round"
            transform={`rotate(${min * 6})`}
          />
          <text
            y={134}
            textAnchor="middle"
            fill="#fff"
            fontFamily={TEXT}
            fontWeight={800}
            fontSize={32}
          >
            UTC+{i + 2}
          </text>
        </svg>
      );
    })}
  </Dark>
);
/** Tag-Nacht-Grenze wandert über das Land */
export const DayNight: React.FC<G & { east?: boolean }> = ({ t, b, east }) => {
  const id = useId(),
    x = east ? 330 - ease(t, 0, 1) * 330 : 640;
  return (
    <Dark b={b}>
      <svg
        viewBox="-730 -1060 1460 2596"
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <linearGradient
            id={id}
            gradientUnits="userSpaceOnUse"
            x1={x - 260}
            x2={x + 260}
            y1={0}
            y2={0}
          >
            <stop offset="0" stopColor="#ffcf8a" />
            <stop offset="0.5" stopColor={RED} />
            <stop offset="1" stopColor="#3a0408" />
          </linearGradient>
        </defs>
        <path
          d={map.russia}
          fill={`url(#${id})`}
          stroke="#ffd9d4"
          strokeWidth={2.4}
        />
        <g transform="translate(-430 -640)" opacity={east ? 0.35 : 1}>
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d="M0 -98V-134"
              stroke="#ffd27a"
              strokeWidth={15}
              strokeLinecap="round"
              transform={`rotate(${i * 30 + t * 40})`}
            />
          ))}
          <circle r={76 + b * 5} fill="#ffd27a" />
        </g>
        <g
          transform="translate(430 -640) rotate(-20)"
          opacity={east ? 1 : 0.35}
        >
          <path
            d="M30 -84A86 86 0 1 0 30 84A66 66 0 1 1 30 -84Z"
            fill="#f4eae6"
          />
        </g>
        {(
          [
            ["Kaliningrad", -620, "7:00"],
            ["Kamtschatka", 620, "17:00"],
          ] as const
        ).map(([n, tx, c], i) => (
          <text
            key={n}
            x={tx}
            y={-470}
            textAnchor={i ? "end" : "start"}
            fill="#fff"
            fontFamily={TEXT}
            fontWeight={800}
            fontSize={58}
          >
            {n}
            <tspan x={tx} dy={72} fontSize={86}>
              {c}
            </tspan>
          </text>
        ))}
      </svg>
      <Lines kind="stripes" t={t} color="#ff2a30" o={0.14} />
    </Dark>
  );
};
/** 130 Pfoten: jede steht für einen Leoparden */
export const Paws: React.FC<G> = ({ t }) => (
  <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
    {Array.from({ length: 130 }, (_, i) => {
      const s = ease(t, 0.05 + random(i) * 0.8, 0.25 + random(i) * 0.8);
      return (
        <g
          key={i}
          transform={`translate(${108 + (i % 13) * 72} ${330 + Math.floor(i / 13) * 62}) scale(${s * 0.62})`}
        >
          <ellipse cy={12} rx={21} ry={17} />
          {[-25, -9, 9, 25].map((x, j) => (
            <ellipse key={x} cx={x} cy={j % 3 ? -23 : -11} rx={8} ry={11} />
          ))}
        </g>
      );
    })}
  </svg>
);
export const Thermo: React.FC<G> = ({ t, b }) => {
  const v = -67.7 * ease(t, 0.15, 1.6),
    y = (c: number) => 330 + ((20 - c) / 95) * 540;
  return (
    <Dark b={b}>
      <Lines kind="stripes" t={t} color="#ff2a30" o={0.2} />
      <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
        <rect x={300} y={290} width={110} height={620} rx={55} fill="#f4eae6" />
        <circle cx={355} cy={920} r={88} fill="#f4eae6" />
        <circle cx={355} cy={920} r={64} fill={RED} />
        <rect
          x={330}
          y={y(v)}
          width={50}
          height={920 - y(v)}
          rx={20}
          fill={RED}
        />
        {[20, 0, -20, -40, -60].map((c) => (
          <g key={c}>
            <path d={`M425 ${y(c)}h44`} stroke="#fff" strokeWidth={7} />
            <text
              x={488}
              y={y(c) + 17}
              fill="#fff"
              fontFamily={TEXT}
              fontWeight={700}
              fontSize={50}
            >
              {c}°
            </text>
          </g>
        ))}
        <text
          x={830}
          y={640}
          textAnchor="middle"
          fill="#fff"
          fontFamily={HEAD}
          fontWeight={900}
          fontSize={190}
        >
          {Math.round(v)}°
        </text>
        {Array.from({ length: 6 }, (_, i) => (
          <path
            key={i}
            d="M0 0V-88M0 -56l-24 -22M0 -56l24 -22"
            stroke="#fff"
            strokeWidth={9}
            strokeLinecap="round"
            transform={`translate(830 415) rotate(${i * 60 + t * 25})`}
          />
        ))}
      </svg>
    </Dark>
  );
};
/** Tiefe des Baikalsees im Vergleich zum Eiffelturm (330 m) */
export const Depth: React.FC<G> = ({ t, b }) => {
  const k = ease(t, 0.3, 2.6),
    H = 560,
    d = 1642 * k,
    y = (m: number) => 370 + (m / 1642) * H;
  return (
    <Dark b={b}>
      <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
        <path d={`M0 370H1080V1020H0Z`} fill="#0a0102" />
        <path
          d="M70 370C200 560 330 700 430 900C500 960 590 960 650 890C760 700 890 560 1010 370Z"
          fill={RED}
          fillOpacity={0.5 + b * 0.1}
          stroke="#ffd9d4"
          strokeWidth={5}
        />
        {Array.from({ length: 6 }, (_, i) => (
          <path
            key={i}
            d={`M${120 + i * 60} ${400 + i * 78}Q540 ${385 + i * 78 + Math.sin(t * 3 + i) * 16} ${960 - i * 60} ${400 + i * 78}`}
            stroke="#ffb0a8"
            strokeOpacity={0.35}
            strokeWidth={3}
            fill="none"
          />
        ))}
        {Array.from({ length: 5 }, (_, i) => {
          const s = ease(t, 0.7 + i * 0.35, 1.1 + i * 0.35);
          return (
            <g
              key={i}
              transform={`translate(505 ${y(330 * (i + 1))})`}
              opacity={s}
            >
              <path
                d="M-34 0C-14 -30 -7 -70 0 -112C7 -70 14 -30 34 0H18C12 -16 -12 -16 -18 0ZM-20 -36H20M-11 -66H11"
                fill="#fff"
                stroke="#fff"
                strokeWidth={4}
              />
            </g>
          );
        })}
        <path
          d={`M600 370V${y(d)}`}
          stroke="#fff"
          strokeWidth={7}
          strokeDasharray="16 12"
        />
        <circle cx={600} cy={y(d)} r={17} fill="#fff" />
        <text
          x={632}
          y={Math.max(440, y(d) - 24)}
          fill="#fff"
          fontFamily={HEAD}
          fontWeight={900}
          fontSize={96}
        >
          {Math.round(d)} m
        </text>
        <text
          x={90}
          y={940}
          fill="#fff"
          fontFamily={TEXT}
          fontWeight={700}
          fontSize={44}
          opacity={ease(t, 2, 2.4)}
        >
          <tspan>So tief wie fast</tspan>
          <tspan x={90} dy={46}>
            5 Eiffeltürme
          </tspan>
        </text>
      </svg>
      <Lines kind="rings" t={t} color="#ff2a30" o={0.18} />
    </Dark>
  );
};
