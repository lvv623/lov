/** Gegenstände zum Text: Sportwagen, Studiomikrofon, Scheine und Münzen. Eigene 3D-Szene mit durchsichtigem Grund (1 Einheit = 100 Bildpunkte) */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { klemm, weich, zuf } from "../atemweg/physik";

const raus = (x: number) => 1 - Math.pow(1 - klemm(x), 3), PM = THREE.MeshPhysicalMaterial, SM = THREE.MeshStandardMaterial;
const leinwand = (b: number, h: number, f: (c: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = b; c.height = h; f(c.getContext("2d")!); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; };
export class Dinge {
  s = new THREE.Scene(); k = new THREE.PerspectiveCamera(30, 9 / 16, 1, 160);
  private wagen = new THREE.Group(); private licht: THREE.Sprite[] = []; private leucht: THREE.MeshStandardMaterial[] = []; private schatten!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private mikro = new THREE.Group(); private muenze; private schein; private m = new THREE.Object3D(); private sonne; private warm;
  constructor(r: THREE.WebGLRenderer) {
    // Studio aus Leuchtflächen, damit Lack und Metall lange Lichtkanten bekommen
    const st = new THREE.Scene(); st.background = new THREE.Color(0.02, 0.026, 0.04);
    for (const [x, y, z, b, h, i] of [[-7, 3, 4, 1.2, 9, 12], [7, 3, 3, 1.4, 9, 13], [0, 9, 0, 12, 1.6, 16], [0, 8, 5, 9, 0.8, 12], [3, 1, 11, 2.5, 5, 3], [-4, -2, 11, 2, 4, 2]]) { const n = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i * 0.86, i * 0.95, i * 1.12), side: THREE.DoubleSide })); n.position.set(x, y, z); n.lookAt(0, 0, 0); st.add(n); }
    this.s.environment = new THREE.PMREMGenerator(r).fromScene(st, 0.015).texture; this.k.position.z = 9.6 / Math.tan(Math.PI / 12);
    this.sonne = new THREE.DirectionalLight("#cfe0ff", 2.2); this.sonne.position.set(-5, 8, 7); this.warm = new THREE.DirectionalLight("#ff5a50", 0); this.warm.position.set(8, 2, -2); this.s.add(this.sonne, this.warm);
    this.baueMikro(); const n: [THREE.InstancedMesh, THREE.InstancedMesh] = this.baueGeld(); this.muenze = n[0]; this.schein = n[1]; for (const x of n) { x.frustumCulled = false; this.s.add(x); } this.s.add(this.wagen, this.mikro); this.wagen.visible = this.mikro.visible = false;
  }
  async lade() {
    const g = (await new GLTFLoader().loadAsync(staticFile("studio/wagen.glb"))).scene, B = new THREE.Box3().setFromObject(g), c = B.getCenter(new THREE.Vector3()), R = B.getSize(new THREE.Vector3()), f = 1 / Math.max(R.x, R.z);
    g.traverse((o) => {
      const n = o as THREE.Mesh; if (!n.isMesh) return; n.frustumCulled = false; const a = n.material as THREE.MeshPhysicalMaterial, w = a.name;
      if (/^Paint 1/.test(w)) n.material = new PM({ color: "#1a1e27", metalness: 0.6, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2 });
      else if (/^Paint 2/.test(w)) n.material = new PM({ color: "#1c2027", metalness: 0.7, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3 });
      else if (/Glass|Mirror/.test(w)) n.material = new PM({ color: "#05070a", metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.86, envMapIntensity: 1.6 });
      else { a.transmission = 0; if (/Headlight|Brakelight/.test(w)) { const l = a.clone(); l.emissive = new THREE.Color(/Head/.test(w) ? "#dfe9ff" : "#ff1a12"); l.emissiveIntensity = 0; l.emissiveMap = null; n.material = l; this.leucht.push(l); } }
    });
    g.position.sub(c).multiplyScalar(f); g.scale.setScalar(f); g.position.y += (R.y * f) / 2; this.wagen.add(g); this.wagen.updateMatrixWorld(true); this.wagen.userData.lang = R.z > R.x;
    // Scheinwerfer: Lage aus dem Modell, dazu Lichthöfe
    const hl = g.getObjectByName("BodyHeadlights") as THREE.Object3D, b2 = new THREE.Box3().setFromObject(hl), m = b2.getCenter(new THREE.Vector3()), q = b2.getSize(new THREE.Vector3());
    const hof = leinwand(256, 256, (x) => { const G = x.createRadialGradient(128, 128, 0, 128, 128, 128); G.addColorStop(0, "rgba(255,255,255,1)"); G.addColorStop(0.05, "rgba(225,236,255,.55)"); G.addColorStop(0.14, "rgba(130,170,255,.06)"); G.addColorStop(0.32, "rgba(110,150,255,.008)"); G.addColorStop(0.6, "rgba(60,90,255,.0012)"); G.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = G; x.fillRect(0, 0, 256, 256); });
    for (const s of [-1, 1]) for (const [gr, fl] of [[0.62, 1], [1.5, 0.05]]) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: hof, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); p.scale.set(gr, gr * fl, 1); p.userData.g = [gr, fl]; if (this.wagen.userData.lang) p.position.set(m.x + s * q.x * 0.38, m.y, m.z + Math.sign(m.z) * 0.02); else p.position.set(m.x + Math.sign(m.x) * 0.02, m.y, m.z + s * q.z * 0.38); this.wagen.add(p); this.licht.push(p); }
    this.wagen.userData.vorn = this.wagen.userData.lang ? Math.sign(m.z) : Math.sign(m.x);
    const sch = leinwand(256, 256, (x) => { const G = x.createRadialGradient(128, 128, 20, 128, 128, 128); G.addColorStop(0, "rgba(0,0,0,1)"); G.addColorStop(0.6, "rgba(0,0,0,.75)"); G.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = G; x.fillRect(0, 0, 256, 256); });
    this.schatten = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.72), new THREE.MeshBasicMaterial({ map: sch, transparent: true, depthWrite: false })); this.schatten.rotation.x = -Math.PI / 2; if (this.wagen.userData.lang) this.schatten.rotation.z = Math.PI / 2; this.schatten.position.y = 0.003; this.schatten.renderOrder = -1; this.wagen.add(this.schatten);
  }
  /** Großmembranmikrofon in der Spinne, hängt am Arm von oben */
  private baueMikro() {
    const M = this.mikro, lack = new PM({ color: "#15171b", metalness: 0.75, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 }), chrom = new SM({ color: "#dfe4ea", metalness: 1, roughness: 0.16 }), dunkel = new SM({ color: "#0a0b0d", metalness: 0.4, roughness: 0.6 }), gummi = new SM({ color: "#8d1218", metalness: 0, roughness: 0.75 });
    const dreh = (p: number[][], mat: THREE.Material, n = 72) => new THREE.Mesh(new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n), mat);
    M.add(dreh([[0, -2.5], [0.62, -2.5], [0.72, -2.42], [0.76, -2.3], [0.78, -2.1], [0.78, 0.02], [0.74, 0.08], [0.7, 0.1]], lack));
    for (const [y, r, d] of [[0.16, 0.8, 0.09], [0.02, 0.795, 0.03], [-2.18, 0.79, 0.03], [2.02, 0.83, 0.035]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, d, 16, 96), chrom); t.rotation.x = Math.PI / 2; t.position.y = y; M.add(t); }
    // Korb: gewölbtes Drahtgeflecht, dahinter die Kapsel
    const netz = leinwand(1024, 512, (c) => { c.fillStyle = "#000"; c.fillRect(0, 0, 1024, 512); c.lineWidth = 5.2; for (let i = -40; i < 104; i++) { const G = i * 16; c.strokeStyle = "#fff"; c.beginPath(); c.moveTo(G, 0); c.lineTo(G + 512, 512); c.stroke(); c.strokeStyle = "#ddd"; c.beginPath(); c.moveTo(G + 512, 0); c.lineTo(G, 512); c.stroke(); } }); netz.wrapS = netz.wrapT = THREE.RepeatWrapping; netz.repeat.set(2, 1);
    const korb = [[0.8, 0.22], [0.86, 0.6], [0.88, 1.1], [0.88, 1.6], [0.85, 1.95], [0.78, 2.25], [0.64, 2.5], [0.42, 2.66], [0.18, 2.72], [0.001, 2.73]], ku = new THREE.CatmullRomCurve3(korb.map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(60).map((v) => [Math.max(0, v.x), v.y]);
    for (const [f, sei] of [[0.985, THREE.BackSide], [1, THREE.FrontSide]] as const) { const n = dreh(ku.map(([x, y]) => [x * f, y]), new SM({ color: "#c9d0d8", metalness: 1, roughness: 0.24, alphaMap: netz, alphaTest: 0.35, bumpMap: netz, bumpScale: 2, side: sei }), 96); M.add(n); }
    const steg = new THREE.Mesh(new THREE.TorusGeometry(0.885, 0.045, 12, 80, Math.PI), chrom); steg.scale.y = 1.27; steg.position.y = 1.62; M.add(steg);
    const kap = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.22, 56), new SM({ color: "#d8a24a", metalness: 1, roughness: 0.3 })); kap.rotation.x = Math.PI / 2; kap.position.y = 1.35; const kr = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.06, 14, 60), dunkel); kr.position.set(0, 1.35, 0.1); const halt = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.8, 20), dunkel); halt.position.y = 0.55; M.add(kap, kr, halt);
    // Schild vorne
    const sc = leinwand(256, 256, (c) => { c.fillStyle = "#c8ced6"; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.fill(); c.strokeStyle = "#14161a"; c.lineWidth = 8; c.beginPath(); c.arc(128, 128, 98, 0, 7); c.stroke(); c.beginPath(); for (let i = 0; i < 9; i++) { const h = [14, 34, 58, 30, 74, 40, 60, 28, 12][i]; c.moveTo(56 + i * 18, 128 - h / 1.4); c.lineTo(56 + i * 18, 128 + h / 1.4); } c.lineCap = "round"; c.stroke(); }); const sd = new THREE.Mesh(new THREE.CircleGeometry(0.21, 48), new SM({ map: sc, metalness: 0.9, roughness: 0.3, transparent: true })); sd.position.set(0, -0.62, 0.785); M.add(sd);
    // Spinne: zwei Ringe, Gummizüge, Bügel, Arm und Kabel
    for (const y of [-0.55, -1.75]) { const a = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.055, 14, 96), dunkel), b = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.045, 12, 80), dunkel); a.rotation.x = b.rotation.x = Math.PI / 2; a.position.y = y; b.position.y = y < -1 ? y + 0.28 : y - 0.28; M.add(a, b); for (let i = 0; i < 12; i++) { const w = (i / 12) * Math.PI * 2, u = w + (i % 2 ? 0.26 : -0.26), A = new THREE.Vector3(Math.cos(w) * 1.42, y, Math.sin(w) * 1.42), E = new THREE.Vector3(Math.cos(u) * 0.86, b.position.y, Math.sin(u) * 0.86); M.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(A, E), 1, 0.032, 8), gummi)); } }
    for (const w of [0.6, 2.54, 4.71]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 14), dunkel); b.position.set(Math.cos(w) * 1.42, -1.15, Math.sin(w) * 1.42); M.add(b); }
    const arm = new THREE.CatmullRomCurve3([[1.42, -1.15, 0], [2.0, -1.0, -0.2], [2.35, 0.2, -0.5], [2.5, 4, -0.9], [2.7, 12, -1.6]].map(([x, y, z]) => new THREE.Vector3(x, y, z))); M.add(new THREE.Mesh(new THREE.TubeGeometry(arm, 80, 0.13, 20), lack));
    const kab = new THREE.CatmullRomCurve3([[0, -2.45, 0], [0.05, -3.1, 0.05], [0.7, -3.7, 0.1], [1.9, -2.9, 0], [2.42, -0.6, -0.3], [2.62, 3, -0.7], [2.8, 12, -1.5]].map(([x, y, z]) => new THREE.Vector3(x, y, z))); M.add(new THREE.Mesh(new THREE.TubeGeometry(kab, 140, 0.06, 12), new SM({ color: "#08090a", roughness: 0.55 }))); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 28), chrom); st.position.y = -2.7; M.add(st);
    M.traverse((o) => { o.frustumCulled = false; });
  }
  private baueGeld(): [THREE.InstancedMesh, THREE.InstancedMesh] {
    const F = "'Sofia Sans Extra Condensed'", pr = leinwand(512, 512, (c) => { c.fillStyle = "#8a8a8a"; c.fillRect(0, 0, 512, 512); c.strokeStyle = "#fff"; c.lineWidth = 22; c.beginPath(); c.arc(256, 256, 232, 0, 7); c.stroke(); c.lineWidth = 5; for (let i = 0; i < 80; i++) { const a = (i / 80) * 6.283; c.beginPath(); c.moveTo(256 + 196 * Math.cos(a), 256 + 196 * Math.sin(a)); c.lineTo(256 + 214 * Math.cos(a), 256 + 214 * Math.sin(a)); c.stroke(); } c.fillStyle = "#fff"; c.textAlign = "center"; c.font = `900 300px ${F}`; c.fillText("1", 256, 330); c.font = `900 78px ${F}`; c.fillText("MIO", 256, 410); });
    const gold = (o: object) => new SM({ color: "#f3b444", metalness: 1, roughness: 0.24, ...o }), mu = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 56), [gold({}), gold({ bumpMap: pr, bumpScale: 5, map: pr }), gold({ bumpMap: pr, bumpScale: 5, map: pr })], 90);
    // Schein mit Guilloche, Rosette und Zahlen, frei erfunden
    const sb = leinwand(1024, 440, (c) => { const g = c.createLinearGradient(0, 0, 1024, 0); g.addColorStop(0, "#a9bda6"); g.addColorStop(0.5, "#ccd8c2"); g.addColorStop(1, "#9fb7a4"); c.fillStyle = g; c.fillRect(0, 0, 1024, 440); c.strokeStyle = "rgba(34,84,62,.55)"; c.lineWidth = 1.3; for (let k = 0; k < 26; k++) { c.beginPath(); for (let x = 30; x <= 994; x += 6) { const y = 220 + (k - 13) * 13 + 16 * Math.sin(x * 0.021 + k * 0.42) + 6 * Math.sin(x * 0.067 - k); if (x === 30) c.moveTo(x, y); else c.lineTo(x, y); } c.stroke(); } c.strokeStyle = "#1f4d39"; c.lineWidth = 12; c.strokeRect(20, 20, 984, 400); c.lineWidth = 3; c.strokeRect(38, 38, 948, 364); c.translate(512, 220); c.fillStyle = "#dbe4d2"; c.beginPath(); c.ellipse(0, 0, 150, 168, 0, 0, 7); c.fill(); c.strokeStyle = "rgba(24,70,50,.8)"; c.lineWidth = 1.6; for (let k = 0; k < 36; k++) { c.save(); c.rotate((k / 36) * Math.PI); c.beginPath(); c.ellipse(0, 0, 148, 62, 0, 0, 7); c.stroke(); c.restore(); } c.fillStyle = "#173f2e"; c.textAlign = "center"; c.font = `900 170px ${F}`; c.fillText("500", 0, 56); c.font = `900 96px ${F}`; for (const [x, y] of [[-400, -92], [400, -92], [-400, 160], [400, 160]]) c.fillText("500", x, y); });
    const g = new THREE.PlaneGeometry(1.95, 0.84, 22, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.13 * Math.sin(x * 2.7 + y * 0.9) + 0.05 * Math.sin(x * 6 - y * 2)); } g.computeVertexNormals(); return [mu, new THREE.InstancedMesh(g, new SM({ map: sb, color: "#c4ccc0", envMapIntensity: 0.8, side: THREE.DoubleSide, roughness: 0.72 }), 70)];
  }
  /** t: Zeit im Lied; liefert, ob in dieser Ebene (vor oder hinter der Figur) etwas zu sehen ist */
  setz(t: number, vorn: boolean) {
    let da = false; const m = this.m, leg = (n: THREE.InstancedMesh, i: number) => { m.updateMatrix(); n.setMatrixAt(i, m.matrix); }; this.sonne.intensity = 2.2; this.warm.intensity = 0;
    // Wagen: steht im Dunkeln, Scheinwerfer gehen auf dem Bass an, dann zieht er vorne durchs Bild
    const W = this.wagen, an = t > 14.98 && t < 17.3, weg = Math.max(0, t - 16.63); W.visible = an && vorn === weg > 0;
    if (W.visible) {
      da = true; const x = t - 14.98, l = t < 15.54 ? 0 : t < 15.86 ? (zuf(Math.floor(t * 28)) > 0.35 ? 1 : 0.15) : 1, v = this.wagen.userData.vorn as number, fahr = weg * weg * 60 + weg * 6, basis = this.wagen.userData.lang ? (v > 0 ? 0 : Math.PI) : v > 0 ? -Math.PI / 2 : Math.PI / 2;
      W.scale.setScalar(19); W.rotation.set(0.1, basis + (weg > 0 ? -0.62 - 0.35 * raus(weg / 0.4) : -0.62 + 0.05 * x), 0); W.position.set(-1.5 + 0.12 * x - fahr * 0.85, -7.2 - 0.14 * Math.exp(-weg * 9) * (weg > 0 ? 1 : 0) - fahr * 0.1, -3 + fahr * 0.62);
      this.sonne.intensity = 0.5 + 3.6 * raus((t - 15.05) / 0.5); this.leucht.forEach((e) => { e.emissiveIntensity = (e.emissive.b > 0.5 ? 9 : 3) * l; });
      for (const s of this.licht) { const [g, f] = s.userData.g as number[], h = l * (1 + 0.25 * Math.sin(t * 60) * (t < 15.9 ? 1 : 0.1)) * (1 + 0.8 * Math.exp(-Math.max(0, t - 15.72) * 7) * (t > 15.72 ? 1 : 0)); s.visible = l > 0.05; s.scale.set((g * h) , f < 1 ? 0.045 : g * h, 1); (s.material as THREE.SpriteMaterial).opacity = Math.min(1, h); }
      
    }
    const M = this.mikro; M.visible = vorn && t > 24.12 && t < 25.3;
    if (M.visible) { da = true; const x = t - 24.12, e = raus(x / 0.42), q = Math.max(0, t - 25.08); M.position.set(2.55 + 0.05 * Math.sin(x * 3), 0.5 + 13 * (1 - e) - 0.35 * Math.sin(klemm((x - 0.3) / 0.5) * Math.PI) + 60 * q * q, 4); M.rotation.set(0.12, -0.5 + 0.28 * x, 0.13 * Math.exp(-x * 2.2) * Math.sin(x * 9)); M.scale.setScalar(1.5); this.warm.intensity = 5; }
    // Scheine und Münzen
    let nm = 0, ns = 0;
    for (const [a0, a1, zahl] of [[3.12, 4.5, 26], [25.3, 27.4, 60]] as const) if (t > a0 && t < a1) { da = true; for (let i = 0; i < zahl; i++) { if ((i % 3 === 0) !== vorn) continue; const a = t - a0 - (zahl > 30 ? 0.9 : 0.35) * zuf(i + 21), g = weich(a1 - t, 0, 0.25); if (a < 0 || g <= 0) continue; m.position.set((zuf(i + 1) - 0.5) * 13 + 0.8 * Math.sin(a * 3.2 + i), 11.5 - 8.2 * a - 2.2 * a * a, vorn ? 2 + 9 * zuf(i + 9) : -5 * zuf(i + 9) - 1); m.rotation.set(a * (2.5 + 2 * zuf(i + 3)) + i, Math.sin(a * 4 + i) * 1.2, i + a * 2 * (zuf(i) - 0.5)); m.scale.setScalar(1.15); leg(this.schein, ns++); } }
    if (t > 25.7 && t < 27.6) { da = true; for (let i = 0; i < 90; i++) { if ((i % 2 === 0) !== vorn) continue; const a = t - 25.72 - 0.85 * zuf(i + 31); if (a < 0) continue; m.position.set((zuf(i + 1) - 0.5) * 12, 12.5 - 3 * a - 12 * a * a, vorn ? 2 + 9 * zuf(i + 9) : -3 - 4 * zuf(i + 9)); m.rotation.set(a * (5 + 7 * zuf(i + 2)), zuf(i + 3) * 6, a * (3 + 6 * zuf(i + 4))); m.scale.setScalar(1.05); leg(this.muenze, nm++); } }
    this.muenze.count = nm; this.schein.count = ns; this.muenze.instanceMatrix.needsUpdate = this.schein.instanceMatrix.needsUpdate = true;
    return da && (W.visible || M.visible || nm + ns > 0);
  }
}
