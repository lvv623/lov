// Wiederverwendbare, matte 3D-Clay-Figuren und Requisiten für BlackRed.
import { useContext, useMemo } from "react";
import * as THREE from "three";
import { Bone, Clay, Dissolve, Heart, Orb, lerp, type V } from "./world";

const WHITE = "#dddfe0";
const RED = "#b91823";
const DARK = "#222226";
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mat = (color: string) => ({ color, rough: 0.78 });
type BodyPose = {
  hip: V;
  chest: V;
  head: V;
  leftElbow: V;
  rightElbow: V;
  leftHand: V;
  rightHand: V;
  leftKnee: V;
  rightKnee: V;
  leftFoot: V;
  rightFoot: V;
};
export const CLAY_POSES = {
  standing: {
    hip: [0, 0.87, 0],
    chest: [0, 1.22, 0],
    head: [0, 1.66, 0],
    leftElbow: [0.28, 1.02, 0],
    rightElbow: [-0.28, 1.02, 0],
    leftHand: [0.28, 0.76, 0.03],
    rightHand: [-0.28, 0.76, 0.03],
    leftKnee: [0.14, 0.47, 0],
    rightKnee: [-0.14, 0.47, 0],
    leftFoot: [0.14, 0.09, 0],
    rightFoot: [-0.14, 0.09, 0],
  },
  sad: {
    hip: [0, 0.63, -0.04],
    chest: [0, 0.99, 0.14],
    head: [0, 1.37, 0.34],
    leftElbow: [0.3, 0.86, 0.2],
    rightElbow: [-0.3, 0.86, 0.2],
    leftHand: [0.17, 0.72, 0.47],
    rightHand: [-0.17, 0.72, 0.47],
    leftKnee: [0.18, 0.59, 0.46],
    rightKnee: [-0.18, 0.59, 0.46],
    leftFoot: [0.18, 0.09, 0.55],
    rightFoot: [-0.18, 0.09, 0.55],
  },
  holding: {
    hip: [0, 0.87, 0],
    chest: [0, 1.22, 0.02],
    head: [0, 1.66, 0.08],
    leftElbow: [0.29, 1.02, 0.16],
    rightElbow: [-0.29, 1.02, 0.16],
    leftHand: [0.14, 1.18, 0.47],
    rightHand: [-0.14, 1.18, 0.47],
    leftKnee: [0.14, 0.47, 0],
    rightKnee: [-0.14, 0.47, 0],
    leftFoot: [0.14, 0.09, 0.03],
    rightFoot: [-0.14, 0.09, 0.03],
  },
  reaching: {
    hip: [0, 0.87, 0],
    chest: [0, 1.22, 0.1],
    head: [0, 1.64, 0.15],
    leftElbow: [0.3, 1.2, 0.31],
    rightElbow: [-0.3, 1.14, 0.25],
    leftHand: [0.15, 1.3, 0.67],
    rightHand: [-0.15, 1.25, 0.62],
    leftKnee: [0.14, 0.47, 0.03],
    rightKnee: [-0.14, 0.47, -0.08],
    leftFoot: [0.14, 0.09, 0.15],
    rightFoot: [-0.14, 0.09, -0.13],
  },
  kneeling: {
    hip: [0, 0.58, -0.12],
    chest: [0, 0.95, 0.02],
    head: [0, 1.35, 0.17],
    leftElbow: [0.28, 0.84, 0.1],
    rightElbow: [-0.28, 0.84, 0.1],
    leftHand: [0.14, 0.96, 0.4],
    rightHand: [-0.14, 0.96, 0.4],
    leftKnee: [0.18, 0.1, 0.25],
    rightKnee: [-0.18, 0.1, 0.25],
    leftFoot: [0.18, 0.08, -0.29],
    rightFoot: [-0.18, 0.08, -0.29],
  },
  handsup: {
    hip: [0, 0.87, 0],
    chest: [0, 1.22, 0],
    head: [0, 1.66, 0],
    leftElbow: [0.42, 1.3, 0.05],
    rightElbow: [-0.42, 1.3, 0.05],
    leftHand: [0.46, 1.6, 0.1],
    rightHand: [-0.46, 1.6, 0.1],
    leftKnee: [0.14, 0.47, 0],
    rightKnee: [-0.14, 0.47, 0],
    leftFoot: [0.14, 0.09, 0],
    rightFoot: [-0.14, 0.09, 0],
  },
  walking: {
    hip: [0, 0.85, 0],
    chest: [0, 1.2, 0.06],
    head: [0, 1.63, 0.12],
    leftElbow: [0.27, 1.0, 0.16],
    rightElbow: [-0.27, 1.0, -0.12],
    leftHand: [0.25, 0.82, 0.34],
    rightHand: [-0.27, 0.78, -0.2],
    leftKnee: [0.13, 0.48, -0.04],
    rightKnee: [-0.13, 0.5, 0.2],
    leftFoot: [0.13, 0.13, -0.3],
    rightFoot: [-0.13, 0.09, 0.26],
  },
} satisfies Record<string, BodyPose>;
export type ClayPoseName = keyof typeof CLAY_POSES;
const poseMix = (a: BodyPose, b: BodyPose, k: number): BodyPose => {
  const keys = Object.keys(a) as (keyof BodyPose)[];
  return Object.fromEntries(
    keys.map((key) => [key, lerp(a[key], b[key], clamp(k))]),
  ) as BodyPose;
};
export const ClayFigure: React.FC<{
  pose?: ClayPoseName;
  to?: ClayPoseName;
  progress?: number;
  p?: V;
  turn?: number;
  s?: number;
  color?: string;
  breathe?: number;
}> = ({
  pose = "standing",
  to,
  progress = 0,
  p = [0, 0, 0],
  turn = 0,
  s = 1,
  color = WHITE,
  breathe = 0,
}) => {
  const a = poseMix(CLAY_POSES[pose], CLAY_POSES[to ?? pose], progress);
  const c = mat(color),
    dy = Math.sin(breathe * 2) * 0.008;
  const chest: V = [a.chest[0], a.chest[1] + dy, a.chest[2]];
  const head: V = [a.head[0], a.head[1] + dy, a.head[2]];
  return (
    <group position={p} rotation={[0, turn, 0]} scale={s}>
      <Bone a={a.hip} b={chest} r={0.16} r2={0.18} {...c} />
      <Orb p={chest} r={0.23} k={[1, 0.9, 0.72]} {...c} />
      <Bone a={chest} b={head} r={0.088} {...c} />
      <Orb p={head} r={0.275} k={[0.98, 1, 0.97]} {...c} />
      <Orb p={[head[0], head[1] - 0.065, head[2] + 0.263]} r={0.025} {...c} />
      {([1, -1] as const).map((side) => {
        const left = side === 1,
          el = left ? a.leftElbow : a.rightElbow,
          hand = left ? a.leftHand : a.rightHand,
          knee = left ? a.leftKnee : a.rightKnee,
          foot = left ? a.leftFoot : a.rightFoot;
        const shoulder: V = [
          chest[0] + side * 0.19,
          chest[1] + 0.045,
          chest[2],
        ];
        const hip: V = [a.hip[0] + side * 0.115, a.hip[1], a.hip[2]];
        return (
          <group key={side}>
            <Bone a={shoulder} b={el} r={0.093} r2={0.081} {...c} />
            <Bone a={el} b={hand} r={0.081} r2={0.061} {...c} />
            <Orb p={hand} r={0.086} k={[0.88, 1, 0.66]} {...c} />
            <Orb
              p={[hand[0] - side * 0.067, hand[1] + 0.018, hand[2] + 0.02]}
              r={0.035}
              {...c}
            />
            <Bone a={hip} b={knee} r={0.115} r2={0.095} {...c} />
            <Bone a={knee} b={foot} r={0.095} r2={0.081} {...c} />
            <Orb
              p={[foot[0], foot[1] - 0.006, foot[2] + 0.09]}
              r={0.107}
              k={[0.8, 0.72, 1.65]}
              {...c}
            />
          </group>
        );
      })}
    </group>
  );
};

const RoundedBox: React.FC<{ size: V; p?: V; color?: string }> = ({
  size,
  p = [0, 0, 0],
  color = WHITE,
}) => {
  const [w, h, d] = size,
    r = Math.min(w, h, d) * 0.24;
  const geo = useMemo(() => {
    const x = -w / 2,
      y = -h / 2;
    const sh = new THREE.Shape();
    sh.moveTo(x + r, y);
    sh.lineTo(x + w - r, y);
    sh.quadraticCurveTo(x + w, y, x + w, y + r);
    sh.lineTo(x + w, y + h - r);
    sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    sh.lineTo(x + r, y + h);
    sh.quadraticCurveTo(x, y + h, x, y + h - r);
    sh.lineTo(x, y + r);
    sh.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ExtrudeGeometry(sh, {
      depth: d - 2 * r,
      bevelEnabled: true,
      bevelSize: r * 0.45,
      bevelThickness: r,
      bevelSegments: 4,
      steps: 1,
      curveSegments: 12,
    });
    g.translate(0, 0, -(d - 2 * r) / 2);
    return g;
  }, [w, h, d, r]);
  return (
    <mesh position={p} geometry={geo} castShadow receiveShadow>
      <Clay {...mat(color)} />
    </mesh>
  );
};
const Ring: React.FC<{
  p?: V;
  r?: V;
  radius: number;
  tube?: number;
  k?: V;
  color?: string;
}> = ({ p, r, radius, tube = 0.045, k, color = DARK }) => (
  <mesh position={p} rotation={r} scale={k} castShadow>
    <torusGeometry args={[radius, tube, 16, 48]} />
    <Clay {...mat(color)} />
  </mesh>
);
const Cylinder: React.FC<{
  p: V;
  top: number;
  bottom: number;
  h: number;
  color?: string;
}> = ({ p, top, bottom, h, color = WHITE }) => (
  <mesh position={p} castShadow receiveShadow>
    <cylinderGeometry args={[top, bottom, h, 48]} />
    <Clay {...mat(color)} />
  </mesh>
);

export type ClayObject =
  | "heart"
  | "broken-heart"
  | "chain"
  | "lock"
  | "key"
  | "phone"
  | "hourglass"
  | "rose"
  | "stool"
  | "message"
  | "frame";
export const ClayObject3D: React.FC<{
  kind: ClayObject;
  p?: V;
  r?: V;
  s?: number;
  progress?: number;
  beat?: number;
}> = ({
  kind,
  p = [0, 0, 0],
  r = [0, 0, 0],
  s = 1,
  progress = 0,
  beat = 0,
}) => {
  const k = clamp(progress);
  const content = (() => {
    switch (kind) {
      case "heart":
        return (
          <Heart s={0.5 * (1 + clamp(beat) * 0.065)} color={RED} rough={0.76} />
        );
      case "broken-heart":
        return (
          <>
            <Heart
              part="l"
              p={[-0.015 - k * 0.34, -k * 0.05, 0]}
              r={[0, 0, k * 0.22]}
              s={0.5}
              color={RED}
              rough={0.76}
            />
            <Heart
              part="r"
              p={[0.015 + k * 0.34, -k * 0.05, 0]}
              r={[0, 0, -k * 0.22]}
              s={0.5}
              color={RED}
              rough={0.76}
            />
            {Array.from({ length: 6 }, (_, i) => (
              <Orb
                key={i}
                p={[
                  (i % 2 ? 1 : -1) * k * (0.08 + i * 0.045),
                  -0.15 - k * (i * 0.07),
                  0.1,
                ]}
                r={0.024 * k}
                color={RED}
                rough={0.78}
              />
            ))}
          </>
        );
      case "chain":
        return (
          <>
            {Array.from({ length: 7 }, (_, i) => (
              <Ring
                key={i}
                p={[(i - 3) * 0.175, -Math.sin((i / 6) * Math.PI) * 0.11, 0]}
                r={[i % 2 ? Math.PI / 2 : 0, 0, 0]}
                radius={0.105}
                tube={0.027}
                k={[1.3, 0.8, 1]}
                color="#737378"
              />
            ))}
          </>
        );
      case "lock":
        return (
          <>
            <Ring
              p={[0, 0.18 + k * 0.1, 0]}
              radius={0.22}
              tube={0.062}
              k={[0.85, 1.1, 1]}
              color="#68686c"
            />
            <RoundedBox
              size={[0.55, 0.47, 0.26]}
              p={[0, -0.055, 0]}
              color={RED}
            />
            <Orb p={[0, -0.025, 0.15]} r={0.052} color={DARK} />
            <RoundedBox
              size={[0.065, 0.105, 0.035]}
              p={[0, -0.095, 0.15]}
              color={DARK}
            />
          </>
        );
      case "key":
        return (
          <>
            <Ring p={[-0.33, 0, 0]} radius={0.15} tube={0.055} color={RED} />
            <Bone
              a={[-0.18, 0, 0]}
              b={[0.43, 0, 0]}
              r={0.047}
              color={RED}
              rough={0.78}
            />
            <RoundedBox
              size={[0.09, 0.18, 0.09]}
              p={[0.29, -0.075, 0]}
              color={RED}
            />
            <RoundedBox
              size={[0.09, 0.13, 0.09]}
              p={[0.42, -0.05, 0]}
              color={RED}
            />
          </>
        );
      case "phone":
        return (
          <>
            <RoundedBox size={[0.43, 0.79, 0.09]} color={DARK} />
            <RoundedBox
              size={[0.38, 0.69, 0.018]}
              p={[0, 0, 0.053]}
              color="#a8a8aa"
            />
            <Heart p={[0, 0.035, 0.075]} s={0.13} color={RED} rough={0.76} />
            <RoundedBox
              size={[0.13, 0.025, 0.02]}
              p={[0, -0.35, 0.055]}
              color={WHITE}
            />
          </>
        );
      case "hourglass":
        return (
          <>
            <Cylinder
              p={[0, 0.39, 0]}
              top={0.31}
              bottom={0.31}
              h={0.08}
              color={DARK}
            />
            <Cylinder
              p={[0, -0.39, 0]}
              top={0.31}
              bottom={0.31}
              h={0.08}
              color={DARK}
            />
            <Cylinder p={[0, 0.18, 0]} top={0.24} bottom={0.045} h={0.36} />
            <Cylinder p={[0, -0.18, 0]} top={0.045} bottom={0.24} h={0.36} />
            <Cylinder
              p={[0, -0.3, 0]}
              top={0.07 + 0.13 * k}
              bottom={0.19}
              h={0.08 + 0.07 * k}
              color={RED}
            />
            {[-1, 1].map((x) => (
              <Bone
                key={x}
                a={[x * 0.28, -0.35, 0]}
                b={[x * 0.28, 0.35, 0]}
                r={0.025}
                color={DARK}
              />
            ))}
          </>
        );
      case "rose":
        return (
          <>
            <Bone a={[0, -0.45, 0]} b={[0, 0.22, 0]} r={0.032} color={DARK} />
            {Array.from({ length: 9 }, (_, i) => {
              const a = i * 2.399;
              return (
                <Orb
                  key={i}
                  p={[Math.cos(a) * 0.1, 0.28 + i * 0.009, Math.sin(a) * 0.1]}
                  r={0.13}
                  k={[1, 0.66, 1]}
                  color={RED}
                  rough={0.78}
                />
              );
            })}
            <Orb
              p={[-0.11, -0.06, 0]}
              r={0.13}
              k={[1.35, 0.35, 0.55]}
              color={DARK}
            />
          </>
        );
      case "stool":
        return (
          <>
            <Cylinder p={[0, 0.49, 0]} top={0.29} bottom={0.29} h={0.1} />
            <Cylinder p={[0, 0.25, 0]} top={0.16} bottom={0.23} h={0.42} />
            <Cylinder p={[0, 0.035, 0]} top={0.23} bottom={0.25} h={0.07} />
          </>
        );
      case "message":
        return (
          <>
            <RoundedBox size={[0.65, 0.42, 0.12]} color={WHITE} />
            <group position={[-0.16, -0.19, 0]} rotation={[0, 0, Math.PI / 4]}>
              <RoundedBox size={[0.15, 0.15, 0.09]} />
            </group>
            <Heart p={[0, 0, 0.085]} s={0.15} color={RED} rough={0.76} />
          </>
        );
      case "frame":
        return (
          <>
            <RoundedBox size={[0.66, 0.78, 0.13]} color={DARK} />
            <RoundedBox
              size={[0.54, 0.66, 0.025]}
              p={[0, 0, 0.075]}
              color={WHITE}
            />
            <Heart p={[0, 0, 0.1]} s={0.22} color={RED} rough={0.76} />
          </>
        );
    }
  })();
  return (
    <group position={p} rotation={r} scale={s}>
      {content}
    </group>
  );
};

/** Aufbauen/Einblenden am selben Ort: Fortschritt 0..1, kein Zufall pro Frame. */
export const ClayReveal: React.FC<{
  progress: number;
  children: React.ReactNode;
}> = ({ progress, children }) => {
  const x = clamp(progress),
    k = x * x * (3 - 2 * x);
  const parent = useContext(Dissolve);
  return (
    <Dissolve.Provider value={Math.max(parent, 1 - k)}>
      <group scale={0.88 + 0.12 * k}>
        <pointLight
          position={[0, 0.7, 1.2]}
          color="#ff2030"
          intensity={Math.sin(Math.PI * k) * 7}
        />
        {children}
      </group>
    </Dissolve.Provider>
  );
};

/** Studio-Licht wie Ton-/Clay-Render, für saubere Motive oder BlackRed. */
export const ClayStudio: React.FC<{
  dark?: boolean;
  children: React.ReactNode;
}> = ({ dark = true, children }) => (
  <>
    <color attach="background" args={[dark ? "#080809" : "#f5f5f4"]} />
    <ambientLight intensity={dark ? 0.32 : 0.65} />
    <hemisphereLight args={["#ffffff", "#96969b", 0.45]} />
    <spotLight
      position={[-3, 5, 4]}
      angle={0.65}
      penumbra={1}
      intensity={65}
      castShadow
      shadow-mapSize={[1024, 1024]}
      shadow-bias={-0.0005}
    />
    <pointLight
      position={[3, 2, -2]}
      intensity={dark ? 11 : 8}
      color={dark ? "#b91421" : "#ffffff"}
    />
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[100, 100]} />
      <meshStandardMaterial
        color={dark ? "#111113" : "#f5f5f4"}
        roughness={0.95}
      />
    </mesh>
    {children}
  </>
);
