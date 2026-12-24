// Titel-Animationen: wechseln von Einstellung zu Einstellung
import { random } from "remotion";
import { ease, HEAD, RED } from "../russland/graphics";

const STYLES = [
  "kinetic",
  "type",
  "glitch",
  "three",
  "shatter",
  "glow",
  "marker",
] as const;
const back = (k: number) =>
  1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);
const r = (k: string) => random(`tx${k}`);

export const Title: React.FC<{
  text: string;
  t: number;
  b: number;
  card: boolean;
  i: number;
}> = ({ text, t, b, card, i }) => {
  const kind = STYLES[i % STYLES.length],
    rows = text.split("\n");
  const size = Math.min(
    card ? 290 : rows.length > 1 ? 150 : 176,
    ...rows.map((q) => 940 / (q.length * 0.64)),
  );
  const h = size * 0.84 * rows.length,
    y = card ? 760 : 1165 - h / 2,
    fill = card ? "#060001" : "#fff";
  const total = text.length,
    step = Math.min(0.035, 0.4 / total);
  const glitch =
    kind === "glitch"
      ? Math.max(
          Math.exp(-t * 6),
          Math.exp(-Math.pow((t - 1.5) / 0.09, 2)),
          Math.exp(-Math.pow((t - 3.1) / 0.09, 2)),
        )
      : 0;
  const shown = kind === "type" ? Math.floor(t / step) + 1 : total;

  /** Eine Lage Buchstaben; die Kontur liegt als eigene Lage darunter, damit sie keine Nachbarn überdeckt */
  const layer = (
    style: React.CSSProperties,
    clip?: (c: number) => { path: string; dx: number; dy: number; rot: number },
  ) => {
    let c = -1;
    return (
      <div style={{ position: "absolute", inset: 0, ...style }}>
        {rows.map((row, ri) => (
          <div key={ri} style={{ height: size * 0.84 }}>
            {[...row].map((ch, ci) => {
              c++;
              const k = ease(t, c * step, c * step + 0.32),
                e = 1 - k,
                shard = clip?.(c),
                wave = Math.sin(t * 2.6 - c * 0.45) * 5;
              const tf =
                kind === "kinetic"
                  ? `translate(${(c % 2 ? 1 : -1) * e * 160}px,${(c % 3 ? -1 : 1) * e * 260 + wave}px) rotate(${e * (c % 2 ? 50 : -50)}deg) scale(${Math.max(0.01, back(k))})`
                  : kind === "three"
                    ? `perspective(700px) translateY(${wave * 0.6}px) rotateX(${e * -105}deg) rotateY(${Math.sin(t * 1.7 - c * 0.3) * 16}deg) translateZ(${e * 160}px)`
                    : shard
                      ? `translate(${shard.dx * e}px,${shard.dy * e}px) rotate(${shard.rot * e}deg)`
                      : kind === "glow"
                        ? `translateY(${e * 46 + wave}px) scale(${0.85 + k * 0.15})`
                        : `translateY(${wave * 0.5}px)`;
              const o =
                kind === "type" ? (c < shown ? 1 : 0) : Math.min(1, k * 3);
              return (
                <span
                  key={ci}
                  style={{
                    display: "inline-block",
                    whiteSpace: "pre",
                    transform: tf,
                    opacity: o,
                    clipPath: shard && e > 0.002 ? shard.path : undefined,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    );
  };
  const outline: React.CSSProperties = card
    ? {}
    : { color: "#0a0001", WebkitTextStroke: "16px #0a0001" };
  const deep = Array.from(
    { length: 6 },
    (_, k) =>
      `${(k + 1) * 1.6}px ${(k + 1) * 2.4}px 0 ${card ? "#8a0a10" : "#a3141a"}`,
  ).join(",");
  // Vier Scherben je Buchstabe
  const shards = [
    ["0 0,60% 0,38% 55%,0 40%"],
    ["60% 0,100% 0,100% 62%,38% 55%"],
    ["0 40%,38% 55%,52% 100%,0 100%"],
    ["38% 55%,100% 62%,100% 100%,52% 100%"],
  ];
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: y - h / 2,
        height: h,
        textAlign: "center",
        fontFamily: HEAD,
        fontWeight: 900,
        fontSize: size,
        lineHeight: 0.84,
        textTransform: "uppercase",
        color: fill,
        transform: `translateY(${Math.sin(t * 1.5 + i) * 5}px) rotate(${Math.sin(t * 1.1 + i) * 0.5}deg) scale(${(kind === "marker" ? 1.35 - 0.35 * ease(t, 0, 0.25) : 1) * (0.985 + b * 0.02 + Math.min(0.05, t * 0.012))})`,
      }}
    >
      {kind === "marker"
        ? rows.map((row, k) => {
            const w = Math.min(1000, row.length * size * 0.6 + 60),
              p = ease(t, 0.12 + k * 0.12, 0.5 + k * 0.12);
            return (
              <div
                key={k}
                style={{
                  position: "absolute",
                  left: 540 - w / 2,
                  top: k * size * 0.84 + size * 0.06,
                  width: w * p,
                  height: size * 0.76,
                  background: card ? "#f3e7d2" : RED,
                  transform: "skewX(-9deg) rotate(-1deg)",
                }}
              />
            );
          })
        : null}
      {kind === "shatter" && t < 0.75 ? (
        shards.map(([p], q) => (
          <div key={q}>
            {layer({}, (c) => ({
              path: `polygon(${p})`,
              dx: (r(`x${c}-${q}`) - 0.5) * 900,
              dy: (r(`y${c}-${q}`) - 0.5) * 900,
              rot: (r(`r${c}-${q}`) - 0.5) * 540,
            }))}
          </div>
        ))
      ) : (
        <>
          {layer({
            ...outline,
            textShadow:
              kind === "three"
                ? deep
                : kind === "glow"
                  ? `0 0 ${26 + b * 34}px ${card ? "#ffd9a0" : RED},0 0 ${70 + b * 50}px ${card ? "#ffd9a0" : RED}`
                  : undefined,
          })}
          {glitch > 0.03 ? (
            <>
              {layer({
                color: "#ff1f3a",
                transform: `translate(${-26 * glitch}px,${5 * glitch}px)`,
                mixBlendMode: "screen",
              })}
              {layer({
                color: "#19e3ff",
                transform: `translate(${26 * glitch}px,${-5 * glitch}px)`,
                mixBlendMode: card ? "normal" : "screen",
              })}
            </>
          ) : null}
          {glitch > 0.03
            ? [0, 1, 2, 3].map((q) => (
                <div key={q}>
                  {layer({
                    clipPath: `inset(${q * 25}% -200px ${75 - q * 25}% -200px)`,
                    transform: `translateX(${Math.sin(t * 61 + q * 2.4) * 70 * glitch}px)`,
                  })}
                </div>
              ))
            : layer({})}
          {kind === "type" && t < total * step + 0.9 ? (
            <div
              style={{
                position: "absolute",
                left: 540 + (rows.at(-1)!.length * size * 0.56) / 2 + 12,
                top: h - size * 0.76,
                width: 14,
                height: size * 0.66,
                background: card ? "#060001" : RED,
                opacity: 0.5 + 0.5 * Math.cos(t * 14),
              }}
            />
          ) : null}
        </>
      )}
    </div>
  );
};
