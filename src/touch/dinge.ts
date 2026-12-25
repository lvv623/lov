/** Gegenstände zum Liedtext; Maße in Szeneneinheiten (Bildbreite ≈ 10,8) */
import * as THREE from "three";
import { klemm, zuf } from "../atemweg/physik";
import LAND from "./land.json";

const phys = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(p);
const netz = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => { const n = new THREE.Mesh(g, m); n.position.set(x, y, z); n.castShadow = n.receiveShadow = true; return n; };
const gruppe = (...n: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...n); return g; };
const dreh = (p: [number, number][], n = 64) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n);
export const bild = (w: number, h: number, f: (c: CanvasRenderingContext2D) => void, srgb = true) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const stange = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) => {
  const n = netz(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 20), m); n.position.copy(a).lerp(b, 0.5); n.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); return n;
};
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
const metall = (c = "#c9ccd0", r = 0.25) => phys({ color: c, metalness: 1, roughness: r });

export const fussball = () => {
  const g = (1 + Math.sqrt(5)) / 2, F: THREE.Vector3[] = [], S: THREE.Vector3[] = [];
  for (const a of [-1, 1]) for (const b of [-g, g]) F.push(v(0, a, b).normalize(), v(a, b, 0).normalize(), v(b, 0, a).normalize());
  for (const a of [-1, 1]) for (const b of [-1, 1]) { for (const c of [-1, 1]) S.push(v(a, b, c).normalize()); S.push(v(0, a / g, b * g).normalize(), v(a / g, b * g, 0).normalize(), v(a * g, 0, b / g).normalize()); }
  const W = 1024, H = 512, farbe = new Uint8ClampedArray(W * H * 4), hoehe = new Uint8ClampedArray(W * H * 4), p = v(0, 0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const th = (y / H) * Math.PI, ph = (x / W) * 2 * Math.PI; p.set(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
    let a = -1, b = -1, w = 0; F.forEach((q, i) => { const d = p.dot(q) - 0.029; if (d > a) { b = a; a = d; w = i; } else if (d > b) b = d; }); S.forEach((q) => { const d = p.dot(q); if (d > a) { b = a; a = d; w = 99; } else if (d > b) b = d; });
    const n = klemm((a - b) / 0.022), i = (y * W + x) * 4, f = (w < 99 ? 18 : 240) * (0.25 + 0.75 * Math.sqrt(n)), k = 255 * Math.sqrt(klemm((a - b) / 0.05));
    farbe.set([f, f, f, 255], i); hoehe.set([k, k, k, 255], i);
  }
  const t = (d: Uint8ClampedArray, s: boolean) => bild(W, H, (c) => c.putImageData(new ImageData(d as unknown as Uint8ClampedArray<ArrayBuffer>, W, H), 0, 0), s);
  return gruppe(netz(new THREE.SphereGeometry(1, 64, 48), phys({ map: t(farbe, true), bumpMap: t(hoehe, false), bumpScale: 2.5, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 })));
};

export const auge = () => {
  const t = bild(1024, 512, (c) => {
    c.fillStyle = "#f4f2ef"; c.fillRect(0, 0, 1024, 512);
    c.lineWidth = 1.1; for (let i = 0; i < 60; i++) { let x = 256 + Math.cos(i) * 230, y = 256 + Math.sin(i * 1.7) * 210; c.strokeStyle = `rgba(170,30,30,${0.12 + zuf(i) * 0.2})`; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (256 - x) * 0.1 + (zuf(i * 9 + k) - 0.5) * 26; y += (256 - y) * 0.1 + (zuf(i * 7 + k + 3) - 0.5) * 26; c.lineTo(x, y); } c.stroke(); }
    c.translate(256, 256); const g = c.createRadialGradient(0, 0, 20, 0, 0, 88); g.addColorStop(0, "#1a1a1a"); g.addColorStop(0.45, "#8b949c"); g.addColorStop(0.85, "#4b545c"); g.addColorStop(1, "#0c0d0f"); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 88, 0, 7); c.fill();
    for (let i = 0; i < 150; i++) { const a = (i / 150) * Math.PI * 2; c.strokeStyle = `rgba(${i % 3 ? "235,240,245" : "10,12,15"},${0.1 + 0.3 * zuf(i)})`; c.beginPath(); c.moveTo(Math.cos(a) * 34, Math.sin(a) * 34); c.lineTo(Math.cos(a + 0.03) * 82, Math.sin(a + 0.03) * 82); c.stroke(); }
    c.fillStyle = "#050505"; c.beginPath(); c.arc(0, 0, 38, 0, 7); c.fill();
  });
  const n = netz(new THREE.SphereGeometry(1, 48, 32), phys({ map: t, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03 })); n.rotation.y = 0; return gruppe(n);
};

/** Hydraulikpresse: Platte mit Unterkante bei y = 0 */
export const presse = () => {
  const st = phys({ color: "#50555b", metalness: 1, roughness: 0.38 }), k = metall("#e6e8ea", 0.12), g = gruppe(netz(new THREE.BoxGeometry(10.2, 1.5, 2.6), st, 0, 0.75), netz(new THREE.BoxGeometry(6.5, 0.8, 2), st, 0, 1.9), netz(new THREE.CylinderGeometry(1.1, 1.1, 20, 48), k, 0, 12));
  for (let i = 0; i < 8; i++) g.add(netz(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 6).rotateX(Math.PI / 2), k, -4.55 + i * 1.3, 0.75, 1.36));
  return g;
};

export const kruecke = () => {
  const a = metall("#d4d7da", 0.22), s = phys({ color: "#101010", roughness: 0.75 }), g = new THREE.Group();
  for (const x of [-1, 1]) g.add(stange(v(x * 0.62, 8), v(x * 0.5, 3.4), 0.12, a), stange(v(x * 0.5, 3.4), v(x * 0.13, 2.2), 0.12, a), stange(v(x * 0.62, 8), v(x * 0.55, 8.35), 0.12, a));
  const pol = netz(new THREE.CapsuleGeometry(0.3, 1.35, 12, 24).rotateZ(Math.PI / 2), s, 0, 8.5); pol.scale.set(1, 0.8, 1.15);
  g.add(stange(v(0, 2.9), v(0, 0.3), 0.13, a), netz(dreh([[0, 0], [0.3, 0], [0.3, 0.14], [0.2, 0.3], [0.18, 0.7], [0, 0.7]], 32), s), pol, netz(new THREE.CylinderGeometry(0.17, 0.17, 1.02, 24).rotateZ(Math.PI / 2), s, 0, 5.3));
  for (let i = 0; i < 6; i++) g.add(netz(new THREE.SphereGeometry(0.04, 12, 8), s, 0, 1 + i * 0.28, 0.12));
  return g;
};

/** Waage: Balken kippt um w, Schalen hängen senkrecht */
export class Waage {
  g = new THREE.Group(); balken = new THREE.Group(); schalen: THREE.Group[] = [];
  constructor() {
    const m = metall("#d8c79a", 0.2), d = metall("#3a3c40", 0.35);
    this.g.add(netz(dreh([[0, 0], [1.7, 0], [1.7, 0.22], [0.9, 0.42], [0.3, 0.7], [0.16, 1.4], [0.24, 1.7], [0.13, 2], [0.13, 7.2], [0.28, 7.4], [0.12, 7.7], [0.2, 7.95], [0, 8.15]]), m));
    this.balken.position.y = 7.4; this.balken.add(netz(new THREE.BoxGeometry(6.2, 0.2, 0.2), m)); this.g.add(this.balken);
    for (const x of [-1, 1]) { this.balken.add(netz(new THREE.SphereGeometry(0.2, 24, 16), m, x * 3.1)); const s = gruppe(netz(dreh([[0, -0.42], [0.9, -0.34], [1.5, 0], [1.55, 0], [1.55, 0.05], [1.45, 0.03], [0.85, -0.28], [0, -0.35]]), m)); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; s.add(stange(v(Math.cos(a) * 1.48, 0, Math.sin(a) * 1.48), v(0, 3.4), 0.025, d)); } this.schalen.push(s); this.g.add(s); }
  }
  setze(w: number) { this.balken.rotation.z = w; this.schalen.forEach((s, i) => { const x = i ? 3.1 : -3.1; s.position.set(x * Math.cos(w), 7.4 + x * Math.sin(w) - 3.4, 0); }); }
}

export const kissen = () => {
  const g = new THREE.SphereGeometry(1, 96, 48), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getZ(i), z = p.getY(i), r = Math.hypot(x, y) || 1, a = Math.atan2(y, x), q = Math.pow(Math.pow(Math.abs(Math.cos(a)), 5) + Math.pow(Math.abs(Math.sin(a)), 5), -0.2), s = Math.pow(r, 0.8) * q * (1 - 0.06 * Math.pow(Math.abs(Math.sin(2 * a)), 2) * 0 - 0.05 * Math.pow(Math.abs(Math.cos(2 * a)), 4) * r), falte = 0.035 * Math.sin(a * 22 + r * 3) * Math.pow(r, 5); p.setXYZ(i, (x / r) * s * 4.6, Math.sign(z) * Math.pow(Math.abs(z), 0.85) * 1.15 + falte * 3, (y / r) * s * 2.6); }
  g.computeVertexNormals(); return gruppe(netz(g, phys({ color: "#e9e6e1", roughness: 0.85, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color("#ffffff") })));
};

export const globus = () => {
  const zeichne = (land: string, meer: string, eu: string) => bild(2048, 1024, (c) => {
    c.fillStyle = meer; c.fillRect(0, 0, 2048, 1024);
    const ringe = (f: string) => { c.fillStyle = f; for (const r of LAND as [number, number][][]) { c.beginPath(); r.forEach(([x, y], i) => (i ? c.lineTo : c.moveTo).call(c, ((x + 180) / 360) * 2048, ((90 - y) / 180) * 1024)); c.fill(); } };
    ringe(land); c.save(); c.beginPath(); [[-25, 72], [42, 72], [42, 47], [28, 41], [27, 35], [11, 36.6], [-6, 35.9], [-12, 36], [-25, 60]].forEach(([x, y], i) => (i ? c.lineTo : c.moveTo).call(c, ((x + 180) / 360) * 2048, ((90 - y) / 180) * 1024)); c.clip(); ringe(eu); c.restore();
    c.strokeStyle = "rgba(128,128,128,.28)"; c.lineWidth = 1.5; for (let i = 0; i < 24; i++) { c.beginPath(); c.moveTo(i * 85.33, 0); c.lineTo(i * 85.33, 1024); c.stroke(); } for (let i = 1; i < 12; i++) { c.beginPath(); c.moveTo(0, i * 85.33); c.lineTo(2048, i * 85.33); c.stroke(); }
  });
  return gruppe(netz(new THREE.SphereGeometry(1, 96, 64), phys({ map: zeichne("#e8e8e6", "#0d0e10", "#e0161c"), bumpMap: zeichne("#fff", "#000", "#fff"), bumpScale: 3, roughness: 0.32, clearcoat: 0.8 })));
};

export const mikrofon = (ring = "#d7141a") => {
  const n = bild(256, 256, (c) => { c.fillStyle = "#555"; c.fillRect(0, 0, 256, 256); c.strokeStyle = "#fff"; c.lineWidth = 3; for (let i = -256; i < 512; i += 10) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 256, 256); c.moveTo(i + 256, 0); c.lineTo(i, 256); c.stroke(); } }, false); n.wrapS = n.wrapT = THREE.RepeatWrapping; n.repeat.set(4, 2);
  const s = phys({ color: "#141416", roughness: 0.4, metalness: 0.4 });
  return gruppe(netz(new THREE.SphereGeometry(0.78, 48, 32), phys({ color: "#a9adb2", metalness: 1, roughness: 0.32, bumpMap: n, bumpScale: 6 })), netz(new THREE.CylinderGeometry(0.8, 0.8, 0.2, 48), metall(), 0, -0.1), netz(dreh([[0, -0.55], [0.62, -0.55], [0.66, -0.75], [0.52, -1.3], [0.36, -7], [0, -7]]), s), netz(new THREE.CylinderGeometry(0.56, 0.53, 0.3, 48), phys({ color: ring, roughness: 0.35 }), 0, -1.35));
};

/** Schere, geschlossen senkrecht nach oben; Klingen einzeln drehbar */
export class Schere {
  g = new THREE.Group(); h: THREE.Group[] = [];
  constructor() {
    const m = metall("#dfe2e5", 0.14), k = phys({ color: "#121213", roughness: 0.35, clearcoat: 0.6 });
    for (const s of [1, -1]) {
      const f = new THREE.Shape(); f.moveTo(-0.42 * s, -0.7); f.lineTo(0.3 * s, -0.7); f.lineTo(0.42 * s, 0.4); f.quadraticCurveTo(0.36 * s, 4, 0.02 * s, 6.6); f.lineTo(-0.06 * s, 6.5); f.lineTo(-0.1 * s, 0.5); f.closePath();
      const kl = netz(new THREE.ExtrudeGeometry(f, { depth: 0.1, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 }), m, 0, 0, s > 0 ? 0.02 : -0.16), ring = netz(new THREE.TorusGeometry(0.85, 0.2, 20, 48), k, -s * 1.05, -3.7); ring.scale.set(0.85, 1.25, 1);
      const q = gruppe(kl, stange(v(-0.05 * s, -0.5), v(-0.75 * s, -2.7), 0.23, k), ring); this.h.push(q); this.g.add(q);
    }
    this.g.add(netz(new THREE.CylinderGeometry(0.2, 0.2, 0.45, 32).rotateX(Math.PI / 2), metall("#888", 0.3)));
  }
  setze(w: number) { this.h[0].rotation.z = -w; this.h[1].rotation.z = w; }
}

export const lutscher = () => {
  const t = bild(1024, 1024, (c) => { c.translate(512, 512); c.fillStyle = "#fafafa"; c.fillRect(-512, -512, 1024, 1024); const D = c.createImageData(1024, 1024); for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) { const r = Math.hypot(x - 512, y - 512) / 512, a = Math.atan2(y - 512, x - 512), k = klemm(Math.sin(a * 4 + r * 17) * 5 + 0.5); D.data.set([250 - k * 30, 248 - k * 226, 246 - k * 220, 255], (y * 1024 + x) * 4); } c.putImageData(D, 0, 0); });
  const g = dreh([[0, -0.42], [1.7, -0.42], [2.05, -0.28], [2.2, 0], [2.05, 0.28], [1.7, 0.42], [0, 0.42]], 96), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + p.getX(i) / 4.4, 0.5 + p.getZ(i) / 4.4); g.rotateX(Math.PI / 2);
  return gruppe(netz(g, phys({ map: t, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 })), stange(v(0, -2.1), v(0, -8), 0.14, phys({ color: "#f3f3f1", roughness: 0.6 })));
};

export const tuete = (art: number) => {
  const f = ["#111112", "#f4f4f2", "#d5141a"][art % 3], m = phys({ color: f, roughness: 0.42, clearcoat: 0.35, side: THREE.DoubleSide }), w = 2.5, h = 3.1, t = 1.05, g = new THREE.Group();
  const s = new THREE.BufferGeometry(), P: number[] = [], falz = (x: number, y: number, z: number) => P.push(x, y, z);
  const viereck = (a: number[], b: number[], c: number[], d: number[]) => [a, b, c, a, c, d].forEach(([x, y, z]) => falz(x, y, z));
  const [x, y, z] = [w / 2, h / 2, t / 2], ein = 0.3;
  viereck([-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]); viereck([x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]); viereck([-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]);
  for (const q of [1, -1]) { viereck([q * x, -y, z], [q * (x - 0.02), -y, 0], [q * (x - ein), y, 0], [q * x, y, z]); viereck([q * (x - 0.02), -y, 0], [q * x, -y, -z], [q * x, y, -z], [q * (x - ein), y, 0]); }
  s.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); s.computeVertexNormals(); g.add(netz(s, m));
  const seil = phys({ color: art % 3 === 1 ? "#111" : "#e9e9e6", roughness: 0.7 });
  for (const q of [1, -1]) g.add(netz(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(-0.55, y - 0.25, q * z), v(-0.5, y + 0.6, q * z * 0.8), v(0, y + 1.1, q * z * 0.6), v(0.5, y + 0.6, q * z * 0.8), v(0.55, y - 0.25, q * z)]), 40, 0.05, 10), seil));
  return g;
};

/** Sektflasche mit Mündung bei y = 0 (steht nach unten), Korken einzeln */
export const flasche = () => {
  const gl = phys({ color: "#07110b", roughness: 0.06, clearcoat: 1, metalness: 0.1 }), gold = metall("#caa14d", 0.34), k = netz(dreh([[0, 0.95], [0.38, 0.92], [0.46, 0.7], [0.4, 0.42], [0.27, 0.3], [0.25, -0.4], [0, -0.4]], 40), phys({ color: "#b98d5c", roughness: 0.9 }));
  const et = bild(1024, 512, (c) => { c.fillStyle = "#f3f1ea"; c.fillRect(0, 0, 1024, 512); c.strokeStyle = "#111"; c.lineWidth = 8; c.strokeRect(20, 24, 984, 464); c.fillStyle = "#111"; c.textAlign = "center"; c.font = "210px Bebas"; c.fillText("POP", 256, 300); c.fillText("POP", 768, 300); c.font = "60px Bebas"; c.fillText("BRUT", 256, 400); c.fillText("BRUT", 768, 400); });
  const f = gruppe(netz(dreh([[0, 0], [0.33, 0], [0.4, -0.05], [0.4, -0.3], [0.33, -0.36], [0.36, -1.6], [0.5, -2.6], [1.05, -4], [1.25, -5], [1.25, -9.4], [1.1, -9.7], [0, -9.7]], 72), gl), netz(dreh([[0.42, -0.36], [0.375, -0.42], [0.385, -1.6], [0.53, -2.6], [0.7, -3.05]], 72), gold), netz(new THREE.CylinderGeometry(1.265, 1.265, 2.4, 72, 1, true), phys({ map: et, roughness: 0.6 }), 0, -6.8));
  return { f, k };
};

export const polaroid = (i: number) => {
  const t = bild(512, 620, (c) => {
    c.fillStyle = "#f5f4f0"; c.fillRect(0, 0, 512, 620); const g = c.createLinearGradient(0, 36, 0, 470); g.addColorStop(0, "#050506"); g.addColorStop(1, "#33363b"); c.fillStyle = g; c.fillRect(34, 36, 444, 440); c.save(); c.beginPath(); c.rect(34, 36, 444, 440); c.clip();
    for (let k = 0; k < 26; k++) { const x = 34 + zuf(i * 50 + k) * 444, y = 60 + zuf(i * 70 + k + 9) * 300, r = 8 + zuf(k + i) * 38, q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${0.15 + 0.5 * zuf(k * 3 + i)})`); q.addColorStop(0.8, "rgba(230,235,240,.14)"); q.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    c.fillStyle = "#020203"; c.beginPath(); c.moveTo(34, 476); for (let k = 0; k <= 22; k++) c.lineTo(34 + k * 20.2, 476 - 60 - zuf(i * 11 + k) * 130); c.lineTo(478, 476); c.fill(); c.restore();
  });
  const r = phys({ color: "#efeeea", roughness: 0.6 }); return netz(new THREE.BoxGeometry(2.2, 2.66, 0.05), [r, r, r, r, phys({ map: t, roughness: 0.25, clearcoat: 0.6 }), r]);
};

/** Adler von vorn/unten: Schwingen aus zwei Gliedern mit gespreizten Handschwingen */
export class Adler {
  g = new THREE.Group(); private i: THREE.Group[] = []; private a: THREE.Group[] = [];
  constructor() {
    const m = phys({ color: "#08080a", roughness: 0.7, side: THREE.DoubleSide }), hell = phys({ color: "#e9e7e2", roughness: 0.7 });
    const kopf = netz(new THREE.SphereGeometry(0.34, 32, 24), hell, 0, 1.25, 0.1); kopf.scale.set(1, 1.25, 1);
    const schnabel = netz(new THREE.ConeGeometry(0.13, 0.45, 20), phys({ color: "#d9a520", roughness: 0.4 }), 0, 1.72, 0.12), leib = netz(dreh([[0, -1.7], [0.3, -1.4], [0.5, -0.5], [0.52, 0.2], [0.38, 0.9], [0.25, 1.2], [0, 1.3]], 40), m); leib.scale.z = 0.75;
    const sw = new THREE.Shape(); sw.moveTo(-0.15, -1.2); for (let k = 0; k <= 6; k++) { const w = -2.2 + (k / 6) * 1.26; sw.lineTo(Math.cos(w) * 1.55, -1.2 + Math.sin(w) * 1.55 + 0.12); sw.lineTo(Math.cos(w + 0.1) * 1.38, -1.2 + Math.sin(w + 0.1) * 1.38 + 0.12); } sw.lineTo(0.15, -1.2); sw.closePath();
    this.g.add(leib, kopf, schnabel, netz(new THREE.ShapeGeometry(sw, 8), hell));
    for (const s of [1, -1]) {
      const x = new THREE.Shape(); x.moveTo(0, 0.75); x.quadraticCurveTo(1.2, 1.35, 2.5, 1.05); x.lineTo(2.5, -0.55); for (let k = 0; k < 7; k++) { x.quadraticCurveTo(2.35 - k * 0.36, -0.85 - k * 0.02, 2.2 - k * 0.36, -0.55 - 0.02 * k); } x.lineTo(0, -0.5); x.closePath();
      const y = new THREE.Shape(); y.moveTo(0, 1.05); y.quadraticCurveTo(1, 0.95, 1.5, 0.75); const n = 7; for (let k = 0; k < n; k++) { const w = 0.32 - k * 0.3, l = 2.5 - Math.abs(k - 1.6) * 0.22, bx = 0.95 - k * 0.12, by = 0.62 - k * 0.17; y.lineTo(bx + Math.cos(w + 0.05) * l * 0.94, by + Math.sin(w + 0.05) * l * 0.94); y.lineTo(bx + Math.cos(w) * l, by + Math.sin(w) * l); y.lineTo(bx + Math.cos(w - 0.07) * l * 0.93, by + Math.sin(w - 0.07) * l * 0.93); y.lineTo(bx + Math.cos(w - 0.13) * l * 0.52, by + Math.sin(w - 0.13) * l * 0.52); } y.lineTo(0, -0.62); y.closePath();
      const o = { depth: 0.05, bevelEnabled: false, curveSegments: 6 }, a = gruppe(netz(new THREE.ExtrudeGeometry(y, o), m)), i = gruppe(netz(new THREE.ExtrudeGeometry(x, o), m), a); a.position.set(2.42, 0, 0); const h = gruppe(i); h.position.set(s * 0.2, 0.1, 0); h.scale.x = s; this.g.add(h); this.i.push(i); this.a.push(a);
    }
  }
  setze(t: number) { const f = Math.sin(t); for (const i of this.i) i.rotation.y = -0.15 - f * 0.6; for (const a of this.a) a.rotation.y = 0.2 - Math.sin(t - 0.9) * 0.55; }
}

export interface PistolenDaten { b: number; h: number; schlitten: { aussen: number[][]; loch: number[][][] }; griff: { aussen: number[][]; loch: number[][][] } }
/** Pistole aus dem Foto: Umriss ausgezogen, Bild auf beiden Seiten, Schlitten beweglich; Lauf zeigt nach −x, Mündung im Ursprung */
export class Pistole {
  g = new THREE.Group(); schlitten: THREE.Mesh; feuer: THREE.Group; huelse;
  constructor(d: PistolenDaten, foto: HTMLImageElement) {
    const k = 8 / d.b, t = new THREE.Texture(foto); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
    const teil = (q: PistolenDaten["griff"], dick: number) => {
      const f = new THREE.Shape(q.aussen.map(([x, y]) => new THREE.Vector2(x * k, -y * k))); for (const l of q.loch) f.holes.push(new THREE.Path(l.map(([x, y]) => new THREE.Vector2(x * k, -y * k))));
      const g = new THREE.ExtrudeGeometry(f, { depth: dick - 0.24, bevelSize: 0.06, bevelThickness: 0.12, bevelOffset: -0.06, bevelSegments: 4 }); g.translate(0, 0.11 * d.h * k, -(dick - 0.24) / 2);
      const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 8, 1 + (p.getY(i) - 0.11 * d.h * k) / (d.h * k));
      return netz(g, phys({ map: t, bumpMap: t, bumpScale: 1.5, metalness: 0.45, roughness: 0.36, color: "#ffffff" }));
    };
    this.schlitten = teil(d.schlitten, 0.95); this.g.add(this.schlitten, teil(d.griff, 1.05), netz(new THREE.CylinderGeometry(0.21, 0.21, 0.5, 32, 1, true).rotateZ(Math.PI / 2), metall("#777", 0.3), 0.12, 0), netz(new THREE.CircleGeometry(0.2, 32).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0 }), -0.05, 0));
    const stern = (n: number, saat: number) => bild(512, 512, (c) => { c.translate(256, 256); for (const [r, f] of [[250, "rgba(255,120,20,.55)"], [205, "rgba(255,190,70,.9)"], [140, "#fff6d8"]] as [number, string][]) { c.fillStyle = f; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / n) * Math.PI, q = r * (i % 2 ? 0.3 : 0.62 + 0.38 * zuf(i + saat)); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); } });
    const fl = (n: number, s: number) => new THREE.MeshBasicMaterial({ map: stern(n, s), transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    this.feuer = gruppe(new THREE.Mesh(new THREE.PlaneGeometry(5, 3.6), fl(9, 3)), new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateY(1.1), fl(7, 9))); this.feuer.position.x = -1.6; this.g.add(this.feuer);
    this.huelse = netz(dreh([[0, 0], [0.13, 0], [0.13, 0.06], [0.1, 0.09], [0.13, 0.12], [0.13, 0.6], [0.1, 0.6], [0.1, 0.15], [0, 0.15]], 28), metall("#d2a03c", 0.22));
  }
  /** Zeit seit dem letzten Schuss */
  setze(x: number) { const z = x < 0 ? 0 : x < 0.03 ? x / 0.03 : Math.max(0, 1 - (x - 0.05) / 0.09); this.schlitten.position.x = 1.15 * klemm(z); this.feuer.visible = x >= 0 && x < 0.05; this.feuer.scale.setScalar(0.75 + 9 * Math.max(0, x)); this.feuer.rotation.x = x * 40; }
}

/** weiche Rauchballen */
export const rauchbild = () => bild(256, 256, (c) => { for (let i = 0; i < 60; i++) { const a = zuf(i) * 6.28, r = zuf(i + 99) * 62, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, q = 24 + zuf(i + 50) * 36, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, "rgba(255,255,255,.12)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 256, 256); } });
