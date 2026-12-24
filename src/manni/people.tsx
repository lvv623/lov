import { useMemo } from "react";
import * as THREE from "three";
import { type Face, face, flowers, plaid, quilt, rough } from "./tex";

export type V3 = [number, number, number];

/** Material mit leicht "springenden" Ecken wie auf alten Konsolen */
export const M: React.FC<{
  map?: THREE.Texture;
  color?: string;
  opacity?: number;
  glow?: boolean;
}> = ({ map, color = "white", opacity = 1, glow }) => {
  const props = {
    map: map ?? null,
    color,
    transparent: opacity < 1,
    opacity,
    side: THREE.DoubleSide,
    onBeforeCompile: (shader: { vertexShader: string }) => {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        if (gl_Position.w > 0.0) { vec2 g = vec2(200.0, 356.0); gl_Position.xy = floor(gl_Position.xy / gl_Position.w * g + 0.5) / g * gl_Position.w; }`,
      );
    },
  };
  return glow ? (
    <meshBasicMaterial {...props} />
  ) : (
    <meshLambertMaterial {...props} />
  );
};

export const Box: React.FC<{
  s: V3;
  p?: V3;
  r?: V3;
  map?: THREE.Texture;
  color?: string;
  opacity?: number;
  glow?: boolean;
}> = ({ s, p, r, ...m }) => (
  <mesh position={p} rotation={r}>
    <boxGeometry args={s} />
    <M {...m} />
  </mesh>
);
export const Cyl: React.FC<{
  a: [number, number, number, number?];
  p?: V3;
  r?: V3;
  k?: V3;
  map?: THREE.Texture;
  color?: string;
  open?: boolean;
  opacity?: number;
}> = ({ a, p, r, k, open, ...m }) => (
  <mesh position={p} rotation={r} scale={k}>
    <cylinderGeometry args={[a[0], a[1], a[2], a[3] ?? 10, 1, open]} />
    <M {...m} />
  </mesh>
);
export const Ball: React.FC<{
  s: number;
  p?: V3;
  k?: V3;
  map?: THREE.Texture;
  color?: string;
}> = ({ s, p, k, ...m }) => (
  <mesh position={p} scale={k}>
    <sphereGeometry args={[s, 9, 7]} />
    <M {...m} />
  </mesh>
);

export const Cup: React.FC<{ p?: V3; r?: V3 }> = ({ p, r }) => (
  <group position={p} rotation={r}>
    <Cyl a={[0.045, 0.038, 0.1]} color="#d8452f" />
    <Cyl a={[0.039, 0.039, 0.004]} p={[0, 0.0505, 0]} color="#2a1409" />
    <mesh position={[0.05, 0, 0]}>
      <torusGeometry args={[0.026, 0.008, 5, 8]} />
      <M color="#d8452f" />
    </mesh>
  </group>
);
export const Phone: React.FC = () => (
  <group>
    <Box s={[0.05, 0.17, 0.03]} color="#d5d7da" />
    <Box s={[0.038, 0.05, 0.005]} p={[0, 0.04, -0.017]} color="#7fd08a" glow />
    <Box s={[0.012, 0.09, 0.012]} p={[0.018, 0.12, 0]} color="#222" />
  </group>
);
export const Bucket: React.FC<{ p?: V3; r?: V3; s?: number }> = ({
  p,
  r,
  s = 1,
}) => (
  <group position={p} rotation={r} scale={s}>
    <Cyl a={[0.17, 0.12, 0.28, 12]} color="#2f6fb5" open />
    <Cyl a={[0.12, 0.12, 0.01, 12]} p={[0, -0.135, 0]} color="#255a94" />
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.14, 0]}>
      <torusGeometry args={[0.17, 0.01, 5, 12]} />
      <M color="#4b8bd0" />
    </mesh>
  </group>
);

/** Armhaltung: [Schulter vor, Schulter seitlich, Ellbogen, Drehung nach innen] */
export type Arm = [number, number, number, number?];
export const HANG: Arm = [0.05, 0.12, -0.2];
export const DRINK: Arm = [-1.25, 0.05, -1.7, -0.8];
export const HOLD: Arm = [-0.35, 0.1, -1.25, -0.2];
export const CALL: Arm = [-1.15, 0.35, -2.35, -0.1];

type Look = {
  id: string;
  face: Face;
  torso: THREE.Texture;
  sleeve: THREE.Texture;
  legs: THREE.Texture;
  vest?: THREE.Texture;
  apron?: string;
  skirt?: boolean;
  hair: "bald" | "curls" | "short" | "bucket";
  hairColor?: string;
  mustache?: string;
  glasses?: boolean;
  belly?: number;
  height?: number;
};

const looks = {
  manni: (): Look => ({
    id: "manni",
    face: {
      skin: "#cf9a7c",
      brow: "#6d655e",
      iris: "#5b7488",
      stubble: "#77706a",
      fringe: "#8a837c",
      old: true,
      tired: true,
    },
    torso: plaid("#8c2f2a", "#3a1a1a", "#d8b78a"),
    sleeve: plaid("#8c2f2a", "#3a1a1a", "#d8b78a"),
    vest: quilt("#2b3f63"),
    legs: rough("#6a6350", 1, 2),
    hair: "bald",
    mustache: "#8f8880",
    belly: 1.2,
  }),
  krause: (): Look => ({
    id: "krause",
    face: {
      skin: "#d9ac93",
      brow: "#8d8580",
      iris: "#6a5a40",
      lips: "#b4525a",
      old: true,
    },
    torso: flowers("#5b2f63"),
    sleeve: rough("#d9cfe0"),
    legs: rough("#c99f86"),
    skirt: true,
    hair: "curls",
    hairColor: "#b9b4b8",
    glasses: true,
    belly: 1.05,
    height: 0.92,
  }),
  verkaeufer: (): Look => ({
    id: "verkaeufer",
    face: { skin: "#d8a688", brow: "#4a3322", iris: "#4f6b45", tired: true },
    torso: rough("#c9c4b8"),
    sleeve: rough("#c9c4b8"),
    legs: rough("#2f3440"),
    apron: "#2f8a4c",
    hair: "short",
    hairColor: "#5a3d26",
    belly: 0.9,
    height: 1.04,
  }),
  uwe: (): Look => ({
    id: "uwe",
    face: {
      skin: "#d79478",
      brow: "#a0713a",
      iris: "#4a7fa8",
      stubble: "#a0713a",
    },
    torso: quilt("#2f8f86"),
    sleeve: rough("#2f8f86", 1, 1, 0.45),
    legs: rough("#3b3f70"),
    hair: "bucket",
    belly: 1.1,
  }),
};
export type Who = keyof typeof looks;

const Limb: React.FC<{
  side: 1 | -1;
  arm: Arm;
  map: THREE.Texture;
  skin: string;
  children?: React.ReactNode;
}> = ({ side, arm, map, skin, children }) => (
  <group
    position={[side * 0.25, 1.37, 0]}
    rotation={[0, side * (arm[3] ?? 0), 0]}
  >
    <group rotation={[arm[0], 0, side * arm[1]]}>
      <Ball s={0.085} map={map} />
      <Cyl a={[0.075, 0.062, 0.3, 7]} p={[0, -0.15, 0]} map={map} />
      <group position={[0, -0.3, 0]} rotation={[arm[2], 0, 0]}>
        <Ball s={0.063} map={map} />
        <Cyl a={[0.062, 0.05, 0.26, 7]} p={[0, -0.13, 0]} map={map} />
        <Box s={[0.07, 0.1, 0.045]} p={[0, -0.3, 0]} color={skin} />
        <Box
          s={[0.025, 0.06, 0.03]}
          p={[-side * 0.045, -0.28, 0.01]}
          color={skin}
        />
        {/* Gegenstand bleibt aufrecht */}
        <group position={[0, -0.32, 0.03]} rotation={[-arm[0] - arm[2], 0, 0]}>
          {children}
        </group>
      </group>
    </group>
  </group>
);

export const Person: React.FC<{
  who: Who;
  f: number;
  p?: V3;
  turn?: number;
  talk?: boolean;
  walk?: boolean;
  nod?: number;
  look?: number;
  lean?: number;
  right?: Arm;
  left?: Arm;
  rightItem?: React.ReactNode;
  leftItem?: React.ReactNode;
}> = ({
  who,
  f: raw,
  p = [0, 0, 0],
  turn = 0,
  talk,
  walk,
  nod = 0,
  look = 0,
  lean = 0,
  right = HANG,
  left = HANG,
  rightItem,
  leftItem,
}) => {
  const l = useMemo(() => looks[who](), [who]);
  // Figuren bewegen sich bewusst ruckelig mit 15 Bildern pro Sekunde
  const f = Math.floor(raw / 2) * 2;
  const open = Boolean(talk) && Math.sin(f * 0.95) + Math.sin(f * 0.41) > -0.1;
  const blink = f % 86 < 4;
  const step = walk ? Math.sin(f * 0.28) * 0.55 : 0;
  const bob = walk
    ? Math.abs(Math.cos(f * 0.28)) * 0.03
    : Math.sin(f * 0.08) * 0.004;
  const swing = (a: Arm, s: number): Arm =>
    walk && a === HANG ? [s * step * 0.8, 0.12, -0.3] : a;
  const b = l.belly ?? 1;
  const skin = l.face.skin;
  return (
    <group
      position={[p[0], p[1] + bob, p[2]]}
      rotation={[0, turn, 0]}
      scale={l.height ?? 1}
    >
      {([1, -1] as const).map((s) => (
        <group
          key={s}
          position={[s * 0.1, 0.86, 0]}
          rotation={[-s * step, 0, 0]}
        >
          <Cyl a={[0.1, 0.075, 0.8, 7]} p={[0, -0.4, 0]} map={l.legs} />
          <Box
            s={[0.12, 0.09, 0.27]}
            p={[0, -0.81, 0.05]}
            color={l.skirt ? "#b03a48" : "#26221f"}
          />
        </group>
      ))}
      {l.skirt ? (
        <Cyl a={[0.2, 0.31, 0.6, 9]} p={[0, 0.68, 0]} map={l.torso} />
      ) : null}
      <group position={[0, 0.86, 0]} rotation={[lean, 0, 0]}>
        <group position={[0, -0.86, 0]}>
          <Cyl
            a={[0.21, 0.22 * b, 0.58, 10]}
            p={[0, 1.13, 0]}
            k={[1, 1, 0.78]}
            map={l.torso}
          />
          <Ball
            s={0.215}
            p={[0, 1.4, 0]}
            k={[1.05, 0.35, 0.72]}
            map={l.vest ?? l.torso}
          />
          {l.vest ? (
            <>
              <mesh position={[0, 1.15, 0]} scale={[1, 1, 0.82]}>
                <cylinderGeometry
                  args={[0.235, 0.245 * b, 0.56, 12, 1, true]}
                />
                <M map={l.vest} />
              </mesh>
              <Cyl
                a={[0.115, 0.13, 0.1, 9]}
                p={[0, 1.47, 0]}
                map={l.vest}
                open
              />
            </>
          ) : null}
          {l.apron ? (
            <>
              <Box s={[0.3, 0.62, 0.02]} p={[0, 0.98, 0.18]} color={l.apron} />
              <Box
                s={[0.13, 0.05, 0.02]}
                p={[0.04, 1.2, 0.195]}
                color="white"
              />
            </>
          ) : null}
          <Limb side={-1} arm={swing(right, 1)} map={l.sleeve} skin={skin}>
            {rightItem}
          </Limb>
          <Limb side={1} arm={swing(left, -1)} map={l.sleeve} skin={skin}>
            {leftItem}
          </Limb>
          <Cyl a={[0.062, 0.075, 0.14, 8]} p={[0, 1.48, 0]} color={skin} />
          <group
            position={[0, 1.55, 0]}
            rotation={[nod + (open ? 0.03 : 0), look, 0]}
          >
            <mesh position={[0, 0.1, 0.01]} scale={[0.88, 1.18, 1]}>
              <sphereGeometry args={[0.13, 16, 12]} />
              <M map={face(l.id, l.face, open, blink)} />
            </mesh>
            <mesh position={[0, 0.095, 0.145]} rotation={[-0.35, 0, 0]}>
              <coneGeometry args={[0.024, 0.075, 5]} />
              <M color={skin} />
            </mesh>
            {[-1, 1].map((s) => (
              <Box
                key={s}
                s={[0.02, 0.06, 0.04]}
                p={[s * 0.118, 0.1, 0]}
                color={skin}
              />
            ))}
            {l.mustache ? (
              <group position={[0, 0.056, 0.128]}>
                <Box
                  s={[0.05, 0.026, 0.03]}
                  p={[-0.022, 0, 0]}
                  r={[0, -0.2, 0.25]}
                  map={rough(l.mustache)}
                />
                <Box
                  s={[0.05, 0.026, 0.03]}
                  p={[0.022, 0, 0]}
                  r={[0, 0.2, -0.25]}
                  map={rough(l.mustache)}
                />
              </group>
            ) : null}
            {l.glasses ? (
              <>
                {[-1, 1].map((s) => (
                  <mesh key={s} position={[s * 0.048, 0.113, 0.142]}>
                    <torusGeometry args={[0.032, 0.005, 4, 10]} />
                    <M color="#8a2f3c" />
                  </mesh>
                ))}
                <Box
                  s={[0.03, 0.006, 0.006]}
                  p={[0, 0.115, 0.148]}
                  color="#8a2f3c"
                />
              </>
            ) : null}
            {l.hair === "curls"
              ? Array.from({ length: 22 }, (_, i) => {
                  const a = (i % 11) * 0.571,
                    up = i < 11 ? 0.13 : 0.215;
                  const rad = i < 11 ? 0.115 : 0.07;
                  const z = Math.cos(a) * rad - 0.02;
                  return z > 0.07 && i < 11 ? null : (
                    <Ball
                      key={i}
                      s={0.052}
                      p={[Math.sin(a) * rad, up, z]}
                      map={rough(l.hairColor!)}
                    />
                  );
                })
              : null}
            {l.hair === "short" ? (
              <mesh
                position={[0, 0.125, -0.012]}
                scale={[0.95, 1.12, 1.02]}
                rotation={[-0.35, 0, 0]}
              >
                <sphereGeometry
                  args={[0.133, 12, 6, 0, Math.PI * 2, 0, 1.35]}
                />
                <M map={rough(l.hairColor!)} />
              </mesh>
            ) : null}
            {l.hair === "bucket" ? (
              <Bucket
                p={[0, 0.265, -0.01]}
                r={[Math.PI + 0.12, 0, 0.08]}
                s={0.95}
              />
            ) : null}
          </group>
        </group>
      </group>
    </group>
  );
};
