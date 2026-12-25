// Wiederverwendbare 3D-Figur: Skelett, Haut, Kleidung, Handschuhe und Übertragung der Bewegungsaufnahmen
import * as THREE from "three";
import meta from "./figuren.json";
import moves from "./bewegung.json";

const V3 = THREE.Vector3,
  Q4 = THREE.Quaternion;
export type Vec = THREE.Vector3;
export type Who = "ali" | "foreman" | "ref";
type Entry = [number, number];
type Part = {
  index: Entry;
  si: Entry;
  sw: Entry;
  n: number;
  ref: Entry;
  lip: Entry;
  who: Partial<Record<Who, { pos: Entry; nor: Entry; cav: Entry }>>;
};
export type ClipName = keyof typeof moves.clips;
const BONES = meta.bones as [string, string | null][];
const ID = Object.fromEntries(BONES.map(([n], i) => [n, i])) as Record<
  string,
  number
>;
const QN = [
  "hip",
  "spine",
  "chest",
  "neck",
  "head",
  "clavL",
  "clavR",
  "footL",
  "footR",
] as const;
const DN = [
  "armL",
  "foreL",
  "tipL",
  "armR",
  "foreR",
  "tipR",
  "legL",
  "shinL",
  "legR",
  "shinR",
] as const;

/** Haltung: Ort der Hüfte, Drehungen des Rumpfs, Richtungen der Gliedmaßen (Blick nach +Z) */
export type Pose = {
  p: Vec;
  q: Record<(typeof QN)[number], THREE.Quaternion>;
  d: Record<(typeof DN)[number], Vec>;
};
export const newPose = (): Pose => ({
  p: new V3(),
  q: Object.fromEntries(QN.map((n) => [n, new Q4()])) as Pose["q"],
  d: Object.fromEntries(DN.map((n) => [n, new V3()])) as Pose["d"],
});
export const mix = (a: Pose, b: Pose, k: number) => {
  a.p.lerp(b.p, k);
  QN.forEach((n) => a.q[n].slerp(b.q[n], k));
  DN.forEach((n) => a.d[n].lerp(b.d[n], k).normalize());
  return a;
};

export class Mocap {
  constructor(private data: Int16Array) {}
  length(c: ClipName) {
    return moves.clips[c].n / 60;
  }
  /** Haltung zum Zeitpunkt t der Aufnahme, zwischen den Messungen weich überblendet */
  sample(c: ClipName, t: number, out = newPose()): Pose {
    const { start, n } = moves.clips[c],
      w = moves.width,
      f = Math.min(Math.max(t * 60, 0), n - 1.001),
      i = Math.floor(f),
      k = f - i;
    const a = (start + i) * w,
      b = a + w,
      D = this.data,
      g = (o: number) => (D[a + o] * (1 - k) + D[b + o] * k) / 10000;
    out.p.set(g(0), g(1), g(2));
    let o = 3;
    for (const q of QN) {
      out.q[q].set(g(o), g(o + 1), g(o + 2), g(o + 3)).normalize();
      o += 4;
    }
    for (const d of DN) {
      out.d[d].set(g(o), g(o + 1), g(o + 2)).normalize();
      o += 3;
    }
    return out;
  }
}

export const basis = (z: Vec, up: Vec) => {
  const x = new V3().crossVectors(up, z).normalize(),
    y = new V3().crossVectors(z, x).normalize();
  return new Q4().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(x, y, z.clone().normalize()),
  );
};

export const NOISE = `
float h31(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n31(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return n31(p)*.5+n31(p*2.03)*.25+n31(p*4.1)*.125; }`;
const EYE = meta.info.ali.eyeL;
/** Haaransatz im Ruhezustand: >0 = behaart */
const SCALP = `
float scalp(vec3 p){ vec3 q = p - vec3(0., ${EYE[1].toFixed(4)}, 0.); float z = q.z, th;
 if(z>.1) th=.064; else if(z>.072) th=mix(.044,.064,(z-.072)/.028); else if(z>.056) th=mix(.004,.044,(z-.056)/.016);
 else if(z>.046) th=mix(-.035,.004,(z-.046)/.01); else if(z>.03) th=-.035; else if(z>.018) th=mix(.008,-.035,(z-.018)/.012); else if(z>-.012) th=.008; else if(z>-.03) th=mix(-.05,.008,(z+.03)/.018); else th=-.05;
 return q.y - th; }`;

/** Material, dessen Muster an der Ruheform klebt und deshalb scharf bleibt */
const patched = (
  params: THREE.MeshPhysicalMaterialParameters,
  color: string,
  extra = "",
  uniforms: Record<string, THREE.IUniform> = {},
  vertex = "",
) => {
  const m = new THREE.MeshPhysicalMaterial(params);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    const u = Object.keys(uniforms)
      .map((k) => `uniform float ${k};`)
      .join("");
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\nattribute vec3 aRef; attribute float aLip; attribute float aCav; varying vec3 vRef; varying float vLip; varying float vCav;${u}${NOISE}${SCALP}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\nvRef=aRef; vLip=aLip; vCav=aCav;\n${vertex}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vRef; varying float vLip; varying float vCav;${u}${NOISE}${SCALP}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>\nvec3 P=vRef; float rough=roughness; ${color}`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = rough;",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>\n${extra}`,
      );
  };
  m.customProgramCacheKey = () => color + extra + vertex;
  return m;
};
const BUMP = (f: string, k: number) =>
  `{ float e=.0012; float a=${f.replace(/@/g, "vRef")}, bx=${f.replace(/@/g, "(vRef+vec3(e,0,0))")}, by=${f.replace(/@/g, "(vRef+vec3(0,e,0))")}, bz=${f.replace(/@/g, "(vRef+vec3(0,0,e))")}; vec3 g=vec3(bx-a,by-a,bz-a)/e; normal=normalize(normal-${k.toFixed(5)}*(viewMatrix*vec4(g,0.)).xyz); }`;

export type Style = {
  skin: string;
  trunks: string;
  stripe: string;
  band: string;
  hair: number;
  glove: string;
};
export const STYLES: Record<Who, Style> = {
  ali: {
    skin: "#8d5636",
    trunks: "#e9e6df",
    stripe: "#101014",
    band: "#0d0d11",
    hair: 0.024,
    glove: "#4a1712",
  },
  foreman: {
    skin: "#5f3722",
    trunks: "#a80f18",
    stripe: "#eeeae2",
    band: "#1c3f8f",
    hair: 0.036,
    glove: "#43120f",
  },
  ref: {
    skin: "#6b4029",
    trunks: "#dcdad3",
    stripe: "#dcdad3",
    band: "#15151a",
    hair: 0,
    glove: "",
  },
};

/** Boxhandschuh aus dickem Leder: Faust, Daumen, Stulpe, weißes Tape. Zeigt nach +Z, Daumen nach +Y */
export const makeGlove = (color: string) => {
  const g = new THREE.Group(),
    geo = new THREE.SphereGeometry(1, 48, 36),
    p = geo.attributes.position,
    v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const z = v.z,
      fist = 1 + 0.12 * Math.exp(-((z - 0.35) ** 2) * 5),
      wrist = z < -0.35 ? 1 - (-z - 0.35) * 0.5 : 1;
    const palm = v.x < 0 ? 1 - 0.18 * Math.exp(-((z - 0.1) ** 2) * 6) : 1,
      crease =
        1 -
        0.05 * Math.exp(-(((z - 0.02) / 0.07) ** 2)) * (v.x < 0 ? 1.6 : 0.4);
    p.setXYZ(
      i,
      v.x * 0.072 * fist * wrist * palm * crease,
      v.y * 0.081 * fist * wrist * crease,
      z * 0.128 + 0.068,
    );
  }
  geo.computeVertexNormals();
  const leather = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.38,
    clearcoat: 0.55,
    clearcoatRoughness: 0.32,
  });
  leather.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vO;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvO=position;",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 vO;${NOISE}`,
      )
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\nfloat w=fbm(vO*38.); diffuseColor.rgb*=.72+w*.75; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*2.1+.02,smoothstep(.56,.72,fbm(vO*90.+4.))*.45);",
      )
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\n{ float e=.0015; vec3 q=vO*55.; float a=fbm(q); vec3 gr=vec3(fbm(q+vec3(e*55.,0,0))-a,fbm(q+vec3(0,e*55.,0))-a,fbm(q+vec3(0,0,e*55.))-a)/e; normal=normalize(normal-.0035*gr); }",
      );
  };
  const fist = new THREE.Mesh(geo, leather);
  const thumb = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.03, 0.065, 10, 20),
    leather,
  );
  thumb.position.set(-0.034, 0.062, 0.062);
  thumb.rotation.set(1.25, 0, 0.35);
  const cuff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.053, 0.075, 28),
    leather,
  );
  cuff.rotation.x = Math.PI / 2;
  cuff.position.z = -0.055;
  const tape = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0545, 0.0545, 0.036, 28),
    new THREE.MeshStandardMaterial({ color: "#d9d4c8", roughness: 0.85 }),
  );
  tape.rotation.x = Math.PI / 2;
  tape.position.z = -0.066;
  const lace = new THREE.Mesh(
    new THREE.TorusGeometry(0.0535, 0.0035, 6, 30),
    new THREE.MeshStandardMaterial({ color: "#d9d4c8", roughness: 0.8 }),
  );
  lace.position.z = -0.02;
  g.add(fist, thumb, cuff, tape, lace);
  g.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return g;
};

/** Boxstiefel: Leisten aus weichen Querschnitten, dunkle Sohle, Schnürung. Ursprung = Knöchel, zeigt nach +Z */
export const makeBoot = (
  leather: string,
  side: 1 | -1,
  ankle: number,
  laces = true,
) => {
  const N = 44,
    M = 32,
    pos: number[] = [],
    col: number[] = [],
    idx: number[] = [],
    L = new THREE.Color(leather),
    S = new THREE.Color("#17110d"),
    D = L.clone().multiplyScalar(0.4),
    c = new THREE.Color();
  for (let i = 0; i <= N; i++) {
    const u = i / N,
      z = -0.078 + 0.288 * u,
      cap = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 7))),
      w =
        (0.036 +
          0.016 * Math.exp(-(((u - 0.68) / 0.24) ** 2)) -
          0.004 * Math.exp(-(((u - 0.4) / 0.12) ** 2))) *
        cap,
      h =
        (0.052 + 0.075 * Math.exp(-(((u - 0.26) / 0.23) ** 2))) *
        (0.25 + 0.75 * cap),
      cx = side * (0.012 * Math.sin(u * 2.4) - 0.01);
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI * 2,
        s = Math.sin(a),
        q = Math.cos(a),
        y = s < 0 ? s * 0.012 : Math.pow(s, 0.8) * h,
        x =
          Math.sign(q) *
          Math.pow(Math.abs(q), s < 0 ? 0.45 : 0.75) *
          w *
          (y < 0.014 ? 1.07 : 1);
      pos.push(cx + x, -ankle + 0.008 + y, z);
      const lace =
        laces &&
        u > 0.3 &&
        u < 0.72 &&
        Math.abs(x) < 0.017 &&
        s > 0.5 &&
        Math.sin(u * 95) > 0.1;
      c.copy(y < 0.012 ? S : lace ? D : L);
      col.push(c.r, c.g, c.b);
      if (i < N && j < M) {
        const p = i * (M + 1) + j;
        idx.push(p, p + M + 1, p + 1, p + 1, p + M + 1, p + M + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(
    g,
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.45,
      clearcoat: 0.25,
      side: THREE.DoubleSide,
    }),
  );
  m.castShadow = m.receiveShadow = true;
  return m;
};

/** Skelett ohne Haut: Gelenke, Haltungen aus der Bewegungsaufnahme und inverse Kinematik der Arme */
export class Skelett {
  root = new THREE.Group();
  bones: THREE.Bone[] = [];
  jaw = 0;
  protected rest: Vec[];
  protected skel: THREE.Skeleton;
  private W: THREE.Quaternion[] = BONES.map(() => new Q4());
  constructor(protected J: Record<string, Vec>) {
    this.rest = BONES.map(([n]) => J[n]);
    BONES.forEach(([, par], i) => {
      const b = new THREE.Bone();
      b.position.copy(this.rest[i]);
      if (par) {
        b.position.sub(J[par]);
        this.bones[ID[par]].add(b);
      } else this.root.add(b);
      this.bones.push(b);
    });
    this.root.updateMatrixWorld(true);
    this.skel = new THREE.Skeleton(this.bones);
  }
  restDir(a: string, b: string) {
    return this.J[b].clone().sub(this.J[a]).normalize();
  }
  len(a: string, b: string) {
    return this.J[a].distanceTo(this.J[b]);
  }
  /** Überträgt eine Haltung auf das Skelett. reach zieht eine Hand per inverser Kinematik an ein Ziel (Figur-Koordinaten) */
  apply(
    pose: Pose,
    o: {
      reach?: Partial<Record<"L" | "R", { at: Vec; w: number; pole?: Vec }>>;
      thumb?: number;
      ground?: boolean;
      fist?: number;
      hand?: Partial<Record<"L" | "R", { q: THREE.Quaternion; w: number }>>;
    } = {},
  ) {
    const W = this.W,
      set = (n: string, q: THREE.Quaternion) => W[ID[n]].copy(q),
      pos: Record<string, Vec> = {};
    (["hip", "spine", "chest", "neck", "head"] as const).forEach((n) =>
      set(n, pose.q[n]),
    );
    set(
      "jaw",
      pose.q.head
        .clone()
        .multiply(new Q4().setFromAxisAngle(new V3(1, 0, 0), this.jaw)),
    );
    pos.hip = pose.p.clone();
    const child = (n: string, par: string) =>
      (pos[n] = this.J[n]
        .clone()
        .sub(this.J[par])
        .applyQuaternion(W[ID[par]])
        .add(pos[par]));
    child("spine", "hip");
    child("chest", "spine");
    child("neck", "chest");
    child("head", "neck");
    const cx = new V3(1, 0, 0).applyQuaternion(pose.q.chest),
      hx = new V3(1, 0, 0).applyQuaternion(pose.q.hip);
    for (const s of ["L", "R"] as const) {
      const sg = s === "L" ? 1 : -1;
      set(`clav${s}`, pose.q.chest.clone().slerp(pose.q[`clav${s}`], 0.75));
      child(`clav${s}`, "chest");
      const S = child(`arm${s}`, `clav${s}`);
      let u = pose.d[`arm${s}`].clone(),
        f = pose.d[`fore${s}`].clone();
      const r = o.reach?.[s],
        a = this.len(`arm${s}`, `fore${s}`),
        b = this.len(`fore${s}`, `hand${s}`);
      if (r && r.w > 0.001) {
        const cur = S.clone().addScaledVector(u, a).addScaledVector(f, b),
          T = cur.lerp(r.at, r.w),
          d = T.clone().sub(S),
          l = Math.min(d.length(), (a + b) * 0.995);
        d.normalize();
        const el = S.clone().addScaledVector(u, a),
          pole = (
            r.pole
              ? el.sub(S).normalize().lerp(r.pole.clone().normalize(), r.w)
              : el.sub(S)
          ).addScaledVector(new V3(0, -1, 0), 0.05);
        pole.addScaledVector(d, -pole.dot(d)).normalize();
        const c = (a * a + l * l - b * b) / (2 * a * l),
          si = Math.sqrt(Math.max(0, 1 - c * c));
        u = d.clone().multiplyScalar(c).addScaledVector(pole, si).normalize();
        f = S.clone()
          .addScaledVector(d, l)
          .sub(S.clone().addScaledVector(u, a))
          .normalize();
      }
      const u0 = this.restDir(`arm${s}`, `fore${s}`),
        f0 = this.restDir(`fore${s}`, `hand${s}`),
        n0 = new V3().crossVectors(u0, f0).normalize();
      const n = new V3()
        .crossVectors(u, f)
        .addScaledVector(cx, -0.12)
        .normalize();
      set(`arm${s}`, basis(u, n).multiply(basis(u0, n0).invert()));
      const fq = basis(f, n).multiply(basis(f0, n0).invert());
      set(`fore${s}`, fq);
      child(`fore${s}`, `arm${s}`);
      child(`hand${s}`, `fore${s}`);
      const t0 = new V3(0, 0, 1),
        h0 = this.restDir(`hand${s}`, `handTip${s}`),
        h = f
          .clone()
          .lerp(pose.d[`tip${s}`], o.fist ?? 0.12)
          .normalize();
      const th = cx
        .clone()
        .multiplyScalar(-sg)
        .addScaledVector(new V3(0, 1, 0), o.thumb ?? 0.55)
        .normalize();
      set(`hand${s}`, basis(h, th).multiply(basis(h0, t0).invert()));
      if (o.hand?.[s]) W[ID[`hand${s}`]].slerp(o.hand[s].q, o.hand[s].w);
      set(
        `twist${s}`,
        fq.clone().slerp(basis(f, th).multiply(basis(f0, t0).invert()), 0.5),
      );
      child(`leg${s}`, "hip");
      const k = pose.d[`leg${s}`],
        sh = pose.d[`shin${s}`],
        k0 = this.restDir(`leg${s}`, `shin${s}`),
        s0 = this.restDir(`shin${s}`, `foot${s}`),
        X = new V3(1, 0, 0);
      const kn = new V3()
        .crossVectors(k, sh)
        .multiplyScalar(1.4)
        .addScaledVector(hx, 0.22)
        .normalize();
      set(`leg${s}`, basis(k, kn).multiply(basis(k0, X).invert()));
      set(`shin${s}`, basis(sh, kn).multiply(basis(s0, X).invert()));
      set(`foot${s}`, pose.q[`foot${s}`]);
      child(`shin${s}`, `leg${s}`);
      child(`foot${s}`, `shin${s}`);
    }
    let dy = 0;
    if (o.ground !== false) {
      let m = 9;
      for (const s of ["L", "R"] as const)
        for (const q of [new V3(0, -0.085, -0.055), new V3(0, -0.082, 0.17)])
          m = Math.min(
            m,
            q.applyQuaternion(W[ID[`foot${s}`]]).y + pos[`foot${s}`].y,
          );
      dy = -m;
    }
    BONES.forEach(([n, par], i) => {
      const b = this.bones[i];
      if (par) b.quaternion.copy(W[ID[par]]).invert().multiply(W[i]);
      else {
        b.position.copy(pos.hip);
        b.position.y += dy;
        b.quaternion.copy(W[i]);
      }
      void n;
    });
    this.root.updateMatrixWorld(true);
  }
  /** Ort eines Gelenks in der Welt, mit Versatz im Knochenraum */
  at(n: string, off?: Vec) {
    const v = (off?.clone() ?? new V3()).applyMatrix4(
      this.bones[ID[n]].matrixWorld,
    );
    return v;
  }
}

export class Figure extends Skelett {
  sweat = { value: 0.5 };
  gloves: THREE.Group[] = [];
  constructor(
    public who: Who,
    buf: ArrayBuffer,
  ) {
    super(
      Object.fromEntries(
        Object.entries(meta.info[who]).map(([k, v]) => [
          k,
          new V3(...(v as [number, number, number])),
        ]),
      ),
    );
    const J = this.J,
      st = STYLES[who];
    const add = (part: string, mat: THREE.Material, shell = 0) => {
      const P = (meta.parts as unknown as Record<string, Part>)[part],
        w = P.who[who];
      if (!w) return;
      const g = new THREE.BufferGeometry(),
        F = (e: Entry) => new Float32Array(buf, e[0], e[1]),
        I8 = (e: Entry) =>
          new THREE.BufferAttribute(
            new Int8Array(buf, e[0], e[1]),
            e[1] / P.n,
            true,
          );
      g.setIndex(
        new THREE.BufferAttribute(
          new Uint32Array(buf, P.index[0], P.index[1]),
          1,
        ),
      );
      g.setAttribute("position", new THREE.BufferAttribute(F(w.pos), 3));
      g.setAttribute("normal", I8(w.nor));
      g.setAttribute("aCav", I8(w.cav));
      g.setAttribute("aLip", I8(P.lip));
      g.setAttribute("aRef", new THREE.BufferAttribute(F(P.ref), 3));
      g.setAttribute(
        "skinIndex",
        new THREE.BufferAttribute(new Uint8Array(buf, P.si[0], P.si[1]), 4),
      );
      g.setAttribute("skinWeight", new THREE.BufferAttribute(F(P.sw), 4));
      const m = new THREE.SkinnedMesh(g, mat);
      m.bind(this.skel, new THREE.Matrix4());
      m.frustumCulled = false;
      m.castShadow = shell === 0;
      m.receiveShadow = true;
      this.root.add(m);
    };
    const E = EYE,
      brow = `float ex=abs(P.x)-${E[0].toFixed(4)}; float br=smoothstep(1.,.45,length(vec2(ex-.003,(P.y-${(E[1] + 0.0235).toFixed(4)}+ex*ex*9.)*3.6)/.021))*step(.09,P.z);`;
    add(
      "haut",
      patched(
        { color: st.skin, roughness: 0.42 },
        `
      float v=fbm(P*14.); diffuseColor.rgb*=.86+v*.34; diffuseColor.rgb*=mix(vec3(1.),vec3(.3,.25,.25),clamp(-vCav*1.1,0.,1.)); diffuseColor.rgb*=1.+max(vCav,0.)*.32;
      float lp=smoothstep(.62,.95,vLip); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.98,.66,.64),lp*.7);
      ${brow} float hr=${st.hair > 0 ? "smoothstep(-.004,.006,scalp(P)+(n31(P*420.)-.5)*.012)" : "smoothstep(-.004,.006,scalp(P))*step(P.y," + (E[1] + 0.05).toFixed(3) + ")*.75"};
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.009,.008),max(hr,br*.85*(.5+n31(vec3(P.x*900.,P.y*300.,1.))*.6)));
      float beads=smoothstep(.62,.7,n31(P*230.))*uSweat; rough=mix(.5,.27,uSweat*(.45+.55*fbm(P*7.+2.)))-beads*.12+hr*.4+lp*.2;`,
        BUMP("(fbm(@*170.)+smoothstep(.6,.75,n31(@*230.))*.5*uSweat)", 0.00026),
        { uSweat: this.sweat },
      ),
    );
    add(
      "augen",
      patched(
        { color: "#cfc6bb", roughness: 0.12 },
        `vec2 e=vec2(abs(P.x)-${E[0].toFixed(4)},P.y-${E[1].toFixed(4)}); float r=length(e); diffuseColor.rgb=mix(vec3(.05,.022,.012),diffuseColor.rgb*.8,smoothstep(.0056,.0062,r)); diffuseColor.rgb*=smoothstep(.0018,.0026,r)*.9+.1; diffuseColor.rgb*=smoothstep(.013,.006,e.y);`,
      ),
    );
    const cloth = `float ang=atan(P.z,abs(P.x)-.1); float fold=fbm(vec3(P.x*9.,P.y*2.6,P.z*9.)); diffuseColor.rgb*=.66+fold*.62; diffuseColor.rgb*=1.+clamp(vCav,-1.,1.)*.25;`;
    if (who === "ref") {
      add(
        "refhose",
        patched(
          { color: st.trunks, roughness: 0.85 },
          cloth + "if(P.y>1.085) diffuseColor.rgb=vec3(.02);",
        ),
      );
      add(
        "hemd",
        patched(
          { color: "#e6e3da", roughness: 0.8 },
          `float s=step(.5,fract((abs(P.x)>.24?length(P.xy-vec2(.2,1.55)):P.x+.5)*24.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018),s); ${cloth}`,
        ),
      );
      add(
        "stiefel",
        patched({ color: "#0b0b0d", roughness: 0.35 }, "if(P.y<.085) discard;"),
      );
      this.boots("#0b0b0d", true);
      add(
        "hand",
        patched(
          { color: st.skin, roughness: 0.5 },
          "diffuseColor.rgb*=.5+fbm(P*30.)*.4; diffuseColor.rgb*=1.+min(vCav,0.)*.4;",
        ),
      );
    } else {
      add(
        "hose",
        patched(
          { color: st.trunks, roughness: 0.36, side: THREE.DoubleSide },
          `${cloth} float bd=smoothstep(1.052,1.054,P.y); vec3 S=${glCol(st.stripe)}, B=${glCol(st.band)};
        float sd=step(abs(P.z+.012),.034)*step(.12,abs(P.x)); diffuseColor.rgb=mix(diffuseColor.rgb,S*(.7+fold*.6),sd); if(P.y<.752) diffuseColor.rgb*=.8;
        diffuseColor.rgb=mix(diffuseColor.rgb,B*(.75+.45*sin(P.y*620.)*.5+.3),bd); rough=mix(.34+fold*.2,.75,bd);`,
          BUMP("(fbm(vec3(@.x*16.,@.y*5.,@.z*16.)))", 0.012),
        ),
      );
      add(
        "stiefel",
        patched(
          { color: "#d8d5cc", roughness: 0.6 },
          `if(P.y<.085) discard; float sole=0.; float sock=smoothstep(.262,.266,P.y); float lc=step(.5,fract(P.y*46.+abs(abs(P.x)-.2)*14.))*step(.055,P.z)*step(P.y,.25)*step(.03,P.y); diffuseColor.rgb*=.8+fbm(P*30.)*.35; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.42,lc*.6); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.05,.04),sole); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.79,.76),sock);`,
        ),
      );
      this.boots("#d8d5cc", true);
      const N = 16;
      for (let k = 1; k <= N; k++) {
        const u = { uK: { value: k / N }, uL: { value: st.hair } };
        add(
          "haar",
          patched(
            { color: "#0a0706", roughness: 1, specularIntensity: 0.12 },
            `float s=scalp(P); float cl=n31(P*330.)*.55+n31(P*700.)*.45; float edge=smoothstep(0.,.05,s); if(s<(n31(P*300.)-.5)*.01) discard; if(cl<uK*.52+.02) discard; if(uK>.25+edge*.75) discard; float tuft=n31(P*120.)*.6+n31(P*260.)*.4; diffuseColor.rgb*=(.1+uK*uK*2.2)*smoothstep(.25,.75,tuft*.6+cl*.45)*2.;`,
            "",
            u,
            `vec3 rd=normalize(aRef-vec3(0.,${(E[1] + 0.03).toFixed(3)},.02)); float gs=scalp(aRef); transformed+=normalize(rd*.75+normal*.35)*uL*uK*(.25+.95*smoothstep(0.,.085,gs))*(.8+.4*n31(aRef*70.))*smoothstep(-.006,.004,gs);`,
          ),
          k,
        );
      }
      (["L", "R"] as const).forEach((s) => {
        const gl = makeGlove(st.glove),
          h = J[`hand${s}`],
          f = J[`handTip${s}`].clone().sub(h).normalize(),
          m = basis(f, new V3(0, 0, 1));
        gl.quaternion.copy(m);
        if (s === "R") gl.scale.x = -1;
        this.bones[ID[`hand${s}`]].add(gl);
        this.gloves.push(gl);
      });
    }
  }
  private boots(leather: string, laces: boolean) {
    (["L", "R"] as const).forEach((s) =>
      this.bones[ID[`foot${s}`]].add(
        makeBoot(leather, s === "L" ? 1 : -1, this.J[`foot${s}`].y, laces),
      ),
    );
  }
  fist(s: "L" | "R") {
    const d = this.restDir(`hand${s}`, `handTip${s}`);
    return this.at(`hand${s}`, d.multiplyScalar(0.16));
  }
}
function glCol(c: string) {
  const k = new THREE.Color(c);
  return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`;
}
