import { useMemo } from "react";
import { random } from "remotion";
import * as THREE from "three";
import {
  Block,
  Bone,
  Clay,
  Heart,
  lerp,
  Man,
  Orb,
  type Pose,
  type V,
} from "./world";

/** k = Fortschritt der Szene 0..1, t = Sekunden seit Szenenbeginn, b = Herzschlag 0..1 */
export type SceneProps = {
  k: number;
  t: number;
  b: number;
  at: (word: number) => number;
};
type Scene = {
  cam: [V, V, number];
  to?: V;
  red?: number;
  el: React.FC<SceneProps>;
};

const ramp = (t: number, a: number, len: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / len));
  return x * x * (3 - 2 * x);
};
const SAD: Pose = {
  hip: [0, 0.6, 0],
  chest: [0, 1, 0.13],
  head: [0.02, 1.32, 0.34],
  lh: [0.2, 0.68, 0.42],
  rh: [-0.2, 0.68, 0.42],
  lf: [0.2, 0.07, 0.42],
  rf: [-0.16, 0.07, 0.5],
  elbow: [0, -0.2, -1],
};
const sad = (t: number): Pose => ({
  ...SAD,
  chest: [0, 1 + Math.sin(t * 1.7) * 0.008, 0.13],
  head: [
    0.02 + Math.sin(t * 0.8) * 0.02,
    1.32 + Math.sin(t * 1.7) * 0.012,
    0.34,
  ],
});

const Chain: React.FC<{ a: V; b: V; n?: number; sag?: number }> = ({
  a,
  b,
  n = 11,
  sag = 0.12,
}) => (
  <>
    {Array.from({ length: n }, (_, i) => {
      const k = (i + 0.5) / n,
        p = lerp(a, b, k);
      p[1] -= Math.sin(k * Math.PI) * sag;
      return (
        <mesh
          key={i}
          position={p}
          rotation={[i % 2 ? Math.PI / 2 : 0, 0, 0]}
          scale={[1.35, 0.85, 1]}
          castShadow
        >
          <torusGeometry args={[0.05, 0.014, 8, 16]} />
          <Clay color="#85858c" rough={0.25} />
        </mesh>
      );
    })}
  </>
);

const Hook: React.FC<SceneProps> = ({ t, b }) => (
  <>
    <Block s={[0.5, 0.5, 0.5]} p={[0, 0.25, -0.05]} color="#3a3a3f" />
    <Man pose={sad(t)} />
    <Heart
      p={[-0.52, 0.34, 0.24]}
      r={[-0.15, 0.25, 0.22]}
      s={0.3 * (1 + b * 0.07)}
      glow="#ff0010"
      power={b * 0.7}
    />
  </>
);

/** 1: Das Herz wird hingehalten und immer wieder weggezogen */
const Hope: React.FC<SceneProps> = ({ t, b }) => {
  const near = 0.5 + 0.5 * Math.tanh(Math.sin(t * 2.1 + 0.6) * 3);
  const h: V = [0.12 + (1 - near) * 0.42, 1.12 + (1 - near) * 0.55, 0.25];
  return (
    <>
      <Man
        p={[-0.62, 0, 0]}
        turn={Math.PI / 2}
        pose={{
          chest: [0, 1.26, 0.06 + near * 0.05],
          lh: [0.1, 1.2, 0.5 + near * 0.08],
          rh: [-0.1, 1.16, 0.5 + near * 0.08],
          lf: [0.12, 0.07, 0.12],
          rf: [-0.12, 0.07, -0.16],
        }}
      />
      <Man
        p={[0.72, 0, 0]}
        turn={-Math.PI / 2 + (1 - near) * 0.5}
        pose={{
          lh: [0.12, 1.1 + (1 - near) * 0.6, 0.42 - (1 - near) * 0.2],
          rh: [-0.12, 1.1 + (1 - near) * 0.6, 0.42 - (1 - near) * 0.2],
        }}
        color="#4a4a50"
      />
      <Heart
        p={h}
        r={[0, -0.2, 0]}
        s={0.2 * (1 + b * 0.1)}
        glow="#ff0010"
        power={near * 0.9}
      />
    </>
  );
};

/** 2: Schmerz strahlt von der Brust in den Kopf */
const Pain: React.FC<SceneProps> = ({ t, b, at }) => {
  const hurt = ramp(t, at(6), 0.6);
  const bend = 0.12 + hurt * 0.16;
  return (
    <>
      <Man
        pose={{
          hip: [0, 0.8, -0.06],
          chest: [0, 1.17, bend],
          head: [0, 1.5, bend + 0.18],
          lh: [0.05, 1.18, bend + 0.24],
          rh: [-0.06, 1.12, bend + 0.24],
          lf: [0.17, 0.07, 0],
          rf: [-0.15, 0.07, 0.1],
        }}
      />
      <pointLight
        position={[0, 1.2, 0.75]}
        color="#ff0818"
        intensity={2 + b * 9}
      />
      <Orb
        p={[0, 1.17, bend + 0.27]}
        r={0.05 + b * 0.05}
        color="#ff2030"
        glow="#ff0818"
        power={3}
      />
      {[0, 1, 2].map((i) => {
        const x = (t * 0.7 + i / 3) % 1;
        return (
          <mesh
            key={i}
            position={[0, 1.2 + x * 0.32, bend + 0.2]}
            rotation={[0.25, 0, 0]}
          >
            <torusGeometry
              args={[0.1 + x * 0.75, 0.007 + (1 - x) * 0.012, 8, 48]}
            />
            <Clay
              color="#ff1020"
              glow="#ff0818"
              power={2.5 * (1 - x)}
              opacity={1 - x}
            />
          </mesh>
        );
      })}
    </>
  );
};

/** 3: Zwei Figuren reißen an einer Kette und schnellen zurück */
const Bond: React.FC<SceneProps> = ({ t }) => {
  const pull = Math.abs(Math.sin(t * 1.35)) ** 0.7;
  const x = 0.42 + pull * 0.34;
  const hand = x - 0.36;
  const pose = (s: number): Pose => ({
    hip: [0, 0.82, -pull * 0.1],
    chest: [0, 1.2, -pull * 0.22],
    head: [0, 1.58, -pull * 0.25],
    lh: [0.09 * s, 1.08, 0.36],
    rh: [-0.09 * s, 1.08, 0.36],
    lf: [0.13, 0.07, 0.18],
    rf: [-0.13, 0.07, -0.1],
  });
  return (
    <>
      <Man p={[-x, 0, 0]} turn={Math.PI / 2} pose={pose(1)} />
      <Man p={[x, 0, 0]} turn={-Math.PI / 2} pose={pose(1)} />
      <Chain
        a={[-hand, 1.08, 0]}
        b={[hand, 1.08, 0]}
        n={9}
        sag={0.2 * (1 - pull)}
      />
      <Heart
        p={[0, 1.08 - 0.2 * (1 - pull) - 0.17, 0.03]}
        s={0.13}
        glow="#ff0010"
        power={pull}
      />
    </>
  );
};

/** 4: Warten auf die Nachricht, Herzen steigen auf */
const Dopamine: React.FC<SceneProps> = ({ t, b }) => (
  <>
    <Man
      p={[-0.38, 0, 0.1]}
      turn={0.95}
      pose={{
        chest: [0, 1.25, 0.05],
        head: [0, 1.62, 0.12],
        lh: [0.12, 1.24, 0.46],
        rh: [-0.16, 1.02, 0.4],
      }}
    />
    <group position={[0.46, 0.98, 0.05]} rotation={[0, -0.45, 0.05]}>
      <Block s={[0.68, 1.36, 0.07]} color="#17171a" rough={0.2} />
      <Block
        s={[0.6, 1.26, 0.01]}
        p={[0, 0, 0.038]}
        color="#2a0508"
        glow="#c00a18"
        power={0.35 + b * 0.8}
      />
      <Heart
        p={[0, 0.08, 0.07]}
        s={0.17 * (1 + b * 0.22)}
        glow="#ff0818"
        power={1.2}
      />
      {[-0.36, -0.46].map((y, i) => (
        <Block
          key={y}
          s={[0.36 - i * 0.12, 0.045, 0.01]}
          p={[0, y, 0.046]}
          color="#ff8890"
          glow="#ff5060"
          power={0.7}
        />
      ))}
    </group>
    <pointLight
      position={[0.3, 1.2, 0.8]}
      color="#ff1828"
      intensity={2 + b * 7}
    />
    {Array.from({ length: 16 }, (_, i) => {
      const x = (t * 0.3 + random(`d${i}`)) % 1;
      return (
        <Heart
          key={i}
          p={[
            0.4 + Math.sin(i * 2 + t) * 0.35 - x * 0.35,
            0.9 + x * 1.7,
            0.25 + random(`z${i}`) * 0.4,
          ]}
          r={[0, t + i, 0]}
          s={0.055 * Math.sin(Math.PI * x)}
          glow="#ff0818"
          power={1.3}
        />
      );
    })}
  </>
);

/** 5: Herzen regnen, eines davon ist eine Bombe */
const LoveBomb: React.FC<SceneProps> = ({ t, b, at }) => {
  const fuse = ramp(t, at(8), 0.5);
  return (
    <>
      <Man
        pose={{
          lh: [0.4, 1.2 + Math.sin(t * 3) * 0.03, 0.22],
          rh: [-0.4, 1.2 + Math.cos(t * 3) * 0.03, 0.22],
          head: [0, 1.67, -0.02],
          elbow: [0, -1, 0],
        }}
      />
      {Array.from({ length: 46 }, (_, i) => {
        const a = random(`a${i}`) * Math.PI * 2,
          r = 0.42 + random(`r${i}`) * 0.75;
        const rest = 0.12 + random(`h${i}`) * 0.42 * (1.25 - r);
        const y = Math.max(rest, 3.4 - Math.max(0, t - i * 0.12) ** 2 * 3.2);
        const spin = y > rest ? t * 2 : 0;
        return (
          <Heart
            key={i}
            p={[Math.cos(a) * r, y, Math.sin(a) * r * 0.8]}
            r={[random(`x${i}`) - 0.5 + spin, a + spin, random(`y${i}`) - 0.5]}
            s={0.1 + random(`s${i}`) * 0.06}
          />
        );
      })}
      <group position={[0, 0.52, 0.95]} scale={0.2 + fuse * 0.12}>
        <Heart
          s={1}
          color={fuse > 0.5 ? "#16161a" : "#d30f1c"}
          glow="#ff0010"
          power={fuse * b * 1.2}
        />
        <Bone a={[0, 0.5, 0]} b={[0.14, 0.98, 0]} r={0.045} color="#b9a48a" />
        {fuse > 0
          ? Array.from({ length: 10 }, (_, i) => {
              const x = (t * 3 + i / 10) % 1,
                a = i * 2.4;
              return (
                <Orb
                  key={i}
                  p={[
                    0.14 + Math.cos(a) * x * 0.55,
                    1 + Math.sin(a) * x * 0.55,
                    0,
                  ]}
                  r={0.06 * (1 - x)}
                  color="#ffb050"
                  glow="#ff6010"
                  power={4}
                />
              );
            })
          : null}
      </group>
      {fuse > 0 ? (
        <pointLight
          position={[0.05, 0.95, 1.2]}
          color="#ff5a18"
          intensity={fuse * (2 + random(`f${Math.floor(t * 20)}`) * 4)}
        />
      ) : null}
    </>
  );
};

/** 6: Schattenfiguren zeigen auf ihn, er löst sich langsam auf */
const Gaslight: React.FC<SceneProps> = ({ t, k }) => (
  <>
    <Man
      extra={0.08 + 0.3 * k + Math.sin(t * 5) * 0.05}
      pose={{
        chest: [Math.sin(t * 2) * 0.03, 1.22, 0.05],
        head: [Math.sin(t * 2) * 0.05, 1.56, 0.12],
        lh: [0.23, 1.55, 0.15],
        rh: [-0.23, 1.55, 0.15],
        elbow: [0, -0.3, 0.6],
      }}
    />
    {Array.from({ length: 5 }, (_, i) => {
      const a = ((i - 2) / 5) * 4.1 + Math.PI + Math.sin(t * 0.6) * 0.12,
        r = 1.12 - k * 0.22;
      return (
        <Man
          key={i}
          p={[Math.sin(a) * r, 0, Math.cos(a) * r]}
          turn={a + Math.PI}
          s={1.12}
          color="#1a0306"
          rough={0.35}
          pose={{ chest: [0, 1.26, 0.06], rh: [-0.08, 1.33, 0.62] }}
        />
      );
    })}
  </>
);

/** 7: Zwei halten am Herz fest, es zerreißt */
const Loss: React.FC<SceneProps> = ({ t, b, at }) => {
  const gap = ramp(t, at(6), 1.1) * 0.13 + Math.sin(t * 26) * 0.004;
  const pose: Pose = {
    hip: [0, 0.82, -0.08],
    chest: [0, 1.2, -0.12],
    head: [0, 1.58, -0.12],
    lh: [0.02, 1.14, 0.36],
    rh: [-0.02, 1.0, 0.36],
    lf: [0.13, 0.07, 0.2],
    rf: [-0.13, 0.07, -0.14],
  };
  return (
    <>
      <Man p={[-0.68 - gap, 0, 0]} turn={Math.PI / 2} pose={pose} />
      <Man p={[0.68 + gap, 0, 0]} turn={-Math.PI / 2} pose={pose} />
      <Heart
        part="l"
        p={[-gap - 0.012, 1.12, 0.04]}
        r={[0, 0, gap * 0.8]}
        s={0.32}
        glow="#ff0010"
        power={b * 0.7}
      />
      <Heart
        part="r"
        p={[gap + 0.012, 1.12, 0.04]}
        r={[0, 0, -gap * 0.8]}
        s={0.32}
        glow="#ff0010"
        power={b * 0.7}
      />
      {Array.from({ length: 18 }, (_, i) => {
        const x = Math.max(0, t - at(6) - 0.2 - random(`l${i}`) * 0.5);
        return x > 0 ? (
          <Block
            key={i}
            s={[0.03, 0.03, 0.02]}
            p={[
              (random(`q${i}`) - 0.5) * (0.1 + x * 0.5),
              Math.max(0.02, 1.1 + (random(`w${i}`) - 0.5) * 0.4 - x * x * 1.8),
              0.1 + x * random(`e${i}`) * 0.4,
            ]}
            r={[x * 5, x * 4, i]}
            color="#d30f1c"
            rough={0.2}
          />
        ) : null;
      })}
    </>
  );
};

/** Schwarzes Rankengewirr, wächst mit `grow` */
const Vines: React.FC<{ grow: number; t: number }> = ({ grow, t }) => {
  const geos = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => {
        const r = (n: string) => random(`v${i}${n}`);
        const pts = Array.from({ length: 26 }, (__, j) => {
          const k = j / 25,
            a = r("a") * 6.28 + k * (6 + r("t") * 7) * (i % 2 ? 1 : -1);
          const y = 0.62 + r("y") * 0.45 + k * (0.55 + r("h") * 0.45);
          const rad =
            (y > 1.42 ? 0.25 : 0.24) +
            r("d") * 0.08 +
            Math.sin(k * 19 + i) * 0.03;
          return new THREE.Vector3(
            Math.cos(a) * rad,
            y,
            0.06 + Math.sin(a) * rad * 0.95,
          );
        });
        return new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(pts),
          130,
          0.011 + r("w") * 0.016,
          6,
        );
      }),
    [],
  );
  return (
    <group rotation={[0, Math.sin(t * 0.7) * 0.1, 0]}>
      {geos.map((g, i) => (
        <mesh
          key={i}
          geometry={g}
          castShadow
          onUpdate={(m) =>
            m.geometry.setDrawRange(
              0,
              Math.floor(
                130 * Math.min(1, Math.max(0, grow * 1.6 - (i / 22) * 0.6)),
              ) * 36,
            )
          }
        >
          <Clay color="#0b0b0d" rough={0.3} />
        </mesh>
      ))}
    </group>
  );
};
/** 8: Stress schnürt ihn ein */
const Stress: React.FC<SceneProps> = ({ t, k, b }) => {
  const j = Math.sin(t * 40) * 0.006;
  return (
    <>
      <Man
        pose={{
          chest: [j, 1.22, 0.04],
          head: [j * 2, 1.58, 0.08],
          lh: [0.22, 1.6, 0.12],
          rh: [-0.22, 1.6, 0.12],
          elbow: [0, -0.3, 0.5],
        }}
      />
      <Vines key={Math.floor(t * 30)} grow={0.12 + k * 1.1} t={t} />
      <pointLight position={[0, 1.7, 1]} color="#ff0818" intensity={b * 6} />
    </>
  );
};

/** 9: Er hält das schöne Bild vor die dunkle Wahrheit */
const Dissonance: React.FC<SceneProps> = ({ t, b, at }) => {
  const up = ramp(t, at(7), 0.8);
  const y = 0.95 + up * 0.52;
  return (
    <>
      <Man
        p={[0.12, 0, -0.75]}
        s={1.42 + Math.sin(t) * 0.01}
        color="#120205"
        rough={0.3}
        pose={{
          lh: [0.42, 1.25 + Math.sin(t * 2) * 0.02, 0.35],
          rh: [-0.42, 1.25 + Math.cos(t * 2) * 0.02, 0.35],
          head: [0, 1.62, 0.14],
          elbow: [0, 0.6, 0],
        }}
      />
      {[-1, 1].map((s) => (
        <Orb
          key={s}
          p={[0.12 + s * 0.09, 2.34, -0.28]}
          r={0.028}
          color="#ff1020"
          glow="#ff0818"
          power={4 + b * 4}
        />
      ))}
      <Man
        p={[-0.66, 0, 0.2]}
        turn={1.9}
        s={0.92}
        pose={{
          chest: [0, 1.28, 0.03],
          head: [0, 1.66, 0.08 - up * 0.04],
          lh: [0.2, y, 0.4],
          rh: [-0.2, y, 0.4],
        }}
      />
      <group
        position={[0.02, y * 0.92 + 0.1, 0.1]}
        rotation={[-0.05, 0.05, Math.sin(t * 1.5) * 0.03]}
      >
        <Block s={[0.62, 0.74, 0.05]} color="#e9e4da" />
        <Block
          s={[0.5, 0.62, 0.02]}
          p={[0, 0, 0.026]}
          color="#fff4f0"
          glow="#ffb0a8"
          power={0.35}
        />
        <Heart
          p={[0, 0.02, 0.06]}
          s={0.17 * (1 + b * 0.08)}
          glow="#ff0818"
          power={0.5}
        />
      </group>
    </>
  );
};

/** 10: Marionette an einer riesigen Hand */
const Puppet: React.FC<SceneProps> = ({ t }) => {
  const s = (i: number) => Math.sin(t * 2.4 + i * 1.7) * 0.07;
  const H: V = [0, 2.42, 0.05];
  const tips: V[] = [
    [-0.62, 2.12 + s(0), 0.3],
    [-0.3, 2.08 + s(1), 0.42],
    [0.02, 2.06 + s(2), 0.46],
    [0.34, 2.08 + s(3), 0.4],
    [0.62, 2.2 + s(4), 0.16],
  ];
  const lh: V = [0.46, 1.22 + s(3) * 2.2, 0.2],
    rh: V = [-0.46, 1.3 + s(0) * 2.2, 0.2];
  const lf: V = [0.18, 0.12 + Math.max(0, s(4)) * 1.6, 0.05],
    rf: V = [-0.16, 0.12 + Math.max(0, s(1)) * 1.6, 0.05];
  const head: V = [s(2) * 0.4, 1.55 + s(2) * 0.3, 0.1];
  const ends: V[] = [
    rh,
    [-0.16, 0.6 + Math.max(0, s(1)), 0.2],
    [head[0], head[1] + 0.2, head[2]],
    lh,
    [0.2, 0.6 + Math.max(0, s(4)), 0.2],
  ];
  const skin = { color: "#b3101d", rough: 0.4 };
  return (
    <>
      <Man
        pose={{
          hip: [0, 0.84, 0],
          chest: [0, 1.2, 0.04],
          head,
          lh,
          rh,
          lf,
          rf,
          elbow: [0, -1, 0],
        }}
      />
      <Orb p={H} r={0.36} k={[1.15, 0.42, 0.95]} {...skin} />
      <Bone
        a={[0, 2.5, -0.1]}
        b={[0.1, 3.4, -0.9]}
        r={0.2}
        r2={0.24}
        {...skin}
      />
      {tips.map((tip, i) => {
        const root: V = [
          H[0] + (i - 2) * 0.17,
          H[1] + 0.02,
          H[2] + (i === 4 ? 0.05 : 0.22),
        ];
        const mid: V = [
          (root[0] + tip[0]) / 2 + (i - 2) * 0.03,
          Math.max(root[1], tip[1]) + 0.09,
          (root[2] + tip[2]) / 2 + 0.08,
        ];
        return (
          <group key={i}>
            <Bone a={root} b={mid} r={0.085} r2={0.072} {...skin} />
            <Bone a={mid} b={tip} r={0.072} r2={0.055} {...skin} />
            <Bone
              a={tip}
              b={ends[i]}
              r={0.006}
              color="#ffffff"
              glow="#ffffff"
              power={0.5}
            />
          </group>
        );
      })}
    </>
  );
};

/** Schluss: Ketten fallen, er steht auf und hält sein eigenes Herz */
const Free: React.FC<SceneProps> = ({ t, b, at }) => {
  const up = ramp(t, at(7) - 0.4, 1.6);
  const s = sad(t);
  const mixTo = (a: V, c: V) => lerp(a, c, up);
  const drop = Math.max(0, t - at(7) + 0.3);
  return (
    <>
      <Man
        pose={{
          hip: mixTo(s.hip!, [0, 0.86, 0.1]),
          chest: mixTo(s.chest!, [0, 1.28, 0.1]),
          head: mixTo(s.head!, [0, 1.68, 0.12]),
          lh: mixTo(s.lh!, [0.12, 1.12, 0.42]),
          rh: mixTo(s.rh!, [-0.12, 1.12, 0.42]),
          lf: mixTo(s.lf!, [0.13, 0.07, 0.12]),
          rf: mixTo(s.rf!, [-0.13, 0.07, 0.12]),
        }}
      />
      <Block s={[0.5, 0.5, 0.5]} p={[0, 0.25, -0.12]} color="#3a3a3f" />
      {[-1, 1].map((x) => {
        const y = Math.max(0.05, 0.68 - drop * drop * 2.5);
        return (
          <Chain
            key={x}
            a={[x * 0.24, y, 0.45]}
            b={[x * 0.75, 0.05, 0.3]}
            n={7}
            sag={0.04}
          />
        );
      })}
      <Heart
        p={lerp([-0.52, 0.34, 0.3], [0, 1.18, 0.5], up)}
        r={[-0.1 * (1 - up), 0.25 * (1 - up), 0.22 * (1 - up)]}
        s={0.24 * (1 + b * 0.08)}
        glow="#ff1020"
        power={0.2 + up * 0.8}
      />
      <pointLight
        position={[0, 1.4, 1.2]}
        color="#ff5048"
        intensity={up * (3 + b * 3)}
      />
      <pointLight
        position={[0, 2.6, -1.4]}
        color="#ffd9c8"
        intensity={up * 22}
      />
    </>
  );
};

export const SCENES: Scene[] = [
  {
    cam: [[0.75, 1.15, 3.1], [-0.08, 0.86, 0.1], 38],
    to: [0.35, 1.05, 2.6],
    el: Hook,
  },
  {
    cam: [[0.2, 1.35, 4], [0.02, 1.05, 0], 36],
    to: [-0.2, 1.3, 3.6],
    el: Hope,
  },
  { cam: [[1.1, 1.35, 3], [0, 1.08, 0.05], 38], to: [0.5, 1.4, 2.4], el: Pain },
  { cam: [[-0.3, 1.25, 4.1], [0, 1, 0], 37], to: [0.3, 1.25, 3.8], el: Bond },
  {
    cam: [[0.1, 1.2, 3.9], [0.06, 1.05, 0], 36],
    to: [0, 1.25, 3.4],
    el: Dopamine,
  },
  {
    cam: [[0, 1.9, 4.1], [0, 0.95, 0.1], 36],
    to: [0.1, 1.4, 3.6],
    el: LoveBomb,
  },
  {
    cam: [[0, 1.5, 4], [0, 1.05, -0.2], 37],
    to: [0, 1.55, 3.1],
    red: 1.7,
    el: Gaslight,
  },
  { cam: [[0, 1.2, 4.2], [0, 1.02, 0], 36], to: [0, 1.2, 3.6], el: Loss },
  {
    cam: [[0.7, 1.5, 3.1], [0, 1.15, 0.05], 38],
    to: [-0.4, 1.5, 2.6],
    red: 1.5,
    el: Stress,
  },
  {
    cam: [[-0.75, 1.35, 3.9], [0, 1.25, -0.1], 40],
    to: [-0.4, 1.3, 3.5],
    red: 2,
    el: Dissonance,
  },
  {
    cam: [[0.6, 0.95, 4.1], [0, 1.55, 0.05], 42],
    to: [-0.4, 1, 3.8],
    red: 1.4,
    el: Puppet,
  },
  { cam: [[0.7, 1.15, 3.2], [0, 0.98, 0.1], 38], to: [0, 1.15, 3.3], el: Free },
];
