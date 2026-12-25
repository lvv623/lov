/** grüner Laserpointer aus der Hand: springender, zitternder Punkt auf der Kleidung und ein feiner Strahl im Rauch */
import * as THREE from "three";
import { NOISE } from "../kinshasa/figur";
import { klemm, wackel, weich, zuf } from "../atemweg/physik";
import { ort } from "./film";
/** an: Beginn, Ende; dazwischen auf den Beat kurz aus */
const AN: [number, number][] = [[5.4, 5.95], [6.0, 6.55], [9.72, 10.12], [10.5, 11.1], [11.16, 11.35], [12.85, 13.15], [13.2, 13.48], [14.4, 14.76], [17.3, 17.7], [19.9, 20.38], [20.42, 20.68], [20.92, 21.28], [21.36, 22.05], [22.24, 22.62]];
const N = 7;
// Haltepunkte der Hand: unregelmäßige Abstände, kurze schnelle Wege, manchmal kaum Bewegung
const HALT: { t: number; x: number; y: number; d: number }[] = [];
for (let t = 4, i = 0, x = 0.5, y = 0.55; t < 24; i++) {
  const weit = zuf(i * 5.3) > 0.35;
  x = klemm(weit ? 0.33 + zuf(i * 3.7 + 1) * 0.33 : x + (zuf(i + 60) - 0.5) * 0.07, 0.33, 0.66);
  y = klemm(weit ? 0.44 + zuf(i * 2.9 + 8) * 0.26 : y + (zuf(i + 90) - 0.5) * 0.05, 0.44, 0.7);
  HALT.push({ t, x, y, d: 0.07 + zuf(i + 30) * 0.13 });
  t += 0.1 + zuf(i * 7.1 + 2) * 0.3;
}
/** Ort im Filmbild (0–1, von oben links) */
const punkt = (t: number) => {
  const i = Math.max(1, HALT.findLastIndex((h) => h.t <= t)), a = HALT[i - 1], b = HALT[i], k = (t - b.t) / b.d;
  // Handbewegung: schnell los, leicht über das Ziel hinaus, zurück
  const e = k >= 1 ? 1 + 0.09 * Math.exp(-(k - 1) * 2.2) * Math.sin((k - 1) * 5) : weich(k, 0, 1);
  // Nahaufnahme am Gesicht: nur der obere Brustbereich ist im Bild
  const nah = t > 10.17 && t < 11.37, yy = (y: number) => nah ? 0.405 + (y - 0.44) * 0.32 : y;
  return { x: a.x + (b.x - a.x) * e + wackel(t * 9, 3) * 0.0035 + wackel(t * 23, 7) * 0.0012 + wackel(t * 1.7, 11) * 0.012, y: yy(a.y + (b.y - a.y) * e) + wackel(t * 8.3, 5) * 0.002 + wackel(t * 21, 9) * 0.0008 + wackel(t * 1.5, 13) * 0.008 };
};

export class Laser {
  gruppe = new THREE.Group();
  punkte = { value: Array.from({ length: N }, () => new THREE.Vector2(-9, -9)) };
  /** Helligkeit */
  kraft = { value: 0 };
  private strahl: THREE.Mesh;
  private u = { zeit: { value: 0 }, kraft: this.kraft, von: { value: new THREE.Vector3() }, seh: { value: new THREE.Vector2(1080, 1920) } };
  private ziel: THREE.InstancedBufferAttribute;
  constructor(tiefe: Record<string, THREE.IUniform>) {
    const g = new THREE.InstancedBufferGeometry();
    const p: number[] = [], ix: number[] = [], M = 40;
    for (let i = 0; i <= M; i++) p.push(i / M, -1, 0, i / M, 1, 0);
    for (let i = 0; i < M; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    this.ziel = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    g.setAttribute("ziel", this.ziel);
    g.instanceCount = N;
    this.strahl = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...this.u, ...tiefe }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 ziel; uniform vec3 von; uniform vec2 seh; varying float l,q; varying vec3 P;
        void main(){ l=position.x; q=position.y; vec3 w=mix(von,ziel,l); vec4 a=projectionMatrix*modelViewMatrix*vec4(w,1.), b=projectionMatrix*modelViewMatrix*vec4(ziel,1.), c=projectionMatrix*modelViewMatrix*vec4(mix(von,ziel,.35),1.);
          vec2 d=normalize((b.xy/b.w-c.xy/c.w)*seh); P=(modelMatrix*vec4(w,1.)).xyz; a.xy+=vec2(-d.y,d.x)*q*13./seh*2.*a.w; gl_Position=a; }`,
      fragmentShader: `uniform float zeit,kraft; varying float l,q; varying vec3 P; ${NOISE}
        void main(){ float r=abs(q)*13.; float kern=exp(-r*r*.75)*.8+exp(-r*.55)*.07;
          // sichtbar nur dort, wo Rauch und Staub das Licht streuen
          float n=fbm(P*3.2+vec3(zeit*.22,-zeit*.12,zeit*.08)), s=smoothstep(.36,.68,n), staub=step(.985,h31(vec3(floor(l*420.),floor(zeit*14.),2.)))*.8;
          float rand=smoothstep(0.,.06,l)*mix(.55,1.,l);
          gl_FragColor=vec4(vec3(.05,1.,.16)*kern*(.035+s*.62+staub*s)*rand*kraft/${N}.*2.4,1.); }`,
    }));
    this.strahl.frustumCulled = false;
    this.strahl.renderOrder = 10;
    this.gruppe.add(this.strahl);
  }
  setze(t: number) {
    let k = 0;
    for (const [a, b] of AN) k = Math.max(k, weich(t, a, a + 0.025) * (1 - weich(t, b - 0.03, b)));
    // winzige Aussetzer und das Flimmern einer Laserdiode
    k *= zuf(Math.floor(t * 60) * 1.7) > 0.04 ? 0.9 + 0.1 * zuf(Math.floor(t * 60)) : 0.45;
    this.gruppe.visible = k > 0.01;
    this.kraft.value = k;
    this.u.zeit.value = t;
    // Hand außerhalb des Bildes, rechts unten neben der Kamera
    this.u.von.value.set(1.05 + wackel(t * 1.4, 21) * 0.03, 0.92 + wackel(t * 1.7, 23) * 0.03, 1.35);
    for (let i = 0; i < N; i++) {
      const p = punkt(t - (i / N) * (1 / 70)), w = ort(p.x, p.y, 0.075);
      this.punkte.value[i].set(p.x, 1 - p.y);
      this.ziel.setXYZ(i, w.x, w.y, w.z);
    }
    this.ziel.needsUpdate = true;
  }
}
