/** Gegenstände für „Fliegen“: Schachkönig, Vogelschwarm, Federn */
import * as THREE from "three";
import { muster } from "../atemweg/dinge";
import { klemm, wackel, zuf } from "../atemweg/physik";
const V3 = THREE.Vector3;
/** Schachkönig, etwa 1 Einheit hoch; sil = schwarze Silhouette mit Lichtkante */
export const koenig = () => {
  const u = { sil: { value: 1 }, kante: { value: new THREE.Color(0.6, 0.75, 1) } },
    pr = [[0, 0], [0.205, 0], [0.21, 0.03], [0.2, 0.06], [0.175, 0.075], [0.18, 0.1], [0.165, 0.125], [0.12, 0.155], [0.095, 0.21], [0.078, 0.3], [0.07, 0.42], [0.073, 0.52], [0.085, 0.575], [0.125, 0.6], [0.128, 0.618], [0.095, 0.635], [0.1, 0.655], [0.078, 0.67], [0.085, 0.72], [0.112, 0.8], [0.12, 0.835], [0.108, 0.85], [0.07, 0.872], [0.03, 0.89], [0, 0.893]],
    ku = new THREE.CatmullRomCurve3(pr.map(([x, y]) => new V3(x, y, 0)), false, "catmullrom", 0.15).getPoints(220).map((q) => new THREE.Vector2(Math.max(0, q.x), q.y)),
    m = muster({ roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.4 }, "float ad=smoothstep(.47,.5,fbm(vL*vec3(6.,3.,6.)+fbm(vL*9.)*1.4))*smoothstep(.56,.5,fbm(vL*vec3(6.,3.,6.)+fbm(vL*9.)*1.4)); c=mix(vec3(.012,.013,.016),vec3(.3,.32,.36),ad*.5)*(1.-sil); rauh=.2+.2*fbm(vL*20.);", "", 0, u,
      "{ float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.); totalEmissiveRadiance+=kante*fr*(.35+sil*1.1); }"),
    g = new THREE.Group(), k = new THREE.Mesh(new THREE.LatheGeometry(ku, 72), m);
  const kr = new THREE.Group(), s = new THREE.Shape();
  for (const [i, [x, y]] of [[-0.016, 0], [0.016, 0], [0.012, 0.045], [0.05, 0.036], [0.05, 0.076], [0.012, 0.067], [0.018, 0.112], [-0.018, 0.112], [-0.012, 0.067], [-0.05, 0.076], [-0.05, 0.036], [-0.012, 0.045]].entries()) if (i) s.lineTo(x, y); else s.moveTo(x, y);
  const kx = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3 });
  kx.translate(0, 0.885, -0.01);
  kr.add(new THREE.Mesh(kx, m));
  g.add(k, kr);
  g.traverse((o) => { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; });
  return Object.assign(g, { u });
};
/** Kippen um die Bodenkante: beschleunigt wie ein starrer Körper, prallt kurz zurück */
export const kippen = (t: number, dauer: number) => {
  const e = klemm(t / dauer), w = (Math.PI / 2) * (0.04 * Math.sin(klemm(t / (dauer * 0.35)) * Math.PI) * (1 - e) + Math.pow(e, 3.2)), n = t - dauer;
  return n > 0 ? Math.PI / 2 - Math.abs(Math.sin(n * 13)) * 0.09 * Math.exp(-n * 7) : w;
};

export class Vogelschwarm {
  netz: THREE.Mesh;
  u = { zeit: { value: 0 }, hell: { value: 0 } };
  private a: Float32Array;
  constructor(private n = 46) {
    const g = new THREE.InstancedBufferGeometry(), p: number[] = [],
      vier = (a: number[], b: number[], c: number[], d: number[]) => p.push(...a, ...b, ...c, ...a, ...c, ...d),
      // Flügel mit Handgelenk, nach hinten gezogener Spitze und gefächerter Hinterkante
      vorn = (q: number) => 0.13 + 0.13 * Math.sin((Math.min(q / 0.42, 1) * Math.PI) / 2) - 0.46 * Math.pow(Math.max(0, (q - 0.42) / 0.58), 1.7),
      hinten = (q: number) => Math.min(vorn(q) - 0.02 * (1 - q), -0.13 - 0.05 * Math.sin(q * Math.PI) - 0.14 * q + 0.018 * Math.sin(q * 44));
    for (const s of [1, -1]) for (let i = 0; i < 12; i++) { const q = i / 12, r = (i + 1) / 12, x = s * 0.9; vier([x * q, 0, vorn(q)], [x * r, 0, vorn(r)], [x * r, 0, hinten(r)], [x * q, 0, hinten(q)]); }
    // Rumpf mit Kopf und Fächerschwanz
    const dicke = (z: number) => (z > 0.3 ? 0.05 * Math.sqrt(Math.max(0, 1 - ((z - 0.36) / 0.09) ** 2)) + 0.008 : 0.07 * Math.sqrt(Math.max(0, 1 - ((z - 0.05) / 0.36) ** 2)) + 0.012);
    for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) { const z0 = -0.32 + i * 0.078, z1 = z0 + 0.078, k = (z: number, w: number) => [Math.cos((w * Math.PI) / 3) * dicke(z), Math.sin((w * Math.PI) / 3) * dicke(z), z]; vier(k(z0, j), k(z0, j + 1), k(z1, j + 1), k(z1, j)); }
    for (const x of [-1, 0]) vier([x * 0.1, 0, -0.56 + (x ? 0 : -0.02)], [(x + 1) * 0.1, 0, -0.56 + (x ? -0.02 : 0)], [(x + 1) * 0.03, 0, -0.24], [x * 0.03, 0, -0.24]);
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    this.a = new Float32Array(n * 4);
    g.setAttribute("a", new THREE.InstancedBufferAttribute(this.a, 4));
    g.instanceCount = n;
    this.netz = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 a; uniform float zeit; varying float w; varying vec3 P; void main(){ float ph=a.w*40., v=11.+4.*fract(a.w*9.), s=.75+.5*fract(a.w*17.); vec3 p=position; float x=max(0.,abs(p.x)-.05); w=abs(p.x);
        p.y+=x*sin(zeit*v+ph)*.62+x*x*sin(zeit*v+ph-1.2)*.75; p.x*=1.-.22*abs(sin(zeit*v+ph))*w; p.yz=mat2(.94,-.34,.34,.94)*p.yz; p*=s*.3; float g=.7*sin(ph); p.xz=mat2(cos(g),sin(g),-sin(g),cos(g))*p.xz; P=p+a.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
      fragmentShader: "uniform float hell; varying float w; varying vec3 P; void main(){ vec3 n=normalize(cross(dFdx(P),dFdy(P))); float l=.12+.5*pow(abs(n.y),1.5)+.25*abs(n.z); l*=.9+.1*sin(w*150.)*step(.2,w); gl_FragColor=vec4(vec3(.004,.005,.006)+hell*l*vec3(.6,.7,.8),1.); }",
    }));
    this.netz.frustumCulled = false;
  }
  /** x = Zeit seit dem Auffliegen; fliegen von hinten unten an der Figur vorbei zur Decke */
  setze(t: number, x: number) {
    this.u.zeit.value = t;
    for (let i = 0; i < this.n; i++) {
      const z = zuf(i * 3.1), v = 2.6 + zuf(i + 40) * 2.4, y = x - zuf(i + 9) * 0.45, s = i % 2 ? 1 : -1;
      this.a.set([s * (0.55 + z * 1.5) + Math.sin(y * 2 + i) * 0.35, y < 0 ? -9 : 0.5 + zuf(i + 5) * 1.1 + y * v * 0.62, -4 + zuf(i + 21) * 2 + y * v * 0.62, zuf(i + 77)], i * 4);
    }
    (this.netz.geometry as THREE.InstancedBufferGeometry).attributes.a.needsUpdate = true;
  }
}

/** weiche Daunenfedern, schaukeln mit Luftwiderstand zu Boden */
export class Federn {
  netz: THREE.InstancedMesh;
  u = { licht: { value: 1 } };
  constructor(private n = 60) {
    const g = new THREE.PlaneGeometry(0.075, 0.24, 4, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.12; p.setZ(i, y * y * 0.025 - Math.abs(p.getX(i)) * 0.25); p.setX(i, p.getX(i) + y * y * 0.012); }
    this.netz = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      vertexShader: "varying vec2 v; varying float l,s; void main(){ v=uv; s=fract(instanceMatrix[3].z*7.); vec3 n=normalize(mat3(viewMatrix)*mat3(instanceMatrix)*vec3(0.,0.,1.)); l=.35+.65*abs(n.z)+.5*max(0.,n.y); gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }",
      fragmentShader: "uniform float licht; varying vec2 v; varying float l,s; void main(){ float x=(v.x-.5)*2., y=v.y, ax=abs(x), q=clamp((y-.2)/.78,0.,1.); float b=pow(sin(3.14159*pow(q,.62)),.6)*.85; float ba=y*1.05-ax*.16; float kl=smoothstep(.93,.99,sin(ba*23.+s*9.+step(0.,x)*2.))*smoothstep(.25,.6,ax); float a=smoothstep(b+.03,b-.3,ax)*(1.-kl*.85)*(.62+.38*pow(abs(sin(ba*170.)),.6)); float da=smoothstep(.4,.1,q)*.35*exp(-ax*5.)*step(.16,y); a=max(max(a,da),smoothstep(.06,.02,ax)*step(.03,y)*step(y,.95)); if(a<.02) discard; float g=(.72+.28*sin(ba*170.))*(1.-.45*smoothstep(.07,.03,ax)); gl_FragColor=vec4(vec3(.82,.88,.95)*l*licht*g,a*.92); }",
    }), n);
    this.netz.frustumCulled = false;
    this.netz.renderOrder = 8;
  }
  setze(x: number, stoss = 0) {
    const o = new THREE.Object3D();
    for (let i = 0; i < this.n; i++) {
      const z = zuf(i + 3), y = x * (0.32 + zuf(i + 8) * 0.24), s = x * (1.5 + z) + i * 2.4, b = stoss * Math.exp(-Math.max(0, x) * 1.6);
      o.position.set((zuf(i) - 0.5) * 2.6 + Math.sin(s) * 0.17, 0.4 + ((zuf(i + 30) * 2.6 - y + 26) % 2.6), -1.6 + zuf(i + 60) * 1.9);
      o.position.y += (1 - b) * 0 + b * 0.6 * (zuf(i + 5) - 0.2);
      o.rotation.set(0.35 + Math.cos(s) * 0.6, Math.sin(i * 3 + x * 0.9) * 0.8, i * 1.7 + Math.sin(s) * 0.8 + wackel(x + i, i) * 0.4);
      o.scale.setScalar(x < 0 ? 0.0001 : (0.5 + zuf(i + 12) * 0.7) * klemm(x * 5));
      o.updateMatrix();
      this.netz.setMatrixAt(i, o.matrix);
    }
    this.netz.instanceMatrix.needsUpdate = true;
  }
}
