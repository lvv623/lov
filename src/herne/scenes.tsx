import { random } from "remotion";
import { ClayFigure, ClayObject3D, ClayReveal } from "../blackred/clay-props";
import { Block, Bone, Clay, lerp, Orb, type V } from "../blackred/world";

/** t = Sekunden seit Szenenbeginn, k = 0..1, b = Herzschlag, at(n) = Sekunde, in der Wort n beginnt */
export type P = {
  k: number;
  t: number;
  b: number;
  at: (word: number) => number;
};
export const ramp = (t: number, a: number, len: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / len));
  return x * x * (3 - 2 * x);
};
const SHADOW = "#1c0508";
const glow = (color: string, power = 2) => ({ color, glow: color, power });

const Trees: React.FC = () => (
  <>
    {Array.from({ length: 26 }, (_, i) => {
      const r = (n: string) => random(`tree${i}${n}`);
      const side = i % 2 ? 1 : -1;
      const x = side * (0.75 + r("x") * 2.6),
        z = -3.4 + r("z") * 3.4,
        h = 3.4 + r("h") * 1.6;
      return (
        <group
          key={i}
          position={[x, 0, z]}
          rotation={[0, r("a") * 6, (r("t") - 0.5) * 0.12]}
        >
          <Bone
            a={[0, 0, 0]}
            b={[0, h, 0]}
            r={0.12}
            r2={0.05}
            color="#141216"
          />
          {[0.4, 0.52, 0.66, 0.78].map((y, j) => (
            <Bone
              key={y}
              a={[0, h * y, 0]}
              b={[
                (j % 2 ? 1 : -1) * (0.6 - j * 0.08),
                h * y + 0.45,
                (r(`b${j}`) - 0.5) * 0.7,
              ]}
              r={0.045}
              r2={0.012}
              color="#141216"
            />
          ))}
        </group>
      );
    })}
  </>
);

/** 1878: Magd mit Laterne im Wald, hinter ihr ein Schatten */
export const Forest: React.FC<P> = ({ t, k }) => (
  <>
    <Trees />
    <group position={[-0.15, 0, 0.2 + k * 0.4]}>
      <ClayFigure pose="walking" turn={0.25} breathe={t} />
      <Bone
        a={[0.2, 0.8, 0.36]}
        b={[0.24, 0.62, 0.38]}
        r={0.008}
        color="#888"
      />
      <Block
        s={[0.13, 0.2, 0.13]}
        p={[0.24, 0.5, 0.38]}
        {...glow("#ff9a3a", 0.9 + Math.sin(t * 13) * 0.2)}
      />
      <pointLight
        position={[0.3, 0.6, 0.65]}
        color="#ffa040"
        intensity={1.7 + Math.sin(t * 13) * 0.3}
      />
    </group>
    <ClayFigure
      pose="reaching"
      p={[0.62, 0, -2 + k * 1.1]}
      turn={-0.35}
      s={1.18}
      color={SHADOW}
    />
  </>
);

/** 1882: Einer in Ketten, hinter ihm geht der Nächste */
export const Chained: React.FC<P> = ({ t, at }) => {
  const next = ramp(t, at(6), 2.6);
  return (
    <>
      <ClayFigure pose="kneeling" p={[-0.25, 0, 0.35]} turn={0.3} breathe={t} />
      <ClayObject3D kind="chain" p={[-0.16, 0.86, 0.8]} s={0.42} />
      {[-1, 1].map((s) => (
        <Bone
          key={s}
          a={[-0.25 + s * 0.2, 0.88, 0.75]}
          b={[-0.25 + s * 0.8, 0.02, 0.1]}
          r={0.02}
          color="#77777d"
        />
      ))}
      <ClayFigure
        pose="walking"
        p={[1.7 - next * 1.1, 0, -1.3 + next * 0.3]}
        turn={-0.9}
        s={1.25}
        color={SHADOW}
        breathe={t}
      />
      <pointLight
        position={[0.8, 1.6, -2.4]}
        color="#ff1020"
        intensity={30 * next}
      />
    </>
  );
};

/** 1921: Förderturm, Bergmann mit Lampe, Explosion */
export const Mine: React.FC<P> = ({ t, at }) => {
  const boom = Math.max(0, t - at(4));
  const flash = t > at(4) ? Math.exp(-boom * 1.6) : 0;
  const steel = { color: "#2b2b31", rough: 0.4 };
  return (
    <>
      <group position={[0.35, 0, -1.6]}>
        {[-1, 1].map((x) =>
          [-1, 1].map((z) => (
            <Bone
              key={`${x}${z}`}
              a={[x * 0.75, 0, z * 0.45]}
              b={[x * 0.24, 3, z * 0.2]}
              r={0.055}
              {...steel}
            />
          )),
        )}
        {[0.6, 1.3, 2, 2.6].map((y) => {
          const w = 0.75 - (y / 3) * 0.51;
          return (
            <group key={y}>
              <Bone a={[-w, y, 0.35]} b={[w, y, 0.35]} r={0.03} {...steel} />
              <Bone
                a={[-w, y, 0.35]}
                b={[w * 0.8, y + 0.5, 0.3]}
                r={0.022}
                {...steel}
              />
            </group>
          );
        })}
        {[-0.27, 0.27].map((x) => (
          <group key={x} position={[x, 3.25, 0]} rotation={[0, 0.5, t * 2]}>
            <mesh>
              <torusGeometry args={[0.36, 0.035, 10, 40]} />
              <Clay {...steel} />
            </mesh>
            {[0, 1, 2].map((i) => (
              <Bone
                key={i}
                a={[Math.cos(i * 1.05) * 0.36, Math.sin(i * 1.05) * 0.36, 0]}
                b={[-Math.cos(i * 1.05) * 0.36, -Math.sin(i * 1.05) * 0.36, 0]}
                r={0.016}
                {...steel}
              />
            ))}
          </group>
        ))}
      </group>
      <group position={[-0.55, 0, 0.3]}>
        <ClayFigure
          pose={t > at(4) ? "standing" : "holding"}
          turn={0.3}
          breathe={t}
        />
        <mesh position={[0, 1.76, 0]} castShadow>
          <sphereGeometry
            args={[0.3, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]}
          />
          <Clay color="#3a3a40" rough={0.5} />
        </mesh>
        <Orb p={[0.1, 1.86, 0.3]} r={0.05} {...glow("#ffd890", 3)} />
      </group>
      <pointLight
        position={[0.4, 0.5, -0.9]}
        color="#ff7a20"
        intensity={flash * 260}
      />
      {Array.from({ length: 60 }, (_, i) => {
        const r = (n: string) => random(`x${i}${n}`),
          a = r("a") * 6.28,
          v = 0.8 + r("v") * 2.4;
        const y = 0.2 + (1.5 + r("y") * 3) * boom - 2.2 * boom * boom;
        return boom > 0 && y > 0 ? (
          <Block
            key={i}
            s={[0.06 + r("s") * 0.1, 0.06, 0.08]}
            p={[
              0.35 + Math.cos(a) * v * boom,
              y,
              -1.2 + Math.sin(a) * v * boom * 0.6,
            ]}
            r={[boom * 5, i, boom * 4]}
            {...(i % 3
              ? { color: "#101013" }
              : glow("#ff5a18", 3 * Math.exp(-boom)))}
          />
        ) : null;
      })}
      {Array.from({ length: 16 }, (_, i) => {
        const x = Math.min(1, boom / (1 + i * 0.05)),
          a = i * 2.4;
        return boom > 0 && boom < 2.6 ? (
          <Orb
            key={i}
            p={[
              0.35 + Math.cos(a) * x * 0.9,
              0.3 + x * (0.6 + (i % 5) * 0.35),
              -1.3 + Math.sin(a) * 0.4,
            ]}
            r={0.12 + x * 0.4}
            extra={Math.min(0.95, boom / 2.6)}
            {...glow(i % 2 ? "#ff6a18" : "#c01808", 1.4)}
          />
        ) : null;
      })}
    </>
  );
};

/** Tankstelle: der "Ölkönig" mit Krone und Geldkoffer */
export const Oil: React.FC<P> = ({ t, at }) => {
  const run = ramp(t, at(5), 1.4),
    gone = ramp(t, at(7), 1.6);
  return (
    <>
      <group position={[0.62, 0, -0.25]} rotation={[0, -0.35, 0]}>
        <Block
          s={[0.72, 1.5, 0.42]}
          p={[0, 0.78, 0]}
          color="#b3101d"
          rough={0.35}
        />
        <Block s={[0.56, 0.42, 0.03]} p={[0, 1.17, 0.215]} color="#e9e4da" />
        <Block s={[0.8, 0.1, 0.5]} p={[0, 0.05, 0]} color="#2a2a30" />
        <mesh position={[0, 1.78, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.27, 0.27, 0.12, 36]} />
          <Clay {...glow("#ffd9a0", 0.7)} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <Block
            key={i}
            s={[
              0.09,
              0.15 + 0.05 * Math.sin(Math.floor(t * 12 + i * 3) * 2),
              0.02,
            ]}
            p={[-0.17 + i * 0.115, 1.17, 0.235]}
            color="#161618"
          />
        ))}
        <Bone
          a={[0.4, 0.7, 0.05]}
          b={[0.5, 0.25, 0.12]}
          r={0.028}
          color="#17171a"
        />
        <Bone
          a={[0.5, 0.25, 0.12]}
          b={[0.44, 1.12, 0.08]}
          r={0.028}
          color="#17171a"
        />
      </group>
      <group
        position={[
          -0.5 - gone * 1.1,
          Math.abs(Math.sin(t * 9)) * 0.05 * run,
          0.3 + run * 0.2,
        ]}
        rotation={[0, 0.35 - run * 1.6, 0]}
      >
        <ClayFigure pose="holding" to="walking" progress={run} breathe={t} />
        <group position={[0, 1.88, 0.02 + run * 0.1]}>
          <mesh>
            <cylinderGeometry args={[0.2, 0.18, 0.1, 28, 1, true]} />
            <Clay color="#e2a92c" rough={0.25} glow="#6a4200" />
          </mesh>
          {Array.from({ length: 7 }, (_, i) => (
            <mesh
              key={i}
              position={[
                Math.cos(i * 0.9) * 0.19,
                0.11,
                Math.sin(i * 0.9) * 0.19,
              ]}
            >
              <coneGeometry args={[0.055, 0.15, 10]} />
              <Clay color="#e2a92c" rough={0.25} glow="#6a4200" />
            </mesh>
          ))}
        </group>
        <group position={lerp([0, 1.05, 0.55], [0.27, 0.6, 0.36], run)}>
          <Block
            s={[0.12 + 0.3 * (1 - run), 0.28, 0.12 + 0.3 * run]}
            color="#3a2a20"
          />
          <Block s={[0.05, 0.05, 0.05]} p={[0, 0.16, 0]} color="#c8963c" />
        </group>
      </group>
      {Array.from({ length: 34 }, (_, i) => {
        const r = (n: string) => random(`n${i}${n}`),
          y = 3.4 - ((t * (0.5 + r("v") * 0.5) + r("y") * 3.4) % 3.4);
        return (
          <Block
            key={i}
            s={[0.2, 0.1, 0.004]}
            p={[
              (r("x") - 0.5) * 3 + Math.sin(t * 2 + i) * 0.1,
              y,
              -0.9 + r("z") * 1.8,
            ]}
            r={[t * 2 + i, t + i * 2, 0.4]}
            color={i % 2 ? "#8fae93" : "#b9a58a"}
          />
        );
      })}
    </>
  );
};

/** Alter Röhrenfernseher mit Fahndungsbild, danach Gitter */
export const Tv: React.FC<P> = ({ t, b, at }) => {
  const bars = ramp(t, at(8), 0.5);
  return (
    <>
      <group position={[0, 0.75, 0]}>
        <Block s={[1.75, 1.3, 0.8]} color="#4a2c1c" rough={0.45} />
        <Block s={[1.32, 1.06, 0.06]} p={[-0.14, 0, 0.4]} color="#101014" />
        <Block
          s={[1.22, 0.96, 0.03]}
          p={[-0.14, 0, 0.43]}
          {...glow("#39506a", 0.55 + random(`tv${Math.floor(t * 24)}`) * 0.25)}
        />
        <group position={[-0.14, -1.04, 0.5]} scale={[0.82, 0.82, 0.12]}>
          <ClayFigure color="#0c0c10" />
        </group>
        <Block s={[1.4, 0.5, 0.3]} p={[-0.14, -0.77, 0.42]} color="#4a2c1c" />
        {[0.35, 0.12].map((y) => (
          <mesh
            key={y}
            position={[0.7, y, 0.42]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.075, 0.075, 0.08, 24]} />
            <Clay color="#c8b48a" />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <Bone
            key={s}
            a={[0, 0.65, 0]}
            b={[s * 0.5, 1.5, -0.1]}
            r={0.014}
            color="#aaa"
          />
        ))}
        {[-0.62, -0.38, -0.14, 0.1, 0.34].map((x, i) => {
          const y = Math.max(0, 1 - ramp(t, at(8) + i * 0.06, 0.3)) * 2.4;
          return bars > 0 ? (
            <Bone
              key={x}
              a={[x, -0.52 + y, 0.62]}
              b={[x, 0.52 + y, 0.62]}
              r={0.03}
              color="#85858c"
              rough={0.25}
            />
          ) : null;
        })}
      </group>
      <pointLight
        position={[-0.1, 0.8, 1.3]}
        color="#7fb0e8"
        intensity={3 + b * 3}
      />
    </>
  );
};

/** 2001: Wohncontainer, Licht aus der Tür, zwei Schatten */
export const Container: React.FC<P> = ({ t, k, at }) => {
  const come = ramp(t, at(8), 2);
  const wall = { color: "#7a1019", rough: 0.5 };
  return (
    <>
      <group position={[0, 0, -1.1]}>
        <Block s={[2.7, 1.65, 1.1]} p={[0, 0.88, 0]} {...wall} />
        {Array.from({ length: 19 }, (_, i) => (
          <Block
            key={i}
            s={[0.06, 1.55, 0.05]}
            p={[-1.26 + i * 0.14, 0.88, 0.56]}
            {...wall}
          />
        ))}
        <Block s={[2.8, 0.09, 1.2]} p={[0, 1.74, 0]} color="#3a3a40" />
        <Block
          s={[0.62, 1.3, 0.06]}
          p={[-0.45, 0.74, 0.6]}
          {...glow(
            "#ffc070",
            0.9 + (random(`l${Math.floor(t * 9)}`) > 0.86 ? -0.7 : 0),
          )}
        />
        <Block
          s={[0.6, 0.45, 0.06]}
          p={[0.7, 1.05, 0.6]}
          {...glow("#ffc070", 0.5)}
        />
        <Block s={[0.03, 0.45, 0.08]} p={[0.7, 1.05, 0.61]} color="#222" />
        <Block
          s={[0.58, 1.3, 0.04]}
          p={[-0.95, 0.74, 0.82]}
          r={[0, 0.9, 0]}
          color="#55555c"
        />
      </group>
      <pointLight position={[-0.45, 0.8, 0.1]} color="#ffb060" intensity={7} />
      <ClayFigure
        pose="standing"
        to="walking"
        progress={come}
        p={[1.2 - come * 1.0, 0, 0.55]}
        turn={-2.4 + k * 0.2}
        s={1.02}
        color={SHADOW}
        breathe={t}
      />
      <ClayFigure
        pose="walking"
        to="standing"
        progress={come}
        p={[1.75 - come * 0.98, 0, 0.1]}
        turn={-2.1}
        s={1.1}
        color="#121216"
        breathe={t + 1}
      />
    </>
  );
};

/** 2017: leere Schaukel, danach der Rechner im Dunkeln */
export const Swing: React.FC<P> = ({ t }) => {
  const a = Math.sin(t * 1.9) * 0.3;
  const bar = { color: "#8a8a92", rough: 0.4 };
  return (
    <>
      {[-1, 1].map((x) =>
        [-1, 1].map((z) => (
          <Bone
            key={`${x}${z}`}
            a={[x * 1.05, 0, z * 0.6 - 0.3]}
            b={[x * 0.85, 2.05, -0.3]}
            r={0.04}
            {...bar}
          />
        )),
      )}
      <Bone a={[-0.85, 2.05, -0.3]} b={[0.85, 2.05, -0.3]} r={0.045} {...bar} />
      <group position={[0, 2.05, -0.3]} rotation={[a, 0, 0]}>
        {[-1, 1].map((x) => (
          <Bone
            key={x}
            a={[x * 0.27, 0, 0]}
            b={[x * 0.27, -1.5, 0]}
            r={0.012}
            color="#cfcfd6"
          />
        ))}
        <Block s={[0.66, 0.06, 0.26]} p={[0, -1.52, 0]} color="#b91823" />
      </group>
    </>
  );
};
export const Computer: React.FC<P> = ({ t, b }) => (
  <>
    <Block s={[2.3, 0.07, 0.95]} p={[0, 0.74, -0.35]} color="#26262b" />
    <Block
      s={[1.5, 0.92, 0.06]}
      p={[0, 1.42, -0.55]}
      color="#0d0d10"
      rough={0.25}
    />
    <Bone a={[0, 0.78, -0.58]} b={[0, 1, -0.58]} r={0.05} color="#0d0d10" />
    <Block s={[1.4, 0.82, 0.02]} p={[0, 1.42, -0.51]} {...glow("#3a0a10", 1)} />
    {Array.from({ length: 6 }, (_, i) => (
      <group
        key={i}
        position={[
          -0.45 + (i % 3) * 0.45,
          1.6 - Math.floor(i / 3) * 0.37,
          -0.49,
        ]}
      >
        {Array.from({ length: 12 }, (__, j) => (
          <Block
            key={j}
            s={[0.094, 0.094, 0.01]}
            p={[-0.14 + (j % 4) * 0.094, 0.1 - Math.floor(j / 4) * 0.094, 0]}
            {...glow(
              ["#7a1c26", "#ff2a3a", "#5a5a66", "#a4a4b0"][
                Math.floor(random(`p${i}${j}${Math.floor(t * 5 + i)}`) * 4)
              ],
              0.6,
            )}
          />
        ))}
      </group>
    ))}
    <Block s={[0.75, 0.03, 0.24]} p={[0, 0.79, -0.08]} color="#0d0d10" />
    <ClayObject3D kind="stool" p={[0, 0, 0.62]} />
    <ClayFigure
      pose="sad"
      p={[0, 0, 0.6]}
      turn={Math.PI}
      color="#121216"
      breathe={t}
    />
    <pointLight
      position={[0, 1.45, -0.1]}
      color="#ff3a48"
      intensity={3 + b * 3}
    />
  </>
);

/** Imbiss: "Ich bin der Gesuchte", Hände hoch im Blaulicht */
export const Snack: React.FC<P> = ({ t, at }) => {
  const up = ramp(t, at(14), 0.5),
    blue = ramp(t, at(12), 0.8);
  const l = Math.sin(t * 11) > 0;
  return (
    <>
      <group position={[0, 0, -1.2]}>
        <Block s={[2.5, 0.95, 0.5]} p={[0, 0.48, 0]} color="#d8d4cc" />
        <Block s={[2.6, 0.07, 0.62]} p={[0, 0.98, 0]} color="#8f1720" />
        {Array.from({ length: 9 }, (_, i) => (
          <Block
            key={i}
            s={[0.29, 0.05, 0.75]}
            p={[-1.16 + i * 0.29, 2.32, 0.2]}
            r={[0.45, 0, 0]}
            color={i % 2 ? "#e9e4da" : "#b91823"}
          />
        ))}
        {[-1, 1].map((x) => (
          <Bone
            key={x}
            a={[x * 1.22, 0, 0.25]}
            b={[x * 1.22, 2.35, 0]}
            r={0.04}
            color="#8a8a92"
          />
        ))}
        <ClayFigure
          p={[0.75, 0, -0.55]}
          pose="standing"
          to="handsup"
          progress={ramp(t, at(15), 0.4) * 0.6}
          breathe={t}
        />
      </group>
      <ClayFigure
        pose="walking"
        to="handsup"
        progress={up}
        p={[-0.2, 0, -0.3 + ramp(t, at(7), 1.6) * 0.65]}
        turn={-0.15}
        color="#34343b"
        breathe={t}
      />
      <pointLight
        position={[-1.8, 1.7, 1]}
        color="#2060ff"
        intensity={blue * (l ? 60 : 4)}
      />
      <pointLight
        position={[1.8, 1.7, 1]}
        color="#2060ff"
        intensity={blue * (l ? 4 : 60)}
      />
    </>
  );
};

/** Urteil: Richterhammer und Zelle */
export const Court: React.FC<P> = ({ t, at }) => {
  const hit = at(8),
    d = t - hit;
  const a =
    d < 0
      ? 0.9 - ramp(t, hit - 0.16, 0.16) * 0.9
      : 0.12 * Math.abs(Math.sin(d * 12)) * Math.exp(-d * 4);
  const wood = { color: "#7a3d1e", rough: 0.35 };
  return (
    <>
      <ClayFigure pose="sad" p={[0, 0, -0.9]} color="#34343b" breathe={t} />
      <ClayObject3D kind="stool" p={[0, 0, -0.95]} />
      {Array.from({ length: 9 }, (_, i) => {
        const y = (1 - ramp(t, at(6) + i * 0.05, 0.35)) * 3.4;
        return (
          <Bone
            key={i}
            a={[-1.05 + i * 0.262, y, -0.2]}
            b={[-1.05 + i * 0.262, 2.1 + y, -0.2]}
            r={0.032}
            color="#8a8a92"
            rough={0.25}
          />
        );
      })}
      <group position={[0.1, 0.12, 0.95]} scale={0.9}>
        <mesh castShadow>
          <cylinderGeometry args={[0.34, 0.38, 0.13, 40]} />
          <Clay {...wood} />
        </mesh>
        <group position={[0.95, 0.24, 0]} rotation={[0, 0, -a]}>
          <Bone a={[0, 0, 0]} b={[-0.85, 0, 0]} r={0.04} {...wood} />
          <mesh position={[-0.95, 0, 0]} castShadow>
            <cylinderGeometry args={[0.17, 0.17, 0.46, 32]} />
            <Clay {...wood} />
          </mesh>
          {[-0.17, 0.17].map((y) => (
            <mesh key={y} position={[-0.95, y, 0]}>
              <cylinderGeometry args={[0.18, 0.18, 0.05, 32]} />
              <Clay color="#d0a040" rough={0.25} />
            </mesh>
          ))}
        </group>
      </group>
    </>
  );
};

/** Schluss: Riesenrad und feiernde Figuren */
export const Fair: React.FC<P> = ({ t, b }) => {
  const c: V = [0, 2, -1.7],
    R = 1.45;
  return (
    <>
      {[-1, 1].map((x) => (
        <Bone key={x} a={[x * 0.85, 0, -1.7]} b={c} r={0.06} color="#8a8a92" />
      ))}
      {[0.98, 1].map((s) => (
        <mesh key={s} position={[c[0], c[1], c[2] + (s - 0.99) * 12]}>
          <torusGeometry args={[R, 0.03, 10, 90]} />
          <Clay {...glow("#ff2a3a", 1.1 + b)} />
        </mesh>
      ))}
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * 6.283 + t * 0.35,
          q: V = [c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R, c[2]];
        return (
          <group key={i}>
            <Bone a={c} b={q} r={0.012} color="#c8c8d0" />
            <Orb
              p={[q[0], q[1], q[2] + 0.18]}
              r={0.045}
              {...glow(i % 2 ? "#ffd080" : "#ffffff", 2.4)}
            />
            <Block
              s={[0.27, 0.2, 0.24]}
              p={[q[0], q[1] - 0.18, q[2]]}
              color={i % 2 ? "#b91823" : "#dddfe0"}
            />
          </group>
        );
      })}
      {[-0.85, 0, 0.85].map((x, i) => (
        <group
          key={x}
          position={[
            x,
            Math.abs(Math.sin(t * 3.2 + i)) * 0.09,
            i === 1 ? 0.5 : 0.1,
          ]}
        >
          <ClayFigure
            pose="standing"
            to="handsup"
            progress={0.7 + 0.3 * Math.sin(t * 3.2 + i)}
            turn={-x * 0.3}
            breathe={t}
          />
        </group>
      ))}
      <ClayReveal progress={ramp(t, 0.4, 1)}>
        <ClayObject3D kind="heart" p={[0, 2, -1.45]} s={0.62} beat={b} />
      </ClayReveal>
      <pointLight position={[0, 2, 0.6]} color="#ff9a60" intensity={3} />
    </>
  );
};
