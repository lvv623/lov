/** Maskierter Mann mit Kapuze: atmet, zieht am Joint, bewegt sich nach Bewegungsaufnahmen; mit Silhouette, Röntgen- und Rauchblende */
import * as THREE from "three";
import { NOISE, Skelett, basis, mix, newPose, type Mocap, type Pose, type ClipName } from "../kinshasa/figur";
import M from "./modelle.json";
import { klemm, wackel, weich } from "./physik";
const V3 = THREE.Vector3,
  Q4 = THREE.Quaternion;
type V = THREE.Vector3;
type E = number[];
export interface Teil {
  n: number;
  index: E;
  pos: E;
  nor: E;
  art: E;
  ao: E;
  extra: E;
  si?: E;
  sw?: E;
}
export const TEILE = M.teile as unknown as Record<string, Teil>;
export const geometrie = (name: string, b: ArrayBuffer) => {
  const p = TEILE[name],
    g = new THREE.BufferGeometry(),
    F = (e: E, k: number) => new THREE.BufferAttribute(new Float32Array(b, e[0], e[1]), k);
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, p.index[0], p.index[1]), 1));
  g.setAttribute("position", F(p.pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(b, p.nor[0], p.nor[1]), 3, true));
  g.setAttribute("aArt", F(p.art, 1));
  g.setAttribute("aAo", F(p.ao, 1));
  g.setAttribute("aExtra", F(p.extra, 1));
  if (p.si && p.sw) {
    g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(b, p.si[0], p.si[1]), 4));
    g.setAttribute("skinWeight", F(p.sw, 4));
  }
  return g;
};
const G = Object.fromEntries(Object.entries(M.gelenke).map(([k, v]) => [k, new V3(...(v as [number, number, number]))]));
G.handTipL = G.tipL;
G.handTipR = G.tipR;
const glsl = (x: number) => x.toFixed(4);

/** Material mit Ruheform-Koordinaten, Silhouette, Röntgenblick und Auflösung in Rauch */
export const stoff = (p: THREE.MeshPhysicalMaterialParameters, u: Record<string, THREE.IUniform>, farbe: string, form = "", normale = "", licht = "") => {
  const m = new THREE.MeshPhysicalMaterial(p),
    kopf = `${Object.entries(u).map(([k, v]) => `uniform ${typeof v.value === "number" ? "float" : v.value instanceof THREE.Vector2 ? "vec2" : "vec3"} ${k};`).join("")} varying vec3 vR; varying float vArt,vAo,vEx; ${NOISE}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nattribute float aArt,aAo,aExtra; ${kopf}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvR=position; vArt=aArt; vAo=aAo; vEx=aExtra; ${form}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${kopf}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\nvec3 P=vR; float rauh=roughness; float loes=fbm(P*9.)*1.1+n31(P*60.)*.12; if(loes>uAuf*1.15) discard; ${farbe} diffuseColor.rgb*=mix(1.,vAo,.8);`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=rauh;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${normale}`)
      .replace(
        "#include <opaque_fragment>",
        `${licht} float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.2); outgoingLight*=mix(.35,1.,vAo);
        outgoingLight=mix(outgoingLight,uRand*pow(fr,1.6)*1.5,uSil); outgoingLight+=vec3(4.,.35,.12)*smoothstep(.09,0.,uAuf*1.15-loes)*step(uAuf,.99)*(1.-uSil*.4);
        outgoingLight=mix(outgoingLight,vec3(.42,.6,.72)*(fr*1.25+.035)*(.8+.2*sin(gl_FragCoord.y*.9)),uRoe);
        #include <opaque_fragment>
        gl_FragColor.a=mix(gl_FragColor.a,clamp(fr*1.1+.05,0.,1.),uRoe);`,
      );
  };
  m.customProgramCacheKey = () => farbe + form + normale + licht;
  return m;
};
export const zustand = () => ({
  uSil: { value: 0 },
  uRoe: { value: 0 },
  uAuf: { value: 1 },
  uRand: { value: new THREE.Color(1, 0.05, 0.03) },
});

/** ein Zug: Hand hoch, ziehen, Hand runter, Rauch auspusten (Sekunden) */
export interface Zug {
  heran: number;
  zieht: number;
  weg: number;
  aus: number;
  ende: number;
}
export const zugstand = (t: number, z: Zug[]) => {
  let hand = 0,
    glut = 0.12,
    luft = 0,
    aus = 0;
  for (const q of z) {
    hand = Math.max(hand, weich(t, q.heran, q.zieht) * (1 - weich(t, q.weg, q.weg + 0.5)));
    glut = Math.max(glut, weich(t, q.zieht, q.zieht + 0.25) * (1 - weich(t, q.weg - 0.08, q.weg + 0.45)) * (0.86 + 0.14 * Math.sin(t * 37) * Math.sin(t * 23)));
    luft = Math.max(luft, weich(t, q.zieht, q.weg + 0.1) * (1 - weich(t, q.aus, q.ende)));
    aus = Math.max(aus, weich(t, q.aus - 0.06, q.aus + 0.12) * (1 - weich(t, q.ende - 0.3, q.ende)));
  }
  return { hand, glut, luft, aus };
};
export interface Haltung {
  t: number;
  ort?: V;
  dreh?: number;
  zuege?: Zug[];
  /** Aufnahme als Grundlage statt der Standhaltung */
  /** Gehen auf der Stelle: Zahl der Doppelschritte bis jetzt; den Weg gibt ort vor */
  gang?: number;
  clip?: [ClipName, number, number];
  kopf?: [number, number];
  /** eigene Handziele in Figur-Koordinaten */
  links?: { ort: V; w: number };
  rechts?: { ort: V; w: number };
  neig?: number;
  faust?: boolean;
  joint?: boolean;
  saat?: number;
}
const eul = (x: number, y: number, z: number) => new Q4().setFromEuler(new THREE.Euler(x, y, z, "YXZ"));
// Handhaltung am Mund: Finger zeigen schräg nach oben zum Gesicht, Handfläche zum Mund
const LAENGS = new V3(0.62, 0.66, -0.42).normalize(),
  FLAECHE = new V3(0.25, -0.62, -0.74);
FLAECHE.addScaledVector(LAENGS, -FLAECHE.dot(LAENGS)).normalize();
const QMUND = basis(LAENGS, FLAECHE).multiply(basis(G.laengs, G.flaeche).invert()),
  JOINT = new V3(-0.16, -0.12, 1).normalize(),
  JLANG = 0.088;

export class Mann extends Skelett {
  z = zustand();
  private u = {
    ...this.z,
    uAtem: { value: 0 },
    uWind: { value: 0 },
    uZeit: { value: 0 },
    uAuge: { value: 0 },
    uSchwung: { value: new THREE.Vector2() },
  };
  private haende: Record<string, THREE.SkinnedMesh> = {};
  private stoffe: THREE.Material[] = [];
  joint = new THREE.Group();
  private uJ = { uGlut: { value: 0.1 }, uLang: { value: 1 } };
  licht = new THREE.PointLight(new THREE.Color(1, 0.26, 0.06), 0, 1.6, 2);
  stand = { hand: 0, glut: 0.1, luft: 0, aus: 0 };
  innen = new THREE.Group();
  constructor(
    b: ArrayBuffer,
    private mo: Mocap,
    lampe = false,
    kappe = true,
  ) {
    super(G);
    const an = (name: string, m: THREE.Material) => {
      const s = new THREE.SkinnedMesh(geometrie(name, b), m);
      s.bind(this.skel, new THREE.Matrix4());
      s.frustumCulled = false;
      s.castShadow = s.receiveShadow = true;
      this.root.add(s);
      this.stoffe.push(m);
      return s;
    };
    // Stoff: atmet mit der Brust, flattert am Saum, Kordeln pendeln
    const form = `{ float br=exp(-pow((position.y-1.32)/.16,2.))*smoothstep(-.12,.1,position.z)*step(abs(position.x),.24); transformed+=normal*br*uAtem*.022+vec3(0.,1.,0.)*smoothstep(1.2,1.5,position.y)*uAtem*.008;
      float sa=smoothstep(1.05,.84,position.y)*step(.8,position.y)*step(abs(position.x),.3)+smoothstep(.08,.0,abs(position.y-1.6))*.35+.25; vec3 q=position*vec3(9.,7.,9.)+vec3(uZeit*2.6,-uZeit*3.4,uZeit*2.1); transformed+=(vec3(n31(q),n31(q+7.),n31(q+13.))-.5)*sa*uWind*.034;
      if(aArt>9.5) transformed+=normal*0.; if(aArt>5.5&&aArt<6.5){ float l=clamp((1.5-position.y)/.2,0.,1.); transformed.xz+=uSchwung*l*l; transformed.z+=.006+abs(uSchwung.y)*l*.3; } }`;
    an(
      kappe ? "outfit" : "kleidung",
      stoff(
        { roughness: 0.9, sheen: 0.22, sheenRoughness: 0.5, sheenColor: new THREE.Color(0.25, 0.25, 0.3), side: THREE.DoubleSide },
        this.u,
        `float f=fbm(P*22.); float ar=floor(vArt+.5); vec3 c=vec3(.0125,.0125,.0145)*(.8+f*.5);
        // Trainingsanzug: glatter Fleece mit verklebten Reißverschlüssen und matten Einsätzen
        float an=step(ar,3.5); float ax=abs(P.x); float vo=step(0.,P.z);
        float z1=smoothstep(.0085,.0075,ax)*step(.875,P.y)*step(P.y,1.56)*vo; c=mix(c,vec3(.006),z1); c=mix(c,vec3(.3,.31,.33),smoothstep(.0022,.0014,ax)*z1*(.55+.45*step(.4,fract(P.y*190.))));
        float ta=smoothstep(.004,.0025,abs(ax-.115-(1.12-P.y)*.22))*step(.97,P.y)*step(P.y,1.12)*vo*step(ar,.5); c=mix(c,vec3(.005),ta);
        float ya=step(1.40+.05*ax/.2,P.y)*step(ar,1.5); c*=1.+ya*.55; float nh=smoothstep(.0022,.0,abs(P.y-1.40-.05*ax/.2))*step(ar,.5); c*=1.-nh*.7;
        if(ar==3.){ float kn=smoothstep(.003,.001,abs(P.y-.56-.1*(ax-.16)))*vo; c*=1.-kn*.75; float zt=smoothstep(.006,.005,abs(P.x-.205-(P.y-.75)*.05))*step(.67,P.y)*step(P.y,.86)*vo; c=mix(c,vec3(.005),zt); }
        rauh=.82-ya*.1;
        if(ar==4.){ // Laufschuh: Verlauf und wellenförmige Rippen
          float h=clamp((P.y-.03)/.1,0.,1.); float w=abs(sin((P.z*26.+sin(P.y*30.)*1.1)+h*2.2)); float ri=smoothstep(.16,.05,w)*step(P.z,.11)*step(P.y,.115); c=mix(vec3(.012),vec3(.05,.05,.056),1.-h)*(.7+f*.6); c=mix(c,vec3(.004),ri); c+=vec3(.22,.01,.012)*smoothstep(.5,.0,h)*(1.-ri)*.6; rauh=mix(.42,.2,ri); }
        if(ar==5.){ float lu=step(.42,abs(fract(P.z*11.)-.5)*2.)*step(P.z,.06)*step(.014,P.y)*step(P.y,.044); c=vec3(.02)*(.7+f*.6); c=mix(c,vec3(.34,.03,.03),lu); rauh=mix(.55,.1,lu); }
        if(ar==6.){ c=vec3(.05); rauh=.6; }
        if(ar==7.||ar==8.){ c=vec3(.02,.02,.022)*(.8+f*.5); float st=abs(sin(atan(P.x,P.z)*3.)); c*=1.-.5*smoothstep(.05,.0,st)*step(ar,7.5); rauh=.7; }
        if(ar==9.||ar==10.){ float ge=.5+.5*sin((P.x+P.y)*900.)*sin((P.x-P.y)*900.); c=vec3(.02,.02,.022)*(.65+ge*.7); rauh=.5; if(ar==9.){ float zz=smoothstep(.0035,.002,abs(P.y-1.005-.16*(P.x+.075))); c=mix(c,vec3(.32),zz*.7); } }
        // kleines Logo auf Brust und Kappe
        { vec2 l=ar==7.?vec2(P.x,P.y-1.803)*vec2(1.,1.):vec2(P.x-.098,P.y-1.357); l/=ar==7.?.021:.024; float lo=0.; if((ar==0.||ar==7.)&&P.z>.02&&abs(l.x)<1.1&&abs(l.y)<.8){ float un=-.42+.62*pow(max(0.,(l.x+.72)*.62),1.55)+.42*smoothstep(-.62,-1.,l.x), ob=-.12+.72*pow(max(0.,(l.x+.72)*.56),2.2)+.3*smoothstep(-.6,-.95,l.x); ob=mix(ob,un,smoothstep(-.3,1.,l.x)); lo=step(un,l.y)*step(l.y,ob+.02)*step(-.98,l.x)*step(l.x,1.); } c=mix(c,vec3(.5,.5,.52),lo); }
        if(!gl_FrontFacing) c*=.3; diffuseColor.rgb=c;`,
        form,
        `{ vec3 w=vR*vec3(620.,430.,620.); float a=n31(w*.6)*.05+fbm(vec3(vR.x*15.,vR.y*21.,vR.z*15.)+2.*fbm(vR*8.))*2.2; normal=normalize(normal+vec3(dFdx(a),dFdy(a),0.)*-2.6); }`,
      ),
    );
    const mu = G.mund,
      ey = G.eyeL;
    an(
      "kopf",
      stoff(
        { roughness: 0.6 },
        this.u,
        `vec2 e=vec2(abs(P.x)-${glsl(ey.x)},P.y-${glsl(ey.y)}); float vo=step(.05,P.z); vec2 sl=vec2(max(abs(P.x)-.034,0.),P.y-${glsl(ey.y + 0.001)}-.03*P.x*P.x*20.); float sd=length(sl/vec2(.021,.0145)); float au=smoothstep(1.06,.96,sd)*vo; vec2 mu=vec2(P.x,P.y-${glsl(mu.y - 0.002)}); float ml=smoothstep(1.05,.85,length(mu/vec2(.021,.0085)))*vo; float ha=au;
        float rn=smoothstep(.2,.02,abs(sd-1.12))*vo;
        float rib=.5+.5*sin(atan(P.x,P.z-.02)*170.); vec3 st=vec3(.026,.026,.029)*(.6+.55*rib)*(.7+fbm(P*30.)*.7); st*=1.-rn*.6;
        float v=fbm(P*40.); vec3 ht=vec3(.33,.19,.13)*(.7+v*.4)*.75;
        st*=1.-ml*.85; diffuseColor.rgb=mix(st,ht,ha); rauh=mix(.92,.5,ha);`,
        "",
        `{ float q=sin(atan(vR.x,vR.z-.02)*170.); normal=normalize(normal+vec3(dFdx(q),dFdy(q),0.)*-.12); }`,
      ),
    );
    an(
      "augen",
      stoff(
        { roughness: 0.08, clearcoat: 1 },
        this.u,
        `vec2 e=vec2(abs(P.x)-${glsl(ey.x)},P.y-${glsl(ey.y)}); float r=length(e); vec3 c=mix(vec3(.05,.025,.015),vec3(.5,.46,.43),smoothstep(.0056,.0063,r)); c*=smoothstep(.0019,.0026,r)*.95+.05; diffuseColor.rgb=c;`,
        "",
        "",
        `{ vec2 e=vec2(abs(vR.x)-${glsl(ey.x)},vR.y-${glsl(ey.y)}); outgoingLight+=vec3(4.2,.3,.02)*uAuge*(smoothstep(.0085,.002,length(e))+.12); }`,
      ),
    );
    const haut = stoff({ roughness: 0.52 }, this.u, `float v=fbm(P*45.); diffuseColor.rgb=vec3(.36,.2,.135)*(.72+v*.5);`);
    for (const n of ["handZiehen", "handL", "handR", "faustL", "faustR"]) this.haende[n] = an(n, haut);
    // Joint
    const pa = new THREE.CylinderGeometry(0.0044, 0.003, JLANG, 20, 24, false);
    pa.rotateX(Math.PI / 2);
    const jm = new THREE.MeshStandardMaterial({ roughness: 0.85 });
    jm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uJ);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vR; uniform float uLang;").replace("#include <begin_vertex>", `#include <begin_vertex>\nvR=position; transformed.xy*=1.+.12*sin(position.z*260.+position.x*300.)*step(position.z,.03);`);
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vR; uniform float uGlut; ${NOISE}`)
        .replace("#include <color_fragment>", `#include <color_fragment>\nfloat z=vR.z+${glsl(JLANG / 2)}; float n=n31(vR*900.), n2=n31(vR*420.); float r=${glsl(JLANG - 0.009)}+(n2-.5)*.004; diffuseColor.rgb=vec3(.72,.66,.56)*(.8+n*.25); if(z<.02) diffuseColor.rgb=vec3(.55,.38,.2); diffuseColor.rgb*=1.-.8*smoothstep(r-.006,r,z); float gl=smoothstep(r-.001,r+.002,z); if(z>r) diffuseColor.rgb=mix(vec3(.05),vec3(.32),n);`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gl*mix(vec3(1.2,.08,.012),vec3(5.5,1.1,.14),uGlut*n2)*(.12+uGlut*1.5)*smoothstep(.12,.8,n*.6+n2*.5);`);
    };
    const j = new THREE.Mesh(pa, jm);
    j.position.z = JLANG / 2;
    this.joint.add(j);
    this.licht.position.set(0, 0.004, JLANG + 0.008);
    if (lampe) this.joint.add(this.licht);
    this.root.add(this.joint);
    this.innen.visible = false;
    this.bones[2].add(this.innen);
    this.rippen();
  }
  /** Brustkorb für den Röntgenblick, sitzt im Brustknochen */
  private rippen() {
    const m = new THREE.ShaderMaterial({
        uniforms: { uRoe: this.z.uRoe },
        vertexShader: "varying vec3 n,p; void main(){ n=normalMatrix*normal; vec4 q=modelViewMatrix*vec4(position,1.); p=q.xyz; gl_Position=projectionMatrix*q; }",
        fragmentShader: "varying vec3 n,p; uniform float uRoe; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(p))),.7); gl_FragColor=vec4(vec3(.62,.8,.92)*(f*.85+.16)*uRoe,1.); }",
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
      an = (pts: V[], r: number, n = 40) => this.innen.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 8), m)),
      c = G.chest;
    for (let i = 0; i < 10; i++) {
      const y = 1.475 - i * 0.031 - c.y,
        a = 0.075 + 0.058 * Math.sqrt(klemm(i / 5)) - (i > 7 ? (i - 7) * 0.008 : 0),
        d = 0.068 + 0.03 * Math.sqrt(klemm(i / 5));
      for (const m1 of [-1, 1]) {
        const p: V[] = [],
          bis = i < 7 ? 1 : 1 - (i - 6) * 0.13;
        for (let k = 0; k <= 14; k++) {
          const w = (k / 14) * bis * Math.PI * 0.95 + 0.06;
          p.push(new V3(m1 * Math.sin(w) * a, y - 0.05 * Math.sin((w / Math.PI) * 1.9) + (k / 14 > 0.75 ? (k / 14 - 0.75) * 0.08 : 0), 0.03 - c.z - Math.cos(w) * d));
        }
        an(p, 0.0046);
      }
    }
    for (let i = 0; i < 18; i++) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.017, 14), m);
      w.position.set(0, 1.55 - i * 0.0225 - c.y, -0.045 - c.z);
      this.innen.add(w);
    }
    an([new V3(0, 1.46 - c.y, 0.125 - c.z), new V3(0, 1.4 - c.y, 0.132 - c.z), new V3(0, 1.32 - c.y, 0.135 - c.z)], 0.011, 16);
    // Geldbündel in der Umhängetasche
    for (let i = 0; i < 5; i++) {
      const q = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.02, 0.022, 1, 1, 1), m);
      q.position.set(-0.075 + (i % 2) * 0.008, 0.915 + i * 0.027 - c.y, 0.215 - c.z);
      q.rotation.z = -0.16 + (i % 3) * 0.05;
      this.innen.add(q);
    }
    for (const s of [-1, 1]) an([new V3(s * 0.015, 1.47 - c.y, 0.115 - c.z), new V3(s * 0.08, 1.485 - c.y, 0.09 - c.z), new V3(s * 0.17, 1.495 - c.y, 0.02 - c.z)], 0.0065, 20);
  }
  haltung(h: Haltung) {
    const { t } = h,
      s = h.saat ?? 0,
      z = (this.stand = zugstand(t, h.zuege ?? [])),
      ruhe = Math.sin(t * 2.1 + s) * 0.5 + 0.5,
      luft = Math.max(z.luft, ruhe * 0.45 * (1 - z.luft)) - z.aus * 0.25;
    let p: Pose = newPose();
    const n = h.neig ?? 0;
    p.p.set(wackel(t * 0.5, s) * 0.012, G.hip.y - 0.005, G.hip.z);
    p.q.hip.copy(eul(0, wackel(t * 0.4, s + 1) * 0.05, wackel(t * 0.45, s + 2) * 0.02));
    p.q.spine.copy(eul(0.03 + n * 0.4 - luft * 0.03, wackel(t * 0.4, s + 1) * 0.07, wackel(t * 0.5, s + 3) * 0.02));
    p.q.chest.copy(eul(0.06 + n - luft * 0.07, wackel(t * 0.45, s + 4) * 0.08, wackel(t * 0.5, s + 5) * 0.02));
    p.q.clavL.copy(p.q.chest);
    p.q.clavR.copy(p.q.chest);
    p.q.footL.copy(eul(0, 0.12, 0));
    p.q.footR.copy(eul(0, -0.12, 0));
    p.d.armL.set(0.2, -1, -0.04).normalize();
    p.d.foreL.set(0.06, -1, 0.3).normalize();
    p.d.tipL.set(0, -1, 0.25).normalize();
    p.d.armR.set(-0.2, -1, -0.06).normalize();
    p.d.foreR.set(-0.03, -0.75, 0.6).normalize();
    p.d.tipR.set(0, -0.8, 0.6).normalize();
    p.d.legL.set(0.07, -1, 0.03).normalize();
    p.d.shinL.set(0.06, -1, -0.03).normalize();
    p.d.legR.set(-0.09, -1, 0.06).normalize();
    p.d.shinR.set(-0.06, -1, -0.07).normalize();
    if (h.gang !== undefined) {
      const w = h.gang * Math.PI * 2,
        r = (x: number, a: number) => new V3(x, -Math.cos(a), Math.sin(a)).normalize();
      p.p.x += Math.cos(w) * 0.018;
      p.q.hip.multiply(eul(0.03, -0.12 * Math.sin(w), 0.04 * Math.cos(w)));
      p.q.spine.multiply(eul(0.03, 0.03 * Math.sin(w), -0.02 * Math.cos(w)));
      p.q.chest.multiply(eul(0.02, 0.13 * Math.sin(w), -0.03 * Math.cos(w)));
      p.q.clavL.copy(p.q.chest);
      p.q.clavR.copy(p.q.chest);
      for (const [q, x] of [["L", 1], ["R", -1]] as const) {
        const f = w + (x > 0 ? 0 : Math.PI),
          vor = Math.sin(f),
          knie = 0.1 + 0.95 * Math.pow(Math.max(0, Math.cos(f + 0.35)), 1.4),
          huefte = 0.07 + 0.42 * vor,
          arm = -0.05 - 0.38 * vor;
        p.d[`leg${q}`].copy(r(x * 0.035, huefte));
        p.d[`shin${q}`].copy(r(x * 0.02, huefte - knie));
        p.q[`foot${q}`].copy(eul(0.75 * Math.pow(Math.max(0, Math.sin(f - 2.2 - Math.PI / 2 + 1.1)), 2) - 0.28 * Math.pow(Math.max(0, vor), 3), x * 0.1, 0));
        p.d[`arm${q}`].copy(r(x * 0.2, arm));
        p.d[`fore${q}`].copy(r(x * 0.06, arm + 0.38 - 0.18 * vor));
        p.d[`tip${q}`].copy(r(0, arm + 0.45 - 0.18 * vor));
      }
    }
    let gang = 0;
    if (h.clip) {
      p = mix(p, this.mo.sample(h.clip[0], h.clip[1]), h.clip[2]);
      p.p.x = 0;
      p.p.z = G.hip.z;
      const f = new V3(0, 0, 1).applyQuaternion(p.q.hip);
      gang = Math.atan2(f.x, f.z);
    }
    const nick = (h.kopf?.[0] ?? 0) + 0.08 + n * 0.5 + z.hand * 0.06 - z.luft * 0.1 - z.aus * 0.2 + wackel(t * 0.8, s + 6) * 0.03,
      gier = (h.kopf?.[1] ?? 0) + wackel(t * 0.6, s + 7) * 0.06;
    const basisQ = eul(0, gang, 0);
    p.q.head.copy(basisQ.clone().multiply(eul(nick, gier, wackel(t * 0.5, s + 8) * 0.03)));
    p.q.neck.copy(p.q.chest.clone().slerp(p.q.head, 0.5));
    this.jaw = 0.05 + z.aus * 0.2 + z.hand * 0.05;
    const reach: NonNullable<Parameters<Skelett["apply"]>[1]>["reach"] = {},
      hand: NonNullable<Parameters<Skelett["apply"]>[1]>["hand"] = {};
    this.root.position.copy(h.ort ?? new V3());
    this.root.rotation.set(0, (h.dreh ?? 0) - gang, 0);
    const jv = h.joint ?? !!h.zuege;
    if (h.links) reach.L = { at: h.links.ort, w: h.links.w, pole: new V3(0.7, -1, -0.1) };
    if (h.rechts) reach.R = { at: h.rechts.ort, w: h.rechts.w, pole: new V3(-0.7, -1, -0.1) };
    if (jv) {
      // erst ohne Hand rechnen, dann den Mund als Ziel nehmen
      this.apply(p, { ground: false });
      const inv = this.root.matrixWorld.clone().invert(),
        mund = this.at("head", G.mund.clone().sub(G.head)).applyMatrix4(inv),
        kq = p.q.head,
        q = kq.clone().multiply(QMUND),
        jd = JOINT.clone().applyQuaternion(kq),
        versatz = G.griff.clone().sub(G.handR),
        oben = mund.clone().addScaledVector(jd, 0.03).sub(versatz.clone().applyQuaternion(q)),
        k = z.hand,
        unten = new V3(-0.25, 1.17, 0.3).add(new V3(wackel(t * 0.7, s + 9) * 0.02, wackel(t * 0.6, s + 11) * 0.02, 0)),
        ziel = unten.lerp(oben, k);
      ziel.z += Math.sin(k * Math.PI) * 0.08;
      ziel.x -= Math.sin(k * Math.PI) * 0.05;
      reach.R = { at: ziel, w: 1, pole: new V3(-0.75, -1, -0.15) };
      hand.R = { q: q.clone().slerp(eul(0.5, 0.25, 0.1).multiply(QMUND), 1 - k), w: 1 };
    }
    this.apply(p, { reach, hand, ground: !h.clip, thumb: 0.2 });
    // Joint folgt starr der Hand
    this.joint.visible = jv && this.z.uAuf.value > 0.5 && this.z.uRoe.value < 0.5;
    const hb = this.bones[M.knochen.indexOf("handR")],
      lokal = JOINT.clone().applyQuaternion(QMUND.clone().invert()),
      wq = hb.getWorldQuaternion(new Q4()).premultiply(this.root.getWorldQuaternion(new Q4()).invert());
    this.joint.quaternion.copy(wq).multiply(new Q4().setFromUnitVectors(new V3(0, 0, 1), lokal));
    this.joint.position
      .copy(this.root.worldToLocal(this.at("handR", G.griff.clone().sub(G.handR))))
      .addScaledVector(lokal.clone().applyQuaternion(wq), -0.033);
    this.joint.updateMatrixWorld(true);
    this.uJ.uGlut.value = z.glut;
    this.licht.intensity = jv ? (0.004 + z.glut * 0.05) * (1 - this.z.uSil.value) : 0;
    const sicht = jv ? "handZiehen" : h.faust ? "faustR" : "handR";
    for (const [n2, m] of Object.entries(this.haende)) m.visible = n2 === sicht || n2 === (h.faust ? "faustL" : "handL");
    this.u.uAtem.value = luft;
    this.u.uZeit.value = t;
    this.u.uSchwung.value.set(Math.sin(t * 5.1 + s) * 0.012 + wackel(t * 2, s) * 0.012, Math.sin(t * 4.3) * 0.012);
    const roe = this.z.uRoe.value;
    this.innen.visible = roe > 0.02;
    for (const m of this.stoffe) {
      m.transparent = roe > 0.02;
      m.depthWrite = roe < 0.5;
    }
    this.root.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) o.castShadow = roe < 0.5;
    });
  }
  wind(k: number) {
    this.u.uWind.value = k;
  }
  augen(k: number) {
    this.u.uAuge.value = k;
  }
  mund(vor = 0.02) {
    return this.at("head", G.mund.clone().sub(G.head).add(new V3(0, -0.004, vor)));
  }
  blickrichtung() {
    return new V3(0, -0.1, 1).applyQuaternion(this.bones[M.knochen.indexOf("head")].getWorldQuaternion(new Q4()));
  }
  glutort() {
    return this.joint.localToWorld(new V3(0, 0.003, JLANG));
  }
}
