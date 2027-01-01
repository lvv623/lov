// Songtext heraushören: Ton klein rechnen, an die Spracherkennung von ElevenLabs schicken, Wörter zu Zeilen ordnen
import { betone } from "./plan.js";

const FACH = "studio-hoeren";
export const schluessel = { hol: () => { try { return localStorage.getItem(FACH) || ""; } catch { return schluessel.nur ?? ""; } }, setz: (k) => { schluessel.nur = k; try { if (k) localStorage.setItem(FACH, k); else localStorage.removeItem(FACH); } catch { /* gilt dann nur bis zum Schließen */ } } };

/** Mono, 16 kHz, 16 Bit: reicht für Sprache und ist klein zu senden */
export const alsWav = async (buf) => {
  const r = 16000, n = Math.ceil(Math.min(buf.duration, 900) * r), o = new OfflineAudioContext(1, n, r), q = o.createBufferSource(); q.buffer = buf; q.connect(o.destination); q.start();
  const a = (await o.startRendering()).getChannelData(0), d = new DataView(new ArrayBuffer(44 + n * 2)), s = (p, t) => { for (let i = 0; i < t.length; i++) d.setUint8(p + i, t.charCodeAt(i)); };
  s(0, "RIFF"); d.setUint32(4, 36 + n * 2, true); s(8, "WAVEfmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, r, true); d.setUint32(28, r * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); s(36, "data"); d.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) d.setInt16(44 + i * 2, Math.max(-1, Math.min(1, a[i])) * 32767, true); return new Blob([d], { type: "audio/wav" });
};

export class Hoerfehler extends Error { constructor(t, neuerSchluessel = false) { super(t); this.neuerSchluessel = neuerSchluessel; } }
const meldung = (status, d) => {
  const s = d?.detail?.status ?? "", t = typeof d?.detail === "string" ? d.detail : d?.detail?.message ?? "";
  if (/missing_permissions/.test(s) || /permission/i.test(t)) return new Hoerfehler("Dieser Schlüssel darf keine Sprache erkennen. Schalte bei ElevenLabs unter API Keys für ihn „Speech to Text“ frei.", true);
  if (/quota|credit/i.test(s + t) || status === 402) return new Hoerfehler("Das Guthaben bei ElevenLabs ist aufgebraucht.");
  if (status === 401 || status === 403 || (status < 429 && /api.?key/i.test(s + t))) return new Hoerfehler("ElevenLabs nimmt diesen Schlüssel nicht an. Kopiere ihn noch einmal komplett.", true);
  if (status === 429) return new Hoerfehler("ElevenLabs ist gerade ausgelastet. Versuch es in einer Minute nochmal.");
  return new Hoerfehler(`ElevenLabs hat abgelehnt (${status}). ${t}`.trim());
};
export const hoere = async (buf, sprache = "") => {
  const f = new FormData(); f.append("model_id", "scribe_v2"); f.append("timestamps_granularity", "word"); f.append("tag_audio_events", "false"); if (sprache) f.append("language_code", sprache); f.append("file", await alsWav(buf), "lied.wav");
  let r; try { r = await fetch("https://api.elevenlabs.io/v1/speech-to-text", { method: "POST", headers: { "xi-api-key": schluessel.hol() }, body: f, signal: AbortSignal.timeout?.(240000) }); } catch (e) { throw new Hoerfehler(e.name === "TimeoutError" ? "Das Anhören hat zu lange gedauert. Versuch es nochmal." : "Keine Verbindung zu ElevenLabs. Prüf dein Internet."); }
  const d = await r.json().catch(() => null); if (!r.ok) throw meldung(r.status, d);
  return zeilenAus(d?.words ?? []);
};

// Wörter, nach denen man keine Zeile trennt, und solche, mit denen oft eine neue anfängt (Deutsch, Englisch, Türkisch)
const HAENGT = /^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|ein[’']n?|mein|meine|meinen|meiner|mein[’']|dein|deine|deinen|sein|seine|ihr|ihre|unsre|unsere|kein|keine|keinen|auf|in|im|an|am|aus|bei|mit|nach|von|vom|vor|zu|zum|zur|für|durch|über|unter|und|oder|ich|du|er|wir|so|sehr|nicht|wie|als|the|a|an|my|your|his|her|our|to|of|in|on|at|for|with|and|i|you|we|bir|ve|ile|bu)$/i;
const BEGINNT = /^(ich|und|wenn|wo|jetzt|mich|doch|aber|denn|weil|ja|nein|sie|wir|bis|dass|weißt|was|warum|kann|hab[’']?|bin|i|i[’']m|and|but|when|cause|she|we|ama|ben|sen)$/i;

/** Wörter mit Zeiten zu Zeilen: Grenzen bevorzugt an Pausen und Satzzeichen, etwa fünf Wörter lang */
export const zeilenAus = (roh) => {
  const W = roh.filter((w) => w.type === "word" && /[\p{L}\p{N}]/u.test(w.text) && Number.isFinite(w.start)).map((w) => ({ s: w.text.trim(), a: w.start, e: Math.max(w.start + 0.05, w.end ?? w.start), p: w.logprob ?? 0 })), n = W.length; if (!n) return [];
  const wert = [0], von = [0];
  for (let j = 1; j <= n; j++) {
    const l = W[j - 1], pause = j < n ? W[j].a - l.e : 9, ende = -Math.min(4, Math.max(0, pause) * 7) - (/[.!?…]["“”]?$/.test(l.s) ? 3 : /[,;:]$/.test(l.s) ? 1.6 : 0) + (j < n && HAENGT.test(l.s) && pause < 0.5 ? 4 : 0) - (j < n && BEGINNT.test(W[j].s) ? 2.2 : 0); let best = Infinity, bi = j - 1, z = -1, innen = 0;
    for (let i = j - 1; i >= 0 && j - i <= 12; i--) { z += W[i].s.length + 1; if (i < j - 1) innen += Math.max(0, W[i + 1].a - W[i].e - 0.5) * 9; const k = j - i, lang = l.e - W[i].a, c = wert[i] + (k - 5) ** 2 * 0.3 + (k === 1 ? 2 : 0) + Math.max(0, z - 34) * 1.2 + Math.max(0, lang - 4) * 2 + innen + ende; if (c < best) { best = c; bi = i; } }
    wert[j] = best; von[j] = bi;
  }
  const G = []; for (let j = n; j > 0; j = von[j]) G.unshift(W.slice(von[j], j));
  return G.map((g) => { const t = g[0].a, w = g.map((x, i) => (i === g.length - 1 ? x.s.replace(/[.,;:…]+$/, "") : x.s)); return { roh: w.join(" "), t, l: g[g.length - 1].e - t, fest: true, w: betone(w, g.map((x) => x.e - x.a)).map((x, i) => ({ ...x, o: g[i].a - t, ...(g[i].p < -0.6 ? { uns: true } : {}) })) }; });
};
