// Glatte Körper aus Querschnitten: die Grundlage für alle selbst gebauten Tiere
import { useEffect, useMemo } from "react";
import * as THREE from "three";

export type V = [number, number, number];
/** Querschnitt: x, y, z, halbe Breite, halbe Höhe */
export type Ring = [number, number, number, number, number];
export type Paint = (
  p: THREE.Vector3,
  angle: number,
  k: number,
) => THREE.ColorRepresentation;

const build = (rings: Ring[], n: number, m: number, paint?: Paint) => {
  const mid = new THREE.CatmullRomCurve3(
    rings.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    "centripetal",
  );
  const size = new THREE.CatmullRomCurve3(
    rings.map(([, , , w, h], i) => new THREE.Vector3(w, h, i * 0.001)),
  );
  const pos: number[] = [],
    col: number[] = [],
    idx: number[] = [];
  const c = new THREE.Color(),
    X = new THREE.Vector3(1, 0, 0);
  const push = (p: THREE.Vector3, a: number, k: number) => {
    pos.push(p.x, p.y, p.z);
    c.set(paint ? paint(p, a, k) : "#fff");
    col.push(c.r, c.g, c.b);
  };
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const q = mid.getPoint(k),
      T = mid.getTangent(k);
    const s = X.clone().addScaledVector(T, -T.dot(X)).normalize(),
      u = T.clone().cross(s).normalize();
    const { x: w, y: h } = size.getPoint(k);
    const cap = Math.sqrt(
      Math.max(0, 1 - Math.max(0, 1 - Math.min(k, 1 - k) * n * 0.45) ** 2),
    );
    for (let j = 0; j < m; j++) {
      const a = (j / m) * Math.PI * 2;
      push(
        q
          .clone()
          .addScaledVector(s, Math.cos(a) * w * cap)
          .addScaledVector(u, Math.sin(a) * h * cap),
        a,
        k,
      );
      if (i < n) {
        const A = i * m + j,
          B = i * m + ((j + 1) % m);
        idx.push(A, B, A + m, B, B + m, A + m);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

export const Loft: React.FC<{
  rings: Ring[];
  n?: number;
  m?: number;
  paint?: Paint;
  color?: string;
  rough?: number;
}> = ({ rings, n = 36, m = 20, paint, color = "#fff", rough = 0.8 }) => {
  const key = JSON.stringify(rings);
  const geo = useMemo(
    () => build(JSON.parse(key) as Ring[], n, m, paint),
    [key, n, m, paint],
  );
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <meshStandardMaterial
        vertexColors
        color={color}
        roughness={rough}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};

export const Ball: React.FC<{
  p: V;
  r: number;
  k?: V;
  color?: string;
  glow?: number;
}> = ({ p, r, k, color = "#111", glow = 0 }) => (
  <mesh position={p} scale={k} castShadow>
    <sphereGeometry args={[r, 20, 14]} />
    <meshStandardMaterial
      color={color}
      roughness={0.5}
      emissive={color}
      emissiveIntensity={glow}
    />
  </mesh>
);

/** Mittelgelenk zwischen a und b bei zwei gleich langen Knochen */
export const bend = (a: V, b: V, l: number, dir: number): V => {
  const dy = b[1] - a[1],
    dz = b[2] - a[2],
    d = Math.hypot(dy, dz) || 1;
  const o = Math.sqrt(Math.max(0, l * l - (d * d) / 4)) * dir;
  return [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2 + (o * dz) / d,
    (a[2] + b[2]) / 2 - (o * dy) / d,
  ];
};
