// Oberfläche: Zustand, Vorschau, Mittippen, Speichern
import { Motor, STILE, schriftenNeu, ladeDing } from "./motor.js";
import { aendere, bauePlan, liesText, verteileZeilen, klemm } from "./plan.js";
import { hoere, schluessel } from "./hoeren.js";
import { analysiere, beispielTon } from "./ton.js";
import { Bildgeber, bewerte, ladeClip, ladePerson, neuesVideo, probe, segStand, spring } from "./quelle.js";
import { kann, rechne } from "./export.js";

const $ = (i) => document.getElementById(i), zt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`, ztf = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const FORMATE = { "9:16": [9, 16], "3:2": [3, 2], "16:9": [16, 9], "1:1": [1, 1] }, BEISPIEL = "Lichter auf der Straße\nmein Herz schlägt im Takt\nich lauf durch die Nacht\nund die ganze Stadt ist wach";
const Z = { format: "9:16", stil: "doppel", laenge: "30", start: 0, schnitt: "takt", tempo: "normal", kraft: 1, dinge: true, textan: true, quali: "1080", fps: "30", tonVon: "demo", sprache: "", auto: true };
// Farbe der Oberfläche und Schrift des Namens je Stil
const KLEID = { doppel: ["#ff7a33", "400 17px 'Archivo Black'"], nacht: ["#a9c6ff", "400 24px Anton"], signal: ["#ff5a3c", "800 23px 'Inter Tight'"], glas: ["#8fb0ff", "800 23px 'Inter Tight'"], vektor: ["#ff86dc", "700 23px Oxanium"], kino: ["#f2bd6b", "italic 500 25px 'Bodoni Moda'"], clip: ["#ffe04d", "400 21px Anton"] };
const P = { clips: [probe], toene: new Map(), ton: null, musik: null, zeilen: [], tonVon: "demo" }; let plan = null, beispiel = true, schnittSelbst = false;
const stil = () => STILE.find((s) => s.id === Z.stil);
const sage = (t, ms = 0) => { const h = $("hinweis"); h.hidden = !t; h.textContent = t || ""; clearTimeout(sage.z); if (ms) sage.z = setTimeout(() => (h.hidden = true), ms); };

// ---------- Merken (bleibt auf diesem Gerät) ----------
const db = new Promise((ja) => { try { const r = indexedDB.open("edit-studio", 1); r.onupgradeneeded = () => r.result.createObjectStore("k"); r.onsuccess = () => ja(r.result); r.onerror = () => ja(null); } catch { ja(null); } });
const merke = async (k, v) => { const d = await db; if (!d) return; try { d.transaction("k", "readwrite").objectStore("k").put(v, k); } catch { /* kein Platz */ } };
const hole = async (k) => { const d = await db; if (!d) return; return new Promise((ja) => { try { const r = d.transaction("k").objectStore("k").get(k); r.onsuccess = () => ja(r.result); r.onerror = () => ja(); } catch { ja(); } }); };
let merkZ = 0; const sichere = () => { clearTimeout(merkZ); merkZ = setTimeout(() => { if (beispiel) return; merke("stand", { Z: { ...Z }, text: $("lyrics").value, zeilen: P.zeilen, gehoert: P.gehoert }); }, 400); };
const sichereDateien = () => { const L = P.clips.filter((c) => c.file).map((c) => ({ id: c.id, file: c.file })), m = P.musikDatei, sum = L.reduce((a, c) => a + c.file.size, m?.size ?? 0); merke("dateien", sum < 600e6 ? { clips: L, musik: m ?? null } : null); };

// ---------- Ton ----------
try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* ältere Geräte */ }
let ak = null; const ton = () => (ak ??= new (window.AudioContext || window.webkitAudioContext)());
const dekodiere = async (file) => {
  try { return await ton().decodeAudioData(await file.arrayBuffer()); } catch { /* zweiter Weg */ }
  const M = await import("mediabunny"), inp = new M.Input({ source: new M.BlobSource(file), formats: M.ALL_FORMATS }), t = await inp.getPrimaryAudioTrack(); if (!t) return null; const L = []; for await (const b of new M.AudioBufferSink(t).buffers()) L.push(b.buffer); if (!L.length) return null;
  const n = L.reduce((a, b) => a + b.length, 0), z = ton().createBuffer(Math.min(2, L[0].numberOfChannels), n, L[0].sampleRate); let o = 0; for (const b of L) { for (let k = 0; k < z.numberOfChannels; k++) z.copyToChannel(b.getChannelData(k), k, o); o += b.length; } return z;
};
const ladeTon = async (id, file) => { let t = P.toene.get(id); if (t) return t; const buf = file ? await dekodiere(file) : await beispielTon(); if (!buf || buf.duration < 0.5) return null; t = { buf, name: file?.name ?? "Beispiel", a: await analysiere(buf) }; P.toene.set(id, t); return t; };
const nimmTon = async (id) => {
  const c = P.clips.find((x) => x.id === id), f = id === "eigen" ? P.musikDatei : c?.file; sage("Musik wird angehört …"); let t = null; try { t = await ladeTon(id, f); } catch (e) { console.warn(e); }
  if (!t) { sage(f ? "In dieser Datei ist kein Ton. Wähle eine andere Musik." : "", 6000); if (!P.musik) { id = "demo"; t = await ladeTon("demo"); } else { zeigeMusik(); return false; } }
  Z.tonVon = P.tonVon = id; P.musik = t.buf; P.ton = t.a; Z.start = Math.min(Z.start, Math.max(0, t.buf.duration - 5)); sage(""); zeigeMusik(); return true;
};

// ---------- Plan ----------
const neuPlan = () => {
  if (!P.musik) return; const D = P.musik.duration, l = Z.laenge === "ganz" ? D : +Z.laenge; Z.start = klemm(Z.start, 0, Math.max(0, D - Math.min(l, D))); P.start = Z.start; P.dauer = Math.max(1, Math.min(l, D - Z.start)); P.schnitt = Z.schnitt; P.tempo = Z.tempo; P.textAn = Z.textan; P.dingeAn = Z.dinge;
  if (P.zeilen.length) verteileZeilen(P.zeilen, P.start, P.start + P.dauer, P.ton); plan = bauePlan(P, stil()); for (const s of plan.szenen) for (const w of s.W) if (w.d) ladeDing(w.d);
  $("lauf").max = P.dauer; $("start").max = Math.max(0, D - P.dauer); $("start").value = Z.start; $("startzeit").textContent = zt(Z.start); $("startfeld").hidden = D - P.dauer < 0.5; if (V.t > P.dauer) V.t = 0; zeigeZeiten(); zeigeSpur(); V.dreckig = true; sichere();
};
let planZ = 0; const spurFarbe = () => KLEID[Z.stil][0];
/** Zeitleiste: Lautstärke, Schnitte und Wörter */
const zeigeSpur = () => {
  const k = $("spur"), b = k.clientWidth, h = k.clientHeight; if (!b || !plan || !P.musik) return; const dp = Math.min(3, devicePixelRatio || 1), x = k.getContext("2d"); k.width = b * dp; k.height = h * dp; x.scale(dp, dp);
  const D = P.dauer, a = P.musik.getChannelData(0), r = P.musik.sampleRate, n = Math.floor(b / 4), pegel = []; for (let i = 0; i < n; i++) { const u = Math.floor((P.start + (D * i) / n) * r), o = Math.floor((P.start + (D * (i + 1)) / n) * r), st = Math.max(1, (o - u) >> 6); let m = 0; for (let j = u; j < o; j += st) m = Math.max(m, Math.abs(a[j] || 0)); pegel.push(m); }
  const max = Math.max(0.05, ...pegel); x.fillStyle = "#fff4ea4d"; pegel.forEach((v, i) => { const q = Math.max(2, (v / max) * (h - 20)); x.fillRect(i * 4, (h - 12 - q) / 2 + 1, 2.4, q); });
  x.fillStyle = "#fff4ea"; for (const c of plan.schnitte.slice(1)) x.fillRect((c.ab / D) * b - 0.5, 0, 1, 5);
  x.fillStyle = spurFarbe(); for (const c of plan.szenen) c.W.forEach((w, i) => { const u = (w.t / D) * b, o = ((c.W[i + 1]?.t ?? Math.min(c.bis, w.t + 0.6)) / D) * b; x.fillRect(u, h - (w.g ? 10 : 7), Math.max(1.5, o - u - 1), w.g ? 10 : 7); });
};
new ResizeObserver(zeigeSpur).observe($("spur"));
const flaeche = (n) => { const c = document.createElement("canvas"); c.width = c.height = n; return c.getContext("2d"); }, mitte = flaeche(72), klein = flaeche(24), schein = $("schein").getContext("2d"); let scheinN = 0; // weiches Licht hinter der Vorschau in den Farben des Edits
const baldPlan = () => { clearTimeout(planZ); planZ = setTimeout(neuPlan, 120); };

// ---------- Vorschau ----------
const motor = new Motor($("bild")), geber = new Bildgeber(960); geber.zaehl = 0;
const V = { an: false, t: 0, q: null, t0: 0, dreckig: true, els: [neuesVideo(), neuesVideo()], marke: ["", ""], sucht: false };
const formatGroesse = (k) => { const [a, b] = FORMATE[Z.format], f = k / Math.min(a, b); return [a * f, b * f].map((x) => Math.round(x / 2) * 2); };
V.els.forEach((v) => { v.className = "versteckt"; document.querySelector(".rahmen").append(v); });
const passe = () => { const [w, h] = formatGroesse(matchMedia("(pointer:coarse)").matches ? 480 : 640); motor.groesse(w, h); document.documentElement.style.setProperty("--av", w / h); document.querySelector(".buehne").classList.toggle("hoch", w / h < 0.8); V.dreckig = true; };
const schnittBei = (t) => Math.max(0, plan.schnitte.findLastIndex((s) => t >= s.ab));
const stelle = (k, voraus) => { const s = plan.schnitte[k]; if (!s || s.c.demo) return null; const e = k % 2, v = V.els[e], m = s.c.id + "|" + k + "|" + s.s.toFixed(3); if (V.marke[e] !== m) { V.marke[e] = m; if (v.dataset.c !== s.c.id) { v.dataset.c = s.c.id; v.src = s.c.url; v.load(); } v.pause(); v.currentTime = voraus ? s.s : s.s + Math.max(0, V.t - s.ab); } return v; };
const male = (t, k, v) => { const s = plan.schnitte[k], ct = Math.min(s.c.dauer - 0.04, s.s + Math.max(0, t - s.ab)); if (!s.c.demo && (!v || v.readyState < 2)) return geber.letzteAntwort; const q = geber.nimm(s.c, (c, w, h) => c.drawImage(v, 0, 0, w, h), k, s.c.demo ? ct : v.currentTime, V.an && geber.langsam && geber.zaehl++ % 2 === 1); return (geber.letzteAntwort = q); };
const zeichne = (t, q) => { if (!q) return; motor.zeichne(plan, stil(), t, q, Z.kraft); if (!V.an || scheinN++ % 4 === 0) { mitte.drawImage(motor.c, 0, 0, 72, 72); klein.drawImage(mitte.canvas, 0, 0, 24, 24); schein.globalAlpha = V.an ? 0.3 : 1; schein.drawImage(klein.canvas, 0, 0, 9, 9); } };
const schleife = () => {
  requestAnimationFrame(schleife); if (!plan || V.sperre) return;
  if (V.an) {
    V.t = ak.currentTime - V.t0; if (V.t >= P.dauer) { V.t = 0; spiele(true); return; } const k = schnittBei(V.t), s = plan.schnitte[k], v = stelle(k), a = performance.now();
    if (v) { if (v.paused) v.play().catch(() => {}); const soll = s.s + V.t - s.ab; if (Math.abs(v.currentTime - soll) > 0.16 && !v.seeking && soll < s.c.dauer - 0.1) v.currentTime = soll; } const n = plan.schnitte[k + 1]; if (n && n.ab - V.t < 0.9) stelle(k + 1, true); V.els[(k + 1) % 2].pause();
    zeichne(V.t, male(V.t, k, v)); const d = performance.now() - a; geber.mittel = (geber.mittel ?? 20) * 0.95 + d * 0.05; geber.langsam = geber.mittel > 24; $("lauf").value = V.t; zeigeZeit();
  } else if (V.dreckig && !V.sucht) { V.dreckig = false; standbild(); }
};
const standbild = async () => { V.sucht = true; try { const k = schnittBei(V.t), v = stelle(k), s = plan.schnitte[k]; if (v) { v.pause(); await spring(v, s.s + V.t - s.ab); } if (!V.an) zeichne(V.t, male(V.t, k, v)); } catch (e) { console.warn(e); } V.sucht = false; zeigeZeit(); };
const zeigeZeit = () => { if (!V.an && document.activeElement !== $("lauf")) $("lauf").value = V.t; $("zeit").textContent = zt(V.t); $("kopfstrich").style.transform = `translateX(${(V.t / (P.dauer || 1)) * $("spur").clientWidth}px)`; };
const stopp = () => { V.an = false; try { V.q?.stop(); } catch { /* schon aus */ } V.q = null; V.els.forEach((v) => v.pause()); $("spielform").setAttribute("d", "M5 2l13 8-13 8z"); $("spiel").setAttribute("aria-label", "Abspielen"); };
const klang = (ab) => { const q = ton().createBufferSource(); q.buffer = P.musik; q.connect(ak.destination); q.start(0.03 + ak.currentTime, ab); return q; };
const spiele = (neu) => { if (!plan) return; if (V.an && !neu) { stopp(); V.dreckig = true; return; } stopp(); ton().resume(); V.els.forEach((v) => v.src && v.play().catch(() => {})); if (V.t >= P.dauer - 0.05) V.t = 0; V.q = klang(P.start + V.t); V.t0 = ak.currentTime + 0.03 - V.t; V.an = true; $("spielform").setAttribute("d", "M3 2h5v16H3zM12 2h5v16h-5z"); $("spiel").setAttribute("aria-label", "Pause"); };
$("spiel").onclick = () => spiele(); $("bild").onclick = () => spiele(); $("lauf").oninput = (e) => { const lief = V.an; if (lief) stopp(); V.t = +e.target.value; V.dreckig = true; };
addEventListener("keydown", (e) => { if (e.code !== "Space" || /INPUT|TEXTAREA|BUTTON|SELECT|VIDEO/.test(e.target.tagName)) return; e.preventDefault(); if ($("tipp").hidden) spiele(); else tippe(); });

// ---------- Wahlknöpfe ----------
const wahl = (id, werte, key, nach) => { const el = $(id); el.innerHTML = werte.map(([v, n]) => `<button type="button" data-v="${v}">${n}</button>`).join(""); const zeig = () => el.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === Z[key])); el.onclick = (e) => { const b = e.target.closest("button"); if (!b || b.disabled) return; Z[key] = b.dataset.v; zeig(); nach?.(); }; zeig(); el.zeig = zeig; };
wahl("format", Object.keys(FORMATE).map((k) => [k, k]), "format", () => { passe(); zeigeStile(); pruefeQuali(); sichere(); });
wahl("laenge", [["15", "15 s"], ["30", "30 s"], ["60", "60 s"], ["ganz", "Ganz"]], "laenge", neuPlan);
wahl("schnitt", [["takt", "Im Takt schneiden"], ["durch", "Clip durchlaufen"]], "schnitt", () => { schnittSelbst = true; $("tempo").hidden = Z.schnitt !== "takt"; neuPlan(); });
wahl("tempo", [["ruhig", "Ruhig"], ["normal", "Normal"], ["schnell", "Schnell"]], "tempo", neuPlan);
wahl("sprache", [["", "Automatisch"], ["deu", "Deutsch"], ["tur", "Türkisch"], ["eng", "Englisch"]], "sprache", () => sichere());
wahl("quali", [["720", "HD"], ["1080", "Full HD"], ["2160", "4K"]], "quali", () => pruefeQuali());
wahl("fps", [["30", "30 Bilder/s"], ["60", "60 Bilder/s"]], "fps", () => pruefeQuali());
const reiter = (r) => { document.querySelectorAll("nav button").forEach((b) => b.setAttribute("aria-selected", b.dataset.r === r)); document.querySelectorAll("section").forEach((s) => (s.hidden = s.id !== "r-" + r)); $("r-" + r).scrollTop = 0; if (r === "stil") zeigeStile(); if (r === "fertig") pruefeQuali(); };
$("reiter").onclick = (e) => { const b = e.target.closest("button"); if (b) reiter(b.dataset.r); };

// ---------- Clips und Musik ----------
const zeigeClips = () => {
  const ul = $("clipliste"); ul.replaceChildren(...P.clips.map((c) => { const li = document.createElement("li"), k = document.createElement("canvas"), d = document.createElement("div"), b = document.createElement("b"), s = document.createElement("span"); k.width = 224; k.height = 300; b.textContent = c.demo ? "Beispielclip" : c.name; s.className = "klein"; s.textContent = c.demo ? "Nur zum Ansehen" : zt(c.dauer); d.append(b, s); li.append(k, d);
    const x = k.getContext("2d"), f = Math.max(224 / c.w, 300 / c.h); if (c.demo) { x.translate((224 - c.w * f) / 2, (300 - c.h * f) / 2); x.scale(f, f); c.male(x, 1); } else try { x.drawImage(c.v, c.rand[0] * c.vw, c.rand[1] * c.vh, c.w, c.h, (224 - c.w * f) / 2, (300 - c.h * f) / 2, c.w * f, c.h * f); } catch { /* noch kein Bild */ }
    if (!c.demo) { const w = document.createElement("button"); w.className = "weg"; w.textContent = "×"; w.setAttribute("aria-label", c.name + " entfernen"); w.onclick = () => entferne(c); li.append(w); } return li; }));
};
const zeigeMusik = () => { const s = $("musik"), o = (v, n) => { const e = document.createElement("option"); e.value = v; e.textContent = n; return e; }; s.replaceChildren(...P.clips.map((c) => (c.demo ? o("demo", "Beispieltakt") : o(c.id, "Sound aus " + c.name))), ...(P.musikDatei ? [o("eigen", P.musikDatei.name)] : [])); s.value = P.tonVon; $("taktinfo").textContent = P.ton ? `${Math.round(P.ton.bpm)} Schläge pro Minute, ${zt(P.musik.duration)} lang` : ""; };
const entferne = async (c) => { stopp(); P.clips = P.clips.filter((x) => x !== c); P.toene.delete(c.id); if (!P.clips.length) { P.clips = [probe]; beispiel = true; } if (P.tonVon === c.id) { P.musik = null; await nimmTon(P.musikDatei ? "eigen" : P.clips[0].id); } URL.revokeObjectURL(c.url); zeigeClips(); zeigeMusik(); neuPlan(); sichereDateien(); };
const nimmClips = async (dateien, ids = [], still = false) => {
  stopp(); let gut = 0; for (let i = 0; i < dateien.length; i++) { const f = dateien[i]; sage(`${f.name} wird geladen …`); try { const c = await ladeClip(f); sage(`${f.name} wird angesehen …`); await bewerte(c).catch((e) => console.warn(e)); if (ids[i]) c.id = ids[i]; P.clips = [...P.clips.filter((x) => !x.demo), c]; gut++; } catch (e) { console.warn(e); sage(`${f.name} kann dieses Gerät nicht abspielen.`, 7000); } } if (!gut) return;
  if (beispiel) { beispiel = false; if (!still && $("lyrics").value === BEISPIEL) { $("lyrics").value = ""; P.zeilen = []; zeigeZeilen(); } } ladePerson().then((ok) => { geber.letzt = null; V.dreckig = true; if (ok) { sage("Person wird jetzt freigestellt", 2500); thumbs.alt = ""; if (!$("r-stil").hidden) zeigeStile(); } });
  zeigeClips(); if (!still) { if (P.tonVon === "demo") await nimmTon(P.clips[0].id); if (!schnittSelbst) { Z.schnitt = P.clips.length === 1 && P.tonVon === P.clips[0].id ? "durch" : "takt"; $("schnitt").zeig(); $("tempo").hidden = Z.schnitt !== "takt"; } zeigeMusik(); neuPlan(); sichereDateien(); sage(""); vielleichtHoeren(); }
};
$("neu").onclick = () => $("datei").click(); $("datei").onchange = async (e) => { const L = [...e.target.files]; e.target.value = ""; if (L.length) await nimmClips(L); };
$("neumusik").onclick = () => $("musikdatei").click(); const eigeneMusik = async (f) => { stopp(); P.musikDatei = f; P.toene.delete("eigen"); if (await nimmTon("eigen")) { beispiel = false; if (!schnittSelbst) { Z.schnitt = "takt"; $("schnitt").zeig(); $("tempo").hidden = false; } } else P.musikDatei = null; zeigeMusik(); neuPlan(); sichereDateien(); vielleichtHoeren(); };
$("musikdatei").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) eigeneMusik(f); }; $("musik").onchange = async (e) => { stopp(); await nimmTon(e.target.value); neuPlan(); vielleichtHoeren(); };
$("start").oninput = (e) => { stopp(); Z.start = +e.target.value; $("startzeit").textContent = zt(Z.start); baldPlan(); };
addEventListener("dragover", (e) => e.preventDefault()); addEventListener("drop", (e) => { e.preventDefault(); const L = [...e.dataTransfer.files], v = L.filter((f) => f.type.startsWith("video")), a = L.find((f) => f.type.startsWith("audio")); (async () => { if (v.length) await nimmClips(v); if (a) await eigeneMusik(a); })(); });

// ---------- Stile: Vorschau mit dem eigenen Clip ----------
const thumbs = { alt: "", m: null, g: null, lauf: 0 };
$("stile").innerHTML = STILE.map((s) => `<button type="button" data-s="${s.id}"><canvas width="240" height="320"></canvas><b style="font:${KLEID[s.id][1].replace(/'/g, "&#39;")},sans-serif">${s.name}</b></button>`).join("");
$("stile").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; Z.stil = b.dataset.s; markiere(); neuPlan(); };
const markiere = () => { $("stile").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.s === Z.stil)); $("stilinfo").textContent = stil().kurz + "."; document.documentElement.style.setProperty("--akz", spurFarbe()); };
const zeigeStile = async () => {
  markiere(); const c = P.clips[0], key = [c.id, segStand.an, Z.format, P.zeilen[0]?.roh].join("|"); if ($("r-stil").hidden || key === thumbs.alt) return; thumbs.alt = key; const lauf = ++thumbs.lauf; thumbs.m ??= new Motor(document.createElement("canvas")); thumbs.g ??= new Bildgeber(640);
  const [a, b] = FORMATE[Z.format], f = 420 / Math.min(a, b), W = Math.round((a * f) / 2) * 2, H = Math.round((b * f) / 2) * 2, woerter = (P.zeilen[0]?.w ?? liesText("mein Herz schlägt")[0].w).slice(0, 5).map((w, i) => ({ w: w.w, g: w.g, t: i * 0.05, k: 0 })); if (!woerter.some((w) => w.g)) woerter[woerter.length - 1].g = true; thumbs.m.groesse(W, H); const t = c.demo ? 1.2 : c.gut.length ? c.gut.reduce((x, y) => (y[1] > x[1] ? y : x))[0] : Math.min(1, c.dauer / 3); if (!c.demo) await spring(c.v, t);
  for (const s of STILE) { if (lauf !== thumbs.lauf) return; const k = $("stile").querySelector(`[data-s=${s.id}] canvas`), q = thumbs.g.nimm(c, (x, w, h) => x.drawImage(c.v, 0, 0, w, h), "t" + lauf, t), sz = { i: 0, ab: 0, bis: 4, ein: "hart", typ: s.id === "signal" ? 0 : s.typen?.[0] ?? 0, pal: s.pal[0], W: s.modus === "wort" ? woerter.filter((w) => w.g).slice(-1).map((w) => ({ ...w, t: 0 })) : woerter }; thumbs.m.zeichne({ szenen: [sz], schnitte: [], bass: [], hats: [], stoesse: [], takt: 0.6, ph: 0, D: 9 }, s, 1.2, q, 0); k.width = W; k.height = H; k.getContext("2d").drawImage(thumbs.m.c, 0, 0); await new Promise((r) => setTimeout(r)); }
};
$("kraft").oninput = (e) => { Z.kraft = +e.target.value; $("kraftwert").textContent = Math.round(Z.kraft * 100) + " %"; V.dreckig = true; sichere(); }; $("kraftwert").textContent = "100 %";
$("dinge").onchange = (e) => { Z.dinge = e.target.checked; neuPlan(); }; $("textan").onchange = (e) => { Z.textan = e.target.checked; neuPlan(); };

// ---------- Text ----------
const zeigeZeilen = () => {
  $("zeilen").replaceChildren(...P.zeilen.map((z, i) => { const li = document.createElement("li"), k = document.createElement("div"), w = document.createElement("div"), kn = (t, l, f, cl = "") => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.setAttribute("aria-label", l); b.className = cl; b.onclick = f; return b; }; k.className = "kopf"; w.className = "woerter";
    const ruck = (d) => () => { z.t = Math.max(0, z.t + d); z.fest = true; neuPlan(); }, inf = document.createElement("i");
    const woerter = () => w.replaceChildren(...z.w.map((x) => { const b = kn(x.w, x.w + " betonen" + (x.uns ? ", unsicher gehört" : ""), () => { x.g = !x.g; b.setAttribute("aria-pressed", x.g); neuPlan(); }, x.uns ? "uns" : ""); b.setAttribute("aria-pressed", x.g); return b; }));
    const schreib = () => { const e = document.createElement("input"); e.type = "text"; e.value = z.roh; e.setAttribute("aria-label", "Zeile ändern"); let zu = false; const fertig = (nimm) => { if (zu) return; zu = true; const t = e.value.trim(); if (nimm && t !== z.roh) { if (t) aendere(z, t); else P.zeilen = P.zeilen.filter((q) => q !== z); textFeld(); if (!t) { zeigeZeilen(); neuPlan(); return; } neuPlan(); } woerter(); }; e.onblur = () => fertig(true); e.onkeydown = (v) => { if (v.key === "Enter") fertig(true); if (v.key === "Escape") fertig(false); }; w.replaceChildren(e); e.focus(); };
    k.append(kn("", "Zu dieser Zeile springen", () => { stopp(); V.t = klemm(z.t - P.start, 0, P.dauer); V.dreckig = true; }, "zt"), kn("−", "Früher", ruck(-0.1)), kn("+", "Später", ruck(0.1)), inf, kn("Ändern", "Zeile ändern", schreib)); k.lastChild.style.padding = "0 8px";
    woerter(); li.append(k, w); li.dataset.i = i; return li; })); $("zeilenfeld").hidden = !P.zeilen.length; zeigeZeiten();
};
const textFeld = () => { $("lyrics").value = P.zeilen.map((z) => z.roh).join("\n"); };
const zeigeZeiten = () => { [...$("zeilen").children].forEach((li, i) => { const z = P.zeilen[i]; if (!z) return; li.querySelector(".zt").textContent = ztf(z.t); const aus = z.t < P.start - 0.05 || z.t > P.start + P.dauer; li.classList.toggle("aus", aus); li.querySelector("i").textContent = aus ? "nicht im Ausschnitt" : z.fest ? "" : "geschätzt"; }); };
const nimmText = () => { P.gehoert = false; P.zeilen = liesText($("lyrics").value, P.zeilen); zeigeZeilen(); neuPlan(); }; let textZ = 0; $("lyrics").oninput = () => { clearTimeout(textZ); textZ = setTimeout(nimmText, 350); };

// ---------- Text heraushören ----------
const ohr = { laeuft: false, alt: null, danach: false };
const zeigOhr = (t, info) => { $("welle").hidden = !ohr.laeuft; $("hoeren").hidden = $("sprache").hidden = ohr.laeuft; $("ohrtitel").textContent = t; $("ohrinfo").textContent = info; $("altertext").hidden = ohr.laeuft || !ohr.alt; $("hoeren").classList.toggle("zwei", !!P.gehoert); $("autofeld").hidden = $("schluesselweg").hidden = !schluessel.hol(); };
const lausche = async () => {
  if (ohr.laeuft) return; if (!P.musik || P.tonVon === "demo") { sage("Wähl zuerst dein Video oder deine Musik.", 4000); reiter("clips"); return; } if (!schluessel.hol()) { blattAuf(); return; }
  const buf = P.musik; ohr.laeuft = true; $("ohrfehler").hidden = true; zeigOhr("Ich höre mir das Lied an", "Das dauert einen Moment. Du kannst solange einen Stil aussuchen."); sage("Songtext wird herausgehört …"); let fehler = null, L = null;
  try { L = await hoere(buf, Z.sprache); } catch (e) { fehler = e; console.warn(e); } ohr.laeuft = false; sage(""); if (buf !== P.musik) { zeigOhr("Neues Lied gewählt", "Tippe auf Text heraushören, dann höre ich mir das neue Lied an."); return; }
  if (fehler) { zeigOhr("Das hat nicht geklappt", "Dein bisheriger Text ist noch da."); $("ohrfehler").textContent = fehler.message; $("ohrfehler").hidden = false; sage("Songtext konnte nicht herausgehört werden", 5000); if (fehler.neuerSchluessel) $("schluesselweg").hidden = false; return; }
  if (!L.length) { zeigOhr("Kein Gesang gefunden", "In diesem Lied habe ich keine Wörter gehört. Probier eine feste Sprache oder füg den Text unten ein."); return; }
  if (P.zeilen.length && !P.gehoert) ohr.alt = { zeilen: P.zeilen, text: $("lyrics").value }; P.zeilen = L; P.gehoert = true; textFeld(); zeigeZeilen(); thumbs.alt = ""; neuPlan(); const uns = L.flatMap((z) => z.w).filter((w) => w.uns).length, n = L.filter((z) => z.t >= P.start && z.t < P.start + P.dauer).length;
  $("hoeren").textContent = "Nochmal heraushören"; zeigOhr(`${L.length} Zeilen gefunden`, `${n} davon sind in deinem Ausschnitt. ` + (uns ? "Unterstrichene Wörter hab ich nicht sicher verstanden, schau sie kurz an." : "Hör kurz rein, ob alles stimmt.")); sage("Songtext ist drin", 3000);
};
const vielleichtHoeren = () => { if (P.tonVon === "demo") return; if (P.gehoert) { P.gehoert = false; P.zeilen = []; textFeld(); zeigeZeilen(); neuPlan(); } $("hoeren").textContent = "Text heraushören"; if (!ohr.laeuft) zeigOhr("Text aus dem Lied heraushören", "Die App hört sich das Lied an, schreibt den Text auf und setzt jedes Wort auf seine Zeit."); if (Z.auto && schluessel.hol() && !P.zeilen.length) lausche(); };
const blattAuf = () => { $("blatt").hidden = false; $("schluessel").value = ""; $("schluessel").focus(); }, blattZu = () => { $("blatt").hidden = true; };
$("hoeren").onclick = lausche; $("schluesselweg").onclick = blattAuf; $("blattzu").onclick = blattZu; $("blatt").onclick = (e) => { if (e.target === $("blatt")) blattZu(); }; $("blatt").onkeydown = (e) => { if (e.key === "Escape") blattZu(); };
$("schluesselform").onsubmit = (e) => { e.preventDefault(); const k = $("schluessel").value.trim(); if (!/^[\x21-\x7e]{20,}$/.test(k)) { $("schluessel").focus(); $("schluessel").placeholder = "Der Schlüssel beginnt mit sk_"; $("schluessel").value = ""; return; } schluessel.setz(k); $("schluessel").value = ""; blattZu(); lausche(); };
$("altertext").onclick = () => { const a = ohr.alt; if (!a) return; P.zeilen = a.zeilen; P.gehoert = false; ohr.alt = null; $("lyrics").value = a.text; zeigeZeilen(); neuPlan(); zeigOhr("Vorheriger Text ist zurück", "Du kannst das Lied jederzeit nochmal anhören lassen."); };
$("auto").onchange = (e) => { Z.auto = e.target.checked; sichere(); };

// ---------- Mittippen ----------
const tp = { i: 0, q: null, t0: 0, alt: [] };
const tippZeig = () => { const z = P.zeilen; $("tippjetzt").textContent = z[tp.i]?.roh ?? "Alle Zeilen sind getippt"; $("tippdann").textContent = z[tp.i + 1]?.roh ?? ""; $("tippinfo").textContent = tp.i < z.length ? `Zeile ${tp.i + 1} von ${z.length}. Tippe genau dann, wenn sie anfängt.` : "Drück auf Fertig."; };
const tippe = () => { const t = ak.currentTime - tp.t0; if (tp.i >= P.zeilen.length || t < 0) return; const z = P.zeilen[tp.i]; z.t = Math.max(0, t - 0.06 - (ak.outputLatency || 0)); z.fest = true; tp.i++; tippZeig(); };
const tippEnde = () => { try { tp.q?.stop(); } catch { /* schon aus */ } tp.q = null; $("tipp").hidden = true; V.sperre = false; neuPlan(); };
const tippAb = (ab) => { try { tp.q?.stop(); } catch { /* schon aus */ } ton().resume(); tp.q = klang(ab); tp.t0 = ak.currentTime + 0.03 - ab; };
$("mittippen").onclick = () => { clearTimeout(textZ); if ($("lyrics").value.trim() && !P.zeilen.length) nimmText(); if (!P.zeilen.length) { sage("Füg zuerst den Songtext ein.", 4000); $("lyrics").focus(); return; } stopp(); V.sperre = true; P.zeilen.forEach((z) => (z.fest = false)); tp.i = 0; $("tipp").hidden = false; tippZeig(); tippAb(Z.start); };
$("tipptaste").onpointerdown = (e) => { e.preventDefault(); tippe(); }; $("tippende").onclick = tippEnde; $("tippzurueck").onclick = () => { tp.i = Math.max(0, tp.i - 1); const z = P.zeilen[tp.i]; if (z) z.fest = false; tippZeig(); tippAb(Math.max(Z.start, (P.zeilen[tp.i - 1]?.t ?? Z.start) - 0.5)); };

// ---------- Fertig ----------
const zielGroesse = () => formatGroesse(+Z.quali);
const pruefeQuali = async () => { const [w, h] = zielGroesse(), i = $("qualiinfo"); i.textContent = `${w} × ${h} Bildpunkte, ${Z.fps} Bilder pro Sekunde`; sichere(); let ok = false; try { ok = await kann(w, h, +Z.fps); } catch (e) { console.warn(e); } $("los").disabled = !ok || !!laufend; if (!ok) i.textContent = typeof VideoEncoder === "undefined" ? "Dieser Browser kann keine Videos rechnen. Nimm ein aktuelles Chrome, Edge oder Safari." : "Diese Qualität schafft das Gerät nicht. Nimm eine kleinere."; };
let laufend = null, ergebnis = null; const dauer = (s) => (s < 60 ? `noch etwa ${Math.max(1, Math.round(s / 5) * 5)} Sekunden` : `noch etwa ${Math.round(s / 60)} ${Math.round(s / 60) === 1 ? "Minute" : "Minuten"}`);
$("los").onclick = async () => {
  if (laufend) return; stopp(); V.sperre = true; laufend = { ab: false }; $("los").disabled = true; $("fehler").hidden = true; $("ergebnis").hidden = true; $("lauft").hidden = false; $("balken").style.width = "0"; $("laufttext").textContent = "Wird vorbereitet"; const [W, H] = zielGroesse(), a = performance.now();
  try {
    if (!P.clips[0].demo) await ladePerson(); neuPlan(); clearTimeout(planZ); await Promise.all(plan.szenen.flatMap((s) => s.W).filter((w) => w.d).map((w) => ladeDing(w.d).fertig));
    const r = await rechne({ p: { ...P }, plan, stil: stil(), W, H, fps: +Z.fps, kraft: Z.kraft, stopp: laufend, fort: (k, rest) => { $("balken").style.width = k * 100 + "%"; $("laufttext").textContent = `${Math.round(k * 100)} % fertig${rest ? ", " + dauer(rest) : ""}`; } });
    if (ergebnis) URL.revokeObjectURL(ergebnis.url); ergebnis = { ...r, url: URL.createObjectURL(r.blob), name: `edit-${Z.stil}-${Z.format.replace(":", "x")}.mp4` }; $("fertigvideo").src = ergebnis.url; $("ergebnis").hidden = false; $("ergebnisinfo").textContent = `${(r.blob.size / 1e6).toFixed(0)} MB, gerechnet in ${zt((performance.now() - a) / 1000)} Minuten`; $("ergebnis").scrollIntoView({ block: "nearest" });
  } catch (e) { if (e.message !== "stopp") { console.error(e); $("fehler").textContent = "Das Video konnte nicht fertig gerechnet werden. Versuch es mit HD oder einer kürzeren Länge. (" + (e.message || e) + ")"; $("fehler").hidden = false; } }
  laufend = null; V.sperre = false; V.dreckig = true; $("lauft").hidden = true; $("los").disabled = false;
};
$("stopp").onclick = () => { if (laufend) laufend.ab = true; $("laufttext").textContent = "Wird abgebrochen"; };
$("sichern").onclick = async () => {
  if (!ergebnis) return; const i = $("ergebnisinfo"); let d = null;
  if (window.claude?.use) d = await window.claude.use("downloads");
  else { const f = new File([ergebnis.blob], ergebnis.name, { type: "video/mp4" }); if (matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); i.textContent = "Fertig. Gespeichert ist es, wenn du „Video sichern“ gewählt hast."; } catch (e) { i.textContent = e.name === "AbortError" ? "Nicht gespeichert. Tippe nochmal auf Video speichern." : "Teilen ging nicht. Halte den Finger auf das Video und wähle Sichern."; } return; } const a = document.createElement("a"); a.href = ergebnis.url; a.download = ergebnis.name; document.body.append(a); a.click(); a.remove(); return; }
  if (!d) { i.textContent = "Speichern geht in dieser Ansicht nicht. Öffne die App im Browser auf claude.ai."; return; } try { await d.save({ filename: ergebnis.name, data: ergebnis.blob }); i.textContent = "Gespeichert."; } catch (e) { i.textContent = { declined: "Nicht gespeichert. Du kannst es nochmal versuchen.", too_large: "Die Datei ist für dieses Gerät zu groß. Rechne sie in HD oder kürzer.", host_unavailable: "Diese App kann nichts speichern. Öffne das Studio im Browser auf claude.ai." }[e.code] ?? "Speichern hat nicht geklappt. Versuch es gleich nochmal."; }
};

// ---------- Als App auf den Home-Bildschirm ----------
if (!window.claude && location.protocol.startsWith("http")) {
  navigator.serviceWorker?.register("sw.js").catch(() => {}); let frage = null, zu = false; try { zu = localStorage.getItem("studio-holen") === "zu"; } catch { /* gesperrt */ }
  const istApp = navigator.standalone || matchMedia("(display-mode: standalone)").matches, iphone = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1); $("holnein").onclick = () => { $("holen").hidden = true; try { localStorage.setItem("studio-holen", "zu"); } catch { /* gesperrt */ } };
  if (!istApp && !zu && iphone) { $("holtext").textContent = "Als App: unten auf Teilen tippen, dann „Zum Home-Bildschirm“."; $("holen").hidden = false; }
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); frage = e; if (zu) return; $("holtext").textContent = "Edit-Studio als App installieren?"; $("holja").hidden = false; $("holen").hidden = false; }); $("holja").onclick = async () => { $("holen").hidden = true; await frage?.prompt(); };
}

// ---------- Start ----------
window.studio = { Z, P, V, motor, plan: () => plan, neuPlan, nimmClips, eigeneMusik, get ergebnis() { return ergebnis; }, segStand };
(async () => {
  reiter("clips"); passe(); markiere(); $("lyrics").value = BEISPIEL; P.zeilen = liesText(BEISPIEL); zeigeClips();
  const schriften = Promise.all(["400 90px Anton", "400 90px 'Archivo Black'", "italic 500 90px 'Bodoni Moda'", "400 90px 'Great Vibes'", "700 90px 'Inter Tight'", "800 90px 'Inter Tight'", "700 90px Oxanium"].map((f) => document.fonts.load(f, "Aßüşğ").catch(() => {}))); await Promise.race([schriften, new Promise((r) => setTimeout(r, 2500))]); schriften.then(() => { schriftenNeu(); if (plan) neuPlan(); });
  const d = await hole("dateien"), s = await hole("stand"); if (s) { Object.assign(Z, s.Z); for (const i of ["format", "laenge", "schnitt", "tempo", "quali", "fps"]) $(i).zeig(); $("kraft").value = Z.kraft; $("kraftwert").textContent = Math.round(Z.kraft * 100) + " %"; $("dinge").checked = Z.dinge; $("textan").checked = Z.textan; $("auto").checked = Z.auto; $("sprache").zeig(); markiere(); passe(); }
  if (d && (d.clips?.length || d.musik)) { const von = Z.tonVon; schnittSelbst = true; if (s) { $("lyrics").value = s.text; P.zeilen = s.zeilen ?? []; P.gehoert = s.gehoert; } if (d.clips.length) await nimmClips(d.clips.map((c) => c.file), d.clips.map((c) => c.id), true); P.musikDatei = d.musik; await nimmTon(von); beispiel = false; } else await nimmTon("demo");
  $("tempo").hidden = Z.schnitt !== "takt"; zeigeZeilen(); zeigeMusik(); zeigOhr($("ohrtitel").textContent, $("ohrinfo").textContent); neuPlan(); V.t = Math.min(4.6, P.dauer / 3); V.dreckig = true; schleife(); if (beispiel) sage("Beispiel. Wähl dein eigenes Video.", 6000); else sage("");
})().catch((e) => { console.error(e); sage("Die App konnte nicht starten: " + (e.message || e)); });
