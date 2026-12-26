/** Gegenstände zum Text: Polaroids, Führerschein, Schilder, Stecknadel, Fragezeichen, Blüten, Laub, Schnee; eigene kleine 3D-Szene mit durchsichtigem Grund (1 Einheit = 100 Bildpunkte) */
import * as THREE from "three";
import { klemm, weich, zuf } from "../atemweg/physik";

const raus = (x: number) => 1 - Math.pow(1 - klemm(x), 3), feder = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-9 * x) * Math.cos(15 * x));
const FONT = "'Sofia Sans Extra Condensed'";
type Ctx = CanvasRenderingContext2D;
export class Dinge {
  s = new THREE.Scene(); k = new THREE.PerspectiveCamera(30, 16 / 9, 1, 90); private m = new THREE.Object3D(); private polaroid: THREE.Group[] = []; private karte = new THREE.Group(); private berlin; private italia; private bahn; private nadel = new THREE.Group(); private frage: THREE.Group[] = []; private flocke; private blatt; private bluete;
  constructor(r: THREE.WebGLRenderer) {
    const st = new THREE.Scene(); st.background = new THREE.Color(0.09, 0.1, 0.12);
    for (const [x, y, z, b, h, i] of [[-6, 3, 5, 1.6, 9, 12], [6, 2, 4, 1.2, 9, 16], [0, 8, 2, 9, 2, 10], [0, -7, 4, 8, 1, 2], [2, 1, 10, 3.5, 5, 4], [-3, -3, 11, 2, 4, 3]]) { const n = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i * 0.97, i * 0.94), side: THREE.DoubleSide })); n.position.set(x, y, z); n.lookAt(0, 0, 0); st.add(n); }
    this.s.environment = new THREE.PMREMGenerator(r).fromScene(st, 0.02).texture; this.k.position.z = 9.6 / Math.tan(Math.PI / 12); const l = new THREE.DirectionalLight("#fff1e0", 1.8); l.position.set(-4, 6, 8); this.s.add(l);
    this.karte.add(this.platte(8.6, 5.4, 0.1, 0.36, this.ausweis(), { roughness: 0.4, clearcoat: 0.4, color: "#a89a9c" })); this.s.add(this.karte);
    this.berlin = this.schild(9.2, 5.4, 0.35, (c) => { this.grund(c, "#f2b705"); this.rand(c, "#15130c", 26, 14, 58); c.fillStyle = "#15130c"; c.textAlign = "center"; c.font = `900 330px ${FONT}`; c.fillText("Berlin", 512, 330); c.font = `900 150px ${FONT}`; c.fillText("Kreuzberg", 512, 500); }, 600);
    this.italia = this.schild(8.4, 6.2, 0.35, (c) => { this.grund(c, "#0b3fa8"); this.rand(c, "#f4f6ff", 22, 12, 52); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; this.stern(c, 512 + Math.sin(a) * 285, 378 - Math.cos(a) * 285, 40); } c.fillStyle = "#fff"; c.textAlign = "center"; c.font = `900 200px ${FONT}`; c.fillText("ITALIA", 512, 445); }, 756);
    this.bahn = this.schild(6.2, 6.2, 0.35, (c) => { this.grund(c, "#0a49b0"); this.rand(c, "#f4f6ff", 26, 14, 60); c.strokeStyle = "#fff"; c.lineCap = "butt"; for (const s of [-1, 1]) { c.lineWidth = 92; c.beginPath(); c.moveTo(512 + s * 230, 880); c.lineTo(512 + s * 74, 180); c.stroke(); } c.fillStyle = "#0a49b0"; c.fillRect(150, 392, 724, 34); c.fillStyle = "#fff"; c.fillRect(190, 426, 644, 74); c.fillStyle = "#0a49b0"; c.fillRect(150, 500, 724, 30); }, 1024);
    // Stecknadel
    const rot = new THREE.MeshPhysicalMaterial({ color: "#ff1f2b", roughness: 0.22, clearcoat: 1, metalness: 0.1 }), pr: THREE.Vector2[] = []; for (let i = 0; i <= 40; i++) { const a = i / 40; pr.push(a < 0.55 ? new THREE.Vector2(1.18 * Math.pow(a / 0.55, 0.8) * 0.93, -3 + 2.55 * (a / 0.55)) : new THREE.Vector2(1.2 * Math.cos(((a - 0.55) / 0.45) * (Math.PI / 2 + 0.4) - 0.4), 1.2 * Math.sin(((a - 0.55) / 0.45) * (Math.PI / 2 + 0.4) - 0.4))); }
    this.nadel.add(new THREE.Mesh(new THREE.LatheGeometry(pr, 48), rot)); const au = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 24), new THREE.MeshPhysicalMaterial({ color: "#fff", roughness: 0.3, clearcoat: 1 })); au.position.z = 0.88; this.nadel.add(au); this.s.add(this.nadel);
    // Fragezeichen als dicke Glanzröhren: weiß, rot, blau
    const kv = new THREE.CatmullRomCurve3([[-1.25, 1.5], [-1.05, 2.45], [0, 2.95], [1.1, 2.4], [1.2, 1.35], [0.55, 0.55], [0.05, -0.1], [0, -1.0]].map(([x, y]) => new THREE.Vector3(x, y, 0))); for (const f of ["#f4f6fa", "#ff1a24", "#1560ff"]) { const g = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: f, roughness: 0.16, clearcoat: 1, metalness: 0.05 }); g.add(new THREE.Mesh(new THREE.TubeGeometry(kv, 90, 0.46, 24), m)); for (const [x, y, r] of [[-1.25, 1.5, 0.46], [0, -1, 0.46], [0, -2.35, 0.6]]) { const n = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), m); n.position.set(x, y, 0); g.add(n); } this.frage.push(g); this.s.add(g); }
    // Blüten, Laub, Schnee
    const form = (P: [number, number, number, number, number, number][], biege: number, m: THREE.Material) => { const f = new THREE.Shape(); f.moveTo(0, -0.5); for (const p of P) f.bezierCurveTo(...p); const g = new THREE.ShapeGeometry(f, 8), o = g.attributes.position; for (let i = 0; i < o.count; i++) o.setZ(i, biege * (o.getX(i) ** 2 + 0.4 * o.getY(i) ** 2)); g.computeVertexNormals(); const n = new THREE.InstancedMesh(g, m, 120); n.frustumCulled = false; n.count = 0; this.s.add(n); return n; };
    this.bluete = form([[0.42, -0.3, 0.42, 0.3, 0.1, 0.5], [0.05, 0.42, -0.05, 0.42, -0.1, 0.5], [-0.42, 0.3, -0.42, -0.3, 0, -0.5]], 0.7, new THREE.MeshStandardMaterial({ color: "#ff9fc4", side: THREE.DoubleSide, roughness: 0.6 }));
    this.blatt = form([[0.3, -0.35, 0.5, -0.1, 0.3, 0.1], [0.42, 0.2, 0.2, 0.3, 0, 0.62], [-0.2, 0.3, -0.42, 0.2, -0.3, 0.1], [-0.5, -0.1, -0.3, -0.35, 0, -0.5]], 0.6, new THREE.MeshStandardMaterial({ color: "#ffffff", side: THREE.DoubleSide, roughness: 0.7 })); for (let i = 0; i < 120; i++) this.blatt.setColorAt(i, new THREE.Color(["#d9480f", "#e8890c", "#a8320a", "#c9a227"][i % 4]));
    this.flocke = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: "#f2f7ff", transparent: true, opacity: 0.85 }), 420); this.flocke.frustumCulled = false; this.s.add(this.flocke);
  }
  /** Polaroids aus Standbildern des Videos */
  async lade(bild: (p: string) => Promise<THREE.Texture>) {
    for (let i = 0; i < 6; i++) { const t = await bild(`italien/foto${i}.jpg`), g = new THREE.Group(), p = this.platte(4.4, 5.3, 0.05, 0.08, this.tex(512, 616, (c) => { this.grund(c, "#efece4", 512, 616); }), { roughness: 0.62 }), f = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.22, clearcoat: 0.6, color: "#d8d2c8", emissive: "#fff", emissiveMap: t, emissiveIntensity: 0.22 })); f.position.set(0, 0.42, 0.045); g.add(p, f); this.polaroid.push(g); this.s.add(g); }
  }
  private tex(b: number, h: number, f: (c: Ctx) => void) { const a = document.createElement("canvas"); a.width = b; a.height = h; f(a.getContext("2d")!); const t = new THREE.CanvasTexture(a); t.anisotropy = 8; return t; }
  /** Grundfarbe mit feinen Gebrauchsspuren */
  private grund(c: Ctx, f: string, b = 1024, h = 1024) { c.fillStyle = f; c.fillRect(0, 0, b, h); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${i % 2 ? "0,0,0" : "255,255,255"},${0.05 * zuf(i)})`; c.fillRect(zuf(i + 1) * b, zuf(i + 2) * h, 2 + 26 * Math.pow(zuf(i + 3), 6), 1 + 5 * Math.pow(zuf(i + 4), 3)); } }
  private rand(c: Ctx, f: string, ab: number, br: number, r: number) { c.strokeStyle = f; c.lineWidth = br; c.beginPath(); c.roundRect(ab, ab, c.canvas.width - 2 * ab, c.canvas.height - 2 * ab, r); c.stroke(); }
  private stern(c: Ctx, x: number, y: number, r: number) { c.fillStyle = "#ffcf1a"; c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, q = i % 2 ? r * 0.4 : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } c.fill(); }
  /** frei gestaltete Karte ohne echte Daten */
  private ausweis() {
    return this.tex(1024, 643, (c) => {
      this.grund(c, "#f0b9c2", 1024, 643); for (let i = 0; i < 46; i++) { c.strokeStyle = "rgba(170,60,90,.16)"; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= 1024; x += 16) c.lineTo(x, 130 + i * 12 + 16 * Math.sin(x / 70 + i * 0.35)); c.stroke(); }
      c.fillStyle = "#14429a"; c.fillRect(40, 36, 120, 84); for (let i = 0; i < 12; i++) this.stern(c, 100 + 30 * Math.sin((i * Math.PI) / 6), 78 - 30 * Math.cos((i * Math.PI) / 6), 7); c.fillStyle = "#7c1230"; c.font = `900 108px ${FONT}`; c.textAlign = "left"; c.fillText("FÜHRERSCHEIN", 200, 116);
      c.fillStyle = "#c9ccd4"; c.fillRect(48, 176, 270, 360); c.fillStyle = "#6d7383"; c.beginPath(); c.arc(183, 316, 74, 0, 7); c.fill(); c.beginPath(); c.ellipse(183, 536, 128, 138, 0, Math.PI, 0); c.fill();
      c.fillStyle = "#33212a"; c.font = `900 40px ${FONT}`; for (let i = 0; i < 5; i++) { c.fillText(`${i + 1}.`, 356, 214 + i * 66); c.fillStyle = "rgba(51,33,42,.72)"; c.fillRect(404, 190 + i * 66, 200 + 260 * zuf(i + 3), 22); c.fillStyle = "#33212a"; } c.lineWidth = 6; c.strokeStyle = "#20294f"; c.beginPath(); for (let i = 0; i < 60; i++) c.lineTo(400 + i * 6, 556 + 24 * Math.sin(i * 0.7) * Math.cos(i * 0.21)); c.stroke();
    });
  }
  private platte(b: number, h: number, d: number, r: number, t: THREE.Texture, o: THREE.MeshPhysicalMaterialParameters) {
    const f = new THREE.Shape(), x = b / 2, y = h / 2; f.moveTo(-x + r, -y); f.lineTo(x - r, -y); f.quadraticCurveTo(x, -y, x, -y + r); f.lineTo(x, y - r); f.quadraticCurveTo(x, y, x - r, y); f.lineTo(-x + r, y); f.quadraticCurveTo(-x, y, -x, y - r); f.lineTo(-x, -y + r); f.quadraticCurveTo(-x, -y, -x + r, -y);
    const g = new THREE.ExtrudeGeometry(f, { depth: d, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 10 }), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / b + 0.5, p.getY(i) / h + 0.5); g.translate(0, 0, -d); return new THREE.Mesh(g, [new THREE.MeshPhysicalMaterial({ map: t, ...o }), new THREE.MeshStandardMaterial({ color: "#b9bcc2", metalness: 0.7, roughness: 0.4 })]);
  }
  /** Verkehrsschild an zwei verzinkten Rohren */
  private schild(b: number, h: number, r: number, f: (c: Ctx) => void, hoch: number) { const g = new THREE.Group(), me = new THREE.MeshStandardMaterial({ color: "#a9adb3", metalness: 0.9, roughness: 0.42 }); g.add(this.platte(b, h, 0.12, r, this.tex(1024, hoch, f), { roughness: 0.42, clearcoat: 0.25, color: "#c2c2c2" })); for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 26, 20), me); n.position.set(s * b * 0.3, -13 + h * 0.42, -0.34); g.add(n); } this.s.add(g); return g; }

  /** t: Zeit im Lied; liefert, ob etwas zu sehen ist (vorn: Ebene vor der Figur) */
  setz(t: number, vorn: boolean) {
    let da = false; const m = this.m, zeig = (g: THREE.Object3D, a: number, b: number, v: boolean) => (g.visible = v === vorn && t > a && t < b) && (da = true);
    // Polaroids fallen nacheinander auf den Tisch
    const O = [[-12.2, -1.5, 0.16], [12.4, 1.2, -0.13], [-8.0, -5.2, -0.2], [13.0, -5.0, 0.12], [-13.4, 5.2, -0.1], [8.6, -6.6, 0.22]]; this.polaroid.forEach((g, i) => { const a = 16.43 + i * 0.13; if (!zeig(g, a, 17.9, true)) return; const x = t - a, e = raus(x / 0.22), w = Math.max(0, t - 17.35 - 0.02 * i); g.position.set(O[i][0] * (1 + 0.12 * (1 - e)) + O[i][0] * 2.4 * w * w * 4, O[i][1] + 0.12 * Math.sin(t * 2 + i) + O[i][1] * w * 3, 10 * (1 - e) + 0.3 * i + 12 * w); g.rotation.set(0.9 * (1 - e) + 0.05 * Math.sin(t * 2.1 + i), -0.5 * (1 - e) + 0.09 * Math.sin(t * 1.7 + i), O[i][2] + 1.1 * (1 - e)); });
    // Führerschein: kommt herein, wird bei „Schein“ in die Luft geworfen
    if (zeig(this.karte, 17.94, 18.68, true)) { const x = t - 17.94, e = feder(x), w = Math.max(0, t - 18.42); this.karte.position.set(6.5 + 6 * w, -1.6 - 9 * (1 - e) + 26 * w - 50 * w * w, 4 + 12 * w); this.karte.rotation.set(-0.12 - 7 * w, 0.75 * (1 - e) - 0.25 + 0.2 * Math.sin(x * 5) + 5 * w, 0.08 - 2 * w); this.karte.scale.setScalar(1.12); }
    // Schilder schnellen hoch wie am Straßenrand und wippen nach
    for (const [g, a, b, x, y, s] of [[this.berlin, 26.6, 27.52, -8.9, -3.2, 1.08], [this.italia, 27.62, 28.3, 9.2, -3.0, 1.1], [this.bahn, 30.16, 31.0, -10.6, -3.4, 1.12]] as [THREE.Group, number, number, number, number, number][]) if (zeig(g, a, b, true)) { const k = t - a, e = feder(k), w = Math.max(0, t - b + 0.16); g.position.set(x + Math.sign(x) * 60 * w * w, y - 15 * (1 - e), 2 + 30 * w); g.rotation.set(0, -Math.sign(x) * (0.32 + 0.5 * (1 - e)) + 0.05 * Math.sin(k * 6), 0.05 * Math.sin(k * 11) * Math.exp(-3 * k)); g.scale.setScalar(s * (1 + 0.05 * k)); }
    // Stecknadel schlägt am Ende der Strecke ein
    if (zeig(this.nadel, 31.42, 32.42, false)) { const x = t - 31.42, y = x < 0.2 ? 11 * (1 - (x / 0.2) ** 2) : 0.9 * Math.abs(Math.sin((x - 0.2) * 13)) * Math.exp(-(x - 0.2) * 6); this.nadel.position.set(6.1, 2.75 + y, 0); this.nadel.rotation.y = 0.5 - 0.7 * weich(x, 0, 0.5); this.nadel.scale.setScalar(0.62); }
    // drei Fragezeichen springen nacheinander auf „hör – drei – Fragezeichen“ herein
    [33.72, 33.86, 34.02].forEach((a, i) => { const g = this.frage[i]; if (!zeig(g, a, 34.64, true)) return; const x = t - a, e = feder(x), w = Math.max(0, t - 34.46); g.position.set((i - 1) * 8.4, 1.0 + 0.25 * Math.sin(t * 4 + i) + 70 * w * w, 1); g.rotation.set(0.1, -3.4 * (1 - raus(x / 0.4)) + 0.4 * Math.sin(t * 3 + i * 0.9), (i - 1) * -0.08); g.scale.setScalar(Math.max(0.01, 1.45 * e)); });
    // Teilchen: Schnee in den Alpen; Blüten, Laub und Schnee zu den Jahreszeiten
    const fall = (n: THREE.InstancedMesh, zahl: number, a: number, b: number, tempo: number, dreh: number, gr: number) => { let c = 0; if (t > a && t < b) { da = true; const x = t - a, an = weich(x, 0, 0.12) * weich(b - t, 0, 0.12); for (let i = 0; i < zahl; i++) { if ((i % 3 === 0) !== vorn) continue; const z = vorn ? 14 * zuf(i + 9) : -9 * zuf(i + 9), v = tempo * (0.7 + 0.6 * zuf(i + 4)); m.position.set((zuf(i + 1) - 0.5) * 46 + 3.5 * x + 0.8 * Math.sin(t * 3 + i), 12 - ((zuf(i + 2) * 24 + v * x) % 24), z); m.rotation.set(dreh * (t * (2 + 3 * zuf(i + 5)) + i), dreh * (t * 3 * zuf(i + 6) + i * 2), dreh * i); m.scale.setScalar(gr * an * (0.6 + 0.8 * zuf(i + 7))); m.updateMatrix(); n.setMatrixAt(c++, m.matrix); } n.instanceMatrix.needsUpdate = true; } n.count = Math.max(n.count, c); };
    this.flocke.count = this.blatt.count = this.bluete.count = 0; fall(this.flocke, 420, 33.1, 33.7, 9, 0, 1.3); fall(this.bluete, 90, 35.62, 36.2, 7, 1, 0.9); fall(this.blatt, 110, 36.5, 37.05, 12, 1, 1.25); if (t > 36.9) fall(this.flocke, 420, 36.95, 37.75, 9, 0, 1.4);
    return da;
  }
}
