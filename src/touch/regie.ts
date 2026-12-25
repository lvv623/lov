/** Szenen: Buchstaben als Körper, dazu Gegenstände, die mit den Wörtern zusammenstoßen */
import * as THREE from "three";
import { Font, type FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { klemm, misch, plopp, stoss, weich, zuf } from "../atemweg/physik";
import { Adler, auge, bild, flasche, fussball, globus, kissen, kruecke, lutscher, mikrofon, Pistole, type PistolenDaten, polaroid, presse, rauchbild, Schere, tuete, Waage } from "./dinge";
import SCHRIFT from "./schrift.json";

type Art = "schnitt" | "wisch" | "ruck";
interface Satz { id: string; von: number; hell: number; reihen: { g: number; w: [string, number][] }[]; kam: [number, number, number, Art, number?, number?][]; inv?: number[] }
interface Buchstabe { n: THREE.Mesh; x: number; y: number; s: number; b: number; wort: number; i: number; nr: number }
interface Wort { t: number; x: number; y: number; b: number; h: number; z: Buchstabe[] }
interface Szene extends Satz { g: THREE.Group; wo: Wort[] }

const V = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z), W = 1080, H = 1920, VERSAL = 0.7;
const raus = (x: number) => 1 - Math.pow(1 - klemm(x), 4), sanft = (x: number) => { const k = klemm(x); return k * k * k * (k * (k * 6 - 15) + 10); };
const schweb = (t: number, n: number) => (Math.sin(t * 1.9 + n * 7.3) + 0.6 * Math.sin(t * 3.1 + n * 3.1) + 0.3 * Math.sin(t * 5.3 + n * 11.7)) / 1.9;
/** Bass aus dem Lied gemessen: Zeit, Stärke */
const BASS: [number, number][] = [[3.54, 1], [5.06, 0.8], [5.72, 0.6], [6.42, 0.6], [7.08, 1], [8.8, 0.6], [9.28, 0.8], [9.94, 0.5], [10.61, 1], [11.05, 0.4], [11.49, 0.4], [12.14, 0.8], [12.81, 0.8], [13.44, 0.9], [14.14, 1], [14.56, 0.4], [16.35, 0.8], [17.01, 0.7], [17.67, 1], [18.99, 0.7], [19.88, 0.7], [20.54, 0.7], [21.19, 1], [22.52, 0.6], [22.92, 0.6], [23.41, 0.7], [24.06, 0.7], [24.73, 1], [25.54, 0.6], [26.44, 0.9], [26.94, 0.5], [27.59, 0.6], [28.25, 0.9], [29.59, 0.7], [30.04, 0.9]];
const SCHUSS = [13.44, 14.14, 14.56], LEER = V(0, -99);

export class Regie {
  r: THREE.WebGLRenderer; private s = new THREE.Scene(); private k = new THREE.PerspectiveCamera(30, W / H, 1, 120);
  private vorn = new THREE.MeshBasicMaterial({ toneMapped: false }); private seite = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.1 }); private rot = new THREE.MeshBasicMaterial({ color: "#e3141b", toneMapped: false }); private rotSeite = new THREE.MeshStandardMaterial({ color: "#5c0508", roughness: 0.5 });
  private oben; private unten; private schnitt = [new THREE.Plane(V(0, 1), 0), new THREE.Plane(V(0, -1), 0)];
  private szenen: Szene[] = []; private wand; private licht; private d: Record<string, THREE.Object3D> = {};
  private waage = new Waage(); private schere = new Schere(); private adler = new Adler(); private pistole!: Pistole; private teil; private nebel: THREE.Sprite[] = [];
  constructor(c: HTMLCanvasElement) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true })); r.setSize(W, H, false); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.localClippingEnabled = true;
    // Studio aus Leuchtflächen, nur für Spiegelungen
    const st = new THREE.Scene(); st.background = new THREE.Color(0.035, 0.036, 0.04);
    for (const [x, y, z, b, h, i] of [[-7, 3, 5, 3, 9, 14], [7, 4, 3, 2, 10, 18], [0, 9, 2, 9, 3, 9], [2, -7, 5, 8, 1.5, 2], [-3, 2, -9, 10, 2, 5], [1, 1, 11, 2.2, 5, 5]]) { const n = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i * 1.03), side: THREE.DoubleSide })); n.position.set(x, y, z); n.lookAt(0, 0, 0); st.add(n); }
    this.s.environment = new THREE.PMREMGenerator(r).fromScene(st, 0.02).texture;
    this.licht = new THREE.DirectionalLight(0xffffff, 1.6); this.licht.castShadow = true; this.licht.shadow.mapSize.set(2048, 2048); this.licht.shadow.radius = 9; this.licht.shadow.normalBias = 0.04; const q = this.licht.shadow.camera; q.left = -9; q.right = 9; q.top = 13; q.bottom = -13; q.far = 60; this.s.add(this.licht, this.licht.target);
    this.wand = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.3 })); this.wand.position.z = -1.9; this.wand.receiveShadow = true; this.s.add(this.wand);
    this.oben = [this.vorn.clone(), this.seite.clone()]; this.unten = [this.vorn.clone(), this.seite.clone()]; this.oben.forEach((m) => (m.clippingPlanes = [this.schnitt[0]])); this.unten.forEach((m) => (m.clippingPlanes = [this.schnitt[1]]));
    this.teil = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 420); this.teil.frustumCulled = false; this.teil.castShadow = true; this.s.add(this.teil);
    const rb = rauchbild(); for (let i = 0; i < 16; i++) { const n = new THREE.Sprite(new THREE.SpriteMaterial({ map: rb, transparent: true, depthWrite: false })); this.nebel.push(n); this.s.add(n); }
  }
  async lade() {
    const holen = async (p: string) => (await fetch(staticFile(p))).json(), foto = new Image(); foto.src = staticFile("touch/pistole.png"); await foto.decode();
    const sch = new FontFace("Bebas", `url(${staticFile("sera/bebas.woff2")})`); await sch.load(); (document.fonts as unknown as Set<FontFace>).add(sch);
    const gl = new GLTFLoader(), [saetze, pd, ka, br] = await Promise.all([holen("touch/worte.json") as Promise<Satz[]>, holen("touch/pistole.json") as Promise<PistolenDaten>, gl.loadAsync(staticFile("touch/kamera.glb")), gl.loadAsync(staticFile("touch/brille.glb"))]);
    this.schrift(saetze);
    this.pistole = new Pistole(pd, foto);
    const passend = (o: THREE.Object3D, gross: number) => { const b = new THREE.Box3().setFromObject(o), m = b.getCenter(V(0, 0)), d = b.getSize(V(0, 0)), g = new THREE.Group(); o.position.sub(m); g.add(o); g.scale.setScalar(gross / Math.max(d.x, d.y, d.z)); g.traverse((n) => { n.castShadow = true; }); const a = new THREE.Group(); a.add(g); return a; };
    br.scene.traverse((n) => { const m = (n as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined; if (m && /lens/.test(m.name)) (n as THREE.Mesh).material = new THREE.MeshPhysicalMaterial({ color: "#050506", roughness: 0.04, metalness: 0.2, clearcoat: 1, side: THREE.DoubleSide }); else if (m) { m.transmission = 0; m.color.set("#0b0b0c"); m.roughness = 0.2; m.clearcoat = 1; } });
    const fl = flasche(), D = this.d;
    Object.assign(D, { ball: fussball(), auge1: auge(), auge2: auge(), presse: presse(), kruecke: kruecke(), brille: passend(br.scene, 8), adler: this.adler.g, pistole: this.pistole.g, kissen: kissen(), waage: this.waage.g, globus: globus(), kamera: passend(ka.scene, 13), schere: this.schere.g, lutscher: lutscher(), flasche: fl.f, korken: fl.k });
    for (let i = 0; i < 5; i++) D[`mikro${i}`] = mikrofon(["#d7141a", "#f2f2f0", "#d7141a", "#3a3d42", "#f2f2f0"][i]);
    for (let i = 0; i < 6; i++) D[`foto${i}`] = polaroid(i);
    for (let i = 0; i < 3; i++) { D[`tuete${i}`] = tuete(i); D[`huelse${i}`] = this.pistole.huelse.clone(); }
    // Echo-Schrift für Wiederholungen in Reihen
    for (const [n, id] of [["echo", "brille"]]) { const z = this.szenen.find((x) => x.id === id)!, w = z.wo[z.wo.length - 1], text = saetze.find((x) => x.id === id)!.reihen.at(-1)!.w[0][0]; const t = bild(1024, 420, (c) => { c.font = "400px Bebas"; c.textAlign = "center"; c.lineWidth = 5; c.strokeStyle = "#fff"; const b = c.measureText(text).width; c.translate(512, 350); c.scale(1000 / b, 1); c.strokeText(text, 0, 0); }), g = new THREE.Group(); for (let i = -4; i <= 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w.b * 1.024, w.h * 1.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false })); p.position.set(w.x, w.y + i * w.h * 1.35, -0.6); g.add(p); } D[n] = g; }
    for (const o of Object.values(D)) this.s.add(o);
  }
  private schrift(saetze: Satz[]) {
    const f = new Font(SCHRIFT as unknown as FontData), lager = new Map<string, { g: THREE.BufferGeometry; m: number }>(), breite = (z: string) => (SCHRIFT.glyphs as Record<string, { ha: number }>)[z].ha / SCHRIFT.resolution;
    const form = (z: string) => { let q = lager.get(z); if (!q) { const g = new THREE.ExtrudeGeometry(f.generateShapes(z, 1), { depth: 0.13, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 14 }); const m = breite(z) / 2; g.translate(-m, -VERSAL / 2, -0.13); lager.set(z, (q = { g, m })); } return q; };
    this.szenen = saetze.map((s) => {
      const g = new THREE.Group(), wo: Wort[] = []; let y = 0, nr = 0;
      for (const r of s.reihen) {
        const lang = r.w.reduce((a, [w]) => a + [...w].reduce((b, z) => b + breite(z), 0), 0) + 0.18 * (r.w.length - 1), gr = Math.min(9.2 / lang, r.g / VERSAL); let x = (-lang * gr) / 2; const h = gr * VERSAL; y -= h / 2;
        for (const [w, t] of r.w) {
          const z: Buchstabe[] = [], x0 = x; [...w].forEach((c, i) => { const q = form(c), n = new THREE.Mesh(q.g, [this.vorn, this.seite]); n.castShadow = true; g.add(n); z.push({ n, x: x + q.m * gr, y, s: gr, b: 2 * q.m * gr, wort: wo.length, i, nr: nr++ }); x += 2 * q.m * gr; });
          wo.push({ t, x: (x0 + x) / 2, y, b: x - x0, h, z }); x += 0.18 * gr;
        }
        y -= h / 2 + 0.55;
      }
      this.s.add(g); const e: Szene = { ...s, g, wo };
      if (s.id === "waage") { const setz = (w: Wort, X: number, Y: number) => { for (const b of w.z) { b.x += X - w.x; b.y += Y - w.y; } w.x = X; w.y = Y; }; setz(wo[3], 3.1, 2.4); setz(wo[4], -3.1, 2.4); for (const w of [wo[0], wo[1], wo[2]]) setz(w, w.x, 7.2); for (const w of [wo[5], wo[6]]) setz(w, w.x, -5.9); }
      return e;
    });
  }
  private blick(s: Szene, k: Satz["kam"][number]) { let a = 99, b = -99, c = 99, d = -99; for (let i = k[1]; i <= k[2]; i++) { const w = s.wo[i]; a = Math.min(a, w.x - w.b / 2); b = Math.max(b, w.x + w.b / 2); c = Math.min(c, w.y - w.h / 2); d = Math.max(d, w.y + w.h / 2); } return { x: (a + b) / 2, y: (c + d) / 2 + (k[5] ?? 0), f: Math.min((k[4] ?? 9.2) / (b - a), 15.5 / (d - c)) }; }
  private fahrt(s: Szene, t: number) {
    let p = this.blick(s, s.kam[0]), fokus = s.kam[0], i = s.von, ruck = 0, eile = 0;
    for (const k of s.kam) {
      const z = this.blick(s, k), zu = (e: number, buckel = 1) => ({ x: p.x + (z.x - p.x) * e, y: p.y + (z.y - p.y) * e, f: p.f * Math.pow(z.f / p.f, klemm(e)) * buckel });
      if (k[3] === "schnitt") { if (t >= k[0]) { p = z; fokus = k; ruck = 0.04 * (1 - raus((t - k[0]) / 0.14)); i = k[0]; eile = 0; } }
      else if (k[3] === "wisch") { const q = (t - k[0] + 0.12) / 0.24; if (q > 0) { p = zu(sanft(q) + (q > 1 ? Math.exp(-(q - 1) * 3) * Math.sin((q - 1) * 7) * 0.02 : 0), 1 - 0.14 * Math.sin(Math.PI * klemm(q))); fokus = k; ruck = 0; i = k[0]; eile = Math.sin(Math.PI * klemm(q)); } }
      else if (t >= k[0] - 0.03) { const q = t - k[0] + 0.03; p = zu(raus(q / 0.12)); fokus = k; ruck = 0.09 * Math.exp(-q * 9) * klemm(q / 0.05); i = k[0]; eile = Math.exp(-q * 12); }
    }
    return { x: p.x, y: p.y, f: p.f * (1 + ruck) * (1 + 0.05 * (1 - Math.exp(-0.9 * Math.max(0, t - i)))), fokus, eile, seit: i };
  }
  /** Stelle [Zeit] in Schnitten für die Bewegungsunschärfe */
  anfang(t: number) { const s = this.szenen.findLast((x) => t >= x.von); return s ? Math.max(s.von, ...s.kam.filter((k) => k[3] === "schnitt" && k[0] <= t).map((k) => k[0])) : 0; }
  hell(t: number) { const s = this.szenen.findLast((x) => t >= x.von); return s ? (s.hell + (s.inv ?? []).filter((x) => t >= x - 0.03).length) % 2 : 0; }

  /** zeichnet Zeitpunkt t; Rückgabe: wie viel sich gerade bewegt (0–1) und Aufhellung */
  zeichne(t: number) {
    const s = this.szenen.findLast((x) => t >= x.von) ?? this.szenen[0], hell = this.hell(t), D = this.d;
    for (const x of this.szenen) x.g.visible = x === s;
    for (const o of Object.values(D)) { o.visible = false; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); }
    this.teil.count = 0; for (const n of this.nebel) n.visible = false;
    const farbe = hell ? 0x000000 : 0xffffff, f = this.fahrt(s, t); let bass = 0; for (const [a, k] of BASS) if (t >= a) bass += k * Math.exp(-(t - a) * 9);
    for (const m of [this.vorn, this.oben[0], this.unten[0]]) (m as THREE.MeshBasicMaterial).color.set(farbe); for (const m of [this.seite, this.oben[1], this.unten[1]]) (m as THREE.MeshStandardMaterial).color.set(hell ? "#26282b" : "#74777c");
    this.s.background = new THREE.Color(hell ? "#ffffff" : "#000000"); (this.wand.material as THREE.ShadowMaterial).opacity = hell ? 0.2 : 0;
    // Grundzustand der Buchstaben: aufspringen, leicht zittern, außerhalb des Ausschnitts verschwinden
    for (const w of s.wo) for (const b of w.z) {
      const drin = b.wort >= f.fokus[1] && b.wort <= f.fokus[2], vor = s.kam.some((k) => k[3] === "wisch" && k[1] === b.wort) ? 0.15 : 0.02, an = t - w.t + vor, n = b.nr + s.von;
      b.n.visible = an >= 0 && (drin || (f.fokus[3] !== "schnitt" && t < f.fokus[0] + 0.08)); b.n.material = [this.vorn, this.seite];
      b.n.position.set(b.x + schweb(t * 1.25, n) * 0.02 * b.s, b.y + schweb(t * 1.1, n + 40) * 0.02 * b.s, 0); b.n.rotation.set(0, 0, schweb(t * 1.05, n + 80) * 0.014); b.n.scale.setScalar(b.s * (1 + (vor > 0.1 ? 0 : 0.16 * (1 - raus(an / 0.12)))));
    }
    const z = this.spiel(s, t, f, bass);
    // Kamera: Schweben wie in der Vorlage, Stoß auf dem Bass, Neigung im Wisch
    const ru = z.stoss + bass * 0.35, zoom = f.f * (1 + bass * 0.018), ab = 9.6 / Math.tan(Math.PI / 12) / zoom, c = this.k;
    const wx = schweb(t, 1) * 0.045 + f.eile * 0.05, wy = schweb(t * 0.9, 2) * 0.03;
    c.position.set(f.x + (Math.sin(wx + z.gier) * ab) , f.y + Math.sin(wy) * ab, Math.cos(wx + z.gier) * ab); c.up.set(Math.sin(schweb(t * 0.8, 3) * 0.022 + z.rolle), 1, 0);
    const zi = V(f.x + (schweb(t * 0.9, 5) * 0.08 + Math.sin(t * 71) * 0.07 * ru) / zoom, f.y + (schweb(t * 0.8, 6) * 0.1 + Math.sin(t * 83 + 1) * 0.09 * ru) / zoom, 0); c.lookAt(zi); c.near = Math.max(0.5, ab - 25); c.far = ab + 25; c.updateProjectionMatrix();
    this.licht.position.set(f.x - 7, f.y + 11, 16); this.licht.target.position.set(f.x, f.y, 0); this.licht.target.updateMatrixWorld();
    this.r.render(this.s, c);
    return { eile: Math.max(f.eile, z.eile), blitz: z.blitz };
  }
  private zeig(n: string, p: THREE.Vector3, gr = 1, r: [number, number, number] = [0, 0, 0]) { const o = this.d[n]; o.visible = true; o.position.copy(p); o.scale.setScalar(gr); o.rotation.set(...r); return o; }
  /** freier Flug eines Buchstabens */
  private flug(b: Buchstabe, x: number, v: THREE.Vector3, g = 30, dreh = 8) { if (x <= 0) return; const p = b.n.position; p.x += v.x * x; p.y += v.y * x - (g / 2) * x * x; p.z += v.z * x; b.n.rotation.set((zuf(b.nr + 1) - 0.5) * dreh * x, (zuf(b.nr + 2) - 0.5) * dreh * x, (zuf(b.nr + 3) - 0.5) * dreh * x); }
  private koerner(n: number, farbe: THREE.ColorRepresentation, f: (i: number) => { p: THREE.Vector3; s: number }) { const m = new THREE.Matrix4(); (this.teil.material as THREE.MeshStandardMaterial).color.set(farbe); this.teil.count = n; for (let i = 0; i < n; i++) { const { p, s } = f(i); m.makeScale(s, s, s).setPosition(p); this.teil.setMatrixAt(i, m); } this.teil.instanceMatrix.needsUpdate = true; }
  private rauch(x: number, ort: THREE.Vector3, n: number, farbe: number, deck: number, zug: THREE.Vector3, weit = 1) { if (x < 0) return; for (let i = 0; i < n; i++) { const q = this.nebel[i], a = x - i * 0.035; if (a < 0) continue; q.visible = true; const w = 1 - Math.exp(-a * 3); q.position.copy(ort).addScaledVector(zug, w * (0.5 + zuf(i + 5))).add(V((zuf(i) - 0.5) * 2.4 * w * weit, a * 0.9 + (zuf(i + 9) - 0.5) * w * weit, 0.4)); q.scale.setScalar((1 + 5 * w) * weit); const m = q.material; m.color.set(farbe); m.rotation = i * 2 + a * 0.5; m.opacity = deck * klemm(a / 0.05) * Math.exp(-a * 1.6); } }

  private spiel(s: Szene, t: number, f: { x: number; y: number; f: number }, bass: number) {
    const o = { stoss: 0, blitz: 0, eile: 0, gier: 0, rolle: 0 }, w = s.wo, x = t - s.von, D = this.d, alle = (i: number, g: (b: Buchstabe, k: number) => void) => w[i].z.forEach(g);
    const hieb = (a: number, k: number) => { if (t >= a) { o.stoss += k * stoss(t - a, 0.28); o.eile = Math.max(o.eile, Math.exp(-(t - a) * 14)); } };
    switch (s.id) {
      case "yo": {
        // Ruhe vor dem Einsatz, auf den ersten Bass zerspringt das Wort nach vorn
        alle(0, (b) => { b.n.rotation.y = Math.sin(t * 3 + b.i) * 0.12; this.flug(b, t - 3.54, V((b.i - 0.5) * 9, 5 * (zuf(b.nr) - 0.2), 34), 12, 14); }); hieb(3.54, 1.3); if (t > 3.54) o.eile = 1; o.blitz = t >= 3.54 ? 0.8 * Math.exp(-(t - 3.54) * 22) : 0;
        this.koerner(t > 3.54 ? 140 : 0, "#ffffff", (i) => { const a = zuf(i) * 6.28, q = (t - 3.54) * (5 + 22 * zuf(i + 7)); return { p: V(w[0].x + Math.cos(a) * q, w[0].y + Math.sin(a) * q * 1.3, q * 0.4), s: 0.05 + 0.09 * zuf(i + 3) }; });
        break;
      }
      case "ball": {
        // der Ball springt von Wort zu Wort, das getroffene Wort federt ein
        const P = w.map((q) => ({ t: q.t + 0.02, x: q.x, y: q.y + q.h / 2 })), R = 1.05, i = P.findLastIndex((q) => t >= q.t), a = i < 0 ? { t: 3.75, x: P[0].x - 5, y: P[0].y + 4 } : P[i], b = P[i + 1];
        if (b) { const T = b.t - a.t, k = (t - a.t) / T, ho = i < 0 ? 0 : 0.5 * 90 * T * T * 0.55 + 0.5; this.zeig("ball", V(misch(a.x, b.x, k), misch(a.y, b.y, k) + R + 4 * ho * k * (1 - k) + (i < 0 ? -4 * k * k + 4 * k * k : 0), 0.4), R, [t * 6, 0.4, -t * 9]); }
        else { const k = t - a.t; this.zeig("ball", V(a.x + k * 3, a.y + R + 7 * k - 4 * k * k, 0.4 + 70 * k * k + 14 * k), R, [t * 6, 0.4, -t * 9]); o.eile = 0.6; }
        o.eile = Math.max(o.eile, 0.3); w.forEach((q, j) => { const k = t - q.t - 0.02; if (k > 0) alle(j, (l) => { l.n.position.y -= 0.42 * Math.exp(-k * 11) * Math.cos(k * 32) * (1 - 0.35 * Math.abs(l.x - q.x)); l.n.rotation.z += 0.12 * Math.exp(-k * 9) * Math.sin(k * 30) * Math.sign(l.x - q.x); }); });
        hieb(5.27, 1); break;
      }
      case "auge": {
        // zwei Augen anstelle der Buchstaben, sie springen umher
        const l = w[4], k = klemm((t - 6.15) / 0.1), T = Math.floor((t - 6.17) / 0.13), bx = [0, -0.55, 0.6, 0][klemm(T, 0, 3)], by = [0, 0.15, -0.1, 0][klemm(T, 0, 3)];
        if (l.z[1].n.visible) for (const j of [1, 2]) { const b = l.z[j]; b.n.visible = false; this.zeig(`auge${j}`, V(b.x, b.y, 0.2), b.b * 0.56 * plopp(t - 6.15) * (k > 0 ? 1 : 0), [by, bx + (j === 1 ? 0.12 : -0.12), 0]).scale.y *= 1.22; }
        // Presse fährt herunter und quetscht das Wort
        const c = w[7], unt = c.y - c.h / 2, ho = c.h * misch(1, 0.3, weich(t, 7.11, 7.17)), y = t < 7.11 ? unt + c.h + 10 * Math.pow(klemm((7.11 - t) / 0.2), 1.3) : unt + ho; if (t > 6.9) { this.zeig("presse", V(c.x, y, -0.3)); alle(7, (b) => { const q = ho / c.h; b.n.scale.y *= q; b.n.scale.x *= 1 + (1 - q) * 0.13; b.n.position.y = unt + (ho * (b.y - unt)) / c.h; b.n.position.x += (b.x - c.x) * (1 - q) * 0.05; if (q < 0.9) b.n.rotation.z = (zuf(b.nr) - 0.5) * 0.09; }); }
        hieb(7.12, 1.7); if (t > 7.12) this.koerner(150, "#8a8d92", (i) => { const q = t - 7.12, r = zuf(i) > 0.5 ? 1 : -1, v = 4 + 15 * zuf(i + 2); return { p: V(c.x + r * (c.b / 2) * zuf(i + 9) + r * v * q, unt + 0.2 + zuf(i + 4) * 11 * q - 22 * q * q, 0.8 + 3 * q * zuf(i + 6)), s: 0.03 + 0.1 * zuf(i + 5) }; });
        break;
      }
      case "kruecke": {
        // das Wort humpelt; die Krücke fällt um und knallt gegen das nächste Wort
        const l = w[2], sch = (t - 7.92) / 0.2205, q = sch - Math.floor(sch), hoch = Math.floor(sch) % 2 ? 0.12 : 0.4, a = -0.1 - hoch * Math.sin(Math.PI * klemm(q * 1.3)) * 0.5; alle(2, (b) => { const dx = b.x - (l.x + l.b / 2), dy = b.y - (l.y - l.h / 2); b.n.position.set(l.x + l.b / 2 + dx * Math.cos(a) - dy * Math.sin(a), l.y - l.h / 2 + dx * Math.sin(a) + dy * Math.cos(a) + 0.35 * Math.abs(Math.sin(Math.PI * q)) * (hoch > 0.2 ? 1 : 0.3), 0); b.n.rotation.z = a; });
        const c = w[6], T = 8.8, k = t - T, nach = k > 0 ? 0.1 * Math.exp(-k * 9) * Math.abs(Math.sin(k * 24)) : 0, wi = k < 0 ? misch(0.42, 1.35, Math.pow(klemm((T - t) / 0.24), 0.8)) : 0.42 + nach; if (t > 8.5 && t >= 8.6) this.zeig("kruecke", V(c.x + 3.1, c.y - c.h / 2 - 1.1, 1), 0.98, [0, 0.35, wi]);
        if (k > 0) alle(6, (b) => { b.n.position.x -= 0.25 * Math.exp(-k * 8) * Math.cos(k * 40); b.n.rotation.z += 0.16 * Math.exp(-k * 7) * Math.sin(k * 34 + b.i); }); hieb(T, 1.1); break;
      }
      case "brille": {
        // Brille fällt auf das Wort, später auf das wiederholte Wort in Reihen
        const auf = (j: number, a: number, gr: number, dr: number) => { const q = w[j], k = t - a, y = k < 0 ? 26 * k * k + 1.5 * -k : 0.55 * Math.abs(Math.sin(k * 15)) * Math.exp(-k * 9); if (k > -0.75) this.zeig("brille", V(q.x, q.y + q.h * 0.5 + 1 + y, 1.6), gr, [0.12 + 0.3 * Math.exp(-Math.max(0, k) * 6) * Math.sin(k * 18) + (k < 0 ? k * 3 : 0), dr, (k < 0 ? -k * 1.5 : 0) - 0.05]); hieb(a, 0.7); };
        if (t < 9.5) auf(0, 9.36, 1, 0.12); else if (t > 10.4) { auf(7, 10.63, 0.94, 0.55 * Math.sin((t - 10.7) * 2.1)); if (t > 10.51) { const e = D.echo; e.visible = true; const c = w[7], hu = c.h * 1.35, rol = ((t - 10.54) * 5 + 0.6 * bass) % hu; e.children.forEach((n, i) => { n.visible = true; n.position.y = c.y + (i - 4) * hu + (rol) * (i < 4 ? -1 : 1) + (i < 4 ? -0.1 : 0.1); if (i === 4) n.visible = false; ((n as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(this.hell(t) ? 0 : 0xffffff); ((n as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = klemm(1.15 - Math.abs(i - 4) * 0.16) * klemm((Math.abs(n.position.y - c.y) - c.h * 0.7) / 0.6 ); }); } }
        for (const a of [11.05, 11.49]) hieb(a, 0.5); break;
      }
      case "adler": {
        const c = w[2], k = klemm((t - 11.95) / 0.8), e = k * k; if (k > 0) { this.adler.setze(t * 15); this.zeig("adler", V(c.x + misch(5.5, -1.2, Math.sqrt(k)), c.y + misch(-13, 5.5, k) , 1.5 + e * 9), 1.15 + e * 0.5, [-0.5 + 0.2 * k, 0.15, misch(0.5, 0.12, k)]); o.eile = 0.35; }
        this.koerner(0, 0, () => ({ p: LEER, s: 0 })); for (const j of [0, 1, 2]) alle(j, (b) => { const q = Math.exp(-Math.pow((t - 12.42 - b.i * 0.02) * 9, 2)); b.n.position.y += (j === 2 ? 0.5 : 0) * q; b.n.rotation.x -= (j === 2 ? 0.7 : 0) * q; }); break;
      }
      case "pistole": {
        // Pistole rutscht ins Bild, Schüsse auf dem Bass: Schlitten, Hülse, Mündungsrauch
        const l = SCHUSS.findLast((a) => t >= a) ?? -9, k = t - l, rs = k < 1 ? Math.exp(-k * 9) * klemm(k / 0.02) : 0, rein = 1 - raus((t - 12.72) / 0.22), P = V(f.x - 4.1 / f.f + (rein * 14) / f.f + rs * 1.1, f.y - 2.1 / f.f + rs * 0.7, 1.6), gr = 1.02 / f.f;
        this.pistole.setze(k); this.zeig("pistole", P, gr, [0.1, -0.32 + schweb(t, 4) * 0.08 + (t - 12.7) * 0.06, -0.05 - rs * 0.3 + schweb(t, 8) * 0.02]);
        SCHUSS.forEach((a, i) => { const q = t - a; if (q > 0 && q < 0.7) this.zeig(`huelse${i}`, V(P.x + 4.2 * gr + 5 * q, P.y + 0.9 * gr + 13 * q - 22 * q * q, P.z + 1 + 5 * q), 1.7 * gr, [q * 19, 0.4, q * 27]); hieb(a, 1.5); });
        if (t >= l) { const h = this.hell(t); this.rauch(k, V(P.x - 0.4, P.y, P.z), 14, h ? 0x55585c : 0xdfe3e8, h ? 0.4 : 0.5, V(-3.6, 0.6, 0.6), 0.85); o.blitz = 0.55 * Math.exp(-k * 45); this.koerner(k < 0.5 ? 60 : 0, "#ffb84d", (i) => { const v = 14 + 30 * zuf(i); return { p: V(P.x - v * k, P.y + (zuf(i + 3) - 0.5) * 16 * k - 9 * k * k, P.z + (zuf(i + 8) - 0.5) * 12 * k), s: 0.05 * (1 - k * 2) * (0.4 + zuf(i + 4)) }; }); }
        // letztes Wort in Rot
        alle(5, (b) => { b.n.material = [this.rot, this.rotSeite]; for (const a of [14.14, 14.56]) if (t > a) { b.n.position.x += 0.18 * Math.exp(-(t - a) * 10) * Math.sin((t - a) * 60 + b.i * 2); b.n.rotation.y += 0.5 * Math.exp(-(t - a) * 8) * Math.sin((t - a) * 26 + b.i); } }); break;
      }
      case "kissen": {
        const c = w[3], T = 15.9, k = t - T, ein = k > 0 ? 0.28 * (1 - Math.exp(-k * 9) * Math.cos(k * 13)) : 0; if (t > 15.8) { const q = this.zeig("kissen", V(c.x, c.y - 2.55 + 3 * (1 - raus((t - 15.78) / 0.2)) * -1, 0), 1, [0.42, 0, schweb(t, 3) * 0.02]); q.scale.y = 1 - ein * 0.5; alle(3, (b) => { const v = k < 0 ? 40 * k * k + 2 * -k : 0; b.n.position.y += v - ein * (1.5 - 0.09 * Math.pow(b.x - c.x, 2)) - 0.1; b.n.position.z = 0.9; b.n.rotation.z += -(b.x - c.x) * 0.022 * klemm(k * 8) * -1 + 0.1 * Math.exp(-Math.max(0, k) * 5) * Math.sin(k * 12 + b.i * 0.6); }); } break;
      }
      case "waage": {
        // erst landet das eine Wort, dann reißt das andere die Schale nach unten
        const a = 17.0, e = 17.2, k1 = t - a, k2 = t - e; let q = 0; if (k1 > 0) q = -0.2 * (1 - Math.exp(-k1 * 12) * Math.cos(k1 * 18)); if (k2 > 0) q = misch(q, 0.4 - 0.4 * Math.exp(-k2 * 4.5) * Math.cos(k2 * 12), klemm(k2 / 0.1)); this.waage.setze(q); const U = -4.6;
        if (t > 16.85) { this.zeig("waage", V(0, U, -0.4)); for (const [j, i, T] of [[3, 1, a], [4, 0, e]]) { const p = this.waage.schalen[i].position, k = t - T, c = w[j]; alle(j, (b) => { b.n.visible = t > T - 0.18; b.n.position.set(p.x + b.x - c.x, p.y + U + 0.62 + (k < 0 ? 160 * k * k : 0), 0.3); b.n.rotation.z = 0.06 * Math.exp(-Math.max(0, k) * 6) * Math.sin(k * 30 + b.i); }); } } hieb(a, 0.4); hieb(e, 1); hieb(17.67, 0.6); break;
      }
      case "weg": {
        // erst Tiefenstaffel, dann verliert das Wort seine Buchstaben
        alle(0, (b) => { b.n.rotation.y = Math.sin((t - 18.04) * 3.6) * 0.75; b.n.position.x = w[0].x + (b.x - w[0].x) * Math.cos(b.n.rotation.y); b.n.position.z = -(b.x - w[0].x) * Math.sin(b.n.rotation.y); }); alle(3, (b) => this.flug(b, t - 19.44 - [0.06, 0, 0.13, 0.03][b.i], V((b.i - 1.5) * 1.6, 3.5, 3), 62, 9)); if (t > 19.44 && t < 19.8) o.eile = 0.4; break;
      }
      case "globus": {
        const c = w[3]; if (t > 20.12 && t < 20.67) { const k = raus((t - 20.12) / 0.4); this.zeig("globus", V(c.x, c.y - 3.6, -4), 4.7 * misch(0.6, 1, k), [0.72, -1.75 - (1 - k) * 5 + (t - 20.4) * 0.12, 0]); }
        // Moshpit: alle Buchstaben prallen wild aneinander
        const m = w[6], k = klemm((t - 21.19) / 0.05); alle(6, (b) => { const q = (n: number, g: number) => { const y = (((t - 21.19) * (g + zuf(b.nr + n) * 1.6) + zuf(b.nr * 3 + n) * 0.6) % 1 + 1) % 1; return 1 - Math.pow(2 * y - 1, 2); }; b.n.position.y += k * (q(1, 4.2) * 3.4 * (b.i % 2 ? 1 : -1)); b.n.position.x += k * (q(2, 3.1) - 0.5) * 1.7; b.n.position.z += k * q(3, 3.7) * 2.6; b.n.rotation.z += k * Math.sin((t - 21.19) * (13 + 6 * zuf(b.nr))) * 0.75; b.n.rotation.y += k * Math.sin((t - 21.19) * 11 + b.i) * 0.6; }); if (t > 21.19) { o.stoss = 0.9; o.eile = 0.4; o.rolle = 0.08 * Math.sin(t * 17); void m; } break;
      }
      case "mikro": {
        const c = w[7], E = [[-3.3, 3.3, 2.2, -2.45], [3.1, 3.8, 1.8, 2.5], [-3.4, -3.3, 2.4, -0.7], [3.4, -3.1, 2, 0.62], [0.1, -4.1, 2.8, 0.04]]; if (t > 22.75) E.forEach(([x, y, zz, r], i) => { const k = t - 22.88 - i * 0.03, q = plopp(k + 0.05, 0.7, 260, 15), p = V(c.x + x, c.y + y, zz).addScaledVector(V(Math.sin(r), -Math.cos(r)), 9 * (1 - q)); p.x += schweb(t * 2.4, i) * 0.12; p.y += schweb(t * 2.1, i + 7) * 0.12; this.zeig(`mikro${i}`, p, 1.1, [0.35, 0, r + schweb(t * 2, i + 3) * 0.05]); });
        alle(2, (b) => { if (t > 22.02 && zuf(b.nr * 7 + Math.floor((t - 22) * 18)) > 1.15 - (t - 22.0) * 3.5) b.n.visible = false; }); hieb(22.93, 0.7); break;
      }
      case "mock": {
        alle(2, (b) => { if (t > 23.74 && zuf(b.nr * 5 + Math.floor((t - 23.7) * 18)) > 1.1 - (t - 23.72) * 3.2) b.n.visible = false; }); alle(6, (b) => { const um = Math.floor((t - 24.67) / 0.1103) + b.i; if (t > 24.7) { b.n.rotation.z += (um % 2 ? Math.PI : 0) + 0.08 * Math.sin(t * 40 + b.i); b.n.position.y += um % 2 ? 0.25 : -0.25; } }); hieb(24.7, 0.9); break;
      }
      case "kamera": {
        // Wort gräbt sich nach oben, Blitz der alten Kamera, Bilder fallen, Schere schneidet durch
        const c0 = w[0]; alle(0, (b) => { const q = raus((t - 25.15 - b.i * 0.018) / 0.2); b.n.position.y -= (1 - q) * 3.4; b.n.rotation.z += (1 - q) * (zuf(b.nr) - 0.5) * 2; }); if (t < 25.54) this.koerner(130, "#6b5f52", (i) => { const a = Math.max(0, t - 25.16 - 0.1 * zuf(i)); return { p: V(c0.x + (zuf(i + 1) - 0.5) * c0.b + (zuf(i + 2) - 0.5) * 9 * a, c0.y - c0.h * 0.7 + (7 + 13 * zuf(i + 3)) * a - 27 * a * a, 0.6 + 5 * a * zuf(i + 4)), s: 0.03 + 0.12 * Math.pow(zuf(i + 5), 2) }; });
        const c = w[2]; if (t > 25.5 && t < 25.9) this.zeig("kamera", V(c.x, c.y - 9.3, 0.6), 0.98, [0.05, -0.45 + (t - 25.5) * 0.7, 0]); o.blitz = t >= 25.53 ? 1.1 * Math.exp(-(t - 25.53) * 17) : 0;
        for (let i = 0; i < 6; i++) { const a = t - 25.55 - i * 0.035; if (a > 0 && a < 0.95 && t < 26.42) this.zeig(`foto${i}`, V(f.x + (zuf(i + 4) - 0.5) * 9.5, f.y + 8 - 26 * a * (0.6 + 0.4 * zuf(i)) + 1.2 * Math.sin(a * 6), 2 + 3 * zuf(i + 2)), 1.15, [Math.sin(a * 7 + i) * 0.7, Math.sin(a * 5 + i * 2) * 0.8, (zuf(i + 8) - 0.5) * 1.6 + a * 2]); }
        const c3 = w[7]; if (t >= 26.3) { const T = 26.56, k = klemm((t - 26.36) / 0.2), auf = 0.42 * (1 - weich(t, 26.42, T)), y = c3.y + 0.05, sp = t > T ? raus((t - T) / 0.25) : 0; this.schere.setze(auf); this.zeig("schere", V(c3.x + misch(12, 3.4 - 0.6 * k, raus(k)) + (t > T ? 46 * (t - T) : 0), y, 0.35), 1.15, [0, 0, Math.PI / 2 + 0.02]);
          if (t > T - 0.1) { const an = klemm((t - T + 0.1) / 0.1); this.schnitt[0].set(V(0, 1), -y - 0.42 * sp); this.schnitt[1].set(V(0, -1), y - 0.42 * sp); alle(7, (b) => { b.n.material = this.oben; b.n.position.y += 0.42 * sp; let u = b.n.userData.u as THREE.Mesh | undefined; if (!u) { u = b.n.clone(); u.material = this.unten; b.n.userData.u = u; s.g.add(u); } u.visible = b.n.visible; u.position.copy(b.n.position); u.position.y = b.y - 0.42 * sp; u.position.x += 0.35 * sp; u.rotation.copy(b.n.rotation); u.scale.copy(b.n.scale); void an; }); } else alle(7, (b) => { const u = b.n.userData.u as THREE.Mesh | undefined; if (u) u.visible = false; }); hieb(T, 0.7); } else alle(7, (b) => { const u = b.n.userData.u as THREE.Mesh | undefined; if (u) u.visible = false; });
        break;
      }
      case "lutscher": {
        const c = w[2], d = w[6]; if (t > 27.2 && t < 27.6) { const q = plopp(t - 27.25, 0.7, 240, 14); this.zeig("lutscher", V(c.x + 0.2, c.y - 3.6 - 9 * (1 - q), 0.9), 1.15, [0, 0.5 * Math.sin(t * 5), 0.16 + 0.1 * Math.sin(t * 9)]); }
        // Tüten landen nacheinander und schaukeln aus
        for (let i = 0; i < 3; i++) { const T = 28.27 + i * 0.11, k = t - T, X = [-3.1, 0.15, 3.2][i]; if (t > T - 0.3) this.zeig(`tuete${i}`, V(d.x + X, d.y - d.h / 2 - 3.1 - [0.5, 0, 0.6][i] + (k < 0 ? 110 * k * k : 0.5 * Math.abs(Math.sin(k * 12)) * Math.exp(-k * 7)), 0.7 + (i === 1 ? 0.9 : 0)), 1.18, [0.06, [0.4, -0.12, -0.42][i], 0.16 * Math.exp(-Math.max(0, k) * 4) * Math.sin(k * 13)]); hieb(T, 0.45); } break;
      }
      case "flasche": {
        const c = w[4], T = 30.05, k = t - T, zi = k < 0 ? weich(t, 29.1, T) : 0, Y = k < 0 ? misch(0, 0, 0) : 0, B = V(f.x + 0.3 + Math.sin(t * 90) * 0.09 * zi, (t < 30.0 ? f.y - 2.9 / f.f : c.y - 3.1) + Y - 0.35 * (k > 0 ? Math.exp(-k * 9) : 0), 1); if (t > 29.0) { this.zeig("flasche", B, t < 30 ? 1 / f.f : 1, [0.12, t * 0.8, 0.1 + 0.03 * Math.sin(t * 70) * zi]); const m = t < 30 ? 1 / f.f : 1; if (k < 0) this.zeig("korken", B, m, [0.12, 0, 0.1]); else this.zeig("korken", V(B.x - 4 * k, B.y + 30 * k, 1 + 46 * k), 1, [k * 25, 0, k * 14]); }
        if (k > 0) { alle(4, (b) => this.flug(b, k - 0.02 - Math.abs(b.x - c.x) * 0.012, V((b.x - c.x) * 1.9, 9 + 7 * zuf(b.nr), 7 * zuf(b.nr + 4)), 38, 7)); this.koerner(420, "#ffffff", (i) => { const a = Math.max(0, k - 0.24 * zuf(i)), r = (zuf(i + 1) - 0.5) * 9, u = 14 + 22 * zuf(i + 2); return { p: V(B.x + r * a, B.y + u * a - 30 * a * a, 1 + (zuf(i + 3) - 0.3) * 12 * a), s: a <= 0 ? 0 : 0.06 + 0.22 * zuf(i + 6) * Math.exp(-a * 2) }; }); o.blitz = 0.4 * Math.exp(-k * 30); o.eile = 0.7; } hieb(T, 1.4); break;
      }
    }
    void x; return o;
  }
}
