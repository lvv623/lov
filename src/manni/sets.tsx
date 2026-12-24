import { useThree } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import { Ball, Box, Bucket, Cup, Cyl, M, Person, type V3 } from "./people";
import { asphalt, planks, rough, shelf, sign, tiles } from "./tex";

const Plane: React.FC<{
  s: [number, number];
  p?: V3;
  r?: V3;
  map?: THREE.Texture;
  color?: string;
  opacity?: number;
  glow?: boolean;
}> = ({ s, p, r, ...m }) => (
  <mesh position={p} rotation={r}>
    <planeGeometry args={[s[0], s[1], 8, 8]} />
    <M {...m} />
  </mesh>
);
const FLOOR: V3 = [-Math.PI / 2, 0, 0];
export const RING: V3 = [0.42, 0.915, -0.72];

const paintSky = (
  scene: THREE.Scene,
  color: string,
  near: number,
  far: number,
) => {
  scene.background = new THREE.Color(color);
  scene.fog = new THREE.Fog(color, near, far);
};
const Sky: React.FC<{ color: string; near?: number; far?: number }> = ({
  color,
  near = 60,
  far = 90,
}) => {
  paintSky(
    useThree((s) => s.scene),
    color,
    near,
    far,
  );
  return null;
};

export const Ring: React.FC = () => (
  <mesh position={RING} rotation={FLOOR}>
    <torusGeometry args={[0.03, 0.01, 6, 14]} />
    <M color="#151515" />
  </mesh>
);

export const Kitchen: React.FC<{ f: number; cup?: V3; bucket?: boolean }> = ({
  f,
  cup,
  bucket,
}) => {
  const d = (f % 26) / 26;
  return (
    <>
      <Sky color="#e9e4d6" />
      <ambientLight intensity={1.7} color="#fff3e0" />
      <directionalLight position={[2, 4, 4]} intensity={1.6} />
      <Plane
        s={[4.4, 1.7]}
        p={[0, 0.85, -1.2]}
        map={tiles("#9cc4b4", "#6c8a80", 14, 5.4)}
      />
      <Plane
        s={[4.4, 1.3]}
        p={[0, 2.35, -1.2]}
        map={rough("#e3d3a8", 4, 2, 0.12)}
      />
      <Box s={[4.4, 0.05, 0.03]} p={[0, 1.71, -1.19]} color="#8a5a3a" />
      {[-1, 1].map((s) => (
        <Plane
          key={s}
          s={[5, 3]}
          p={[s * 2.1, 1.5, 1.2]}
          r={[0, (-s * Math.PI) / 2, 0]}
          map={rough("#dcc998", 4, 2, 0.12)}
        />
      ))}
      <Plane
        s={[4.4, 3]}
        p={[0, 1.5, 3.6]}
        r={[0, Math.PI, 0]}
        map={rough("#dcc998", 4, 2, 0.12)}
      />
      <Plane
        s={[4.4, 5]}
        p={[0, 0, 1.2]}
        r={FLOOR}
        map={tiles("#8f6f55", "#5b4636", 8, 9)}
      />
      <Plane
        s={[4.4, 5]}
        p={[0, 3, 1.2]}
        r={[Math.PI / 2, 0, 0]}
        color="#e9e4d6"
      />
      {/* Küchenzeile */}
      <Box
        s={[3.6, 0.86, 0.6]}
        p={[0, 0.43, -0.88]}
        map={planks("#c69a62", 5, 1)}
      />
      <Box
        s={[3.66, 0.045, 0.66]}
        p={[0, 0.885, -0.86]}
        map={rough("#7d7a74", 6, 1, 0.5)}
      />
      {[-1.35, -0.75, 0.75, 1.35].map((x) => (
        <Box key={x} s={[0.14, 0.025, 0.03]} p={[x, 0.7, -0.57]} color="#ddd" />
      ))}
      <Box s={[0.56, 0.02, 0.42]} p={[-0.1, 0.905, -0.84]} color="#cfd4d8" />
      <Box s={[0.46, 0.012, 0.32]} p={[-0.1, 0.914, -0.84]} color="#5d646a" />
      {/* Wasserhahn */}
      <Cyl a={[0.028, 0.034, 0.26]} p={[-0.1, 1.03, -1.06]} color="#d5dadf" />
      <Cyl
        a={[0.02, 0.02, 0.24]}
        p={[-0.1, 1.16, -0.95]}
        r={[Math.PI / 2, 0, 0]}
        color="#d5dadf"
      />
      <Cyl a={[0.022, 0.022, 0.05]} p={[-0.1, 1.135, -0.84]} color="#b9c0c6" />
      <Box s={[0.15, 0.02, 0.03]} p={[-0.1, 1.2, -1.06]} color="#c33" />
      <Ball
        s={0.014 + Math.min(d, 0.4) * 0.02}
        p={[-0.1, 1.1 - (d > 0.5 ? ((d - 0.5) * 2) ** 2 * 0.18 : 0), -0.84]}
        k={[1, 1.5, 1]}
        color="#8fd0ff"
      />
      <Ring />
      {cup ? <Cup p={cup} /> : null}
      {/* Fenster */}
      <Plane s={[0.9, 0.8]} p={[-1.15, 2.15, -1.18]} color="#cfe3f2" glow />
      {[-0.45, 0, 0.45].map((x) => (
        <Box
          key={x}
          s={[0.05, 0.9, 0.05]}
          p={[-1.15 + x, 2.15, -1.16]}
          color="white"
        />
      ))}
      {[-0.42, 0.42].map((y) => (
        <Box
          key={y}
          s={[0.95, 0.05, 0.05]}
          p={[-1.15, 2.15 + y, -1.16]}
          color="white"
        />
      ))}
      <Box
        s={[1.1, 0.6, 0.32]}
        p={[1.05, 2.15, -1.03]}
        map={planks("#c69a62", 2, 1)}
      />
      {/* Radio, Kalender, Tür */}
      <Box s={[0.34, 0.2, 0.12]} p={[1.2, 1.01, -1]} color="#3b3b3f" />
      <Cyl
        a={[0.065, 0.065, 0.02]}
        p={[1.12, 1.01, -0.935]}
        r={[Math.PI / 2, 0, 0]}
        color="#888"
      />
      <Box
        s={[0.01, 0.3, 0.01]}
        p={[1.34, 1.24, -1]}
        r={[0, 0, -0.4]}
        color="#ccc"
      />
      <Box
        s={[0.04, 2.05, 0.95]}
        p={[2.08, 1.02, 0.5]}
        map={planks("#e7e0d0", 1, 1)}
      />
      <Ball s={0.035} p={[2.03, 1, 0.12]} color="#c9a13b" />
      <Plane
        s={[0.4, 0.55]}
        p={[2.08, 1.65, -0.45]}
        r={[0, -Math.PI / 2, 0]}
        map={sign(64, 88, "#f3efe2", [
          ["MONTAG", 13, "#c22"],
          ["13", 44, "#222"],
        ])}
      />
      {bucket ? <Bucket p={[-0.1, 1.05, -0.78]} /> : null}
    </>
  );
};

const VanBody: React.FC = () => {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    (
      [
        [-2.1, 0.35],
        [2.15, 0.35],
        [2.2, 0.85],
        [1.95, 1.05],
        [1.35, 1.9],
        [1.1, 2.0],
        [-2.1, 2.0],
      ] as const
    ).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    const win = new THREE.Path();
    (
      [
        [0.62, 1.1],
        [1.62, 1.1],
        [1.2, 1.76],
        [0.62, 1.76],
      ] as const
    ).forEach(([x, y], i) => (i ? win.lineTo(x, y) : win.moveTo(x, y)));
    s.holes.push(win);
    return new THREE.ExtrudeGeometry(s, { depth: 1.7, bevelEnabled: false });
  }, []);
  return (
    <mesh geometry={geo} position={[0, 0, -0.85]}>
      <M color="#eceae4" />
    </mesh>
  );
};

export const Van: React.FC<{
  f: number;
  p?: V3;
  turn?: number;
  driving?: boolean;
}> = ({ f, p = [0, 0, 0], turn = 0, driving }) => (
  <group
    position={[p[0], p[1] + (driving ? Math.sin(f * 0.9) * 0.015 : 0), p[2]]}
    rotation={[0, turn, 0]}
  >
    <VanBody />
    <Plane
      s={[2.5, 1.15]}
      p={[-0.8, 1.38, 0.856]}
      map={sign(320, 148, "#eceae4", [
        ["M. PFÜTZNER", 46, "#1f5d3a"],
        ["Sanitär · Heizung", 30, "#d8781e"],
        ["Komme gleich.", 22, "#444"],
      ])}
    />
    <Box s={[4.25, 0.12, 1.72]} p={[0, 0.72, 0]} color="#d8781e" />
    <Box s={[0.1, 0.2, 1.72]} p={[2.17, 0.45, 0]} color="#33363b" />
    <Box s={[0.05, 0.16, 0.26]} p={[2.19, 0.78, 0.62]} color="#fff3c0" glow />
    <Box s={[0.1, 0.2, 0.16]} p={[1.5, 1.2, 0.95]} color="#222" />
    {/* Dachträger mit Rohren */}
    {[-1.4, 0.6].map((x) => (
      <Box key={x} s={[0.06, 0.12, 1.5]} p={[x, 2.06, 0]} color="#777" />
    ))}
    <Cyl
      a={[0.07, 0.07, 3.4]}
      p={[-0.4, 2.18, 0.3]}
      r={[0, 0, Math.PI / 2]}
      color="#b5652c"
    />
    <Cyl
      a={[0.05, 0.05, 3]}
      p={[-0.5, 2.16, 0]}
      r={[0, 0, Math.PI / 2]}
      color="#9aa3aa"
    />
    {[-1.35, 1.4].flatMap((x) =>
      [-0.8, 0.8].map((z) => (
        <group
          key={`${x}${z}`}
          position={[x, 0.36, z]}
          rotation={[Math.PI / 2, driving ? -f * 0.5 : 0, 0]}
        >
          <Cyl a={[0.36, 0.36, 0.24, 10]} color="#1c1c1e" />
          <Cyl a={[0.17, 0.17, 0.26, 6]} color="#b9bcc0" />
        </group>
      )),
    )}
    {driving ? (
      <Person
        who="manni"
        f={f}
        p={[0.98, 0.02, 0.1]}
        turn={Math.PI / 2}
        right={[-1.1, 0.1, -0.5]}
        left={[-1.1, 0.1, -0.5]}
      />
    ) : null}
  </group>
);

export const Outdoor: React.FC = () => (
  <>
    <Sky color="#c8ccd2" near={9} far={34} />
    <ambientLight intensity={1.9} color="#eef2ff" />
    <directionalLight position={[3, 6, 5]} intensity={1.5} />
  </>
);

const House: React.FC<{ x: number; color: string }> = ({ x, color }) => (
  <group position={[x, 0, -7]}>
    <Box s={[4, 3.2, 3]} p={[0, 1.6, 0]} map={rough(color, 2, 2, 0.2)} />
    <Cyl
      a={[0.01, 3.1, 1.7, 4]}
      p={[0, 4, 0]}
      r={[0, Math.PI / 4, 0]}
      map={rough("#7a3f33", 4, 2, 0.4)}
    />
    {[-1.1, 1.1].flatMap((wx) =>
      [1, 2.4].map((y) => (
        <Box
          key={`${wx}${y}`}
          s={[0.7, 0.8, 0.05]}
          p={[wx, y, 1.52]}
          color="#4a5968"
        />
      )),
    )}
  </group>
);

export const Street: React.FC<{ f: number }> = ({ f }) => {
  const off = f * 0.22;
  const wrap = (x: number, len: number) =>
    ((((x - off) % len) + len) % len) - len / 2;
  return (
    <>
      <Outdoor />
      <Plane s={[80, 16]} p={[0, 0, 4]} r={FLOOR} map={asphalt(24, 5)} />
      <Plane
        s={[80, 20]}
        p={[0, -0.01, -13]}
        r={FLOOR}
        map={rough("#77806a", 20, 6, 0.4)}
      />
      <Box
        s={[80, 0.12, 1.6]}
        p={[0, 0.06, -4.2]}
        map={rough("#a3a19a", 40, 1, 0.3)}
      />
      {Array.from({ length: 10 }, (_, i) => (
        <Plane
          key={i}
          s={[1.4, 0.14]}
          p={[wrap(i * 4, 40), 0.01, 1.5]}
          r={FLOOR}
          color="#eee"
        />
      ))}
      {["#d8c9a0", "#b9c4b2", "#d9b8a0", "#c9c4bb", "#cfd0b0", "#d6c0b5"].map(
        (c, i) => (
          <House key={c} x={wrap(i * 6, 36)} color={c} />
        ),
      )}
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} position={[wrap(i * 6 + 3, 36), 0, -4]}>
          <Cyl a={[0.05, 0.09, 2.6, 5]} p={[0, 1.3, 0]} color="#6b4a30" />
          {[-0.5, 0.1, 0.6].map((r) => (
            <Cyl
              key={r}
              a={[0.015, 0.035, 1.1, 4]}
              p={[-r * 0.8, 2.9, 0]}
              r={[0, 0, r]}
              color="#6b4a30"
            />
          ))}
        </group>
      ))}
      <Van f={f} driving />
    </>
  );
};

export const Shop: React.FC = () => (
  <>
    <Sky color="#e8e8e2" />
    <ambientLight intensity={2} color="#f2fff5" />
    <directionalLight position={[-2, 4, 3]} intensity={1.2} />
    <Plane s={[12, 10]} r={FLOOR} map={tiles("#b9b6ac", "#8d8a82", 14, 12)} />
    <Plane
      s={[12, 3.6]}
      p={[0, 1.8, -2.4]}
      map={rough("#d9dcd2", 4, 2, 0.12)}
    />
    <Plane
      s={[12, 3.6]}
      p={[0, 1.8, 4.6]}
      r={[0, Math.PI, 0]}
      map={rough("#cfd2c8", 4, 2, 0.12)}
    />
    <Plane
      s={[12, 10]}
      p={[0, 3.6, 0]}
      r={[Math.PI / 2, 0, 0]}
      color="#e8e8e2"
    />
    {[-3, -0.95, 1.1, 3.15].map((x) => (
      <Box key={x} s={[1.95, 2, 0.4]} p={[x, 1, -2.1]} map={shelf()} />
    ))}
    {[-3, -0.9, 1.2, 3.3].map((x) => (
      <Box key={`b${x}`} s={[1.95, 2, 0.4]} p={[x, 1, 4.2]} map={shelf()} />
    ))}
    <Plane
      s={[3.4, 0.62]}
      p={[0, 2.62, -2.36]}
      map={sign(320, 58, "#2f8a4c", [["BAU-BIBER", 42, "#ffe27a"]])}
    />
    <Box
      s={[3, 0.95, 0.6]}
      p={[0, 0.475, -0.2]}
      map={planks("#7a8a7c", 4, 1)}
    />
    <Box s={[3.1, 0.05, 0.7]} p={[0, 0.97, -0.2]} color="#d9d6cc" />
    <Box s={[0.36, 0.26, 0.3]} p={[0.95, 1.12, -0.25]} color="#d8d2bd" />
    <Box s={[0.3, 0.12, 0.02]} p={[0.95, 1.33, -0.28]} color="#25402c" />
    {/* Der Tausenderpack */}
    <Box
      s={[0.6, 0.5, 0.42]}
      p={[-0.72, 1.245, -0.25]}
      map={sign(128, 108, "#b98a56", [
        ["DICHTUNG", 20, "#222"],
        ["1000 St.", 26, "#b3261e"],
      ])}
    />
    {[-1.6, 1.2].map((x) => (
      <Box
        key={`l${x}`}
        s={[1.4, 0.05, 0.2]}
        p={[x, 3.5, 0.6]}
        color="white"
        glow
      />
    ))}
  </>
);

const Duck: React.FC<{ p: V3; f: number; i: number }> = ({ p, f, i }) => (
  <group
    position={[
      p[0] + Math.sin(f * 0.02 + i) * 0.2,
      p[1] + Math.sin(f * 0.12 + i * 2) * 0.02,
      p[2] + f * 0.004,
    ]}
    rotation={[0, f * 0.02 + i, Math.sin(f * 0.1 + i) * 0.1]}
  >
    <Ball s={0.12} k={[0.85, 0.75, 1.1]} color="#f7cf2e" />
    <Ball s={0.075} p={[0, 0.13, 0.07]} color="#f7cf2e" />
    <Box s={[0.05, 0.02, 0.06]} p={[0, 0.12, 0.155]} color="#e8761e" />
    {[-1, 1].map((s) => (
      <Box
        key={s}
        s={[0.012, 0.02, 0.012]}
        p={[s * 0.04, 0.155, 0.13]}
        color="#111"
      />
    ))}
  </group>
);

export const Wholesale: React.FC<{ f: number }> = ({ f }) => (
  <>
    <Outdoor />
    <Plane s={[60, 50]} r={FLOOR} map={asphalt(18, 15)} />
    <Box s={[14, 4.6, 6]} p={[0, 2.3, -6]} map={planks("#8fa3b5", 14, 1)} />
    <Box s={[14.2, 0.4, 6.2]} p={[0, 4.7, -6]} color="#3d5873" />
    <Plane
      s={[7, 0.95]}
      p={[0, 3.85, -2.97]}
      map={sign(448, 60, "#24507c", [
        ["ROHR & SÖHNE GROSSHANDEL", 30, "white"],
      ])}
    />
    <Box
      s={[3, 2.7, 0.1]}
      p={[0, 1.4, -2.98]}
      map={rough("#c9ced2", 1, 6, 0.6)}
    />
    <Plane
      s={[1.5, 0.95]}
      p={[0, 1.75, -2.9]}
      map={sign(180, 114, "#fbf7e6", [
        ["GESCHLOSSEN", 23, "#b3261e"],
        ["wegen", 17, "#222"],
        ["Wasserschaden", 22, "#222"],
      ])}
    />
    {/* Wasser läuft unterm Tor raus */}
    <mesh
      position={[0, 0.02, -1.2]}
      rotation={FLOOR}
      scale={[1 + Math.sin(f * 0.05) * 0.02, 1, 1]}
    >
      <circleGeometry args={[2.6, 14]} />
      <M map={rough("#6fb4e0", 3, 3, 0.35)} opacity={0.8} />
    </mesh>
    {Array.from({ length: 9 }, (_, i) => (
      <Box
        key={i}
        s={[0.16, 0.05, 0.5]}
        p={[-1.3 + i * 0.32, 0.06 + Math.sin(f * 0.5 + i * 2) * 0.03, -2.75]}
        color="#a9daf5"
        opacity={0.8}
      />
    ))}
    {(
      [
        [-0.8, 0.08, -2],
        [0.5, 0.08, -1.6],
        [1.2, 0.08, -2.2],
      ] as V3[]
    ).map((p, i) => (
      <Duck key={i} p={p} f={f} i={i} />
    ))}
  </>
);

export const Parking: React.FC<{ f: number }> = ({ f }) => (
  <>
    <Outdoor />
    <Plane s={[60, 50]} r={FLOOR} map={asphalt(18, 15)} />
    {Array.from({ length: 8 }, (_, i) => (
      <Plane
        key={i}
        s={[0.12, 4]}
        p={[-10 + i * 3, 0.01, 2]}
        r={FLOOR}
        color="#e6e6e6"
      />
    ))}
    <Van f={f} p={[0.3, 0, -1.15]} />
  </>
);

export const Garden: React.FC<{ f: number }> = ({ f }) => (
  <>
    <Sky color="#a9c8de" near={20} far={60} />
    <ambientLight intensity={1.9} color="#fff6e0" />
    <directionalLight position={[3, 5, 4]} intensity={2} />
    <Plane s={[40, 30]} r={FLOOR} map={rough("#5f8a3e", 24, 18, 0.5)} />
    <Box
      s={[2.6, 2.1, 1.6]}
      p={[-1, 1.05, -2.6]}
      map={planks("#8a5a34", 3, 1)}
    />
    <Box
      s={[2.9, 0.12, 2]}
      p={[-1, 2.2, -2.6]}
      r={[0.12, 0, 0]}
      color="#4a4038"
    />
    <Plane
      s={[0.62, 0.34]}
      p={[-1.1, 1.75, -1.78]}
      map={sign(74, 40, "#e9dfb8", [["UWE", 28, "#31552a"]])}
    />
    {Array.from({ length: 26 }, (_, i) => (
      <Box
        key={i}
        s={[0.18, 1, 0.05]}
        p={[-5 + i * 0.4, 0.5, -3.8]}
        color="#e9e6da"
      />
    ))}
    {[0.75, 1.15, 1.6].map((x, i) => (
      <group
        key={x}
        position={[x, 0, -1.6 - i * 0.3]}
        rotation={[0, 0, Math.sin(f * 0.05 + i) * 0.04]}
      >
        <Cyl
          a={[0.02, 0.03, 1.5 + i * 0.15, 5]}
          p={[0, 0.75, 0]}
          color="#3f7a2f"
        />
        <Cyl
          a={[0.24, 0.24, 0.03, 12]}
          p={[0, 1.55 + i * 0.15, 0.03]}
          r={[Math.PI / 2, 0, 0]}
          color="#f3bf22"
        />
        <Cyl
          a={[0.11, 0.11, 0.05, 10]}
          p={[0, 1.55 + i * 0.15, 0.04]}
          r={[Math.PI / 2, 0, 0]}
          color="#5a3517"
        />
      </group>
    ))}
  </>
);
