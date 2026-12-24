// Wiederverwendbare 3D-Arena: Ring, Seile, Publikum, Scheinwerfer, Anzeigetafel, Glocke, Gürtel, 3D-Schrift
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import font from "./schrift.json";
import { NOISE } from "./figur";

const V3 = THREE.Vector3;
export const rnd = (i: number, k = 0) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const std = (color: string, roughness = 0.7, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const box = (
  w: number,
  h: number,
  d: number,
  m: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
};

type Glyph = { w: number; d: (string | number)[][] };
/** Echte 3D-Buchstaben mit Kante */
export const text3D = (
  text: string,
  size: number,
  depth: number,
  front: THREE.Material,
  side: THREE.Material,
) => {
  const g = new THREE.Group(),
    G = font as unknown as Record<string, Glyph>,
    total = [...text].reduce((n, c) => n + G[c].w, 0) * size;
  let x = -total / 2;
  for (const c of text) {
    const { w, d } = G[c];
    if (d.length) {
      const p = new THREE.ShapePath(),
        n = (q: (string | number)[]) =>
          q.slice(1).map((v) => (v as number) * size);
      for (const q of d) {
        const a = n(q);
        if (q[0] === "M") p.moveTo(a[0], a[1]);
        else if (q[0] === "L") p.lineTo(a[0], a[1]);
        else if (q[0] === "Q") p.quadraticCurveTo(a[0], a[1], a[2], a[3]);
        else if (q[0] === "C")
          p.bezierCurveTo(a[0], a[1], a[2], a[3], a[4], a[5]);
      }
      const geo = new THREE.ExtrudeGeometry(p.toShapes(false), {
        depth,
        bevelEnabled: true,
        bevelThickness: size * 0.018,
        bevelSize: size * 0.014,
        bevelSegments: 2,
        curveSegments: 7,
      });
      geo.translate((-w * size) / 2, -size * 0.33, -depth / 2);
      const m = new THREE.Mesh(geo, [front, side]);
      m.position.x = x + (w * size) / 2;
      m.castShadow = true;
      m.userData.x = m.position.x;
      g.add(m);
    }
    x += w * size;
  }
  return g;
};

export const HALF = 3.05;
const ROPE_Y = [0.46, 0.78, 1.08, 1.36],
  ROPE_C = ["#a01018", "#d8d4ca", "#d8d4ca", "#a01018"],
  SEG = 64;
export class Arena {
  scene = new THREE.Scene();
  lamps: { mesh: THREE.Mesh; cone: THREE.Mesh; halo: THREE.Sprite }[] = [];
  key: THREE.SpotLight;
  rims: THREE.SpotLight[] = [];
  hemi: THREE.HemisphereLight;
  gold: THREE.PointLight;
  flash: THREE.PointLight;
  crowd: THREE.ShaderMaterial;
  board: {
    ctx: CanvasRenderingContext2D;
    tex: THREE.CanvasTexture;
    group: THREE.Group;
    last: string;
  };
  bell = new THREE.Group();
  hammer = new THREE.Group();
  belt = new THREE.Group();
  private ropes: { mesh: THREE.Mesh; side: number; y: number }[] = [];
  private flashes: THREE.Points;
  constructor() {
    const s = this.scene;
    s.background = new THREE.Color("#020206");
    s.fog = new THREE.FogExp2("#05060c", 0.022);
    this.ring();
    this.crowd = this.people();
    this.flashes = this.cameras();
    this.board = this.scoreboard();
    this.makeBell();
    this.makeBelt();
    this.key = new THREE.SpotLight("#fff0d8", 130, 26, 0.62, 0.55, 1.7);
    this.key.position.set(0.6, 7.6, 1.6);
    this.key.target.position.set(0.4, 0.4, 0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.camera.near = 3;
    this.key.shadow.camera.far = 13;
    this.key.shadow.radius = 5;
    s.add(this.key, this.key.target);
    for (const [x, y, z, c, p] of [
      [-6, 5.2, -6, "#8fb4ff", 260],
      [6.5, 5, -5.5, "#ffb36a", 240],
      [-3, 5.8, 7, "#ffe6c4", 120],
    ] as const) {
      const l = new THREE.SpotLight(c, p, 30, 0.6, 0.7, 1.6);
      l.position.set(x, y, z);
      l.target.position.set(0.5, 1, 0);
      this.rims.push(l);
      s.add(l, l.target);
    }
    this.hemi = new THREE.HemisphereLight("#a9b8d8", "#5a6f86", 0.5);
    this.gold = new THREE.PointLight("#ffac3a", 0, 14, 1.6);
    this.gold.position.set(0, 3.4, -2.6);
    this.flash = new THREE.PointLight("#dfe8ff", 0, 20, 1.4);
    s.add(this.hemi, this.gold, this.flash);
    this.trusses();
  }
  private ring() {
    const s = this.scene,
      mat = new THREE.MeshStandardMaterial({
        color: "#5f7f98",
        roughness: 0.82,
      });
    mat.onBeforeCompile = (q) => {
      q.vertexShader = q.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vO;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvO=position;",
        );
      q.fragmentShader = q.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying vec3 vO;${NOISE}`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        float w=fbm(vec3(vO.xz*1.3,1.)); float sc=fbm(vec3(vO.x*9.,vO.z*2.,3.)); diffuseColor.rgb*=.72+w*.42+sc*.12; diffuseColor.rgb*=1.-.28*smoothstep(.55,.72,fbm(vec3(vO.xz*2.4,7.)));
        vec2 weave=abs(fract(vO.xz*70.)-.5); diffuseColor.rgb*=.93+.14*weave.x*weave.y*4.; float seam=min(abs(fract(vO.x/2.05+.5)-.5)*2.05,9.); diffuseColor.rgb*=1.-.35*(1.-smoothstep(.004,.012,seam));`,
        );
    };
    const top = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.12, 7.5), mat);
    top.position.y = -0.06;
    top.receiveShadow = true;
    s.add(top);
    s.add(
      box(7.52, 0.1, 7.52, std("#8f0f16", 0.6), 0, -0.13),
      box(7.4, 1.05, 7.4, std("#141a30", 0.9), 0, -0.7),
    );
    const white = std("#cfcabd", 0.6),
      gold = std("#b98a35", 0.4, 0.5);
    for (const z of [3.72, -3.72]) {
      const t = text3D("KINSHASA 1974", 0.62, 0.03, white, gold);
      t.position.set(0, -0.68, z);
      if (z < 0) t.rotation.y = Math.PI;
      s.add(t);
    }
    s.add(
      Object.assign(
        new THREE.Mesh(
          new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2),
          std("#0b0b10", 0.95),
        ),
        {},
      ).translateY(-1.22),
    );
    const steel = std("#a7a9ae", 0.35, 0.8),
      pads = [
        std("#a01018", 0.5),
        std("#d8d4ca", 0.5),
        std("#a01018", 0.5),
        std("#d8d4ca", 0.5),
      ];
    (
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ] as const
    ).forEach(([a, b], i) => {
      const p = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 2.55, 18),
        steel,
      );
      p.position.set(a * 3.32, 0.3, b * 3.32);
      p.castShadow = true;
      s.add(p);
      const pad = box(0.24, 1.12, 0.13, pads[i], a * 3.1, 0.92, b * 3.1);
      pad.rotation.y = Math.atan2(a, b);
      s.add(pad);
      const knob = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 16, 12),
        steel,
      );
      knob.position.set(a * 3.32, 1.6, b * 3.32);
      s.add(knob);
      ROPE_Y.forEach((y) => {
        const t = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.02, 0.36, 8),
          steel,
        );
        t.position.set(a * 3.2, y, b * 3.2);
        t.rotation.set(Math.PI / 2, 0, -Math.atan2(a, b));
        s.add(t);
      });
    });
    ROPE_Y.forEach((y, k) => {
      for (let side = 0; side < 4; side++) {
        const g = new THREE.CylinderGeometry(0.021, 0.021, 1, 10, SEG, true),
          m = std(ROPE_C[k], 0.62),
          mesh = new THREE.Mesh(g, m);
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        s.add(mesh);
        this.ropes.push({ mesh, side, y });
      }
    });
    for (let side = 0; side < 4; side++)
      for (const q of [-1, 1]) {
        const m = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008, 0.008, 0.94, 6),
          std("#cfcabd"),
        );
        const a = q * 1.02,
          r = HALF;
        m.position.set(
          side < 2 ? (side ? 1 : -1) * r : a,
          0.91,
          side < 2 ? a : (side === 3 ? 1 : -1) * r,
        );
        s.add(m);
      }
    this.pushRopes([0, 0, 0, 0], 0, 0);
  }
  /** Biegt die Seile der rechten Seite (x = +3,05) an der Stelle z um push Meter nach außen; wobble lässt sie nachschwingen */
  pushRopes(push: number[], z: number, wobble: number) {
    const L = 3.08;
    this.ropes.forEach(({ mesh, side, y }) => {
      const p = mesh.geometry.attributes.position,
        row = 11,
        k = ROPE_Y.indexOf(y),
        amt = side === 1 ? push[k] : 0;
      for (let j = 0; j <= SEG; j++) {
        const u = -L + (2 * L * j) / SEG,
          flat = 0.24,
          d = Math.abs(u - z) - flat,
          end = u > z ? L - z : L + z,
          tri = d <= 0 ? 1 : 1 - d / Math.max(0.01, end - flat);
        const o =
            amt * Math.max(0, tri) +
            (side === 1
              ? wobble * Math.sin(((u + L) / (2 * L)) * Math.PI) * 0.03
              : 0),
          sag = -0.012 * (1 - (u / L) ** 2) - amt * 0.12 * Math.max(0, tri);
        for (let i = 0; i < row; i++) {
          const a = (i / 10) * Math.PI * 2,
            c = Math.cos(a) * 0.021,
            q = Math.sin(a) * 0.021,
            idx = j * row + i,
            r = (side % 2 ? 1 : -1) * (HALF + o);
          if (side < 2) p.setXYZ(idx, r + c, y + sag + q, u);
          else p.setXYZ(idx, u, y + sag + q, r + c);
        }
      }
      p.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    });
  }
  private people() {
    const parts: THREE.BufferGeometry[] = [],
      tag = (g: THREE.BufferGeometry, k: number, arm = 0) => {
        const q = g.index ? g.toNonIndexed() : g,
          n = q.attributes.position.count;
        q.deleteAttribute("uv");
        q.setAttribute(
          "aPart",
          new THREE.BufferAttribute(
            new Float32Array(n * 2).map((_, i) => (i % 2 ? arm : k)),
            2,
          ),
        );
        parts.push(q);
      };
    tag(
      new THREE.CapsuleGeometry(0.17, 0.34, 3, 8)
        .scale(1.25, 1, 0.8)
        .translate(0, 0.78, 0),
      0,
    );
    tag(
      new THREE.SphereGeometry(0.108, 9, 7)
        .scale(0.92, 1.15, 1)
        .translate(0, 1.24, 0),
      1,
    );
    tag(
      new THREE.SphereGeometry(0.115, 8, 5, 0, 6.29, 0, 1.5)
        .scale(0.95, 1.1, 1.02)
        .translate(0, 1.26, -0.012),
      2,
    );
    for (const s of [-1, 1]) {
      tag(
        new THREE.CapsuleGeometry(0.045, 0.52, 2, 6)
          .translate(0, 0.3, 0)
          .translate(s * 0.23, 1.0, 0),
        0,
        s,
      );
      tag(
        new THREE.SphereGeometry(0.055, 6, 5).translate(s * 0.23, 1.65, 0),
        1,
        s,
      );
    }
    const base = mergeGeometries(parts),
      g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", base.attributes.position);
    g.setAttribute("normal", base.attributes.normal);
    g.setAttribute("aPart", base.attributes.aPart);
    const at: number[] = [],
      se: number[] = [];
    let i = 0;
    for (let row = 0; row < 26; row++) {
      const r = 5.6 + row * 0.86,
        y = row < 6 ? -1.22 : -1.22 + (row - 5) * 0.42,
        n = Math.floor((r * 8) / 0.62);
      for (let k = 0; k < n; k++) {
        const u = (k / n) * 4,
          side = Math.floor(u),
          v = (u - side - 0.5) * 2 * r,
          j = (rnd(i, 1) - 0.5) * 0.3;
        i++;
        if (row > 13 && rnd(i, 9) < 0.35) continue;
        const [x, z] =
          side === 0
            ? [v, -r + j]
            : side === 1
              ? [r + j, v]
              : side === 2
                ? [-v, r + j]
                : [-r + j, -v];
        if (Math.abs(x) < 0.55 && z > 0) continue; // Gang für die Kamerafahrt
        at.push(x, y, z, Math.atan2(-x, -z) + (rnd(i, 2) - 0.5) * 0.5);
        se.push(rnd(i, 3), rnd(i, 4), rnd(i, 5), rnd(i, 6));
      }
    }
    g.setAttribute(
      "iAt",
      new THREE.InstancedBufferAttribute(new Float32Array(at), 4),
    );
    g.setAttribute(
      "iSeed",
      new THREE.InstancedBufferAttribute(new Float32Array(se), 4),
    );
    g.instanceCount = at.length / 4;
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uT: { value: 0 },
        uCheer: { value: 0.3 },
        uLight: { value: 1 },
        uGold: { value: 0 },
        uFlash: { value: 0 },
      },
      vertexShader: `attribute vec4 iAt,iSeed; attribute vec2 aPart; uniform float uT,uCheer; varying vec3 vN,vP,vC; varying float vD;
        void main(){ vec3 p=position; float ph=iSeed.x*6.283, up=smoothstep(iSeed.y*.9,iSeed.y*.9+.25,uCheer), beat=uT*(7.+iSeed.z*3.)+ph;
        if(aPart.y!=0.){ float s=sin(beat)*.35*up; float an=mix(2.75,.25+iSeed.w*.5,up)+s; vec2 q=vec2(p.z,p.y-1.02); float c=cos(an),n=sin(an); p.z=q.x*c+q.y*n; p.y=1.02-q.x*n+q.y*c; p.x+=aPart.y*.1*up*(p.y-1.); }
        p.y+=abs(sin(beat*.5))*.16*up+sin(uT*1.4+ph)*.012; p.x+=sin(uT*1.1+ph)*.03*(p.y); p*=.93+iSeed.w*.16;
        float a=iAt.w,c=cos(a),s=sin(a); vec3 w=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iAt.xyz; vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c); vP=w;
        vec3 cl=mix(vec3(.52,.42,.3),mix(vec3(.62,.58,.5),mix(vec3(.45,.08,.07),vec3(.1,.18,.34),step(.5,iSeed.x)),step(.62,iSeed.z)),step(.35,iSeed.z)); vC=aPart.x<.5?cl:aPart.x<1.5?mix(vec3(.2,.105,.06),vec3(.34,.2,.13),iSeed.w):vec3(.015);
        vec4 mv=viewMatrix*vec4(w,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform float uLight,uGold,uFlash; varying vec3 vN,vP,vC; varying float vD; void main(){ vec3 n=normalize(vN), L=vec3(0.,3.2,0.)-vP; float d=length(L); L/=d; float k=max(dot(n,L),0.)*9./(6.+d*d*.55);
        float rim=pow(1.-abs(dot(n,normalize(cameraPosition-vP))),3.); vec3 c=vC*(k*vec3(1.,.88,.7)*uLight+vec3(.012,.016,.03)+uGold*vec3(1.,.55,.16)*(.16+k*.8)+uFlash*vec3(.5,.55,.7)*(.4+k)); c+=rim*vec3(.05,.07,.13)*uLight*.6+rim*vec3(.9,.45,.12)*uGold*.25; gl_FragColor=vec4(mix(c,vec3(.0024,.003,.0055),1.-exp(-vD*.03)),1.); }`,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return m;
  }
  private cameras() {
    const n = 90,
      p = new Float32Array(n * 3),
      s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = rnd(i, 21) * 6.283,
        r = 6 + rnd(i, 22) * 17;
      p.set(
        [Math.cos(a) * r, 0.2 + Math.max(0, r - 11) * 0.45, Math.sin(a) * r],
        i * 3,
      );
      s[i] = rnd(i, 23);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("aS", new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uA: { value: 0.3 } },
      vertexShader:
        "attribute float aS; uniform float uT,uA; varying float vA; void main(){ float k=fract(uT*(.35+aS*.5)+aS*17.); vA=exp(-k*26.)*step(aS,uA); vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(260.,1500./-v.z)*vA; }",
      fragmentShader:
        "varying float vA; void main(){ vec2 q=gl_PointCoord-.5; float d=length(q); float s=exp(-d*14.)+.35*exp(-abs(q.y)*60.)*exp(-abs(q.x)*7.); if(vA<.01) discard; gl_FragColor=vec4(vec3(.85,.92,1.)*s*vA*5.,1.); }",
    });
    const o = new THREE.Points(g, m);
    o.frustumCulled = false;
    this.scene.add(o);
    return o;
  }
  private trusses() {
    const steel = std("#23252b", 0.5, 0.7),
      s = this.scene,
      can = new THREE.CylinderGeometry(0.15, 0.2, 0.34, 14);
    for (const z of [-3.4, 3.4])
      for (const y of [7.1, 7.55]) s.add(box(11, 0.06, 0.06, steel, 0, y, z));
    for (const x of [-4.4, 4.4])
      for (const y of [7.1, 7.55]) s.add(box(0.06, 0.06, 8, steel, x, y, 0));
    for (let i = 0; i < 22; i++)
      for (const z of [-3.4, 3.4]) {
        const b = box(0.03, 0.6, 0.03, steel, -5.25 + i * 0.5, 7.33, z);
        b.rotation.z = i % 2 ? 0.75 : -0.75;
        s.add(b);
      }
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d")!,
      gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.18, "rgba(255,240,210,.55)");
    gr.addColorStop(0.5, "rgba(255,214,150,.12)");
    gr.addColorStop(1, "rgba(255,200,120,0)");
    x.fillStyle = gr;
    x.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    for (let i = 0; i < 10; i++) {
      const front = i >= 5,
        px = -3.8 + (i % 5) * 1.9,
        z = front ? 3.4 : -3.4,
        warm = i % 5 === 0 || i % 5 === 4 ? "#a9c4ff" : "#ffdda6",
        mesh = new THREE.Mesh(can, steel);
      mesh.position.set(px, 6.9, z);
      const aim = new V3(px * 0.35, 0, z * 0.1),
        dir = aim.clone().sub(mesh.position).normalize();
      mesh.quaternion.setFromUnitVectors(new V3(0, -1, 0), dir);
      s.add(mesh);
      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.17, 20),
        new THREE.MeshBasicMaterial({ color: warm }),
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.y = -0.18;
      mesh.add(lens);
      const len = 7.2,
        cg = new THREE.CylinderGeometry(0.17, 1.25, len, 28, 1, true).translate(
          0,
          -len / 2,
          0,
        );
      const cone = new THREE.Mesh(
        cg,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          uniforms: {
            uC: { value: new THREE.Color(warm) },
            uI: { value: 0 },
            uT: { value: 0 },
          },
          vertexShader:
            "varying vec3 vN,vV,vW; varying float vY; void main(){ vY=-position.y/7.2; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }",
          fragmentShader: `uniform vec3 uC; uniform float uI,uT; varying vec3 vN,vV,vW; varying float vY; ${NOISE} void main(){ float e=abs(dot(normalize(vN),normalize(vV))); float s=fbm(vW*.9+vec3(uT*.12,-uT*.05,uT*.07)); float a=pow(e,2.6)*pow(1.-vY,1.7)*(.35+1.3*s)*uI; gl_FragColor=vec4(uC*a,1.); }`,
        }),
      );
      mesh.add(cone);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: tex,
          color: warm,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
        }),
      );
      halo.position.copy(mesh.position).addScaledVector(dir, 0.25);
      halo.scale.setScalar(2.2);
      s.add(halo);
      this.lamps.push({ mesh: lens, cone, halo });
    }
  }
  private scoreboard() {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext("2d")!,
      tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const group = new THREE.Group(),
      face = new THREE.Mesh(
        new THREE.PlaneGeometry(7, 3.5),
        new THREE.MeshBasicMaterial({ map: tex }),
      );
    face.position.z = 0.16;
    group.add(face, box(7.4, 3.9, 0.28, std("#1a1411", 0.6), 0, 0, 0));
    for (const x of [-3, 3])
      group.add(box(0.12, 9, 0.12, std("#22242a", 0.5, 0.6), x, -6, -0.1));
    const bulb = new THREE.MeshBasicMaterial({
        color: new THREE.Color(5, 3.2, 1.3),
      }),
      g = new THREE.SphereGeometry(0.045, 8, 6);
    for (let i = 0; i < 44; i++) {
      const k = i / 44,
        u = k * 4,
        e = Math.floor(u),
        v = u - e - 0.5,
        b = new THREE.Mesh(g, bulb);
      b.position.set(
        e === 0 ? v * 7.2 : e === 1 ? 3.6 : e === 2 ? -v * 7.2 : -3.6,
        e === 0 ? 1.85 : e === 1 ? -v * 3.7 : e === 2 ? -1.85 : v * 3.7,
        0.17,
      );
      group.add(b);
    }
    group.position.set(0, 5.2, -13.5);
    this.scene.add(group);
    return { ctx, tex, group, last: "" };
  }
  setBoard(round: number, clock: string) {
    const b = this.board,
      key = `${round}|${clock}`;
    if (b.last === key) return;
    b.last = key;
    const x = b.ctx;
    x.fillStyle = "#0b0705";
    x.fillRect(0, 0, 1024, 512);
    x.textAlign = "center";
    x.font = "900 74px 'Passion One'";
    x.fillStyle = "#f6dca0";
    x.fillText("KINSHASA · 30.10.1974", 512, 88);
    x.font = "900 78px 'Passion One'";
    x.fillStyle = "#ffb03a";
    x.fillText("FOREMAN", 235, 240);
    x.fillText("ALI", 800, 240);
    x.font = "900 62px 'Passion One'";
    x.fillStyle = "#f6dca0";
    x.fillText("RUNDE", 512, 195);
    x.font = "900 230px 'Passion One'";
    x.fillStyle = "#ff4a2a";
    x.fillText(String(round), 512, 380);
    x.font = "900 84px 'Passion One'";
    x.fillStyle = "#ffb03a";
    x.fillText(clock, 512, 474);
    x.globalCompositeOperation = "multiply";
    for (let i = 0; i < 128; i++) {
      x.fillStyle = "rgba(0,0,0,.42)";
      x.fillRect(i * 8 + 6, 0, 2, 512);
      if (i < 64) x.fillRect(0, i * 8 + 6, 1024, 2);
    }
    x.globalCompositeOperation = "source-over";
    b.tex.needsUpdate = true;
  }
  private makeBell() {
    const brass = new THREE.MeshPhysicalMaterial({
        color: "#c8922e",
        roughness: 0.22,
        metalness: 0.95,
        clearcoat: 0.3,
      }),
      pts = [
        [0.02, 0.2],
        [0.16, 0.19],
        [0.27, 0.14],
        [0.33, 0.06],
        [0.355, 0],
        [0.34, -0.015],
        [0.3, 0.05],
        [0.2, 0.13],
      ].map(([a, b]) => new THREE.Vector2(a, b));
    const dome = new THREE.Mesh(
        new THREE.LatheGeometry(
          new THREE.SplineCurve(pts).getPoints(40),
          64,
        ).rotateX(Math.PI / 2),
        brass,
      ),
      nut = new THREE.Mesh(new THREE.SphereGeometry(0.04, 20, 14), brass);
    nut.position.z = 0.215;
    dome.castShadow = true;
    const plate = box(0.95, 0.95, 0.06, std("#3a1d10", 0.5), 0, 0, -0.06);
    this.bell.add(dome, nut, plate);
    const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.5, 10),
        std("#b9bcc2", 0.3, 0.9),
      ),
      head = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 20, 14),
        std("#d5d7db", 0.2, 0.95),
      );
    rod.position.y = 0.25;
    head.position.y = 0.5;
    this.hammer.add(rod, head);
    this.hammer.position.set(0.42, -0.36, 0.1);
    this.bell.add(this.hammer);
    this.bell.position.set(0, 30, 0);
    this.scene.add(this.bell);
  }
  private makeBelt() {
    const gold = new THREE.MeshPhysicalMaterial({
        color: "#d9a136",
        roughness: 0.24,
        metalness: 1,
        clearcoat: 0.4,
      }),
      dark = new THREE.MeshStandardMaterial({
        color: "#2b1606",
        roughness: 0.5,
        metalness: 0.9,
      }),
      leather = std("#5a0d12", 0.5),
      red = new THREE.MeshPhysicalMaterial({
        color: "#c0101c",
        roughness: 0.1,
        clearcoat: 1,
      });
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 0.24, 64, 1, true, -1.25, 2.5),
      new THREE.MeshStandardMaterial({
        color: "#5a0d12",
        roughness: 0.5,
        side: THREE.DoubleSide,
      }),
    );
    band.position.z = -0.72;
    this.belt.add(band);
    void leather;
    const plate = (r: number, x: number, rot: number) => {
      const g = new THREE.Group();
      const a = new THREE.Mesh(
          new THREE.CylinderGeometry(r, r * 1.04, 0.035, 60).rotateX(
            Math.PI / 2,
          ),
          gold,
        ),
        ring = new THREE.Mesh(
          new THREE.TorusGeometry(r * 0.86, 0.012, 10, 60),
          gold,
        ),
        inner = new THREE.Mesh(
          new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.04, 60).rotateX(
            Math.PI / 2,
          ),
          dark,
        );
      ring.position.z = 0.024;
      g.add(a, ring, inner);
      for (let i = 0; i < 16; i++) {
        const j = new THREE.Mesh(
            new THREE.SphereGeometry(r * 0.05, 12, 8),
            i % 2 ? red : gold,
          ),
          q = (i / 16) * 6.283;
        j.position.set(Math.cos(q) * r * 0.95, Math.sin(q) * r * 0.95, 0.022);
        g.add(j);
      }
      g.position.set(Math.sin(x) * 0.76, 0, -0.72 + Math.cos(x) * 0.76);
      g.rotation.y = rot;
      this.belt.add(g);
      return g;
    };
    const main = plate(0.24, 0, 0),
      lit = new THREE.MeshStandardMaterial({
        color: "#ffd070",
        emissive: "#d08a20",
        emissiveIntensity: 0.7,
        roughness: 0.4,
      }),
      t1 = text3D("1974", 0.17, 0.02, lit, dark),
      t2 = text3D("KINSHASA", 0.085, 0.02, lit, dark);
    t1.position.set(0, -0.045, 0.034);
    t2.position.set(0, 0.085, 0.034);
    main.add(t1, t2);
    for (const s of [-1, 1]) {
      plate(0.115, s * 0.48, s * 0.48);
      plate(0.09, s * 0.8, s * 0.8);
    }
    this.belt.position.set(0, 30, 0);
    this.scene.add(this.belt);
  }
  /** power: Helligkeit je Scheinwerfer; cheer: Jubel 0–1 */
  update(
    t: number,
    o: {
      power: (i: number) => number;
      cheer: number;
      key: number;
      rim: number;
      gold: number;
      flash: number;
      photo: number;
    },
  ) {
    let sum = 0;
    this.lamps.forEach((l, i) => {
      const p = o.power(i);
      sum += p / 10;
      (l.mesh.material as THREE.MeshBasicMaterial).color
        .set(i % 5 === 0 || i % 5 === 4 ? "#a9c4ff" : "#ffdda6")
        .multiplyScalar(0.02 + p * 9);
      const u = (l.cone.material as THREE.ShaderMaterial).uniforms;
      u.uI.value = p * 0.2;
      u.uT.value = t;
      l.halo.material.opacity = Math.min(1, p);
      l.halo.visible = p > 0.01;
    });
    this.key.intensity = 130 * o.key * sum;
    this.rims.forEach(
      (r, i) => (r.intensity = [120, 110, 45][i] * o.rim * sum),
    );
    this.hemi.intensity = 0.03 + 0.32 * sum * o.key;
    this.gold.intensity = o.gold * 90;
    this.flash.intensity = o.flash * 120;
    const u = this.crowd.uniforms;
    u.uT.value = t;
    u.uCheer.value = o.cheer;
    u.uLight.value = sum;
    u.uGold.value = o.gold;
    u.uFlash.value = o.flash;
    const f = (this.flashes.material as THREE.ShaderMaterial).uniforms;
    f.uT.value = t;
    f.uA.value = o.photo;
  }
}

/** Schweiß: jeder Tropfen fliegt auf einer echten Wurfbahn mit Luftwiderstand; die Zeit folgt der Zeitlupe */
export type Splash = {
  t: number;
  at: THREE.Vector3;
  dir: THREE.Vector3;
  n: number;
  speed: number;
  seed: number;
};
export class Sweat {
  mesh: THREE.InstancedMesh;
  private o = new THREE.Object3D();
  constructor(max = 900) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshPhysicalMaterial({
        color: "#aab4c4",
        roughness: 0.04,
        emissive: "#9fb4d0",
        emissiveIntensity: 0.1,
        clearcoat: 1,
      }),
      max,
    );
    this.mesh.frustumCulled = false;
  }
  update(now: number, list: Splash[]) {
    let c = 0;
    const g = 9.81,
      drag = 1.6,
      v = new V3(),
      p = new V3(),
      up = new V3(0, 0, 1);
    for (const s of list) {
      const a = now - s.t;
      if (a < 0 || a > 1.5) continue;
      for (let i = 0; i < s.n && c < this.mesh.count; i++) {
        const q = i + s.seed * 997,
          th = rnd(q, 1) * 6.283,
          z = rnd(q, 2) * 2 - 1,
          r = Math.sqrt(1 - z * z),
          sp = s.speed * (0.25 + rnd(q, 3) ** 2 * 1.1);
        v.set(Math.cos(th) * r, Math.sin(th) * r + 0.25, z)
          .multiplyScalar(0.62)
          .addScaledVector(s.dir, 0.9)
          .multiplyScalar(sp);
        const e = (1 - Math.exp(-drag * a)) / drag;
        p.copy(s.at).addScaledVector(v, e);
        p.x += (rnd(q, 5) - 0.5) * 0.09;
        p.y += (rnd(q, 6) - 0.5) * 0.12 - (g / drag) * (a - e);
        p.z += (rnd(q, 7) - 0.5) * 0.09;
        if (p.y < 0.004) continue;
        v.multiplyScalar(Math.exp(-drag * a));
        v.y -= (g / drag) * (1 - Math.exp(-drag * a));
        const l = v.length(),
          size = (0.0011 + rnd(q, 4) ** 5 * 0.0042) * Math.min(1, a * 60 + 0.2);
        this.o.position.copy(p);
        this.o.quaternion.setFromUnitVectors(
          up,
          v.multiplyScalar(1 / (l + 1e-6)),
        );
        this.o.scale.set(size, size, size * (1 + Math.min(5, l * 0.9)));
        this.o.updateMatrix();
        this.mesh.setMatrixAt(c++, this.o.matrix);
      }
    }
    for (let i = c; i < this.mesh.count; i++)
      this.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
