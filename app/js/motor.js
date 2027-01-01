// Zeichnet ein Bild des Edits zu einer beliebigen Zeit: 1. Stil (Aufnahme, Person, Text, Gegenstand), 2. Kamera (Zoom, Wackeln, Übergänge, Unschärfe)
import { KOPF, FUSS, STILE } from "./stile.js";
import { klemm, raus, weich } from "./plan.js";

const rgb = (f) => [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16) / 255);
const VERT = "#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}";
const KAMERA = `#version 300 es
precision highp float;in vec2 uv;out vec4 aus;uniform sampler2D S;uniform vec4 k0,k1;uniform vec2 gr;uniform float t,mos,blitz,rgbW,gl,hell,dunkel,korn;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 dreh(vec2 u,vec4 k){float as=gr.x/gr.y;vec2 a=(u-.5)*vec2(as,1.);float c=cos(k.w),s=sin(k.w);return mat2(c,s,-s,c)*a/vec2(as,1.)/k.z+.5+k.xy;}
vec3 hol(vec2 u,float lo){u=1.-abs(1.-mod(u,2.));return textureLod(S,vec2(u.x,1.-u.y),lo).rgb;}
void main(){vec2 u=uv;if(gl>0.){float st=floor(t*24.),y=u.y*(5.+6.*h(vec2(st,3.)))+st*.37,z=h(vec2(floor(y),st));u.x+=(z>.6?(h(vec2(floor(y),st+9.))-.5):0.)*gl;}
  float lo=0.;if(mos>.01){float g=exp2(3.+mos*4.6)*min(gr.x,gr.y)/1080.;u=(floor(u*gr/g)+.5)*g/gr;lo=log2(g)-1.;}
  vec2 a=dreh(u,k0),b=dreh(u,k1);int n=int(clamp(length((a-b)*gr)/3.,1.,18.));float z=h(uv*gr+fract(t*3.7)*57.);vec3 c=vec3(0.);
  for(int i=0;i<n;i++){vec2 q=n==1?(a+b)*.5:mix(a,b,(float(i)+z)/float(n));vec3 s;if(rgbW>.0004){vec2 d=vec2(rgbW,rgbW*.35);s=vec3(hol(q-d,lo).r,hol(q,lo).g,hol(q+d,lo).b);}else s=hol(q,lo);c+=s*s;}
  c=sqrt(c/float(n));if(mos>.01){float L=dot(c,vec3(.3,.6,.1));c=mix(c,vec3(smoothstep(.05,.85,L)),smoothstep(.2,.7,mos)*.8);}
  c*=hell*(1.-smoothstep(.75,1.25,length((uv-.5)*vec2(1.25,1.05)))*.4);c=mix(c,vec3(1.),blitz);vec2 q=uv*gr+fract(t*7.13)*91.7;c+=(h(q)+h(q+17.)-1.)*korn;aus=vec4(clamp(c*(1.-dunkel),0.,1.),1.);}`;

const mess = new Map(); let messC = null;
/** Breite und Versalhöhe bei 400 px */
const mass = (w, schrift) => { const k = schrift + w; let v = mess.get(k); if (!v) { messC ??= document.createElement("canvas").getContext("2d"); messC.font = schrift.replace("$", "400px"); v = [messC.measureText(w).width, messC.measureText("H").actualBoundingBoxAscent || 290]; mess.set(k, v); } return v; };
export const schriftenNeu = () => mess.clear();

const DING = { diamant: [40, 343], fussball: [40, 300], herz: [48, 333], mikro: [48, 262], parfum: [40, 253], rose: [48, 262], krone: [38, 375], sanduhr: [48, 300], wuerfel: [42, 386], eiffel: [40, 207], flugzeug: [45, 536], blaulicht: [48, 338], stern: [33, 267] };
const dingBild = new Map();
export const ladeDing = (n) => { let d = dingBild.get(n); if (!d) { d = { n, img: null, fertig: null }; const i = new Image(); d.fertig = new Promise((ja) => { i.onload = () => { d.img = i; ja(); }; i.onerror = () => ja(); }); i.src = `dinge/${n}.webp`; dingBild.set(n, d); } return d; };

/** abklingendes Wackeln nach Stößen */
const wackel = (S, t) => { let x = 0, y = 0, r = 0, z = 0; for (const [h, a] of S) { const d = t - h; if (d <= 0 || d > 0.9) continue; const e = a * Math.exp(-d * 7.5) * weich(d / 0.03); x += e * Math.sin(d * 58 + 0.7 + h); y += e * Math.sin(d * 49 + 1.4 + h * 3); r += e * Math.sin(d * 41 + h * 5); z += a * Math.exp(-d * 6.5) * weich(d / 0.05); } return [x, y, r, z]; };
const schlag = (z, takt, ph) => { const k = Math.floor((z - ph) / takt), d = z - ph - k * takt, st = k % 2 === 0 ? 1 : 0.7; return weich(d / 0.09) * Math.exp(-d * 4.2) * st; };

export class Motor {
  constructor(canvas) {
    this.c = canvas; const gl = (this.gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false, alpha: false, powerPreference: "high-performance" })); if (!gl) throw new Error("WebGL2 fehlt");
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.prog = new Map(); this.tex = new Map(); this.fl = {}; this.fb = gl.createFramebuffer(); this.stand = {}; this.groesse(canvas.width, canvas.height);
    for (const k of ["T", "C"]) this.fl[k] = document.createElement("canvas");
    this.leer = document.createElement("canvas"); this.leer.width = this.leer.height = 2;
  }
  groesse(w, h) {
    const gl = this.gl; if (this.W === w && this.H === h) return; this.W = this.c.width = w; this.H = this.c.height = h; if (this.ft) gl.deleteTexture(this.ft);
    this.ft = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.ft); this.lv = Math.floor(Math.log2(Math.max(w, h))) + 1; gl.texStorage2D(gl.TEXTURE_2D, this.lv, gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.ft, 0); this.u = Math.min(w, h) / 1080; this.Bu = w / this.u; this.Hu = h / this.u;
  }
  programm(id, frag) {
    let p = this.prog.get(id); if (p) return p; const gl = this.gl, q = gl.createProgram();
    for (const [a, s0] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(a); gl.shaderSource(s, s0); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(id + ": " + gl.getShaderInfoLog(s)); gl.attachShader(q, s); }
    gl.bindAttribLocation(q, 0, "p"); gl.linkProgram(q); p = { q, o: new Map() }; this.prog.set(id, p); return p;
  }
  werte(p, w) { const gl = this.gl; for (const k in w) { let o = p.o.get(k); if (o === undefined) { o = gl.getUniformLocation(p.q, k); p.o.set(k, o); } if (!o) continue; const v = w[k]; if (typeof v === "number") gl.uniform1f(o, v); else gl[`uniform${v.length}fv`](o, v); } }
  textur(p, name, e, quelle, neu, mips = true, maske = null) {
    const gl = this.gl; let x = this.tex.get(name); gl.activeTexture(gl.TEXTURE0 + e); if (!x) { x = gl.createTexture(); this.tex.set(name, x); neu = true; gl.bindTexture(gl.TEXTURE_2D, x); for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, a, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); } else gl.bindTexture(gl.TEXTURE_2D, x);
    if (neu) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !maske); if (maske) { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, maske.w, maske.h, 0, gl.RED, gl.UNSIGNED_BYTE, maske.d); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, quelle); if (mips) gl.generateMipmap(gl.TEXTURE_2D); }
    let o = p.o.get(name); if (o === undefined) { o = gl.getUniformLocation(p.q, name); p.o.set(name, o); } if (o) gl.uniform1i(o, e);
  }

  // ---------- Textsatz je Szene (Maßeinheit: kurze Seite = 1080) ----------
  satz(s, st) {
    const key = `${st.id}|${this.Bu | 0}x${this.Hu | 0}`; if (s.block?.key === key) return s.block; const B = this.Bu, H = this.Hu, hoch = H > B, W = [], gr = (w) => (st.gross === "klein" ? w.toLowerCase().replace(/^[„"“]+|[.,;:!?"“”]+$/g, "") : w.toUpperCase().replace(/[.,;:"“”„]+$/g, "")); let ziele = [], ding = null;
    if (st.modus === "satz") {
      const Z = []; let klein = []; const spuel = () => { if (klein.length) { Z.push({ g: false, w: klein }); klein = []; } }, max = hoch ? 15 : 24;
      for (const w of s.W) { if (w.g) { spuel(); const v = Z[Z.length - 1]; if (v?.g && !v.ding && v.w.reduce((a, q) => a + q.w.length, 0) + w.w.length < (hoch ? 8 : 12)) v.w.push(w); else Z.push({ g: true, w: [w] }); if (w.d) Z[Z.length - 1].ding = w.d; } else { if (klein.reduce((a, q) => a + q.w.length + 1, 0) + w.w.length > max) spuel(); klein.push(w); } } spuel();
      const breite = B * (hoch ? 0.87 : 0.8), hoehe = H * (hoch ? 0.62 : st.unten ? 0.5 : 0.8); let y = 0;
      const M = Z.map((z) => { const sch = z.g ? st.sg : st.sk, t = z.w.map((q) => (z.g ? gr(q.w) : q.w)), m = t.map((q) => mass(q, sch)), ver = m[0][1], lu = z.g ? 0.24 : 0.42, df = z.ding ? (DING[z.ding][1] / 300) * 1.45 + 0.12 : 0, sum = m.reduce((a, q) => a + q[0] / ver, 0) + lu * (t.length - 1) + df; return { z, t, m, ver, lu, sch, sum, h: Math.min(breite / sum, z.g ? (st.reise ? 330 : 210) : st.reise ? 96 : 72) }; });
      M.forEach(({ z, t, m, ver, lu, sch, sum, h }, i) => { if (i) y += z.g || Z[i - 1].g ? 44 : 50; if (z.g && i && /[ÄÖÜ]/.test(t.join(""))) y += h * 0.2; const f = h / ver; let x = (-sum * h) / 2; z.w.forEach((q, k) => { const b = m[k][0] * f; W.push({ s: t[k], t: q.t, g: z.g, x: x + b / 2, y: y + h / 2, b, h, sch, zeile: i }); x += b + lu * h; }); if (z.ding) { const a = DING[z.ding][1] / 300; ding = { n: z.ding, x: x - lu * h + 0.12 * h + (a * h * 1.45) / 2, y: y + h / 2, h: h * 1.45, b: a * h * 1.45, t: z.w[z.w.length - 1].t - 0.05, wort: W.length - 1 }; } y += h; });
      const k = Math.min(1, hoehe / (y || 1)), o = y / 2, ab = st.unten ? H * (hoch ? 0.22 : 0.41) - (y * k) / 2 - 40 : 0; for (const q of ding ? [...W, ding] : W) { q.x *= k; q.y = (q.y - o) * k + ab; q.h *= k; q.b *= k; }
      if (st.reise) { ziele = W.map((q, i) => { const reihe = W.filter((r) => r.zeile === q.zeile), rb = reihe.reduce((a, r) => Math.max(a, r.x + r.b / 2), -1e9) - reihe.reduce((a, r) => Math.min(a, r.x - r.b / 2), 1e9), mit = ding?.wort === i, gx = mit ? (q.x - q.b / 2 + ding.x + ding.b / 2) / 2 : q.x, gb = mit ? q.b + ding.b : hoch && !q.g ? Math.max(q.b, rb * 0.95) : q.b, z = klemm(Math.min((B * (hoch ? 0.86 : 0.7)) / gb, (H * (hoch ? 0.26 : 0.44)) / q.h), 1.02, q.g ? 2 : 1.75), nb = W.filter((r) => r.zeile === q.zeile), mx = nb.reduce((a, r) => a + r.x, 0) / nb.length; return { t: q.t - 0.07, x: (q.g ? gx : gx * 0.7 + mx * 0.3) * st.reise, y: q.y * st.reise, z: 1 + (z - 1) * st.reise }; }); if (W.length) { const l = W[W.length - 1].t, fr = s.bis - l; ziele.push({ t: l + (fr < 0.62 ? 0.03 : klemm(fr * 0.36, 0.2, 0.45)), x: 0, y: 0, z: 1 }); } }
    } else if (st.modus === "titel") {
      const G = s.W.filter((w) => w.g); G.forEach((w, i) => { const t = gr(w.w), [b0, v] = mass(t, st.sg), h = Math.min((B * (hoch ? 0.9 : 0.82)) / (b0 / v), H * (hoch ? 0.15 : 0.3)); W.push({ s: t, t: w.t, g: true, x: 0, y: -H * (hoch ? 0.27 : 0.2), b: (b0 / v) * h, h, sch: st.sg, sy: klemm((H * (hoch ? 0.13 : 0.28)) / h, 1, 1.45), bis: G[i + 1]?.t ?? s.bis, zeile: 0 }); });
      const max = hoch ? 30 : 46, R = [[]]; for (const w of s.W) { const r = R[R.length - 1]; if (r.length && r.reduce((a, q) => a + q.w.length + 1, 0) + w.w.length > max) R.push([w]); else r.push(w); }
      const hh = hoch ? 31 : 29; R.forEach((r, i) => { if (!r.length) return; const m = r.map((w) => mass(w.w, st.sk)), v = m[0][1], f = hh / v, lu = hh * 0.42; let x = -(m.reduce((a, q) => a + q[0] * f, 0) + lu * (r.length - 1)) / 2; r.forEach((w, k) => { const b = m[k][0] * f; W.push({ s: w.w, t: w.t, g: false, u: true, x: x + b / 2, y: H * (hoch ? 0.32 : 0.40) + (i - (R.length - 1) / 2) * hh * 1.9, b, h: hh, sch: st.sk, zeile: 1 + i }); x += b + lu; }); });
      const dw = s.W.find((w) => w.d); if (dw) { const a = DING[dw.d][1] / 300, h = Math.min(H * 0.25, (B * 0.44) / a); ding = { n: dw.d, h, b: h * a, x: (s.i % 2 ? -1 : 1) * B * (hoch ? 0.23 : 0.3), y: H * (hoch ? 0.13 : 0.1), t: dw.t - 0.05 }; }
      W.sort((a, b) => a.t - b.t || (b.g ? 1 : -1));
    } else {
      s.W.forEach((w, i) => { const t = gr(w.w) || w.w, [b0, v] = mass(t, st.sg), h = Math.min((B * (hoch ? 0.84 : 0.72)) / (b0 / v), H * (hoch ? 0.13 : 0.27)); W.push({ s: t, t: w.t, g: true, x: 0, y: hoch ? -H * (st.vorne ? 0.06 : 0.26) : -H * (st.vorne ? 0.03 : 0.12), b: (b0 / v) * h, h, sch: st.sg, sy: st.id === "glas" ? klemm((H * (hoch ? 0.17 : 0.36)) / h, 1, 1.9) : 1, bis: s.W[i + 1]?.t ?? Math.min(s.bis, w.t + 1.6), zeile: i }); });
      const dw = s.W.find((w) => w.d); if (dw) { const a = DING[dw.d][1] / 300, h = Math.min(H * (hoch ? 0.24 : 0.42), (B * 0.5) / a); ding = { n: dw.d, h, b: h * a, x: hoch ? 0 : B * 0.3, y: hoch ? H * 0.17 : H * 0.16, t: dw.t - 0.05 }; }
    }
    return (s.block = { key, W, ziele, ding });
  }
  /** Stand der Schriftkamera (x, y, Zoom) */
  fahrt(s, b, t) {
    if (!b.ziele.length) return [0, 0, 1 + 0.02 * klemm((t - s.ab) / (s.bis - s.ab))]; let p = [b.ziele[0].x, b.ziele[0].y, Math.log(b.ziele[0].z * 0.9)], zu = s.ab;
    b.ziele.forEach((q, i) => { if (t <= q.t && i) return; const e = b.ziele[i + 1]?.t ?? 1e9, d = Math.max(0, Math.min(t, e) - q.t), om = i === b.ziele.length - 1 ? 15 : 17, k = (1 + om * d) * Math.exp(-om * d), z = [q.x, q.y, Math.log(q.z)]; p = p.map((v, m) => z[m] + (v - z[m]) * k); zu = q.t; });
    return [p[0], p[1], Math.exp(p[2]) * (1 + 0.03 * Math.max(0, t - zu))];
  }
  /** Bewegung der ganzen Fläche: Punch-Zoom, Bass, Hi-Hats, Wischer */
  kamera(P, s, n, t, kraft) {
    const ab = t - s.ab, rest = s.bis - t, erst = s.i === 0, K = kraft; let x = 0, y = 0, z = 0, r = 0, rgbW = 0, gl = 0;
    const ri = { wisch: 1, wischl: -1, streif: 0.7 }[s.ein] ?? 0, ra = n ? { wisch: 1, wischl: -1, streif: 0.7 }[n.ein] ?? 0 : 0; x += ri * -0.85 * (1 - klemm(ab / 0.2)) ** 3 + ra * 0.75 * klemm(1 - rest / 0.13) ** 2.6; z += 0.05 * Math.abs(x);
    if (s.ein === "zoom") z += -0.32 * (1 - klemm(ab / 0.24)) ** 3; if (n?.ein === "zoom") z += 0.7 * klemm(1 - rest / 0.13) ** 2.6;
    let sb = 9, sh = 9; for (const b of P.bass) if (b <= t) sb = t - b; else break; for (const b of P.hats) if (b <= t) sh = t - b; else break;
    const eb = sb < 0.4 ? Math.exp(-sb * 10) * klemm(sb / 0.015) : 0, eh = sh < 0.12 ? Math.exp(-sh * 30) : 0; x += K * (eb * Math.sin(sb * 66) * 0.0035 + eh * Math.sin(sh * 190) * 0.001); y += K * (eb * Math.sin(sb * 58 + 1.2) * 0.0055 + eh * Math.cos(sh * 175) * 0.0012); z += K * eb * 0.014;
    if (!s.W.length && sb < 0.5) { const e = raus(sb / 0.05, 3) * Math.exp(-Math.max(0, sb - 0.05) * 9); z += K * 0.1 * e; r += K * 0.005 * e * Math.sin(sb * 70); }
    for (const w of s.W) { const p = t - w.t; if (p < 0 || p > 0.6) continue; const e = Math.exp(-p * 10) * klemm(p / 0.015), a = (w.g ? 1 : 0.35) * K; x += a * e * Math.sin(p * 108 + w.t) * 0.0042; y += a * e * Math.sin(p * 91 + 1 + w.t) * 0.0058; r += a * e * Math.sin(p * 77 + 2) * 0.0026; if (w.g) { const voll = P.bass.some((b) => Math.abs(b - w.t) < 0.07); z += K * (voll ? 0.18 : 0.1) * raus(p / 0.05, 3) * Math.exp(-Math.max(0, p - 0.05) * 11); if (voll) rgbW = Math.max(rgbW, 0.004 * K * Math.exp(-p * 9)); if (voll && w.k % 3 === 2 && p < 0.16) gl = 0.07 * K * (1 - p / 0.16); } }
    const [wx, wy, wr, wz] = wackel(P.stoesse, t); x += K * wx * 0.0022; y += K * wy * 0.003; r += K * wr * 0.002; z += K * (wz * 0.012 + 0.03 * schlag(t, P.takt, P.ph)) + 0.012;
    const mos = weich(Math.max(s.ein === "mosaik" && !erst ? 1 - ab / 0.2 : 0, n?.ein === "mosaik" ? 1 - rest / 0.13 : 0)), blitz = s.ein === "blitz" && ab < 0.1 ? 0.65 * (1 - ab / 0.1) : s.ein === "mosaik" && !erst && ab < 0.06 ? 0.35 * (1 - ab / 0.06) : 0;
    return { k: [x, y, 1 + z, r], rgbW, gl, mos, blitz };
  }
  /** q: {bild: canvas|null, maske: {w,h,d,neu}|null, person: [x, y, Anteil], ton: [dunkel, hell], neu} */
  zeichne(P, st, t, q, kraft = 1) {
    const gl = this.gl, i = Math.max(0, P.szenen.findLastIndex((s) => t >= s.ab)), s = P.szenen[i], n = P.szenen[i + 1], b = this.satz(s, st), B = this.Bu, H = this.Hu, V = 1.1 / 60, hoch = H > B, cam = this.fahrt(s, b, t), c0 = this.fahrt(s, b, t - V / 2), c1 = this.fahrt(s, b, t + V / 2);
    const j = b.W.findLastIndex((w) => t >= w.t - 0.02), w = b.W[j];
    const schlagein = (x) => { const p = Math.max(0, x - w.t + 0.02), e = Math.exp(-p * 12) * klemm(p / 0.012) * (w.u ? 0.25 : 1), a = (w.g ? 24 : 14) * kraft; return [e * a * Math.sin(p * 104 + j * 2.1), e * a * 0.8 * Math.sin(p * 89 + j * 1.3 + 1), 1 + (w.u ? 0.12 : w.g ? 0.42 : 0.3) * (1 - raus(p / 0.17, 3)), e * 0.026 * Math.sin(p * 83 + j)]; };
    const male = (name, f) => { const c = this.fl[name]; if (c.width !== this.W || c.height !== this.H) { c.width = this.W; c.height = this.H; } const x = c.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, this.W, this.H); x.translate(this.W / 2, this.H / 2); x.scale(cam[2] * this.u, cam[2] * this.u); x.translate(-cam[0], -cam[1]); f(x); return c; };
    const wort = (x, v, [dx, dy, sk, dr], alpha = 1) => { const [, mh] = mass(v.s, v.sch), f = v.h / mh; x.save(); x.globalAlpha = alpha; x.translate(v.x + dx, v.y + dy); x.rotate(dr); x.scale(f * sk, f * sk * (v.sy ?? 1)); x.font = v.sch.replace("$", "400px"); x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillStyle = v.g ? "#f00" : "#ff0"; x.fillText(v.s, 0, mh / 2); x.restore(); };
    const stoss = (k) => { let x = 0, y = 0, r = 0; const a = b.W[k]; if (a.u) return [0, 0, 1, 0]; for (let m = k + 1; m < b.W.length; m++) { const e0 = b.W[m], p = t - e0.t; if (p < 0) break; if (p > 0.6) continue; const dx = a.x - e0.x, dy = a.y - e0.y, d = Math.hypot(dx, dy) + 1, e = (e0.g ? 22 : 9) * kraft * Math.exp(-d / 620) * Math.exp(-p * 8) * Math.cos(p * 26) * klemm(p / 0.02); x += (dx / d) * e; y += (dy / d) * e; r += (dx > 0 ? 1 : -1) * e * 0.0009; } return [x, y, 1, r]; };
    const textDa = j >= 0, E = textDa ? schlagein(t) : [0, 0, 1, 0]; const T = male("T", (x) => { for (let k = 0; k < j; k++) { const v = b.W[k]; if (v.bis !== undefined && t >= v.bis - 0.02) continue; wort(x, v, stoss(k), v.bis !== undefined && v.bis >= s.bis - 0.01 ? 1 : 1); } }), C = male("C", (x) => { if (textDa && (w.bis === undefined || t < w.bis)) wort(x, w, E); });
    // Bildausschnitt: füllt die Fläche und folgt der Person
    const ba = q.bild ? q.bild.width / q.bild.height : 1, [px, py, da] = q.person ?? [0.5, 0.5, 0], ab = t - s.ab, fort = klemm(ab / (s.bis - s.ab)), teil = st.geteilt && s.typ === 0, ra = teil ? (hoch ? (B / H) * 2 : B / 2 / H) : B / H, [wx, wy, wr, wz] = wackel(P.stoesse, t);
    const zoom = (teil ? 0.9 : 0.97) * (1 - 0.06 * fort) / (1 + 0.03 * wz * kraft + 0.02 * Math.log(Math.max(1, cam[2]))), br = ba > ra ? (zoom * ra) / ba : zoom, ho = ba > ra ? zoom : (zoom * ba) / ra, sx = 0.004 * Math.sin(t * 1.9) - (cam[0] / B) * 0.03 + wx * 0.002, sy = 0.004 * Math.sin(t * 1.5 + 1) - (cam[1] / H) * 0.03 + wy * 0.003, rand = (x, h) => klemm(x, h / 2 + 0.002, 1 - h / 2 - 0.002);
    const frei = s.typ > 0 && st.geteilt && da > 0.05, cx = rand((da > 0.03 ? px : 0.5) + sx - (frei && ba > ra ? 0 : 0), br), cy = rand((da > 0.03 ? py : 0.5) + sy, ho), typ = st.geteilt ? (frei ? s.typ : 0) : s.typ, pal = (frei ? s.freiPal : s.pal).map(rgb), vor = s.vorherTyp;
    const p1 = this.programm(st.id, KOPF + st.frag + FUSS); gl.useProgram(p1.q); gl.disable(gl.BLEND);
    this.textur(p1, "F", 0, q.bild ?? this.leer, q.neu !== false); this.textur(p1, "M", 1, null, !q.maske || q.maske.neu !== false, false, q.maske ?? { w: 1, h: 1, d: new Uint8Array(1) }); this.textur(p1, "T", 2, T, true); this.textur(p1, "C", 3, C, true);
    const d = b.ding, oz = d ? t - d.t : -1; let oL = [0.5, 0.5, 1, 0], oR = [0, 0, 1, 1], oA = 0, oF = 1;
    if (d) { const g = ladeDing(d.n); if (g.img && oz > 0) { const [N, db] = DING[d.n], f = klemm(Math.floor(oz * 30), 0, N - 1), zl = Math.ceil(N / 8), feder = 1 - Math.exp(-oz * 15) * Math.cos(oz * 17); oF = db / 300; oR = [((f % 8) + 0.5) / 8, (Math.floor(f / 8) + 0.5) / zl, 1 / 8, 1 / zl]; oA = klemm(oz / 0.05) * (n ? klemm((s.bis - t) / 0.1) : 1); oL = [((d.x - cam[0]) * cam[2]) / B + 0.5, ((d.y - cam[1]) * cam[2]) / H + 0.5, d.h * cam[2] * (0.5 + 0.5 * feder), -0.06 * Math.exp(-oz * 7) * Math.cos(oz * 14) + 0.012 * Math.sin(t * 2.3)]; this.textur(p1, "O", 4, g.img, this.dingIst !== d.n); this.dingIst = d.n; } }
    if (!oA) { this.textur(p1, "O", 4, this.leer, this.dingIst !== ""); this.dingIst = ""; }
    const ccx = textDa ? ((w.x - cam[0]) * cam[2]) / B + 0.5 : 0.5, ccy = textDa ? ((w.y - cam[1]) * cam[2]) / H + 0.5 : 0.5, e0 = textDa ? schlagein(t - V / 2) : E, e1 = textDa ? schlagein(t + V / 2) : E, tv = [((c1[0] - c0[0]) * cam[2]) / B, ((c1[1] - c0[1]) * cam[2]) / H, Math.log(c0[2] / c1[2])], cv = [tv[0] - ((e1[0] - e0[0]) * cam[2]) / B, tv[1] - ((e1[1] - e0[1]) * cam[2]) / H, tv[2] + Math.log(e0[2] / e1[2])];
    const tk = (t - P.ph) / P.takt, k2 = Math.floor(tk / 2), p2 = ((tk - k2 * 2) * P.takt) / Math.min(0.55, P.takt), pol = s.polizei ? [0, 0.5].map((v) => 0.8 * Math.max(0, Math.cos((tk - v) * 2 * Math.PI)) ** 1.6 * klemm(ab / 0.15) * klemm((s.bis - t) / 0.12)) : [0, 0];
    const L = [cx, cy, br, ho];
    // wäre das große Wort hinter der Person kaum zu sehen, kommt es nach vorn (je Wort und Schnitt einmal entschieden)
    let verdeckt = false; if (q.maske && !st.vorne && da > 0.03) { const g = b.W.findLast((v) => v.g && t >= v.t - 0.02 && (v.bis === undefined || t < v.bis)); if (g) { const sn = P.schnitte.findLastIndex((x) => t >= x.ab); if (g.zu === undefined || g.sn !== sn) { g.sn = sn; let z = 0; for (let a = 0; a < 12; a++) for (let c = 0; c < 3; c++) { const ux = ((g.x + ((a + 0.5) / 12 - 0.5) * g.b - cam[0]) * cam[2]) / B + 0.5, uy = ((g.y + ((c + 0.5) / 3 - 0.5) * g.h - cam[1]) * cam[2]) / H + 0.5, fx = cx + (ux - 0.5) * br, fy = cy + (uy - 0.5) * ho; if (fx > 0 && fx < 1 && fy > 0 && fy < 1 && q.maske.d[Math.floor(fy * q.maske.h) * q.maske.w + Math.floor(fx * q.maske.w)] > 128) z++; } g.zu = z / 36; } verdeckt = g.zu > 0.34; } }
    this.werte(p1, { gr: [this.W, this.H], lv: q.ton ?? [0, 1], cc: [ccx, ccy], pol, spie: [1, -1], l: L, r: [rand(cx + 0.02, br * 0.965), rand(cy + 0.01, ho * 0.965), br * 0.965, ho * 0.965], tv, cv, t, ab, fort, saat: s.i, beat: schlag(t, P.takt, P.ph), neu: textDa ? Math.exp(-Math.max(0, t - w.t) * 11) : 0, typ, quer: hoch ? 0 : 1, hatP: da > (st.id === "signal" || st.id === "vektor" ? 0.09 : 0.03) ? 1 : 0, hinter: !st.vorne && da > 0.03 && !verdeckt ? 1 : 0, ht: t > 1 && p2 > 0 && p2 < 1 ? Math.sin(Math.PI * p2) ** 0.8 : 0, takte: ((k2 % 2) + 2) % 2, oL, oR, oA, oF, h0: pal[0], h1c: pal[1], h2: pal[2], p0: pal[3], p1: pal[4], p2: pal[5], w0: pal[6], w1: pal[7], w2: pal[8] });
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.W, this.H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const p2g = this.programm("kamera", KAMERA); gl.useProgram(p2g.q); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.ft);
    const a = Math.max(s.ab, t - V / 2), z = Math.min(s.bis - 1e-4, t + V / 2), K = this.kamera(P, s, n, t, kraft), K0 = this.kamera(P, s, n, a, kraft), K1 = this.kamera(P, s, n, z, kraft); if (K.mos > 0.01) gl.generateMipmap(gl.TEXTURE_2D);
    let o = p2g.o.get("S"); if (o === undefined) { o = gl.getUniformLocation(p2g.q, "S"); p2g.o.set("S", o); } gl.uniform1i(o, 7);
    this.werte(p2g, { k0: K0.k, k1: K1.k, gr: [this.W, this.H], t, mos: K.mos, blitz: K.blitz, rgbW: K.rgbW, gl: K.gl, hell: 0.97 + 0.1 * Math.exp(-((((t - P.ph) % P.takt) + P.takt) % P.takt) * 6) * kraft, dunkel: Math.max(1 - weich((t + 0.03) / 0.2), weich((t - P.D + 0.2) / 0.18)), korn: st.id === "kino" ? 0.035 : st.id === "nacht" ? 0.02 : 0.009 });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
export { STILE };
