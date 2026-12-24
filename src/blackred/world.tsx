// Bausteine: Material mit Auflösungs-Effekt, Männchen, Herzen, Bühne.
import { createContext, useContext, useMemo } from "react";
import * as THREE from "three";

export type V = [number, number, number];
const v = (a: V) => new THREE.Vector3(...a);
export const lerp = (a: V, b: V, k: number): V =>
  [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as V;

/** 0 = ganz da, 1 = komplett aufgelöst */
export const Dissolve = createContext(0);
const setValue = (u: { value: number }, x: number) => {
  u.value = x;
};

export const Clay: React.FC<{
  color?: string;
  rough?: number;
  glow?: string;
  power?: number;
  extra?: number;
  opacity?: number;
}> = ({
  color = "#d9d9dc",
  rough = 0.55,
  glow = "#000",
  power = 1,
  extra = 0,
  opacity = 1,
}) => {
  const d = Math.min(1, useContext(Dissolve) + extra);
  const u = useMemo(() => ({ value: 0 }), []);
  setValue(u, d);
  const patch = useMemo(
    () =>
      (s: {
        uniforms: Record<string, unknown>;
        vertexShader: string;
        fragmentShader: string;
      }) => {
        s.uniforms.uD = u;
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vW;")
          .replace(
            "#include <project_vertex>",
            "#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;",
          );
        s.fragmentShader = s.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>
          uniform float uD; varying vec3 vW;
          float h3(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
            return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                       mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`,
          )
          .replace(
            "#include <clipping_planes_fragment>",
            `#include <clipping_planes_fragment>
          float dn = n3(vW * 9.0) * 0.65 + n3(vW * 27.0) * 0.35; float cut = uD * 1.15 - 0.1;
          if (uD > 0.001 && dn < cut) discard;`,
          )
          .replace(
            "#include <opaque_fragment>",
            `#include <opaque_fragment>
          if (uD > 0.001) gl_FragColor.rgb += vec3(1.0, 0.07, 0.04) * 2.2 * smoothstep(0.09, 0.0, dn - cut);`,
          );
      },
    [u],
  );
  return (
    <meshStandardMaterial
      color={color}
      roughness={rough}
      metalness={0.05}
      emissive={glow}
      emissiveIntensity={power}
      side={THREE.DoubleSide}
      transparent={opacity < 1}
      opacity={opacity}
      onBeforeCompile={patch}
    />
  );
};

type Mat = React.ComponentProps<typeof Clay>;
/** Rundes Glied zwischen zwei Punkten */
export const Bone: React.FC<{ a: V; b: V; r: number; r2?: number } & Mat> = ({
  a,
  b,
  r,
  r2 = r,
  ...m
}) => {
  const A = v(a),
    B = v(b),
    dir = B.clone().sub(A),
    len = Math.max(0.001, dir.length());
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize(),
  );
  return (
    <>
      <mesh
        position={A.clone().add(B).multiplyScalar(0.5)}
        quaternion={q}
        scale={[1, len, 1]}
        castShadow
      >
        <cylinderGeometry args={[r2, r, 1, 28, 1, true]} />
        <Clay {...m} />
      </mesh>
      <Orb p={a} r={r * 0.985} {...m} />
      <Orb p={b} r={r2 * 0.985} {...m} />
    </>
  );
};
export const Orb: React.FC<{ p?: V; r: number; k?: V } & Mat> = ({
  p,
  r,
  k,
  ...m
}) => (
  <mesh position={p} scale={k} castShadow>
    <sphereGeometry args={[r, 28, 20]} />
    <Clay {...m} />
  </mesh>
);

/** Mittelgelenk für zwei gleich lange Glieder (Ellbogen, Knie) */
const joint = (a: V, b: V, l: number, pole: V): V => {
  const A = v(a),
    d = v(b).sub(A),
    half = Math.min(d.length() / 2, l * 0.999);
  const n = d.clone().normalize(),
    o = v(pole);
  o.addScaledVector(n, -o.dot(n)).normalize();
  return A.addScaledVector(n, half)
    .addScaledVector(o, Math.sqrt(l * l - half * half))
    .toArray() as V;
};
const reach = (a: V, b: V, l: number): V => {
  const d = v(b).sub(v(a));
  return d.length() <= l * 2
    ? b
    : (v(a)
        .addScaledVector(d.normalize(), l * 2 - 0.001)
        .toArray() as V);
};

export type Pose = {
  hip?: V;
  chest?: V;
  head?: V;
  lh?: V;
  rh?: V;
  lf?: V;
  rf?: V;
  elbow?: V;
  knee?: V;
};
/** Männchen, blickt nach +z. Alle Punkte in Metern, l = seine linke Seite (+x) */
export const Man: React.FC<
  { pose?: Pose; p?: V; turn?: number; s?: number; hands?: boolean } & Mat
> = ({ pose = {}, p, turn = 0, s = 1, ...m }) => {
  const {
    hip = [0, 0.86, 0],
    chest = [0, 1.28, 0],
    elbow = [0, -0.4, -1],
    knee = [0, 0, 1],
  } = pose;
  const head = pose.head ?? [chest[0], chest[1] + 0.39, chest[2] + 0.02];
  const limb = (side: number, to: V, kind: "arm" | "leg") => {
    const l = kind === "arm" ? 0.29 : 0.41;
    const from: V =
      kind === "arm"
        ? [chest[0] + side * 0.19, chest[1] + 0.03, chest[2]]
        : [hip[0] + side * 0.09, hip[1], hip[2]];
    const end = reach(from, to, l);
    const pole: V =
      kind === "arm"
        ? [elbow[0] + side * 0.7, elbow[1], elbow[2]]
        : [knee[0] + side * 0.15, knee[1], knee[2]];
    const mid = joint(from, end, l, pole);
    const r = kind === "arm" ? 0.058 : 0.08;
    return (
      <group key={`${kind}${side}`}>
        <Bone a={from} b={mid} r={r * 1.1} r2={r} {...m} />
        <Bone a={mid} b={end} r={r} r2={r * 0.78} {...m} />
        {kind === "arm" ? (
          <>
            <Orb p={end} r={0.064} k={[0.9, 1, 0.8]} {...m} />
            <Orb
              p={[end[0] - side * 0.05, end[1] + 0.01, end[2] + 0.03]}
              r={0.026}
              {...m}
            />
          </>
        ) : (
          <Bone
            a={end}
            b={[end[0] + side * 0.03, end[1] - 0.015, end[2] + 0.15]}
            r={0.062}
            r2={0.055}
            {...m}
          />
        )}
      </group>
    );
  };
  return (
    <group position={p} rotation={[0, turn, 0]} scale={s}>
      <Bone a={hip} b={chest} r={0.15} r2={0.17} {...m} />
      <Bone
        a={[chest[0] - 0.13, chest[1] + 0.03, chest[2]]}
        b={[chest[0] + 0.13, chest[1] + 0.03, chest[2]]}
        r={0.095}
        {...m}
      />
      <Bone a={chest} b={head} r={0.07} {...m} />
      <Orb p={head} r={0.215} {...m} />
      <Orb p={[head[0], head[1] - 0.045, head[2] + 0.212]} r={0.028} {...m} />
      {limb(1, pose.lh ?? [0.27, 0.75, 0.05], "arm")}
      {limb(-1, pose.rh ?? [-0.27, 0.75, 0.05], "arm")}
      {limb(1, pose.lf ?? [0.12, 0.07, 0], "leg")}
      {limb(-1, pose.rf ?? [-0.12, 0.07, 0], "leg")}
    </group>
  );
};

const outline = Array.from({ length: 61 }, (_, i) => {
  const t = (i / 60) * Math.PI * 2;
  return new THREE.Vector2(
    Math.sin(t) ** 3,
    (13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t)) /
      16,
  );
});
const zig = [
  [0, 0.31],
  [0.13, 0.12],
  [-0.17, -0.12],
  [0.12, -0.38],
  [-0.12, -0.62],
  [0, -1.06],
].map(([x, y]) => new THREE.Vector2(x, y));
const heartGeo = (part: "all" | "l" | "r") => {
  const pts =
    part === "all"
      ? outline.filter((_, i) => i < 60 && Math.abs(i - 30) > 3)
      : part === "r"
        ? [...outline.slice(1, 30), ...zig.toReversed()]
        : [...outline.slice(31, 60), ...zig];
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.26,
    bevelSize: part === "all" ? 0.14 : 0.1,
    bevelOffset: part === "all" ? -0.12 : -0.1,
    bevelSegments: 8,
  });
  g.translate(0, 0, -0.06);
  return g;
};
export const Heart: React.FC<
  { part?: "all" | "l" | "r"; p?: V; r?: V; s?: number } & Mat
> = ({
  part = "all",
  p,
  r,
  s = 0.3,
  color = "#d30f1c",
  rough = 0.22,
  ...m
}) => {
  const geo = useMemo(() => heartGeo(part), [part]);
  return (
    <mesh geometry={geo} position={p} rotation={r} scale={s} castShadow>
      <Clay color={color} rough={rough} {...m} />
    </mesh>
  );
};

export const Block: React.FC<{ s: V; p?: V; r?: V } & Mat> = ({
  s,
  p,
  r,
  ...m
}) => (
  <mesh position={p} rotation={r} castShadow receiveShadow>
    <boxGeometry args={s} />
    <Clay {...m} />
  </mesh>
);

/** Weicher Rand, damit der Boden im Schwarz verschwindet */
let fade: THREE.CanvasTexture | null = null;
const floorFade = () => {
  if (fade) return fade;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d")!;
  const g = c.createRadialGradient(128, 128, 10, 128, 128, 126);
  g.addColorStop(0, "white");
  g.addColorStop(0.35, "#999");
  g.addColorStop(1, "black");
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  fade = new THREE.CanvasTexture(canvas);
  return fade;
};

/** Bühne: schwarzer Raum, weißes Hauptlicht, rotes Gegenlicht im Puls */
export const Stage: React.FC<{
  beat: number;
  red?: number;
  children: React.ReactNode;
}> = ({ beat, red = 1, children }) => (
  <>
    <ambientLight intensity={0.22} />
    <spotLight
      position={[1.8, 5, 4]}
      angle={0.55}
      penumbra={1}
      intensity={84}
      castShadow
      shadow-mapSize={[1024, 1024]}
      shadow-bias={-0.0008}
    />
    <pointLight
      position={[-2.6, 1.8, -1.6]}
      color="#ff1020"
      intensity={(16 + beat * 34) * red}
    />
    <pointLight
      position={[2.6, 0.9, -1.6]}
      color="#ff1020"
      intensity={(9 + beat * 24) * red}
    />
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[3.6, 48]} />
      <meshStandardMaterial
        transparent
        alphaMap={floorFade()}
        color="#242428"
        roughness={0.42}
        metalness={0.3}
      />
    </mesh>
    {children}
  </>
);
