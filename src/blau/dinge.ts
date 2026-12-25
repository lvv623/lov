/** Gegenstände zum Text: klingelndes Telefon, Herz, Kalenderblätter, Luftblasen (1 Einheit = 100 gedachte Bildpunkte, Bildhöhe 19,2) */
import * as THREE from "three";
import { klemm, weich, zuf } from "../atemweg/physik";

const BL = "'Sofia Sans Extra Condensed'";
export class Dinge {
  s = new THREE.Scene(); k = new THREE.PerspectiveCamera(30, 16 / 9, 1, 90); private tel = new THREE.Group(); private schirm: THREE.MeshBasicMaterial; private schirme: THREE.Texture[]; private herz = new THREE.Group(); private haelfte: THREE.Mesh[] = []; private blatt: THREE.Mesh[] = []; private blase; private m = new THREE.Object3D();
  constructor(r: THREE.WebGLRenderer) {
    const st = new THREE.Scene(); st.background = new THREE.Color(0.03, 0.045, 0.09);
    for (const [x, y, z, b, h, i] of [[-6, 3, 5, 1.6, 9, 11], [6, 2, 4, 1.2, 9, 14], [0, 8, 2, 9, 2, 9], [2, 1, 10, 3.5, 5, 3]]) { const n = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i * 0.7, i * 0.85, i * 1.25), side: THREE.DoubleSide })); n.position.set(x, y, z); n.lookAt(0, 0, 0); st.add(n); }
    this.s.environment = new THREE.PMREMGenerator(r).fromScene(st, 0.02).texture; this.k.position.z = 9.6 / Math.tan(Math.PI / 12); const l = new THREE.DirectionalLight("#bcd0ff", 1.6); l.position.set(-4, 6, 8); this.s.add(l);
    const bild = (b: number, h: number, f: (c: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = b; c.height = h; f(c.getContext("2d")!); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
    // Telefon
    const rund = (b: number, h: number, q: number) => { const f = new THREE.Shape(); f.moveTo(-b + q, -h); f.lineTo(b - q, -h); f.quadraticCurveTo(b, -h, b, -h + q); f.lineTo(b, h - q); f.quadraticCurveTo(b, h, b - q, h); f.lineTo(-b + q, h); f.quadraticCurveTo(-b, h, -b, h - q); f.lineTo(-b, -h + q); f.quadraticCurveTo(-b, -h, -b + q, -h); return f; };
    const kg = new THREE.ExtrudeGeometry(rund(2, 4.2, 0.55), { depth: 0.25, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 5 }); kg.translate(0, 0, -0.36); this.tel.add(new THREE.Mesh(kg, new THREE.MeshStandardMaterial({ color: "#20242c", metalness: 1, roughness: 0.22 })));
    this.schirme = [0, 1].map((aus) => bild(480, 1008, (c) => { const g = c.createLinearGradient(0, 0, 0, 1008); g.addColorStop(0, aus ? "#4a0508" : "#0b1f6e"); g.addColorStop(1, aus ? "#120103" : "#02061c"); c.fillStyle = g; c.fillRect(0, 0, 480, 1008); c.textAlign = "center"; c.fillStyle = "rgba(255,255,255,.75)"; c.font = "500 34px Jost"; c.fillText(aus ? "Anruf abgelehnt" : "Eingehender Anruf", 240, 150); c.fillStyle = "#fff"; c.font = "700 76px Jost"; c.fillText("Unbekannt", 240, 240); c.fillStyle = "rgba(255,255,255,.14)"; c.beginPath(); c.arc(240, 460, 118, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.arc(240, 425, 42, 0, 7); c.fill(); c.beginPath(); c.arc(240, 545, 74, Math.PI, 0); c.fill(); for (const [x, f] of [[120, "#ff3b30"], [360, "#34c759"]] as [number, string][]) { if (aus && x > 200) continue; c.fillStyle = f; c.beginPath(); c.arc(aus ? 240 : x, 820, 62, 0, 7); c.fill(); c.save(); c.translate(aus ? 240 : x, 820); c.rotate(x < 200 ? 0 : -2.2); c.strokeStyle = "#fff"; c.lineWidth = 15; c.lineCap = "round"; c.beginPath(); c.arc(0, 26, 34, Math.PI * 1.17, Math.PI * 1.83); c.stroke(); c.restore(); } }));
    const sg = new THREE.ShapeGeometry(rund(1.9, 4.08, 0.45), 12), p = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 3.8 + 0.5, p.getY(i) / 8.16 + 0.5); this.schirm = new THREE.MeshBasicMaterial({ map: this.schirme[0], toneMapped: false }); const sm = new THREE.Mesh(sg, this.schirm); sm.position.z = 0.02; this.tel.add(sm); this.s.add(this.tel);
    // Herz in zwei Hälften
    const P: [number, number][] = []; for (let i = 0; i <= 80; i++) { const a = (i / 80) * Math.PI * 2; P.push([(16 * Math.pow(Math.sin(a), 3)) / 10, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 10]); }
    const z: [number, number][] = [[0, 0.5], [-0.22, 0.15], [0.2, -0.2], [-0.16, -0.62], [0.17, -1.0], [0, -1.7]], rot = new THREE.MeshPhysicalMaterial({ color: "#ff1c28", emissive: "#8a0510", emissiveIntensity: 0.55, metalness: 0.55, roughness: 0.24, clearcoat: 1 });
    for (const s of [1, -1]) { const h = P.slice(s > 0 ? 0 : 40, s > 0 ? 41 : 81), f = s > 0 ? [...h.slice(1, -1), ...[...z].reverse()] : [...h.slice(1, -1), ...z], g = new THREE.ExtrudeGeometry(new THREE.Shape(f.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.35, bevelSize: 0.16, bevelThickness: 0.3, bevelSegments: 7 }); g.translate(0, 0, -0.17); const n = new THREE.Mesh(g, rot); this.haelfte.push(n); this.herz.add(n); } this.s.add(this.herz);
    // Kalenderblätter
    for (let i = 0; i < 26; i++) { const g = new THREE.PlaneGeometry(2.6, 3.1, 1, 10), q = g.attributes.position; for (let j = 0; j < q.count; j++) q.setZ(j, 0.35 * Math.pow((q.getY(j) - 1.5) / 3, 2)); g.computeVertexNormals(); const t = bild(208, 248, (c) => { c.fillStyle = "#eef2f8"; c.fillRect(0, 0, 208, 248); c.fillStyle = "#d3161c"; c.fillRect(0, 0, 208, 52); c.fillStyle = "#10131a"; c.textAlign = "center"; c.font = `900 190px ${BL}`; c.fillText(String(i + 3), 104, 214); }), n = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.9 })); this.blatt.push(n); this.s.add(n); }
    const bt = bild(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 34, 64, 64, 60); g.addColorStop(0, "rgba(150,210,255,.03)"); g.addColorStop(0.75, "rgba(170,220,255,.22)"); g.addColorStop(0.95, "rgba(220,240,255,.8)"); g.addColorStop(1, "rgba(220,240,255,0)"); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); const h = c.createRadialGradient(44, 42, 0, 44, 42, 16); h.addColorStop(0, "rgba(255,255,255,1)"); h.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = h; c.fillRect(20, 20, 50, 50); });
    this.blase = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 150); this.blase.frustumCulled = false; this.s.add(this.blase);
  }
  /** wasser: Stärke der Blasen 0–1 */
  setz(t: number, vorn: boolean, wasser: number) {
    let da = false; this.tel.visible = this.herz.visible = false; this.blase.count = 0; const m = this.m;
    for (const n of this.blatt) n.visible = false;
    // Telefon klingelt bei „ruf mich an“, wird bei „nicht“ abgelehnt und fällt
    const t1 = t > 0.45 && t < 3.6, t2 = t > 16.3 && t < 18.2;
    if (vorn && (t1 || t2)) {
      da = true; const a = t1 ? t - 0.5 : t - 16.35, e = 1 - Math.pow(1 - klemm(a / 0.35), 3), kl = t1 ? weich(2.08 - t, 0, 0.1) : weich(16.82 - t, 0, 0.05), v = kl * (Math.sin(a * 9.4) > -0.2 ? 1 : 0.1), weg = Math.max(0, t1 ? t - 2.62 : t - 16.95); this.tel.visible = true; this.schirm.map = this.schirme[t2 && t > 16.82 ? 1 : 0];
      this.tel.position.set((t1 ? 11.2 : -10.6) + 0.09 * v * Math.sin(t * 190), -0.6 + 0.25 * Math.sin(a * 1.8) - 12 * (1 - e) + (t1 ? 0 : 3 * weg) - 26 * weg * weg, 1); this.tel.rotation.set(-0.12 - weg * 1.2, (t1 ? -0.42 : 0.42) + 0.12 * Math.sin(a * 1.3), (t1 ? -0.1 : 0.12) + 0.035 * v * Math.sin(t * 170) + weg * (t1 ? -1 : 1.4)); this.tel.scale.setScalar(1.12);
    }
    // Herz: schlägt auf den Takt, später reißt es
    for (const [a, r, b, x, y, g] of [[13.9, 99, 15.09, -10.6, -0.8, 2.3], [32.8, 33.2, 34.2, 10.4, -1.6, 2.3]]) if (vorn && t > a && t < b) {
      da = true; const k = t - a, q = Math.max(0, t - r), an = 1 - Math.pow(1 - klemm(k / 0.2), 3), pf = 1 + 0.15 * Math.exp(-((k + 0.01) % 0.333) * 14); this.herz.visible = true; this.herz.position.set(x, y, 0); this.herz.scale.setScalar(g * an * (q ? 1 : pf) * weich(b - t, 0, 0.1)); this.herz.rotation.set(0.1, -0.8 + 0.7 * an + 0.35 * k, 0);
      this.haelfte.forEach((h, i) => { const s = i ? -1 : 1; h.position.set(s * (0.13 * weich(q, 0, 0.05) + 1.3 * q), -2.6 * q * q, 0.5 * q * s); h.rotation.set(0.6 * q, s * 1.3 * q, -s * (0.1 * weich(q, 0, 0.05) + 1.2 * q)); });
    }
    if (t > 9.95 && t < 11.2) { this.blatt.forEach((n, i) => { const a = t - 10 - 0.022 * i; if (a < 0 || (i % 3 === 0) !== vorn) return; da = true; n.visible = true; const s = zuf(i) > 0.5 ? 1 : -1; n.position.set(s * (2 + 6 * zuf(i + 3)) + s * a * (9 + 9 * zuf(i + 1)), 4 - 3 * zuf(i + 5) + a * 5 - 13 * a * a, vorn ? 3 : -3); n.rotation.set(a * (4 + 4 * zuf(i + 7)), a * 5 * s, a * 3 * (zuf(i + 8) - 0.5)); }); }
    if (wasser > 0.01) { da = true; const n = 75; for (let i = 0; i < n; i++) { const j = i + (vorn ? 300 : 0), v = 2.2 + 4.5 * zuf(j + 2), y = ((zuf(j) * 26 + t * v) % 26) - 13, g = (vorn ? 0.16 + 0.75 * Math.pow(zuf(j + 4), 5) : 0.1 + 0.4 * Math.pow(zuf(j + 4), 3)) * wasser; m.position.set((zuf(j + 1) - 0.5) * 38 + 0.35 * Math.sin(t * 3 + i), y, vorn ? 3 : -2); m.rotation.set(0, 0, 0); m.scale.set(g * (1 + 0.08 * Math.sin(t * 9 + i)), g, g); m.updateMatrix(); this.blase.setMatrixAt(i, m.matrix); } this.blase.count = n; this.blase.instanceMatrix.needsUpdate = true; }
    return da;
  }
}
