// Clips laden, Bilder daraus holen, Person freistellen, Helligkeit und Lage der Person messen
import { demoClip } from "./demo.js";
const warte = (el, e, ms = 4000) => new Promise((ja) => { const f = () => { clearTimeout(z); el.removeEventListener(e, f); ja(true); }, z = setTimeout(() => { el.removeEventListener(e, f); ja(false); }, ms); el.addEventListener(e, f); });
export const neuesVideo = (url) => { const v = document.createElement("video"); v.muted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto"; if (url) { v.src = url; v.load(); } return v; };
/** iPhones laden Bilder erst nach einem kurzen Abspielen */
const wecke = async (v) => { try { await Promise.race([v.play(), new Promise((r) => setTimeout(r, 900))]); } catch { /* Stromsparmodus */ } v.pause(); };
export const spring = async (v, t) => { if (v.readyState < 1) await warte(v, "loadedmetadata"); const z = Math.min(Math.max(0, t), Math.max(0, (v.duration || 1e9) - 0.03)); if (Math.abs(v.currentTime - z) < 0.004 && v.readyState >= 2) return; const w = warte(v, "seeked"); v.currentTime = z; await w; if (v.readyState < 2) await warte(v, "loadeddata", 1500); };
let zahl = 0;
export const ladeClip = async (file) => {
  const url = URL.createObjectURL(file), v = neuesVideo(url); if (v.readyState < 1) await warte(v, "loadedmetadata", 15000); if (!v.videoWidth) { URL.revokeObjectURL(url); throw new Error("kein Bild"); } await wecke(v);
  let dauer = v.duration; if (!isFinite(dauer)) { v.currentTime = 1e7; await warte(v, "durationchange", 4000); dauer = isFinite(v.duration) ? v.duration : 10; }
  const c = { id: "c" + Date.now().toString(36) + zahl++, name: file.name, file, url, dauer, w: v.videoWidth, h: v.videoHeight, vw: v.videoWidth, vh: v.videoHeight, rand: [0, 0, 1, 1], gut: [], v }; await spring(v, Math.min(1, dauer / 3)); return c;
};
/** Clip ansehen: schwarze Ränder (Bildschirmaufnahmen) finden und helle, bewegte Stellen bewerten, damit keine leeren Bilder ins Edit kommen */
export const bewerte = async (c) => {
  if (c.demo) return; const G = 96, n = Math.round(Math.min(20, Math.max(6, c.dauer / 1.5))), k = document.createElement("canvas"); k.width = k.height = G; const x = k.getContext("2d", { willReadFrequently: true }), v = neuesVideo(c.url), hell = new Float32Array(G * G), bilder = [];
  for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n) * c.dauer; if (!i) await wecke(v); await spring(v, t); x.drawImage(v, 0, 0, G, G); const d = x.getImageData(0, 0, G, G).data, h = new Float32Array(G * G); for (let j = 0; j < G * G; j++) { h[j] = (d[j * 4] * 0.3 + d[j * 4 + 1] * 0.59 + d[j * 4 + 2] * 0.11) / 255; if (h[j] > hell[j]) hell[j] = h[j]; } bilder.push([t, h]); }
  const voll = (i, quer) => { let z = 0; for (let j = 0; j < G; j++) if (hell[quer ? i * G + j : j * G + i] > 0.07) z++; return z / G > 0.3; }, kante = (quer) => { let a = 0, b = G - 1; while (a < G * 0.4 && !voll(a, quer)) a++; while (b > G * 0.6 && !voll(b, quer)) b--; return a >= G * 0.4 || b <= G * 0.6 ? [0, 1] : [a ? (a + 1) / G : 0, b < G - 1 ? b / G : 1]; };
  const [x0, x1] = kante(false), [y0, y1] = kante(true); c.rand = c.rand0 = [x0, y0, x1, y1]; c.w = c.vw * (x1 - x0); c.h = c.vh * (y1 - y0);
  let alt = null; c.gut = bilder.map(([t, h]) => { let m = 0, s = 0, b = 0, z = 0; for (let j = 0; j < G * G; j++) { const X = (j % G) / G, Y = Math.floor(j / G) / G; if (X < x0 || X > x1 || Y < y0 || Y > y1) continue; z++; m += h[j]; s += h[j] * h[j]; if (alt) b += Math.abs(h[j] - alt[j]); } m /= z; s = Math.sqrt(Math.max(0, s / z - m * m)); alt = h; return [t, Math.min(1, m * 5) * Math.min(1, s * 7) + Math.min(0.3, b / z)]; });
  v.removeAttribute("src"); v.load();
};
export const probe = demoClip();

let seg = null, segLauf = null; export const segStand = { an: false, fehler: null };
export const ladePerson = () => (segLauf ??= (async () => {
  try {
    const [{ ImageSegmenter }, m] = await Promise.all([import("../lib/vision.js"), fetch(new URL("../lib/selfie.bin", import.meta.url)).then((r) => { if (!r.ok) throw new Error("Modell " + r.status); return r.arrayBuffer(); })]);
    const ort = (n) => new URL("../lib/" + n, import.meta.url).href;
    seg = await ImageSegmenter.createFromOptions({ wasmLoaderPath: ort("vision_wasm_internal.js"), wasmBinaryPath: ort("vision_wasm_internal.wasm") }, { baseOptions: { modelAssetBuffer: new Uint8Array(m), delegate: "CPU" }, runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false }); segStand.an = true;
  } catch (e) { segStand.fehler = e; console.warn("Person-Erkennung nicht verfügbar", e); } return segStand.an;
})());

/** macht aus einem Videobild alles, was der Motor braucht */
export class Bildgeber {
  constructor(max = 1280) { this.max = max; const k = (w, h, r) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d", { willReadFrequently: !!r })]; }; [this.bild, this.bx] = k(16, 16); [this.klein, this.kx] = k(256, 256, true); [this.mini, this.mx] = k(32, 32, true); [this.st, this.sx] = k(64, 64, true); this.ruh = null; this.m = new Uint8Array(65536); this.roh = new Float32Array(65536); this.maske = { w: 256, h: 256, d: this.m, neu: true }; this.ton = null; this.person = [0.5, 0.5, 0]; this.seg = null; this.letzt = null; }
  groesse(w, h) { const f = Math.min(1, this.max / Math.max(w, h)), W = Math.max(2, Math.round(w * f)), H = Math.max(2, Math.round(h * f)); if (this.bild.width !== W || this.bild.height !== H) { this.bild.width = W; this.bild.height = H; } return [W, H]; }
  /** Verwackeln messen: Verschiebung zum vorigen Bild suchen, der geglättete Weg bleibt, der Rest wird ausgeglichen */
  ruhe(male, frisch) { const S = 64, x = this.sx; male(x, S, S); const d = x.getImageData(0, 0, S, S).data, g = new Float32Array(S * S); for (let i = 0; i < S * S; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; const R = this.ruh; if (frisch || !R) { this.ruh = { g, p: [0, 0], s: [0, 0] }; return [0, 0]; }
    const fehl = (dx, dy) => { let s = 0; for (let y = 8; y < 56; y += 2) for (let a = 8; a < 56; a++) s += Math.abs(g[(y + dy) * S + a + dx] - R.g[y * S + a]); return s; }; let b = [0, 0], m = fehl(0, 0) * 0.985; for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) if (dx || dy) { const f = fehl(dx, dy); if (f < m) { m = f; b = [dx, dy]; } } const fein = (q) => { const f = (o) => fehl(b[0] + (q ? 0 : o), b[1] + (q ? o : 0)), l = f(-1), c = f(0), r = f(1), n = l + r - 2 * c; return n > 1 ? Math.max(-0.5, Math.min(0.5, (l - r) / (2 * n))) : 0; }, v = [b[0] + fein(0), b[1] + fein(1)];
    R.g = g; return [0, 1].map((i) => { R.p[i] += v[i] / S; R.s[i] += (R.p[i] - R.s[i]) * 0.07; const o = R.p[i] - R.s[i]; return Math.max(-0.032, Math.min(0.032, o)); }); }
  /** male(ctx, w, h) zeichnet das Bild; schnitt = Kennung des Schnitts (bei Wechsel nicht glätten); zeit = Zeit im Clip */
  nimm(clip, male, schnitt, zeit, ohneMaske = false) {
    const key = clip.id + "|" + zeit.toFixed(4) + "|" + schnitt; if (key === this.letzt) return { bild: this.bild, maske: { ...this.maske, neu: false }, person: this.person, motiv: this.mo, korr: clip.korr, ton: this.ton, neu: false }; this.letzt = key;
    const [W, H] = this.groesse(clip.w, clip.h); let frisch = schnitt !== this.seg || zeit < this.zeit || zeit - this.zeit > 0.3; this.seg = schnitt; this.zeit = zeit; if (clip.demo) { this.bx.save(); this.bx.scale(W / clip.w, H / clip.h); clip.male(this.bx, zeit); this.bx.restore(); } else { const [x0, y0, x1, y1] = clip.rand, w = W / (x1 - x0), h = H / (y1 - y0); this.bx.save(); if (clip.ruhig) { const [dx, dy] = this.ruhe(male, frisch); this.bx.translate(W / 2 - dx * w, H / 2 - dy * h); this.bx.scale(1.07, 1.07); this.bx.translate(-W / 2, -H / 2); } this.bx.translate(-x0 * w, -y0 * h); male(this.bx, w, h); this.bx.restore(); }
    this.mx.drawImage(this.bild, 0, 0, 32, 32); const d = this.mx.getImageData(0, 0, 32, 32).data, L = new Uint8Array(1024); if (clip.korr) { const g = clip.korr; for (let i = 0; i < 4096; i++) if (i % 4 < 3) d[i] = 255 * Math.min(1, (d[i] / 255) * g[i % 4]) ** g[3]; } for (let i = 0; i < 1024; i++) L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11; // harte Schnitte innerhalb eines Clips: danach alles neu messen
    if (this.vor) { let a = 0; for (let i = 0; i < 1024; i++) a += Math.abs(L[i] - this.vor[i]); if (a / 1024 > 22) frisch = true; } this.vor = L.slice(); L.sort(); const lo = Math.min(0.35, L[40] / 255), hi = Math.max(0.3, L[985] / 255), g = frisch || !this.ton ? 1 : 0.12; this.ton = [lo, hi].map((v, i) => (this.ton ? this.ton[i] + (v - this.ton[i]) * g : v));
    let neu = false; if (clip.demo) { this.kx.save(); this.kx.scale(256 / clip.w, 256 / clip.h); clip.maske(this.kx, zeit); this.kx.restore(); const q = this.kx.getImageData(0, 0, 256, 256).data; for (let i = 0; i < 65536; i++) this.m[i] = q[i * 4]; neu = true; }
    else if (seg && !ohneMaske) { this.kx.drawImage(this.bild, 0, 0, 256, 256); const r = seg.segment(this.klein), M = r.confidenceMasks?.[0]; if (M) { const q = M.getAsFloat32Array(), a = frisch ? 1 : 0.68; let h = 0, w = 0; for (let i = 0; i < 65536; i++) { if (q[i] > 0.85) h++; if (q[i] > 0.2) w++; this.roh[i] += (q[i] - this.roh[i]) * a; }
      // unsichere Masken (Autos, Karten) nicht als Person gelten lassen
      const s = h / (w || 1); this.sicher = frisch ? s : this.sicher + (s - this.sicher) * 0.2; this.da = frisch ? s > 0.5 : this.da ? this.sicher > 0.4 : this.sicher > 0.58; const f = this.da ? 255 : 0; for (let i = 0; i < 65536; i++) this.m[i] = this.roh[i] * f; neu = true; } r.close(); }
    else if (!seg) { if (this.person[2]) { this.m.fill(0); neu = true; } this.person = [0.5, 0.5, 0]; }
    if (neu) { let s = 0, sx = 0, oben = -1; for (let y = 0; y < 256; y += 4) { let z = 0; for (let x = 0; x < 256; x += 4) { const v = this.m[y * 256 + x] > 128 ? 1 : 0; z += v; sx += v * x; } s += z; if (oben < 0 && z > 3) oben = y / 256; } const da = s / 4096, P = da > 0.03 ? [sx / s / 256, Math.min(0.9, oben + 0.3), da] : [this.person[0], this.person[1], da], k = frisch ? 1 : 0.14; this.person = this.person.map((v, i) => v + (P[i] - v) * k); }
    let mo = null; if (this.sucht && clip.schau) { const z = this.sucht(clip, zeit); if (z) { const r = clip.rand0 && clip.rand0 !== clip.rand ? [clip.rand0[0] + z[0] * (clip.rand0[2] - clip.rand0[0]), clip.rand0[1] + z[1] * (clip.rand0[3] - clip.rand0[1])] : z; mo = frisch || !this.mo ? r : [0, 1].map((i) => this.mo[i] + (r[i] - this.mo[i]) * 0.12); } } this.mo = mo;
    return { bild: this.bild, maske: { ...this.maske, neu }, person: this.person, motiv: mo, korr: clip.korr, ton: this.ton, neu: true };
  }
}
