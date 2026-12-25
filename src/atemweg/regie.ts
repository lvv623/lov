/** Szenenplan: verteilt Figuren, Kulissen, Licht, Kamera und Effekte auf Gesang und Beat (Zeiten = Sekunden im Lied) */
import * as THREE from "three";
import { Mocap } from "../kinshasa/figur";
import { Anzeige, Buendel, Glitzer, Herz, Innenraum, Lunge, Plan, Regen, Scheine, Spraywand, Steine, Zellenwand, beton, boden, diamant, gitterstaebe, glas, kegel, laterne, muster, stadt, tippen, uhr, wagen } from "./dinge";
import { Kino, blick, type Blick } from "./kino";
import { Mann, type Zug } from "./mann";
import { AnimiertesObjekt, Einflug, tafelbild, type ObjektWerte } from "./objekt";
import { fall, klemm, misch, stoss, wackel, weich, zuf } from "./physik";
import { Funken, Rauch, type Funkenflug, type Lampe, type Quelle } from "./rauch";
import { BLOCK, Liedtext, MONO, type Block } from "./schrift";
import takt from "./takt.json";
const V3 = THREE.Vector3;
type V3 = THREE.Vector3;
const v = (x: number, y: number, z: number) => new V3(x, y, z);
const F = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
export const LAENGE = 34.2;
export interface Worte {
  tafeln: { spray: string; wand: string[]; navi: string[]; monitor: string[]; werbung: string[] };
  bloecke: Block[];
}
export interface Material {
  modelle: ArrayBuffer;
  mocap: ArrayBuffer;
  auto: HTMLImageElement;
  pistole: HTMLImageElement;
  worte: Worte;
}
/** Schnitte */
const S = [0, 1.08, 2.43, 3.36, 6.26, 7.44, 9.98, 11.24, 13.7, 15.55, 17.45, 18.5, 19.5, 20.46, 21.36, 22.55, 23.5, 25.08, 26.36, 28.75, 30.1, 32.62, LAENGE];
/** Bassschläge: Zeit, Stärke */
const SCHLAG: [number, number][] = [[1.08, 1], [2.53, 0.6], [2.96, 0.8], [4.86, 1], [6.28, 0.5], [7.22, 0.5], [8.64, 0.6], [9.36, 0.4], [10.07, 0.6], [10.99, 0.5], [12.44, 0.8], [13.13, 0.5], [14.24, 1.2], [14.55, 0.8], [14.8, 1], [15.02, 0.8], [16.2, 0.5], [16.92, 0.7], [17.62, 0.5], [18.08, 0.9], [19.98, 1.4], [20.69, 0.9], [21.4, 0.7], [22.34, 0.4], [23.77, 0.9], [24.47, 0.5], [25.18, 0.6], [26.11, 0.4], [27.56, 0.9], [28.25, 0.5], [29.1, 0.8], [29.4, 1.2], [29.93, 1], [30.6, 0.6], [31.3, 0.8], [32.0, 0.5]];
const wert = (k: number[], t: number) => k[Math.min(k.length - 1, Math.max(0, Math.round(t * 60)))];

export class Regie {
  r: THREE.WebGLRenderer;
  private kino: Kino;
  private s = new THREE.Scene();
  private k = new THREE.PerspectiveCamera(40, 9 / 16, 0.05, 120);
  private rauch: Rauch;
  private funken = new Funken();
  private text: Liedtext;
  private g: Record<string, THREE.Object3D> = {};
  private key = new THREE.SpotLight(0xffffff, 0, 0, 0.6, 0.7, 2);
  private rimR = new THREE.SpotLight(0xffffff, 0, 0, 0.7, 0.8, 2);
  private rimK = new THREE.SpotLight(0xffffff, 0, 0, 0.7, 0.8, 2);
  private fuell = new THREE.HemisphereLight(0x8890a0, 0x201012, 0.2);
  private m: Mann[];
  private bo;
  private stadt;
  private kegel;
  private regen = new Regen();
  private autos = [wagen(), wagen(), wagen()];
  private lat = [laterne(-2.6, -2.5), laterne(2.8, -5.5, "#ffe2c8"), laterne(-2.9, -9)];
  private herz: Herz;
  private herz2: Herz;
  private lunge: Lunge;
  private wand;
  private zelle;
  private gitter = gitterstaebe(9, 0.2);
  private ferrari: [AnimiertesObjekt, Einflug];
  private waffe: [AnimiertesObjekt, Einflug];
  private scheine = new Scheine(150);
  private buendel: Buendel;
  private steine1: Steine;
  private steine2: Steine;
  private plan;
  private innen;
  private bank;
  private zaehler;
  private monitor;
  private werbung;
  private tuerme = new THREE.Group();
  private uhr = uhr(1);
  private dia = diamant();
  private glitzer = new Glitzer(9);
  private loch = { zeit: { value: 0 }, loch: { value: v(9, 9, 0) }, loch2: { value: v(9, 9, 0) }, loch3: { value: v(9, 9, 0) } };
  constructor(canvas: HTMLCanvasElement, d: Material) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true }));
    r.setPixelRatio(1);
    r.setSize(1080, 1920, false);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.kino = new Kino(r, 1080, 1920);
    this.rauch = new Rauch(this.kino.tiefe);
    this.text = new Liedtext(d.worte.bloecke, this.kino.tiefe);
    this.umgebung();
    const s = this.s, rein = (n: string, o: THREE.Object3D) => { this.g[n] = o; s.add(o); return o; };
    for (const l of [this.key, this.rimR, this.rimK]) s.add(l, l.target);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.012;
    this.key.shadow.radius = 4;
    s.add(this.fuell, this.funken.netz);
    const mo = new Mocap(new Int16Array(d.mocap));
    this.m = [new Mann(d.modelle, mo, true), new Mann(d.modelle, mo, false, false), new Mann(d.modelle, mo)];
    this.m.forEach((x, i) => rein(`m${i}`, x.root));
    this.lunge = new Lunge(d.modelle, true);
    this.lunge.gruppe.scale.setScalar(0.172);
    this.lunge.gruppe.position.set(0, 0.148, 0.018);
    this.m[0].innen.add(this.lunge.gruppe);
    this.bo = boden(this.kino.spiegel);
    rein("boden", this.bo);
    this.stadt = stadt();
    rein("stadt", this.stadt);
    this.lat.forEach((l, i) => rein(`lat${i}`, l));
    this.autos.forEach((a, i) => rein(`auto${i}`, a));
    rein("regen", this.regen.netz);
    this.herz = new Herz(d.modelle);
    this.herz2 = new Herz(d.modelle);
    rein("herz", this.herz.gruppe);
    rein("herz2", this.herz2.gruppe);
    const { tafeln: tx } = d.worte;
    this.wand = new Spraywand(tx.spray);
    const wg = new THREE.Group(), bt = beton();
    this.wand.netz.position.set(0, 1.5, 0);
    wg.add(this.wand.netz);
    for (const x of [-1, 1]) { const q = new THREE.Mesh(new THREE.BoxGeometry(3, 4.4, 0.4), bt); q.position.set(x * 3.5, 2.2, 0); q.receiveShadow = true; wg.add(q); }
    const ob = new THREE.Mesh(new THREE.BoxGeometry(4, 1.6, 0.3), bt); ob.position.set(0, 3.8, 0); wg.add(ob);
    wg.position.z = -1.1;
    rein("wand", wg);
    this.zelle = new Zellenwand(tx.wand, 2.6, 1.95);
    const zg = new THREE.Group(), hi = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), bt);
    this.zelle.netz.position.set(0, 1.75, 0.004); hi.position.set(0, 2.5, 0); hi.receiveShadow = true;
    const zb = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), bt); zb.rotation.x = -Math.PI / 2; zb.position.z = 3; zb.receiveShadow = true;
    zg.add(this.zelle.netz, hi, zb); zg.position.z = -1;
    rein("zelle", zg);
    rein("gitter", this.gitter);
    const wa: ObjektWerte = { variante: "seitlich", ort: v(0.02, 0.6, 0.55), breite: 2.62, ein: 4.86, vorlauf: 1.2, masse: 2.6, feder: 210, daempfung: 14, aufprall: 1, beat: 0.12, schweben: 0.12, unschaerfe: 1, leuchten: 0.7, helligkeit: 1.25 };
    const ab = tafelbild(d.auto, d.auto.width, d.auto.height, 0.09, 0.5);
    this.ferrari = [new AnimiertesObjekt(ab, wa, { nx: 60, dick: 0.05, spiegel: true }), new Einflug(ab, wa, { nx: 40, dick: 0.05, spiegel: true })];
    const pw: ObjektWerte = { variante: "silhouetteFall", ort: v(0, 1.3, 0.6), breite: 1.06, ein: 19.98, vorlauf: 0.44, aus: 20.42, abgang: "zoom", masse: 1.4, drehung: 0.5, aufprall: 1, beat: 1, leuchten: 0.9, helligkeit: 1.9 };
    const pb = tafelbild(d.pistole, d.pistole.width, d.pistole.height, 0.035, 1);
    this.waffe = [new AnimiertesObjekt(pb, pw, { nx: 60, dick: 0.05, lagen: 8, lagenabstand: 0.006 }), new Einflug(pb, pw, { nx: 40, dick: 0.05, lagen: 8, lagenabstand: 0.006 })];
    for (const [n, a] of [["ferrari", this.ferrari], ["waffe", this.waffe]] as const) { const q = new THREE.Group(); q.add(a[0].gruppe, a[1].gruppe); rein(n, q); }
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6), glas(this.loch, 1.5 / 2.6, 0.6));
    gl.position.set(0, 1.4, 1.15); gl.renderOrder = 7;
    rein("glas", gl);
    rein("scheine", this.scheine.netz);
    this.buendel = new Buendel([12.44, 12.5, 12.58, 12.67, 12.75, 12.84, 12.9, 13.0, 13.07, 13.13, 13.2, 13.28, 13.34, 13.42], 0.95, v(0, 0, 0.75));
    rein("buendel", this.buendel.gruppe);
    this.steine1 = new Steine([[14.24, -0.62, 0.7, 0.78], [14.55, 0.66, 0.55, 0.7], [14.8, 0.02, 1.05, 0.62], [15.02, -0.95, 1.5, 0.5], [15.2, 0.95, 1.55, 0.55]]);
    rein("steine1", this.steine1.gruppe);
    this.steine2 = new Steine([[28.94, -0.9, -0.5, 0.9], [29.1, 0.85, -0.7, 0.85], [29.4, 0, 0.1, 1.15], [29.66, -0.75, 1.0, 0.75], [29.93, 0.75, 1.0, 0.95]]);
    rein("steine2", this.steine2.gruppe);
    this.plan = new Plan(15.5, 16.18, 15.6);
    this.plan.gruppe.position.set(0, 1.62, -0.9);
    const pg = new THREE.Group(), ph = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), bt); ph.position.set(0, 2.5, -0.93); ph.receiveShadow = true; pg.add(this.plan.gruppe, ph);
    rein("plan", pg);
    this.innen = new Innenraum((c, t) => {
      const w = 960, h = 640, g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#14080a"); g.addColorStop(1, "#050304"); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.save(); c.translate(w / 2, h * 0.92); c.transform(1, 0, 0, 0.45, 0, 0); c.strokeStyle = "rgba(255,60,45,.32)"; c.lineWidth = 6;
      const f = (t * 190) % 160; for (let i = -9; i < 10; i++) { c.beginPath(); c.moveTo(i * 60, 0); c.lineTo(i * 160, -1300); c.stroke(); } for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(-900, -i * 160 + f); c.lineTo(900, -i * 160 + f); c.stroke(); }
      c.strokeStyle = "#ff3424"; c.lineWidth = 26; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -430); c.lineTo(180, -720); c.lineTo(180, -1300); c.stroke(); c.restore();
      c.fillStyle = "rgba(4,2,3,.72)"; c.fillRect(0, 0, w, 400); c.fillStyle = "#fff"; c.font = `900 138px ${BLOCK}`;
      const z: [number, number][] = [[18.5, 18.86], [18.94, 19.4], [19.36, 19.7]];
      tx.navi.forEach((q, i) => { const s1 = tippen(q, t, ...z[i]); c.fillStyle = i === 1 ? "#ff4030" : "#fff"; if (s1) c.fillText(s1 + (s1.length < q.length ? "|" : ""), 46, 136 + i * 122); });
      c.font = `400 40px ${MONO}`; c.fillStyle = "#b9a9a9"; c.fillText("187 km/h", 730, 600); c.fillText("03:27", 46, 600);
    });
    this.innen.gruppe.position.set(0, 0, 0);
    rein("innen", this.innen.gruppe);
    this.bank = new Anzeige(720, 520, 1.5, (c, t) => {
      c.fillStyle = "#0a0304"; c.fillRect(0, 0, 720, 520); c.fillStyle = "#ff3a28"; c.font = `400 62px ${MONO}`; c.fillText("KONTOSTAND", 50, 105); c.fillRect(50, 132, 620, 5);
      const k = 1 - klemm((t - 10.05) / 0.8), n = k > 0 ? Math.pow(k, 2.2) * 98765.43 : 0;
      c.font = `400 122px ${MONO}`; c.textAlign = "right"; if (t < 10.95 || Math.floor(t * 9) % 2) c.fillText(n.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "€", 690, 300);
      c.textAlign = "left"; c.font = `400 52px ${MONO}`; c.fillText(tippen("> KONTO LEER", t, 10.85, 11.1), 50, 440);
    }, "pixel", 2.2);
    const bg = new THREE.Group(), rh = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.26, 0.3), new THREE.MeshPhysicalMaterial({ color: "#121214", roughness: 0.5, metalness: 0.6 }));
    rh.position.z = -0.16; rh.castShadow = true; bg.add(this.bank.netz, rh); bg.position.set(0, 1.75, 0); rein("bank", bg);
    this.zaehler = new Anzeige(1000, 220, 1.95, (c, t) => {
      c.fillStyle = "#070202"; c.fillRect(0, 0, 1000, 220); c.fillStyle = "#ff3222"; c.font = `400 188px ${MONO}`; c.textAlign = "center";
      const k = klemm((t - 12.3) / 1.2); c.fillText(`${Math.round(Math.pow(k, 1.7) * 999999).toLocaleString("de-DE")}€`, 500, 172);
    }, "pixel", 2.4);
    this.zaehler.netz.position.set(0, 2.32, -0.85); rein("zaehler", this.zaehler.netz);
    this.monitor = new Anzeige(900, 700, 1.7, (c, t) => {
      c.fillStyle = "#0b0c0e"; c.fillRect(0, 0, 900, 700);
      for (let i = 0; i < 260; i++) { const z = Math.floor(t * 24); c.fillStyle = `rgba(200,205,215,${zuf(i + z * 3) * 0.17})`; c.fillRect(zuf(i * 3 + z) * 900, zuf(i * 7 + z) * 700, 50 * zuf(i + z), 3); }
      c.strokeStyle = "rgba(230,232,240,.5)"; c.lineWidth = 4; for (const [x, y, a, b] of [[40, 40, 1, 1], [860, 40, -1, 1], [40, 660, 1, -1], [860, 660, -1, -1]]) { c.beginPath(); c.moveTo(x + a * 70, y); c.lineTo(x, y); c.lineTo(x, y + b * 70); c.stroke(); }
      c.fillStyle = "#ff2a1c"; if (Math.floor(t * 3) % 2) { c.beginPath(); c.arc(82, 92, 15, 0, 7); c.fill(); } c.font = `400 44px ${MONO}`; c.fillStyle = "#dfe2ea"; c.fillText("KAM 04", 112, 107); c.fillText(`03:27:${(22 + t % 30).toFixed(2)}`, 540, 107);
      c.font = `900 205px ${BLOCK}`; tx.monitor.forEach((q, i) => { const a = [[22.56, 22.94], [22.98, 23.3]][i], s1 = tippen(q, t, a[0], a[1]); c.fillStyle = i ? "#ff3a2a" : "#fff"; c.fillText(s1 + (s1.length < q.length && s1 ? "_" : ""), 62, 330 + i * 210); });
    }, "glatt", 1.35);
    const mg = new THREE.Group(), mr = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.48, 0.5), rh.material); mr.position.z = -0.26; mg.add(this.monitor.netz, mr); mg.position.set(0, 1.6, 0); rein("monitor", mg);
    this.werbung = new Anzeige(900, 1100, 3.6, (c, t) => {
      c.fillStyle = "#1a0203"; c.fillRect(0, 0, 900, 1100); const g = c.createRadialGradient(450, 550, 60, 450, 550, 750); g.addColorStop(0, "#c50d12"); g.addColorStop(1, "#2a0204"); c.fillStyle = g; c.fillRect(0, 0, 900, 1100);
      const z = [[25.18, 25.3], [25.46, 25.68], [25.96, 26.16]]; tx.werbung.forEach((q, i) => { const w = q.split(" "); let gr = 330; c.font = `900 ${gr}px ${BLOCK}`; gr *= Math.min(1.12, 800 / c.measureText(q).width); c.font = `900 ${gr}px ${BLOCK}`; const y = 340 + i * 320; let x = 450 - c.measureText(q).width / 2; w.forEach((u, j) => { const a = t - z[i][j] + 0.04; if (a > 0) { c.save(); const e = 1 + 0.5 * Math.pow(1 - klemm(a / 0.1), 2); c.translate(x + c.measureText(u).width / 2, y - gr * 0.36); c.scale(e, e); c.textAlign = "center"; c.fillStyle = i === 1 ? "#0a0102" : "#fff"; c.fillText(u, 0, gr * 0.36); c.restore(); } x += c.measureText(u + " ").width; }); });
    }, "pixel", 1.35);
    this.werbung.u.px.value.set(300, 366);
    // wachsende Türme
    const tm = muster({ roughness: 0.4, metalness: 0.3 }, "c=vec3(.022,.022,.027);rauh=.35;", "", 0, {}, `{ vec3 nn=abs(normalize(cross(dFdx(vW),dFdy(vW)))); vec2 f=nn.x>nn.z?vW.zy:vW.xy; if(nn.y<.5){ vec2 k=floor(f*vec2(4.4,3.)), r=fract(f*vec2(4.4,3.)); float w=step(.14,r.x)*step(r.x,.86)*step(.2,r.y)*step(r.y,.82), h=h31(vec3(k,3.)); totalEmissiveRadiance+=w*step(.62,h)*(h>.9?vec3(1.6,.08,.05):vec3(.62,.5,.36))*(.2+h*.7); } }`);
    for (let i = 0; i < 26; i++) { const b = 1.8 + zuf(i) * 1.8, g = new THREE.BoxGeometry(b, 1, b); g.translate(0, 0.5, 0); const q = new THREE.Mesh(g, tm), a = i * 2.4; q.position.set(Math.sin(a) * (4 + i * 0.55), 0, -7 - Math.abs(Math.cos(a)) * (3 + i * 0.6)); q.userData.h = 7 + zuf(i + 9) * 17; this.tuerme.add(q); }
    const wt = new THREE.Mesh(new THREE.BoxGeometry(4.2, 16, 3), tm); wt.position.set(0, 0, -5.6); this.werbung.netz.position.set(0, 5.4, -4.05); wt.userData.h = 1; this.tuerme.add(wt, this.werbung.netz);
    rein("tuerme", this.tuerme);
    rein("uhr", this.uhr);
    rein("dia", this.dia);
    rein("glitzer", this.glitzer.netz);
    this.kegel = [0, 1].map(() => { const q = kegel(this.kino.tiefe, F(0.3, 0.3, 0.33), 6, 1.9); this.rauch.szene.add(q); return q; });
  }
  /** Lichtstudio für Spiegelungen auf Stoff, Metall und Chrom */
  private umgebung() {
    const e = new THREE.Scene(), p = new THREE.PMREMGenerator(this.r),
      f = (x: number, y: number, z: number, w: number, h: number, c: THREE.Color) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); q.position.set(x, y, z); q.lookAt(0, 0, 0); e.add(q); };
    e.background = F(0.012, 0.012, 0.015);
    f(-5, 3, 3, 1.6, 6, F(5, 5.2, 5.8)); f(5, 1.5, -2, 1.2, 7, F(6, 0.25, 0.15)); f(0, 6, 0, 5, 1.4, F(2.4, 2.4, 2.7)); f(3.5, 0, 5, 0.6, 3, F(1.8, 1.8, 2.1)); f(-4, -1, -4, 1, 4, F(3.4, 0.2, 0.12));
    this.s.environment = p.fromScene(e, 0.02).texture;
    this.s.environmentIntensity = 0.3;
  }
  private zeig(...n: string[]) {
    for (const k in this.g) this.g[k].visible = n.includes(k);
  }
  private licht(l: THREE.SpotLight, von: V3, zu: V3, f: THREE.Color, st: number, w = 0.6) {
    l.position.copy(von); l.target.position.copy(zu); l.color.copy(f); l.intensity = st; l.angle = w;
  }
  private strasse(t: number, st = 1, tempo = 9) {
    this.bo.u.zeit.value = t;
    // Laternen flackern, Wagen fahren mit Scheinwerfern vorbei
    this.lat.forEach((l, i) => { const fl = zuf(Math.floor(t * 22) + i * 31) > 0.16 || Math.floor(t * 1.7 + i) % 3 ? 1 : 0.12; ((l.children[2] as THREE.Mesh).material as THREE.MeshBasicMaterial).color.copy(i === 1 ? F(7, 6, 5.2) : F(9, 0.55, 0.3)).multiplyScalar(fl * st); });
    this.autos.forEach((a, i) => {
      const hin = i % 2 ? 1 : -1, p = ((t * tempo * (0.9 + i * 0.12) + i * 13) % 40) - 20;
      a.position.set(p * hin, 0, -5.5 - i * 2.6); a.rotation.y = hin > 0 ? 0 : Math.PI;
    });
  }
  render(t: number) {
    const b = blick(), bass = wert(takt.bass, t), snare = wert(takt.snare, t), si = Math.max(0, S.findLastIndex((x) => x <= t)), x = t - S[si], dauer = S[si + 1] - S[si], q = klemm(x / dauer);
    const Q: Quelle[] = [], L: Lampe[] = [], K: Funkenflug[] = [];
    const cam = { p: v(0, 1.5, 3), z: v(0, 1.5, 0), f: 40, r: 0, hand: 1, hub: 0 };
    const [m0, m1, m2] = this.m;
    for (const m of this.m) { m.z.uSil.value = 0; m.z.uRoe.value = 0; m.z.uAuf.value = 1; m.z.uRand.value.setRGB(1, 0.05, 0.03); m.wind(0.6); m.augen(0); }
    this.key.color.setRGB(1, 1, 1); this.key.intensity = this.rimR.intensity = this.rimK.intensity = 0;
    this.fuell.intensity = 0.22; this.s.environmentIntensity = 0.3;
    this.kegel.forEach((k) => (k.visible = false));
    let regen = 0;
    const um = 0.02;
    const dunst = (farbe = F(0.5, 0.5, 0.55), d = 0.1, y = 0.25, z = -0.6): Quelle => ({ von: S[si] - 5, bis: 99, rate: 9, leben: 5, ort: (z0) => v((zuf(z0 * 31.7) - 0.5) * 5, y * zuf(z0 * 17.3), z + (zuf(z0 * 11.1) - 0.5) * 2.4), tempo: 0.1, streuung: 1, groesse: [0.35, 1.1], dichte: d, auftrieb: 0.05, wirbel: 0.09, farbe });
    const zugrauch = (m: Mann, zeiten: Zug[], menge = 1) => {
      // Fahne an der Glut (vor und hinter der Figur) und Ausatmen
      const g = m.glutort(), mu = m.mund(0.015), ri = m.blickrichtung();
      Q.push({ von: S[si] - 1.6, bis: 99, rate: 42, leben: 1.9, ort: () => g, raum: 0.002, richtung: () => v(0.05, 1, -0.05), tempo: 0.13, streuung: 0.12, groesse: [0.005, 0.085], dichte: 0.3, auftrieb: 0.2, wirbel: 0.05, bremse: 0.5 });
      for (const z of zeiten) Q.push({ von: z.aus, bis: z.ende, rate: 330 * menge, leben: 3.2, ort: () => mu, raum: 0.008, richtung: (y) => ri.clone().add(v(Math.sin(y * 9) * 0.08, Math.sin(y * 13) * 0.05, 0)), tempo: 1.25, streuung: 0.17, groesse: [0.016, 0.36], dichte: 0.34, auftrieb: 0.1, wirbel: 0.13, bremse: 2.1 });
      const st = m.stand.glut;
      L.push({ ort: g, r: 0.012, farbe: F(1, 0.22, 0.04).multiplyScalar(0.012 + 0.03 * st) });
      for (const z of zeiten) K.push({ t0: z.zieht, dauer: z.weg - z.zieht + 0.3, n: 46, ort: g, tempo: 0.28, hin: v(0.1, 0.5, 0.3), g: 0.25, leben: 0.9, dicke: 0.0011 });
    };
    const kopf = v(0, 1.68, 0);

    if (si === 0) {
      // Extremnah im Profil am Joint, dann reißt die Kamera um Hand und Rauch herum nach vorn
      this.zeig("m0", "boden", "stadt", "lat0", "lat1", "auto0", "auto1", "regen"); this.strasse(t);
      const z = [{ heran: -1, zieht: -0.05, weg: 1.02, aus: 1.2, ende: 2.2 }];
      m0.haltung({ t, zuege: z, kopf: [0.05, 0] });
      const g = m0.glutort(), e = Math.pow(weich(t, 0.42, 1.08), 1.6),
        w = misch(-1.62 + t * 0.55, 0.12, e), r = misch(0.4 - t * 0.12, 1.1, e), c = g.clone().lerp(v(0, 1.66, 0.05), 0.35 + e * 0.5);
      cam.p = c.clone().add(v(Math.sin(w) * r, misch(0.0, 0.06, e) + 0.16 * Math.sin(Math.PI * klemm(e)), Math.cos(w) * r)); cam.z = c; cam.f = misch(33, 38, e); cam.r = (1 - e) * 0.16 - 0.1; cam.hand = 0.12 + e * 0.6;
      b.fokus = cam.p.distanceTo(g) + e * 0.06; b.blende = 0.3; b.zoom = 0.28 * Math.sin(Math.PI * klemm(e)); b.licht = 1.25; b.rgb = 0.004 + e * 0.012; b.dunkel = 1 - weich(t, 0, 0.1);
      this.licht(this.rimR, v(1.6, 2.4, -1.3), kopf, F(1, 0.05, 0.03), 26); this.licht(this.rimK, v(-1.6, 2.3, -1), kopf, F(0.65, 0.8, 1), 14); this.licht(this.key, v(-1.1, 2.6, 1.6), kopf, F(0.8, 0.86, 1), 5);
      zugrauch(m0, z); regen = 0.8;
    } else if (si === 1) {
      // Drop: Blitz, Augen glühen, Rauch bricht aus dem Mund
      this.zeig("m0", "boden", "stadt", "lat0", "lat1", "lat2", "auto0", "auto1", "auto2", "regen"); this.strasse(t, 1, 14);
      const z = [{ heran: -1, zieht: -0.05, weg: 1.02, aus: 1.12, ende: 2.1 }];
      m0.haltung({ t, zuege: z, kopf: [-0.02, 0] }); m0.augen(weich(x, 0, 0.06) * (1 - weich(x, 0.6, 1.1)) * 1.1 + bass * 0.12); m0.wind(1.4);
      cam.p = v(-0.42 + q * 0.5, 0.92 + q * 0.12, misch(1.2, 2.15, 1 - Math.pow(1 - q, 3))); cam.z = v(0, 1.52, 0); cam.hub = 0.34; cam.f = 52; cam.r = 0.09 - q * 0.12;
      b.fokus = cam.p.distanceTo(v(0, 1.6, 0.1)); b.blende = 0.5; b.weiss = 0.85 * stoss(x, 0.14); b.stoss = [0.5, 0.62, x * 1.5, 1 - q];
      const bl = stoss(x, 0.35) + 0.8 * stoss(x - 0.2, 0.2);
      this.licht(this.key, v(-1.4, 3.2, 2.2), v(0, 1.4, 0), F(0.75, 0.85, 1), 26 + bl * 160); this.licht(this.rimR, v(1.8, 2.3, -1.6), v(0, 1.4, 0), F(1, 0.05, 0.03), 75); this.licht(this.rimK, v(-1.8, 2.6, -1.4), v(0, 1.4, 0), F(0.7, 0.82, 1), 38);
      L.push({ ort: v(1.2, 1.9, -0.9), farbe: F(0.9, 0.05, 0.03) }, { ort: v(-1, 2.1, 0.9), farbe: F(0.5, 0.55, 0.65).multiplyScalar(0.7 + bl) });
      Q.push(dunst()); zugrauch(m0, z, 1.15); regen = 1;
    } else if (si === 2) {
      // Schwarze Herzsilhouette, das rote Herz fällt hinein, pocht und zerbricht
      this.zeig("herz", "herz2", "boden"); this.bo.u.zeit.value = t;
      const T = 2.96, r = t < T, c = v(0, 1.45, 0), da = t - 2.5, po = klemm(da / 0.08);
      this.herz.gruppe.scale.setScalar(0.5 * (r ? misch(0.4, 1, 1 - Math.exp(-da * 14) * Math.cos(da * 26)) : 1)); this.herz.gruppe.position.copy(c); this.herz.gruppe.visible = da > 0;
      const bruch = Math.max(0, t - 3.22);
      this.herz.z.uSil.value = r ? 1 : 0; this.herz.z.uRand.value.setRGB(1.6, 0.05, 0.03).multiplyScalar(po); this.herz.u.uPuls.value = r ? 0 : stoss(t - T, 0.2) * 0.7 + bass * 0.35; this.herz.u.uGlut.value = r ? 0 : 0.12 + bruch * 7; this.herz.u.uBruch.value = bruch ? 0.05 + bruch * 4.2 : 0;
      this.herz.gruppe.rotation.y = -0.25 + x * 0.5; this.herz2.gruppe.visible = r && t > T - 0.3; this.herz2.gruppe.position.copy(c).add(v(0, Math.abs(fall(t - T, 40, 0)) + (T - t) * 2, 0)); this.herz2.gruppe.scale.setScalar(0.5); this.herz2.gruppe.rotation.set((T - t) * 1.5, -0.25 + x * 0.5, (T - t) * 2); this.herz2.u.uGlut.value = 0; if (r) b.wisch = [0, 0.05 * weich(t, T - 0.25, T)];
      cam.p = v(0.2 - q * 0.4, 1.35, 3.3 - q * 0.75); cam.z = v(0, 1.42, 0); cam.f = 42; b.fokus = cam.p.distanceTo(c); b.blende = 0.35; b.stoss = [0.5, 0.5, (t - T) * 1.7, t > T ? 1 - (t - T) * 2 : 0]; b.weiss = 0.35 * stoss(t - T, 0.1); b.rot = 0.5 * stoss(t - 3.22, 0.2);
      this.licht(this.key, v(-2, 3.4, 2.2), c, F(1, 0.92, 0.9), 65); this.licht(this.rimR, v(2, 2, -1.6), c, F(1, 0.04, 0.03), 130); this.licht(this.rimK, v(-2, 1.5, -1.7), c, F(0.8, 0.86, 1), 70);
      L.push({ ort: c, farbe: F(1.2, 0.05, 0.03).multiplyScalar(r ? 0.15 : 0.5 + bass) }, { ort: v(-1.5, 2.6, 1), farbe: F(0.5, 0.5, 0.56) });
      Q.push(dunst(undefined, 0.13, 1.6), { von: T, bis: T + 0.12, rate: 700, leben: 1, ort: () => c.clone(), raum: 0.3, streuung: 1, tempo: 2.2, groesse: [0.06, 0.4], dichte: 0.22, bremse: 3 });
      K.push({ t0: T, n: 130, ort: c, tempo: 3.6 }, { t0: 3.22, n: 260, ort: c, tempo: 5 });
    } else if (si === 3) {
      // Straße: Graffiti an der Hauswand, der Sportwagen rutscht in seine Silhouette
      this.zeig("wand", "ferrari", "boden", "lat1", "regen"); this.strasse(t); const T = 4.86;
      this.wand.u.fo.value = weich(t, 4.5, 5.2); this.wand.u.lauf.value = weich(t, 5, 6.3);
      this.ferrari[0].setze(t, bass); this.ferrari[1].setze(t);
      const an = klemm((t - T) / 1.4), a = t < T ? klemm(x / 1.5) : 1;
      cam.p = v(misch(-0.9, 0.35, a) - an * 0.75, 1.25 - an * 0.35, misch(8.3, 7.6, a) - an * 0.9); cam.z = v(misch(-0.3, 0, a) - an * 0.18, misch(1.65, 1.5, a) - an * 0.12, -0.3); cam.f = 41; cam.r = -0.03 + an * 0.05;
      b.fokus = cam.p.z - 0.55; b.blende = 0.16; b.wisch = [0.1 * stoss(x, 0.16) + 0.05 * stoss(t - T, 0.2), 0];
      const ps = Math.sin(t * 17);
      this.licht(this.key, v(-2.4, 4.4, 3.4), v(0, 1.4, -0.9), F(1, 0.93, 0.88), 120 * (zuf(Math.floor(t * 18)) > 0.1 ? 1 : 0.35), 0.62); this.licht(this.rimR, v(3.2, 3, 1.4), v(0, 1.6, -1), F(1, 0.06, 0.04), 70 + 50 * ps, 0.8); this.licht(this.rimK, v(-3, 2, 0.4), v(0, 1.6, -1), F(0.4, 0.55, 1), 30 - 24 * ps, 0.8);
      const k = this.kegel[0]; k.visible = true; k.position.set(-2, 4.6, 0.8); k.rotation.set(0, 0, 0.42); k.u.k.value = 0.8;
      L.push({ ort: v(-1.6, 2.8, 1.4), farbe: F(0.9, 0.85, 0.8) }, { ort: v(1.8, 1.2, 1.4), farbe: F(0.8, 0.06, 0.04) });
      for (const rx of [-0.5, 1.15]) Q.push({ von: T - 0.12, bis: T + 0.65, rate: 130, leben: 2.4, ort: () => v(rx, 0.12, 0.7), raum: 0.12, richtung: () => v(0.9, 0.35, 0.1), streuung: 0.4, tempo: 1.3, groesse: [0.09, 0.62], dichte: 0.3, auftrieb: 0.13 });
      Q.push(dunst(undefined, 0.08, 0.3, 0.4), { von: 4.55, bis: 5.15, rate: 90, leben: 0.7, ort: (z) => v(-1.7 + 3.4 * weich(z, 4.5, 5.2), 2.15, -0.9), raum: 0.1, tempo: 0.3, streuung: 1, groesse: [0.04, 0.24], dichte: 0.2, farbe: F(1.6, 0.12, 0.1) });
      K.push({ t0: T - 0.08, dauer: 0.16, n: 150, ort: v(-0.7, 0.07, 1), tempo: 3.4, hin: v(-1.1, 0.5, 0.3) }); regen = 1;
    } else if (si === 4) {
      // Röntgenblick: Rauch füllt die Lunge
      this.zeig("m0"); const ro = weich(t, 6.34, 6.52);
      const z = [{ heran: 5.6, zieht: 6.24, weg: 6.98, aus: 7.42, ende: 8.4 }]; m0.z.uRoe.value = ro; m0.haltung({ t, zuege: z, kopf: [0.02, 0.18] });
      const u = this.lunge.u; u.uFuell.value = weich(t, 6.4, 7.3); u.uLuft.value = m0.stand.luft + bass * 0.25; u.uZeit.value = t; u.uHell.value = ro * (1 + bass * 0.7);
      cam.p = v(0.34 - q * 0.5, 1.52, misch(1.75, 1.05, weich(q, 0, 1))); cam.z = v(0, misch(1.5, 1.41, q), 0); cam.f = 44; b.fokus = cam.p.z; b.blende = 0.25; b.ton = [0.85, 0]; b.farbe = 0.8; b.weich = 0.16 * bass * weich(q, 0.4, 1); b.dunkel = 0.3 * weich(t, 7.2, 7.44) + 0.25 * weich(q, 0.3, 1) * (1 - bass); b.vhs = 0.8; b.bloom = 1; b.nebel = 0;
      this.licht(this.rimR, v(1.6, 2.3, -1.3), kopf, F(1, 0.05, 0.03), 40 * (1 - ro)); this.licht(this.key, v(-1.2, 2.7, 1.8), kopf, F(0.8, 0.88, 1), 24 * (1 - ro));
      L.push({ ort: v(-1, 2.2, 0.5), farbe: F(0.35, 0.45, 0.6) }, { ort: v(0.8, 1, 0.5), farbe: F(0.4, 0.03, 0.03) }); Q.push(dunst(undefined, 0.1, 2.2, -0.9)); zugrauch(m0, z);
    } else if (si === 5) {
      // Zelle: Strich für Strich zählen die Tage; die Kamera zieht durch die Gitterstäbe zurück
      this.zeig("zelle", "gitter", "m1"); this.gitter.position.z = 1.55; const w = weich(t, 8.3, 9.1);
      this.zelle.u.fo.value = t < 8.3 ? misch(0.05, 0.28, klemm((t - 7.46) / 0.75)) : misch(0.33, 1, klemm((t - 8.35) / 1.25));
      m1.haltung({ t, ort: v(0.2, 0, 1.18), kopf: [0.22, -0.1], faust: true, links: { ort: v(0.27, 1.3, 0.35), w: 1 }, rechts: { ort: v(-0.16, 1.36, 0.35), w: 1 }, neig: 0.08, saat: 3 }); this.g.m1.visible = w > 0.25; this.g.gitter.visible = w > 0.12;
      const wn = weich(t, 7.44, 7.95); cam.p = v(misch(0.6, 0, wn) - w * 0.4, misch(2.05, 1.5, w), misch(misch(0.7, 2.35, wn), 4.0, w)); cam.z = v(misch(-0.3, 0.03, wn), misch(2.02, 1.52, w), -1); cam.f = misch(56, 36, w); cam.r = 0.05 * (1 - w);
      b.fokus = misch(cam.p.z + 1, cam.p.z - 1.2, weich(t, 9.2, 9.6)); b.blende = 0.3; b.ton = [0.6, 0]; b.zoom = 0.16 * Math.sin(Math.PI * w); b.farbe = 0.7;
      this.licht(this.key, v(1.6, 3.6, 2.6), v(0, 1.6, -0.9), F(0.8, 0.9, 1.05), 75, 0.55); this.licht(this.rimR, v(-2, 2.6, 0.3), v(0.3, 1.4, 1), F(1, 0.06, 0.04), 45); this.licht(this.rimK, v(2.2, 2.6, 0.2), v(0.3, 1.4, 1), F(0.6, 0.8, 1.1), 55);
      const k = this.kegel[0]; k.visible = true; k.position.set(1.5, 3.5, 1.4); k.rotation.set(0.5, 0, -0.45); k.u.k.value = 1.1;
      L.push({ ort: v(1.2, 2.6, 0.6), farbe: F(0.6, 0.7, 0.85) }); Q.push(dunst(undefined, 0.09, 1.8, 0.2));
      const n = Math.floor((t - 8.35) * 24); if (t > 8.35 && t < 9.6) K.push({ t0: 8.35 + n / 24, n: 7, ort: v(-0.7 + zuf(n) * 1.3, 1.3 + zuf(n + 4) * 0.4, -0.95), tempo: 1.2, hin: v(0, 0.2, 0.8), leben: 0.4 });
    } else if (si === 6) {
      // Bankterminal: der Kontostand rast auf null
      this.zeig("bank", "boden"); this.bo.u.zeit.value = t; this.bank.setze(t);
      cam.p = v(0.7 - q * 0.75, 1.5 + q * 0.2, misch(4.6, 3.35, Math.pow(q, 0.6))); cam.z = v(0, 1.62 - q * 0.17, 0); cam.f = 40; cam.r = 0.06 - q * 0.08; b.fokus = cam.p.z; b.blende = 0.3; b.rgb = 0.005; b.vhs = 0.7; b.glitch = 0.25 * stoss(t - 10.9, 0.3);
      this.licht(this.key, v(-1.4, 3.4, 2), v(0, 1.4, 0), F(0.9, 0.93, 1), 30); this.licht(this.rimR, v(1.8, 2, -1.2), v(0, 1.6, 0), F(1, 0.05, 0.03), 60);
      L.push({ ort: v(0, 1.75, 0.5), farbe: F(0.7, 0.05, 0.03) }); Q.push(dunst(undefined, 0.12, 0.6, 0.2));
      K.push({ t0: 10.85, n: 60, ort: v(0.4, 1.9, 0.05), tempo: 2.2, hin: v(0, 0, 0.7) });
    } else if (si === 7) {
      // Bargeld: Bündel schlagen auf, Scheine segeln, die Zähltafel rast
      this.zeig("m0", "boden", "scheine", "buendel", "zaehler"); this.bo.u.zeit.value = t; const T = 12.44;
      const arme = weich(t, 12.2, 12.6); m0.haltung({ t, kopf: [-0.12 - arme * 0.12, 0], links: { ort: v(0.62, 1.12, 0.32), w: arme }, rechts: { ort: v(-0.62, 1.12, 0.32), w: arme } });
      this.scheine.regen(t, T - 0.12, 1.25, 3.3, v(0, 0, 0.35)); this.buendel.setze(t); this.zaehler.setze(t);
      const d = weich(t, 11.24, 12.4), e = weich(t, T, 13.7); cam.p = v(misch(-0.95, 0.1, d) + e * 0.55, misch(1.62, 0.5, d) + e * 0.35, misch(1.25, 3.2, d) + e * 0.3); cam.z = v(0, misch(1.66, 1.28, d) + e * 0.05, 0.1); cam.hub = 0.30; cam.f = misch(36, 46, d); cam.r = -0.05 + e * 0.08;
      b.fokus = misch(cam.p.distanceTo(kopf), cam.p.z - 0.7, stoss(t - T, 0.7)); b.blende = 0.34; b.ton = [0, weich(t, 12.3, 12.7)]; b.farbe = misch(0.5, 0.95, b.ton[1]); b.weiss = 0.3 * stoss(t - T, 0.12);
      const g = b.ton[1]; this.licht(this.key, v(-1.5, 3.7, 2.4), v(0, 1.2, 0), F(1, misch(0.95, 0.82, g), misch(1, 0.55, g)), 85); this.licht(this.rimR, v(1.9, 2.5, -1.4), v(0, 1.4, 0), F(1, misch(0.05, 0.5, g), misch(0.03, 0.12, g)), 90); this.licht(this.rimK, v(-1.9, 2.4, -1.4), v(0, 1.4, 0), F(1, 0.9, 0.75), 50);
      const k = this.kegel[0]; k.visible = true; k.position.set(0, 4.8, -0.2); k.rotation.set(0, 0, Math.sin(t) * 0.05); k.u.k.value = 0.7 * arme;
      L.push({ ort: v(-1.2, 2.6, 0.8), farbe: F(0.8, 0.65, 0.4) }, { ort: v(0, 2.3, -0.5), farbe: F(0.5, 0.04, 0.03) }); Q.push(dunst(undefined, 0.09, 0.4));
      for (let i = 0; i < 6; i++) Q.push({ von: T + i * 0.13, bis: T + i * 0.13 + 0.06, rate: 220, leben: 0.9, ort: () => v((zuf(i) - 0.5) * 1.4, 0.03, 0.7 + zuf(i + 5) * 0.4), raum: 0.12, streuung: 0.8, tempo: 0.7, groesse: [0.05, 0.24], dichte: 0.15 });
    } else if (si === 8) {
      // Steine schlagen vor ihm ein
      this.zeig("m0", "boden", "steine1", "stadt", "lat0", "lat1", "auto1", "regen"); this.strasse(t); const z = [{ heran: 14.3, zieht: 14.75, weg: 15.35, aus: 15.6, ende: 16 }];
      m0.haltung({ t, ort: v(0, 0, -0.5), zuege: z, kopf: [0.1, 0] }); m0.wind(1.6); this.steine1.setze(t);
      cam.p = v(misch(0.9, -0.3, q), 0.42 + q * 0.28, 4.3 - q * 0.5); cam.z = v(0, 1.0, 0); cam.hub = 0.30; cam.f = 43; cam.r = -0.07 + q * 0.1; b.fokus = cam.p.z - 0.6; b.blende = 0.22; b.wisch = [0, 0.03 * SCHLAG.reduce((s, [a]) => s + (a > 14 ? stoss(t - a, 0.12) : 0), 0)];
      this.licht(this.key, v(-2.2, 4.2, 2.8), v(0, 0.8, 0.3), F(1, 0.95, 0.92), 125); this.licht(this.rimR, v(2.3, 2.4, -2), v(0, 1, 0), F(1, 0.05, 0.03), 170); this.licht(this.rimK, v(-2.3, 2.6, -2), v(0, 1, 0), F(0.75, 0.85, 1), 60);
      L.push({ ort: v(1.5, 1.6, -1), farbe: F(1.1, 0.06, 0.04) }, { ort: v(-1.4, 2.6, 1.4), farbe: F(0.7, 0.7, 0.75) }); Q.push(dunst(undefined, 0.09, 0.3));
      for (const o of this.steine1.l) { Q.push({ von: o.t, bis: o.t + 0.12, rate: 480, leben: 1.7, ort: () => v(o.p.x, 0.06, o.p.z), raum: 0.3, streuung: 0.9, richtung: () => v(0, 0.35, 0.2), tempo: 1.7, groesse: [0.08, 0.55], dichte: 0.24, bremse: 3.2, auftrieb: 0.05, farbe: F(0.9, 0.86, 0.8) }); K.push({ t0: o.t, n: 45, ort: v(o.p.x, 0.05, o.p.z + 0.2), tempo: 3.4, hin: v(0, 0.7, 0.2), farbe: F(0.6, 0.55, 0.5), dicke: 0.012 }); }
      zugrauch(m0, z); regen = 1;
    } else if (si === 9) {
      // Der Plan: Linien entstehen, Laser tasten ab, Standbild mit Kontur
      this.zeig("plan", "m0"); const fr = t > 16.92 && t < 17.12, tt = fr ? 16.92 : t; this.plan.setze(tt, 15.95); const nah = weich(tt, 16.3, 16.8);
      m0.haltung({ t: tt, ort: v(misch(0.95, 0.12, nah), 0, 0.55), dreh: -0.25 * (1 - nah), kopf: [0.16, 0], saat: 2 }); this.g.m0.visible = tt > 16.28; m0.augen(weich(tt, 16.5, 16.7) * 0.9);
      cam.p = v(misch(-0.55, 0.1, q), 1.6, misch(1.55, 3.1, weich(tt, 15.9, 16.9))); cam.z = v(misch(-0.1, 0, q), 1.62, -0.9); cam.f = 46; cam.r = 0.07 - q * 0.09; b.fokus = misch(cam.p.z + 0.9, cam.p.z - 0.6, weich(tt, 16.4, 16.65)); b.blende = 0.4; b.glitch = 0.5 * stoss(t - 16.46, 0.25); b.riss = 0.6 * stoss(t - 16.46, 0.15);
      if (fr) { m0.z.uSil.value = 1; m0.z.uRand.value.setRGB(2.6, 2.6, 2.8); b.farbe = 0.2; b.licht = 0.8; b.rgb = 0.009; }
      this.licht(this.key, v(-1.6, 3.4, 2.4), v(0, 1.5, -0.4), F(0.9, 0.93, 1), 42); this.licht(this.rimR, v(1.7, 2.3, -0.5), v(0.1, 1.5, 0.5), F(1, 0.05, 0.03), 60); this.licht(this.rimK, v(-1.7, 2.3, -0.5), v(0.1, 1.5, 0.5), F(0.8, 0.88, 1), 34);
      L.push({ ort: v(0, 1.6, 0), farbe: F(0.6, 0.05, 0.03) }, { ort: v(-1, 2.6, 1), farbe: F(0.4, 0.4, 0.45) }); Q.push(dunst(undefined, 0.12, 2.6, 0.2));
    } else if (si === 10) {
      // Herz in Ketten, kalt; auf „Herz“ reißen sie
      this.zeig("herz", "boden"); this.bo.u.zeit.value = t; const T = 18.08, c = v(0, 1.5, 0), h = this.herz, re = Math.max(0, t - T);
      h.gruppe.visible = true; h.gruppe.position.copy(c); h.gruppe.rotation.y = -0.9 + x * 0.9 + re * 1.6; h.gruppe.scale.setScalar(0.47); h.z.uSil.value = 0; h.z.uAuf.value = weich(x, 0, 0.32); h.ketten.visible = true; h.reisse(re * 2.4); h.u.uPuls.value = bass * 0.9; h.u.uGlut.value = re > 0 ? 0.12 + re * 0.8 : 0; h.u.uBruch.value = Math.max(0, t - 18.36) * 5;
      cam.p = v(-0.3 + q * 0.6, 1.62, 2.9 - q * 0.45); cam.z = v(0, 1.45, 0); cam.f = 41; b.fokus = cam.p.z - 0.2; b.blende = 0.4; b.ton = [1 - weich(t, T, T + 0.12), 0]; b.farbe = 0.8; b.stoss = [0.5, 0.5, re * 1.8, re > 0 ? 1 - re * 2 : 0]; b.weiss = 0.3 * stoss(t - T, 0.1);
      const e = b.ton[0]; this.licht(this.key, v(-1.8, 3.2, 2.2), c, F(misch(1, 0.6, e), misch(0.9, 0.8, e), 1), 42); this.licht(this.rimR, v(2, 1.8, -1.5), c, F(misch(1, 0.15, e), misch(0.05, 0.35, e), misch(0.03, 1, e)), 130); this.licht(this.rimK, v(-2, 1.8, -1.5), c, F(0.6, 0.8, 1.1), 90);
      L.push({ ort: v(-1.4, 2.4, 0.8), farbe: F(0.4, 0.5, 0.65) }, { ort: c, farbe: F(0.9, 0.05, 0.03).multiplyScalar(re > 0 ? 1 : 0.1) }); Q.push(dunst(undefined, 0.12, 1.8)); K.push({ t0: T, n: 130, ort: c, tempo: 4.4 });
    } else if (si === 11 || si === 13) {
      // Autoinnenraum: Text im Navi, später Einschusslöcher in der Scheibe
      this.zeig("innen", "regen"); this.innen.setze(t); const sp = si === 13, u = this.innen.us;
      u.loch.value.set(0.52, 0.62, sp ? t - 20.5 : 0); u.loch2.value.set(0.72, 0.42, sp ? t - 20.69 : 0); u.loch3.value.set(0.36, 0.38, sp ? t - 20.98 : 0);
      if (sp) { cam.p = v(0.09, 1.2, 0.3 - q * 0.3); cam.z = v(0.09, 1.2, -1); cam.f = 64; b.fokus = 0.93 + cam.p.z; b.blende = 0.5; b.rot = 0.45 * stoss(t - 20.69, 0.14) + 0.3 * stoss(t - 20.5, 0.12); b.riss = 0.35 * stoss(t - 20.98, 0.15); const p = Math.sin(t * 21) > 0; L.push({ ort: v(0, 1.4, -0.4), farbe: p ? F(0.2, 0.01, 0.01) : F(0.02, 0.05, 0.22) }); b.farbe = 0.8; for (const [a, y, z] of [[20.5, 1.33, -0.02], [20.69, 1.14, 0.4], [20.98, 1.1, -0.27]]) K.push({ t0: a, n: 70, ort: v(z, y, -0.88), tempo: 1.9, hin: v(0, -0.1, 0.9), farbe: F(2.4, 2.5, 2.8), dicke: 0.002, g: 3, leben: 0.6 }); }
      else { cam.p = v(misch(-0.42, 0.06, weich(q, 0, 1)), misch(1.22, 1.07, weich(q, 0, 1)), misch(0.42, 0.2, weich(q, 0, 0.9))); cam.z = v(misch(-0.12, 0.08, q), misch(1.08, 0.96, q), -0.7); cam.f = misch(58, 50, q); b.fokus = cam.p.distanceTo(v(0.1, 0.96, -0.56)); b.blende = 0.34; b.wisch = [0.07 * stoss(x, 0.16), 0]; }
      const li = 0.5 + 0.5 * Math.sin(t * 9); this.licht(this.key, v(Math.sin(t * 4.5) * 1.4, 2.6, -1.8 + Math.cos(t * 4.5) * 0.6), v(0, 0.8, -0.2), F(1, 0.72, 0.6), 7 + li * 9, 0.9); this.licht(this.rimR, v(1.4, 1.5, 0.9), v(0, 0.8, -0.5), F(1, 0.06, 0.04), 7); this.licht(this.rimK, v(-1.3, 1.8, 0.7), v(0, 0.8, -0.5), F(0.6, 0.75, 1), 4);
      b.nebel = 0.02; this.s.environmentIntensity = 0.45; regen = 0; this.g.regen.visible = false; cam.hand = 0.7;
      Q.push({ von: S[si] - 3, bis: 99, rate: 9, leben: 3, ort: () => v(-0.35, 0.95, -0.1), raum: 0.14, tempo: 0.06, streuung: 1, groesse: [0.05, 0.34], dichte: 0.09, wirbel: 0.05 }); L.push({ ort: v(0.1, 1, -0.4), farbe: F(0.13, 0.03, 0.025) });
    } else if (si === 12) {
      // Pistole als Symbol: Silhouette, Einschlag, Knall, Einschusslöcher im Glas
      this.zeig("waffe", "glas", "boden", "stadt", "lat0", "lat1", "auto0", "auto2", "m1", "regen"); this.strasse(t, 1, 12); const T = 19.98;
      this.waffe[0].setze(t, bass); this.waffe[1].setze(t); m1.z.uSil.value = 0.8; m1.haltung({ t, ort: v(0, 0, -1.6), kopf: [0.2, 0] }); m1.augen(0.5 + bass);
      this.loch.zeit.value = t; this.loch.loch.value.set(0.25, 0.75, t - T); this.loch.loch2.value.set(0.8, 0.3, t - T - 0.13); this.loch.loch3.value.set(0.7, 0.82, t - T - 0.24);
      cam.p = v(0.25 - q * 0.35, 1.36, 3.35 - q * 0.35); cam.z = v(0, 1.36, 0); cam.f = 40; b.fokus = cam.p.z - 0.6; b.blende = 0.4; b.weiss = 0.9 * stoss(t - T, 0.09); b.rot = 0.6 * stoss(t - T - 0.07, 0.16); b.rgb = 0.003 + 0.03 * stoss(t - T, 0.25); b.stoss = [0.4, 0.55, (t - T) * 2, t > T ? 1 - (t - T) * 2.2 : 0]; b.dunkel = t > T - 0.05 && t < T - 0.02 ? 1 : 0;
      this.licht(this.key, v(-2, 3.4, 2.4), v(0, 1.2, 0), F(1, 0.95, 0.9), 40); this.licht(this.rimR, v(2, 2.6, -2.8), v(0, 1.3, -1.6), F(1, 0.05, 0.03), 130); this.licht(this.rimK, v(-2, 2.6, -2.8), v(0, 1.3, -1.6), F(0.7, 0.85, 1), 60);
      L.push({ ort: v(1.3, 1.8, -1.6), farbe: F(1.2, 0.06, 0.04) }, { ort: v(-0.7, 1.05, 0.7), farbe: F(3, 1.6, 0.7).multiplyScalar(stoss(t - T, 0.2) + 0.02) }); Q.push(dunst(undefined, 0.14, 1.4, -0.6), { von: T, bis: T + 0.16, rate: 420, leben: 1.6, ort: () => v(-0.52, 1.08, 0.62), raum: 0.02, richtung: () => v(-1, -0.45, 0.1), streuung: 0.25, tempo: 2, groesse: [0.03, 0.42], dichte: 0.3, bremse: 3.4 });
      K.push({ t0: T, n: 230, ort: v(-0.5, 1.09, 0.62), tempo: 5, hin: v(-1.2, -0.5, 0.2) }); regen = 1;
    } else if (si === 14) {
      // Ausatmen im Profil, Text steht im Rauch hinter ihm
      this.zeig("m0", "boden", "stadt", "lat0", "lat2", "auto0", "auto1", "regen"); this.strasse(t); const z = [{ heran: 20, zieht: 20.6, weg: 21.4, aus: 21.62, ende: 22.75 }];
      m0.haltung({ t, zuege: z, kopf: [-0.05, 0.1], ort: v(-0.2, 0, 0), dreh: 1.12 }); m0.wind(1.1);
      cam.p = v(0.3 - q * 0.25, 1.52 + q * 0.06, 1.35 + q * 0.4); cam.z = v(0.06, 1.7, 0); cam.hub = 0.00; cam.f = 42; cam.r = -0.04; b.fokus = cam.p.z - 0.08; b.blende = 0.5; b.ton = [0.5, 0]; b.weich = 0.12 * bass * q;
      this.licht(this.rimR, v(1.7, 2.3, -1.4), kopf, F(1, 0.05, 0.03), 80); this.licht(this.rimK, v(-1.7, 2.5, -1.3), kopf, F(0.65, 0.82, 1.1), 70); this.licht(this.key, v(-1.2, 2.9, 1.5), kopf, F(0.8, 0.88, 1), 13);
      L.push({ ort: v(1, 2.1, -0.4), farbe: F(0.9, 0.05, 0.04) }, { ort: v(0.5, 2.2, 0.9), farbe: F(0.3, 0.35, 0.42) }); zugrauch(m0, z, 1.7); regen = 0.8;
    } else if (si === 15) {
      // Überwachungsmonitor tippt mit
      this.zeig("monitor", "boden"); this.bo.u.zeit.value = t; this.monitor.setze(t); const e = Math.pow(weich(t, 23.36, 23.5), 2.4);
      cam.p = v(-0.75 + q * 0.7, 1.42 + q * 0.15, misch(4.9, 4.15, q) - e * 3); cam.z = v(0, 1.52, 0); cam.f = 40; cam.r = -0.09 + q * 0.09; b.fokus = cam.p.z; b.blende = 0.3; b.vhs = 1; b.zoom = e * 0.3; b.ton = [0.35, 0]; b.glitch = 0.4 * stoss(x, 0.2) + e * 0.6;
      this.licht(this.key, v(-1.5, 3.2, 2), v(0, 1.4, 0), F(0.8, 0.88, 1), 26); this.licht(this.rimR, v(1.8, 2.2, -1.2), v(0, 1.5, 0), F(1, 0.05, 0.03), 60); L.push({ ort: v(0, 1.6, 0.6), farbe: F(0.35, 0.38, 0.45) }); Q.push(dunst(undefined, 0.12, 0.7, 0.3));
    } else if (si === 16) {
      // Brüder aus Rauch vor der rasenden Uhr; Blitz, glühende Augen; am Ende verschwinden die Schatten
      this.zeig("m0", "m1", "m2", "boden", "uhr", "stadt", "lat0", "lat1", "auto2", "regen"); this.strasse(t); const weg = weich(t, 24.68, 25), bl = stoss(t - 23.77, 0.22) + 0.8 * stoss(t - 23.95, 0.16);
      this.uhr.position.set(0, 2.3, -2.6); this.uhr.scale.setScalar(1.45); this.uhr.zeit(Math.pow(x, 2.6) * 9 + x * 2); this.uhr.rotation.y = Math.sin(t) * 0.12;
      m0.haltung({ t, ort: v(0, 0, 0.35), kopf: [0.15, 0], joint: false }); m1.haltung({ t: t - 0.2, ort: v(-0.62, 0, -0.35), dreh: 0.12, kopf: [0.2, 0], saat: 4 }); m2.haltung({ t: t - 0.35, ort: v(0.62, 0, -0.35), dreh: -0.12, kopf: [0.18, 0], saat: 8 });
      m0.z.uAuf.value = weich(x, -0.1, 0.35); m1.z.uAuf.value = weich(x, 0.1, 0.6) * (1 - weg); m2.z.uAuf.value = weich(x, 0.25, 0.75) * (1 - weg); const au = weich(t, 24.1, 24.24); [m0, m1, m2].forEach((m) => { m.augen(au * (1 + bass)); m.wind(1.5); });
      cam.p = v(Math.sin(q * 1.2 - 0.6) * 1.1, 0.75 + q * 0.3, 3.9 - q * 0.7); cam.z = v(0, 1.4, -0.3); cam.hub = 0.27; cam.f = 43; b.fokus = cam.p.z - 0.35; b.blende = 0.18; b.weiss = 0.3 * bl; b.ton = [0.45, 0];
      this.licht(this.key, v(-1.8, 4, 2.4), v(0, 1.2, 0), F(0.8, 0.9, 1.1), 34 + bl * 260); this.licht(this.rimR, v(2, 2.8, -1.9), v(0, 1.3, 0), F(1, 0.05, 0.03), 150); this.licht(this.rimK, v(-2, 2.9, -1.9), v(0, 1.3, 0), F(0.7, 0.85, 1.1), 90 + bl * 100);
      L.push({ ort: v(1.4, 1.9, -1.2), farbe: F(1.2, 0.06, 0.04) }, { ort: v(-1.4, 2.2, -0.6), farbe: F(0.5, 0.6, 0.75).multiplyScalar(1 + bl * 3) }); Q.push(dunst(undefined, 0.13, 0.4));
      for (const m of [-0.62, 0.62]) Q.push({ von: 23.4, bis: 24.0, rate: 110, leben: 1.6, ort: (z) => v(m, 0.1 + zuf(z * 99) * 1.6, -0.3), raum: 0.2, tempo: 0.4, streuung: 1, groesse: [0.1, 0.5], dichte: 0.2 }, { von: 24.66, bis: 25.1, rate: 200, leben: 1.2, ort: (z) => v(m, 0.1 + zuf(z * 99) * 1.6, -0.3), raum: 0.2, tempo: 0.7, streuung: 1, groesse: [0.1, 0.5], dichte: 0.25 }); regen = 1.2;
    } else if (si === 17) {
      // Türme wachsen, die Leuchttafel trägt den Text
      this.zeig("tuerme", "boden", "regen"); this.bo.u.zeit.value = t; this.werbung.setze(t);
      this.tuerme.children.forEach((o, i) => { if (o.userData.h > 1) { const y = klemm((x + 0.25 - i * 0.022) / 0.6), e = 1 - Math.pow(1 - y, 3) * Math.cos(y * 7); o.scale.y = Math.max(0.01, o.userData.h * e); } });
      const e = weich(q, 0, 1); cam.p = v(misch(-2.4, 0.5, e), misch(1.1, 4.6, Math.pow(e, 0.8)), misch(6.2, 5.3, e)); cam.z = v(0, misch(3.9, 5.0, e), -4.6); cam.f = misch(50, 42, e); cam.r = 0.12 - e * 0.15; b.fokus = 9; b.blende = 0.1; b.nebel = 0.035; b.nebelfarbe = F(0.05, 0.012, 0.014); b.wisch = [0, 0.09 * stoss(x, 0.2)];
      this.licht(this.key, v(-4, 9, 4), v(0, 4, -5), F(0.8, 0.88, 1), 260, 0.8); this.licht(this.rimR, v(5, 5, 1), v(0, 4, -6), F(1, 0.05, 0.03), 420, 0.9); L.push({ ort: v(0, 5, -3), farbe: F(3, 0.2, 0.12) }); Q.push({ ...dunst(undefined, 0.16, 6, -4), groesse: [0.8, 2.4] }); regen = 1;
    } else if (si === 18) {
      // Geldwirbel, Gold, Diamant
      this.zeig("m0", "scheine", "boden", "dia", "glitzer"); this.bo.u.zeit.value = t; const T = 27.56, g = weich(t, 27.4, 27.7), z = [{ heran: 26.2, zieht: 26.7, weg: 27.35, aus: 27.62, ende: 28.6 }];
      m0.haltung({ t, zuege: z, kopf: [-0.06, 0] }); m0.wind(2.2); this.scheine.sturm(t, 26.35, 0.62);
      const w = -0.8 + q * 1.7; cam.p = v(Math.sin(w) * misch(1.9, 2.5, q), misch(1.05, 1.45, q), Math.cos(w) * misch(1.9, 2.5, q)); cam.z = v(0, 1.42, 0); cam.hub = 0.34; cam.f = 46; cam.r = 0.1 * Math.sin(w * 1.5); b.fokus = cam.p.length() * 0.8; b.blende = 0.34; b.ton = [0, g]; b.farbe = misch(0.5, 0.95, g); b.weiss = 0.3 * stoss(t - T, 0.12);
      const vor = new V3().subVectors(cam.z, cam.p).normalize(), re = new V3().crossVectors(vor, v(0, 1, 0)).normalize(), dp = cam.p.clone().addScaledVector(vor, 1.1).addScaledVector(re, 0.15).add(v(0, -0.1, 0)); this.dia.position.copy(dp); this.dia.scale.setScalar(Math.max(0.001, 1.05 * g)); this.dia.rotation.set(0.35, t * 3.4, 0.2);
      this.glitzer.setze(t, (i) => (i % 3 ? dp.clone().add(v((zuf(i) - 0.5) * 0.24, (zuf(i + 3) - 0.3) * 0.16, 0.02)) : v((zuf(i) - 0.5) * 1.4, 0.7 + zuf(i + 3) * 1.4, 0.4)), g, 0.34);
      this.licht(this.key, v(-1.6, 3.4, 2.3), v(0, 1.3, 0), F(1, misch(0.95, 0.8, g), misch(1, 0.5, g)), 75); this.licht(this.rimR, v(1.9, 2.4, -1.5), v(0, 1.4, 0), F(1, misch(0.05, 0.55, g), misch(0.03, 0.14, g)), 110); this.licht(this.rimK, v(-1.9, 2.5, -1.5), v(0, 1.4, 0), F(1, 0.92, 0.8), 70); this.s.environmentIntensity = 0.3 + g * 0.35;
      L.push({ ort: v(1.1, 2, -0.7), farbe: F(0.9, misch(0.06, 0.55, g), misch(0.04, 0.2, g)) }, { ort: v(-1.2, 2.3, 0.8), farbe: F(0.6, 0.55, 0.45) }); Q.push(dunst(undefined, 0.09, 0.4)); zugrauch(m0, z);
    } else if (si === 19) {
      // Blick von oben: Blöcke krachen auf den Asphalt
      this.zeig("steine2", "boden", "regen", "lat1"); this.strasse(t); this.steine2.setze(t); const w = 0.5 - q * 0.8;
      cam.p = v(Math.sin(w) * 2.6, 3.9 - q * 0.9, Math.cos(w) * 3.4); cam.z = v(0, 0.45, 0.1); cam.f = 52; cam.r = 0.14 - q * 0.25; b.fokus = cam.p.length(); b.blende = 0.15; b.zoom = 0.04 * SCHLAG.reduce((s, [a]) => s + (a > 28.8 ? stoss(t - a, 0.15) : 0), 0); b.rot = 0.14 * stoss(t - 29.4, 0.12);
      this.licht(this.key, v(-2.6, 4.6, 1.4), v(0, 0.3, 0), F(1, 0.94, 0.9), 150); this.licht(this.rimR, v(2.6, 1.6, -2.4), v(0, 0.4, 0), F(1, 0.05, 0.03), 110); this.licht(this.rimK, v(-2.8, 1.4, -2), v(0, 0.4, 0), F(0.7, 0.85, 1), 70);
      L.push({ ort: v(1.6, 1.2, -1), farbe: F(1.4, 0.07, 0.05) }, { ort: v(-1.6, 2.6, 1), farbe: F(0.8, 0.78, 0.76) });
      for (const o of this.steine2.l) { Q.push({ von: o.t, bis: o.t + 0.12, rate: 500, leben: 1.6, ort: () => v(o.p.x, 0.06, o.p.z), raum: 0.35, streuung: 1, richtung: () => v(0, 0.3, 0), tempo: 2.1, groesse: [0.1, 0.6], dichte: 0.2, bremse: 3.2, farbe: F(0.9, 0.86, 0.8) }); K.push({ t0: o.t, n: 60, ort: v(o.p.x, 0.06, o.p.z), tempo: 4.2, hin: v(0, 0.8, 0) }); } regen = 1;
    } else if (si === 20) {
      // Drei gehen auf die Kamera zu, Schattenkopien laufen nach
      this.zeig("m0", "m1", "m2", "boden", "stadt", "lat0", "lat1", "lat2", "auto0", "auto1", "auto2", "regen"); this.strasse(t, 1, 13); const vz = -2.6 + x * 1.05, geh = (d: number): ["gehen", number, number] => ["gehen", 0.6 + Math.max(0, x - d) * 1.0, 0.8];
      m0.haltung({ t, ort: v(0, 0, vz), clip: geh(0), kopf: [0.12, 0] }); m1.haltung({ t, ort: v(-0.72, 0, vz - 0.55), clip: geh(-0.35), kopf: [0.16, 0.05], saat: 4 }); m2.haltung({ t, ort: v(0.72, 0, vz - 0.65), clip: geh(-0.6), kopf: [0.14, -0.05], saat: 7 });
      m1.z.uSil.value = 0.75; m2.z.uSil.value = 0.75; const zl = [stoss(t - 31.3, 0.5), stoss(t - 31.58, 0.6)]; [m0, m1, m2].forEach((m) => { m.augen(0.35 + bass * 0.9 + zl[0]); m.wind(1.8); });
      cam.p = v(Math.sin(t * 1.3) * 0.25, 0.6 + q * 0.35, misch(1.7, 2.75, q)); cam.z = v(0, 1.22, -2); cam.hub = 0.22; cam.f = 46; cam.r = Math.sin(t * 2.1) * 0.05; b.fokus = cam.p.z - vz; b.blende = 0.3; b.glitch = 0.55 * zl[0] + 0.5 * zl[1]; b.riss = 0.5 * zl[1]; b.rot = 0.4 * zl[0]; b.licht = 1.08;
      this.licht(this.key, v(-2, 4, 1.8), v(0, 1.1, vz), F(1, 0.94, 0.92), 80); this.licht(this.rimR, v(2.4, 2.8, vz - 2.6), v(0, 1.2, vz), F(1, 0.05, 0.03), 230); this.licht(this.rimK, v(-2.4, 2.9, vz - 2.6), v(0, 1.2, vz), F(0.7, 0.85, 1.1), 120);
      L.push({ ort: v(1.6, 1.8, vz - 1.4), farbe: F(1.6, 0.08, 0.05) }, { ort: v(-1.6, 2.2, vz - 1), farbe: F(0.7, 0.8, 1) }); Q.push({ ...dunst(undefined, 0.15, 0.5, vz - 0.4) }); regen = 1.3;
    } else {
      // Stille: ein letzter Zug; die Kamera kreist zurück auf das Anfangsbild, damit die Schleife schließt
      this.zeig("m0"); const z = [{ heran: 32, zieht: 32.72, weg: 34.6, aus: 35, ende: 36 }]; m0.haltung({ t, zuege: z, kopf: [0.05, 0] }); m0.augen(weich(t, 33.1, 33.35) * (1 - weich(t, 33.75, 33.95)) * 1.2);
      const g = m0.glutort(), e = 1 - weich(t, 32.85, 34.05), w = misch(-1.62, 0.12, e), r = misch(0.4, 1.02, e), c = g.clone().lerp(v(0, 1.66, 0.05), 0.35 + e * 0.5);
      cam.p = c.clone().add(v(Math.sin(w) * r, 0.06 * e + 0.16 * Math.sin(Math.PI * e), Math.cos(w) * r)); cam.z = c; cam.f = misch(33, 38, e); cam.r = (1 - e) * 0.16 - 0.1; cam.hand = 0.12 + e * 0.4; b.fokus = cam.p.distanceTo(g); b.blende = 0.35; b.dunkel = weich(t, 34.05, 34.18); b.licht = 1.15;
      this.licht(this.rimR, v(1.6, 2.4, -1.3), kopf, F(1, 0.05, 0.03), 20 * (0.6 + e * 0.4)); this.licht(this.rimK, v(-1.6, 2.3, -1), kopf, F(0.65, 0.8, 1), 12 * (0.6 + e * 0.4)); this.licht(this.key, v(-1.1, 2.6, 1.6), kopf, F(0.8, 0.86, 1), 3 * (0.6 + e * 0.4)); L.push({ ort: v(0.6, 2, -0.3), farbe: F(0.3, 0.02, 0.02) }); zugrauch(m0, z);
    }

    // Erschütterung, Handkamera, Schnittblitze
    let st = 0; for (const [a, s0] of SCHLAG) if (t >= a) st += s0 * stoss(t - a, 0.32);
    const h = cam.hand, zi = (n: number) => wackel(t * 1.5, n) * 0.6 + wackel(t * 3.7, n + 9) * 0.25, ru = (n: number) => wackel(t * 24, n) * st;
    const ent = cam.p.distanceTo(cam.z);
    cam.p.add(v(zi(1) * 0.02 + ru(2) * 0.014, zi(3) * 0.018 + ru(4) * 0.018, 0).multiplyScalar(h * Math.min(1.6, ent * 0.4)));
    this.k.position.copy(cam.p); this.k.up.set(0, 1, 0); this.k.lookAt(cam.z); this.k.rotateZ(cam.r + (zi(5) * 0.012 + ru(6) * 0.016) * h); this.k.rotateX(ru(7) * 0.007 * h); this.k.fov = cam.f - st * 0.9; this.k.updateProjectionMatrix(); this.k.projectionMatrix.elements[9] += cam.hub; this.k.projectionMatrixInverse.copy(this.k.projectionMatrix).invert(); this.k.updateMatrixWorld(true);
    b.rgb += st * 0.006 + snare * 0.0015; b.zoom += st * 0.035; b.linse += st * 0.05;
    if (si > 1 && si < 21) { const c = stoss(x, 0.07); if (si % 3 === 0) b.weiss = Math.max(b.weiss, 0.4 * c); else if (si % 3 === 1) b.wisch[0] += 0.12 * c; else b.glitch = Math.max(b.glitch, 0.55 * c); }
    b.wisch[0] += ru(8) * 0.006; b.wisch[1] += ru(9) * 0.008;
    this.regen.setze(t, this.k, regen); if (!regen) this.regen.netz.visible = false;
    for (const k of this.kegel) k.u.zeit.value = t;
    this.funken.setze(t, K);
    this.rauch.setze(t, Q, L, this.k, um);
    this.text.setze(t, bass);
    this.bild(t, b);
  }
  private bild(t: number, b: Blick) {
    this.kino.zeige(this.s, this.k, this.rauch.szene, this.text.szene, this.text.kamera, t, b, [this.bo]);
  }
}
