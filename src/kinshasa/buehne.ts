// Regie: verbindet Figuren, Arena und Kamera. Jedes Bild wird allein aus der Zeit berechnet.
import * as THREE from "three";
import { Arena, HALF, rnd, Splash, Sweat, text3D } from "./arena";
import {
  BELL,
  COUNT,
  curve,
  FALL,
  GREATEST,
  Hit,
  HITS,
  LIGHTS,
  Shot,
  shotAt,
  SHOTS,
} from "./ablauf";
import { ClipName, Figure, Mocap, newPose, Pose } from "./figur";
import { Film } from "./kamera";

const V3 = THREE.Vector3,
  Q4 = THREE.Quaternion,
  V = (x: number, y: number, z: number) => new V3(x, y, z);
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sm = (t: number, a: number, b: number) => {
  const k = cl((t - a) / (b - a));
  return k * k * k * (k * (k * 6 - 15) + 10);
};
const mx = (a: number, b: number, k: number) => a + (b - a) * k;
const AX = V(1, 0, 0),
  AY = V(0, 1, 0);
type Reach = { at: THREE.Vector3; w: number; pole?: THREE.Vector3 };
type Act = {
  clip: ClipName;
  t: number;
  x: number;
  z?: number;
  yaw: number;
  guard?: number;
  lean?: number;
  tired?: number;
  look?: number;
  ground?: boolean;
  lie?: number;
  hide?: boolean;
  arms?: Partial<Record<"L" | "R", Reach>>;
  bend?: number;
  chin?: number;
};
type Who = "A" | "F" | "R";
type Cam = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number?,
  number?,
]; // Ort, Ziel, Brennweite(°), Unschärfe, Schärfeabstand (0 = Ziel)
/** Bildmitte etwas höher, damit unten Platz für Untertitel bleibt */
const LIFT = 0.13;
const CLIPLEN = 3.35;
/** Wippen ohne Ruck: läuft weich vor und zurück durch die Aufnahme */
const idle = (t: number, o = 0) =>
  CLIPLEN * (0.5 - 0.5 * Math.cos(((t + o) / CLIPLEN) * 1.9));
/** Rückstoß nach einem Treffer: schnell hinein, federnd zurück */
const kick = (d: number) =>
  d <= 0
    ? 0
    : d < 0.07
      ? Math.sin((d / 0.07) * Math.PI * 0.5)
      : Math.exp(-(d - 0.07) * 7.5) * (Math.cos((d - 0.07) * 9) * 0.85 + 0.15);

export class Stage {
  arena = new Arena();
  fig: Record<Who, Figure>;
  sweat = new Sweat();
  camera = new THREE.PerspectiveCamera(35, 1080 / 1920, 0.06, 90);
  film: Film;
  renderer: THREE.WebGLRenderer;
  private mo: Mocap;
  private offs = new Map<string, number[]>();
  private texts: Record<string, THREE.Group> = {};
  private dust: THREE.Points;
  private gold: THREE.InstancedMesh;
  private rays: THREE.Group;
  private contact: THREE.InstancedMesh;
  constructor(
    canvas: HTMLCanvasElement,
    figs: ArrayBuffer,
    moves: ArrayBuffer,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(1080, 1920, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.film = new Film(this.renderer, 1080, 1920);
    this.mo = new Mocap(new Int16Array(moves));
    this.fig = {
      A: new Figure("ali", figs),
      F: new Figure("foreman", figs),
      R: new Figure("ref", figs),
    };
    const s = this.arena.scene;
    Object.values(this.fig).forEach((f) => s.add(f.root));
    s.add(this.sweat.mesh, this.camera);
    const M = (c: [number, number, number], r = 0.4) =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(...c).multiplyScalar(0.8),
        emissive: new THREE.Color(...c),
        roughness: r,
        metalness: 0.2,
      });
    const white: [number, number, number] = [0.42, 0.4, 0.37],
      red: [number, number, number] = [0.7, 0.02, 0.015],
      gold: [number, number, number] = [0.8, 0.36, 0.045],
      dk = () =>
        new THREE.MeshStandardMaterial({
          color: "#5c1210",
          roughness: 0.4,
          metalness: 0.5,
          emissive: "#1c0303",
        }),
      gs = () =>
        new THREE.MeshStandardMaterial({
          color: "#a86c14",
          roughness: 0.3,
          metalness: 0.9,
          emissive: "#2c1602",
        });
    const T = (
      k: string,
      lines: [string, [number, number, number]][],
      side: () => THREE.Material,
    ) => {
      const g = new THREE.Group(),
        W = 0.9;
      let y = 0;
      for (const [l, c] of lines) {
        const probe = text3D(l, 1, 0.1, white0, white0),
          b = new THREE.Box3().setFromObject(probe),
          size = Math.min(W / (b.max.x - b.min.x), 0.42),
          row = text3D(l, size, size * 0.3, M(c), side());
        y -= size * 0.37;
        row.position.y = y;
        y -= size * 0.4;
        g.add(row);
      }
      g.children.forEach((c) => (c.position.y -= y / 2));
      g.visible = false;
      this.camera.add(g);
      this.texts[k] = g;
    };
    const white0 = new THREE.MeshBasicMaterial();
    T(
      "niemand",
      [
        ["NIEMAND", white],
        ["GLAUBTE", white],
        ["AN IHN.", red],
      ],
      dk,
    );
    T(
      "foreman",
      [
        ["GEORGE", white],
        ["FOREMAN", red],
      ],
      dk,
    );
    T(
      "ali",
      [
        ["MUHAMMAD", white],
        ["ALI", gold],
      ],
      gs,
    );
    T(
      "rope",
      [
        ["ROPE-A-", white],
        ["DOPE.", red],
      ],
      dk,
    );
    T(
      "great",
      [
        ["THE", white],
        ["GREATEST.", gold],
      ],
      gs,
    );
    COUNT.forEach((_, i) =>
      T(`c${i + 1}`, [[String(i + 1), i === 9 ? red : white]], dk),
    );
    this.contact = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          "varying vec2 v; varying float a; void main(){ v=uv-.5; a=instanceMatrix[1][1]; mat4 m=instanceMatrix; m[1][1]=1.; gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.); }",
        fragmentShader:
          "varying vec2 v; varying float a; void main(){ gl_FragColor=vec4(0.,.004,.012,a*pow(max(0.,1.-length(v)*2.),1.4)); }",
      }),
      27,
    );
    this.contact.frustumCulled = false;
    s.add(this.contact);
    const n = 700,
      p = new Float32Array(n * 3),
      q = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      p.set(
        [(rnd(i, 31) - 0.5) * 9, rnd(i, 32) * 5, (rnd(i, 33) - 0.5) * 9],
        i * 3,
      );
      q[i] = rnd(i, 34);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("aS", new THREE.BufferAttribute(q, 1));
    this.dust = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uT: { value: 0 }, uA: { value: 1 }, uG: { value: 0 } },
        vertexShader:
          "attribute float aS; uniform float uT; varying float vA; void main(){ vec3 p=position; p.x+=sin(uT*.3+aS*40.)*.4; p.y=mod(p.y+uT*(.05+aS*.1),5.); p.z+=cos(uT*.23+aS*70.)*.4; vec4 v=viewMatrix*vec4(p,1.); vA=(.3+.7*aS)*smoothstep(.25,.9,-v.z)*(.6+.4*sin(uT*2.+aS*90.)); gl_Position=projectionMatrix*v; gl_PointSize=clamp((5.+aS*10.)/-v.z,1.5,34.); }",
        fragmentShader:
          "uniform float uA,uG; varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(mix(vec3(.75,.8,1.),vec3(1.,.6,.18),uG)*smoothstep(.5,.0,d)*vA*uA*.3,1.); }",
      }),
    );
    this.dust.frustumCulled = false;
    s.add(this.dust);
    this.gold = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.028, 0.045),
      new THREE.MeshStandardMaterial({
        color: "#ffc04a",
        metalness: 0.85,
        roughness: 0.25,
        side: THREE.DoubleSide,
        emissive: "#ff9a20",
        emissiveIntensity: 0.55,
      }),
      1100,
    );
    this.gold.frustumCulled = false;
    s.add(this.gold);
    this.rays = new THREE.Group();
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.75 + rnd(i, 41) * 0.8, 14).translate(0, 7, 0),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          uniforms: { uI: { value: 0 } },
          vertexShader:
            "varying vec2 v; void main(){ v=uv; vec3 p=position; p.x*=.12+uv.y*1.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }",
          fragmentShader:
            "varying vec2 v; uniform float uI; void main(){ float a=smoothstep(0.,.5,v.x)*smoothstep(1.,.5,v.x)*pow(1.-v.y,1.6)*smoothstep(0.,.08,v.y); gl_FragColor=vec4(vec3(1.,.58,.16)*a*uI,1.); }",
        }),
      );
      m.rotation.z = (i / 18) * Math.PI * 2;
      this.rays.add(m);
    }
    this.camera.add(this.rays);
  }

  /** Was tun die drei Figuren zur Videozeit t (Kampfzeit w)? */
  private acts(s: Shot, t: number, w: number): Record<Who, Act> {
    const R = Math.PI / 2,
      k = (t - s.a) / (s.b - s.a),
      at = s.attack,
      ref: Act = {
        clip: "warten",
        t: idle(w, 2),
        x: -0.2,
        z: -2.1,
        yaw: 0.1,
        look: 0,
      };
    const fi: Act = { clip: "warten", t: idle(w), x: -0.62, yaw: R, look: 1 },
      al: Act = { clip: "warten", t: idle(w, 1.1), x: 0.62, yaw: -R, look: 1 };
    if (at) {
      const a: Act = { clip: at.clip, t: w, x: 0, yaw: 0, look: 0.6 };
      if (at.by === "F") Object.assign(fi, a, { x: -0.55, yaw: R });
      else Object.assign(al, a, { x: 0.55, yaw: -R });
    }
    const r = (o: {
        F?: Partial<Act>;
        A?: Partial<Act>;
        R?: Partial<Act>;
      }) => ({
        F: { ...fi, ...o.F },
        A: { ...al, ...o.A },
        R: { ...ref, ...o.R },
      }),
      wall = 2.6;
    switch (s.id) {
      case "licht":
        return r({ F: { hide: true }, A: { hide: true }, R: { hide: true } });
      case "handschuhe":
        return r({
          F: { hide: true },
          R: { hide: true },
          A: { x: 0, guard: 1, chin: 0.1 },
        });
      case "flug":
        return r({ F: { x: -0.95 }, A: { x: 0.95 } });
      case "foreman":
      case "ali":
        return r({
          F: { x: -0.8, hide: s.id === "ali" },
          A: { x: 0.8, hide: s.id === "foreman" },
          R: { hide: true },
        });
      case "duell":
        return r({
          F: { x: -0.5, guard: 0.1 },
          A: { x: 0.5, guard: 0.1 },
          R: { x: 0, z: -0.95, yaw: 0 },
        });
      case "schlag1":
      case "ego":
      case "schulter":
        return r({ A: { guard: 1 } });
      case "koerper":
        return r({ A: { guard: 0.85, bend: 0.12 } });
      case "plan":
        return r({ A: { x: 1.0, guard: 0.75 }, F: { x: -0.7 } });
      case "seile": {
        const q = sm(t, 23.7, 24.75);
        return r({
          A: {
            x: mx(1.6, wall, q),
            guard: sm(t, 24.6, 25.2),
            lean: sm(t, 24.35, 25.0),
          },
          F: { x: mx(0.1, wall - 1.35, sm(t, 23.8, 25.2)), guard: 0.2 },
        });
      }
      case "deckung":
      case "zeitlupe":
      case "muede":
      case "rope": {
        const tired = s.id === "muede" ? 0.75 : s.id === "rope" ? 1 : 0;
        return r({
          A: { x: wall, guard: 1, lean: 1 - 0.12 * Math.sin(w * 2.2) },
          F: { x: wall - 1.2, tired },
          R: { x: 1.2, z: -2.0, yaw: 0.4 },
        });
      }
      case "augen":
        return r({
          A: { x: wall, guard: 0.8, lean: 0.8, chin: 0.1 },
          F: { x: wall - 1.3, tired: 1 },
        });
      case "runde8":
        return r({ F: { x: -0.9, tired: 0.6 }, A: { x: 0.9 } });
      case "konter":
      case "kreis1":
      case "kreis2":
        return r({
          F: { guard: s.id === "konter" ? 0.55 : 0.2, tired: 0.5, look: 0.5 },
          R: {
            z: s.id === "kreis2" ? 2.3 : -2.2,
            yaw: s.id === "kreis2" ? Math.PI : 0.1,
          },
        });
      case "rechte":
        return r({ F: { guard: 0.0, tired: 0.7, look: 0.4 } });
      case "fall":
        return r({
          F: {
            clip: "sturz",
            t: w,
            x: -0.75,
            z: 0.05,
            yaw: R + 0.4 * sm(w, 0.1, 0.9),
            look: 0,
            lie: 1,
          },
          A: { x: 0.75, guard: 0 },
          R: { x: -1.2, z: -2.2 },
        });
      case "zaehlen":
      case "zaehlen2": {
        const up = s.id === "zaehlen2" ? sm(t, 55.6, 58) : 0;
        return r({
          F: {
            clip: "auf",
            t: 0.4 + w * 0.5 + up * 1.7,
            x: -0.6,
            z: 0.1,
            yaw: -R,
            look: 0,
            lie: 1,
          },
          A: { x: 2.1, z: -1.7, yaw: -R - 0.6, look: 0 },
          R: {
            x: 0.15,
            z: -1.45,
            yaw: 0.1,
            bend: 0.42,
            arms: { R: { at: this.countArm(t), w: 1, pole: V(-1, 0.2, 0.3) } },
          },
        });
      }
      default: {
        const u = s.id === "sieg" ? sm(t, 58.15, 59.0) : 1,
          b = Math.sin(t * 5.2) * 0.035;
        return r({
          F: { hide: true },
          R: { hide: true },
          A: {
            x: 0,
            z: -0.9,
            yaw: 0,
            look: 0,
            chin: -0.22 * u,
            arms: {
              L: { at: V(0.4, 2.2 + b, 0.1), w: u, pole: V(1, 0, 0.1) },
              R: { at: V(-0.4, 2.2 - b, 0.1), w: u, pole: V(-1, 0, 0.1) },
            },
          },
        });
      }
    }
    void k;
  }
  private countArm(t: number) {
    const i = COUNT.findLastIndex((c) => c <= t + 0.12),
      d = i < 0 ? 0 : t - COUNT[i] + 0.12,
      h = i < 0 ? 0 : d < 0.12 ? 1 - sm(d, 0, 0.12) : sm(d, 0.2, 0.45);
    return V(-0.3, mx(1.05, 1.75, h), mx(0.62, 0.35, h));
  }

  /** Setzt eine Figur in Haltung: Aufnahme + Deckung + Müdigkeit + Seil + Treffer-Reaktion */
  private put(
    who: Who,
    a: Act,
    t: number,
    w: number,
    hits: Hit[],
    reach: Partial<Record<"L" | "R", Reach>> = {},
    slow = false,
  ): Pose {
    const f = this.fig[who],
      p = this.mo.sample(a.clip, a.t, newPose()),
      rot = (
        n: "hip" | "spine" | "chest" | "neck" | "head",
        ax: THREE.Vector3,
        r: number,
      ) => p.q[n].premultiply(new Q4().setFromAxisAngle(ax, r));
    f.root.visible = !a.hide;
    f.root.position.set(a.x, 0, a.z ?? 0);
    f.root.rotation.y = a.yaw;
    if (a.look) {
      // Blick zum Gegner
      const h = V(0, 0, 1).applyQuaternion(p.q.head),
        y = Math.atan2(h.x, h.z),
        e = Math.asin(cl(h.y, -1, 1));
      rot("head", AY, -y * 0.85 * a.look);
      p.q.head.multiply(
        new Q4().setFromAxisAngle(AX, (e + 0.13) * 0.8 * a.look),
      );
      rot("neck", AY, -y * 0.4 * a.look);
      const c = V(0, 0, 1).applyQuaternion(p.q.chest),
        cy = Math.atan2(c.x, c.z);
      if (!hits.length || !a.guard) void cy;
    }
    const br =
      Math.sin(t * (a.tired ? 6.2 : 4.4)) * (0.018 + (a.tired ?? 0) * 0.04);
    rot("chest", AX, br);
    if (a.tired) {
      const q = a.tired;
      rot("spine", AX, 0.13 * q);
      rot("chest", AX, 0.2 * q);
      rot("neck", AX, 0.2 * q);
      rot("head", AX, (0.2 + 0.05 * Math.sin(t * 3.1)) * q);
      rot("chest", V(0, 0, 1), Math.sin(t * 1.7) * 0.07 * q);
      p.p.x += Math.sin(t * 1.7) * 0.05 * q;
    }
    f.jaw = 0.02 + (a.tired ?? 0) * (0.13 + 0.05 * Math.sin(t * 6.2));
    if (a.lean) {
      const q = a.lean;
      for (const [n, r] of [
        ["hip", 0.1],
        ["spine", 0.26],
        ["chest", 0.4],
        ["neck", 0.24],
        ["head", 0.05],
      ] as const)
        rot(n, AX, -r * q);
      p.p.y -= 0.05 * q;
      for (const l of ["legL", "legR"] as const)
        p.d[l].applyAxisAngle(AX, -0.16 * q);
      for (const l of ["shinL", "shinR"] as const)
        p.d[l].applyAxisAngle(AX, 0.1 * q);
    }
    if (a.bend) {
      for (const [n, r] of [
        ["hip", 0.35],
        ["spine", 0.8],
        ["chest", 1.1],
        ["neck", 1.0],
        ["head", 0.7],
      ] as const)
        rot(n, AX, r * a.bend);
    }
    if (a.chin) {
      rot("head", AX, a.chin);
      rot("neck", AX, a.chin * 0.5);
      if (a.chin < 0) rot("chest", AX, a.chin * 0.5);
    }
    let push = 0;
    for (const h of hits) {
      const d = slow ? t - h.t : w - h.w,
        k = kick(d) * h.power,
        sg = h.hand === "R" ? -1 : 1;
      if (d <= 0) continue;
      if (h.goal === "face") {
        rot("head", AX, -0.42 * k);
        rot("head", AY, sg * 0.62 * k);
        rot("neck", AX, -0.24 * k);
        rot("neck", AY, sg * 0.25 * k);
        rot("chest", AX, -0.12 * k);
        rot("chest", AY, sg * 0.16 * k);
        f.jaw += 0.14 * Math.abs(k);
      } else if (h.goal === "body") {
        rot("spine", AX, 0.16 * k);
        rot("chest", AX, 0.24 * k);
        rot("chest", AY, sg * 0.1 * k);
        rot("head", AX, 0.12 * k);
        p.p.z -= 0.05 * k;
        f.jaw += 0.12 * Math.abs(k);
      } else {
        push += k;
        rot("head", AX, -0.13 * k);
        rot("chest", AX, -0.08 * k);
        rot("chest", AY, sg * 0.08 * k);
      }
      p.p.z -= 0.035 * k;
    }
    f.jaw = Math.min(f.jaw, 0.17);
    if (a.guard) {
      // Hände vors Gesicht, an den Kopf gebunden
      f.apply(p, { ground: !a.lie });
      const inv = f.root.matrixWorld.clone().invert(),
        head = f.at("head").applyMatrix4(inv),
        q = p.q.head.clone().slerp(p.q.chest, 0.35);
      for (const s of ["L", "R"] as const) {
        const g = s === "L" ? 1 : -1,
          last = hits
            .filter(
              (h) => h.goal === "guard" && (h.hand === "R" ? "L" : "R") === s,
            )
            .reduce((n, h) => n + kick(slow ? t - h.t : w - h.w) * h.power, 0);
        reach[s] ??= {
          at: V(
            g * (0.088 - 0.012 * push),
            -0.075 + (s === "R" ? -0.02 : 0.015),
            0.215 - 0.05 * cl(last, -0.5, 1.5) - 0.02 * push,
          )
            .applyQuaternion(q)
            .add(head),
          w: a.guard,
          pole: V(g * 0.35, -1, 0.1),
        };
      }
    }
    f.apply(p, { reach: { ...reach, ...a.arms }, ground: !a.lie });
    if (a.lie) {
      // Rumpf liegt auf, Hände und Füße werden notfalls auf die Matte angehoben
      const side = a.clip === "auf" ? 0.15 : 0.095,
        drop = () => {
          let m = 9;
          for (const [n, r] of [
            ["head", 0.09],
            ["chest", side],
            ["spine", side],
            ["hip", side],
            ["neck", 0.07],
          ] as const)
            m = Math.min(m, f.at(n).y - r);
          if (a.clip === "sturz")
            for (const n of ["footL", "footR"])
              m = Math.min(m, f.at(n).y - 0.08);
          f.bones[0].position.y -= m;
          f.root.updateMatrixWorld(true);
        };
      drop();
      if (a.clip === "auf")
        for (let q = 0; q < 3; q++)
          for (const x of ["L", "R"] as const) {
            const up = 0.085 - f.at(`foot${x}`).y;
            if (up > 0.003) {
              p.d[`leg${x}`].y += up / 0.9;
              p.d[`leg${x}`].normalize();
              p.d[`shin${x}`].y += up / 0.9;
              p.d[`shin${x}`].normalize();
              f.apply(p, { ground: false });
              drop();
            }
          }
      const inv = f.root.matrixWorld.clone().invert(),
        dy = f.bones[0].position.y - p.p.y,
        lift: typeof reach = {};
      for (const x of ["L", "R"] as const) {
        const g = f.at(`hand${x}`),
          k = f.fist(x),
          up = Math.max(0.09 - g.y, 0.09 - k.y);
        if (up > 0) {
          g.y += up;
          lift[x] = { at: g.applyMatrix4(inv).sub(V(0, dy, 0)), w: 1 };
        }
      }
      if (lift.L || lift.R) {
        f.apply(p, { ground: false, reach: lift });
        drop();
      }
    }
    return p;
  }
  private goal(def: Who, h: Hit) {
    // Trefferpunkt auf der Oberfläche des Gegners
    const f = this.fig[def],
      fw = V(Math.sin(f.root.rotation.y), 0, Math.cos(f.root.rotation.y)),
      side = V(fw.z, 0, -fw.x),
      sg = h.hand === "R" ? 1 : -1;
    if (h.goal === "guard") {
      const g = h.hand === "R" ? "L" : "R";
      return f.at(`hand${g}`).lerp(f.fist(g), 0.55).addScaledVector(fw, 0.07);
    }
    if (h.goal === "face")
      return f
        .at("head")
        .add(V(0, 0.045, 0))
        .addScaledVector(fw, 0.105)
        .addScaledVector(side, sg * 0.04);
    return f
      .at("spine")
      .lerp(f.at("chest"), 0.3)
      .addScaledVector(fw, 0.15)
      .addScaledVector(side, sg * 0.07);
  }
  private offsets(s: Shot, hits: Hit[]) {
    let o = this.offs.get(s.id);
    if (o) return o;
    o = hits.map((h) => {
      const { atk, def, T } = this.aim(s, h, hits),
        f = this.fig[atk],
        S = f.at(`arm${h.hand}`),
        L = (f.len("armL", "foreL") + f.len("foreL", "handL")) * 0.93,
        fw = Math.sin(f.root.rotation.y) > 0 ? 1 : -1;
      void def;
      const dir = T.clone().sub(S).normalize(),
        wr = T.clone().addScaledVector(dir, -0.185),
        dy = wr.y - S.y,
        dz = wr.z - S.z,
        need = Math.sqrt(Math.max(0.05, L * L - dy * dy - dz * dz));
      return (wr.x - S.x) * fw - need;
    });
    this.offs.set(s.id, o);
    return o;
  }
  private aim(s: Shot, h: Hit, hits: Hit[]) {
    const a = this.acts(s, h.t, h.w),
      atk = h.by,
      def: Who = atk === "A" ? "F" : "A";
    this.put(def, a[def], h.t, h.w, hits, {}, !!a.F.tired);
    const T = this.goal(def, h);
    this.put(atk, a[atk], h.t, h.w, []);
    return { atk, def, T };
  }
  miss: number[] = [];
  private pose(s: Shot, t: number, w: number) {
    const a = this.acts(s, t, w),
      hits = HITS.filter((h) => h.shot === s.id);
    this.put("R", a.R, t, w, []);
    const pts: { h: Hit; p: THREE.Vector3; dir: THREE.Vector3 }[] = [];
    if (!s.attack || !hits.length) {
      this.put("A", a.A, t, w, []);
      this.put("F", a.F, t, w, []);
      return pts;
    }
    const atk = s.attack.by,
      def: Who = atk === "A" ? "F" : "A",
      slow = !!a.F.tired && atk === "F",
      o = this.offsets(s, hits),
      fw = Math.sin(a[atk].yaw) > 0 ? 1 : -1;
    for (const h of hits) {
      const { T } = this.aim(s, h, hits);
      pts.push({ h, p: T, dir: V(fw, 0.1, 0) });
    }
    this.put(def, a[def], t, w, hits, {}, slow);
    let off = o[0];
    hits.forEach((h, i) => {
      if (i && w > hits[i - 1].w)
        off = mx(o[i - 1], o[i], sm(w, hits[i - 1].w, h.w));
    });
    a[atk].x += off * fw;
    this.put(atk, a[atk], t, w, []);
    const f = this.fig[atk],
      inv = f.root.matrixWorld.clone().invert(),
      reach: Partial<Record<"L" | "R", Reach>> = {};
    for (const s2 of ["L", "R"] as const) {
      let best = 0;
      hits.forEach((h, i) => {
        if (h.hand !== s2) return;
        const d = w - h.w,
          k = d < 0 ? sm(d, -0.17, -0.015) : 1 - sm(d, 0.035, 0.2);
        if (k <= best) return;
        best = k;
        const T =
            d > 0 ? pts[i].p.clone().lerp(this.goal(def, h), 0.8) : pts[i].p,
          S = f.at(`arm${s2}`),
          dir = T.clone().sub(S).normalize();
        reach[s2] = {
          at: T.clone()
            .addScaledVector(dir, -0.185 + (h.goal === "guard" ? 0 : 0.02))
            .applyMatrix4(inv),
          w: k,
        };
        if (Math.abs(d) < 1e-3) this.miss.push(i);
      });
    }
    this.put(atk, a[atk], t, w, [], reach);
    return pts;
  }

  private cam(s: Shot, t: number, w: number): Cam {
    const k = (t - s.a) / (s.b - s.a),
      e = sm(k, 0, 1),
      { A, F } = this.fig,
      h = (f: Figure) => f.at("head").add(V(0, 0.05, 0)),
      a = h(A),
      f = h(F),
      orb = (
        cx: number,
        cz: number,
        r: number,
        y: number,
        ang: number,
        ly: number,
        fov: number,
        ap = 0.25,
      ): Cam => {
        const x = cx + Math.sin(ang) * r,
          z = cz + Math.cos(ang) * r,
          m = Math.max(
            1,
            Math.abs(z) / 2.8,
            (x - cx) / Math.max(0.3, 2.8 - cx) > 1
              ? (x - cx) / Math.max(0.3, 2.8 - cx)
              : 1,
          );
        return [
          cx + (x - cx) / m,
          y,
          cz + (z - cz) / m,
          cx,
          ly,
          cz,
          2 * Math.atan(Math.tan((fov * Math.PI) / 360) * m) * 57.2958,
          ap,
        ];
      };
    switch (s.id) {
      case "licht":
        return [
          mx(0.5, 0, e),
          mx(0.5, 1.1, e),
          mx(4.9, 3.9, e),
          0,
          mx(2.6, 2.9, e),
          -3,
          62,
          0.05,
        ];
      case "handschuhe": {
        const g = A.fist("L").lerp(A.fist("R"), 0.5);
        return [
          g.x - mx(1.9, 1.0, e),
          g.y - 0.1,
          g.z + mx(0.35, 0.12, e),
          g.x,
          g.y - 0.02,
          g.z,
          36,
          0.12,
        ];
      }
      case "flug": {
        const z = mx(19, 4.3, Math.pow(k, 0.8) * 0.55 + e * 0.45),
          y = curve(
            [
              [4.3, 1.75],
              [5.6, 1.35],
              [9.5, 0.75],
              [12, 1.9],
              [19, 5.4],
            ],
            z,
          );
        return [
          Math.sin(t * 2) * 0.12,
          y,
          z,
          0,
          mx(2.6, 1.25, e),
          0,
          mx(58, 46, e),
          0.12,
          0,
        ];
      }
      case "foreman":
        return [
          f.x + mx(2.5, 1.75, e),
          mx(1.0, 1.35, e),
          f.z + mx(1.0, 0.45, e),
          f.x,
          f.y - mx(0.14, 0.02, e),
          f.z,
          42,
          0.16,
        ];
      case "duell":
        return orb(0, 0, mx(3.2, 2.7, e), 1.5, mx(-0.35, 0.3, k), 1.5, 40, 0.2);
      case "ali":
        return [
          a.x - mx(2.5, 1.7, e),
          mx(1.0, 1.4, e),
          a.z + mx(-0.9, 0.5, e),
          a.x,
          a.y - mx(0.14, 0.02, e),
          a.z,
          42,
          0.16,
        ];
      case "glocke":
        return [
          mx(0.75, 0.3, e),
          30 + mx(-0.2, 0.05, e),
          mx(2.0, 1.5, e),
          0.04,
          30.02,
          0,
          36,
          0.4,
        ];
      case "schlag1":
        return orb(
          (a.x + f.x) / 2,
          0,
          mx(3.1, 2.6, e),
          1.35,
          mx(-0.75, -0.2, k),
          1.35,
          42,
          0.18,
        );
      case "ego": {
        const q = A.at("head", V(0, 0.055, 0.03));
        return [
          q.x - 0.02,
          q.y + 0.03,
          q.z,
          f.x,
          f.y - 0.12,
          f.z,
          74,
          0.1,
          0.9,
        ];
      }
      case "koerper":
        return orb(
          (a.x + f.x) / 2,
          0,
          mx(2.0, 1.75, e),
          1.0,
          mx(0.6, 0.1, k),
          1.3,
          46,
          0.25,
        );
      case "schulter":
        return [
          f.x - 0.55,
          f.y + 0.22,
          f.z - 0.52,
          a.x,
          a.y - 0.08,
          a.z,
          50,
          0.24,
        ];
      case "plan": {
        const d = mx(0.75, 2.3, e);
        return [
          a.x - d,
          a.y + 0.02,
          a.z + 0.18 * d,
          a.x,
          a.y - 0.05,
          a.z,
          2 * Math.atan(0.33 / d) * 57.3,
          0.35,
        ];
      } // Dolly-Zoom
      case "seile":
        return orb(
          (a.x + f.x) / 2 + 0.1,
          0,
          mx(3.6, 3.3, e),
          mx(0.75, 1.1, e),
          mx(-0.5, 0.1, k),
          1.2,
          46,
          0.2,
        );
      case "deckung":
        return orb(
          a.x - 0.35,
          0,
          1.75,
          1.5,
          mx(0.35, -0.55, k),
          1.38,
          44,
          0.28,
        );
      case "zeitlupe":
        return orb(
          a.x - 0.1,
          0,
          mx(1.35, 1.12, e),
          a.y + mx(-0.12, 0.05, e),
          mx(-0.85, 0.75, k),
          a.y - 0.06,
          42,
          0.3,
        );
      case "muede":
        return [
          f.x + mx(0.75, 0.62, e),
          f.y - 0.1,
          f.z + 0.85,
          f.x,
          f.y - 0.06,
          f.z,
          38,
          0.4,
        ];
      case "augen":
        return [
          a.x - mx(0.95, 0.55, e),
          a.y + 0.03,
          a.z + mx(0.35, 0.12, e),
          a.x,
          a.y - 0.01,
          a.z,
          30,
          0.6,
        ];
      case "rope":
        return orb(
          (a.x + f.x) / 2 + 0.12,
          0,
          mx(3.3, 3.9, e),
          mx(1.25, 1.2, e),
          mx(0.3, -0.25, k),
          1.2,
          44,
          0.06,
        );
      case "runde8":
        return [
          mx(0.6, 0, e),
          mx(3.8, 2.2, sm(k, 0.45, 1)),
          mx(1.6, 4.4, e),
          0,
          mx(5.0, 2.6, sm(k, 0.5, 1)),
          -13.5,
          42,
          0.02,
        ];
      case "konter":
        return [
          a.x + 0.62,
          a.y + 0.12,
          a.z + 0.62,
          f.x,
          f.y - 0.1,
          f.z,
          48,
          0.24,
        ];
      case "kreis1":
        return orb(
          (a.x + f.x) / 2,
          0,
          2.6,
          1.45,
          mx(-0.9, 1.1, k),
          1.42,
          42,
          0.22,
        );
      case "kreis2":
        return orb(
          (a.x + f.x) / 2,
          0,
          2.45,
          mx(1.1, 1.6, k),
          mx(1.95, 4.3, k),
          1.45,
          44,
          0.22,
        );
      case "rechte":
        return orb(
          f.x + mx((a.x - f.x) * 0.36, 0.17, sm(t, 48.1, 49.0)),
          0,
          mx(3.4, 1.3, sm(t, 47.4, 49.2)),
          f.y - 0.05,
          mx(0.55, -0.45, sm(t, 47.3, 50.25)),
          f.y - 0.06,
          40,
          0.38,
        );
      case "fall":
        return orb(
          -0.8,
          0,
          mx(2.9, 3.2, e),
          mx(1.1, 0.42, sm(k, 0.1, 0.8)),
          mx(0.5, 0.15, k),
          mx(1.2, 0.35, sm(k, 0.1, 0.75)),
          48,
          0.2,
        );
      case "zaehlen": {
        const m = f.clone().lerp(F.at("hip"), 0.45);
        return [
          m.x + mx(0.5, 0.1, e),
          0.36,
          Math.min(2.8, m.z + mx(2.3, 1.9, e)),
          m.x,
          mx(0.75, 0.85, e),
          m.z - 0.3,
          56,
          0.2,
        ];
      }
      case "zaehlen2": {
        const m = f.clone().lerp(F.at("hip"), 0.5);
        return [
          m.x + mx(-0.9, -0.2, e),
          mx(0.6, 0.9, e),
          2.75,
          m.x,
          mx(0.85, 1.0, e),
          -0.4,
          54,
          0.3,
        ];
      }
      case "sieg":
        return [
          mx(0.9, -0.5, e),
          mx(0.45, 0.75, e),
          mx(1.3, 2.3, e),
          0,
          mx(1.35, 1.52, e),
          -0.9,
          46,
          0.14,
        ];
      default:
        return [
          mx(-0.4, 0.2, k),
          mx(0.7, 0.85, e),
          mx(2.45, 2.85, e),
          0,
          mx(1.62, 1.7, e),
          -0.9,
          53,
          0.06,
        ];
    }
    void w;
  }
  private setCam(s: Shot, t: number, w: number, hits: Hit[]) {
    const c = this.cam(s, t, w),
      n = (q: number, f: number) =>
        Math.sin(t * f + q) * 0.6 + Math.sin(t * f * 1.73 + q * 2.1) * 0.4;
    let sh = 0;
    for (const h of hits) {
      const d = t - h.t;
      if (d >= 0) sh += Math.exp(-d * 9) * (h.power > 1.8 ? 2.2 : h.power);
    }
    if (s.id === "fall") {
      const d = t - FALL;
      if (d > 0) sh += 2 * Math.exp(-d * 6);
    }
    if (s.id === "greatest") {
      const d = t - GREATEST;
      if (d > 0) sh += 1.4 * Math.exp(-d * 5);
    }
    const C = this.camera,
      D = Math.hypot(c[0] - c[3], c[1] - c[4], c[2] - c[5]),
      hh = 0.006;
    C.position.set(
      c[0] + n(1, 1.3) * hh + n(4, 61) * sh * 0.012,
      c[1] + n(2, 1.1) * hh + n(5, 67) * sh * 0.016,
      c[2] + n(3, 0.9) * hh,
    );
    C.lookAt(c[3] + n(6, 1.2) * hh * D, c[4] + n(7, 1.4) * hh * D, c[5]);
    C.rotateZ(n(8, 0.8) * 0.006 + n(9, 53) * sh * 0.012);
    C.fov = c[6];
    C.updateProjectionMatrix();
    C.projectionMatrix.elements[9] = -LIFT;
    C.projectionMatrixInverse.copy(C.projectionMatrix).invert();
    C.updateMatrixWorld(true);
    return {
      focus: c[8] || D,
      ap: c[7] ?? 0.2,
      look: V(c[3], c[4], c[5]),
      shake: sh,
    };
  }

  render(t: number) {
    const s = shotAt(t),
      w = curve(s.w, t),
      hits = HITS.filter((h) => h.shot === s.id),
      dt = 1 / 120,
      t0 = Math.max(s.a, t - dt),
      ar = this.arena,
      cz = { v: V(0, 0, 0) };
    // Bewegungsunschärfe der Kamera: Blickpunkt kurz vorher und jetzt vergleichen
    this.pose(s, t0, curve(s.w, t0));
    const c0 = this.setCam(s, t0, w, hits);
    cz.v.copy(c0.look).project(this.camera);
    const f0 = this.camera.fov,
      d0 = c0.focus;
    this.fig.A.sweat.value = this.fig.F.sweat.value =
      t < 16 ? 0.35 : t < 58 ? 0.55 + 0.45 * sm(t, 16, 28) : 1;
    const pts = this.pose(s, t, w),
      c = this.setCam(s, t, w, hits),
      C = this.camera,
      now = c0.look.clone().project(C),
      old = cz.v,
      blur: [number, number] = [
        cl((now.x - old.x) * 0.5, -0.05, 0.05),
        cl((now.y - old.y) * 0.5, -0.03, 0.03),
      ],
      zoom = cl(d0 / c.focus - 1 + (f0 - C.fov) * 0.012, -0.05, 0.05);
    // Kontaktschatten dort, wo der Körper die Matte berührt
    (["A", "F", "R"] as const).forEach((who, q) =>
      [
        "footL",
        "footR",
        "hip",
        "chest",
        "head",
        "spine",
        "handL",
        "handR",
        "shinL",
      ].forEach((j, i) => {
        const f = this.fig[who],
          v = f.at(j),
          z = i < 2 ? 0.36 : i === 4 || i > 5 ? 0.4 : 0.72,
          al = f.root.visible
            ? 0.75 * (1 - sm(v.y, i < 2 ? 0.08 : 0.1, i < 2 ? 0.3 : 0.42))
            : 0;
        if (i < 2) v.add(V(0, 0, 0.05).applyQuaternion(f.root.quaternion));
        this.contact.setMatrixAt(
          q * 9 + i,
          new THREE.Matrix4().makeScale(z, al, z).setPosition(v.x, 0.004, v.z),
        );
      }),
    );
    this.contact.instanceMatrix.needsUpdate = true;
    // Glocke
    const bellHit = BELL.reduce(
        (n, b) => n + (t >= b ? Math.exp(-(t - b) * 5) : 0),
        0,
      ),
      hd = Math.min(
        ...BELL.map((b) => (t < b ? cl((b - t) / 0.14) : cl((t - b) / 0.2))),
      );
    ar.hammer.rotation.z = mx(0.62, 0.1, sm(hd, 0, 1));
    ar.bell.rotation.set(
      Math.sin(t * 70) * 0.012 * bellHit,
      Math.sin(t * 83) * 0.012 * bellHit,
      0,
    );
    // Seile folgen dem Rücken
    const pu = [0, 0, 0, 0];
    let rz = 0;
    if (
      ["seile", "deckung", "zeitlupe", "muede", "augen", "rope"].includes(s.id)
    ) {
      const A = this.fig.A,
        js = ["hip", "spine", "chest", "neck"].map((n) => A.at(n));
      rz = js[2].z;
      [0.46, 0.78, 1.08, 1.36].forEach((y, i) => {
        if (i < 2) {
          pu[i] = cl(js[0].x + 0.1 - HALF, 0, 0.5) * (i ? 0.8 : 0);
          return;
        }
        let x = js[0].x;
        for (let q = 0; q < 3; q++)
          if (y >= js[q].y && y <= js[q + 1].y)
            x = mx(
              js[q].x,
              js[q + 1].x,
              (y - js[q].y) / (js[q + 1].y - js[q].y),
            );
          else if (y > js[3].y) x = js[3].x;
        pu[i] = cl(x + 0.135 - HALF, 0, 0.7);
      });
    }
    ar.pushRopes(
      pu,
      rz,
      hits.reduce(
        (n, h) =>
          n +
          (w > h.w ? Math.exp(-(w - h.w) * 6) * Math.sin((w - h.w) * 45) : 0),
        0,
      ),
    );
    // Schweiß
    const list: Splash[] = pts.map(({ h, p, dir }, i) => ({
      t: h.w,
      at: p.clone(),
      dir: h.goal === "body" ? dir : dir.clone().add(V(0, 0.25, 0)),
      n: Math.round(
        (s.id === "zeitlupe" ? 280 : 130) *
          (h.power > 1.8 ? 2.2 : h.power < 0.4 ? 0.7 : 1),
      ),
      speed: 2.6 * (h.power > 1.8 ? 1.5 : 1),
      seed: i + 1 + SHOTS.indexOf(s),
    }));
    this.sweat.update(w, list);
    // Licht
    const intro = (i: number) =>
      t < 2.75
        ? LIGHTS.reduce((n, l, q) => {
            const on = i % 3 === q || (q === 2 && i === 9);
            if (!on || t < l) return n;
            const d = t - l;
            return (
              n +
              (d < 0.22
                ? Math.sin(d * 90) > -0.2
                  ? 1.5
                  : 0.1
                : 1 + 0.5 * Math.exp(-(d - 0.22) * 8))
            );
          }, 0)
        : 1;
    const quiet = sm(t, 50.6, 51.4) * (1 - sm(t, 57.8, 58.2)),
      win = sm(t, 58, 59.2),
      id = s.id,
      flash = hits
        .filter((h) => h.by === "A")
        .reduce(
          (n, h) =>
            n +
            (t >= h.t
              ? Math.exp(-(t - h.t) * 13) * Math.min(1, h.power) * 0.4
              : 0),
          0,
        ),
      dark = id === "handschuhe" ? 0.9 * sm(t, 2.8, 3.6) : 1;
    ar.board.group.visible = ![
      "foreman",
      "ali",
      "handschuhe",
      "rope",
      "greatest",
      "zaehlen",
      "zaehlen2",
    ].includes(id);
    ar.setBoard(
      t < 21.8 ? 1 : t < 31.9 ? 3 : t < 40 ? 5 : t < 40.85 ? 7 : 8,
      t < 40
        ? "2:14"
        : t < 58
          ? `0:${String(Math.max(2, Math.round(20 - (t - 40.3)))).padStart(2, "0")}`
          : "K.O.".replace("K.O.", "0:02"),
    );
    ar.update(t, {
      power: (i) =>
        intro(i) *
        (id === "handschuhe" ? 0.35 : 1) *
        (1 - quiet * 0.35) *
        (id === "runde8"
          ? 0.75 + 0.35 * Math.sin(t * 40) * Math.exp(-(t - 40.3) * 4)
          : 1),
      key:
        (id === "handschuhe" ? 0.8 * dark : id === "licht" ? 0.9 : 1) *
        (1 - quiet * 0.25),
      rim: id === "handschuhe" ? 2.6 * dark : 1.15,
      cheer:
        t < 5
          ? 0
          : t < 8.6
            ? 0.85
            : t < 15
              ? 0.5
              : t < 41
                ? 0.45
                : t < 50.6
                  ? 1
                  : t < 58
                    ? 0.05
                    : 1.2,
      gold: win,
      flash: flash + (t > 58.1 ? Math.exp(-(t - 58.1) * 3) : 0),
      photo:
        t < 5
          ? 0
          : t < 8.6
            ? 0.5
            : t < 49
              ? 0.25
              : t < 50.6
                ? 0.9
                : t < 58
                  ? 0.12
                  : 0.9,
    });
    ar.flash.position.copy(C.position).add(V(0, 1, 0));
    ar.key.position.x = this.fig.A.root.position.x * 0.7 + 0.3;
    ar.key.target.position.x = [
      "deckung",
      "zeitlupe",
      "muede",
      "augen",
      "rope",
      "seile",
    ].includes(id)
      ? 2.1
      : 0;
    if (id === "glocke") {
      ar.key.position.set(1.4, 32.5, 3);
      ar.key.target.position.set(0, 30, 0);
    } else {
      ar.key.position.y = 7.6;
      ar.key.position.z = 1.9;
      ar.key.target.position.y = 0.4;
      ar.key.target.position.z = 0;
    }
    ar.key.target.updateMatrixWorld();
    // Schwebeteilchen, Goldregen, Strahlen, Gürtel
    const du = (this.dust.material as THREE.ShaderMaterial).uniforms;
    du.uT.value = t;
    du.uG.value = win;
    du.uA.value = 1 + win * 2.5;
    this.golden(t);
    this.rays.visible = win > 0;
    this.rays.position.set(0, mx(0.7, 1.0, win), -7.5);
    this.rays.rotation.z = t * 0.07;
    this.rays.children.forEach(
      (m, i) =>
        ((
          (m as THREE.Mesh).material as THREE.ShaderMaterial
        ).uniforms.uI.value = win * (0.14 + 0.1 * Math.sin(t * 1.3 + i * 2.4))),
    );
    const b = sm(t, 60.0, 61.1);
    ar.belt.position.set(0, 30, 0);
    if (t >= 59.9) {
      const q = C.localToWorld(
        V(0, mx(-1.4, -0.44, b) + Math.sin(t * 1.5) * 0.012, -1.75),
      );
      ar.belt.position.copy(q);
      ar.belt.quaternion
        .copy(C.quaternion)
        .multiply(
          new Q4().setFromEuler(
            new THREE.Euler(
              0.12,
              mx(-2.4, 0, sm(t, 60, 61.7)) + Math.sin(t * 0.9) * 0.16,
              0,
            ),
          ),
        );
      ar.belt.scale.setScalar(0.62);
    }
    this.titles(t);
    // Druckwelle
    let shock: [number, number, number, number] = [0.5, 0.5, 0, 0];
    pts.forEach(({ h, p }) => {
      const d = t - h.t;
      if (d >= 0 && d < 0.45 && h.power > 0.5) {
        const q = p.clone().project(C);
        shock = [
          q.x / 2 + 0.5,
          q.y / 2 + 0.5,
          0.03 + d * 1.9,
          (1 - d / 0.45) ** 2 * Math.min(1.1, h.power) * sm(d, 0, 0.07),
        ];
      }
    });
    if (id === "greatest" && t > GREATEST && t < GREATEST + 0.7)
      shock = [
        0.5,
        0.62,
        (t - GREATEST) * 1.6,
        (1 - (t - GREATEST) / 0.7) * 1.5,
      ];
    const cut = SHOTS.findIndex((q) => q === s),
      whip = cut > 0 ? Math.exp(-(t - s.a) * 22) : 0,
      dirs = cut % 2 ? 1 : -1,
      soft = ["duell", "augen", "zaehlen", "zaehlen2", "licht"].includes(id)
        ? 0
        : 1;
    const out = sm(s.b - t, 0, 0.09),
      whip2 = cut < SHOTS.length - 1 ? 1 - out : 0; // Wischer verbindet die Schnitte
    this.film.render(ar.scene, C, t, {
      focus: c.focus,
      aperture: c.ap + quiet * 0.25,
      bloom: 0.34 + win * 0.2 + flash * 0.25,
      split: 0.0012 + c.shake * 0.0045,
      blur: [blur[0] + dirs * soft * (whip * 0.09 + whip2 * 0.07), blur[1]],
      zoom: zoom + (id === "flug" ? 0.025 : 0) + c.shake * 0.012,
      expo: 1.12 * (id === "handschuhe" ? 1 : 1),
      warm: win * 0.75,
      flash: cl(
        hits.reduce(
          (n, h) =>
            n +
            (h.power > 1.8 && t >= h.t
              ? Math.exp(-(t - h.t) * 16) * (h.hand === "R" ? 0.45 : 0.15)
              : 0),
          0,
        ) + (t >= 58.05 ? Math.exp(-(t - 58.05) * 5) * 0.5 : 0),
      ),
      fade:
        (t < 0.2 ? 0 : 1) *
        (1 - sm(t, 65.55, 65.98)) *
        (id === "handschuhe" ? sm(t, 2.75, 3.2) : 1),
      shock,
    });
  }
  private golden(t: number) {
    const o = new THREE.Object3D(),
      g = this.gold;
    g.visible = t > 58;
    if (!g.visible) return;
    for (let i = 0; i < g.count; i++) {
      const d = t - 58.1 - rnd(i, 51) * 2.6,
        r = 0.5 + rnd(i, 52) * 3.6,
        a = rnd(i, 53) * 6.283,
        v = 0.55 + rnd(i, 54) * 0.5;
      if (d < 0) {
        o.scale.setScalar(0);
      } else {
        const y = 6.2 - ((d * v) % 6.4);
        o.position.set(
          Math.cos(a) * r + Math.sin(d * 1.8 + i) * 0.16,
          y,
          Math.sin(a) * r + Math.cos(d * 1.5 + i) * 0.16,
        );
        o.rotation.set(d * (2 + rnd(i, 55) * 5), i, d * (1 + rnd(i, 56) * 4));
        o.scale.setScalar(
          o.position.distanceTo(this.camera.position) < 0.5
            ? 0
            : 0.7 + rnd(i, 57) * 0.7,
        );
      }
      o.updateMatrix();
      g.setMatrixAt(i, o.matrix);
    }
    g.instanceMatrix.needsUpdate = true;
  }
  /** 3D-Schrift: an die Kamera gebunden, aber mit echter Tiefe – Figuren stehen davor */
  private titles(t: number) {
    Object.values(this.texts).forEach((g) => (g.visible = false));
    const C = this.camera,
      half = Math.tan((C.fov * Math.PI) / 360);
    const show = (
      k: string,
      a: number,
      b: number,
      y: number,
      d: number,
      size = 1,
      mode = 0,
    ) => {
      if (t < a || t > b) return;
      const g = this.texts[k],
        W = 2 * half * d * (1080 / 1920) * size;
      g.visible = true;
      g.position.set(0, half * d * (y - LIFT), -d);
      g.scale.setScalar(W);
      g.rotation.set(0, mx(-0.12, 0.12, (t - a) / (b - a)), 0);
      const e = sm(t, b - 0.22, b);
      let i = 0;
      g.children.forEach((r, q) =>
        r.children.forEach((m) => {
          const s = t - a - i * 0.035 - q * 0.1,
            p = cl(s / 0.42),
            back = 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2;
          i++;
          const bx = m.userData.x as number;
          m.position.x = bx * (1 + e * 0.5);
          m.position.z =
            mode === 1
              ? (mx(2.2, 0, back) / 1) * (p < 1 ? 0.35 : 0) + e * 0.4
              : (1 - back) * -0.6 - e * 0.6;
          m.rotation.set(
            mode === 1 ? 0 : (1 - back) * -1.5 + e,
            mode === 2 ? (1 - back) * 1.7 : 0,
            0,
          );
          m.scale.setScalar(
            Math.max(0.0001, (s < 0 ? 0 : mx(0.4, 1, cl(p * 1.6))) * (1 - e)),
          );
        }),
      );
    };
    show("niemand", 2.95, 4.88, 0.5, 0.8, 0.92, 0);
    show("foreman", 8.72, 10.75, 0.5, 4.3, 1, 2);
    show("ali", 12.2, 14.58, 0.5, 4.3, 1, 2);
    show("rope", 36.1, 39.6, 0.62, 4.4, 1, 0);
    show("great", 61.85, 66.5, 0.6, 5.2, 1.04, 1);
    COUNT.forEach((c, i) =>
      show(`c${i + 1}`, c, Math.min(58, c + 0.56), 0.62, 4.6, 0.95, 1),
    );
  }
}
