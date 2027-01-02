// Beat Map und Stimmung: Kick, Snare, Bass und Drops finden, Tonart und Energie messen, daraus die Stimmung ableiten
const klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const quantil = (x, q) => { const s = Float32Array.from(x).sort(); return s[Math.min(s.length - 1, Math.floor(s.length * q))] ?? 0; };

/** tief, mitte, hoch: Lautstärke je Band mit 100 Werten pro Sekunde; f*: deren Anstiege */
export const beatMap = ({ tief, mitte, hoch, ft, fm, fh, spitzen, bpm, phase, bass }) => {
  const N = tief.length, T = 60 / bpm, m = (x, i, n = 3) => { let v = 0; for (let k = Math.max(0, i - 1); k < Math.min(N, i + n); k++) v = Math.max(v, x[k]); return v; }, oft = (x) => quantil(x, 0.995) || 1, of = [oft(ft), oft(fm), oft(fh)];
  // Kick: tiefer Schlag, der schnell wieder leiser wird. Bass: tiefer Ton, der stehen bleibt
  const kick = [], lang = [], sp = quantil(tief, 0.98) || 1; for (const t of bass) { const i = Math.round(t * 100), a = m(tief, i, 7), b = m(tief, Math.min(N - 1, i + 20), 5); (b > 0.62 * a && a > 0.3 * sp ? lang : kick).push(t); }
  // Snare: Mitten und Höhen springen gleichzeitig, ohne dass der Tiefbass anführt
  const sn = new Float32Array(N); for (let i = 1; i < N - 1; i++) { const a = Math.max(fm[i - 1], fm[i], fm[i + 1]) / of[1], b = Math.max(fh[i - 1], fh[i], fh[i + 1]) / of[2], c = ft[i] / of[0]; sn[i] = Math.min(a, b) * (1 - 0.45 * klemm(c)); }
  const snare = spitzen(sn, 0.2, 2.6, Math.max(0.1, 0.42 * oft(sn))).filter((t) => { const r = ((t - phase) / T) % 1, d = Math.abs(r - Math.round(r)); return d < 0.2 || Math.abs(d - 0.5) < 0.12; });
  // Hüllkurven 0…1 für alles, was mit der Musik mitgeht
  const gl = (x, ab) => { const g = quantil(x, 0.97) || 1, y = new Float32Array(N); let v = 0; for (let i = 0; i < N; i++) { const z = klemm(x[i] / g); v = z > v ? v + (z - v) * 0.55 : v * ab + z * (1 - ab); y[i] = v; } return y; };
  const huelle = gl(tief, 0.9), hell = gl(hoch, 0.82), laut = new Float32Array(N); for (let i = 0; i < N; i++) laut[i] = Math.hypot(tief[i] * 1.5, mitte[i], hoch[i] * 1.3);
  // Energie je Takt (vier Schläge), daraus Drops: nach ruhigem Teil setzt alles wieder ein
  const ab = phase - Math.ceil(phase / T) * T, sch = []; for (let t = ab; t < N / 100; t += T) { let e = 0, b = 0, z = 0; for (let i = Math.max(0, Math.round(t * 100)); i < Math.min(N, Math.round((t + T) * 100)); i++) { e += laut[i]; b += tief[i]; z++; } sch.push([Math.max(0, t), z ? e / z : 0, z ? b / z : 0]); }
  const eM = quantil(sch.map((s) => s[1]), 0.9) || 1, bM = quantil(sch.map((s) => s[2]), 0.9) || 1, w = sch.map((s) => (0.5 * s[1]) / eM + (0.5 * s[2]) / bM), mit = (a, b) => { let s = 0, z = 0; for (let i = Math.max(0, a); i < Math.min(w.length, b); i++) { s += w[i]; z++; } return z ? s / z : 0; }, kand = [];
  for (let i = 3; i < w.length - 3; i++) { const vor = i >= 4 ? Math.min(mit(i - 4, i), mit(i - 2, i)) : mit(0, i), nach = mit(i, i + 6), k = nach - vor; if (nach > 0.62 && k > 0.27 && nach > vor * 1.45) kand.push([i, k]); }
  const drops = []; for (const [i, k] of kand.sort((a, b) => b[1] - a[1])) { let t = sch[i][0], best = t, d = T * 0.55; for (const b of bass) { const e = Math.abs(b - t); if (e < d) { d = e; best = b; } } if (drops.every((x) => Math.abs(x - best) > 12 * T) && drops.length < 8) drops.push(best); } drops.sort((a, b) => a - b);
  const energie = sch.map(([t], i) => [t, klemm(mit(i - 2, i + 3) / 1.05)]);
  return { kick, lang, snare, drops, huelle, hell, energie };
};

// ---------- Tonart ----------
const DUR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MOLL = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17], NAMEN = ["C", "Cis", "D", "Es", "E", "F", "Fis", "G", "As", "A", "B", "H"];
const aehnlich = (a, b, v) => { const ma = a.reduce((x, y) => x + y) / 12, mb = b.reduce((x, y) => x + y) / 12; let s = 0, p = 0, q = 0; for (let i = 0; i < 12; i++) { const x = a[(i + v) % 12] - ma, y = b[i] - mb; s += x * y; p += x * x; q += y * y; } return s / (Math.sqrt(p * q) || 1); };
const fft = (re, im) => { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= n; l <<= 1) { const w = (-2 * Math.PI) / l, h = l >> 1, cw = Math.cos(w), sw = Math.sin(w); for (let i = 0; i < n; i += l) { let a = 1, b = 0; for (let k = 0; k < h; k++) { const p = i + k, q = p + h, x = re[q] * a - im[q] * b, y = re[q] * b + im[q] * a; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; const c = a * cw - b * sw; b = a * sw + b * cw; a = c; } } } };
export const tonart = async (buf) => {
  const sr = buf.sampleRate, d = Math.max(1, Math.round(sr / 11025)), r = sr / d, n = 4096, C = Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, i) => buf.getChannelData(i)), L = Math.floor(buf.length / d), zahl = Math.min(160, Math.floor(L / n)), chroma = new Array(12).fill(0); if (zahl < 2) return { dur: 0, name: "" };
  for (let z = 0; z < zahl; z++) { const a = Math.floor(((L - n) * z) / (zahl - 1)), re = new Float64Array(n), im = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (const c of C) for (let k = 0; k < d; k++) s += c[(a + i) * d + k]; re[i] = s * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)); } fft(re, im);
    const f = new Array(12).fill(0); let sum = 0; for (let k = Math.ceil((110 * n) / r); k < (1400 * n) / r; k++) { const p = Math.hypot(re[k], im[k]); if (p < Math.hypot(re[k - 1], im[k - 1]) || p < Math.hypot(re[k + 1], im[k + 1])) continue; const ton = 69 + 12 * Math.log2((k * r) / n / 440), q = Math.round(ton); if (Math.abs(ton - q) > 0.35) continue; f[((q % 12) + 12) % 12] += p; sum += p; } if (sum) f.forEach((v, i) => { chroma[i] += v / sum; }); if (z % 12 === 11) await new Promise((x) => setTimeout(x)); }
  let b = [-2, 0, 0], m = [-2, -2]; for (let v = 0; v < 12; v++) [DUR, MOLL].forEach((P, k) => { const s = aehnlich(chroma, P, v); if (s > m[k]) m[k] = s; if (s > b[0]) b = [s, v, k]; });
  return { dur: klemm((m[0] - m[1]) * 4, -1, 1), name: `${NAMEN[b[1]]}-${b[2] ? "Moll" : "Dur"}` };
};

// ---------- Stimmung ----------
/** patch: was die App dafür einstellt */
export const STIMMUNGEN = {
  hart: { name: "Hart", wort: "aggressiv und laut", stil: "signal", tempo: "auto", mix: { wackeln: 70, zoom: 70, leuchten: 35, spur: 20, unschaerfe: 60, takt: 95, musik: 60, farbe: 55, kontrast: 65 }, text: { anim: "zoom" } },
  duester: { name: "Düster", wort: "dunkel und schwer", stil: "nacht", tempo: "auto", mix: { wackeln: 45, zoom: 55, leuchten: 45, spur: 25, unschaerfe: 60, takt: 80, musik: 50, farbe: 40, kontrast: 62 }, text: { anim: "zoom" } },
  traurig: { name: "Melancholisch", wort: "ruhig und traurig", stil: "kino", tempo: "ruhig", mix: { wackeln: 15, zoom: 35, leuchten: 35, spur: 20, unschaerfe: 50, takt: 55, musik: 30, farbe: 35, kontrast: 50 }, text: { anim: "gleiten", fluss: true } },
  feier: { name: "Euphorisch", wort: "fröhlich und voller Energie", stil: "doppel", tempo: "auto", mix: { wackeln: 55, zoom: 70, leuchten: 40, spur: 15, unschaerfe: 55, takt: 95, musik: 60, farbe: 65, kontrast: 55 }, text: { anim: "zoom" } },
  sanft: { name: "Gefühlvoll", wort: "warm und entspannt", stil: "glas", tempo: "ruhig", mix: { wackeln: 15, zoom: 40, leuchten: 45, spur: 20, unschaerfe: 50, takt: 60, musik: 35, farbe: 58, kontrast: 48 }, text: { anim: "gleiten", fluss: true } },
  cool: { name: "Lässig", wort: "cool mit ruhigem Druck", stil: "clip", tempo: "normal", mix: { wackeln: 40, zoom: 60, leuchten: 25, spur: 10, unschaerfe: 55, takt: 85, musik: 45, farbe: 55, kontrast: 55 }, text: { anim: "zoom" } },
};
/** energie und licht liegen zwischen 0 und 1 */
export const deute = ({ tief, mitte, hoch, bpm, schlaege, dauer, dur }) => {
  const s = (x) => { let a = 0; for (const v of x) a += v; return a / x.length; }, a = s(tief), b = s(mitte), c = s(hoch), ges = a + b + c || 1, dicht = schlaege / Math.max(1, dauer), dyn = quantil(mitte, 0.5) / (quantil(mitte, 0.95) || 1);
  const energie = klemm(0.34 * klemm((dicht - 1) / 3.5) + 0.26 * klemm((bpm - 75) / 75) + 0.22 * klemm((dyn - 0.15) / 0.5) + 0.18 * klemm((c / ges - 0.04) / 0.16)), licht = klemm(0.5 + 0.34 * dur + 0.9 * (c / ges - 0.1) - 0.35 * (a / ges - 0.42));
  const art = energie > 0.62 ? (licht > 0.52 ? "feier" : "hart") : energie < 0.38 ? (licht > 0.52 ? "sanft" : "traurig") : licht < 0.4 ? "duester" : licht > 0.66 ? "feier" : "cool";
  return { art, energie, licht, bass: a / ges, hoehen: c / ges, dicht, dyn };
};
