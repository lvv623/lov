import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  random,
  staticFile,
  useCurrentFrame,
} from "remotion";
import words from "./words.json";

export const RED = "#e01020";
export const INK = "#070709";

/** Frame, in dem die Stimme das n-te Wort beginnt */
export const at = (n: number) => Math.round((words[n].startMs * 30) / 1000);
export const asset = (name: string) => staticFile(`heist/${name}`);

/** Fortschritt 0..1 ab Frame `start` über `len` Frames */
export const p = (f: number, start: number, len: number) =>
  interpolate(f, [start, start + len], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

/** Großer Text, der beim gesprochenen Wort einschlägt */
export const Slam: React.FC<{
  f: number;
  on: number;
  size: number;
  color?: string;
  children: React.ReactNode;
}> = ({ f, on, size, color = "white", children }) => {
  if (f < on)
    return <div style={{ fontSize: size, opacity: 0 }}>{children}</div>;
  const e = p(f, on, 7);
  const split = (1 - p(f, on, 12)) * 26;
  return (
    <div
      style={{
        fontSize: size,
        color,
        opacity: Math.min(1, e * 1.6),
        scale: String(1 + (1 - e) * 0.7),
        filter: e < 1 ? `blur(${(1 - e) * 14}px)` : undefined,
        textShadow:
          split > 0.5
            ? `${split}px 0 rgba(255,0,40,.7), ${-split}px 0 rgba(0,220,255,.6)`
            : "0 8px 40px rgba(0,0,0,.45)",
        transformOrigin: "left center",
      }}
    >
      {children}
    </div>
  );
};

/** Textblock innerhalb der Safe Zone */
export const Copy: React.FC<{
  children: React.ReactNode;
  top?: number;
}> = ({ children, top = 370 }) => (
  <div
    style={{
      position: "absolute",
      top,
      left: 65,
      right: 65,
      fontWeight: 900,
      lineHeight: 1.08,
      letterSpacing: "-0.045em",
      whiteSpace: "nowrap",
    }}
  >
    {children}
  </div>
);

/** Freigestelltes Bild: erst schwarze Silhouette, dann taucht das Foto auf */
export const Cutout: React.FC<{
  name: string;
  f: number;
  reveal: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ name, f, reveal, style, children }) => {
  const r = p(f, reveal, 20) * 130;
  const mask = `linear-gradient(100deg, black ${r - 30}%, transparent ${r}%)`;
  const img: React.CSSProperties = { width: "100%", display: "block" };
  return (
    <div style={{ position: "absolute", ...style }}>
      <Img src={asset(name)} style={{ ...img, filter: "brightness(0)" }} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
      >
        <Img src={asset(name)} style={{ ...img, filter: "contrast(1.15)" }} />
        {children}
      </div>
    </div>
  );
};

/** Schwebende Partikel: Staub, Schnee, Funken oder Glut */
export const Particles: React.FC<{
  f: number;
  n: number;
  seed: string;
  color?: string;
  up?: boolean;
  speed?: number;
  size?: number;
}> = ({ f, n, seed, color = "white", up, speed = 2, size = 6 }) => (
  <AbsoluteFill>
    {Array.from({ length: n }, (_, i) => {
      const r = (k: string) => random(`${seed}${i}${k}`);
      const d = (r("y") * 2000 + f * speed * (0.5 + r("v"))) % 2000;
      const s = size * (0.3 + r("s"));
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: r("x") * 1080 + Math.sin(f / 25 + i) * 30,
            top: up ? 1950 - d : d - 40,
            width: s,
            height: s,
            borderRadius: "50%",
            background: color,
            opacity: 0.15 + r("o") * 0.6,
          }}
        />
      );
    })}
  </AbsoluteFill>
);

/** Klappziffern, die nacheinander einrasten */
export const Flip: React.FC<{
  f: number;
  on: number;
  text: string;
  size: number;
  dark?: boolean;
}> = ({ f, on, text, size, dark }) => (
  <div style={{ display: "flex", gap: size * 0.07, letterSpacing: 0 }}>
    {text.split("").map((c, i) => {
      const done = on + 6 + i * 3;
      const digit = /\d/.test(c);
      const shown = digit && f < done ? Math.floor(random(`${i}${f}`) * 10) : c;
      return (
        <div
          key={i}
          style={{
            width: digit ? size * 0.78 : size * 0.28,
            textAlign: "center",
            fontSize: size,
            lineHeight: 1.25,
            borderRadius: 10,
            color: "white",
            opacity: f < on ? 0 : 1,
            background: digit
              ? `linear-gradient(${f < done || dark ? "#2b2b31" : RED} 49%, #0006 49%, #0006 51%, ${f < done || dark ? "#1c1c21" : "#b80c19"} 51%)`
              : undefined,
          }}
        >
          {shown}
        </div>
      );
    })}
  </div>
);

export const Stamp: React.FC<{
  f: number;
  on: number;
  children: React.ReactNode;
}> = ({ f, on, children }) =>
  f < on ? null : (
    <div
      style={{
        display: "inline-block",
        border: `12px solid ${RED}`,
        borderRadius: 14,
        padding: "18px 36px",
        color: RED,
        background: "white",
        fontSize: 92,
        rotate: "-7deg",
        scale: String(1 + (1 - p(f, on, 6)) * 2),
        opacity: p(f, on, 4),
      }}
    >
      {children}
    </div>
  );

/** Wackeln und Blitz bei jedem Einschlag, dazu Körnung und Vignette */
export const Camera: React.FC<{
  hits: number[];
  children: React.ReactNode;
}> = ({ hits, children }) => {
  const f = useCurrentFrame();
  const last = hits.filter((h) => h <= f).at(-1) ?? -100;
  const k = Math.max(0, 1 - (f - last) / 12);
  const x = (random(`x${f}`) - 0.5) * 60 * k;
  const y = (random(`y${f}`) - 0.5) * 60 * k;
  return (
    <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          translate: `${x}px ${y}px`,
          scale: String(1 + 0.05 * k),
          rotate: `${x / 40}deg`,
        }}
      >
        {children}
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          background: "white",
          opacity: Math.max(0, 0.55 - (f - last) * 0.14),
        }}
      />
      <Img
        src={asset("grain.png")}
        style={{
          position: "absolute",
          left: -random(`a${f}`) * 400,
          top: -random(`b${f}`) * 400,
          width: 1500,
          height: 2340,
          mixBlendMode: "overlay",
          opacity: 0.16,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 50% 42%, transparent 45%, rgba(0,0,0,.6))",
        }}
      />
    </AbsoluteFill>
  );
};
