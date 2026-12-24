import { Ball, bend, Loft, type Paint, type Ring, type V } from "./loft";

const TAU = Math.PI * 2;
type Leg = {
  z: number;
  y: number;
  x: number;
  r: number;
  paw: number;
  back?: boolean;
};
type Spec = {
  body: Ring[];
  head: Ring[];
  legs: Leg[];
  stride: number;
  lift: number;
  ear: [V, number];
  eye: V;
  earColor: string;
  iris?: string;
  nose: [V, number];
  paint: Paint;
  tail?: (t: number) => Ring[];
  detail?: [number, number];
};

/** Vierbeiner mit Schritt- oder Laufzyklus. `c` = Zyklen seit Start */
const Quadruped: React.FC<{
  spec: Spec;
  c: number;
  run?: boolean;
  low?: number;
}> = ({ spec, c, run, low = 0 }) => {
  const [n, m] = spec.detail ?? [44, 24];
  const bob = Math.sin(c * TAU * (run ? 1 : 2)) * (run ? 0.09 : 0.02);
  const pitch = run ? Math.sin(c * TAU + 0.8) * 0.1 : 0;
  const nod = Math.sin(c * TAU * 2 + 0.6) * (run ? 0.05 : 0.03) - low;
  const flex = (r: Ring): Ring => [
    r[0] + (run ? 0 : Math.sin(c * TAU + r[2] * 1.6) * 0.02),
    r[1] +
      bob +
      r[2] * pitch +
      (run ? Math.cos(c * TAU) * 0.05 * (1 - r[2] * r[2]) : 0),
    r[2],
    r[3],
    r[4],
  ];
  const pivot = spec.head[0];
  const tip = (p: V): V => [
    p[0],
    p[1] + bob + p[2] * pitch + nod * (p[2] - pivot[2]) * 1.6,
    p[2],
  ];
  const phases = run ? [0.5, 0.62, 0, 0.12] : [0.25, 0.75, 0, 0.5];
  return (
    <group>
      <Loft rings={spec.body.map(flex)} n={n} m={m} paint={spec.paint} />
      <Loft
        rings={spec.head.map(
          (r) => [...tip([r[0], r[1], r[2]]), r[3], r[4]] as Ring,
        )}
        n={Math.round(n * 0.6)}
        m={m}
        paint={spec.paint}
      />
      {spec.legs.map((leg, i) => {
        const ph = (((c + phases[i]) % 1) + 1) % 1,
          stance = run ? 0.42 : 0.64;
        const k = ph < stance ? ph / stance : (ph - stance) / (1 - stance);
        const up = ph < stance ? 0 : Math.sin(k * Math.PI);
        const dz =
          (ph < stance ? 0.5 - k : k - 0.5) * spec.stride * (run ? 1.7 : 1);
        const hip = flex([leg.x, leg.y, leg.z, 0, 0]);
        const foot: V = [
          leg.x * 0.92,
          leg.paw * 0.75 + up * spec.lift * (run ? 1.7 : 1),
          leg.z + dz + (leg.back ? -0.04 : 0.02),
        ];
        const L = Math.max(
          Math.hypot(hip[1] - foot[1], hip[2] - foot[2]) / 2 + 0.012,
          (leg.y - leg.paw * 0.4) * 0.53,
        );
        const knee = bend([hip[0], hip[1], hip[2]], foot, L, leg.back ? -1 : 1);
        const r = leg.r,
          toe = 1 - up * 0.6;
        return (
          <Loft
            key={i}
            n={26}
            m={14}
            paint={spec.paint}
            rings={[
              [hip[0] * 0.8, hip[1] + r * 0.7, hip[2], r * 0.75, r * 1.25],
              [
                hip[0],
                (hip[1] * 2 + knee[1]) / 3,
                (hip[2] * 2 + knee[2]) / 3,
                r,
                r * 1.3,
              ],
              [knee[0], knee[1], knee[2], r * 0.66, r * 0.8],
              [
                foot[0],
                foot[1] + leg.paw * 1.6,
                foot[2] - leg.paw * 0.3,
                r * 0.5,
                r * 0.55,
              ],
              [
                foot[0],
                foot[1] + leg.paw * 0.3,
                foot[2] + leg.paw * 0.2,
                leg.paw * 0.95,
                leg.paw * 0.9,
              ],
              [
                foot[0],
                foot[1] - leg.paw * 0.1 * toe,
                foot[2] + leg.paw * 1.5,
                leg.paw * 0.85,
                leg.paw * 0.55,
              ],
            ]}
          />
        );
      })}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Ball
            p={tip([spec.ear[0][0] * s, spec.ear[0][1], spec.ear[0][2]])}
            r={spec.ear[1]}
            k={[1, 1.1, 0.55]}
            color={spec.earColor}
          />
          <Ball
            p={tip([spec.eye[0] * s, spec.eye[1], spec.eye[2]])}
            r={0.03}
            color={spec.iris ?? "#050505"}
          />
          {spec.iris ? (
            <Ball
              p={tip([
                spec.eye[0] * s * 1.04,
                spec.eye[1] + 0.004,
                spec.eye[2] + 0.018,
              ])}
              r={0.019}
              color="#050505"
            />
          ) : null}
        </group>
      ))}
      <Ball
        p={tip(spec.nose[0])}
        r={spec.nose[1]}
        k={[1.2, 0.8, 0.8]}
        color="#0a0a0a"
      />
      {spec.tail ? (
        <Loft rings={spec.tail(c).map(flex)} n={24} m={12} paint={spec.paint} />
      ) : null}
    </group>
  );
};

const legs = (
  x: number,
  front: number,
  back: number,
  y: number,
  r: number,
  paw: number,
): Leg[] => [
  { x, y, z: front, r, paw },
  { x: -x, y, z: front, r, paw },
  { x, y, z: back, r: r * 1.12, paw, back: true },
  { x: -x, y, z: back, r: r * 1.12, paw, back: true },
];

const bearBody: Ring[] = (
  [
    [0, 0.8, -1, 0.12, 0.14],
    [0, 0.86, -0.84, 0.3, 0.33],
    [0, 0.86, -0.45, 0.38, 0.38],
    [0, 0.83, 0.05, 0.39, 0.4],
    [0, 0.93, 0.5, 0.36, 0.42],
    [0, 0.95, 0.8, 0.28, 0.34],
    [0, 0.93, 0.98, 0.2, 0.24],
  ] as Ring[]
).map(([x, y, z, w, h]) => [x, y + 0.12, z, w, h]);
const BEAR: Spec = {
  earColor: "#6b4124",
  body: bearBody,
  head: [
    [0, 1.06, 0.72, 0.22, 0.27],
    [0, 1.08, 0.98, 0.26, 0.285],
    [0, 1.05, 1.16, 0.245, 0.24],
    [0, 0.985, 1.3, 0.155, 0.15],
    [0, 0.95, 1.42, 0.125, 0.115],
    [0, 0.935, 1.49, 0.1, 0.09],
  ],
  legs: legs(0.24, 0.55, -0.62, 0.9, 0.16, 0.11),
  stride: 0.5,
  lift: 0.14,
  ear: [[0.19, 1.31, 1.02], 0.085],
  eye: [0.14, 1.08, 1.29],
  nose: [[0, 0.965, 1.505], 0.052],
  paint: (p) => (p.y < 0.42 ? "#4a2c18" : p.z > 1.29 ? "#a8794e" : "#7d4e2c"),
};
const POLAR: Spec = {
  ...BEAR,
  earColor: "#e9e6dd",
  head: [
    [0, 1.07, 0.66, 0.21, 0.26],
    [0, 1.1, 0.98, 0.185, 0.21],
    [0, 1.12, 1.22, 0.185, 0.185],
    [0, 1.09, 1.38, 0.14, 0.135],
    [0, 1.05, 1.52, 0.1, 0.095],
    [0, 1.04, 1.6, 0.078, 0.072],
  ],
  ear: [[0.14, 1.28, 1.16], 0.05],
  eye: [0.125, 1.14, 1.36],
  nose: [[0, 1.06, 1.615], 0.042],
  paint: () => "#f3f1ea",
};
const catBody: Ring[] = [
  [0, 0.8, -0.95, 0.1, 0.12],
  [0, 0.82, -0.78, 0.2, 0.24],
  [0, 0.8, -0.35, 0.215, 0.255],
  [0, 0.78, 0.1, 0.22, 0.27],
  [0, 0.83, 0.52, 0.225, 0.29],
  [0, 0.88, 0.78, 0.17, 0.22],
  [0, 0.92, 0.95, 0.12, 0.15],
];
const catHead: Ring[] = [
  [0, 0.88, 0.7, 0.15, 0.19],
  [0, 0.95, 0.93, 0.17, 0.19],
  [0, 0.985, 1.08, 0.225, 0.215],
  [0, 0.97, 1.21, 0.205, 0.19],
  [0, 0.925, 1.31, 0.145, 0.125],
  [0, 0.91, 1.37, 0.11, 0.095],
];
const catTail = (c: number): Ring[] =>
  Array.from({ length: 7 }, (_, i) => [
    Math.sin(c * TAU + i * 0.7) * 0.05 * i,
    0.86 - i * 0.075 + Math.max(0, i - 3) * 0.105,
    -0.88 - i * 0.16,
    0.055 - i * 0.003,
    0.055 - i * 0.003,
  ]);
const wob = (x: number, y: number, z: number) =>
  Math.sin(x * 9 + z * 5) +
  Math.sin(y * 13 + z * 3.1) +
  Math.sin(z * 17 + y * 6);
const TIGER: Spec = {
  iris: "#ffe27a",
  earColor: "#c8752a",
  body: catBody,
  head: catHead,
  legs: legs(0.14, 0.56, -0.62, 0.72, 0.105, 0.085),
  stride: 0.55,
  lift: 0.12,
  ear: [[0.165, 1.175, 1.03], 0.075],
  eye: [0.14, 1.055, 1.255],
  nose: [[0, 0.945, 1.385], 0.036],
  tail: catTail,
  detail: [130, 48],
  paint: (p, a) => {
    const under = Math.sin(a) < -0.62 || (p.z > 1.26 && p.y < 0.93);
    const s = Math.sin(p.z * 33 + wob(p.x, p.y, p.z) * 0.55);
    return p.z < 1.24 && s > (under ? 0.86 : 0.52)
      ? "#0c0806"
      : under
        ? "#f4e9da"
        : "#e08a2e";
  },
};
const LEOPARD: Spec = {
  ...TIGER,
  earColor: "#c99a4e",
  paint: (p, a) => {
    const g = 0.105,
      y = (p.y < 0.55 ? p.y : a * 0.255) + 5,
      z = p.z + 5;
    const row = Math.floor(y / g),
      cell = Math.floor(z / g + (row % 2) * 0.5),
      h = (n: number) => {
        const x = Math.sin(row * 127.1 + cell * 311.7 + n) * 43758.5;
        return x - Math.floor(x) - 0.5;
      };
    const d =
      Math.hypot(
        ((z / g + (row % 2) * 0.5) % 1) - 0.5 + h(1) * 0.42,
        ((y / g) % 1) - 0.5 + h(2) * 0.42,
      ) *
      (1 + h(3) * 0.5);
    const head = p.z > 0.95 || p.y < 0.45;
    return (head ? p.z < 1.27 && d < 0.25 : d > 0.2 && d < 0.36)
      ? "#140c07"
      : Math.sin(a) < -0.7
        ? "#f6eddd"
        : head || d >= 0.36
          ? "#e8b765"
          : "#c98a3a";
  },
};

type P = { c: number; run?: boolean; low?: number };
export const Bear: React.FC<P> = (p) => <Quadruped spec={BEAR} {...p} />;
export const PolarBear: React.FC<P> = (p) => <Quadruped spec={POLAR} {...p} />;
export const Tiger: React.FC<P> = (p) => <Quadruped spec={TIGER} {...p} />;
export const Leopard: React.FC<P> = (p) => <Quadruped spec={LEOPARD} {...p} />;

const MAMMOTH: Spec = {
  earColor: "#5a3820",
  body: [
    [0, 1.1, -1.05, 0.16, 0.2],
    [0, 1.15, -0.88, 0.36, 0.42],
    [0, 1.2, -0.45, 0.47, 0.5],
    [0, 1.3, 0.05, 0.5, 0.56],
    [0, 1.46, 0.5, 0.45, 0.6],
    [0, 1.45, 0.8, 0.33, 0.44],
    [0, 1.45, 0.98, 0.2, 0.26],
  ],
  head: [
    [0, 1.5, 0.66, 0.26, 0.32],
    [0, 1.68, 0.93, 0.3, 0.38],
    [0, 1.66, 1.16, 0.29, 0.36],
    [0, 1.52, 1.32, 0.21, 0.27],
    [0, 1.36, 1.4, 0.15, 0.17],
  ],
  legs: legs(0.3, 0.55, -0.62, 1.05, 0.2, 0.17),
  stride: 0.42,
  lift: 0.1,
  ear: [[0.31, 1.6, 0.98], 0.12],
  eye: [0.235, 1.6, 1.28],
  nose: [[0, 1.4, 1.36], 0.02],
  paint: (p) =>
    Math.sin(p.z * 60 + p.x * 40 + Math.sin(p.y * 11) * 2) > 0.5
      ? "#5a3820"
      : "#6f4729",
};
export const Mammoth: React.FC<P> = ({ c }) => {
  const sw = Math.sin(c * TAU) * 0.08;
  return (
    <group>
      <Quadruped spec={MAMMOTH} c={c} />
      <Loft
        paint={MAMMOTH.paint}
        rings={[
          [0, 1.45, 1.36, 0.15, 0.17],
          [0, 1.15, 1.52, 0.12, 0.13],
          [sw * 0.5, 0.8, 1.58, 0.095, 0.1],
          [sw, 0.48, 1.6, 0.075, 0.08],
          [sw * 1.4, 0.3, 1.72, 0.06, 0.065],
          [sw * 1.5, 0.33, 1.86, 0.045, 0.05],
        ]}
      />
      {[-1, 1].map((s) => (
        <Loft
          key={s}
          color="#f3ead2"
          rough={0.35}
          rings={[
            [s * 0.16, 1.32, 1.34, 0.07, 0.07],
            [s * 0.3, 1.0, 1.62, 0.066, 0.066],
            [s * 0.44, 0.78, 1.98, 0.056, 0.056],
            [s * 0.42, 0.86, 2.3, 0.042, 0.042],
            [s * 0.26, 1.1, 2.42, 0.02, 0.02],
          ]}
        />
      ))}
      {[-1, 1].map((s) =>
        Array.from({ length: 13 }, (_, i) => (
          <Loft
            key={`${s}${i}`}
            n={8}
            m={6}
            paint={MAMMOTH.paint}
            rings={[
              [s * 0.43, 1.12, -0.85 + i * 0.125, 0.05, 0.08],
              [s * 0.42, 0.8, -0.87 + i * 0.125 + sw * 0.2, 0.035, 0.07],
              [
                s * 0.37,
                0.56 + (i % 3) * 0.05,
                -0.9 + i * 0.125 + sw * 0.5,
                0.01,
                0.02,
              ],
            ]}
          />
        )),
      )}
    </group>
  );
};

/** Robbe, schwimmt in Richtung +z */
export const Seal: React.FC<{ c: number }> = ({ c }) => {
  const w = (z: number) => Math.sin(c * TAU - z * 2.2) * 0.07 * (1 - z);
  const R = (z: number, wd: number, h: number): Ring => [0, w(z), z, wd, h];
  const paint: Paint = (p, a) =>
    Math.sin(p.z * 23 + p.x * 17) * Math.sin(p.x * 31 + p.z * 9) > 0.55
      ? "#4f545c"
      : Math.sin(a) < -0.4
        ? "#d9dce0"
        : "#8f959e";
  return (
    <group>
      <Loft
        paint={paint}
        n={60}
        m={30}
        rings={[
          R(-0.95, 0.05, 0.045),
          R(-0.75, 0.12, 0.11),
          R(-0.35, 0.27, 0.25),
          R(0.1, 0.34, 0.32),
          R(0.5, 0.25, 0.25),
          R(0.72, 0.18, 0.18),
          R(0.88, 0.175, 0.17),
          R(1.0, 0.12, 0.115),
          R(1.07, 0.075, 0.07),
        ]}
      />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Loft
            paint={paint}
            rings={[
              [s * 0.22, w(0.35) - 0.12, 0.38, 0.05, 0.1],
              [
                s * (0.42 + Math.cos(c * TAU) * 0.05),
                w(0.3) - 0.24 - Math.sin(c * TAU) * 0.07,
                0.24,
                0.03,
                0.09,
              ],
              [
                s * 0.52,
                w(0.2) - 0.32 - Math.sin(c * TAU) * 0.12,
                0.08,
                0.015,
                0.05,
              ],
            ]}
          />
          <Loft
            paint={paint}
            rings={[
              [s * 0.03, w(-0.9), -0.9, 0.05, 0.05],
              [s * 0.12, w(-1.1), -1.12, 0.07, 0.025],
              [s * 0.2, w(-1.35), -1.34, 0.09, 0.012],
            ]}
          />
          <Ball
            p={[s * 0.115, w(0.9) + 0.075, 0.93]}
            r={0.042}
            color="#050505"
          />
          <Ball p={[s * 0.035, w(1) - 0.01, 1.055]} r={0.035} color="#c9cdd2" />
        </group>
      ))}
      <Ball p={[0, w(1) + 0.03, 1.085]} r={0.026} color="#0a0a0a" />
    </group>
  );
};

export const Salmon: React.FC<{ c: number }> = ({ c }) => {
  const x = (z: number) => Math.sin(c * TAU - z * 4) * 0.05 * (0.6 - z);
  return (
    <group>
      <Loft
        paint={(p, a) => (Math.sin(a) > 0.35 ? "#8c3b2e" : "#f0b8a0")}
        rings={[
          [x(-0.34), 0, -0.34, 0.014, 0.03],
          [x(-0.2), 0, -0.2, 0.035, 0.065],
          [x(0), 0, 0, 0.055, 0.105],
          [x(0.2), 0, 0.2, 0.05, 0.09],
          [x(0.36), -0.01, 0.36, 0.02, 0.035],
        ]}
      />
      <Loft
        n={10}
        m={8}
        color="#a04534"
        rings={[
          [x(-0.34), 0, -0.33, 0.01, 0.025],
          [x(-0.42), 0, -0.42, 0.008, 0.09],
          [x(-0.47), 0, -0.47, 0.004, 0.12],
        ]}
      />
      <Loft
        n={8}
        m={8}
        color="#a04534"
        rings={[
          [0, 0.1, 0.06, 0.008, 0.05],
          [0, 0.17, 0, 0.005, 0.02],
        ]}
      />
    </group>
  );
};
