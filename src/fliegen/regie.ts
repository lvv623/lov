/** Szenenplan „Fliegen“: Figur aus dem Realfilm, Halle, Gegenstände, Licht und Schrift auf dem Beat (100 BPM, Drop 4,77 s) */
import * as THREE from "three";
import { Glitzer, beton, boden, diamant, kegel } from "../atemweg/dinge";
import { Kino, blick, type Blick } from "../atemweg/kino";
import { AnimiertesObjekt, Einflug, chromfarbe, tafelbild, type ObjektWerte } from "../atemweg/objekt";
import { klemm, misch, stoss, wackel, weich, zuf } from "../atemweg/physik";
import { Funken, Rauch, type Funkenflug, type Lampe, type Quelle } from "../atemweg/rauch";
import { BLOCK, Liedtext, leinwand, type Block } from "../atemweg/schrift";
import { Federn, Vogelschwarm, kippen, koenig } from "./dinge";
import { Feintext, type Zeile } from "./feintext";
import augen from "./augen.json";
import { Film, Halle, Monitorwand, Person, Spur, ort } from "./film";
import { Laser } from "./laser";
import takt from "./takt.json";
const V3 = THREE.Vector3;
type V3 = THREE.Vector3;
const v = (x: number, y: number, z: number) => new V3(x, y, z);
const F = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
export const LAENGE = 24;
export interface Worte {
  bloecke: Block[];
  zeilen: Zeile[];
  schirme: string[];
  boden: string;
}
export interface Material {
  auto: HTMLImageElement;
  worte: Worte;
}
/** Schnitte: Intro, Hände, Maske, Drop, Schirme, Perfekt, Hand am Gesicht, Dreifach, Hände, Davon, König, Gott, Suchlicht, Schluss */
const S = [0, 2.4, 3.57, 4.77, 7.17, 8.92, 10.17, 11.37, 12.57, 13.5, 14.78, 16.77, 17.74, 19.42, LAENGE];
const SCHLAG: [number, number][] = [[4.77, 1.2], [5.37, 0.35], [6.57, 0.5], [7.77, 0.35], [8.97, 0.7], [10.17, 0.45], [11.37, 0.5], [12.57, 0.45], [13.77, 0.4], [14.37, 0.35], [16.5, 0.9], [16.8, 0.6], [18.6, 0.7], [19.2, 0.3], [20.7, 0.3], [22.07, 0.2]];
/** Röntgenblitz (8 Bilder); Bilder dazu rechnet scripts/fliegen/knochen.py */
const ROENTGEN = [4.17, 12.45, 19.67, 22.07];
/** Kamerablitze: Zeit, Stärke, Seite; bewusst unregelmäßig */
const FOTO: [number, number, number][] = [[1.52, 0.55, -0.7], [2.93, 0.8, 0.5], [3.28, 0.5, -0.4], [8.12, 0.7, 0.6], [9.35, 1, -0.5], [9.52, 0.6, 0.8], [10.42, 1, 0.3], [10.97, 0.75, -0.8], [15.92, 0.8, 0.6], [16.13, 0.5, -0.5], [19.05, 0.7, 0.4], [20.13, 1, -0.6], [20.47, 0.65, 0.7], [21.62, 0.8, -0.2], [22.55, 0.5, 0.5]];
/** Blaulicht von außerhalb: Beginn, Ende */
const POLIZEI: [number, number][] = [[7.25, 8.9], [13.55, 14.78], [17.76, 18.58], [22.6, 23.7]];
/** Balken über den Augen: Beginn, Dauer */
const BALKEN: [number, number][] = [[3.63, 0.18], [5.25, 0.14], [13.77, 0.32], [17.27, 0.4], [21.3, 0.36]];
/** Leuchtkontur: Beginn, Dauer, Stärke */
const KONTUR: [number, number, number][] = [[4.86, 0.5, 0.8], [8.97, 0.45, 0.7], [11.97, 0.55, 1], [14.14, 0.5, 0.8], [16.86, 0.5, 0.7], [20.7, 0.6, 0.7]];
/** Verzerrung auf Bassschlägen: Zeit, Stärke */
const VERZERRT: [number, number][] = [[5.25, 0.55], [7.65, 0.7], [9.6, 0.5], [11.1, 0.7], [14.4, 0.75], [17.27, 0.45], [19.2, 0.8], [21.3, 0.5]];
/** Blitz in einer Farbe: Zeit, Bilder, Farbe */
const BLITZ: [number, number, [number, number, number]][] = [[4.77, 3, [0, 0, 0]], [6.62, 3, [0.004, 0.005, 0.006]], [11.37, 4, [1.1, 1.2, 1.3]], [13.5, 4, [0.004, 0.005, 0.006]], [18.6, 4, [1.1, 0.02, 0.02]], [20.72, 3, [0.004, 0.005, 0.006]]];
/** leuchtende Augen: Beginn, Dauer, Farbe */
const AUGEN: [number, number, [number, number, number]][] = [[3.85, 0.98, [0.9, 1.05, 1.25]], [11.97, 0.6, [0.9, 1.05, 1.25]], [18.6, 0.8, [2.8, 0.09, 0.06]], [23.0, 0.8, [0.8, 0.95, 1.15]]];
/** nachziehende Kopien: Beginn, Ende, Abstand in Filmbildern, Richtung */
const GEIST: [number, number, number, number][] = [[5.42, 6.6, 7, -1], [12.57, 13.5, 6, 1], [14.12, 14.78, 6, -1], [19.42, 20.4, 7, 1]];
const wert = (k: number[], t: number) => k[Math.min(k.length - 1, Math.max(0, Math.round(t * 60)))];

export class Regie {
  r: THREE.WebGLRenderer;
  film = new Film();
  private kino: Kino;
  private s = new THREE.Scene();
  private k = new THREE.PerspectiveCamera(40, 9 / 16, 0.05, 60);
  private rauch: Rauch;
  private funken = new Funken();
  private text: Liedtext;
  private fein: Feintext;
  private g: Record<string, THREE.Object3D> = {};
  private p: Person[];
  private spur = [0, 1, 2].map(() => new Spur());
  private geist: Person[];
  private laser: Laser;
  private halle: Halle;
  private schirme: Monitorwand;
  private voegel = new Vogelschwarm(46);
  private federn = new Federn(34);
  private koenig = koenig();
  private dia = diamant();
  private glitzer = new Glitzer(7);
  private auto: [AnimiertesObjekt, Einflug];
  private kegel;
  private bo;
  private key = new THREE.SpotLight(0xffffff, 0, 0, 0.6, 0.7, 2);
  private rim = new THREE.SpotLight(0xffffff, 0, 0, 0.7, 0.8, 2);
  constructor(canvas: HTMLCanvasElement, d: Material) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true }));
    r.setPixelRatio(1);
    r.setSize(1080, 1920, false);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    chromfarbe.value.setRGB(0.05, 0.16, 0.3);
    this.kino = new Kino(r, 1080, 1920);
    this.rauch = new Rauch(this.kino.tiefe);
    this.text = new Liedtext(d.worte.bloecke, this.kino.tiefe);
    this.fein = new Feintext(d.worte.zeilen, this.text.szene, this.kino.tiefe);
    const s = this.s, rein = (n: string, o: THREE.Object3D) => { this.g[n] = o; s.add(o); };
    this.umgebung();
    s.add(this.key, this.key.target, this.rim, this.rim.target, this.funken.netz, new THREE.HemisphereLight(0x8fa2b8, 0x0c0e12, 0.16));
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.01;
    this.key.shadow.radius = 4;
    this.p = [0, 1, 2].map(() => new Person(this.film));
    this.p.forEach((q, i) => rein(`p${i}`, q.gruppe));
    this.laser = new Laser({});
    this.p[0].gruppe.add(this.laser.gruppe);
    this.p[0].u.lp = this.laser.punkte;
    this.p[0].u.lk = this.laser.kraft;
    this.geist = this.spur.map((q) => new Person(q, true));
    this.geist.forEach((q, i) => rein(`g${i}`, q.gruppe));
    // Schrift, die als Licht auf dem Hallenboden liegt
    const c = leinwand(1024, 1366);
    c.fillStyle = "#000"; c.fillRect(0, 0, 1024, 1366); c.fillStyle = "#fff"; c.textAlign = "center"; c.filter = "blur(3px)";
    c.font = `900 400px ${BLOCK}`;
    c.save(); c.translate(512, 1290); c.scale(960 / c.measureText(d.worte.boden).width, 3.6); c.fillText(d.worte.boden, 0, 0); c.restore();
    this.halle = new Halle(this.film, new THREE.CanvasTexture(c.canvas));
    rein("halle", this.halle.netz);
    const m = leinwand(1024, 2048);
    m.fillStyle = "#000"; m.fillRect(0, 0, 1024, 2048); m.fillStyle = "#fff"; m.textAlign = "center";
    d.worte.schirme.forEach((w, i) => { m.font = `900 400px ${BLOCK}`; const f = Math.min(1.1, 860 / m.measureText(w).width); m.font = `900 ${400 * f}px ${BLOCK}`; m.fillText(w, 512, i * 512 + 256 + 140 * f); });
    this.schirme = new Monitorwand(this.film, new THREE.CanvasTexture(m.canvas), [7.12, 7.4, 7.8, 8.15]);
    rein("schirme", this.schirme.gruppe);
    this.bo = boden(this.kino.spiegel, 40);
    this.bo.u.regen.value = 0;
    rein("boden", this.bo);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), beton());
    w.position.set(0, 3, -3.4); w.receiveShadow = true;
    rein("wand", w);
    rein("voegel", this.voegel.netz);
    rein("federn", this.federn.netz);
    rein("koenig", this.koenig);
    rein("dia", this.dia);
    rein("glitzer", this.glitzer.netz);
    const aw: ObjektWerte = { variante: "seitlich", ort: v(-0.25, 0.42, -1.5), breite: 3.5, ein: 14.1, vorlauf: 0.62, masse: 2.4, feder: 210, daempfung: 14, aufprall: 0.7, beat: 0.1, schweben: 0.08, unschaerfe: 1, leuchten: 0.13, helligkeit: 0.85, kontur: F(0.6, 0.8, 1.1) },
      ab = tafelbild(d.auto, d.auto.width, d.auto.height, 0.09, 0.5);
    this.auto = [new AnimiertesObjekt(ab, aw, { nx: 60, dick: 0.05 }), new Einflug(ab, aw, { nx: 40, dick: 0.05 })];
    const ag = new THREE.Group();
    ag.add(this.auto[0].gruppe, this.auto[1].gruppe);
    rein("auto", ag);
    this.kegel = [0, 1, 2].map(() => { const q = kegel(this.kino.tiefe, F(0.3, 0.36, 0.42), 6, 1.5); this.rauch.szene.add(q); return q; });
  }
  private umgebung() {
    const e = new THREE.Scene(), p = new THREE.PMREMGenerator(this.r),
      f = (x: number, y: number, z: number, w: number, h: number, c: THREE.Color) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); q.position.set(x, y, z); q.lookAt(0, 0, 0); e.add(q); };
    e.background = F(0.01, 0.012, 0.015);
    // Leuchtfelder wie an der Hallendecke
    for (let i = 0; i < 12; i++) f((i % 4) * 1.6 - 2.4, 5, Math.floor(i / 4) * 1.6 - 2, 1, 0.8, F(4, 4.6, 5));
    f(-5, 1, 2, 1, 6, F(3.6, 4.4, 5.2)); f(5, 1.5, -2, 0.8, 6, F(3, 3.4, 3.8));
    this.s.environment = p.fromScene(e, 0.02).texture;
    this.s.environmentIntensity = 0.35;
  }
  private zeig(...n: string[]) {
    for (const k in this.g) this.g[k].visible = n.includes(k);
  }
  private licht(l: THREE.SpotLight, von: V3, zu: V3, f: THREE.Color, st: number, w = 0.6) {
    l.position.copy(von); l.target.position.copy(zu); l.color.copy(f); l.intensity = st; l.angle = w;
  }
  /** welches Filmbild zur Zeit t gebraucht wird (Zeitlupe und Tempo auf dem Beat) */
  filmbild(t: number) {
    let f = t;
    if (t >= 10.17 && t < 11.37) f = 9.2 + (t - 10.17) * 0.55; // Hand am Gesicht, Zeitlupe
    else if (t >= 11.37 && t < 12.57) f = 0.4 + (t - 11.37) * 0.8;
    else if (t >= 12.57 && t < 13.5) f = 12.8 + (t - 12.57) * 0.75;
    return Math.round(klemm(f, 0, LAENGE) * 60);
  }
  async render(t: number) {
    const nr = this.filmbild(t), zieh = GEIST.find(([a, e]) => t >= a && t < e);
    const roentgen = ROENTGEN.some((a) => t >= a - 0.004 && t < a + 8 / 60 - 0.004);
    await Promise.all([this.film.lade(nr), roentgen ? this.film.ladeX(nr) : null, ...(zieh ? this.spur.map((q, i) => q.lade(Math.max(this.filmbild(Math.max(zieh[0], S[S.findLastIndex((x) => x <= t)])), nr - (i + 1) * zieh[2]))) : [])]);
    const b = blick(), bass = wert(takt.bass, t), snare = wert(takt.snare, t), si = Math.max(0, S.findLastIndex((x) => x <= t)), x = t - S[si], dauer = S[si + 1] - S[si], q = klemm(x / dauer);
    const Q: Quelle[] = [], L: Lampe[] = [], K: Funkenflug[] = [], h = this.halle.u, [p0, p1, p2] = this.p;
    const cam = { p: v(0, 1.4, 1.95), z: v(0, 1.4, 0), f: 46, r: 0, hand: 1 };
    for (const { u, gruppe } of this.p) {
      u.licht.value = 0.75; u.sil.value = 0; u.deck.value = 1; u.fuss.value = 0; u.form.value = 0; u.umriss.value = 0; u.auf.value = 1; u.spot.value.set(0.5, 0.5, 0.3, 0); u.zeit.value = t;
      u.c1.value.setRGB(0, 0, 0); u.c2.value.setRGB(0, 0, 0); u.r1.value.set(-1, 0.4); u.r2.value.set(1, 0.4); u.ton.value.setRGB(0.95, 1, 1.06);
      gruppe.position.set(0, 0, 0); gruppe.scale.setScalar(1);
    }
    h.zeit.value = t; h.licht.value = 0.55; h.lampe.value = 0.9; h.an.value = 1; h.puls.value = bass * 0.9; h.pr.value = 0; h.spot.value.w = 0; h.blau.value = 0;
    this.key.intensity = this.rim.intensity = 0;
    this.kegel.forEach((k) => (k.visible = false));
    this.bo.u.zeit.value = t;
    b.ton = [0.55, 0]; b.farbe = 0.75; b.licht = 1; b.blende = 0.18; b.nebel = 0;
    const dunst = (d = 0.07, y = 0.6, z = -1.2, farbe = F(0.5, 0.56, 0.62)): Quelle => ({ von: S[si] - 6, bis: 99, rate: 8, leben: 5.5, ort: (n) => v((zuf(n * 31.7) - 0.5) * 4, 0.4 + y * zuf(n * 17.3), z + (zuf(n * 11.1) - 0.5) * 1.8), tempo: 0.09, streuung: 1, groesse: [0.35, 1.1], dichte: d, auftrieb: 0.05, wirbel: 0.08, farbe });
    const staub: Funkenflug = { t0: S[si] - 3, dauer: dauer + 3, n: 60, ort: v(0, 1.4, -0.2), tempo: 0.35, g: -0.01, leben: 4, dicke: 0.0009, farbe: F(0.5, 0.6, 0.7) };

    if (si === 0) {
      // Dunkelheit: nur eine Lichtkante, dahinter springen die Deckenfelder an
      this.zeig("p0", "halle"); h.an.value = weich(t, 0.1, 3.0) * 0.75; h.lampe.value = 0.7; h.licht.value = 0.35;
      p0.u.licht.value = 0.05 + 0.07 * weich(t, 1, 2.4); p0.u.c1.value.setRGB(0.85, 1.05, 1.25).multiplyScalar(0.8 + 0.2 * wackel(t * 3)); p0.u.c2.value.setRGB(0.5, 0.6, 0.7).multiplyScalar(weich(t, 0.8, 2.2));
      cam.p = v(misch(-0.12, 0.1, q), 1.42, misch(1.86, 1.55, weich(t, -0.6, 2.6))); cam.z = v(0, 1.5, -0.4); cam.f = 46; cam.hand = 0.6;
      Q.push(dunst(0.1)); L.push({ ort: v(-1.1, 2.3, -0.8), farbe: F(0.35, 0.42, 0.5) });
    } else if (si === 1) {
      // Lichtstreif wandert über Hände und Uhr
      this.zeig("p0", "halle"); h.an.value = 0.5; h.licht.value = 0.25; const o = ort(0.54, 0.665);
      p0.u.form.value = 0.7; p0.u.licht.value = 0.55; p0.u.hl.value.set(misch(-1.3, 0.9, q), 0.35, 0.6); p0.u.spot.value.set(misch(0.36, 0.62, weich(q, 0, 1)), 0.345, 0.13, 0.9); p0.u.c2.value.setRGB(0.3, 0.38, 0.45);
      cam.p = o.clone().add(v(misch(-0.22, 0.12, q), 0.1, misch(0.98, 0.86, q))); cam.z = o; cam.f = 38; cam.r = misch(-0.06, 0.02, q); b.blende = 0.25; cam.hand = 0.5; Q.push(dunst(0.06));
    } else if (si === 2) {
      // Maske im Halbdunkel; mit der Snare bleibt nur der Umriss
      this.zeig("p0", "halle"); const T = 4.17, a = t < T ? 0 : 1, o = ort(0.49, 0.33); h.an.value = t < T ? 0.7 : 0.05; h.licht.value = 0.3;
      p0.u.form.value = 0.8 * (1 - a); p0.u.licht.value = misch(0.12, 0.6, weich(t, 3.6, 4.1)) * (1 - a); p0.u.hl.value.set(-0.9 + x * 1.2, 0.5, 0.55); p0.u.umriss.value = a * (0.75 + 0.25 * zuf(Math.floor(t * 30))); p0.u.c1.value.setRGB(0.4, 0.5, 0.6).multiplyScalar(1 - a);
      const e = Math.pow(klemm((t - T) / 0.6), 2);
      cam.p = o.clone().add(v(0.1 - x * 0.08, -0.04, a ? misch(1.55, 1.25, e) : 0.95 - x * 0.08)); cam.z = o.clone().add(v(0, a ? -0.12 : 0, 0)); cam.f = a ? 46 : 40; b.zoom = 0.04 * e; b.dunkel = 0; cam.hand = 0.4;
      Q.push(dunst(0.06));
    } else if (si === 3) {
      // Drop: volles Licht, Vögel steigen hinter der Figur auf
      this.zeig("p0", "halle", "voegel"); const e = 1 - Math.pow(1 - klemm(x / 0.5), 3), T = 6.58, y = weich(t, T, T + 0.5);
      this.voegel.setze(t, t - 6.42); this.voegel.u.hell.value = 0.75; h.lampe.value = 0.9 - 0.65 * y;
      p0.u.licht.value = 0.78; p0.u.c1.value.setRGB(0.25, 0.32, 0.38).multiplyScalar(1 + bass); p0.u.c2.value.copy(p0.u.c1.value);
      cam.p = v(misch(-0.3, 0.26, weich(q, 0, 1)), misch(1.22, 1.38, y), misch(1.42, 1.86, e) + y * 0.06); cam.z = v(0, misch(1.44, 1.52, y), -0.3); cam.f = 47 + y * 2; p0.u.fuss.value = 0.85 * (1 - y); cam.r = misch(-0.04, 0.02, q);
      b.weiss = 0.5 * stoss(x, 0.16); b.stoss = [0.5, 0.5, x * 1.3, klemm(1 - x) * 0.8]; h.puls.value = (bass * 1.2 + 1.5 * stoss(x, 0.4)) * (1 - 0.8 * y);
      Q.push(dunst(0.08), { von: 4.77, bis: 4.95, rate: 320, leben: 2.2, ort: (n) => v((zuf(n * 91) - 0.5) * 1.8, 0.5, -0.7), streuung: 0.9, tempo: 1.4, groesse: [0.1, 0.8], dichte: 0.16, bremse: 2, auftrieb: 0.2 });
      L.push({ ort: v(0.6, 2.4, -0.9), farbe: F(0.6, 0.7, 0.8) }); K.push(staub);
      const k = this.kegel[0]; k.visible = true; k.position.set(0.55, 2.8, -1.4); k.rotation.set(0, 0, 0.12 * Math.sin(t)); k.u.k.value = 0.3 + bass * 0.3;
    } else if (si === 4) {
      // Wand aus Bildschirmen: er steht als Silhouette davor
      this.zeig("p0", "schirme", "boden"); this.schirme.setze(t, bass);
      p0.u.fuss.value = 1; p0.u.licht.value = 0.12; p0.u.c1.value.setRGB(0.5, 0.65, 0.8); p0.u.c2.value.setRGB(0.5, 0.65, 0.8); p0.gruppe.position.set(0, 0, -0.5);
      cam.p = v(misch(0.5, -0.35, weich(q, 0, 1)), 1.5, misch(1.55, 2.0, q)); cam.z = v(0, 1.62, -1.6); cam.f = 46; cam.r = misch(0.03, -0.02, q); b.fokus = 3.4; b.blende = 0.1;
      Q.push(dunst(0.06, 0.6, -1.6)); L.push({ ort: v(0, 1.8, -2.6), farbe: F(0.4, 0.5, 0.6).multiplyScalar(0.6 + bass) }); b.vhs = 0.15;
    } else if (si === 5) {
      // Perfekt: Diamant dreht sich im Licht, Chromschrift, er unscharf dahinter
      this.zeig("p0", "halle", "dia", "glitzer"); const o = v(0, 1.92, 0.4), r = klemm((t - 8.97) / 0.35);
      this.dia.position.copy(o).add(v(0, Math.sin(t * 2) * 0.012, 0)); this.dia.scale.setScalar(0.8 * (1 + 0.25 * stoss(t - 8.97, 0.3)) * weich(r, 0, 1)); this.dia.rotation.set(0.32, t * 1.6, 0.1);
      this.glitzer.setze(t, (i) => o.clone().add(v((zuf(i) - 0.5) * 0.15, (zuf(i + 3) - 0.5) * 0.1, 0.07)), weich(t, 9.05, 9.4), 0.3);
      h.licht.value = 0.3; h.lampe.value = 0.6; p0.u.licht.value = 0.42; p0.u.form.value = 0.5; p0.u.hl.value.set(0.2, 0.9, 0.5); p0.u.c1.value.setRGB(0.3, 0.38, 0.46); p0.u.c2.value.setRGB(0.3, 0.38, 0.46);
      cam.p = v(Math.sin((t - 9.5) * 0.5) * 0.32, 1.5, misch(1.72, 1.55, q)); cam.z = v(0, 1.52, 0); cam.f = 48; b.fokus = cam.p.z - 0.45; b.blende = 0.35; b.weiss = 0.22 * stoss(t - 8.97, 0.12);
      const k = this.kegel[0]; k.visible = true; k.position.set(0, 3.1, 0.1); k.rotation.set(0, 0, 0); k.u.k.value = 0.35; Q.push(dunst(0.06)); K.push(staub);
    } else if (si === 6) {
      // ruhig: Hand am Gesicht, Zeitlupe, Federn sinken
      this.zeig("p0", "halle", "federn"); this.federn.setze(x + 1.4, 0); this.federn.u.licht.value = 0.5; const o = ort(0.52, 0.31);
      p0.u.form.value = 0.55; p0.u.licht.value = 0.6; p0.u.hl.value.set(0.9, 0.5, 0.5); p0.u.c2.value.setRGB(0.4, 0.5, 0.6); h.licht.value = 0.4;
      cam.p = o.clone().add(v(misch(0.34, 0.06, q), -0.08, misch(1.12, 1.0, q))); cam.z = o; cam.f = 42; cam.r = 0.04 - q * 0.05; b.blende = 0.4; cam.hand = 0.5; Q.push(dunst(0.07)); L.push({ ort: v(1, 2.2, -0.6), farbe: F(0.4, 0.47, 0.55) });
    } else if (si === 7) {
      // drei Umrisse gegen das Deckenlicht, Lichtkanten wechseln auf dem Beat
      this.zeig("p0", "p1", "p2", "halle"); const w = t < 11.97 ? 0 : 1; h.lampe.value = 1.3; h.licht.value = 0.3;
      p1.gruppe.position.set(-0.62, 0.02, -0.75); p2.gruppe.position.set(0.62, 0.02, -0.75);
      p0.u.licht.value = 0.1 + 0.5 * w * weich(t, 11.97, 12.1); p0.u.form.value = 0.7; p0.u.hl.value.set(0.7, 0.5, 0.5); for (const m of [p1, p2]) { m.u.licht.value = 0.04; m.u.fuss.value = 1; m.u.c1.value.setRGB(0.45, 0.56, 0.68).multiplyScalar(w ? 0.7 : 1.1); m.u.c2.value.copy(m.u.c1.value); } p0.u.c1.value.setRGB(0.5, 0.62, 0.75);
      cam.p = v(misch(-0.2, 0.2, q), 1.1, misch(1.62, 1.8, q)); cam.z = v(0, 1.55, -0.4); cam.f = 50; b.blende = 0.1; Q.push(dunst(0.09, 0.9, -1.4)); L.push({ ort: v(0, 2.4, -1.6), farbe: F(0.6, 0.7, 0.8).multiplyScalar(0.5 + bass) });
    } else if (si === 8) {
      // Nahaufnahme der Hände, seitliches Licht
      this.zeig("p0", "halle"); const o = ort(0.52, 0.535); h.licht.value = 0.35; p0.u.form.value = 0.6; p0.u.licht.value = 0.62; p0.u.hl.value.set(-0.8 + q * 0.7, 0.6, 0.5); p0.u.c1.value.setRGB(0.35, 0.44, 0.52);
      cam.p = o.clone().add(v(misch(-0.26, -0.02, q), 0.16 - q * 0.1, misch(0.98, 1.08, q))); cam.z = o; cam.f = 42; cam.r = -0.05 + q * 0.05; b.blende = 0.35; cam.hand = 0.6; Q.push(dunst(0.05));
    } else if (si === 9) {
      // Auf und davon: der Wagen schießt hinter ihm in seine Silhouette
      this.zeig("p0", "halle", "auto"); this.auto[0].setze(t, bass); this.auto[1].setze(t); const T = 14.1, e = weich(t, T - 0.1, T + 0.45);
      h.licht.value = 0.4; h.lampe.value = 0.7 - 0.45 * e; h.puls.value *= 1 - 0.75 * e; p0.u.fuss.value = 0.85 * (1 - e); p0.u.licht.value = 0.6; p0.u.c1.value.setRGB(0.7, 0.85, 1).multiplyScalar(stoss(t - T + 0.1, 0.7)); p0.u.c2.value.setRGB(0.3, 0.38, 0.45);
      cam.p = v(misch(-0.5, 0.42, weich(q, 0, 1)), 1.2, misch(1.75, 1.9, e)); cam.z = v(misch(0.08, 0.02, q), 1.36, -0.5); cam.f = 49; cam.r = 0.03 - e * 0.05; b.blende = 0.08; b.wisch = [0.03 * stoss(t - T, 0.3), 0];
      for (const rx of [-1.4, 0.9]) Q.push({ von: T - 0.1, bis: T + 0.5, rate: 110, leben: 2.2, ort: () => v(rx, 0.35, -1.35), raum: 0.12, richtung: () => v(0.9, 0.35, 0.05), streuung: 0.4, tempo: 1.2, groesse: [0.09, 0.6], dichte: 0.2, auftrieb: 0.13 }); L.push({ ort: v(-1.6, 1.3, -1.1), farbe: F(0.6, 0.7, 0.8) });
    } else if (si === 10) {
      // Unterlegen: der schwarze König bekommt Licht, wankt und fällt; die Figur steht groß dahinter
      this.zeig("p0", "koenig", "boden", "wand"); const T = 16.5, an = weich(t, 15.3, 15.65), kv = kippen(t - (T - 0.72), 0.72), g = 0.86;
      p0.gruppe.position.set(0.1, -0.82, -2.2); p0.gruppe.scale.setScalar(1.65); p0.u.fuss.value = 1; p0.u.licht.value = 0.16 + an * 0.14; p0.u.form.value = 0.6; p0.u.hl.value.set(-0.8, 0.6, 0.5); p0.u.c1.value.setRGB(0.4, 0.5, 0.62); p0.u.c2.value.setRGB(0.25, 0.32, 0.4);
      this.koenig.u.sil.value = 1 - an; this.koenig.scale.setScalar(g); const rb = 0.205 * g; this.koenig.rotation.set(0, 0, -kv); this.koenig.position.set(-0.12 + rb * (1 - Math.cos(kv)), rb * Math.sin(kv), 0.15);
      cam.p = v(misch(-0.42, 0.16, weich(q, 0, 1)), misch(0.42, 0.3, q), misch(1.5, 1.72, q)); cam.z = v(0.08, 0.74, -0.4); cam.f = 48; cam.r = -0.04 + q * 0.06; b.fokus = cam.p.z - 0.1; b.blende = 0.3; b.stoss = [0.5, 0.3, (t - T) * 1.4, t > T ? 1 - (t - T) * 3 : 0];
      this.licht(this.key, v(-1.8, 2.8, 1.8), v(0, 0.4, 0), F(0.85, 0.94, 1), 12 + an * 38); this.licht(this.rim, v(1.8, 1.8, -1.6), v(0, 0.5, 0), F(0.7, 0.85, 1), 34);
      Q.push(dunst(0.07, 0.4, -1.2), { von: T, bis: T + 0.12, rate: 600, leben: 1.3, ort: (n) => v(0.15 + zuf(n * 71) * 0.7, 0.04, 0.15), streuung: 0.8, tempo: 0.8, groesse: [0.04, 0.34], dichte: 0.2, bremse: 2.6 }); L.push({ ort: v(-1, 1.6, 0.6), farbe: F(0.5, 0.56, 0.62) });
    } else if (si === 11) {
      // Gott sei Dank: ein Lichtstrahl von oben
      this.zeig("p0", "halle"); h.licht.value = 0.12; h.lampe.value = 0.1; h.puls.value = bass * 0.12; h.an.value = 0.8;
      p0.u.licht.value = 0.85; p0.u.form.value = 0.85; p0.u.hl.value.set(0.05, 1, 0.35); p0.u.c1.value.setRGB(0.6, 0.62, 0.6); p0.u.c2.value.setRGB(0.6, 0.62, 0.6); p0.u.r1.value.set(-0.6, 1); p0.u.r2.value.set(0.6, 1); p0.u.ton.value.setRGB(1.06, 1, 0.93);
      cam.p = v(misch(0.14, -0.1, q), misch(1.02, 1.12, q), misch(1.78, 1.66, q)); cam.z = v(0, 1.6, -0.2); cam.f = 49; b.ton = [0.35, 0.18]; p0.u.fuss.value = 0.85;
      this.kegel.forEach((k, i) => { k.visible = true; k.position.set((i - 1) * 0.35, 3.5, -0.5 - (i % 2) * 0.3); k.rotation.set(0, 0, (i - 1) * 0.12 + Math.sin(t * 0.7 + i) * 0.03); k.u.k.value = (i === 1 ? 0.7 : 0.35) * weich(x, 0, 0.3); k.u.f.value.setRGB(0.42, 0.4, 0.35); });
      Q.push(dunst(0.1, 1.4, -0.7, F(0.6, 0.58, 0.54))); L.push({ ort: v(0, 2.7, -0.4), farbe: F(0.9, 0.86, 0.76) }); K.push(staub);
    } else if (si === 12) {
      // Entdeckt: der Suchscheinwerfer irrt umher und findet ihn
      this.zeig("p0", "halle"); const T = 18.6, e = weich(t, T - 0.22, T), sx = misch(0.5 + Math.sin(x * 6.5 + 1.2) * 0.62, 0.49, e), sy = misch(0.42 + Math.cos(x * 5) * 0.2, 0.66, e), r = misch(0.13, 0.3, weich(t, T, T + 0.15)), o = ort(sx, 1 - sy);
      h.an.value = 0.06; h.licht.value = 1.1; h.spot.value.set(o.x * 2.2, 1.4 + (o.y - 1.4) * 1.6, r * 6, 1); p0.u.licht.value = 1; p0.u.spot.value.set(sx, sy, r, 0.985); p0.u.c1.value.setRGB(0.14, 0.18, 0.22); p0.u.c2.value.setRGB(0.14, 0.18, 0.22);
      cam.p = v(misch(0.1, -0.04, q), 1.42, misch(1.92, 1.55, e) - Math.max(0, t - T) * 0.12); cam.z = v(0, misch(1.42, 1.55, e), 0); cam.f = 47; b.weiss = 0.18 * stoss(t - T, 0.1); Q.push(dunst(0.05));
    } else {
      // Ausklang: ruhige Fahrt, Federn, die Lampen verlöschen; endet auf dem Anfangsbild
      this.zeig("p0", "halle", "federn"); const aus = weich(t, 21.4, 23.6), e = weich(t, 21.4, 24);
      this.federn.setze(x, 1); this.federn.u.licht.value = 0.55 * (1 - weich(t, 22.6, 23.7));
      h.an.value = (1 - aus) * 1.0; h.lampe.value = misch(0.9, 0.7, e); h.licht.value = misch(0.55, 0.35, e); p0.u.licht.value = misch(0.75, 0.05, aus); p0.u.c1.value.setRGB(0.85, 1.05, 1.25).multiplyScalar(misch(0.35, 0.8, aus)); p0.u.c2.value.setRGB(0.5, 0.6, 0.7).multiplyScalar(0.35 * (1 - aus));
      cam.p = v(misch(0.3, -0.12, weich(q, 0, 1)), misch(1.3, 1.42, weich(q, 0, 1)), misch(1.6, 1.86, weich(q, 0, 1))); cam.z = v(0, 1.5, -0.4); cam.f = 46; cam.hand = 0.6; Q.push(dunst(0.1)); L.push({ ort: v(-1.1, 2.3, -0.8), farbe: F(0.35, 0.42, 0.5) }); if (t < 22.8) K.push(staub);
    }

    this.figureffekte(t, nr, bass, zieh);
    this.fremdlicht(t, L);

    // sanfte Handkamera, Bassstoß, Schnittübergänge
    let st = 0; for (const [a, s0] of SCHLAG) if (t >= a) st += s0 * stoss(t - a, 0.3);
    const ruhe = klemm(t * 2) * klemm((LAENGE - t) * 2), hd = cam.hand * ruhe, zi = (n: number) => wackel(t * 1.3, n) * 0.7 + wackel(t * 3.1, n + 9) * 0.2, ru = (n: number) => wackel(t * 22, n) * st;
    cam.p.add(v(zi(1) * 0.016 + ru(2) * 0.006, zi(3) * 0.013 + ru(4) * 0.008, 0).multiplyScalar(hd));
    this.k.position.copy(cam.p); this.k.up.set(0, 1, 0); this.k.lookAt(cam.z); this.k.rotateZ(cam.r + (zi(5) * 0.01 + ru(6) * 0.008) * hd); this.k.fov = cam.f - st * 1.1 - bass * 0.25; this.k.updateProjectionMatrix(); this.k.updateMatrixWorld(true);
    if (!b.fokus || si !== 4 && si !== 5 && si !== 10) b.fokus = cam.p.z;
    b.rgb += st * 0.0025 + snare * 0.0006; b.zoom += st * 0.016; b.linse += st * 0.02;
    if (si > 3) {
      const c = stoss(x, 0.08);
      if (si === 4 || si === 9) b.wisch[0] += 0.1 * c; else if (si === 7 || si === 11) b.weiss = Math.max(b.weiss, 0.22 * c); else if (si === 8) b.wisch[1] += 0.08 * c; else if (si === 10) b.zoom += 0.2 * c;
    }
    for (const k of this.kegel) k.u.zeit.value = t;
    this.funken.setze(t, K);
    this.rauch.setze(t, Q, L, this.k, 0.02);
    this.text.setze(t, bass);
    this.fein.setze(t, bass);
    this.bild(t, b);
  }
  /** Kamerablitze und rot-blaues Blaulicht, beide von außerhalb des Bildes */
  private fremdlicht(t: number, L: Lampe[]) {
    let foto = 0, seite = 0;
    for (const [a, s, r] of FOTO) { const n = Math.round((t - a) * 60); if (n >= 0 && n < 5) { foto += s * [1, 0.85, 0.3, 0.12, 0.04][n]; seite = r; } }
    const pol = F(0, 0, 0); let kx = -1;
    for (const [a, e] of POLIZEI) if (t >= a && t < e) {
      // Drehlicht: eine Farbe je Beat (0,6 s), der Kegel wischt vorbei, danach die andere
      const an = weich(t, a, a + 0.1) * (1 - weich(t, e - 0.12, e)), ph = ((t - 4.77 + 60) / 0.6) % 2, x = ph % 1, rot = ph < 1, st = Math.pow(Math.max(0, Math.sin(Math.PI * x)), 1.6) * an;
      pol.set(...((rot ? [2.6, 0.05, 0.04] : [0.05, 0.22, 3.1]) as [number, number, number])).multiplyScalar(st); kx = -1 + x * 0.55;
    }
    for (const { u } of [...this.p, ...this.geist]) { u.pol.value.copy(pol); u.polr.value.set(kx, 0.1, 0.45); u.foto.value = foto * 0.6; u.fotor.value.set(seite * 0.5, 0.25, 1); }
    this.halle.u.pol.value.copy(pol); this.halle.u.foto.value = foto;
    if (pol.r + pol.b > 0.01) L.push({ ort: v(-1.7, 1.1, -0.5), farbe: pol.clone().multiplyScalar(0.3) });
  }
  /** Leuchtkontur, Blitze, Augenlicht, Verzerrung und nachziehende Kopien der Figur */
  private figureffekte(t: number, nr: number, bass: number, zieh?: (typeof GEIST)[number]) {
    const p = this.p[0], u = p.u;
    let g = 0, vz = 0; for (const [a, d, s] of KONTUR) if (t >= a && t < a + d) g += s * weich(t, a, a + 0.05) * (1 - weich(t, a + d * 0.35, a + d));
    for (const [a, s] of VERZERRT) vz += t >= a && t < a + 0.4 ? s * stoss(t - a, 0.22) * (1 - weich(t, a + 0.25, a + 0.4)) : 0;
    u.glanz.value = g * (0.85 + bass * 0.4); u.verz.value = vz; u.blitz.value.w = 0;
    for (const [a, n, c] of BLITZ) if (t >= a - 0.004 && t < a + n / 60 - 0.004) { u.blitz.value.set(...c, 1); u.umriss.value = 0; }
    const xr = ROENTGEN.find((a) => t >= a - 0.004 && t < a + 8 / 60 - 0.004), xb = xr === undefined ? 0 : Math.round((t - xr) * 60);
    // flackert wie eine Belichtung: an, kurz schwächer, an, aus
    u.xr.value = xr === undefined ? 0 : [1, 1, 0.55, 1, 1, 1, 0.8, 0.4][xb] ?? 0;
    if (xr !== undefined) { u.umriss.value *= 0.25; u.licht.value = Math.max(u.licht.value, 0.3); }
    this.laser.setze(t);
    if (u.blitz.value.w > 0 || xr !== undefined) this.laser.kraft.value = 0;
    const e = (augen as (number[] | null)[])[Math.min(nr, augen.length - 1)];
    u.auge.value.set(-1, -1, -1, -1); u.augef.value.setRGB(0, 0, 0);
    const ba = BALKEN.some(([a, d]) => t >= a - 0.004 && t < a + d); u.balken.value = ba && e ? 1 : 0; if (ba) u.licht.value = Math.max(u.licht.value, 1.15);
    if (ba && e) u.auge.value.set(e[0], 1 - e[1], e[2], 1 - e[3]);
    if (e) for (const [a, d, c] of AUGEN) if (t >= a && t < a + d) { const kipp = t > 18 && t < 19.42 ? 0.006 : 0 /* Kopf im Nacken: Öffnung sitzt tiefer */; u.auge.value.set(e[0], 1 - e[1] - kipp, e[2], 1 - e[3] - kipp); const s = weich(t, a, a + 0.07) * (1 - weich(t, a + d - 0.18, a + d)) * (0.9 + 0.25 * bass + 0.1 * wackel(t * 9)); u.augef.value.setRGB(c[0] * s, c[1] * s, c[2] * s); }
    this.geist.forEach((q, i) => {
      q.gruppe.visible = !!zieh; if (!zieh) return;
      const v0 = q.u, an = weich(t, zieh[0], zieh[0] + 0.12) * (1 - weich(t, zieh[1] - 0.2, zieh[1])), k = i + 1, s = zieh[3];
      q.gruppe.position.copy(p.gruppe.position).add(v(s * k * (0.07 + 0.035 * bass), 0, -0.06 * k)); q.gruppe.scale.copy(p.gruppe.scale);
      v0.licht.value = 0.5; v0.ton.value.setRGB(0.6, 0.85, 1.3); v0.deck.value = an * [0.42, 0.27, 0.15][i]; v0.fuss.value = u.fuss.value; v0.zeit.value = t; v0.verz.value = vz * 0.6; v0.c1.value.setRGB(0.3, 0.42, 0.6); v0.c2.value.setRGB(0.3, 0.42, 0.6);
    });
  }
  private bild(t: number, b: Blick) {
    this.kino.zeige(this.s, this.k, this.rauch.szene, this.text.szene, this.text.kamera, t, b, [this.bo]);
  }
}
