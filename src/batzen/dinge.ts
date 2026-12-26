/** Gegenstände zum Text: Chromherz, Münzen, Scheine; eigene kleine 3D-Szene mit durchsichtigem Grund (1 Einheit = 100 Bildpunkte) */
import * as THREE from "three";
import { klemm, weich, zuf } from "../atemweg/physik";

export class Dinge {
  s = new THREE.Scene(); k = new THREE.PerspectiveCamera(30, 16 / 9, 1, 90); private herz = new THREE.Group(); private haelfte: THREE.Mesh[] = []; private muenze; private schein; private m = new THREE.Object3D();
  constructor(r: THREE.WebGLRenderer) {
    const st = new THREE.Scene(); st.background = new THREE.Color(0.07, 0.085, 0.12);
    for (const [x, y, z, b, h, i] of [[-6, 3, 5, 1.6, 9, 12], [6, 2, 4, 1.2, 9, 16], [0, 8, 2, 9, 2, 10], [0, -7, 4, 8, 1, 2], [2, 1, 10, 3.5, 5, 4], [-3, -3, 11, 2, 4, 3]]) { const n = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i * 0.85, i * 0.95, i * 1.15), side: THREE.DoubleSide })); n.position.set(x, y, z); n.lookAt(0, 0, 0); st.add(n); }
    this.s.environment = new THREE.PMREMGenerator(r).fromScene(st, 0.02).texture; this.k.position.z = 9.6 / Math.tan(Math.PI / 12);
    const l = new THREE.DirectionalLight("#cfe0ff", 2.2); l.position.set(-4, 6, 8); this.s.add(l);
    // Herz: Umriss, an einer Zickzacklinie in zwei Hälften geteilt
    const P: [number, number][] = []; for (let i = 0; i <= 80; i++) { const a = (i / 80) * Math.PI * 2; P.push([(16 * Math.pow(Math.sin(a), 3)) / 10, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 10]); }
    const z: [number, number][] = [[0, 0.5], [-0.22, 0.15], [0.2, -0.2], [-0.16, -0.62], [0.17, -1.0], [0, -1.7]], chrom = new THREE.MeshPhysicalMaterial({ color: "#ff1c28", metalness: 0.75, roughness: 0.2, clearcoat: 1 }), bruch = new THREE.MeshStandardMaterial({ color: "#8d0b10", emissive: "#a30a12", emissiveIntensity: 0.9, roughness: 0.4 });
    for (const s of [1, -1]) { const h = P.slice(s > 0 ? 0 : 40, s > 0 ? 41 : 81), f = s > 0 ? [...h.slice(1, -1), ...[...z].reverse()] : [...h.slice(1, -1), ...z], g = new THREE.ExtrudeGeometry(new THREE.Shape(f.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.35, bevelSize: 0.16, bevelThickness: 0.3, bevelSegments: 7, curveSegments: 4 }); g.translate(0, 0, -0.17); const n = new THREE.Mesh(g, chrom), r2 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(z.map(([x, y]) => new THREE.Vector3(x + s * 0.02, y, 0.2)), false, "catmullrom", 0.05), 40, 0.05, 6), bruch); n.add(r2); this.haelfte.push(n); this.herz.add(n); }
    this.s.add(this.herz);
    const bild = (b: number, h: number, f: (c: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = b; c.height = h; const x = c.getContext("2d")!; f(x); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
    const praeg = bild(512, 512, (c) => { c.fillStyle = "#777"; c.fillRect(0, 0, 512, 512); c.strokeStyle = "#fff"; c.lineWidth = 26; c.beginPath(); c.arc(256, 256, 226, 0, 7); c.stroke(); c.fillStyle = "#fff"; c.font = "900 330px 'Sofia Sans Extra Condensed'"; c.textAlign = "center"; c.fillText("2", 256, 370); c.font = "900 60px 'Sofia Sans Extra Condensed'"; c.fillText("EURO", 256, 440); });
    const mg = new THREE.CylinderGeometry(0.5, 0.5, 0.09, 48); this.muenze = new THREE.InstancedMesh(mg, [new THREE.MeshStandardMaterial({ color: "#d9a441", metalness: 1, roughness: 0.3 }), ...[0, 1].map(() => new THREE.MeshStandardMaterial({ color: "#ffd27a", metalness: 0.8, roughness: 0.36, bumpMap: praeg, bumpScale: 4, map: praeg }))], 130);
    const sb = bild(512, 256, (c) => { c.fillStyle = "#b9c9c2"; c.fillRect(0, 0, 512, 256); c.strokeStyle = "#31564a"; c.lineWidth = 10; c.strokeRect(14, 14, 484, 228); for (let i = 0; i < 26; i++) { c.lineWidth = 1.5; c.beginPath(); c.arc(256, 128, 14 + i * 7, 0, 7); c.stroke(); } c.fillStyle = "#1d3a30"; c.font = "900 150px 'Sofia Sans Extra Condensed'"; c.textAlign = "center"; for (const [x, y] of [[80, 74], [432, 226]]) { c.font = "900 74px 'Sofia Sans Extra Condensed'"; c.fillText("100", x, y); } c.beginPath(); c.ellipse(256, 128, 58, 78, 0, 0, 7); c.fill(); c.fillStyle = "#b9c9c2"; c.font = "900 96px 'Sofia Sans Extra Condensed'"; c.fillText("100", 256, 160); });
    const sg = new THREE.PlaneGeometry(1.9, 0.95, 12, 1), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) sp.setZ(i, 0.12 * Math.sin(sp.getX(i) * 2.6)); sg.computeVertexNormals(); this.schein = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ map: sb, color: "#b4bdb4", envMapIntensity: 0.7, side: THREE.DoubleSide, roughness: 0.75 }), 100);
    for (const n of [this.muenze, this.schein]) { n.frustumCulled = false; this.s.add(n); }
  }
  /** t: Zeit im Lied; liefert, ob etwas zu sehen ist und ob es vor der Figur liegt */
  setz(t: number, vorn: boolean) {
    this.herz.visible = false; this.muenze.count = this.schein.count = 0; let da = false; const br = 3, m = this.m, leg = (n: THREE.InstancedMesh, i: number) => { m.updateMatrix(); n.setMatrixAt(i, m.matrix); };
    // Herz: pocht zweimal, reißt bei „mehr“ auseinander
    for (const [a, r, b, x, y, g, v] of [[6.6, 7.24, 7.6, 0, -5.0, 1.25, 1]]) if (t > a && t < b && vorn === !!v) {
      da = true; const k = t - a, q = t - r, an = 1 - Math.pow(1 - klemm(k / 0.22), 3), pf = 1 + 0.1 * Math.exp(-(((k * 60) % 21) / 60) * 14); this.herz.visible = true; this.herz.position.set(x, y + (q > 0 ? 0.4 * q : 0), 0); this.herz.scale.setScalar(g * an * pf); this.herz.rotation.set(0.1, -0.9 + 0.8 * an + 0.3 * k, 0);
      this.haelfte.forEach((h, i) => { const s = i ? -1 : 1, w = Math.max(0, q); h.position.set(s * (0.16 * weich(w, 0, 0.05) + 1.9 * w), -3.6 * w * w, 0.6 * w * s); h.rotation.set(0.7 * w, s * 1.6 * w, -s * (0.1 * weich(w, 0, 0.05) + 1.5 * w)); });
    }
    if (t > 5.36 && t < 6.75) { da = true; let n = 0; for (let i = 0; i < 130; i++) { if (i % 2 === (vorn ? 0 : 1)) continue; const a = t - 5.36 - 0.75 * zuf(i), z = vorn ? 3 + 9 * zuf(i + 9) : -3 - 5 * zuf(i + 9); if (a < 0) continue; m.position.set((zuf(i + 1) - 0.5) * 12 * br, 13 - 3 * a - 13 * a * a, z); m.rotation.set(a * (5 + 7 * zuf(i + 2)), zuf(i + 3) * 6, a * (3 + 6 * zuf(i + 4))); m.scale.setScalar(1.05); leg(this.muenze, n++); } this.muenze.count = n; this.muenze.instanceMatrix.needsUpdate = true; }
    if (t > 7.6 && t < 9.3) { da = true; let n = 0; for (let i = 0; i < 100; i++) { if (i % 3 === 0 !== vorn) continue; const a = t - 7.62 - 0.3 * zuf(i), w = 1 - Math.exp(-2.6 * a); if (a < 0) continue; m.position.set((zuf(i + 1) - 0.5) * 15 * br * w + 0.5 * Math.sin(a * 5 + i), -5 + (9 + 14 * zuf(i + 5)) * w - 4.5 * a * a * 0.6, vorn ? 2 + 7 * zuf(i + 9) * w : -5 * zuf(i + 9)); m.rotation.set(a * 5 + i, Math.sin(a * 4 + i) * 1.3, i + a * 2 * (zuf(i) - 0.5)); m.scale.setScalar(1); leg(this.schein, n++); } this.schein.count = n; this.schein.instanceMatrix.needsUpdate = true; }
    return da;
  }
}
