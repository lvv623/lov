// Herz der App: Zustand, Ton, Ablauf, Vorschau, Rückgängig, Projekte
import { Motor, STILE, schriftenNeu, ladeDing } from "./motor.js";
import { aendere, bauePlan, liesText, verteileZeilen, klemm } from "./plan.js";
import { analysiere, beispielTon } from "./ton.js";
import { Bildgeber, bewerte, ladeClip, ladePerson, neuesVideo, probe, segStand, spring } from "./quelle.js";
import { MIX, SCHLAU, TEXT, staerken } from "./regler.js";
import { STIMMUNGEN } from "./karte.js";
import { entrausche, korrigiere, motiv, sieh, urteile } from "./schlau.js";
import { klangListe, ladeKlaenge, planeKlaenge } from "./klang.js";
import { fest, hole, merke, wirf } from "./ort.js";
import { $, bereiteBlaetter, ik, sage, setzHaptik, verbinde } from "./ui.js";
import { baueEditor } from "./editor.js";
import { baueSeiten } from "./seiten.js";

export const zt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`, tief = (o) => structuredClone(o);
export const FORMATE = { "9:16": [9, 16], "3:2": [3, 2], "16:9": [16, 9], "1:1": [1, 1] }, BEISPIEL = "Lichter auf der Straße\nmein Herz schlägt im Takt\nich lauf durch die Nacht\nund die ganze Stadt ist wach";
const GRUND = { format: "9:16", stil: "doppel", laenge: "30", sek: 30, start: 0, schnitt: "takt", tempo: "auto", dinge: true, textan: true, tonVon: "demo", staerke: 100, animtempo: 1, tint: "", mix: MIX, text: TEXT, drop: ["zoom", "blitz"], sfx: { an: [], laut: 50 }, center: { beat: true, person: true, loop: false, blur: true, blitz: false, fokus: false }, schlau: SCHLAU, hand: {}, auto: { highlight: true, hook: false, rand: true, ruhig: false, schoen: false, rausch: false, farben: false, tonrein: false }, lab: { motion: false, dreid: false, beat: false, schnell: false } };
const Z = tief(GRUND);
/** Einstellungen der App, unabhängig vom Projekt */
const E = { quali: "1080", fps: "30", codec: "avc", rate: 0, sprache: "", hoerauto: true, haptik: true, akzent: false, favoriten: [], projekt: null };
const P = { clips: [probe], toene: new Map(), eigen: [], je: new Map(), ton: null, musik: null, zeilen: [], tonVon: "demo" }; let plan = null;
const A = { Z, E, P, FORMATE, STILE, beispiel: true, name: "", selbst: false, zt, get plan() { return plan; }, stil: () => STILE.find((s) => s.id === Z.stil), segStand };
window.studio = A;

// ---------- Merken ----------
const je = (id = P.tonVon) => { let j = P.je.get(id); if (!j) P.je.set(id, (j = { zeilen: [], gehoert: false, tapps: null, drops: null })); return j; }; A.je = je;
let merkZ = 0, kleinbild = ""; const sichere = () => { clearTimeout(merkZ); merkZ = setTimeout(sichereJetzt, 500); };
const sichereJetzt = async () => { clearTimeout(merkZ); if (A.beispiel || !E.projekt) return; je().zeilen = P.zeilen; const id = E.projekt; try { const k = document.createElement("canvas"), c = motor.c, f = 200 / Math.max(c.width, c.height); k.width = c.width * f; k.height = c.height * f; if (plan && V.q) { k.getContext("2d").drawImage($("bild"), 0, 0, k.width, k.height); kleinbild = k.toDataURL("image/jpeg", 0.7); } } catch { /* kein Bild */ } await merke("p:" + id, { Z: tief(Z), je: [...P.je].map(([k, v]) => [k, tief(v)]) }); const L = (await hole("projekte")) ?? [], alt = L.find((p) => p.id === id); await merke("projekte", [{ id, name: A.name, zeit: Date.now(), dauer: P.dauer, bild: kleinbild || alt?.bild }, ...L.filter((p) => p.id !== id)]); };
const sichereDateien = async () => { if (A.beispiel || !E.projekt) return; const L = P.clips.filter((c) => c.file).map((c) => ({ id: c.id, file: c.file, schau: c.schau ?? null })), M = P.eigen.map((l) => ({ id: l.id, file: l.file })), sum = [...L, ...M].reduce((a, c) => a + c.file.size, 0); if (sum > 700e6) { sage("Das Projekt ist zu groß zum Merken. Exportier es, bevor du die App schließt.", 7000); return; } if (!(await merke("d:" + E.projekt, { clips: L, lieder: M }))) sage("Kein Platz zum Merken auf diesem Gerät.", 5000); };
A.sichere = sichere; A.sichereJetzt = sichereJetzt; A.merkeE = () => merke("einstellungen", tief(E));

// ---------- Rückgängig ----------
const H = { L: [], i: -1, z: 0, sperre: false }, bildVon = () => JSON.stringify({ Z, zeilen: P.zeilen, tapps: je().tapps, drops: je().drops });
const schritt = () => { clearTimeout(H.z); if (H.sperre) return; H.z = setTimeout(schrittJetzt, 450); }, schrittJetzt = () => { clearTimeout(H.z); if (H.sperre) return; const b = bildVon(); if (b === H.L[H.i]) return; H.L = [...H.L.slice(Math.max(0, H.i - 60), H.i + 1), b]; H.i = H.L.length - 1; knoepfe(); };
const knoepfe = () => { $("undo").disabled = H.i <= 0; $("redo").disabled = H.i >= H.L.length - 1; };
const stelle0 = async (b) => { const s = JSON.parse(b), vor = P.tonVon; for (const k of Object.keys(Z)) delete Z[k]; Object.assign(Z, s.Z); if (Z.tonVon !== vor) await nimmTon(Z.tonVon); P.zeilen = s.zeilen; const j = je(); j.zeilen = P.zeilen; j.tapps = s.tapps; j.drops = s.drops; passe(); wendeClips(); A.zeig(); A.zeigeZeilen?.(); neuPlan(); };
A.zurueck = async () => { schrittJetzt(); if (H.i <= 0) return; H.i--; await stelle0(H.L[H.i]); knoepfe(); sage("Rückgängig", 900); }; A.vor = async () => { if (H.i >= H.L.length - 1) return; H.i++; await stelle0(H.L[H.i]); knoepfe(); sage("Wiederholt", 900); };
Object.assign(A, { schritt, schrittJetzt, bildVon, stelle0, H });

// ---------- Ton ----------
try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* ältere Geräte */ }
let ak = null; const ton = () => (ak ??= new (window.AudioContext || window.webkitAudioContext)()); A.ak = ton;
const dekodiere = async (file) => {
  try { return await ton().decodeAudioData(await file.arrayBuffer()); } catch { /* zweiter Weg */ }
  const M = await import("mediabunny"), inp = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS }), t = await inp.getPrimaryAudioTrack(); if (!t) return null; const L = []; for await (const b of new M.AudioBufferSink(t).buffers()) L.push(b.buffer); if (!L.length) return null;
  const n = L.reduce((a, b) => a + b.length, 0), z = ton().createBuffer(Math.min(2, L[0].numberOfChannels), n, L[0].sampleRate); let o = 0; for (const b of L) { for (let k = 0; k < z.numberOfChannels; k++) z.copyToChannel(b.getChannelData(k), k, o); o += b.length; } return z;
};
const toene = new Map(); const ladeTon = (id, file) => { const t = P.toene.get(id); if (t) return Promise.resolve(t); if (!toene.has(id)) toene.set(id, (async () => { const buf = file ? await dekodiere(file) : await beispielTon(); if (!buf || buf.duration < 0.5) return null; const a = await analysiere(buf), m = STIMMUNGEN[a.stimmung.art]; a.stimmung.name = m.name; a.stimmung.wort = m.wort; const q = { buf, name: file?.name ?? "Beispieltakt", a }; P.toene.set(id, q); return q; })().catch((e) => { console.warn(e); return null; }).finally(() => toene.delete(id))); return toene.get(id); };
/** alle Lieder, die zur Wahl stehen */
const quellen = () => [...P.eigen.map((l) => ({ id: l.id, name: l.name, file: l.file })), ...P.clips.map((c) => (c.demo ? { id: "demo", name: "Beispieltakt" } : { id: c.id, name: "Sound aus " + c.name, file: c.file, clip: true }))]; A.quellen = quellen; A.ladeTon = ladeTon;
/** Lied wechseln: der Edit bleibt gleich, Songtext und eigene Beats gehören zum jeweiligen Lied */
const nimmTon = async (id, still = false) => {
  const q = quellen().find((x) => x.id === id) ?? quellen()[0]; id = q.id; const lief = V.an, da = P.toene.has(id); if (!da && !still) sage("Musik wird angehört …"); let t = await ladeTon(id, q.file);
  if (!t) { if (!still) sage("In dieser Datei ist kein Ton. Wähle eine andere Musik.", 6000); if (P.musik) return false; id = "demo"; t = await ladeTon("demo"); }
  if (P.musik) je().zeilen = P.zeilen; P.tonVon = Z.tonVon = id; P.ton = t.a; P.musik = t.buf; P.zeilen = je().zeilen ?? []; if (Z.auto.tonrein) await reinige(t); Z.start = Math.min(Z.start, Math.max(0, t.buf.duration - 5)); if (!da) sage(""); A.zeigeLieder?.(); A.zeigeZeilen?.(); if (lief) { neuPlan(); spiele(true); } return true;
}; A.nimmTon = nimmTon;
const reinige = async (t) => { if (!t.rein) { sage("Ton wird gereinigt …"); t.rein = await entrausche(t.buf, (k) => sage(`Ton wird gereinigt … ${Math.round(k * 100)} %`)); sage("Ton ist sauber", 1800); } P.musik = t.rein; };
/** Patch der erkannten Stimmung */
A.stimmungsPatch = () => { const s = STIMMUNGEN[P.ton?.stimmung?.art]; return s ? tief({ stil: s.stil, tempo: "auto", mix: s.mix, text: s.text }) : null; };

// ---------- Clips aufbereiten ----------
const wendeClips = () => { for (const c of P.clips) { if (c.demo) continue; const r = Z.auto.rand ? c.rand0 : [0, 0, 1, 1]; if (r && c.rand !== r) { c.rand = r; c.w = c.vw * (r[2] - r[0]); c.h = c.vh * (r[3] - r[1]); geber.letzt = null; } c.ruhig = Z.auto.ruhig; } korrigiere(P.clips, Z.auto); const ok = urteile(P.clips.filter((c) => !c.demo), Z.schlau, Z.hand); A.nichtsUebrig = !ok && P.clips.some((c) => c.schau); geber.letzt = null; geber.sucht = Z.lab.motion ? motiv : null; A.zeigePutz?.(); }; A.wendeClips = wendeClips;
/** zusammenhängende entfernte Stellen */
const stellen = (c) => (c.grund ?? []).filter((g, i, L) => g && !L[i - 1]).length; A.stellen = stellen;
const schlange = []; let siehtAn = false; A.sicht = { lauf: 0, name: "" };
const sehAn = async () => { if (siehtAn) return; siehtAn = true; while (schlange.length) { const c = schlange.shift(); if (!P.clips.includes(c) || c.schau) continue; A.sicht = { lauf: 0.01, name: c.name }; A.zeigePutz?.(); try { const t = await ladeTon(c.id, c.file); await sieh(c, t?.buf ?? null, (k) => { A.sicht.lauf = k; A.zeigeSicht?.(); }); } catch (e) { console.warn("Ansehen", e); } A.sicht = { lauf: 0, name: "" }; if (!P.clips.includes(c)) continue; wendeClips(); const weg = stellen(c); neuPlan(); sichereDateien(); H.L[H.i] = bildVon(); if (weg && !$("editor").hidden) sage(`Auto Cut: ${weg === 1 ? "eine Stelle" : weg + " Stellen"} in ${c.name.slice(0, 18)} entfernt`, 3500); } siehtAn = false; A.zeigePutz?.(); A.zeigeLieder?.(); };

// ---------- Plan ----------
const liedRand = () => { const c = P.clips.find((x) => x.id === P.tonVon), D = P.musik.duration; if (!c?.frei?.length || !c.grund?.some(Boolean)) return [0, D]; const a = c.grund[0] && Z.schnitt === "durch" ? c.frei[0][0] : 0, L = c.grund[c.grund.length - 1]; return [a, L && L !== "nur" && L !== "doppelt" && L !== "unscharf" ? Math.min(D, c.frei[c.frei.length - 1][1]) : D]; };
const neuPlan = () => {
  clearTimeout(planZ); if (!P.musik) return; const [u, o] = liedRand(), D = o, l = Z.laenge === "ganz" ? D - u : +Z.laenge; Z.start = klemm(Z.start, u, Math.max(u, D - Math.min(l, D - u))); P.start = Z.start; P.dauer = Math.max(1, Math.min(l, D - Z.start)); Z.sek = Math.round(P.dauer); P.schnitt = Z.schnitt; P.tempo = Z.lab.beat && Z.tempo === "auto" ? "genau" : Z.tempo; P.sync = Z.center.beat === false ? 0 : Z.mix.takt / 100 + 0.15; P.textAn = Z.textan; P.dingeAn = Z.dinge; P.highlight = Z.auto.highlight; P.hook = Z.auto.hook; const j = je(); P.tapps = j.tapps; P.drops = j.drops ?? undefined; P.zeilen ??= [];
  if (P.zeilen.length) verteileZeilen(P.zeilen, P.start, P.start + P.dauer, P.ton); plan = bauePlan(P, A.stil()); for (const s of plan.szenen) for (const w of s.W) if (w.d) ladeDing(w.d);
  $("lauf").max = P.dauer; if (V.t > P.dauer) V.t = 0; A.startRand = [u, Math.max(u, D - P.dauer)]; zeigeSpur(); A.nachPlan?.(); V.dreckig = true; if (V.an) klaengeNeu(); sichere(); schritt();
}; A.neuPlan = neuPlan; A.nurBild = () => { V.dreckig = true; sichere(); schritt(); };
let planZ = 0; A.baldPlan = () => { clearTimeout(planZ); planZ = setTimeout(neuPlan, 110); };
/** Zeitleiste: Lautstärke, Schnitte, Wörter, Drops */
const zeigeSpur = () => {
  const k = $("spur"), b = k.clientWidth, h = k.clientHeight; if (!b || !plan || !P.musik) return; const dp = Math.min(3, devicePixelRatio || 1), x = k.getContext("2d"); k.width = b * dp; k.height = h * dp; x.scale(dp, dp); const D = P.dauer, n = Math.floor(b / 4), pg = pegel(P.musik, P.start, D, n);
  const max = Math.max(0.05, ...pg); x.fillStyle = "#ffffff52"; pg.forEach((v, i) => { const q = Math.max(2, (v / max) * (h - 18)); x.beginPath(); x.roundRect(i * 4, (h - 10 - q) / 2 + 1, 2.4, q, 1.2); x.fill(); }); x.fillStyle = "#ffffffc0"; for (const c of plan.schnitte.slice(1)) x.fillRect((c.ab / D) * b - 0.5, 0, 1, 5); x.fillStyle = "#ff6b62"; for (const d of plan.drops) x.fillRect((d / D) * b - 1, 0, 2, h - 9);
  x.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--akz"); for (const c of plan.szenen) c.W.forEach((w, i) => { const u = (w.t / D) * b, o = ((c.W[i + 1]?.t ?? Math.min(c.bis, w.t + 0.6)) / D) * b; x.fillRect(u, h - (w.g ? 8 : 5), Math.max(1.5, o - u - 1), w.g ? 8 : 5); });
};
const pegel = (buf, ab, D, n) => { const a = buf.getChannelData(0), r = buf.sampleRate, L = []; for (let i = 0; i < n; i++) { const u = Math.floor((ab + (D * i) / n) * r), o = Math.floor((ab + (D * (i + 1)) / n) * r), st = Math.max(1, (o - u) >> 6); let m = 0; for (let j = u; j < o; j += st) m = Math.max(m, Math.abs(a[j] || 0)); L.push(m); } return L; }; A.pegel = pegel; A.zeigeSpur = zeigeSpur;
new ResizeObserver(() => { zeigeSpur(); A.zeig?.(); }).observe($("spur"));

// ---------- Vorschau ----------
const motor = new Motor($("bild")), geber = new Bildgeber(960); geber.zaehl = 0; A.motor = motor; A.geber = geber;
const V = { an: false, t: 0, q: null, t0: 0, dreckig: true, els: [neuesVideo(), neuesVideo()], marke: ["", ""], mass: 1, abstand: 16, bilder: 0, letztes: 0, sucht: false, fx: [] }; A.V = V;
const formatGroesse = (k) => { const [a, b] = FORMATE[Z.format], f = k / Math.min(a, b); return [a * f, b * f].map((x) => Math.round(x / 2) * 2); }; A.formatGroesse = formatGroesse;
V.els.forEach((v) => { v.className = "versteckt"; document.querySelector(".rahmen").append(v); });
const passe = () => { const [w, h] = formatGroesse((matchMedia("(pointer:coarse)").matches ? 480 : 640) * V.mass); motor.groesse(w, h); document.documentElement.style.setProperty("--av", w / h); document.querySelector(".buehne").classList.toggle("quer", w / h >= 0.8); V.dreckig = true; }; A.passe = passe;
const schnittBei = (t) => Math.max(0, plan.schnitte.findLastIndex((s) => t >= s.ab));
const stelle = (k, voraus) => { const s = plan.schnitte[k]; if (!s || s.c.demo) return null; const e = k % 2, v = V.els[e], m = s.c.id + "|" + k + "|" + s.s.toFixed(3); if (V.marke[e] !== m) { V.marke[e] = m; if (v.dataset.c !== s.c.id) { v.dataset.c = s.c.id; v.src = s.c.url; v.load(); } v.pause(); v.currentTime = voraus ? s.s : s.s + Math.max(0, V.t - s.ab); } return v; };
const male = (t, k, v) => { const s = plan.schnitte[k], ct = Math.min(s.c.dauer - 0.04, s.s + Math.max(0, t - s.ab)); if (!s.c.demo && (!v || v.readyState < 2)) return geber.letzteAntwort; const q = geber.nimm(s.c, (c, w, h) => c.drawImage(v, 0, 0, w, h), k, s.c.demo ? ct : v.currentTime, V.an && geber.langsam && geber.zaehl++ % 2 === 1); return (geber.letzteAntwort = q); };
const flaeche = (n) => { const c = document.createElement("canvas"); c.width = c.height = n; return c.getContext("2d", { willReadFrequently: n < 30 }); }, mitte = flaeche(72), klein = flaeche(24), schein = $("schein").getContext("2d"); let scheinN = 0, licht = [255, 190, 90];
/** Farben der Oberfläche aus dem laufenden Bild */
const faerbe = () => { const d = klein.getImageData(0, 0, 24, 24).data, s = [0, 0, 0]; let g = 0; for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), w = ((hi - lo) / 255) ** 1.5 * (hi / 255) + 1e-4; g += w; for (let j = 0; j < 3; j++) s[j] += d[i + j] * w; } const c = s.map((v) => v / g), hi = Math.max(...c, 1), z = c.map((v) => 255 * (v / hi) ** 1.25); licht = licht.map((v, i) => v + (z[i] - v) * 0.12); const w = document.documentElement.style; w.setProperty("--licht", licht.map(Math.round).join(" ")); if (E.akzent) { const m = licht.map((v) => Math.round(v + (255 - v) * 0.32)); w.setProperty("--akz", `rgb(${m.join(" ")})`); } };
const zeichne = (t, q) => { if (!q) return; motor.zeichne(plan, A.stil(), t, q, staerken(Z)); if (!V.an || scheinN++ % 4 === 0) { mitte.drawImage(motor.c, 0, 0, 72, 72); klein.drawImage(mitte.canvas, 0, 0, 24, 24); schein.globalAlpha = V.an ? 0.3 : 1; schein.drawImage(klein.canvas, 0, 0, 9, 9); if (!V.an || scheinN % 16 === 1) faerbe(); } };
const schleife = () => {
  requestAnimationFrame(schleife); if (!plan || V.sperre || $("editor").hidden) return;
  if (V.an) {
    const jetzt = performance.now(), ab = jetzt - V.letztes; V.letztes = jetzt; if (ab < 1000) { V.abstand = V.abstand * 0.94 + ab * 0.06; if (++V.bilder > 30 && V.abstand > 42 && V.mass > 0.6) { V.mass *= 0.72; V.bilder = 0; V.abstand = 30; passe(); } }
    V.t = ak.currentTime - V.t0; if (V.t >= P.dauer) { V.t = 0; spiele(true); return; } const k = schnittBei(V.t), s = plan.schnitte[k], v = stelle(k), a = performance.now();
    if (v) { if (v.paused) v.play().catch(() => {}); const soll = s.s + V.t - s.ab; if (Math.abs(v.currentTime - soll) > 0.16 && !v.seeking && soll < s.c.dauer - 0.1) v.currentTime = soll; } const n = plan.schnitte[k + 1]; if (n && n.ab - V.t < 0.9) stelle(k + 1, true); V.els[(k + 1) % 2].pause();
    zeichne(V.t, male(V.t, k, v)); const d = performance.now() - a; geber.mittel = (geber.mittel ?? 20) * 0.95 + d * 0.05; geber.langsam = geber.mittel > 24; $("lauf").value = V.t; zeigeZeit();
  } else if (V.dreckig && !V.sucht) { V.dreckig = false; standbild(); }
};
const standbild = async () => { V.sucht = true; try { const k = schnittBei(V.t), v = stelle(k), s = plan.schnitte[k]; if (v) { v.pause(); await spring(v, s.s + V.t - s.ab); } if (!V.an) zeichne(V.t, male(V.t, k, v)); } catch (e) { console.warn(e); } V.sucht = false; zeigeZeit(); };
const zeigeZeit = () => { if (!V.an && document.activeElement !== $("lauf")) $("lauf").value = V.t; $("zeit").textContent = zt(V.t); $("kopfstrich").style.transform = `translateX(${(V.t / (P.dauer || 1)) * $("spur").clientWidth}px)`; A.zeigeLauf?.(V.t); };
const spielform = (an) => { $("spiel").innerHTML = ik(an ? "pause" : "play"); $("spiel").setAttribute("aria-label", an ? "Pause" : "Abspielen"); };
const klaengeAus = () => { for (const s of V.fx) try { s.stop(); } catch { /* schon aus */ } V.fx = []; };
const klaengeNeu = async () => { klaengeAus(); if (!Z.sfx.an.length) return; const K = await ladeKlaenge(); if (V.an) { klaengeAus(); V.fx = planeKlaenge(ak, ak.destination, K, klangListe(plan, Z.sfx), V.t0, ak.currentTime - V.t0 + 0.02); } };
const stopp = () => { V.an = false; klaengeAus(); try { V.q?.stop(); } catch { /* schon aus */ } V.q = null; V.els.forEach((v) => v.pause()); spielform(false); };
const klang = (ab) => { const q = ton().createBufferSource(); q.buffer = P.musik; q.connect(ak.destination); q.start(0.03 + ak.currentTime, ab); return q; }; A.klang = klang;
const spiele = (neu) => { if (!plan) return; if (V.an && !neu) { stopp(); V.dreckig = true; return; } stopp(); ton().resume(); V.els.forEach((v) => v.src && v.play().catch(() => {})); if (V.t >= P.dauer - 0.05) V.t = 0; V.q = klang(P.start + V.t); V.t0 = ak.currentTime + 0.03 - V.t; V.an = true; spielform(true); klaengeNeu(); }; Object.assign(A, { spiele, stopp });
A.spring = (t) => { if (V.an) stopp(); V.t = klemm(t, 0, P.dauer); V.dreckig = true; };
$("spiel").onclick = () => spiele(); $("bild").onclick = () => spiele(); $("lauf").oninput = (e) => A.spring(+e.target.value); spielform(false);
addEventListener("keydown", (e) => { if ($("editor").hidden || /INPUT|TEXTAREA|BUTTON|SELECT|VIDEO/.test(e.target.tagName)) return; if (e.code === "Space") { e.preventDefault(); if ($("tipp").hidden) spiele(); else A.tippe(); } if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? A.vor() : A.zurueck(); } });
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (V.an && !A.rechnet) { stopp(); V.dreckig = true; } sichereJetzt(); } });

// ---------- Änderungen ----------
const NURBILD = /^(mix\.(?!takt)|center\.(blur|blitz|fokus|loop|person)|tint|staerke|animtempo|lab\.(dreid|schnell))/;
/** nach jeder Änderung an Z: nur neu zeichnen, neu planen oder die Clips neu beurteilen */
const brauchtTakt = () => { if (Z.schnitt !== "takt") { Z.schnitt = "takt"; A.selbst = true; A.zeig(); } };
const geaendert = async (p, laeuft = false) => {
  if (p.startsWith("E.")) { if (!laeuft) A.nachE?.(p); return; } if (NURBILD.test(p) && p !== "lab.dreid") { V.dreckig = true; if (!laeuft) { sichere(); schritt(); } return; } if (p === "format") { passe(); A.zeigeStile?.(); } if (/^(schlau|hand|auto|lab\.motion)/.test(p)) { if (p === "auto.tonrein") { const t = P.toene.get(P.tonVon); if (Z.auto.tonrein && t) await reinige(t); else if (t) P.musik = t.buf; if (V.an) { neuPlan(); spiele(true); } } wendeClips(); } if ((p === "lab.beat" && Z.lab.beat) || (p === "auto.hook" && Z.auto.hook)) brauchtTakt(); if (p === "sek") Z.laenge = String(Z.sek); if (p === "schnitt") A.selbst = true; if (p === "stil") A.zeigeStile?.(); if (p === "sfx.an") ladeKlaenge().then(klaengeNeu); A.zeigAb?.(p); laeuft ? A.baldPlan() : neuPlan();
}; A.geaendert = geaendert;
const misch = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === "object" && !Array.isArray(b[k])) a[k] = misch({ ...(a[k] ?? {}) }, b[k]); else a[k] = b[k]; return a; };
A.mische = (p) => misch(tief(Z), tief(p));
/** ganze Änderung übernehmen (KI, Vorlage, Effekt, Stimmung) */
A.wende = async (p) => {
  const { zeilen, ...r } = tief(p), ton0 = Z.auto.tonrein; misch(Z, r); if (r.laenge) Z.sek = r.laenge === "ganz" ? Z.sek : +r.laenge; if (r.schnitt) A.selbst = true; else if (r.lab?.beat || r.auto?.hook) brauchtTakt(); if (r.mix?.unschaerfe > 0) Z.center.blur = true;
  if (zeilen) { const weg = new Set(); for (const q of zeilen) { const z = P.zeilen[q.nr - 1]; if (!z) continue; if (q.weg) weg.add(z); if (q.text) aendere(z, q.text); if (q.betont) { const B = q.betont.map((w) => w.toLowerCase()); for (const w of z.w) if (B.includes(w.w.toLowerCase())) w.g = true; } } P.zeilen = P.zeilen.filter((z) => !weg.has(z)); A.zeigeZeilen?.(); }
  passe(); wendeClips(); A.zeig(); if (Z.auto.tonrein !== ton0) { const t = P.toene.get(P.tonVon); if (t) { if (Z.auto.tonrein) await reinige(t); else P.musik = t.buf; } } if (Z.sfx.an.length) ladeKlaenge(); A.zeigeStile?.(); neuPlan();
};

// ---------- Clips und Lieder ----------
A.entferne = async (c) => { stopp(); P.clips = P.clips.filter((x) => x !== c); if (!P.clips.length) P.clips = [probe]; if (P.tonVon === c.id) { const zl = P.zeilen; P.musik = null; await nimmTon(quellen()[0].id); if (!P.zeilen.length) P.zeilen = zl; } P.toene.delete(c.id); URL.revokeObjectURL(c.url); wendeClips(); A.zeigeMedien(); A.zeigeLieder(); neuPlan(); sichereDateien(); };
const nimmClips = async (dateien, ids = [], still = false, schau = []) => {
  stopp(); const gut = []; for (let i = 0; i < dateien.length; i++) { const f = dateien[i]; sage(`${f.name} wird geladen …`); try { const c = await ladeClip(f); await bewerte(c).catch((e) => console.warn(e)); if (ids[i]) c.id = ids[i]; if (schau[i]) c.schau = schau[i]; P.clips = [...P.clips.filter((x) => !x.demo), c]; gut.push(c); if (!still) { A.zeigeMedien(); } } catch (e) { console.warn(e); sage(`${f.name} kann dieses Gerät nicht abspielen.`, 7000); } } if (!gut.length) return;
  if (A.beispiel) await wirdEcht(gut[0].name); ladePerson().then((ok) => { geber.letzt = null; V.dreckig = true; if (ok) A.zeigeStile?.(true); });
  A.zeigeMedien(); wendeClips(); if (!still) { if (P.tonVon === "demo") await nimmTon(gut[0].id); if (!A.selbst) Z.schnitt = P.clips.length === 1 && P.tonVon === P.clips[0].id ? "durch" : "takt"; A.zeig(); A.zeigeLieder(); neuPlan(); sichereDateien(); sage(""); A.neuesLied?.(); } schlange.push(...gut.filter((c) => !c.schau)); sehAn(); A.zeigeStile?.(true);
}; A.nimmClips = nimmClips;
/** aus dem Beispiel wird ein eigenes Projekt */
const wirdEcht = async (name) => { A.beispiel = false; fest(); if (!E.projekt) { E.projekt = "e" + Date.now().toString(36); A.name = name.replace(/\.[^.]+$/, "").slice(0, 40) || "Mein Edit"; if (P.zeilen.map((z) => z.roh).join("\n") === BEISPIEL) P.zeilen = je().zeilen = []; A.merkeE(); A.zeigeZeilen?.(); } };
A.nimmLieder = async (dateien) => { stopp(); let erst = null; for (const f of dateien) { const l = { id: "m" + Date.now().toString(36) + P.eigen.length, name: f.name.replace(/\.[^.]+$/, ""), file: f }; sage(`${l.name} wird angehört …`); P.eigen = [l, ...P.eigen]; if (await ladeTon(l.id, f)) erst ??= l; else P.eigen = P.eigen.filter((x) => x !== l); } if (!erst) { sage("In dieser Datei ist kein Ton. Wähle eine andere Musik.", 6000); return; } if (A.beispiel) await wirdEcht(erst.name); await nimmTon(erst.id); if (!A.selbst) Z.schnitt = "takt"; A.zeig(); neuPlan(); sichereDateien(); sage(""); A.neuesLied?.(); };
A.liedWeg = async (id) => { P.eigen = P.eigen.filter((l) => l.id !== id); if (P.tonVon === id) { P.musik = null; await nimmTon(quellen()[0].id); neuPlan(); } P.toene.delete(id); P.je.delete(id); A.zeigeLieder(); sichereDateien(); };
$("datei").onchange = async (e) => { const L = [...e.target.files]; e.target.value = ""; if (!L.length) return; await A.warteAuf; await A.laedt; await nimmClips(L); }; $("musikdatei").onchange = async (e) => { const L = [...e.target.files]; e.target.value = ""; if (!L.length) return; await A.laedt; await A.nimmLieder(L); };
addEventListener("dragover", (e) => e.preventDefault()); addEventListener("drop", async (e) => { e.preventDefault(); const L = [...e.dataTransfer.files], v = L.filter((f) => f.type.startsWith("video")), a = L.filter((f) => f.type.startsWith("audio")); if (!v.length && !a.length) return; A.zeigEditor(); if (v.length) await nimmClips(v); if (a.length) await A.nimmLieder(a); });

// ---------- Projekte ----------
const leere = () => { stopp(); for (const c of P.clips) if (c.url) URL.revokeObjectURL(c.url); for (const k of Object.keys(Z)) delete Z[k]; Object.assign(Z, tief(GRUND)); Object.assign(P, { clips: [probe], eigen: [], tonVon: "demo", musik: null, zeilen: [] }); P.je.clear(); for (const k of [...P.toene.keys()]) if (k !== "demo") P.toene.delete(k); schlange.length = 0; H.L = []; H.i = -1; V.t = 0; V.marke = ["", ""]; geber.letzt = null; A.beispiel = true; A.selbst = false; A.name = ""; E.projekt = null; kleinbild = ""; };
const beginne = async () => { P.zeilen = je("demo").zeilen = liesText(BEISPIEL); await nimmTon("demo", true); V.t = 4.6; };
const zeigAlles = () => { passe(); A.zeig(); A.zeigeMedien(); A.zeigeLieder(); A.zeigeZeilen(); A.zeigeStile(true); A.zeigePutz?.(); neuPlan(); schrittJetzt(); };
A.neuesProjekt = async () => { await A.laedt; await sichereJetzt(); leere(); await beginne(); zeigAlles(); A.merkeE(); };
A.oeffne = async (id) => {
  const s = await hole("p:" + id), d = await hole("d:" + id), L = (await hole("projekte")) ?? []; if (!s) return false; if (!A.beispiel && E.projekt !== id) await sichereJetzt(); leere(); E.projekt = id; A.name = L.find((p) => p.id === id)?.name ?? "Mein Edit"; misch(Z, s.Z); A.selbst = true; const von = Z.tonVon; for (const [k, v] of s.je ?? []) P.je.set(k, v); P.eigen = (d?.lieder ?? []).map((l) => ({ ...l, name: l.file.name.replace(/\.[^.]+$/, "") })); A.beispiel = false;
  if (d?.clips?.length) await nimmClips(d.clips.map((c) => c.file), d.clips.map((c) => c.id), true, d.clips.map((c) => c.schau)); await nimmTon(von, true); V.t = Math.min(4.6, P.dauer / 3 || 1); zeigAlles(); V.t = Math.min(4.6, P.dauer / 3); sage(""); A.merkeE(); return true;
};
A.loesche = async (id) => { await wirf("p:" + id); await wirf("d:" + id); await merke("projekte", ((await hole("projekte")) ?? []).filter((p) => p.id !== id)); if (E.projekt === id) { A.beispiel = true; await A.neuesProjekt(); } };
/** Stand der alten App-Version übernehmen */
const altesProjekt = async () => { const s = await hole("stand"), d = await hole("dateien"); if (!s) return; const q = s.Z ?? {}, id = "e" + Date.now().toString(36), { kraft, auto, quali, fps, sprache, ...r } = q; if (quali) E.quali = quali; if (fps) E.fps = fps; if (sprache) E.sprache = sprache; if (typeof auto === "boolean") E.hoerauto = auto; const von = q.tonVon === "eigen" ? "meigen" : q.tonVon; if (d?.clips?.length || d?.musik) { await merke("p:" + id, { Z: { ...r, tonVon: von, staerke: Math.round((kraft ?? 1) * 100) }, je: [[von, { zeilen: s.zeilen ?? [], gehoert: !!s.gehoert }]] }); await merke("d:" + id, { clips: d.clips ?? [], lieder: d.musik ? [{ id: "meigen", file: d.musik }] : [] }); await merke("projekte", [{ id, name: (d.clips?.[0]?.file.name ?? "Mein Edit").replace(/\.[^.]+$/, ""), zeit: Date.now() }]); E.projekt = id; } await wirf("stand"); await wirf("dateien"); };

// ---------- Start ----------
$("startname").innerHTML = [..."Edit Studio"].map((c, i) => `<i style="--i:${i}">${c}</i>`).join("");
if (!window.claude && location.protocol.startsWith("http")) navigator.serviceWorker?.register("sw.js").catch(() => {});
(async () => {
  const t0 = performance.now(); Object.assign(E, (await hole("einstellungen")) ?? {}); await altesProjekt(); setzHaptik(E.haptik); A.zeig = verbinde({ Z, E }, geaendert); baueEditor(A); baueSeiten(A); bereiteBlaetter(); knoepfe();
  const schriften = Promise.all(["400 90px Anton", "400 90px 'Archivo Black'", "italic 500 90px 'Bodoni Moda'", "400 90px 'Great Vibes'", "700 90px 'Inter Tight'", "800 90px 'Inter Tight'", "700 90px Oxanium"].map((f) => document.fonts.load(f, "Aßüşğ").catch(() => {}))); await Promise.race([schriften, new Promise((r) => setTimeout(r, 2500))]); schriften.then(() => { schriftenNeu(); if (plan) neuPlan(); });
  const letztes = E.projekt; E.projekt = null; await beginne(); zeigAlles(); A.zeigHeim(); schleife(); setTimeout(() => $("start").classList.add("weg"), Math.max(0, 1500 - (performance.now() - t0))); setTimeout(() => $("start").remove(), Math.max(700, 2300 - (performance.now() - t0)));
  A.bereit = true; if (letztes) { E.projekt = letztes; A.laedt = A.oeffne(letztes).then((ok) => { if (!ok) { E.projekt = null; } A.zeigHeim(); return ok; }).catch((e) => { console.warn(e); return false; }); }
})().catch((e) => { console.error(e); $("start")?.remove(); $("heim").hidden = true; $("editor").hidden = false; sage("Die App konnte nicht starten: " + (e.message || e)); });
