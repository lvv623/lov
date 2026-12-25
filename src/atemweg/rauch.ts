/** Rauch, Funken und Staub: jedes Teilchen wird von seiner Entstehung bis zur aktuellen Zeit durch ein Wirbelfeld bewegt */
import * as THREE from "three";
import { klemm, zuf } from "./physik";
type V = THREE.Vector3;
const V3 = THREE.Vector3;

export interface Quelle {
  von: number;
  bis: number;
  /** Teilchen je Sekunde */
  rate: number;
  leben: number;
  ort: (t: number) => V;
  richtung?: (t: number) => V;
  tempo?: number;
  streuung?: number;
  /** Zufallsversatz am Entstehungsort */
  raum?: number;
  groesse: [number, number];
  dichte: number;
  auftrieb?: number;
  wirbel?: number;
  bremse?: number;
  farbe?: THREE.Color;
  /** Zeitpunkt, bis zu dem schon vorher Teilchen unterwegs waren */
  saat?: number;
}
export interface Lampe {
  ort: V;
  farbe: THREE.Color;
  /** Ausdehnung der Lampe, verhindert Überstrahlen ganz nah */
  r?: number;
}

/** divergenzfreies Wirbelfeld aus drei Größenordnungen */
const wirbel = (p: V, t: number, a: V) => {
  a.set(0, 0, 0);
  let k = 2.1,
    s = 1;
  for (let i = 0; i < 3; i++) {
    const x = p.x * k + i * 1.7 + t * 0.35,
      y = p.y * k - t * (0.5 + i * 0.3) + i * 2.3,
      z = p.z * k + i * 4.1 - t * 0.21;
    a.x += s * (Math.sin(z) + Math.cos(y));
    a.y += s * (Math.sin(x) + Math.cos(z));
    a.z += s * (Math.sin(y) + Math.cos(x));
    k *= 2.17;
    s *= 0.62;
  }
};

/** 16 verschiedene Rauchballen: Dichte und Oberflächenrichtung */
const ballen = () => {
  const N = 128,
    d = new Uint8Array(N * 4 * N * 4 * 4),
    G = 64,
    g = Float32Array.from({ length: G * G }, (_, i) => zuf(i * 1.37 + 5)),
    n2 = (x: number, y: number) => {
      const i = Math.floor(x),
        j = Math.floor(y),
        f = x - i,
        h = y - j,
        u = f * f * (3 - 2 * f),
        w = h * h * (3 - 2 * h),
        q = (a: number, b: number) => g[((b % G) + G) % G * G + (((a % G) + G) % G)];
      return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - w) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * w;
    },
    fb = (x: number, y: number) => {
      let s = 0, a = 0.5;
      for (let o = 0; o < 5; o++) { s += a * n2(x, y); x = x * 2.03 + 7; y = y * 2.03 + 3; a *= 0.52; }
      return s;
    },
    f = new Float32Array(N * N);
  for (let k = 0; k < 16; k++) {
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1,
          wx = fb(u * 2 + k * 5, v * 2 + 9) - 0.5, wy = fb(u * 2 + k * 5 + 31, v * 2) - 0.5,
          r = Math.hypot(u + wx * 0.7, v + wy * 0.7);
        const rand = klemm((1 - Math.hypot(u, v)) * 4);
        f[y * N + x] = klemm((1 - r * 1.25) * 1.1 + (fb(u * 3 + wx * 3 + k * 9, v * 3 + wy * 3) - 0.48) * 1.5) * rand;
      }
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const q = (a: number, b: number) => f[klemm(b, 0, N - 1) * N + klemm(a, 0, N - 1)],
          o = (((k >> 2) * N + y) * N * 4 + (k & 3) * N + x) * 4;
        d[o] = q(x, y) * 255;
        d[o + 1] = klemm(0.5 + (q(x - 3, y) - q(x + 3, y)) * 0.9) * 255;
        d[o + 2] = klemm(0.5 + (q(x, y - 3) - q(x, y + 3)) * 0.9) * 255;
        d[o + 3] = 255;
      }
  }
  const t = new THREE.DataTexture(d, N * 4, N * 4);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
};

const MAX = 2600;
export class Rauch {
  szene = new THREE.Scene();
  private netz: THREE.Mesh;
  private a = new Float32Array(MAX * 4);
  private b = new Float32Array(MAX * 4);
  private f = new Float32Array(MAX * 3);
  private g = new THREE.InstancedBufferGeometry();
  private m: THREE.ShaderMaterial;
  constructor(tiefe: Record<string, THREE.IUniform>) {
    const p = new THREE.PlaneGeometry(2, 2);
    this.g.index = p.index;
    this.g.setAttribute("position", p.attributes.position);
    this.g.setAttribute("a", new THREE.InstancedBufferAttribute(this.a, 4));
    this.g.setAttribute("b", new THREE.InstancedBufferAttribute(this.b, 4));
    this.g.setAttribute("f", new THREE.InstancedBufferAttribute(this.f, 3));
    this.m = new THREE.ShaderMaterial({
      uniforms: {
        ...tiefe,
        t: { value: ballen() },
        lo: { value: [0, 1, 2, 3].map(() => new V3()) },
        lf: { value: [0, 1, 2, 3].map(() => new THREE.Color(0, 0, 0)) },
        lr: { value: [1, 1, 1, 1] },
        um: { value: new THREE.Color(0.02, 0.02, 0.023) },
      },
      vertexShader: `attribute vec4 a,b; attribute vec3 f; varying vec2 q; varying vec4 B; varying vec3 P,F; varying mat2 D;
        void main(){ q=position.xy; B=b; F=f; float s=sin(b.x),c=cos(b.x); D=mat2(c,s,-s,c); vec4 m=modelViewMatrix*vec4(a.xyz,1.); m.xy+=D*position.xy*a.w; P=m.xyz; gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform sampler2D t,tz; uniform float nah,fern; uniform vec3 lo[4]; uniform vec3 lf[4]; uniform float lr[4]; uniform vec3 um; varying vec2 q; varying vec4 B; varying vec3 P,F; varying mat2 D;
        void main(){ float k=floor(B.z+.5); vec2 u=(vec2(mod(k,4.),floor(k/4.))+q*.485+.5)/4.; vec4 s=texture2D(t,u); float er=B.w*.55; float d=smoothstep(er,er+.45,s.r)*B.y; if(d<.002) discard;
          float z=nah*fern/(fern-texelFetch(tz,ivec2(gl_FragCoord.xy*2.5),0).r*(fern-nah)); d*=clamp((z+P.z)*7.,0.,1.)*clamp((-P.z-.12)*3.,0.,1.); if(d<.002) discard;
          vec3 n=normalize(vec3(D*((s.yz-.5)*2.6),.75)); vec3 l=um; for(int i=0;i<4;i++){ vec3 r=lo[i]-P; float e=dot(r,r); l+=lf[i]*(.32+.68*max(0.,dot(n,r/sqrt(e+1e-4))))/(e+lr[i]); }
          l*=1.-s.r*.28; gl_FragColor=vec4(l*F*d,d); }`,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.netz = new THREE.Mesh(this.g, this.m);
    this.netz.frustumCulled = false;
    this.netz.renderOrder = 5;
    this.szene.add(this.netz);
  }
  setze(t: number, quellen: Quelle[], lampen: Lampe[], k: THREE.PerspectiveCamera, umgebung = 0.02) {
    const L: { p: V; z: number; g: number; w: number; d: number; n: number; e: number; f?: THREE.Color }[] = [],
      vor = k.getWorldDirection(new V3()),
      u = new V3();
    quellen.forEach((q, qi) => {
      const n0 = Math.max(0, Math.ceil((t - q.leben - q.von) * q.rate)),
        n1 = Math.min((q.bis - q.von) * q.rate, (t - q.von) * q.rate);
      for (let i = n0; i < n1; i++) {
        const s = i * 7.31 + qi * 1000,
          tb = q.von + i / q.rate,
          leben = q.leben * (0.65 + 0.35 * zuf(s)),
          alter = t - tb;
        if (alter >= leben) continue;
        const p = q.ort(tb).clone(),
          r = q.raum ?? 0.01,
          st = q.streuung ?? 0.25;
        p.x += (zuf(s + 1) - 0.5) * 2 * r;
        p.y += (zuf(s + 2) - 0.5) * 2 * r;
        p.z += (zuf(s + 3) - 0.5) * 2 * r;
        const v = q.richtung ? q.richtung(tb).clone() : new V3(0, 1, 0);
        v.x += (zuf(s + 4) - 0.5) * 2 * st;
        v.y += (zuf(s + 5) - 0.5) * 2 * st;
        v.z += (zuf(s + 6) - 0.5) * 2 * st;
        v.multiplyScalar((q.tempo ?? 0.3) * (0.55 + 0.75 * zuf(s + 7)));
        const br = q.bremse ?? 1.6,
          au = q.auftrieb ?? 0.1,
          wi = q.wirbel ?? 0.09;
        for (let a = 0; a < alter; a += 1 / 30) {
          const dt = Math.min(1 / 30, alter - a),
            e = Math.exp(-br * a);
          wirbel(p, tb + a, u);
          p.addScaledVector(v, e * dt).addScaledVector(u, wi * (1 - Math.exp(-a * 2.2)) * dt);
          p.y += au * (1 - Math.exp(-a * 1.5)) * dt;
        }
        const x = alter / leben,
          an = klemm(alter / Math.min(0.12, leben * 0.2));
        L.push({
          p,
          z: p.clone().sub(k.position).dot(vor),
          g: q.groesse[0] + (q.groesse[1] - q.groesse[0]) * Math.pow(x, 0.6) * (0.7 + 0.6 * zuf(s + 8)),
          w: zuf(s + 9) * 6.3 + alter * (zuf(s + 10) - 0.5) * 1.1,
          d: q.dichte * an * Math.pow(1 - x, 1.3),
          n: Math.floor(zuf(s + 11) * 16),
          e: x,
          f: q.farbe,
        });
      }
    });
    L.sort((x, y) => y.z - x.z);
    if (L.length > MAX) L.splice(0, L.length - MAX);
    L.forEach((o, i) => {
      this.a.set([o.p.x, o.p.y, o.p.z, o.g], i * 4);
      this.b.set([o.w, o.d, o.n, o.e], i * 4);
      this.f.set(o.f ? [o.f.r, o.f.g, o.f.b] : [1, 1, 1], i * 3);
    });
    this.g.instanceCount = L.length;
    this.netz.visible = L.length > 0;
    for (const n of ["a", "b", "f"]) this.g.attributes[n].needsUpdate = true;
    const uf = this.m.uniforms;
    for (let i = 0; i < 4; i++) {
      const l = lampen[i];
      if (l) {
        uf.lo.value[i].copy(l.ort).applyMatrix4(k.matrixWorldInverse);
        uf.lf.value[i].copy(l.farbe);
        uf.lr.value[i] = l.r ?? 0.6;
      } else uf.lf.value[i].setRGB(0, 0, 0);
    }
    uf.um.value.setRGB(umgebung, umgebung, umgebung * 1.12);
  }
}

/** glühende Funken als kurze, zur Flugbahn gestreckte Striche */
export interface Funkenflug {
  t0: number;
  n: number;
  ort: V;
  tempo: number;
  /** bevorzugte Richtung; ohne Angabe in alle Richtungen */
  hin?: V;
  g?: number;
  leben?: number;
  dicke?: number;
  farbe?: THREE.Color;
  /** Zeitraum, über den die Funken entstehen */
  dauer?: number;
  folgt?: (t: number) => V;
}
const FMAX = 1400;
export class Funken {
  netz: THREE.Mesh;
  private g = new THREE.InstancedBufferGeometry();
  private a = new Float32Array(FMAX * 4);
  private b = new Float32Array(FMAX * 3);
  private f = new Float32Array(FMAX * 3);
  constructor() {
    const p = new THREE.PlaneGeometry(2, 2);
    this.g.index = p.index;
    this.g.setAttribute("position", p.attributes.position);
    this.g.setAttribute("a", new THREE.InstancedBufferAttribute(this.a, 4));
    this.g.setAttribute("b", new THREE.InstancedBufferAttribute(this.b, 3));
    this.g.setAttribute("f", new THREE.InstancedBufferAttribute(this.f, 3));
    this.netz = new THREE.Mesh(
      this.g,
      new THREE.ShaderMaterial({
        vertexShader: `attribute vec4 a; attribute vec3 b,f; varying vec2 q; varying vec3 F; void main(){ q=position.xy; F=f; vec4 A=modelViewMatrix*vec4(a.xyz,1.),B=modelViewMatrix*vec4(b,1.); vec2 d=A.xy-B.xy; float l=length(d); d=l>1e-5?d/l:vec2(0.,1.); vec4 m=mix(B,A,position.y*.5+.5); m.xy+=d*position.y*a.w+vec2(d.y,-d.x)*position.x*a.w; gl_Position=projectionMatrix*m; }`,
        fragmentShader: `varying vec2 q; varying vec3 F; void main(){ float d=(1.-q.x*q.x)*smoothstep(1.,.5,abs(q.y)); gl_FragColor=vec4(F*d,1.); }`,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    this.netz.frustumCulled = false;
  }
  setze(t: number, liste: Funkenflug[]) {
    let n = 0;
    liste.forEach((q, qi) => {
      const L = q.leben ?? 0.8;
      if (t < q.t0 || t > q.t0 + (q.dauer ?? 0) + L * 1.3) return;
      for (let i = 0; i < q.n && n < FMAX; i++) {
        const s = i * 3.77 + qi * 401 + q.t0 * 13,
          tb = q.t0 + (q.dauer ?? 0) * zuf(s),
          a = t - tb,
          le = L * (0.4 + 0.9 * zuf(s + 1));
        if (a < 0 || a > le) continue;
        const w = zuf(s + 2) * 6.283,
          c = zuf(s + 3) * 2 - 1,
          r = Math.sqrt(1 - c * c),
          v = new V3(Math.cos(w) * r, c, Math.sin(w) * r);
        if (q.hin) v.multiplyScalar(0.55).add(q.hin);
        v.multiplyScalar(q.tempo * (0.25 + zuf(s + 4) * 0.95));
        const o = q.folgt ? q.folgt(tb) : q.ort,
          ort = (x: number) => {
            const e = (1 - Math.exp(-2.4 * x)) / 2.4;
            return new V3(
              o.x + v.x * e + Math.sin(x * 9 + s) * 0.02 * x,
              o.y + v.y * e - 0.5 * (q.g ?? 5) * x * x,
              o.z + v.z * e + Math.cos(x * 8 + s) * 0.02 * x,
            );
          },
          p = ort(a),
          h = ort(Math.max(0, a - 0.02)),
          k = Math.pow(1 - a / le, 1.4) * (0.6 + 0.4 * Math.sin(a * 60 + s)),
          fa = q.farbe;
        this.a.set([p.x, p.y, p.z, (q.dicke ?? 0.006) * (0.5 + zuf(s + 5))], n * 4);
        this.b.set([h.x, h.y, h.z], n * 3);
        this.f.set(fa ? [fa.r * k, fa.g * k, fa.b * k] : [9 * k, (1.2 + 2.6 * k) * k, 0.5 * k * k], n * 3);
        n++;
      }
    });
    this.g.instanceCount = n;
    this.netz.visible = n > 0;
    for (const k of ["a", "b", "f"]) this.g.attributes[k].needsUpdate = true;
  }
}
