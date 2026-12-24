import { useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import { ClayFigure } from "../blackred/clay-props";
import {
  Bear,
  Leopard,
  Mammoth,
  PolarBear,
  Salmon,
  Seal,
  Tiger,
} from "./animals";
import { Ball, Loft, type Ring, type V } from "./loft";
import { Model } from "./models";

/** t = Sekunden seit Beginn der Einstellung, b = Beat 0..1 */
export type P = { t: number; b: number };
const mat = (color: string, glow = 0, rough = 0.85) => (
  <meshStandardMaterial
    color={color}
    emissive={color}
    emissiveIntensity={glow}
    roughness={rough}
    side={THREE.DoubleSide}
  />
);
const Box: React.FC<{ s: V; p?: V; r?: V; c?: string; g?: number }> = ({
  s,
  p,
  r,
  c = "#888",
  g,
}) => (
  <mesh position={p} rotation={r} castShadow receiveShadow>
    <boxGeometry args={s} />
    {mat(c, g)}
  </mesh>
);
const Cone: React.FC<{
  p?: V;
  r: number;
  h: number;
  c?: string;
  n?: number;
  top?: number;
}> = ({ p, r, h, c = "#444", n = 9, top = 0 }) => (
  <mesh position={p} castShadow receiveShadow>
    <cylinderGeometry args={[top, r, h, n]} />
    {mat(c)}
  </mesh>
);
const Rod: React.FC<{ a: V; b: V; r: number; c?: string }> = ({
  a,
  b,
  r,
  c = "#555",
}) => {
  const A = new THREE.Vector3(...a),
    d = new THREE.Vector3(...b).sub(A),
    l = d.length();
  return (
    <mesh
      position={A.clone().addScaledVector(d, 0.5)}
      quaternion={new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        d.normalize(),
      )}
      castShadow
    >
      <cylinderGeometry args={[r, r, l, 10]} />
      {mat(c)}
    </mesh>
  );
};

/** Verschneiter Boden mit weichen Hügeln, läuft mit `move` nach hinten weg */
const Snow: React.FC<{ move?: number; c?: string; rough?: number }> = ({
  move = 0,
  c = "#cfcfd4",
  rough = 0.12,
}) => {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(60, 60, 90, 90);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++)
      a.setZ(
        i,
        (Math.sin(a.getX(i) * 0.9) * Math.cos((a.getY(i) * Math.PI) / 5) +
          Math.sin(a.getX(i) * 2.3) * 0.4) *
          rough,
      );
    g.computeVertexNormals();
    return g;
  }, [rough]);
  return (
    <mesh
      geometry={geo}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, -rough * 0.9, -(move % 10)]}
      receiveShadow
    >
      {mat(c, 0, 1)}
    </mesh>
  );
};
const Pine: React.FC<{ p: V; s: number }> = ({ p, s }) => (
  <group position={p} scale={s}>
    <Cone p={[0, 0.3, 0]} r={0.1} top={0.08} h={0.6} c="#1c1310" />
    {[0, 1, 2, 3].map((i) => (
      <group key={i}>
        <Cone
          p={[0, 0.85 + i * 0.55, 0]}
          r={0.85 - i * 0.18}
          h={0.95}
          c="#1b1b1e"
          n={11}
        />
        <Cone
          p={[0, 1.0 + i * 0.55, 0]}
          r={0.6 - i * 0.13}
          h={0.68}
          c="#8d8d95"
          n={11}
        />
      </group>
    ))}
  </group>
);
/** Wald links und rechts, zieht bei Bewegung vorbei (Laufrichtung +z) */
const Forest: React.FC<{ move?: number; n?: number; gap?: number }> = ({
  move = 0,
  n = 34,
  gap = 2.4,
}) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const r = (k: string) => random(`p${i}${k}`),
        L = 26;
      const z = ((((r("z") * L - move) % L) + L) % L) - L / 2;
      return (
        <Pine key={i} p={[-gap - r("x") * 9, 0, z]} s={1 + r("s") * 0.9} />
      );
    })}
  </>
);
const Mountains: React.FC<{ x?: number; c?: string }> = ({
  x = -20,
  c = "#3a3034",
}) => (
  <>
    {Array.from({ length: 9 }, (_, i) => {
      const h = 2.4 + random(`m${i}`) * 3;
      return (
        <group key={i} position={[x - random(`mx${i}`) * 5, 0, (i - 4) * 4]}>
          <Cone p={[0, h / 2, 0]} r={h * 0.95} h={h} c={c} n={7} />
          <Cone
            p={[0, h * 0.83, 0]}
            r={h * 0.335}
            h={h * 0.345}
            c="#c9c9d0"
            n={7}
          />
        </group>
      );
    })}
  </>
);

/* Bewegte Tiere: Modell bleibt in der Mitte, die Welt zieht vorbei */
export const BearRun: React.FC<P> = ({ t }) => (
  <>
    <Snow move={t * 5} />
    <Forest move={t * 5} />
    <Bear c={t * 1.75} run />
  </>
);
export const BearWalk: React.FC<P> = ({ t }) => (
  <>
    <Snow move={t * 0.9} />
    <Forest move={t * 0.9} />
    <Bear c={t * 0.8} low={0.05} />
  </>
);
export const TigerWalk: React.FC<P> = ({ t }) => (
  <>
    <Snow move={t} />
    <Forest move={t} n={40} gap={1.8} />
    <Tiger c={t * 0.85} low={0.12} />
  </>
);
export const LeopardWalk: React.FC<P> = ({ t }) => (
  <>
    <Snow move={t} c="#6d6468" rough={0.25} />
    <Mountains />
    <Forest move={t} n={16} gap={3} />
    <Leopard c={t * 0.9} low={0.1} />
  </>
);
export const Wolves: React.FC<P> = ({ t }) => (
  <>
    <Snow move={t * 6} />
    <Forest move={t * 6} n={26} gap={5} />
    {[
      [0.8, 1.5],
      [-0.5, 0.5],
      [0.95, -0.7],
      [-0.9, -1.6],
      [0.3, -2.7],
    ].map(([x, z], i) => (
      <group key={i} position={[x, 0, z + Math.sin(t * 1.3 + i * 2) * 0.25]}>
        <Model name="Wolf" clip="Gallop" t={t * 1.05 + i * 0.23} h={1.15} />
      </group>
    ))}
  </>
);
export const HuskyWalk: React.FC<P> = ({ t }) => (
  <>
    <Snow move={t * 0.9} />
    <Mountains />
    <Model name="Husky" clip="Walk" t={t} h={1.35} />
  </>
);

const Fur: React.FC<{
  turn?: number;
  p?: V;
  pose?: "standing" | "walking" | "holding";
  t: number;
  coat?: string;
}> = ({ p, turn, pose = "walking", t, coat = "#5a4034" }) => (
  <group position={p} rotation={[0, turn ?? 0, 0]}>
    <ClayFigure pose={pose} breathe={t} color="#d8c4b4" />
    <Cone p={[0, 0.94, 0.02]} r={0.42} top={0.2} h={0.85} c={coat} n={24} />
    <mesh position={[0, 1.68, -0.02]} rotation={[-0.6, 0, 0]}>
      <sphereGeometry args={[0.33, 26, 18, 0, Math.PI * 2, 0, 1.75]} />
      {mat(coat)}
    </mesh>
    <mesh position={[0, 1.64, 0.13]}>
      <torusGeometry args={[0.27, 0.065, 12, 30]} />
      {mat("#e8e0d8")}
    </mesh>
  </group>
);
export const Sled: React.FC<P> = ({ t }) => (
  <>
    <Snow move={t * 5} />
    <Mountains />
    {[
      [0.35, 2.5],
      [-0.35, 2.3],
      [0.35, 1],
      [-0.35, 0.8],
    ].map(([x, z], i) => (
      <group key={i} position={[x, 0, z]}>
        <Model name="Husky" clip="Gallop" t={t * 1.05 + i * 0.17} h={0.95} />
      </group>
    ))}
    <Rod a={[0, 0.5, 3]} b={[0, 0.4, -1]} r={0.02} c="#222" />
    <group position={[0, Math.sin(t * 13) * 0.02, -1.7]}>
      {[-0.34, 0.34].map((x) => (
        <group key={x}>
          <Rod a={[x, 0.06, -1.1]} b={[x, 0.06, 0.75]} r={0.035} c="#8a5a34" />
          <Rod a={[x, 0.06, 0.75]} b={[x, 0.4, 1.05]} r={0.035} c="#8a5a34" />
          <Rod a={[x, 0.06, -0.8]} b={[x, 1.05, -0.95]} r={0.03} c="#8a5a34" />
        </group>
      ))}
      <Box s={[0.76, 0.06, 1.5]} p={[0, 0.34, 0]} c="#8a5a34" />
      <Box s={[0.6, 0.36, 0.8]} p={[0, 0.55, 0.15]} c="#a33" />
      <Rod
        a={[-0.34, 1.05, -0.95]}
        b={[0.34, 1.05, -0.95]}
        r={0.03}
        c="#8a5a34"
      />
      <Fur p={[0, 0.1, -1.3]} pose="holding" t={t} />
    </group>
  </>
);
export const Reindeer: React.FC<P> = ({ t }) => (
  <>
    <Snow move={t * 1.1} />
    <Mountains x={-26} />
    {[
      [-0.9, 1.7],
      [-1.7, 0.2],
      [0.05, -0.6],
      [-2.6, 1.6],
      [-1.2, -1.8],
      [-3.2, -0.6],
      [-2.4, -2.9],
    ].map(([x, z], i) => (
      <group key={i} position={[x, 0, z]}>
        <Model
          name="Stag"
          clip="Walk"
          t={t * 1.05 + i * 0.31}
          h={1.75 - (i % 3) * 0.12}
        />
      </group>
    ))}
    <group position={[0.95, 0, 1 + Math.sin(t) * 0.1]}>
      <Fur t={t} />
      <Rod a={[0.3, 0.1, 0.35]} b={[0.32, 2.1, 0.2]} r={0.022} c="#a8845c" />
    </group>
  </>
);
const Chum: React.FC<{ p: V; s?: number }> = ({ p, s = 1 }) => (
  <group position={p} scale={s}>
    <Cone p={[0, 1.25, 0]} r={1.4} top={0.13} h={2.5} c="#8c7462" n={22} />
    {Array.from({ length: 9 }, (_, i) => {
      const a = i * 0.7;
      return (
        <Rod
          key={i}
          a={[Math.cos(a) * 0.12, 2.35, Math.sin(a) * 0.12]}
          b={[-Math.cos(a) * 0.35, 3.05, -Math.sin(a) * 0.35]}
          r={0.025}
          c="#6b4a30"
        />
      );
    })}
    <mesh position={[0, 0.62, 1.1]} rotation={[-0.45, 0, 0]}>
      <coneGeometry args={[0.42, 1.25, 3]} />
      {mat("#ffb060", 1)}
    </mesh>
  </group>
);
export const Camp: React.FC<P> = ({ t, b }) => (
  <>
    <Snow />
    <Mountains x={-24} />
    <Chum p={[-1.6, 0, 0.8]} />
    <Chum p={[-3.6, 0, -2.6]} s={0.95} />
    <Chum p={[-5, 0, 3]} s={0.9} />
    {Array.from({ length: 9 }, (_, i) => {
      const x = (t * 0.35 + i / 9) % 1;
      return (
        <mesh key={i} position={[-1.6 + x * 0.9, 3 + x * 2.6, 0.8]}>
          <sphereGeometry args={[0.12 + x * 0.4, 12, 10]} />
          <meshStandardMaterial
            color="#bbb"
            transparent
            opacity={0.35 * (1 - x)}
          />
        </mesh>
      );
    })}
    <Fur p={[0.25, 0, 1.7]} turn={0.9} pose="standing" t={t} />
    <Fur
      p={[0.45, 0, -0.35]}
      turn={1.8}
      pose="holding"
      t={t + 1}
      coat="#7c3b30"
    />
    <group position={[-0.4, 0, -1.9]} rotation={[0, 0.9, 0]}>
      <Model name="Stag" clip="Eating" t={t} h={1.6} />
    </group>
    <pointLight position={[0, 1, 1.1]} color="#ffb060" intensity={6 + b * 5} />
  </>
);

/** Vulkan mit Ausbruch, davor ein Bär */
export const Volcano: React.FC<P> = ({ t, b }) => (
  <>
    <Snow move={t * 0.8} c="#57494c" rough={0.2} />
    <group position={[-15, 0, -3.4]} scale={0.66}>
      <Cone p={[0, 4.6, 0]} r={9} top={1.15} h={9.2} c="#42343a" n={26} />
      <Cone p={[0, 7.9, 0]} r={2.42} top={1.18} h={2.7} c="#d4d0d4" n={26} />
      <mesh position={[0, 9.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.1, 24]} />
        {mat("#ffb040", 2 + b)}
      </mesh>
      {[0.2, -0.5, 1].map((a, i) => (
        <Loft
          key={a}
          color="#ff8030"
          rings={Array.from({ length: 7 }, (_, j): Ring => {
            const q = (j / 6) * Math.min(1, 0.3 + t * 0.2);
            return [
              1.2 + q * (6.6 - i),
              9 - q * (7.6 - i * 1.1),
              Math.sin(j * 1.7 + a * 5) * 0.28 + a * (1 + q * 3.4),
              0.12,
              0.17,
            ];
          })}
        />
      ))}
      {Array.from({ length: 70 }, (_, i) => {
        const r = (k: string) => random(`v${i}${k}`),
          x = (t * 0.55 + r("t")) % 1,
          u = x * 3;
        return (
          <Ball
            key={i}
            p={[
              (r("x") - 0.5) * u * 2.2,
              9.2 + u * (3.4 + r("v") * 2.4) - u * u * 1.75,
              (r("z") - 0.5) * u * 3,
            ]}
            r={0.09 + r("s") * 0.15}
            color={i % 3 ? "#ff9a30" : "#ffe0a0"}
            glow={2.5}
          />
        );
      })}
      {Array.from({ length: 24 }, (_, i) => {
        const x = (t * 0.16 + i / 24) % 1;
        return (
          <mesh
            key={i}
            position={[
              -0.8 - x * 2,
              9.6 + x * 9,
              Math.sin(i * 2.4) * (0.5 + x * 3) - x * 3,
            ]}
          >
            <sphereGeometry args={[0.7 + x * 2.3, 14, 10]} />
            <meshStandardMaterial
              color="#594a4c"
              roughness={1}
              transparent
              opacity={0.75 * (1 - x)}
            />
          </mesh>
        );
      })}
    </group>
    <pointLight
      position={[-11, 8, -3]}
      color="#ffb060"
      intensity={300 + b * 350}
    />
    <Bear c={t * 0.8} />
  </>
);
/** Fluss mit springenden Lachsen, der Bär steht im Wasser */
export const River: React.FC<P> = ({ t }) => (
  <>
    <Mountains />
    <Forest n={24} gap={5} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]} receiveShadow>
      <planeGeometry args={[60, 60]} />
      <meshStandardMaterial color="#5a5f6c" roughness={0.75} />
    </mesh>
    {Array.from({ length: 34 }, (_, i) => (
      <mesh
        key={i}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[
          2.6 - random(`wx${i}`) * 7,
          0.215,
          ((random(`wz${i}`) * 14 + t * 1.8) % 14) - 7,
        ]}
      >
        <planeGeometry args={[0.035, 0.5 + random(`wl${i}`) * 0.9]} />
        <meshBasicMaterial color="#e6e6ee" transparent opacity={0.55} />
      </mesh>
    ))}
    <group position={[-0.35, -0.06, -0.7]} rotation={[0, 0.35, 0]}>
      <Bear
        c={0.12 + Math.sin(t * 1.6) * 0.04}
        low={0.24 + Math.sin(t * 2.6) * 0.14}
      />
    </group>
    {Array.from({ length: 11 }, (_, i) => {
      const r = (k: string) => random(`f${i}${k}`),
        x = (t * 0.62 + r("t")) % 1,
        y = Math.sin(x * Math.PI * 1.25) * (1.1 + r("h") * 0.8);
      const px = (i % 2 ? 1.25 : -0.55) - r("x") * 0.7,
        pz = 1.5 - r("z") * 1.6 - x * 1.7;
      return (
        <group key={i}>
          {y > -0.2 ? (
            <group
              position={[px, 0.2 + y, pz]}
              rotation={[-(1.0 - x * 2.5), Math.PI, 0]}
              scale={0.85}
            >
              <Salmon c={t * 4 + i} />
            </group>
          ) : null}
          {x < 0.3 ? (
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[px, 0.225, pz]}>
              <ringGeometry args={[x * 1.8, x * 1.8 + 0.035, 30]} />
              <meshBasicMaterial
                color="white"
                transparent
                opacity={1 - x * 3.3}
              />
            </mesh>
          ) : null}
        </group>
      );
    })}
  </>
);

const Dome: React.FC<{ p: V; r: number; h: number; a: string; c: string }> = ({
  p,
  r,
  h,
  a,
  c,
}) => {
  const geo = useMemo(() => {
    const prof = [
      [0.72, 0],
      [0.8, 0.05],
      [1, 0.25],
      [1.03, 0.4],
      [0.9, 0.58],
      [0.6, 0.76],
      [0.28, 0.9],
      [0.08, 1.02],
      [0.03, 1.25],
      [0, 1.26],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(
        new THREE.SplineCurve(prof).getPoints(30),
        48,
      ),
      P0 = g.attributes.position,
      col: number[] = [],
      A = new THREE.Color(a),
      B = new THREE.Color(c);
    for (let i = 0; i < P0.count; i++) {
      const s =
        Math.sin(Math.atan2(P0.getZ(i), P0.getX(i)) * 8 + P0.getY(i) * 9) > 0
          ? A
          : B;
      col.push(s.r, s.g, s.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return g;
  }, [a, c]);
  return (
    <group position={p}>
      <Cone
        p={[0, h / 2, 0]}
        r={r * 0.78}
        top={r * 0.7}
        h={h}
        c="#a8483c"
        n={8}
      />
      {[0.25, 0.55, 0.85].map((k) => (
        <Cone
          key={k}
          p={[0, h * k, 0]}
          r={r * 0.9}
          top={r * 0.9}
          h={0.09}
          c="#e9dfd2"
          n={8}
        />
      ))}
      <mesh
        geometry={geo}
        position={[0, h, 0]}
        scale={[r, r * 1.45, r]}
        castShadow
      >
        <meshStandardMaterial vertexColors roughness={0.45} />
      </mesh>
      <Rod
        a={[0, h + r * 1.7, 0]}
        b={[0, h + r * 2.35, 0]}
        r={0.025}
        c="#f0d080"
      />
      <Rod
        a={[-0.13 * r - 0.06, h + r * 2.1, 0]}
        b={[0.13 * r + 0.06, h + r * 2.1, 0]}
        r={0.02}
        c="#f0d080"
      />
    </group>
  );
};
const Cathedral: React.FC = () => (
  <group position={[0, 0, -4]}>
    <Box s={[5.6, 1.1, 2.6]} p={[0, 0.55, 0]} c="#8f3c33" />
    {Array.from({ length: 9 }, (_, i) => (
      <Box
        key={i}
        s={[0.32, 0.6, 0.06]}
        p={[-2.4 + i * 0.6, 0.55, 1.31]}
        c="#ffcf90"
        g={0.7}
      />
    ))}
    <Cone p={[0, 3, 0]} r={0.95} top={0.5} h={4} c="#a8483c" n={8} />
    <Cone p={[0, 5.9, 0]} r={0.62} top={0.12} h={2} c="#d8cfc4" n={8} />
    <Dome p={[0, 6.7, 0]} r={0.27} h={0.2} a="#f0c860" c="#d8a840" />
    <Dome p={[-1.5, 0.9, 0.5]} r={0.72} h={2.7} a="#e8e4dc" c="#7e2620" />
    <Dome p={[1.5, 0.9, 0.5]} r={0.72} h={2.9} a="#efc75a" c="#3c4a3c" />
    <Dome p={[-2.5, 0.9, -0.2]} r={0.52} h={1.7} a="#6e7c98" c="#ecebe6" />
    <Dome p={[2.5, 0.9, -0.2]} r={0.52} h={1.6} a="#a33428" c="#efe8dc" />
    <Dome p={[0, 0.9, 1.1]} r={0.55} h={1.55} a="#ecebe6" c="#5c6a54" />
  </group>
);
export const Moscow: React.FC<P> = ({ t }) => (
  <>
    <Snow c="#8b8288" rough={0.03} />
    <Cathedral />
    {Array.from({ length: 9 }, (_, i) => {
      const dir = i % 2 ? 1 : -1,
        x = ((random(`mx${i}`) * 8 + t * 0.7) % 8) - 4;
      return (
        <group
          key={i}
          position={[x * dir, 0, -1.6 + random(`mz${i}`) * 2.4]}
          rotation={[0, (dir * Math.PI) / 2, 0]}
          scale={0.62}
        >
          <Walker t={t + i} color={["#d9d9dc", "#8a4a42", "#55505a"][i % 3]} />
        </group>
      );
    })}
  </>
);
const Walker: React.FC<{ t: number; color: string }> = ({ t, color }) => (
  <group
    position={[0, Math.abs(Math.sin(t * 5)) * 0.03, 0]}
    scale={[Math.sin(t * 5) > 0 ? 1 : -1, 1, 1]}
  >
    <ClayFigure
      pose="standing"
      to="walking"
      progress={Math.abs(Math.sin(t * 5))}
      color={color}
    />
  </group>
);
export const People: React.FC<P> = ({ t, b }) => (
  <>
    <Snow c="#6d6468" rough={0.02} />
    {Array.from({ length: 45 }, (_, i) => {
      const row = Math.floor(i / 9);
      return (
        <group
          key={i}
          position={[
            ((i % 9) - 4) * 0.72 + (row % 2) * 0.36,
            Math.max(0, Math.sin(t * 6.28 + i)) * 0.05 * b,
            1.4 - row * 0.95,
          ]}
        >
          {i % 7 === 3 ? (
            <Fur
              t={t + i}
              pose="standing"
              coat={["#5a4034", "#8a3b30"][i % 2]}
            />
          ) : (
            <ClayFigure
              pose="standing"
              to="handsup"
              progress={i % 5 === 0 ? 0.5 + 0.5 * Math.sin(t * 6.28 + i) : 0}
              breathe={t + i}
              color={["#e3e0dc", "#b98c74", "#7a5a4c", "#cdb7a4"][i % 4]}
            />
          )}
        </group>
      );
    })}
  </>
);

const Hut: React.FC<{ p: V; r?: number }> = ({ p, r = 0 }) => (
  <group position={p} rotation={[0, r, 0]}>
    {Array.from({ length: 7 }, (_, i) => (
      <mesh
        key={i}
        position={[0, 0.13 + i * 0.23, 0]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow
      >
        <cylinderGeometry args={[0.125, 0.125, 2.3, 10]} />
        {mat("#5c3d2a")}
      </mesh>
    ))}
    <Box s={[2.1, 1.6, 1.7]} p={[0, 0.8, -0.9]} c="#4c3324" />
    {[-1, 1].map((s) => (
      <Box
        key={s}
        s={[2.6, 0.18, 1.45]}
        p={[0, 2.05, -0.9 + s * 0.56]}
        r={[s * 0.72, 0, 0]}
        c="#e4e4ea"
      />
    ))}
    <Box s={[0.5, 0.5, 0.08]} p={[-0.45, 0.95, 0.13]} c="#ffc070" g={1.3} />
    <Box s={[0.5, 0.5, 0.08]} p={[0.5, 0.95, 0.13]} c="#ffc070" g={1.3} />
    <Box s={[0.28, 0.9, 0.28]} p={[0.6, 2.5, -1]} c="#4a3a36" />
  </group>
);
const Smoke: React.FC<{
  p: V;
  t: number;
  dx?: number;
  dy?: number;
  s?: number;
}> = ({ p, t, dx = 0.6, dy = 2.6, s = 1 }) => (
  <>
    {Array.from({ length: 14 }, (_, i) => {
      const x = (t * 0.45 + i / 14) % 1;
      return (
        <mesh
          key={i}
          position={[
            p[0] + Math.sin(i * 3) * 0.1 * s,
            p[1] + x * dy,
            p[2] + x * dx,
          ]}
        >
          <sphereGeometry args={[(0.1 + x * 0.42) * s, 12, 9]} />
          <meshStandardMaterial
            color="#ddd"
            transparent
            opacity={0.4 * (1 - x)}
            roughness={1}
          />
        </mesh>
      );
    })}
  </>
);
export const Village: React.FC<P> = ({ t }) => (
  <>
    <Snow rough={0.18} />
    <Forest n={18} gap={5} />
    <Hut p={[-2, 0, 1.3]} r={Math.PI / 2 - 0.25} />
    <Hut p={[-3.4, 0, -2.4]} r={Math.PI / 2} />
    <Smoke p={[-3, 2.9, 0.7]} t={t} />
    <Smoke p={[-4.4, 2.9, -3]} t={t + 0.4} />
    <group position={[0.55, 0, 0.2]} rotation={[0, 1.1, 0]}>
      <Fur pose="holding" t={t} />
    </group>
  </>
);
export const Car: React.FC<P> = ({ t }) => {
  const j = Math.sin(t * 50) * 0.008;
  return (
    <>
      <Snow rough={0.12} />
      <Forest n={16} gap={6} />
      <Hut p={[-3.2, 0, -0.4]} r={Math.PI / 2} />
      <group position={[-0.2, j, 0]}>
        <Box s={[1.45, 0.52, 3.5]} p={[0, 0.66, 0]} c="#a8322a" />
        <Box s={[1.3, 0.55, 1.75]} p={[0, 1.18, -0.2]} c="#a8322a" />
        <Box s={[1.32, 0.38, 1.45]} p={[0, 1.18, -0.2]} c="#20242c" />
        <Box s={[1.05, 0.38, 1.79]} p={[0, 1.18, -0.2]} c="#20242c" />
        <Box s={[1.36, 0.14, 1.8]} p={[0, 1.52, -0.2]} c="#eeeef2" />
        <Box s={[1.4, 0.09, 1]} p={[0, 0.96, 1.2]} c="#eeeef2" />
        <Box s={[0.05, 0.55, 0.07]} p={[0.71, 1.18, -0.2]} c="#a8322a" />
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh
              position={[s * 0.5, 0.72, 1.76]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <cylinderGeometry args={[0.15, 0.15, 0.05, 24]} />
              {mat("#fff0c0", 1.6)}
            </mesh>
            {[1.1, -1.1].map((z) => (
              <mesh
                key={z}
                position={[s * 0.7, 0.36, z]}
                rotation={[0, 0, Math.PI / 2]}
                castShadow
              >
                <cylinderGeometry args={[0.35, 0.35, 0.22, 26]} />
                {mat("#131316")}
              </mesh>
            ))}
            {[1.1, -1.1].map((z) => (
              <mesh
                key={`h${z}`}
                position={[s * 0.79, 0.36, z]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <cylinderGeometry args={[0.18, 0.18, 0.08, 20]} />
                {mat("#b8b8c0")}
              </mesh>
            ))}
          </group>
        ))}
        <Box s={[1.5, 0.1, 0.1]} p={[0, 0.48, 1.8]} c="#c8c8d0" />
        <Box s={[1.5, 0.1, 0.1]} p={[0, 0.48, -1.8]} c="#c8c8d0" />
      </group>
      <Smoke p={[0.3, 0.4, -1.9]} t={t * 1.4} dx={-2.4} dy={1.5} s={1.5} />
      <Fur p={[1.15, 0, 1.2]} turn={-1.2} pose="standing" t={t} />
    </>
  );
};

/** Unter dem Eis des Baikalsees */
export const Under: React.FC<P> = ({ t }) => (
  <>
    <mesh position={[0, 3.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <planeGeometry args={[40, 40]} />
      {mat("#d8dfe8", 0.35)}
    </mesh>
    {Array.from({ length: 26 }, (_, i) => (
      <Box
        key={i}
        s={[0.03, 0.03, 2 + random(`c${i}`) * 4]}
        p={[
          -6 + random(`cx${i}`) * 9,
          3.56,
          ((((random(`cz${i}`) * 18 - t * 1.2) % 18) + 18) % 18) - 9,
        ]}
        r={[0, random(`cr${i}`) * 3, 0]}
        c="#40465a"
      />
    ))}
    {[0, 1, 2, 3, 4].map((i) => (
      <mesh
        key={i}
        position={[-3.4, 1.4, (i - 2) * 2.1 + Math.sin(t * 0.5 + i) * 0.3]}
        rotation={[0.25, 0, 0]}
      >
        <coneGeometry args={[0.85, 5.5, 20, 1, true]} />
        <meshBasicMaterial
          color="#cfd6e6"
          transparent
          opacity={0.09}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    ))}
    <group
      position={[0.1, 1.35 + Math.sin(t * 1.4) * 0.18, 0]}
      rotation={[Math.cos(t * 1.4) * -0.2, 0, Math.sin(t * 0.9) * 0.35]}
      scale={1.15}
    >
      <Seal c={t * 0.9} />
    </group>
    <group
      position={[-2.6, 2.2 + Math.sin(t) * 0.2, -1.5 + t * 0.12]}
      rotation={[-0.2, 0.2, 0.3]}
      scale={0.8}
    >
      <Seal c={t * 0.9 + 0.4} />
    </group>
    {Array.from({ length: 30 }, (_, i) => {
      const x = (t * 0.32 + random(`b${i}`)) % 1;
      return (
        <mesh
          key={i}
          position={[
            0.1 + Math.sin(i * 9 + t * 3) * 0.25,
            1.5 + x * 2.1,
            1.2 - x * 1.8 - random(`bz${i}`) * 0.6,
          ]}
        >
          <sphereGeometry args={[0.012 + random(`br${i}`) * 0.025, 10, 8]} />
          <meshStandardMaterial
            color="white"
            transparent
            opacity={0.7}
            roughness={0.1}
          />
        </mesh>
      );
    })}
    {Array.from({ length: 9 }, (_, i) => (
      <group
        key={i}
        position={[
          -1.8 - random(`sx${i}`) * 2.5,
          0.2 + random(`sy${i}`) * 1.4,
          ((random(`sz${i}`) * 9 + t * 0.9) % 9) - 4.5,
        ]}
        scale={0.6}
      >
        <Salmon c={t * 2 + i} />
      </group>
    ))}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]}>
      <planeGeometry args={[40, 40]} />
      {mat("#26262c")}
    </mesh>
  </>
);
export const Polar: React.FC<P> = ({ t }) => (
  <>
    <Snow move={t * 0.8} c="#a9acb6" rough={0.22} />
    <Mountains c="#5b5a66" />
    {Array.from({ length: 9 }, (_, i) => (
      <Box
        key={i}
        s={[0.8 + random(`e${i}`), 0.7 + random(`f${i}`) * 0.9, 0.9]}
        p={[
          -2.6 - random(`ex${i}`) * 5,
          0.25,
          ((((random(`ez${i}`) * 14 - t * 0.8) % 14) + 14) % 14) - 7,
        ]}
        r={[random(`er${i}`) * 0.6, i, 0.3]}
        c="#d5dce6"
      />
    ))}
    <PolarBear c={t * 0.8} />
    <group position={[0.75, 0, -0.75]} scale={0.46}>
      <PolarBear c={t * 1.5 + 0.3} />
    </group>
    <group position={[0.6, 0, 0.75]} scale={0.43}>
      <PolarBear c={t * 1.6} />
    </group>
  </>
);
export const Mammoths: React.FC<P> = ({ t }) => (
  <>
    <Snow move={t * 0.7} />
    <Mountains />
    <Mammoth c={t * 0.6} />
    <group position={[-3.2, 0, -2.3]} scale={0.85}>
      <Mammoth c={t * 0.6 + 0.4} />
    </group>
  </>
);
export const Pyramids: React.FC<P> = ({ t }) => (
  <>
    <Snow c="#a88a64" rough={0.16} />
    {[
      [-9, 1.6, 6.4],
      [-11, -4.4, 5.4],
      [-7.6, 6.6, 3.6],
    ].map(([x, z, h]) => (
      <mesh
        key={x}
        position={[x, h / 2 - 0.1, z]}
        rotation={[0, 0.55, 0]}
        castShadow
      >
        <coneGeometry args={[h * 1.05, h, 4]} />
        {mat("#c9a273")}
      </mesh>
    ))}
    <Mammoth c={t * 0.6} />
  </>
);
export const Metro: React.FC<P> = ({ t }) => {
  const sway = Math.sin(t * 3) * 0.012;
  return (
    <group rotation={[0, 0, sway]}>
      <Box s={[0.1, 3, 9]} p={[-1.7, 1.5, 0]} c="#b8a48c" />
      <Box s={[4, 0.1, 9]} p={[0, -0.05, 0]} c="#4a3c38" />
      <Box s={[4, 0.1, 9]} p={[0, 2.95, 0]} c="#d8d0c4" />
      {[-2.2, 0, 2.2].map((z) => (
        <group key={z}>
          <Box s={[0.06, 0.95, 1.55]} p={[-1.62, 1.75, z]} c="#0c0c12" />
          {Array.from({ length: 3 }, (_, i) => {
            const x = (t * 1.6 + i / 3 + z) % 1;
            return (
              <Box
                key={i}
                s={[0.02, 0.8, 0.12]}
                p={[-1.58, 1.75, z + (0.5 - (x < 0 ? x + 1 : x)) * 1.4]}
                c="#ffd9a0"
                g={1.6}
              />
            );
          })}
        </group>
      ))}
      <Box s={[0.6, 0.12, 8]} p={[-1.35, 0.55, 0]} c="#a8322a" />
      <Box s={[0.12, 0.7, 8]} p={[-1.6, 0.95, 0]} c="#a8322a" />
      <Box s={[0.5, 0.5, 8]} p={[-1.4, 0.25, 0]} c="#3a302e" />
      {[-1.5, 1.6].map((z) => (
        <Rod
          key={z}
          a={[-0.95, 0, z]}
          b={[-0.95, 2.95, z]}
          r={0.03}
          c="#e8e8ee"
        />
      ))}
      <Rod a={[-0.95, 2.4, -4.5]} b={[-0.95, 2.4, 4.5]} r={0.025} c="#e8e8ee" />
      {[-3, 0, 3].map((z) => (
        <Box
          key={z}
          s={[0.4, 0.05, 1.8]}
          p={[-0.6, 2.88, z]}
          c="#fff4dc"
          g={1.5}
        />
      ))}
      <group position={[-1.25, 0.05, 1.15]} rotation={[0, Math.PI / 2, 0]}>
        <ClayFigure pose="sad" breathe={t} color="#d9d9dc" />
      </group>
      <group position={[-0.75, 0, -1.7]} rotation={[0, 1.2, 0]}>
        <ClayFigure pose="holding" breathe={t} color="#6a5a5c" />
      </group>
      <group position={[-0.15, 0, 0]} rotation={[0, 0.55, 0]}>
        <Model name="Husky" clip="Idle" t={t} h={1.2} />
      </group>
      <group position={[0.1, 0, -1.15]} rotation={[0, 0.2, 0]}>
        <Model name="Wolf" clip="Idle_2" t={t} h={1.05} />
      </group>
    </group>
  );
};
export const Parade: React.FC<P> = ({ t }) => (
  <>
    <Snow move={t} />
    <Forest move={t} n={24} gap={6} />
    <group position={[-3.4, 0, 0.4]} scale={1.05}>
      <Mammoth c={t * 0.6} />
    </group>
    <group position={[-1.5, 0, -0.9]}>
      <Bear c={t * 0.8} />
    </group>
    <group position={[-0.1, 0, 0.75]}>
      <Tiger c={t * 0.85} low={0.1} />
    </group>
    <group position={[0.75, 0, -1.05]}>
      <Model name="Wolf" clip="Walk" t={t} h={0.95} />
    </group>
  </>
);
