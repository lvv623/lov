// Fertiges Video rechnen: Bild für Bild, unabhängig von der Geschwindigkeit des Geräts
import { Motor } from "./motor.js";
import { klangListe, ladeKlaenge, planeKlaenge } from "./klang.js";
import { Bildgeber, neuesVideo, spring } from "./quelle.js";

const tonspur = async (p, liste) => { const sr = 48000, n = Math.ceil(p.dauer * sr), k = new OfflineAudioContext(2, n, sr), s = k.createBufferSource(), g = k.createGain(); s.buffer = p.musik; g.gain.setValueAtTime(p.start > 0.05 ? 0 : 1, 0); g.gain.linearRampToValueAtTime(1, 0.05); g.gain.setValueAtTime(1, Math.max(0.06, p.dauer - 0.35)); g.gain.linearRampToValueAtTime(0, p.dauer); const grenze = k.createDynamicsCompressor(); grenze.threshold.value = -3; grenze.ratio.value = 12; grenze.attack.value = 0.002; grenze.release.value = 0.12; s.connect(g).connect(liste.length ? grenze : k.destination); if (liste.length) { grenze.connect(k.destination); planeKlaenge(k, grenze, await ladeKlaenge(), liste, 0); } s.start(0, p.start); return k.startRendering(); };
let mb = null; export const ladeMB = () => (mb ??= import("mediabunny"));
const CODECS = ["avc", "hevc", "vp9", "av1"];
/** welche Formate dieses Gerät in der Größe rechnen kann */
export const kann = async (w, h, bitrate) => { if (typeof VideoEncoder === "undefined") return []; const M = await ladeMB(), L = await Promise.all(CODECS.map((c) => M.canEncodeVideo(c, { width: w, height: h, bitrate }).catch(() => false))); return CODECS.filter((_, i) => L[i]); };
export const rate = (w, h, fps) => Math.round(Math.min(48e6, w * h * (fps > 40 ? 9.5 : 6.2)));

/** p: Projekt, plan, stil, W, H, fps; fort(k, rest) meldet den Stand; stopp.ab = true bricht ab */
export const rechne = async ({ p, plan, stil, W, H, fps, E, sfx, bitrate, wunsch, schnell, sucht, fort, stopp }) => {
  const M = await ladeMB(), hart = schnell ? { hardwareAcceleration: "prefer-hardware" } : {}, kannE = await kann(W, H, bitrate), codec = kannE.includes(wunsch) ? wunsch : kannE[0]; if (!codec) throw new Error("encoder");
  let ac = "aac"; if (!(await M.canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48000, bitrate: 192000 }).catch(() => false))) { try { (await import("../lib/aac.js")).registerAacEncoder(); } catch { ac = "opus"; } }
  const ton = await tonspur(p, klangListe(plan, sfx)), leinwand = document.createElement("canvas"); leinwand.width = W; leinwand.height = H; const motor = new Motor(leinwand), geber = new Bildgeber(schnell ? 1280 : Math.max(W, H) > 2000 ? 2560 : 1920), ziel = new M.BufferTarget(), aus = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: "in-memory" }), target: ziel }), V = new M.CanvasSource(leinwand, { codec, bitrate, keyFrameInterval: schnell ? 4 : 2, ...(schnell && (await M.canEncodeVideo(codec, { width: W, height: H, bitrate, ...hart }).catch(() => false)) ? hart : {}) }), A = new M.AudioBufferSource({ codec: ac, bitrate: 192000 });
  geber.sucht = sucht; aus.addVideoTrack(V, { frameRate: fps }); aus.addAudioTrack(A); let wach = null; try { wach = await navigator.wakeLock?.request("screen"); } catch { /* nicht überall erlaubt */ }
  const quellen = new Map(), oeffne = async (c) => { let q = quellen.get(c.id); if (q) return q; q = {}; if (!c.demo) { try { q.input = new M.Input({ source: new M.BlobSource(c.file), formats: M.ALL_FORMATS }); const t = await q.input.getPrimaryVideoTrack(); if (t && (await t.canDecode())) { q.sink = new M.VideoSampleSink(t); q.erst = await t.getFirstTimestamp(); } } catch (e) { console.warn("Dekoder", e); } if (!q.sink) q.v = neuesVideo(c.url); } quellen.set(c.id, q); return q; };
  const N = Math.round(p.dauer * fps), t0 = performance.now(); let n = 0;
  try {
    await aus.start(); await A.add(ton); A.close?.();
    for (let i = 0; i < plan.schnitte.length && n < N; i++) {
      const s = plan.schnitte[i], letzt = i === plan.schnitte.length - 1, zeiten = []; for (let m = n; m < N && (letzt || m / fps < s.bis - 1e-6); m++) zeiten.push(Math.min(s.s + Math.max(0, m / fps - s.ab), Math.max(0, s.c.dauer - 0.04))); if (!zeiten.length) continue;
      const q = await oeffne(s.c), strom = q.sink ? q.sink.samplesAtTimestamps(zeiten.map((z) => z + (q.erst ?? 0))) : null;
      for (const z of zeiten) {
        if (stopp.ab) throw new Error("stopp"); let bild, marke = z;
        if (strom) { const r = await strom.next(), x = r.value; if (x) { marke = x.timestamp; bild = geber.nimm(s.c, (c, w, h) => x.draw(c, 0, 0, w, h), i, marke, schnell && n % 3 > 0 && zeiten.indexOf(z) > 0); x.close(); } else bild = geber.nimm(s.c, () => {}, i, z); }
        else { if (q.v) await spring(q.v, z); bild = geber.nimm(s.c, (c, w, h) => c.drawImage(q.v, 0, 0, w, h), i, marke); }
        motor.zeichne(plan, stil, n / fps, bild, E); await V.add(n / fps, 1 / fps); n++;
        if (n % 6 === 0) { const k = n / N, v = (performance.now() - t0) / 1000; fort(k, n > 20 ? (v / k) * (1 - k) : null); await new Promise((r) => setTimeout(r)); }
      }
      await strom?.return?.();
    }
    V.close?.(); await aus.finalize(); return { blob: new Blob([ziel.buffer], { type: "video/mp4" }), codec, ton: ac };
  } catch (e) { try { await aus.cancel(); } catch { /* schon beendet */ } throw e; }
  finally { wach?.release?.(); motor.gl.getExtension("WEBGL_lose_context")?.loseContext(); for (const q of quellen.values()) { q.input?.dispose?.(); if (q.v) { q.v.removeAttribute("src"); q.v.load(); } } }
};
