/** Echte Gegenstände (Fotos) als bewegte Flächen im Raum: Planet, Glasherz, Rose, Blütenblätter, Seidentuch. 1 Einheit = 100 Bildpunkte */
import * as THREE from "three";
import { staticFile } from "remotion";
import { klemm, weich, zuf } from "../atemweg/physik";

const raus = (x: number) => 1 - Math.pow(1 - klemm(x), 3), feder = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-x * 9) * Math.cos(x * 17)), BL = 46;
const LICHT = "varying vec2 q; varying vec3 n; uniform sampler2D t; uniform float hell,deck; void main(){ vec4 c=texture2D(t,q); vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.); float d=.32+.8*max(0.,dot(N,normalize(vec3(-.45,.5,.75))))+.5*pow(max(0.,dot(N,normalize(vec3(-.2,.35,.92)))),22.); gl_FragColor=vec4(c.rgb*c.rgb*(1.6-.6*c.rgb)*d*hell,c.a*deck); }";
export class Dinge {
  s = new THREE.Scene(); k = new THREE.PerspectiveCamera(30, 9 / 16, 1, 90); private o: Record<string, THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>> = {}; private blatt: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  constructor() { this.k.position.z = 9.6 / Math.tan(Math.PI / 12); }
  async lade() {
    const tex = async (n: string) => { const i = new Image(); i.src = staticFile(`planet/d/${n}.png`); await i.decode(); const t = new THREE.Texture(i); t.anisotropy = 8; t.needsUpdate = true; return [t, i.width / i.height] as const; };
    const mat = (t: THREE.Texture, v = "") => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: t }, hell: { value: 1 }, deck: { value: 1 }, z: { value: 0 } }, vertexShader: `varying vec2 q; varying vec3 n; uniform float z; void main(){ q=uv; vec3 p=position,m=normal; ${v} n=normalize(mat3(modelMatrix)*m); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`, fragmentShader: LICHT });
    for (const [n, b] of [["planet", 1], ["herz", 1], ["rose", 1], ["tuch", 1]] as const) {
      const [t, v] = await tex(n);
      // das Tuch weht: Wellen laufen durch die Fläche, die Normalen geben Glanz und Schatten
      const welle = n === "tuch" ? "float a=p.x*5.5-z*7.+p.y*2.,c=p.y*7.+z*5.+p.x*3.; p.z+=.13*sin(a)+.07*sin(c); p.y+=.05*sin(p.x*4.-z*5.); m=normalize(vec3(-.13*5.5*cos(a)-.21*cos(c),-.26*cos(a)-.49*cos(c),1.));" : "";
      const o = new THREE.Mesh(new THREE.PlaneGeometry(v * b, b, n === "tuch" ? 60 : 1, n === "tuch" ? 40 : 1), mat(t, welle)); o.visible = false; o.frustumCulled = false; this.o[n] = o; this.s.add(o);
    }
    for (let i = 0; i < BL; i++) { const [t, v] = await tex(`blatt${i % 12}`); const g = new THREE.PlaneGeometry(v, 1, 8, 8), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setZ(j, 0.35 * (p.getX(j) ** 2 + 0.7 * p.getY(j) ** 2)); g.computeVertexNormals(); const o = new THREE.Mesh(g, mat(t)); o.visible = false; o.frustumCulled = false; this.blatt.push(o); this.s.add(o); }
  }
  /** liefert, ob in dieser Ebene (vor oder hinter den Personen) etwas zu sehen ist */
  setz(t: number, vorn: boolean) {
    let da = false; const O = this.o, zeig = (n: string, an: boolean) => { O[n].visible = an; if (an) da = true; return an; }, W = (m: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>, hell: number, deck: number) => { m.material.uniforms.hell.value = hell; m.material.uniforms.deck.value = deck; };
    // „andern Planeten“: steigt hinter den beiden auf und kommt näher
    if (zeig("planet", !vorn && t > 4.7 && t < 7.86)) { const x = t - 4.7, e = raus(x / 0.9), p = O.planet; p.position.set(0.7 - 0.22 * x, 4.6 - 7 * (1 - e) + 0.12 * x, 0); p.scale.setScalar(13.5 + 1.0 * x); p.rotation.set(0, 0, 0.05 - 0.035 * x); W(p, 1.25, weich(x, 0, 0.25) * weich(7.86 - t, 0, 0.3)); }
    // „spielt mit mein Herz“: wird hin und her geworfen, schlägt im Takt; bei „Leben“ weg
    if (zeig("herz", vorn && t > 9.42 && t < 11.1)) { const x = t - 9.42, h = O.herz, w = x * 4.23, pul = Math.exp(-((x * 1.345 * 2) % 1) * 5), weg = weich(t, 10.86, 11.1); h.position.set(2.5 * Math.sin(w) * weich(x, 0, 0.3), 3.6 + 1.5 * Math.abs(Math.cos(w)) - 8 * (1 - feder(x)) - 5 * weg * weg, 0); h.scale.setScalar(4.3 * (1 + 0.09 * pul)); h.rotation.set(0.12 * Math.cos(w), 0.55 * Math.cos(w), -0.22 * Math.cos(w)); W(h, 1.35 + 0.5 * pul, 1 - weg); }
    // „keine Blumen“: die Rose steht da und zerfällt in ihre Blätter
    const z = t - 21.2; if (zeig("rose", vorn && t > 20.2 && t < 21.55)) { const x = t - 20.2, r = O.rose, e = feder(x * 0.8), q = Math.max(0, z); r.position.set(-0.2, -5.2 - 9 * (1 - e) - 9 * q * q, 0); r.scale.setScalar(10.5); r.rotation.set(0, 0.3 * Math.sin(x * 2.2) - 0.2, 0.05 * Math.sin(x * 3)); W(r, 1.35, 1 - weich(q, 0.05, 0.3)); }
    this.blatt.forEach((b, i) => {
      const nah = i % 3 === 0, zwei = i >= 30, a = zwei ? t - 26.42 - 0.9 * zuf(i + 40) : z - 0.12 * zuf(i + 40); b.visible = a > 0 && a < 2.5 && nah === vorn; if (!b.visible) return; da = true;
      const w = 1 - Math.exp(-3.4 * a), r = zuf(i + 1) * 6.28, d = 2 + 5.5 * zuf(i + 2);
      if (zwei) b.position.set((zuf(i) - 0.5) * 11 + 0.7 * Math.sin(a * 2.6 + i), 10.8 - 7.5 * a, nah ? 6 : -3); else b.position.set(-0.2 + Math.cos(r) * d * w + 0.6 * Math.sin(a * 3 + i), -1.6 + (Math.sin(r) * d + 3.5) * w - 1.4 * a - 1.9 * a * a, (nah ? 9 : -3) * w);
      b.scale.setScalar((nah ? 1.5 : 1.25) * (0.75 + 0.5 * zuf(i + 3)) * klemm(a * 9)); b.rotation.set(Math.sin(a * (2 + 2 * zuf(i + 4)) + i) * 1.1, Math.sin(a * (2.4 + 2 * zuf(i + 5)) + i * 2) * 1.1, i + a * 3 * (zuf(i + 6) - 0.5)); W(b, 1.3, weich(2.5 - a, 0, 0.4));
    });
    // „Seidentuch“: weht erst hinter ihnen, dann schnell vorne durchs Bild in den nächsten Schnitt
    const x = t - 22.3, v = t - 23.14; if (zeig("tuch", vorn ? v > 0 && v < 0.62 : x > 0 && x < 1.24)) { const s = O.tuch; s.material.uniforms.z.value = t; if (vorn) { s.scale.setScalar(17); s.position.set(-22 + 72 * v, -1 + 3 * v, 2); s.rotation.set(0.1, 0.25, 0.35 - 0.4 * v); W(s, 1.25, 1); } else { s.scale.setScalar(8.4); s.position.set(-9.5 * (1 - raus(x / 0.7)) + 0.6 * x, 3.5 + 0.5 * Math.sin(x * 3), 0); s.rotation.set(0.15 * Math.sin(x * 4), 0.35 * Math.sin(x * 3), -0.12 + 0.12 * Math.sin(x * 3.4)); W(s, 1.35, weich(x, 0, 0.12) * weich(1.24 - x, 0, 0.12)); } }
    return da;
  }
}
