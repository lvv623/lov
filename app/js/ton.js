// Ton einlesen und Takt, Bässe, Hi-Hats und Worteinsätze finden
import { beatMap, deute, tonart } from "./karte.js";
export const analysiere = async (buf) => {
  const sr = buf.sampleRate, n = buf.length, c = Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, i) => buf.getChannelData(i)), hop = Math.round(sr / 100), N = Math.floor(n / hop), tief = new Float32Array(N), mitte = new Float32Array(N), hoch = new Float32Array(N);
  const kt = 1 - Math.exp((-2 * Math.PI * 140) / sr), km = 1 - Math.exp((-2 * Math.PI * 300) / sr), kh = 1 - Math.exp((-2 * Math.PI * 4500) / sr); let a = 0, a2 = 0, m = 0, h = 0;
  for (let i = 0; i < N; i++) { let st = 0, sm = 0, sh = 0; for (let k = i * hop, e = k + hop; k < e; k++) { const x = c.length > 1 ? (c[0][k] + c[1][k]) * 0.5 : c[0][k]; a += kt * (x - a); a2 += kt * (a - a2); m += km * (x - m); h += kh * (x - h); st += a2 * a2; const b = h - m; sm += b * b; const u = x - h; sh += u * u; } tief[i] = Math.sqrt(st / hop); mitte[i] = Math.sqrt(sm / hop); hoch[i] = Math.sqrt(sh / hop); if (i % 4000 === 3999) await new Promise((r) => setTimeout(r)); }
  const fluss = (x) => { let mx = 1e-6; for (const v of x) if (v > mx) mx = v; const y = new Float32Array(N); for (let i = 2; i < N; i++) y[i] = Math.max(0, Math.log1p((40 * x[i]) / mx) - Math.log1p((40 * x[i - 2]) / mx)); return y; };
  const ft = fluss(tief), fm = fluss(mitte), fh = fluss(hoch);
  const spitzen = (y, ab, fak, min) => { const L = []; let s = 0; const w = 60; for (let i = 0; i < Math.min(w, N); i++) s += y[i]; for (let i = 1; i < N - 1; i++) { if (i + w < N) s += y[i + w]; if (i - w >= 0) s -= y[i - w]; const mi = s / (2 * w); if (y[i] >= y[i - 1] && y[i] > y[i + 1] && y[i] > Math.max(min, mi * fak)) { const z = i / 100; if (!L.length || z - L[L.length - 1][0] > ab) L.push([z, y[i]]); else if (y[i] > L[L.length - 1][1]) L[L.length - 1] = [z, y[i]]; } } return L.map((q) => q[0]); };
  const ges = new Float32Array(N); for (let i = 0; i < N; i++) ges[i] = ft[i] * 1.4 + fm[i] * 0.6 + fh[i] * 0.5; let mw = 0; for (const v of ges) mw += v; mw /= N || 1;
  const ak = (l) => { let s = 0; const L = Math.floor(l), f = l - L; for (let i = 0; i + L + 1 < N; i++) s += (ges[i] - mw) * ((ges[i + L] - mw) * (1 - f) + (ges[i + L + 1] - mw) * f); return s / Math.max(1, N - L); };
  let best = [0, 100]; for (let bpm = 70; bpm <= 170; bpm += 0.5) { const l = 6000 / bpm, v = (ak(l) + 0.6 * ak(2 * l) + 0.4 * ak(4 * l)) * Math.exp(-0.5 * (Math.log2(bpm / 105) / 0.75) ** 2); if (v > best[0]) best = [v, bpm]; }
  let bpm = best[1], ph = [-1, 0]; for (let b = bpm - 1.5; b <= bpm + 1.5; b += 0.05) { const l = 6000 / b; for (let p = 0; p < l; p += 2) { let s = 0, z = 0; for (let x = p; x < N - 1; x += l, z++) { const i = Math.round(x); s += ft[i] * 1.5 + fm[i] * 0.4 + 0.5 * ((ft[i - 1] ?? 0) + (ft[i + 1] ?? 0)); } s /= z || 1; if (s > ph[0]) ph = [s, p / 100, b]; } }
  if ((ph[2] ?? bpm) > 145) { ph[2] = (ph[2] ?? bpm) / 2; }
  const oft = (y) => { const q = Float32Array.from(y).sort(); return q[Math.floor(q.length * 0.995)] ?? 1; };
  const takt = Math.round((ph[2] ?? bpm) * 10) / 10, bass = spitzen(ft, 0.16, 3, Math.max(0.12, 0.38 * oft(ft))), hats = spitzen(fh, 0.08, 2.4, 0.15), einsatz = spitzen(fm, 0.07, 1.5, 0.05);
  const karte = beatMap({ tief, mitte, hoch, ft, fm, fh, spitzen, bpm: takt, phase: ph[1], bass }), ta = await tonart(buf).catch(() => ({ dur: 0, name: "" }));
  return { bpm: takt, phase: ph[1], bass, hats, einsatz, ...karte, tonart: ta.name, stimmung: deute({ tief, mitte, hoch, bpm: takt, schlaege: bass.length + karte.snare.length, dauer: n / sr, dur: ta.dur }) };
};
/** kurzer eigener Takt für das Beispiel */
export const beispielTon = async () => {
  const sr = 44100, D = 16, k = new OfflineAudioContext(2, sr * D, sr), bpm = 96, T = 60 / bpm, aus = k.createGain(); aus.gain.value = 0.8; aus.connect(k.destination);
  const rausch = k.createBuffer(1, sr * 0.3, sr), r = rausch.getChannelData(0); let z = 7; for (let i = 0; i < r.length; i++) { z = (z * 16807) % 2147483647; r[i] = (z / 1073741824 - 1) * Math.exp(-i / 2600); }
  const kick = (t) => { const o = k.createOscillator(), g = k.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(0.95, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42); o.connect(g).connect(aus); o.start(t); o.stop(t + 0.45); };
  const ger = (t, f, v, typ) => { const s = k.createBufferSource(), q = k.createBiquadFilter(), g = k.createGain(); s.buffer = rausch; q.type = typ; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(aus); s.start(t); };
  const ton = (t, f, d, v, art) => { const o = k.createOscillator(), g = k.createGain(), q = k.createBiquadFilter(); o.type = art; o.frequency.value = f; q.type = "lowpass"; q.frequency.value = 900; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(q).connect(g).connect(aus); o.start(t); o.stop(t + d); };
  const G = [110, 110, 87.31, 98]; for (let b = 0; b * T < D - 0.5; b++) { const t = b * T; if (b % 4 === 0 || b % 8 === 5) kick(t); if (b % 4 === 2) ger(t, 1800, 0.5, "bandpass"); ger(t, 7000, 0.16, "highpass"); ger(t + T / 2, 7000, 0.1, "highpass"); const g = G[Math.floor(b / 4) % 4]; if (b % 4 === 0) { ton(t, g / 2, T * 3.4, 0.4, "sawtooth"); [1, 1.5, 2, 2.4].forEach((m) => ton(t, g * 2 * m, T * 3.8, 0.07, "triangle")); } if (b % 2) ton(t + T / 2, g * 4, T, 0.06, "square"); }
  return k.startRendering();
};
