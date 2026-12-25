/** Gegenstände und Kulissen des Atemweg-Videos */
import * as THREE from "three";
import { NOISE } from "../kinshasa/figur";
import M from "./modelle.json";
import { geometrie, stoff, zustand } from "./mann";
import { BLOCK, GOTISCH, MONO, SPRAY, leinwand } from "./schrift";
import { fall, klemm, misch, stoss, wackel, weich, zuf } from "./physik";
const V3 = THREE.Vector3;
type V = THREE.Vector3;
type U = Record<string, THREE.IUniform>;
export const textur = (c: CanvasRenderingContext2D) => {
  const t = new THREE.CanvasTexture(c.canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
/** Material mit Muster aus Weltkoordinaten; f füllt vec3 c (Farbe) und float rauh, optional Höhe für das Relief */
export const muster = (p: THREE.MeshPhysicalMaterialParameters, f: string, hoehe = "", tief = 0.01, u: U = {}, glut = "") => {
  const m = new THREE.MeshPhysicalMaterial(p),
    un = Object.entries(u).map(([k, v]) => `uniform ${v.value instanceof THREE.Texture ? "sampler2D" : typeof v.value === "number" ? "float" : v.value instanceof THREE.Matrix4 ? "mat4" : v.value instanceof THREE.Vector2 ? "vec2" : "vec3"} ${k};`).join("");
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vW,vL; varying vec2 vU;")
      .replace("#include <project_vertex>", `#include <project_vertex>\nvL=position; vU=uv; vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvW=(modelMatrix*wq).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vW,vL; varying vec2 vU; ${un} ${NOISE} float hoch(vec3 P){ return ${hoehe || "0."}; }`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nfloat rauh=roughness; vec3 c=diffuseColor.rgb; ${f} diffuseColor.rgb=c;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=rauh;")
      .replace("#include <normal_fragment_maps>", hoehe ? `#include <normal_fragment_maps>\n{ float e=.004; vec3 P=vW; float a=hoch(P); vec3 g=vec3(hoch(P+vec3(e,0,0))-a,hoch(P+vec3(0,e,0))-a,hoch(P+vec3(0,0,e))-a)/e; normal=normalize(normal-${tief.toFixed(4)}*(viewMatrix*vec4(g,0.)).xyz); }` : "#include <normal_fragment_maps>")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${glut}`);
  };
  m.customProgramCacheKey = () => f + hoehe + tief + glut;
  return m;
};
const BETON = `float n=fbm(vW*2.2), q=fbm(vW*17.); c=vec3(.13,.128,.13)*(.45+n*.75+q*.4); c*=1.-.5*smoothstep(.5,.8,fbm(vec3(vW.x*5.,vW.y*.7,vW.z*5.))); rauh=.78+q*.2;`,
  BETONH = "fbm(P*13.)*.7+fbm(P*52.)*.26";
export const beton = () => muster({ roughness: 0.9 }, BETON, BETONH, 0.018);
/** nasser Asphalt mit Pfützen, Regenringen und echtem Spiegelbild der Szene */
export const boden = (spiegel: U, gr = 60) => {
  const u = { ...spiegel, zeit: { value: 0 }, regen: { value: 1 } };
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(gr, gr),
    muster(
      { roughness: 0.7, envMapIntensity: 0.5 },
      `float n=fbm(vW*.9+3.), q=fbm(vW*30.), pf=smoothstep(.36,.47,n); c=vec3(.05,.05,.054)*(.5+q); c=mix(c,vec3(.01),pf*.85); rauh=mix(.6+q*.2,.12,pf);`,
      "(1.-smoothstep(.34,.47,fbm(P*.9+3.)))*n31(P*95.)",
      0.004,
      u,
      `{ vec3 P=vW; float n2=smoothstep(.36,.47,fbm(P*.9+3.)); vec2 g=P.xz*4.; vec2 wl=vec2(0.); for(int i=0;i<2;i++){ vec2 k=floor(g)+float(i)*17.; float z=fract(zeit*1.6+h31(vec3(k,1.))); vec2 d=fract(g)-.5-(vec2(h31(vec3(k,2.)),h31(vec3(k,3.)))-.5)*.4; float r=length(d); wl+=d/max(r,.01)*sin((r-z*.5)*50.)*exp(-pow((r-z*.5)*14.,2.))*(1.-z)*regen; g+=.5; }
        vec4 w=sm*vec4(P.x,0.,P.z,1.); vec2 b=w.xy/w.w; float ro=mix(.011,.0025,n2); b+=wl*.02*(.3+n2)+(vec2(n31(P*60.),n31(P*60.+9.))-.5)*ro*2.4; vec3 s=vec3(0.); for(int i=0;i<7;i++){ float j=(float(i)-3.)/3.; s+=min(texture2D(sp,b+vec2(ro*.7*sin(float(i)*2.4),j*ro*3.6)).rgb,vec3(6.)); } s/=7.;
        float fz=pow(1.-clamp(dot(normalize(cameraPosition-P),vec3(0.,1.,0.)),0.,1.),3.); totalEmissiveRadiance+=s*(mix(.16,.42,n2)+fz*.55)*mix(.55,1.,n2); }`,
    ),
  );
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return Object.assign(m, { u });
};

// ---------- Herz ----------
export class Herz {
  gruppe = new THREE.Group();
  z = zustand();
  u = { ...this.z, uBruch: { value: 0 }, uPuls: { value: 0 }, uGlut: { value: 0 }, uZeit: { value: 0 } };
  ketten = new THREE.Group();
  constructor(b: ArrayBuffer) {
    const g = geometrie("herz", b),
      z = g.attributes.aArt.array,
      mi = new Float32Array(z.length * 3);
    for (let i = 0; i < z.length; i++) mi.set(M.keime[Math.round(z[i])], i * 3);
    g.setAttribute("aMi", new THREE.BufferAttribute(mi, 3));
    const m = stoff(
      { roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide },
      this.u,
      `float v=fbm(P*7.); float fe=smoothstep(.45,.8,fbm(P*vec3(5.,3.,5.)+4.)); vec3 c=mix(vec3(.018,.012,.014),vec3(.1,.006,.01),v*.9); c=mix(c,vec3(.12,.09,.07),fe*.18); diffuseColor.rgb=c; rauh=.2+v*.25; if(!gl_FrontFacing) diffuseColor.rgb=vec3(.12,.004,.006);`,
      `{ transformed+=normal*uPuls*(.05+.035*sin(position.y*4.)); vec3 q=aMi; float a=fract(sin(aArt*91.7)*4375.5), b=fract(sin(aArt*37.3)*2375.1); float w=uBruch*(.7+.8*a); vec3 d=normalize(q+vec3(a-.5,b-.4,.35)*.6); float s=sin(w*(a*7.-3.)),c=cos(w*(a*7.-3.)); vec3 l=transformed-q; l.xz=mat2(c,s,-s,c)*l.xz; l.xy=mat2(c,-s,s,c)*l.xy; transformed=q+l*(1.-.25*min(w,1.))+d*w*(1.2+1.6*b)+vec3(0.,-1.1*w*w,0.); }`,
      "",
      `{ float ri=smoothstep(.035,.0,vEx)*uGlut; float ad=smoothstep(.52,.6,fbm(vR*6.+vec3(0.,0.,uZeit*.2))); outgoingLight+=vec3(7.,.35,.1)*ri+vec3(.9,.015,.02)*(uPuls*.7+.03)*(.12+ad)*(1.-uSil); }`,
    );
    const vor = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      vor(s, r);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aMi;");
    };
    const h = new THREE.Mesh(g, m);
    h.castShadow = h.receiveShadow = true;
    h.frustumCulled = false;
    this.gruppe.add(h);
    // Kette, die sich um das Herz legt
    const gl = new THREE.TorusGeometry(0.052, 0.0145, 10, 22);
    gl.scale(1.45, 1, 1);
    const km = new THREE.MeshPhysicalMaterial({ color: "#8d9096", metalness: 1, roughness: 0.24 }),
      N = 150,
      k = new THREE.InstancedMesh(gl, km, N);
    k.castShadow = true;
    k.frustumCulled = false;
    this.ketten.add(k);
    this.ketten.visible = false;
    this.gruppe.add(this.ketten);
    this.kette(k, 0);
    this.reisse = (w) => this.kette(k, w);
  }
  reisse: (w: number) => void;
  private kette(k: THREE.InstancedMesh, w: number) {
    const o = new THREE.Object3D(),
      N = k.count,
      p = (s: number) => {
        const a = s * Math.PI * 2 * 3.1, y = 0.42 - s * 1.0;
        const r = 0.56 - Math.abs(y + 0.1) * 0.2;
        return new V3(Math.sin(a) * r * 1.02, y + Math.sin(a * 1.0) * 0.09, Math.cos(a) * r * 0.9);
      };
    for (let i = 0; i < N; i++) {
      const s = i / N, q = p(s), n = p(s + 0.004);
      o.position.copy(q).add(new V3((zuf(i) - 0.5) * 3 + q.x * 3, (zuf(i + 5) - 0.3) * 2 - 2.2 * w, q.z * 3).multiplyScalar(w));
      o.quaternion.setFromUnitVectors(new V3(1, 0, 0), n.sub(q).normalize());
      o.rotateX((i % 2) * Math.PI * 0.5 + 0.4 + w * zuf(i + 2) * 9);
      o.updateMatrix();
      k.setMatrixAt(i, o.matrix);
    }
    k.instanceMatrix.needsUpdate = true;
  }
}

// ---------- Lunge ----------
export class Lunge {
  gruppe = new THREE.Group();
  u = { uFuell: { value: 0 }, uLuft: { value: 0 }, uZeit: { value: 0 }, uHell: { value: 1 } };
  constructor(b: ArrayBuffer, vorn = false) {
    const vs = `attribute float aExtra; uniform float uLuft; varying vec3 n,p,o; varying float e; void main(){ o=position; e=aExtra; vec3 q=position*(1.+uLuft*.11*smoothstep(.45,-.4,position.y)); n=normalMatrix*normal; vec4 m=modelViewMatrix*vec4(q,1.); p=m.xyz; gl_Position=projectionMatrix*m; }`,
      m1 = new THREE.ShaderMaterial({
        uniforms: this.u, vertexShader: vs, transparent: true, depthWrite: false, depthTest: !vorn, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        fragmentShader: `varying vec3 n,p,o; uniform float uFuell,uZeit,uHell; ${NOISE} void main(){ vec3 N=normalize(n); float f=pow(1.-abs(dot(N,normalize(p))),2.); vec3 q=o*3.2; float w=fbm(q+vec3(0.,uZeit*.5,0.)+1.6*fbm(q*1.4-vec3(0.,uZeit*.35,uZeit*.2))); float fu=smoothstep(uFuell*1.25-.08,uFuell*1.25-.35,length(o*vec3(1.,.8,1.)-vec3(0.,.2,0.))-.1); float ad=smoothstep(.05,.0,abs(n31(o*11.)-.5))*.16; vec3 c=vec3(1.,.06,.045)*(f*.62+ad*(.35+f)); c+=vec3(.75,.72,.74)*fu*smoothstep(.32,.72,w)*.55; gl_FragColor=vec4(c*uHell,1.); }`,
      }),
      m2 = new THREE.ShaderMaterial({
        uniforms: this.u, vertexShader: vs, transparent: true, depthWrite: false, depthTest: !vorn, blending: THREE.AdditiveBlending,
        fragmentShader: `varying vec3 n,p,o; varying float e; uniform float uFuell,uZeit,uHell; void main(){ float f=1.-abs(dot(normalize(n),normalize(p))); float k=smoothstep(uFuell*2.6,uFuell*2.6-.22,e), w=exp(-pow((e-uFuell*2.6+.06)/.09,2.))*step(uFuell,.97); vec3 c=vec3(.55,.035,.03)*(.12+f*.6)+k*vec3(1.4,.32,.14)*(.12+f*.55)+w*vec3(7.,2.4,.7); gl_FragColor=vec4(c*uHell,1.); }`,
      });
    const a = new THREE.Mesh(geometrie("lunge", b), m1), c = new THREE.Mesh(geometrie("baum", b), m2);
    for (const q of [a, c]) { q.frustumCulled = false; q.renderOrder = vorn ? 6 : 3; this.gruppe.add(q); }
  }
}

// ---------- Geld ----------
/** erfundener Schein, keine echte Währung */
const scheinbild = () => {
  const c = leinwand(1024, 512), w = 1024, h = 512;
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#8f9a8a"); g.addColorStop(0.5, "#b9bfae"); g.addColorStop(1, "#7f8a7c");
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.strokeStyle = "rgba(20,32,24,.5)"; c.lineWidth = 1.4;
  for (let i = 0; i < 46; i++) { c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, h / 2 + Math.sin(x * 0.012 + i * 0.35) * (40 + i * 4) * Math.cos(i)); c.stroke(); }
  c.strokeStyle = "#18241c"; c.lineWidth = 14; c.strokeRect(20, 20, w - 40, h - 40); c.lineWidth = 3; c.strokeRect(38, 38, w - 76, h - 76);
  c.fillStyle = "rgba(20,30,24,.88)"; c.beginPath(); c.ellipse(w / 2, h / 2, 150, 175, 0, 0, 7); c.fill();
  c.fillStyle = "#c3c8b6"; c.font = `700 250px ${GOTISCH}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("K", w / 2, h / 2 + 10);
  c.fillStyle = "#141f18"; c.font = `900 150px ${BLOCK}`;
  for (const [x, y] of [[150, 120], [w - 150, h - 120], [w - 150, 120], [150, h - 120]]) c.fillText("100", x, y);
  c.font = `900 44px ${BLOCK}`; c.fillText("ATEMWEG", w / 2 - 250, h / 2); c.fillText("BARES", w / 2 + 250, h / 2);
  return textur(c);
};
let schein: THREE.Texture | null = null;
const scheintex = () => (schein ??= scheinbild());
export class Scheine {
  netz: THREE.InstancedMesh;
  private uz = { value: 0 };
  private o = new THREE.Object3D();
  constructor(private n: number) {
    const g = new THREE.PlaneGeometry(0.16, 0.08, 10, 3), uz = this.uz,
      m = new THREE.MeshStandardMaterial({ map: scheintex(), side: THREE.DoubleSide, roughness: 0.7 });
    g.setAttribute("aS", new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => zuf(i * 3.1)), 1));
    m.onBeforeCompile = (s) => {
      s.uniforms.uz = uz;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aS; uniform float uz;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat ph=uz*(6.+aS*5.)+aS*40.; transformed.z+=sin(position.x*22.+ph)*.011+sin(position.x*13.+position.y*20.+ph*.6)*.012;")
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n{ float p2=uz*(6.+aS*5.)+aS*40.; objectNormal=normalize(vec3(-cos(position.x*22.+p2)*.24-cos(position.x*13.+position.y*20.+p2*.6)*.16,0.,1.)); }");
    };
    this.netz = new THREE.InstancedMesh(g, m, n);
    this.netz.castShadow = true;
    this.netz.frustumCulled = false;
  }
  /** einzeln fallende Scheine: Luftwiderstand gibt jedem seine eigene Sinkgeschwindigkeit und Pendelbahn */
  regen(t: number, t0: number, r: number, hoehe = 3.4, mitte = new V3()) {
    this.uz.value = t;
    for (let i = 0; i < this.n; i++) {
      const a = zuf(i), b = zuf(i + 50), c = zuf(i + 90), start = t0 + (i / this.n) * 1.1 - 0.05, x = t - start,
        vt = 0.75 + a * 0.95, vor = 6.5,
        weg = vt * x + ((vor - vt) * (1 - Math.exp(-3.4 * x))) / 3.4, w = 2.2 + b * 2.6;
      const k = this.o;
      if (x < 0) k.scale.setScalar(0);
      else {
        k.scale.setScalar(1);
        const y = hoehe - weg + Math.abs(Math.sin(x * w + c * 6)) * 0.12;
        k.position.set((a - 0.5) * 2 * r + Math.sin(x * w + c * 6) * 0.26, Math.max(0.01 + i * 0.0004, y), (c - 0.5) * 2 * r + Math.cos(x * w * 0.8 + a * 6) * 0.18).add(mitte);
        const am = y > 0.05 ? 1 : 0;
        k.rotation.set(-Math.PI / 2 * (1 - am) + am * (Math.sin(x * w + c * 6) * 1.2 + x * (b - 0.5) * 7), am * x * (c - 0.5) * 6 + a * 6, am * Math.cos(x * w + c * 6) * 0.9, "YXZ");
      }
      k.updateMatrix();
      this.netz.setMatrixAt(i, k.matrix);
    }
    this.netz.instanceMatrix.needsUpdate = true;
  }
  /** Wirbel um eine Person, von unten nach oben */
  sturm(t: number, t0: number, r: number, mitte = new V3()) {
    this.uz.value = t;
    const an = weich(t, t0, t0 + 0.5);
    for (let i = 0; i < this.n; i++) {
      const a = zuf(i), b = zuf(i + 50), c = zuf(i + 90), k = this.o,
        h = ((b + (t - t0) * (0.22 + a * 0.2)) % 1) * 3.2, w = c * 6.283 + (t - t0) * (2.3 + 1.8 * a) * (1.2 - h * 0.12), R = (r + h * 0.34 + (a - 0.5) * 0.5) * misch(0.3, 1, an);
      k.scale.setScalar(an * Math.min(1, h * 6));
      k.position.set(Math.sin(w) * R, h, Math.cos(w) * R).add(mitte);
      k.rotation.set(t * (3 + a * 5) + b * 6, w + t * (b - 0.5) * 6, t * (2 + c * 4));
      k.updateMatrix();
      this.netz.setMatrixAt(i, k.matrix);
    }
    this.netz.instanceMatrix.needsUpdate = true;
  }
}
/** Geldbündel fallen, prallen auf und kippen zur Ruhe */
export class Buendel {
  gruppe = new THREE.Group();
  uRoe = { value: 0 };
  private l: { n: THREE.Group; t: number; x: number; z: number; s: number; h: number }[] = [];
  constructor(ankunft: number[], r: number, mitte = new V3()) {
    const ob = new THREE.MeshStandardMaterial({ map: scheintex(), roughness: 0.75 }),
      sm = muster({ roughness: 0.9 }, "float s=n31(vec3(vL.y*900.,vL.x*3.,vL.z*3.)); c=vec3(.42,.44,.38)*(.45+s*.65);"),
      ba = new THREE.MeshStandardMaterial({ color: "#7d0a10", roughness: 0.6 }), g = new THREE.BoxGeometry(0.32, 0.075, 0.16);
    ankunft.forEach((t, i) => {
      const n = new THREE.Group(), b = new THREE.Mesh(g, [sm, sm, ob, ob, sm, sm]), q = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.079, 0.164), ba);
      b.castShadow = q.castShadow = b.receiveShadow = true;
      n.add(b, q);
      this.gruppe.add(n);
      const w = zuf(i * 3 + 1) * 6.28, R = r * Math.sqrt(0.12 + zuf(i * 5 + 2) * 0.88);
      this.l.push({ n, t, x: Math.sin(w) * R + mitte.x, z: Math.cos(w) * R * 0.7 + mitte.z, s: i, h: 0.038 + (i > 9 ? 0.075 : 0) });
    });
  }
  setze(t: number) {
    for (const o of this.l) {
      const x = t - o.t;
      o.n.visible = x > -0.55;
      const h = fall(x, 13, 0.42) * (x < 0 ? -1 : 1), a = x < 0 ? -x : klemm(1 - x / 0.55), v = x > 0 ? 1 - Math.exp(-3 * x) : 0;
      o.n.position.set(o.x + (zuf(o.s) - 0.5) * 0.35 * v, o.h + Math.abs(h), o.z + (zuf(o.s + 9) - 0.5) * 0.3 * v);
      o.n.rotation.set(a * (zuf(o.s + 2) - 0.5) * 8, zuf(o.s + 3) * 6 + a * 3, a * (zuf(o.s + 4) - 0.5) * 7);
    }
  }
}

// ---------- Steine ----------
export class Steine {
  gruppe = new THREE.Group();
  l: { n: THREE.Mesh; t: number; p: V; g: number; s: number }[] = [];
  constructor(liste: [number, number, number, number][]) {
    const m = muster({ roughness: 0.95 }, BETON.replace(".13,.128,.13", ".17,.163,.16"), BETONH, 0.03);
    liste.forEach(([t, x, z, g], i) => {
      const q = new THREE.BoxGeometry(1, 0.8, 0.85, 14, 12, 12), P = q.attributes.position;
      for (let k = 0; k < P.count; k++) {
        const v = new V3().fromBufferAttribute(P, k), s = i * 7.1,
          w = 0.09 * Math.sin(v.x * 5 + s) * Math.cos(v.y * 6 + s * 2) + 0.06 * Math.sin(v.z * 9 + v.x * 7 + s) + 0.03 * Math.sin(v.y * 19 + v.z * 15 + s);
        const r = v.length();
        v.multiplyScalar(1 - Math.max(0, r - 0.56) * 0.55 + w);
        P.setXYZ(k, v.x, v.y, v.z);
      }
      q.computeVertexNormals();
      const n = new THREE.Mesh(q, m);
      n.castShadow = n.receiveShadow = true;
      this.gruppe.add(n);
      this.l.push({ n, t, p: new V3(x, g * 0.36, z), g, s: i });
    });
  }
  setze(t: number) {
    for (const o of this.l) {
      const x = t - o.t;
      o.n.visible = x > -0.4;
      // schwer: kaum Rückprall
      const h = Math.abs(fall(x, 42, 0.13));
      o.n.position.set(o.p.x, o.p.y + h, o.p.z);
      const a = x < 0 ? -x * 2 : 0;
      o.n.rotation.set(a * 0.8 + zuf(o.s) * 0.2, zuf(o.s + 3) * 6 + a, a * 0.6 + (x > 0 ? 0.05 * stoss(x, 0.4) * Math.sin(x * 40) : 0));
      o.n.scale.setScalar(o.g);
    }
  }
}

// ---------- Anzeigen ----------
/** Bildschirm oder Werbetafel, deren Inhalt für jedes Bild neu gezeichnet wird */
export class Anzeige {
  netz: THREE.Mesh;
  private c: CanvasRenderingContext2D;
  private t: THREE.CanvasTexture;
  u;
  constructor(w: number, h: number, breite: number, private male: (c: CanvasRenderingContext2D, t: number) => void, art: "pixel" | "glatt" = "glatt", hell = 1.5) {
    this.c = leinwand(w, h);
    this.t = textur(this.c);
    this.u = { t: { value: this.t }, z: { value: 0 }, he: { value: hell }, px: { value: new THREE.Vector2(w / 4, h / 4) }, pi: { value: art === "pixel" ? 1 : 0 } };
    this.netz = new THREE.Mesh(
      new THREE.PlaneGeometry(breite, (breite * h) / w),
      new THREE.ShaderMaterial({
        uniforms: this.u, side: THREE.DoubleSide,
        vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: "uniform sampler2D t; uniform float z,he,pi; uniform vec2 px; varying vec2 v; void main(){ vec2 u=v; if(pi>.5) u=(floor(v*px)+.5)/px; vec3 c=texture2D(t,u).rgb; vec2 q=fract(v*px)-.5; if(pi>.5) c*=1.25*smoothstep(.55,.3,length(q)); else c*=.9+.1*sin(v.y*px.y*6.28); c*=.95+.05*sin(z*50.); gl_FragColor=vec4(c*he+.004,1.); }",
      }),
    );
  }
  setze(t: number) {
    this.c.save();
    this.male(this.c, t);
    this.c.restore();
    this.t.needsUpdate = true;
    this.u.z.value = t;
  }
}
export const tippen = (s: string, t: number, a: number, b: number) => s.slice(0, Math.round(klemm((t - a) / (b - a)) * s.length));

// ---------- Wand mit Graffiti ----------
export class Spraywand {
  netz: THREE.Mesh;
  u;
  constructor(text: string, w = 4, h = 3) {
    const W = 2048, H = Math.round((2048 * h) / w), c = leinwand(W, H), tr = leinwand(W, H);
    c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
    c.textAlign = "center"; c.textBaseline = "middle";
    let gr = 520;
    c.font = `400 ${gr}px ${SPRAY}`;
    gr *= Math.min(1, (W * 0.68) / c.measureText(text).width);
    c.font = `400 ${gr}px ${SPRAY}`;
    c.translate(W / 2, H * 0.33); c.rotate(-0.05);
    // weicher Sprühnebel, dann deckende Farbe
    c.fillStyle = c.strokeStyle = "#555"; c.filter = "blur(26px)"; c.lineWidth = 40; c.strokeText(text, 0, 0);
    c.filter = "blur(5px)"; c.fillStyle = "#fff"; c.lineWidth = 4; c.strokeStyle = "#fff"; c.strokeText(text, 0, 0); c.fillText(text, 0, 0);
    c.filter = "none";
    // Läufer: G = Startzeit, B = Länge
    tr.fillStyle = "#000"; tr.fillRect(0, 0, W, H);
    this.u = { ma: { value: textur(c) }, fo: { value: 0 }, lauf: { value: 0 }, sw: { value: 0 } };
    (this.u.ma.value as THREE.Texture).colorSpace = THREE.NoColorSpace;
    this.netz = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      muster({ roughness: 0.95 }, `float zg=vU.y*26., vz=floor(zg)*.5; vec2 zi=vec2(fract(vU.x*22.+vz),fract(zg)); float fu=max(smoothstep(.045,.0,min(zi.x,1.-zi.x)),smoothstep(.1,.02,min(zi.y,1.-zi.y))); float st=n31(vec3(floor(vU.x*22.+vz),floor(zg),2.)); float n=fbm(vW*4.),q=fbm(vW*30.); c=mix(vec3(.1,.055,.048)*(.5+st*.8),vec3(.1,.098,.095)*.7,fu)*(.55+q*.8)*(.6+n*.8); rauh=.95;
        vec2 u=vU; float an=smoothstep(u.x-.06,u.x+.02+(q-.5)*.1,fo*1.14-.04); float s=texture2D(ma,u).r; float sp=n31(vec3(u*vec2(900.,450.),3.)); float d=smoothstep(.32,.6,s+(q-.5)*.25)+smoothstep(.02,.3,s)*step(1.-s*1.2,sp)*.8;
        float sx=floor(u.x*150.); float r=h31(vec3(sx,4.,1.)); float zt=r>.83?1.:0.; float lae=lauf*(.08+.3*h31(vec3(sx,1.,9.))); float dr=0.; if(zt>.5){ for(int i=1;i<14;i++){ float y=u.y+float(i)/13.*lae; if(y<.9&&texture2D(ma,vec2((sx+.5)/150.,y)).r>.75){ dr=1.; } } dr*=smoothstep(.5,.25,abs(fract(u.x*150.)-.5)); }
        float f=clamp(max(d,dr),0.,1.)*an; vec3 fa=mix(vec3(.62,.012,.02),vec3(.95,.9,.86),smoothstep(.72,.97,s)); c*=1.-.75*an*smoothstep(.01,.3,s); c=mix(c,fa*(.8+q*.35),f*.97); rauh=mix(rauh,.4,f);`,
        "(1.-max(smoothstep(.045,.0,min(fract(P.x*4.23+floor(P.y*10.)*.5),1.-fract(P.x*4.23+floor(P.y*10.)*.5))),smoothstep(.1,.02,min(fract(P.y*10.),1.-fract(P.y*10.)))))*.5+fbm(P*30.)*.4", 0.012, this.u, "totalEmissiveRadiance+=diffuseColor.rgb*step(.3,diffuseColor.r)*.1;"),
    );
    this.netz.receiveShadow = true;
  }
}

// ---------- Zellenwand ----------
export class Zellenwand {
  netz: THREE.Mesh;
  u;
  constructor(text: string[], w = 4, h = 3) {
    const W = 1600, H = 1200, c = leinwand(W, H);
    c.fillStyle = "#000"; c.fillRect(0, 0, W, H);
    // R = Tiefe des Kratzers, G = Zeitpunkt (0–1), an dem er entsteht
    const strich = (x: number, y: number, x2: number, y2: number, z: number, b = 9) => {
      c.lineCap = "round";
      for (let k = 0; k < 3; k++) {
        c.strokeStyle = `rgb(${120 + k * 60},${Math.round(z * 255)},0)`; c.lineWidth = b * (1 - k * 0.3);
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2 + zuf(x + y) * 9 - 4, (y + y2) / 2, x2, y2); c.stroke();
      }
    };
    let i = 0;
    const N = 60;
    for (let r = 0; r < 3; r++) for (let g = 0; g < 4; g++) for (let k = 0; k < 5; k++, i++) {
      const x = 270 + g * 285 + k * 42 + zuf(i) * 10, y = 640 + r * 175 + zuf(i + 3) * 12, z = 0.35 + (i / N) * 0.62;
      if (k < 4) strich(x, y, x + zuf(i + 7) * 14 - 7, y + 125, z, 11);
      else strich(x - 190, y + 100, x - 15, y + 22, z, 12);
    }
    c.textAlign = "center"; c.textBaseline = "middle";
    text.forEach((s, k) => {
      c.font = `400 170px ${SPRAY}`;
      const br = c.measureText(s).width, z = 0.08 + k * 0.15;
      c.save(); c.translate(W / 2 + 20, 250 + k * 200); c.scale(Math.min(1, 1150 / br), 1); c.rotate(-0.02);
      c.strokeStyle = `rgb(130,${Math.round(z * 255)},0)`; c.lineWidth = 9; c.strokeText(s, 0, 0); c.fillStyle = `rgb(235,${Math.round(z * 255)},0)`; c.fillText(s, 0, 0); c.restore();
    });
    this.u = { kr: { value: textur(c) }, fo: { value: 0 } };
    (this.u.kr.value as THREE.Texture).colorSpace = THREE.NoColorSpace;
    this.netz = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      muster({ roughness: 0.95 }, `${BETON} vec4 k=texture2D(kr,vU); float a=step(k.g,fo+.004)*step(.2,k.r); float neu=exp(-max(0.,fo-k.g)*26.)*a; c=mix(c,vec3(.62,.6,.57)*(.55+q*.8),a*smoothstep(.2,.8,k.r)*.92); c+=vec3(.9,.12,.05)*neu;`, BETONH, 0.018, this.u),
    );
    this.netz.receiveShadow = true;
  }
}
export const gitterstaebe = (n = 7, abst = 0.21) => {
  const g = new THREE.Group(), m = muster({ metalness: 0.9, roughness: 0.4 }, "float n=fbm(vW*18.); c=mix(vec3(.2,.2,.21),vec3(.16,.07,.035),smoothstep(.45,.62,n)); rauh=.32+n*.5;");
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0165, 3.4, 16), m);
    s.position.set((i - (n - 1) / 2) * abst, 1.7, 0); s.castShadow = true; g.add(s);
  }
  for (const y of [0.55, 2.35]) { const q = new THREE.Mesh(new THREE.BoxGeometry(n * abst, 0.06, 0.018), m); q.position.y = y; q.castShadow = true; g.add(q); }
  return g;
};

// ---------- Hochhäuser ----------
export const stadt = (n = 26, tief = 16, frei = 4.2) => {
  const g = new THREE.Group(),
    m = muster({ roughness: 0.8 }, "c=vec3(.028,.028,.032)*(.6+fbm(vW*1.5));", "", 0, {}, `{ vec3 nn=abs(normalize(cross(dFdx(vW),dFdy(vW)))); vec2 f=nn.x>nn.z?vW.zy:vW.xy; if(nn.y<.5){ vec2 k=floor(f*vec2(2.6,1.8)), r=fract(f*vec2(2.6,1.8)); float an=step(.78,h31(vec3(k,floor(vW.z*.1+vW.x*.1)))); float w=step(.18,r.x)*step(r.x,.82)*step(.22,r.y)*step(r.y,.8); float h=h31(vec3(k,7.)); totalEmissiveRadiance+=w*an*(h>.8?vec3(1.3,.06,.04):vec3(.5,.42,.34))*(.25+h*.8); } }`);
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, h = 7 + zuf(i) * 17, b = 2.4 + zuf(i + 40) * 2.6,
      q = new THREE.Mesh(new THREE.BoxGeometry(b, h, b), m);
    q.position.set(s * (frei + b / 2 + zuf(i + 9) * 4.5), h / 2, -3 - (i / n) * tief * 1.9);
    g.add(q);
  }
  return g;
};
export const laterne = (x: number, z: number, farbe: THREE.ColorRepresentation = "#ff2414") => {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: "#111", metalness: 0.7, roughness: 0.5 }), l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(farbe).multiplyScalar(7) })), p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 4.2, 10), m), a = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.08), m);
  p.position.y = 2.1; a.position.set(-Math.sign(x) * 0.5, 4.2, 0); l.position.set(-Math.sign(x) * 0.85, 4.16, 0);
  g.add(p, a, l); g.position.set(x, 0, z);
  return g;
};

// ---------- Autoinnenraum ----------
export class Innenraum {
  gruppe = new THREE.Group();
  schirm: Anzeige;
  private lichter: THREE.InstancedMesh;
  private lenk = new THREE.Group();
  scheibe: THREE.Mesh;
  us;
  constructor(male: (c: CanvasRenderingContext2D, t: number) => void) {
    const leder = muster({ roughness: 0.6 }, "float q=fbm(vL*60.); c=vec3(.03,.028,.03)*(.6+q*.7); rauh=.45+q*.3;", "n31(P*160.)*.6+fbm(P*60.)*.4", 0.0016),
      lack = new THREE.MeshPhysicalMaterial({ color: "#0b0b0d", roughness: 0.25, metalness: 0.6 }), rot = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.08, 0.05) }),
      an = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, ziel: THREE.Object3D = this.gruppe) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; ziel.add(q); return q; };
    // Armaturenbrett aus einem gewölbten Profil
    const pr = new THREE.Shape(); pr.moveTo(0, 0); pr.bezierCurveTo(0.02, 0.17, 0.1, 0.24, 0.24, 0.26); pr.bezierCurveTo(0.42, 0.28, 0.6, 0.24, 0.72, 0.2); pr.lineTo(0.72, -0.2); pr.lineTo(0.06, -0.25); pr.closePath();
    const br = new THREE.ExtrudeGeometry(pr, { depth: 2, bevelEnabled: false, curveSegments: 24 }); br.translate(0, 0, -1); br.rotateY(Math.PI / 2);
    an(br, leder, 0, 0.62, -0.62);
    an(new THREE.BoxGeometry(1.96, 0.006, 0.01), rot, 0, 0.7, -0.622);
    an(new THREE.BoxGeometry(0.3, 0.42, 0.7), leder, 0.08, 0.36, -0.3);
    for (const s of [-1, 1]) { an(new THREE.CylinderGeometry(0.034, 0.045, 1.05, 14), leder, s * 0.88, 1.27, -0.9, 0.72, 0, s * 0.2); an(new THREE.BoxGeometry(0.06, 0.6, 1.6), leder, s * 1.02, 0.5, -0.1); }
    an(new THREE.BoxGeometry(2, 0.05, 0.4), leder, 0, 1.68, -0.5, 0.1);
    // Rückspiegel
    an(new THREE.CapsuleGeometry(0.035, 0.2, 6, 16), lack, 0.08, 1.52, -0.66, 0, 0, Math.PI / 2);
    // Lenkrad
    an(new THREE.TorusGeometry(0.185, 0.0195, 18, 60), leder, 0, 0, 0, 0, 0, 0, this.lenk);
    an(new THREE.SphereGeometry(0.066, 24, 16), lack, 0, 0, -0.03, 0, 0, 0, this.lenk).scale.z = 0.5;
    for (const w of [0, Math.PI, -Math.PI / 2]) { const q = an(new THREE.BoxGeometry(0.15, 0.032, 0.013), lack, Math.cos(w) * 0.11, Math.sin(w) * 0.11, -0.02, 0, 0, w, this.lenk); void q; }
    an(new THREE.TorusGeometry(0.069, 0.003, 8, 40), rot, 0, 0, 0.006, 0, 0, 0, this.lenk);
    this.lenk.position.set(-0.4, 0.86, -0.4); this.lenk.rotation.x = -0.38; this.gruppe.add(this.lenk);
    // Bildschirm in der Mitte
    this.schirm = new Anzeige(960, 640, 0.46, male, "glatt", 1.35);
    this.schirm.netz.position.set(0.1, 0.96, -0.56); this.schirm.netz.rotation.set(-0.16, -0.12, 0);
    const ra = an(new THREE.BoxGeometry(0.485, 0.332, 0.016), lack, 0.1, 0.96, -0.571); ra.rotation.copy(this.schirm.netz.rotation); this.gruppe.add(this.schirm.netz);
    // vorbeiziehende Straßenlichter
    this.lichter = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 90);
    this.lichter.frustumCulled = false;
    for (let i = 0; i < 90; i++) this.lichter.setColorAt(i, new THREE.Color().setRGB(...((i % 3 ? [5, 0.35, 0.15] : [2.4, 2.3, 2.3]) as [number, number, number])));
    this.gruppe.add(this.lichter);
    // Frontscheibe mit Regen und Einschusslöchern
    this.us = { zeit: { value: 0 }, loch: { value: new V3(9, 9, 0) }, loch2: { value: new V3(9, 9, 0) }, loch3: { value: new V3(9, 9, 0) } };
    this.scheibe = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1), glas(this.us, 1.9));
    this.scheibe.position.set(0, 1.23, -0.93); this.scheibe.rotation.x = 0.5; this.scheibe.renderOrder = 4;
    this.gruppe.add(this.scheibe);
  }
  setze(t: number) {
    this.schirm.setze(t);
    this.us.zeit.value = t;
    this.lenk.rotation.z = wackel(t * 1.2, 4) * 0.16;
    const o = new THREE.Object3D();
    for (let i = 0; i < 90; i++) {
      const s = i % 2 ? 1 : -1, z = -((zuf(i) * 60 + (90 - ((t * 22) % 60))) % 60) - 1.5, hoch = i % 5 === 0;
      o.position.set(s * (hoch ? 2.2 : 3.2 + zuf(i + 3) * 5), hoch ? 4 : 0.7 + zuf(i + 8) * 3.4, z);
      o.scale.set(hoch ? 0.6 : 0.09 + zuf(i) * 0.25, hoch ? 0.06 : 0.09 + zuf(i + 2) * 0.5, 1);
      o.updateMatrix();
      this.lichter.setMatrixAt(i, o.matrix);
    }
    this.lichter.instanceMatrix.needsUpdate = true;
  }
}
/** Glas mit Regentropfen; loch = Ort (uv) und Zeit seit dem Einschlag */
export const glas = (u: U, seite: number, regen = 1) =>
  new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `varying vec2 v; uniform float zeit; uniform vec3 loch,loch2,loch3; ${NOISE}
      vec4 ein(vec3 L,vec2 u){ if(L.z<=0.) return vec4(0.); vec2 d=(u-L.xy)*vec2(${seite.toFixed(3)},1.); float r=length(d),a=atan(d.y,d.x), f=smoothstep(0.,.07,L.z); float id=L.x*31.; float j=n31(vec3(a*3.,r*14.,id))*.16; float s=a/6.2832*15.+j*2.+id; float k=abs(fract(s)-.5); float ml=.1+.24*h31(vec3(floor(s+.5),id,1.)); float st=smoothstep(.035+.0*r,.0,(.5-k)*r*2.6)*step(r,ml*f)*smoothstep(ml,.02,r); float ri=0.; for(int i=1;i<4;i++){ float R=.028*float(i*i)*.55+.012+j*.05; ri+=smoothstep(.0035,.0,abs(r-R))*step(R,.17*f)*step(.35,h31(vec3(floor(s+.5),float(i),id))); }
        float lo=smoothstep(.0125,.010,r+(j-.08)*.03); float mi=smoothstep(.034,.012,r)*(1.-lo); return vec4(vec3(.85,.88,.92)*(st*1.3+ri*.8+mi*(.45+.7*n31(vec3(d*260.,id))))*(1.-lo)+vec3(3.,.5,.12)*exp(-r*30.)*exp(-L.z*9.)*3.,max(lo*.98,clamp(st+ri+mi*.8,0.,.8))); }
      void main(){ vec4 o=ein(loch,v)+ein(loch2,v)+ein(loch3,v); vec2 g=v*vec2(${(seite * 26).toFixed(1)},22.); g.y+=zeit*.7*h31(vec3(floor(g.x),2.,2.)); vec2 k=floor(g); float h=h31(vec3(k,3.)); vec2 d=fract(g)-.5-(vec2(h,fract(h*7.))-.5)*.6; float r=length(d*vec2(1.2,.8)); float tr=smoothstep(.13*h,.05*h,r)*step(.45,h)*${regen.toFixed(1)}; float gl=smoothstep(.02,.0,length(d-vec2(-.03,.05)*h)); o.rgb+=vec3(.5,.12,.1)*tr*.14+vec3(1.2)*gl*tr; o.a=max(o.a,tr*.25); gl_FragColor=vec4(o.rgb,clamp(o.a,0.,1.)); }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });

// ---------- Bauplan mit Lasern ----------
export class Plan {
  gruppe = new THREE.Group();
  private a: Anzeige;
  laser: THREE.Mesh[] = [];
  constructor(t0: number, tx: number, tb: number) {
    const L: [number, number, number, number][] = [];
    for (let i = 0; i < 9; i++) { const x = 90 + (i % 3) * 290, y = 330 + Math.floor(i / 3) * 290; L.push([x, y, x + 250, y], [x + 250, y, x + 250, y + 200 + (i % 2) * 40], [x, y, x, y + 200], [x, y + 200, x + 170, y + 200]); }
    const weg: [number, number][] = [[60, 1210], [350, 1210], [350, 900], [640, 900], [640, 580], [360, 580], [360, 300], [820, 300]];
    this.a = new Anzeige(1024, 1400, 2.1, (c, t) => {
      c.fillStyle = "#090709"; c.fillRect(0, 0, 1024, 1400);
      c.strokeStyle = "rgba(190,40,40,.16)"; c.lineWidth = 1.5;
      for (let i = 0; i < 1400; i += 40) { c.beginPath(); c.moveTo(0, i); c.lineTo(1024, i); c.moveTo(i, 0); c.lineTo(i, 1400); c.stroke(); }
      const k = klemm((t - t0) / 0.7) * L.length; c.strokeStyle = "rgba(225,220,220,.8)"; c.lineWidth = 5;
      L.forEach((l, i) => { const q = klemm(k - i); if (q > 0) { c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(misch(l[0], l[2], q), misch(l[1], l[3], q)); c.stroke(); } });
      let w = klemm((t - tx + 0.15) / 0.75) * (weg.length - 1); c.strokeStyle = "#ff2015"; c.lineWidth = 13; c.shadowColor = "#ff1005"; c.shadowBlur = 26; c.beginPath(); c.moveTo(...weg[0]);
      for (let i = 1; i < weg.length && w > 0; i++, w--) { const q = Math.min(1, w); c.lineTo(misch(weg[i - 1][0], weg[i][0], q), misch(weg[i - 1][1], weg[i][1], q)); }
      c.stroke();
      if (t > tx + 0.5) { const p = stoss((t * 2.1) % 1, 0.8); c.beginPath(); c.arc(820, 300, 34 + (1 - p) * 60, 0, 7); c.stroke(); c.lineWidth = 16; c.beginPath(); c.moveTo(790, 270); c.lineTo(850, 330); c.moveTo(850, 270); c.lineTo(790, 330); c.stroke(); }
      c.shadowBlur = 0; c.fillStyle = "#f2eeee"; c.font = `400 104px ${MONO}`; c.fillText(tippen("UNSER PLAN", t, tb, tx + 0.25) + (Math.floor(t * 8) % 2 ? "_" : ""), 90, 190);
    }, "glatt", 1.25);
    this.gruppe.add(this.a.netz);
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.25, 0.12), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 7; i++) { const g = new THREE.CylinderGeometry(0.0035, 0.0035, 1, 6); g.translate(0, 0.5, 0); const l = new THREE.Mesh(g, m); this.laser.push(l); this.gruppe.add(l); }
  }
  setze(t: number, an: number) {
    this.a.setze(t);
    this.laser.forEach((l, i) => {
      const k = weich(t, an + i * 0.05, an + i * 0.05 + 0.08), a = new V3((i % 2 ? 1 : -1) * 1.9, 1.5 - i * 0.35, 1.3), b = new V3(Math.sin(t * 1.4 + i * 2) * 0.9, Math.cos(t * 1.1 + i * 1.7) * 1.1, 0.01);
      l.position.copy(a); l.quaternion.setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize()); l.scale.set(1, a.distanceTo(b) * k, 1); l.visible = k > 0;
    });
  }
}

/** sichtbarer Lichtkegel im Dunst (gehört in die Rauchszene) */
export const kegel = (tiefe: U, farbe: THREE.Color, lang: number, r: number) => {
  const g = new THREE.CylinderGeometry(0.03, r, lang, 40, 1, true);
  g.translate(0, -lang / 2, 0);
  const u = { ...tiefe, f: { value: farbe }, k: { value: 1 }, zeit: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 w,n,p; varying float l; void main(){ l=uv.y; n=normalMatrix*normal; vec4 q=modelViewMatrix*vec4(position,1.); p=q.xyz; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*q; }",
    fragmentShader: `uniform sampler2D tz; uniform float nah,fern,k,zeit; uniform vec3 f; varying vec3 w,n,p; varying float l; ${NOISE} void main(){ float z=nah*fern/(fern-texelFetch(tz,ivec2(gl_FragCoord.xy*2.5),0).r*(fern-nah)); float s=clamp((z+p.z)*1.6,0.,1.); float e=pow(abs(dot(normalize(n),normalize(p))),2.4); float q=fbm(w*2.2+vec3(zeit*.25,-zeit*.18,0.)); gl_FragColor=vec4(f*e*s*l*l*(.25+q*1.1)*k,0.); }`,
  }));
  m.frustumCulled = false;
  return Object.assign(m, { u });
};
/** Sterne auf Diamanten und Chrom */
export class Glitzer {
  netz: THREE.InstancedMesh;
  constructor(private n: number) {
    this.netz = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: "varying vec2 v; void main(){ v=uv-.5; vec4 m=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float s=length(instanceMatrix[0].xyz); m.xy+=position.xy*s; gl_Position=projectionMatrix*m; }",
      fragmentShader: "varying vec2 v; void main(){ float r=length(v); float a=max(0.,1.-r*2.); float s=.0012/(abs(v.x)*abs(v.y)*9.+.0012)*a*a; gl_FragColor=vec4(vec3(1.,.95,.96)*(s*2.2+exp(-r*26.)*4.),0.); }",
    }), n);
    this.netz.frustumCulled = false; this.netz.renderOrder = 20;
  }
  setze(t: number, ort: (i: number) => V, an: number, gr = 0.4) {
    const o = new THREE.Object3D();
    for (let i = 0; i < this.n; i++) {
      const p = (t * 1.7 + zuf(i) * 5) % 1, z = Math.floor(t * 1.7 + zuf(i) * 5);
      o.position.copy(ort(i + z * 13));
      o.scale.setScalar(Math.max(0.0001, Math.sin(p * Math.PI) ** 4 * gr * (0.4 + zuf(i + z)) * an));
      o.updateMatrix();
      this.netz.setMatrixAt(i, o.matrix);
    }
    this.netz.instanceMatrix.needsUpdate = true;
  }
}
export const diamant = () => {
  const o = new THREE.CylinderGeometry(0.055, 0.1, 0.045, 12, 1), u = new THREE.CylinderGeometry(0.1, 0.001, 0.11, 12, 2);
  o.translate(0, 0.0225, 0); u.translate(0, -0.055, 0);
  const g = new THREE.Group(), m = new THREE.ShaderMaterial({
    // Facetten: jede Fläche spiegelt je nach Winkel hell, blau, golden oder dunkel
    vertexShader: "varying vec3 w,l; void main(){ l=position; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }",
    fragmentShader: `varying vec3 w,l; void main(){ vec3 n=normalize(cross(dFdx(w),dFdy(w))), e=normalize(w-cameraPosition), r=reflect(e,n), b=refract(e,n,.41);
      float f=pow(1.-abs(dot(n,e)),3.), k=.5+.5*sin(dot(b,vec3(23.,31.,17.))+floor(atan(l.z,l.x)*3.82)*2.1), h=pow(max(0.,sin(dot(r,vec3(5.,7.,4.)))),14.);
      vec3 c=mix(vec3(.05,.07,.11),vec3(.62,.72,.85),k*k)+vec3(1.,.72,.3)*pow(.5+.5*sin(dot(b,vec3(41.,13.,29.))),6.)*.5+vec3(1.)*f*.5+vec3(2.6)*h; gl_FragColor=vec4(c*c*.34,1.); }`,
  });
  for (const q of [o, u]) g.add(new THREE.Mesh(q.toNonIndexed(), m));
  return g;
};

// ---------- lebendige Umgebung ----------
/** Regen als kurze Striche rund um die Kamera */
export class Regen {
  netz: THREE.Mesh;
  u = { zeit: { value: 0 }, mi: { value: new V3() }, st: { value: 1 } };
  constructor(n = 900) {
    const p = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
    g.index = p.index; g.setAttribute("position", p.attributes.position);
    g.setAttribute("a", new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => zuf(i * 1.7 + 3)), 4));
    g.instanceCount = n;
    this.netz = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "attribute vec4 a; uniform float zeit; uniform vec3 mi; varying float q,v; void main(){ vec3 B=vec3(7.,6.,9.); vec3 p=vec3(a.x*B.x,mod(a.y*B.y-zeit*(9.+a.w*3.),B.y),a.z*B.z); p.xz=mod(p.xz-mi.xz,B.xz)+mi.xz-B.xz*.5; p.x+=p.y*.06; vec4 m=viewMatrix*vec4(p,1.); m.xy+=vec2(position.x*.0042,position.y*(.16+a.w*.16)); m.x+=position.y*.012; q=position.y+.5; v=(.3+a.w*.7)*smoothstep(.7,1.6,-m.z); gl_Position=projectionMatrix*m; }",
      fragmentShader: "uniform float st; varying float q,v; void main(){ gl_FragColor=vec4(vec3(.5,.52,.58)*q*(1.-q)*1.5*v*st,1.); }",
    }));
    this.netz.frustumCulled = false; this.netz.renderOrder = 8;
  }
  setze(t: number, k: THREE.Camera, st: number) {
    this.u.zeit.value = t; this.u.mi.value.copy(k.position).addScaledVector(k.getWorldDirection(new V3()), 4); this.u.st.value = st; this.netz.visible = st > 0;
  }
}
/** dunkler Wagen, der mit Scheinwerfern vorbeifährt */
export const wagen = () => {
  const g = new THREE.Group(), s = new THREE.Shape();
  s.moveTo(-2.2, 0.28); s.lineTo(-2.25, 0.72); s.bezierCurveTo(-1.9, 0.92, -1.5, 0.9, -1.25, 0.95); s.bezierCurveTo(-0.8, 1.38, -0.2, 1.42, 0.3, 1.38); s.bezierCurveTo(0.8, 1.32, 1.0, 1.05, 1.3, 0.94); s.bezierCurveTo(1.8, 0.86, 2.15, 0.78, 2.25, 0.6); s.lineTo(2.2, 0.28);
  for (const x of [1.42, -1.4]) { s.lineTo(x + 0.4, 0.28); s.absarc(x, 0.3, 0.38, 0, Math.PI, false); s.lineTo(x - 0.4, 0.28); }
  s.closePath();
  const k = new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.13, bevelSegments: 4, curveSegments: 14 });
  k.translate(0, 0, -0.75);
  const la = new THREE.MeshPhysicalMaterial({ color: "#070708", metalness: 0.5, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  g.add(new THREE.Mesh(k, la));
  const hell = new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 15, 14) }), rot = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.2, 0.1) }), gum = new THREE.MeshStandardMaterial({ color: "#050505", roughness: 0.8 }), fel = new THREE.MeshStandardMaterial({ color: "#777", metalness: 1, roughness: 0.3 });
  for (const z of [-0.62, 0.62]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.36), hell); a.position.set(2.27, 0.64, z); g.add(a);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.48), rot); b.position.set(-2.33, 0.76, z * 0.9); g.add(b);
    for (const x of [1.42, -1.4]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 28), gum), f = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.24, 10), fel); r.rotation.x = f.rotation.x = Math.PI / 2; r.position.set(x, 0.33, z * 1.25); f.position.copy(r.position); g.add(r, f); }
  }
  return g;
};
/** rasende Uhr: Zeiger drehen mit wachsendem Tempo */
export const uhr = (r = 1) => {
  const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: "#9a9ba0", metalness: 1, roughness: 0.25 }), sch = muster({ roughness: 0.4 }, "float q=fbm(vL*9.); c=vec3(.03,.029,.031)*(.6+q); rauh=.3+q*.3;"), ro = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.2, 0.12) });
  const ri = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.055, 16, 90), m), bl = new THREE.Mesh(new THREE.CircleGeometry(r, 80), sch); bl.position.z = -0.04 * r; g.add(ri, bl);
  for (let i = 0; i < 60; i++) { const gr = i % 5 === 0, q = new THREE.Mesh(new THREE.BoxGeometry(r * (gr ? 0.035 : 0.01), r * (gr ? 0.17 : 0.07), r * 0.03), m), w = (i / 60) * Math.PI * 2; q.position.set(Math.sin(w) * r * 0.85, Math.cos(w) * r * 0.85, 0); q.rotation.z = -w; g.add(q); }
  const ze = [[0.045, 0.5, 0], [0.032, 0.76, 1], [0.012, 0.86, 2]].map(([b, l, i]) => { const x = new THREE.BoxGeometry(r * b, r * l, r * 0.02); x.translate(0, r * l * 0.42, 0); const q = new THREE.Mesh(x, i === 2 ? ro : m); q.position.z = r * (0.03 + i * 0.025); g.add(q); return q; });
  return Object.assign(g, { zeit: (v: number) => { ze[0].rotation.z = -v / 12; ze[1].rotation.z = -v; ze[2].rotation.z = -v * 7; } });
};
