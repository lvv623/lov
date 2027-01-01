{
const $ = id => document.getElementById(id);
const hole = (k, s) => { try { return JSON.parse(localStorage.getItem('cockpit-' + k)) ?? s; } catch { return s; } };
const merke = (k, v) => { try { localStorage.setItem('cockpit-' + k, JSON.stringify(v)); } catch {} };
const text = (id, t) => { if ($(id).textContent !== String(t)) $(id).textContent = t; };
const komma = (x, n = 1) => x.toFixed(n).replace('.', ',');
const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
const neu = (art, t, klasse) => { const e = document.createElement(art); if (t != null) e.textContent = t; if (klasse) e.className = klasse; return e; };

/* ---------- Einstellungen ---------- */
const opt = { ton: true, toleranz: 3, vorwarnung: true, design: 'm', eigen: '#00e5a8', intro: true, parken: true, modus: 'auto', wetter: true, max: 260, gewicht: 1600, ...hole('opt', {}) };
const OPTIONEN = [
  ['ton', 'Warnton', 'Piept, wenn du zu schnell bist'],
  ['toleranz', 'Alarm ab', 'So weit über dem Limit', { 0: 'sofort', 3: '+3 km/h', 5: '+5 km/h', 10: '+10 km/h' }],
  ['vorwarnung', 'Leuchtleiste', 'Füllt sich kurz vor dem Limit'],
  ['modus', 'Tag und Nacht', 'Automatisch nach Sonnenstand', { auto: 'Automatisch', tag: 'Tag', nacht: 'Nacht' }],
  ['wetter', 'Wetterwarnung', 'Glätte, Sturm, Gewitter, Nebel'],
  ['parken', 'Parkregel erkennen', 'Fragt nach 2 Minuten Stillstand'],
  ['intro', 'Startanimation', 'Mit Motorsound beim Start'],
  ['max', 'Tacho bis', null, { 180: '180 km/h', 260: '260 km/h', 330: '330 km/h' }],
  ['gewicht', 'Gewicht mit Insassen', 'Für die geschätzte Leistung', Object.fromEntries([1000, 1200, 1400, 1600, 1800, 2000, 2300].map(k => [k, k + ' kg']))],
];
let limitWahl = hole('limit', 50);                    // Zahl, 0 = aus, 'auto'
let autoLimit = null;                                 // null = unbekannt, 0 = frei
const limit = () => limitWahl === 'auto' ? autoLimit : limitWahl;

/* ---------- Instrumente ---------- */
const grad = (v, a, b) => -135 + 270 * (klemme(v, a, b) - a) / (b - a);
const punkt = (w, r) => [r * Math.sin(w * Math.PI / 180), -r * Math.cos(w * Math.PI / 180)];
const bogen = (w1, w2, r) => { const [x, y] = punkt(w1, r), [u, v] = punkt(w2, r); return `M${x} ${y}A${r} ${r} 0 ${w2 - w1 > 180 ? 1 : 0} 1 ${u} ${v}`; };
function instrument(n, max, fein, grob, g, einheit, titel) {
  let s = '';
  for (let v = 0; v <= max; v += fein) {
    const w = grad(v, 0, max), lang = v % grob === 0;
    s += `<path class="strich" d="M0 -90V${lang ? -80 : -85}" stroke-width="${lang ? 2.2 : .8}" transform="rotate(${w})"/>`;
    if (lang) { const [x, y] = punkt(w, 69); s += `<text class="n" x="${x}" y="${y + g * .35}" font-size="${g}">${v}</text>`; }
  }
  $('u' + n).innerHTML = `<div class="rund"><div class="ring"></div><svg viewBox="-101 -101 202 202" role="img" aria-label="${titel}"><defs>
    <linearGradient id="c${n}" x2="0" y2="1"><stop stop-color="#e9ecef"/><stop offset=".4" stop-color="#4b5057"/><stop offset=".62" stop-color="#26292e"/><stop offset="1" stop-color="#9aa0a8"/></linearGradient>
    <radialGradient id="f${n}"><stop offset=".3" stop-color="#17191d"/><stop offset="1" stop-color="#060708"/></radialGradient>
    <linearGradient id="n${n}" x2="0" y2="1"><stop stop-color="#ff2a1f"/><stop offset=".62" stop-color="#ff2a1f"/><stop offset=".7" stop-color="#ff2a1f" stop-opacity="0"/></linearGradient></defs>
    <circle r="98" fill="url(#f${n})" stroke="url(#c${n})" stroke-width="3"/>
    <path id="b${n}" fill="none" stroke="#ee2737" stroke-width="4"/>${s}
    <g id="n_${n}" transform="rotate(-135)"><path d="M-3.200 0L-1 -90H1L3.200 0z" fill="url(#n${n})"/></g>
    <circle r="43" fill="#0a0b0d" stroke="#2b2f35"/>
    <text class="d" id="z${n}" y="13" font-size="42">0</text><text class="k" y="27">${einheit}</text>
    <g transform="translate(-10 -35) skewX(-18)"><path fill="var(--hell)" d="M0 0h7v4H0z"/><path fill="var(--blau)" d="M7 0h7v4H7z"/><path fill="var(--rot)" d="M14 0h7v4h-7z"/></g></svg></div>`;
}
function baueInstrumente() {
  instrument(1, opt.max, opt.max === 180 ? 5 : 10, opt.max === 330 ? 30 : 20, 10, 'km/h', 'Tacho');
  instrument(2, 400, 10, 50, 10, 'PS, geschätzt', 'Leistung');
}
$('gfeld').innerHTML = `<svg viewBox="-150 -104 300 208" role="img" aria-label="G-Kräfte"><g fill="none" stroke="var(--rahmen)"><circle r="96"/><circle r="64"/><circle r="32"/><path d="M-96 0H96M0 -96V96"/></g>
  <g font-size="10" style="--ziffer:var(--zart)"><text x="122" y="4">Kurve</text><text x="-122" y="4">Kurve</text><text x="52" y="-90">Gas</text><text x="58" y="98">Bremse</text><text x="39" y="-4">0,3</text><text x="71" y="-4">0,6</text></g>
  <polyline id="gspur" fill="none" stroke="var(--hell)" stroke-width="3" stroke-linejoin="round" opacity=".55"/><circle id="gball" r="9" fill="#ee2737" stroke="#fff" stroke-width="2.500"/></svg>`;
$('led').innerHTML = Array.from({ length: 15 }, (_, i) => `<i style="--i:${i};--c:var(--${i < 5 ? 'hell' : i < 10 ? 'blau' : 'rot'})"></i>`).join('');
const leds = [...$('led').children];

/* ---------- Zustand ---------- */
const leer = () => ({ weg: 0, zeit: 0, max: 0, start: 0, bremse: 0, gas: 0, kurve: 0, zuviel: 0 });
let fahrt = { ...leer(), ...hole('fahrt', {}) };
const m = { v: 0, laengs: 0, quer: 0, ps: 0, la: null, lo: null, kurs: null, hoehe: null, genau: null };   // letzter Messwert
const a = { v: 0, laengs: 0, quer: 0, ps: 0 };                                               // gleitende Anzeige
let spitze = { gas: 0, bremse: 0, quer: 0, ps: 0 };
let demoStart = 0, letzte = null, zuletzt = 0, laeuft = false, demo = false, alarm = false, schwenk = 0;
const verlauf = [], gspur = [], spur = hole('spur', []);
let spurZeit = 0;

/* ---------- Ton ---------- */
let audio = null, naechster = 0;
function piep(hz, wann = 0, dauer = .11) {
  if (!opt.ton || audio?.state !== 'running') return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + wann;
  o.type = 'square'; o.frequency.value = hz;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .008);
  g.gain.setValueAtTime(.3, t + dauer - .02); g.gain.linearRampToValueAtTime(0, t + dauer);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dauer);
}

/* ---------- Messwerte ---------- */
const R = Math.PI / 180;
const versatz = (la1, lo1, la2, lo2) => [(lo2 - lo1) * R * Math.cos(la1 * R) * 6371000, (la2 - la1) * R * 6371000];
const winkel = d => ((d + 540) % 360) - 180;

function messwert(kmh, t, ort = {}) {
  if (kmh < 2) kmh = 0;
  if (!demo) { if (kmh > 8) alteFahrt(); if (kmh) fahrt.ende = Date.now(); }
  const dt = letzte ? (t - letzte.t) / 1000 : 0, ms = kmh / 3.6;
  if (dt > 0 && dt < 5) {
    const b = (kmh - letzte.v) / 3.6 / dt;
    m.laengs = klemme(.4 * m.laengs + .6 * b / 9.81, -1.5, 1.5);
    const dreh = ort.kurs != null && letzte.kurs != null && kmh > 15 ? winkel(ort.kurs - letzte.kurs) * R / dt : 0;
    m.quer = klemme(.4 * m.quer + .6 * ms * dreh / 9.81, -1.5, 1.5);
    // Kraft = Masse x Beschleunigung + Luftwiderstand + Rollwiderstand
    m.ps = kmh > 5 && b > -.3 ? Math.max(0, (opt.gewicht * m.laengs * 9.81 + .36 * ms * ms + .012 * opt.gewicht * 9.81) * ms / 735.5) : 0;
    fahrt.weg += (kmh + letzte.v) / 2 / 3600 * dt;
    if (kmh) fahrt.zeit += dt;
    if (kmh && !fahrt.start) fahrt.start = Date.now();
    spitze.gas = Math.max(spitze.gas, m.laengs); spitze.bremse = Math.max(spitze.bremse, -m.laengs);
    spitze.quer = Math.max(spitze.quer, Math.abs(m.quer)); spitze.ps = Math.max(spitze.ps, m.ps);
    fahrstil(dt, kmh);
    sprint(letzte.v, kmh, letzte.t, t);
  }
  fahrt.max = Math.max(fahrt.max, kmh);
  m.v = kmh;
  if (ort.la != null) { m.la = ort.la; m.lo = ort.lo; }
  if (ort.hoehe != null) m.hoehe = ort.hoehe;
  if (ort.genau != null) m.genau = ort.genau;
  if (ort.kurs != null && kmh > 5) m.kurs = ort.kurs;
  letzte = { t, v: kmh, kurs: ort.kurs ?? null };
  zuletzt = performance.now();
  verlauf.push([zuletzt, kmh]); while (zuletzt - verlauf[0][0] > 120000) verlauf.shift();
  gspur.push([m.quer, m.laengs]); if (gspur.length > 14) gspur.shift();
  karteNeu(); holeLimit(); zeigeBlitzer();
}
let fix = null;
function position(p) {
  const { latitude: la, longitude: lo, accuracy, speed, heading, altitude } = p.coords, t = p.timestamp;
  if (accuracy > 60) return;
  const ok = x => x != null && x >= 0 && !Number.isNaN(x);
  let v = ok(speed) ? speed : null, kurs = ok(heading) ? heading : null;
  if (v == null || kurs == null) {                    // Gerät liefert nichts: aus zwei Orten rechnen
    const dt = fix ? (t - fix.t) / 1000 : 0;
    if (fix && dt < .8 && v == null) return;
    if (fix && dt > 0) {
      const [x, y] = versatz(fix.la, fix.lo, la, lo), weg = Math.hypot(x, y);
      if (v == null) { v = weg < accuracy * .15 ? 0 : weg / dt; if (v > 90) { fix = { la, lo, t }; return; } }
      if (kurs == null && weg > 4) kurs = (Math.atan2(x, y) / R + 360) % 360;
    }
  }
  fix = { la, lo, t };
  messwert((v ?? 0) * 3.6, t, { la, lo, kurs, hoehe: altitude, genau: accuracy });
}

/* ---------- Fahrstil-Note ---------- */
const hart = { bremse: false, gas: false, kurve: false };
function fahrstil(dt, kmh) {                          // zählt jedes harte Manöver einmal
  const jetzt = { bremse: -m.laengs, gas: m.laengs, kurve: Math.abs(m.quer) }, ab = { bremse: .32, gas: .28, kurve: .38 };
  for (const k in hart) {
    if (!hart[k] && jetzt[k] > ab[k]) { hart[k] = true; fahrt[k]++; } else if (jetzt[k] < ab[k] * .6) hart[k] = false;
  }
  const l = limit();
  if (l && kmh > l + Math.max(3, opt.toleranz)) fahrt.zuviel += dt;
}
function note(f) {                                    // Schulnote 1,0 bis 6,0, erst ab 1 km
  if (!(f.weg >= 1) || f.bremse == null) return null;
  const abzug = (f.bremse * 6 + f.gas * 5 + f.kurve * 5) * 10 / Math.max(5, f.weg) + 60 * f.zuviel / Math.max(60, f.zeit);
  return klemme(1 + abzug / 20, 1, 6);
}
const notenwort = n => n < 1.5 ? 'Sehr gut, butterweich' : n < 2.5 ? 'Gut, schön ruhig' : n < 3.5 ? 'Befriedigend' : n < 4.5 ? 'Ausreichend, fahr ruhiger' : 'Fahr vorausschauender';

/* ---------- Sprint und Bremsweg ---------- */
const MODI = { '0–50': [0, 50], '0–100': [0, 100], '100–0': [100, 0] };
let modus = hole('modus', '0–100'), lauf = null, bestwerte = hole('best', {}), ergebnis = null;
function sprint(v0, v1, t0, t1) {
  const [von, bis] = MODI[modus], quer = z => t0 + (t1 - t0) * (z - v0) / (v1 - v0);
  if (!lauf) {
    if (bis > von ? v0 < 2 && v1 >= 2 : v0 >= von && v1 < von) { lauf = { t: bis > von ? t0 : quer(von), weg: 0 }; ergebnis = null; }
    else return;
  }
  lauf.weg += (v0 + v1) / 7.2 * (t1 - t0) / 1000; lauf.jetzt = (t1 - lauf.t) / 1000;
  if (bis > von ? v1 >= bis : v1 < 2) {
    const s = ((bis > von ? quer(bis) : t1) - lauf.t) / 1000;
    ergebnis = { s, weg: lauf.weg }; lauf = null;
    if (!demo && !(bestwerte[modus] <= s)) { bestwerte[modus] = s; merke('best', bestwerte); }
  } else if (bis > von ? v1 < v0 - 3 || v1 < 2 : v1 > v0 + 3) lauf = null;      // abgebrochen
}
function zeigeModi() {
  $('modus').replaceChildren(...Object.keys(MODI).map(k => {
    const b = neu('button', k); b.setAttribute('aria-pressed', k === modus);
    b.onclick = () => { modus = k; merke('modus', k); lauf = ergebnis = null; zeigeModi(); };
    return b;
  }));
}

/* ---------- OpenStreetMap ---------- */
async function overpass(frage) {
  const s = new AbortController(), uhr = setTimeout(() => s.abort(), 20000);
  try {
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: '[out:json][timeout:18];' + frage }), signal: s.signal });
    if (!r.ok) throw Error(r.status);
    return (await r.json()).elements ?? [];
  } finally { clearTimeout(uhr); }
}
function lies(tags) {                                 // Zahl, 0 = unbegrenzt, null = unbekannt
  const w = tags?.maxspeed;
  if (w === 'none') return 0;
  if (w === 'walk' || tags?.highway === 'living_street') return 7;
  if (/urban$/.test(w)) return 50;
  if (/rural$/.test(w)) return 100;
  const z = parseInt(w, 10);
  return z > 0 ? /mph/.test(w) ? Math.round(z * 1.609) : z : null;
}
let strassen = [], netz = null, netzZeit = -Infinity, netzLaeuft = false, treffer = 0;
async function holeLimit() {
  if (limitWahl !== 'auto' || demo || m.la == null) return;
  const fern = netz ? Math.hypot(...versatz(netz[0], netz[1], m.la, m.lo)) : Infinity;
  if (fern > 600 && !netzLaeuft && performance.now() - netzZeit > 15000) {
    netzLaeuft = true; netzZeit = performance.now();
    const hier = [m.la, m.lo];
    overpass(`way[highway][maxspeed](around:1100,${hier[0].toFixed(5)},${hier[1].toFixed(5)});out tags geom;`)
      .then(e => { strassen = e.filter(w => w.geometry && lies(w.tags) != null); netz = hier; holeLimit(); })
      .catch(() => {}).finally(() => { netzLaeuft = false; });
  }
  let best = null, wert = 22;                         // höchstens 22 m neben der Straße
  for (const w of strassen) for (let i = 1; i < w.geometry.length; i++) {
    const [x1, y1] = versatz(m.la, m.lo, w.geometry[i - 1].lat, w.geometry[i - 1].lon), [x2, y2] = versatz(m.la, m.lo, w.geometry[i].lat, w.geometry[i].lon);
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
    if (!l) continue;
    const t = klemme(-(x1 * dx + y1 * dy) / l, 0, 1);
    let d = Math.hypot(x1 + t * dx, y1 + t * dy);
    if (m.kurs != null) { const u = Math.abs(winkel(Math.atan2(dx, dy) / R - m.kurs)); d += Math.min(u, 180 - u) * .4; }   // Querstraßen abwerten
    if (d < wert) { wert = d; best = w; }
  }
  if (best) treffer = performance.now();
  if (best || performance.now() - treffer > 6000) setzeAuto(best ? lies(best.tags) : null);   // kurze Lücken überbrücken
}
function setzeAuto(l) { if (l !== autoLimit) { autoLimit = l; zeigeLimit(); } }

/* ---------- Karte ---------- */
let karte = null, ich, linie, blitzEbene, folgen = true, blitzer = null, kacheln = 0, kachelFehler = 0;
const steht = () => m.v < 5;
function baueKarte() {
  if (karte || !self.L) return;
  karte = L.map('land', { zoomControl: false, attributionControl: true }).setView([m.la ?? 51.2, m.lo ?? 10.4], m.la != null ? 15 : 6);
  karte.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende' })
    .on('tileload', () => { kacheln++; }).on('tileerror', () => { kachelFehler++; }).addTo(karte);
  linie = L.polyline(spur, { color: design(opt.design)[1], weight: 6 }).addTo(karte);
  ich = L.marker([0, 0], { icon: L.divIcon({ className: 'ich', iconSize: [40, 40], html: '<svg width="40" height="40" viewBox="-20 -20 40 40"><path d="M0 -18L13 15L0 8L-13 15z" fill="#ee2737" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/></svg>' }), interactive: false });
  blitzEbene = L.layerGroup().addTo(karte);
  karte.on('dragstart', () => { folgen = false; });
  karteNeu(); zeigeBlitzer(); zeigeParkmarke();
}
function karteNeu() {
  if (m.la == null) return;
  const e = spur[spur.length - 1];
  if (!e || Math.hypot(...versatz(e[0], e[1], m.la, m.lo)) > 12) { spur.push([m.la, m.lo]); if (spur.length > 5000) spur.shift(); linie?.setLatLngs(spur);
    if (!demo && performance.now() - spurZeit > 10000) { spurZeit = performance.now(); merke('spur', spur.map(p => p.map(x => +x.toFixed(5)))); } }
  if (!karte) return;
  ich.setLatLng([m.la, m.lo]); if (!karte.hasLayer(ich)) ich.addTo(karte);
  const svg = ich.getElement()?.firstChild; if (svg) svg.style.transform = `rotate(${m.kurs ?? 0}deg)`;
  if (folgen && !$('karte').hidden) karte.setView([m.la, m.lo], Math.max(karte.getZoom(), 13), { animate: false });
}
let blitzStand = '';
function zeigeBlitzer() {                             // beim Fahren bleibt die Ebene leer: § 23 Abs. 1c StVO
  const ruhe = steht(), stand = ruhe + '|' + (blitzer ? blitzer.length : '');
  $('blitzer').disabled = !ruhe || $('blitzer').dataset.l === '1';
  if (stand === blitzStand && !(blitzer && karte && ruhe && !blitzEbene.getLayers().length && blitzer.length)) return;
  blitzStand = stand;
  blitzEbene?.clearLayers();
  text('blitzinfo', !ruhe ? 'Blitzer werden nur im Stand gezeigt.' : blitzer ? (blitzer.length ? blitzer.length + ' feste Blitzer im Umkreis von 20 km' : 'Keine festen Blitzer im Umkreis von 20 km eingetragen') : 'Vor der Fahrt: feste Blitzer im Umkreis ansehen.');
  if (!ruhe || !karte) return;
  for (const b of blitzer ?? []) {
    const l = parseInt(b.tags?.maxspeed, 10);
    L.marker([b.lat, b.lon], { icon: L.divIcon({ className: 'blitz', iconSize: [30, 30], html: l > 0 ? String(l) : '' }) })
      .bindPopup('Fester Blitzer' + (l > 0 ? ', Limit ' + l + ' km/h' : '')).addTo(blitzEbene);
  }
}
$('blitzer').onclick = async () => {
  if (!steht() || !karte) return;
  const c = m.la != null && folgen ? { lat: m.la, lng: m.lo } : karte.getCenter(), k = $('blitzer');
  k.dataset.l = '1'; k.disabled = true; text('blitzinfo', 'Lade Blitzer');
  try {
    blitzer = await overpass(`node[highway=speed_camera](around:20000,${c.lat.toFixed(4)},${c.lng.toFixed(4)});out;`);
    blitzStand = ''; k.dataset.l = ''; zeigeBlitzer();
    if (steht() && blitzer.length) { folgen = false; karte.fitBounds(L.latLngBounds(blitzer.map(b => [b.lat, b.lon])), { padding: [50, 90], maxZoom: 14 }); }
  } catch { k.dataset.l = ''; k.disabled = !steht(); text('blitzinfo', vorschau() ? 'In dieser Vorschau gesperrt. Geht über deine GitHub-Adresse.' : 'Blitzer konnten nicht geladen werden. Versuch es gleich noch einmal.'); }
};
$('zentrum').onclick = () => { folgen = true; if (m.la != null && karte) { karte.setView([m.la, m.lo], 15); karteNeu(); } };

/* ---------- Anzeige ---------- */
const WERTE = [['weg', 'Weg', 'km'], ['dauer', 'Fahrzeit', 'h'], ['schnitt', 'Schnitt', 'km/h'], ['max', 'Max', 'km/h'], ['hoehe', 'Höhe', 'm'], ['uhr', 'Uhrzeit', '']];
$('werte').innerHTML = WERTE.map(([k, n, e]) => `<div><span>${n}</span><b id="w_${k}"></b> <small>${e}</small></div>`).join('');
const dauer = z => Math.floor(z / 3600) + ':' + String(Math.floor(z / 60) % 60).padStart(2, '0');
const schnitt = f => f.zeit > 5 ? Math.round(f.weg / f.zeit * 3600) : 0;
const vorschau = () => self !== top || /claude/.test(location.hostname);

let vorher = performance.now(), sekunde = 0;
function bild(jetzt) {
  requestAnimationFrame(bild);
  const dt = Math.min(.1, (jetzt - vorher) / 1000); vorher = jetzt;
  const signal = laeuft && zuletzt && jetzt - zuletzt < 5000;
  if (laeuft && zuletzt && !signal) { m.v = m.laengs = m.quer = m.ps = 0; letzte = fix = lauf = null; }
  for (const k in a) a[k] += (m[k] - a[k]) * Math.min(1, dt * 4);
  let v = a.v, ps = a.ps;
  if (schwenk) {                                      // Zeiger einmal durchlaufen lassen
    const p = (jetzt - schwenk) / 1700;
    if (p >= 1) schwenk = 0; else { const s = Math.sin(Math.PI * p); v = Math.max(v, opt.max * s); ps = Math.max(ps, 400 * s); }
  }
  const zahl = signal ? String(Math.round(a.v)) : '--';
  if (!$('tacho').hidden) {
    $('n_1').setAttribute('transform', `rotate(${grad(v, 0, opt.max).toFixed(2)})`);
    $('n_2').setAttribute('transform', `rotate(${grad(ps, 0, 400).toFixed(2)})`);
    text('z1', zahl); text('z2', Math.round(a.ps));
  }
  if (!$('karte').hidden) text('ktempo', zahl);
  if (!$('hud').hidden) text('hudzahl', zahl);
  if (!$('sport').hidden) {
    const gx = x => klemme(x, -.95, .95) * 101;
    $('gball').setAttribute('cx', gx(-a.quer).toFixed(1)); $('gball').setAttribute('cy', gx(-a.laengs).toFixed(1));
    $('psbalken').style.transform = `scaleX(${klemme(a.ps / 400, 0, 1).toFixed(3)})`;
    text('ps', Math.round(a.ps));
    text('sprintzeit', komma(ergebnis ? ergebnis.s : lauf ? (lauf.jetzt ?? 0) + Math.min(1.5, (jetzt - zuletzt) / 1000) : 0));
  }

  const l = limit(), drueber = !!(signal && l && m.v > l + opt.toleranz - (alarm ? 2 : 0));
  if (drueber !== alarm) { alarm = drueber; document.body.classList.toggle('alarm', alarm); naechster = 0; }
  if (alarm && jetzt > naechster) { piep(1250); piep(1250, .18); naechster = jetzt + 1400; }
  const n = schwenk ? Math.round(15 * v / opt.max) : signal && l && opt.vorwarnung ? Math.ceil(klemme((a.v - l * .6) / (l * .4), 0, 1) * 15 - .01) : 0;
  leds.forEach((e, i) => e.classList.toggle('an', i < n));

  if (jetzt - sekunde > 500) { sekunde = jetzt; langsam(jetzt, signal); }
}
let modusTakt = 0;
function langsam(jetzt, signal) {
  text('w_weg', komma(fahrt.weg)); text('w_dauer', dauer(fahrt.zeit)); text('w_schnitt', schnitt(fahrt)); text('w_max', Math.round(fahrt.max));
  text('w_hoehe', m.hoehe == null ? '--' : Math.round(m.hoehe));
  text('w_uhr', new Date().toLocaleTimeString('de', { hour: '2-digit', minute: '2-digit' }));
  if (!$('sport').hidden) {
    text('gmax', komma(spitze.gas, 2) + ' g'); text('gmin', komma(spitze.bremse, 2) + ' g'); text('gquer', komma(spitze.quer, 2) + ' g');
    text('psmax', Math.round(spitze.ps) + ' PS');
    text('best', bestwerte[modus] ? komma(bestwerte[modus]) + ' s' : '--');
    text('sprinttext', lauf ? 'läuft' : ergebnis ? 'in ' + Math.round(ergebnis.weg) + ' m' : modus === '100–0' ? 'ab 100 bremsen' : m.v ? 'erst anhalten' : 'bereit');
    $('gspur').setAttribute('points', gspur.map(([x, y]) => `${(-x * 101).toFixed(1)},${(-y * 101).toFixed(1)}`).join(' '));
    maleKurve(jetzt);
    const n = note(fahrt); text('note', n ? komma(n) : '--'); text('notetext', n ? notenwort(n) : 'kommt nach 1 km');
    text('n_bremse', fahrt.bremse + '×'); text('n_gas', fahrt.gas + '×'); text('n_kurve', fahrt.kurve + '×'); text('n_tempo', Math.round(fahrt.zuviel) + ' s');
  }
  if (!demo && laeuft) merke('fahrt', fahrt);
  if (!$('auto').hidden) zeigeAuto();
  pruefeParkschein();
  if (laeuft) { erkenneParken(); holeWetter(); }
  if (++modusTakt % 60 === 1) setzeModus();
  const t = demo ? 'Probefahrt, kein echtes Tempo' : laeuft && !zuletzt ? 'Suche GPS, am besten unter freiem Himmel' : laeuft && !signal ? 'GPS-Signal weg' : aktuellerHinweis(jetzt);
  $('meldung').hidden = !t || !$('mehr').hidden; text('meldung', t);
  if (!$('karte').hidden && !kacheln && kachelFehler) { kachelFehler = 0; if (!blitzer) text('blitzinfo', vorschau() ? 'Kartenbilder sind in dieser Vorschau gesperrt. Die echte Karte kommt über deine GitHub-Adresse.' : 'Karte lädt nicht. Prüf deine Internetverbindung.'); }
}
function maleKurve(jetzt) {
  const s = $('kurve'), b = s.clientWidth, h = s.clientHeight;
  if (!b || !h) return;
  const top = Math.max(60, Math.ceil(Math.max(0, ...verlauf.map(x => x[1])) / 20) * 20), y = v => h - 3 - v / top * (h - 8), x = t => 32 + (b - 32) * (1 - (jetzt - t) / 120000);
  s.setAttribute('viewBox', `0 0 ${b} ${h}`);
  const p = verlauf.map(([t, v]) => `${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join('L');
  s.innerHTML = `<path d="M32 ${y(top)}H${b}M32 ${y(top / 2)}H${b}M32 ${y(0)}H${b}" stroke="var(--rahmen)"/><g font-size="12" style="--ziffer:var(--zart)"><text x="13" y="${y(top) + 9}">${top}</text><text x="13" y="${y(0)}">0</text></g>${p ? `<path d="M${p}" fill="none" stroke="var(--hell)" stroke-width="3" stroke-linejoin="round"/>` : ''}`;
}

/* ---------- Bedienung ---------- */
function zeige(seite) {
  for (const b of document.querySelectorAll('nav button')) {
    const an = b.dataset.s === seite;
    $(b.dataset.s).hidden = !an; an ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  }
  if (seite === 'karte') { baueKarte(); karte?.invalidateSize(); karteNeu(); blitzStand = ''; zeigeBlitzer(); }
  if (seite === 'mehr') zeigeFahrten();
  if (seite === 'auto') zeigeTeil(teil);
  if (seite === 'fahrer') zeigeProfil();
  sekunde = 0;
}
document.querySelector('nav').onclick = e => { const s = e.target.dataset.s; if (s) zeige(s); };

function zeigeLimit() {
  const l = limit(), s = $('schildzahl');
  s.textContent = l ? l : limitWahl === 'auto' && l == null ? '?' : 'frei';
  s.classList.toggle('ohne', !l);
  text('schildart', limitWahl === 'auto' ? 'Auto' : limitWahl ? 'Limit' : 'Aus');
  $('b1').setAttribute('d', l ? bogen(grad(l, 0, opt.max), 135, 92.5) : '');
  $('limits').replaceChildren(...['auto', 30, 50, 60, 70, 80, 100, 120, 130, 0].map(w => {
    const b = neu('button', w === 'auto' ? 'Auto' : w || 'Aus');
    b.setAttribute('aria-pressed', w === limitWahl);
    b.onclick = () => { limitWahl = w; merke('limit', w); autoLimit = w === 'auto' && demo ? 50 : null; zeigeLimit(); $('wahl').close(); holeLimit(); };
    return b;
  }));
}
$('schild').onclick = () => $('wahl').showModal();
$('zu').onclick = () => $('wahl').close();
$('wahl').onclick = e => { if (e.target === $('wahl')) $('wahl').close(); };

function zeigeOptionen() {
  $('optionen').replaceChildren(...OPTIONEN.map(([k, name, hilfe, auswahl]) => {
    const z = neu('div', null, 'opt'), l = z.appendChild(neu('label', name));
    l.htmlFor = 'o_' + k; if (hilfe) l.append(neu('small', hilfe));
    let e;
    const setze = w => { opt[k] = w; merke('opt', opt); setzeModus(); if (k === 'max') { baueInstrumente(); zeigeLimit(); } };
    if (auswahl) {
      e = neu('select'); for (const [w, t] of Object.entries(auswahl)) { const o = e.appendChild(neu('option', t)); o.value = w; }
      e.value = opt[k]; e.onchange = () => setze(typeof opt[k] === 'number' ? +e.value : e.value);
    } else {
      e = neu('button'); const mal = () => { e.textContent = opt[k] ? 'An' : 'Aus'; e.setAttribute('aria-pressed', opt[k]); }; mal();
      e.onclick = () => { setze(!opt[k]); mal(); if (k === 'ton') { audio?.resume(); piep(1250); } };
    }
    e.id = 'o_' + k; z.append(e); return z;
  }));
}
let fahrten = hole('fahrten', []);
function zeigeFahrten() {
  $('fahrtleer').hidden = fahrten.length > 0;
  $('fahrten').replaceChildren(...fahrten.map(f => {
    const li = neu('li'), d = new Date(f.start), n = note(f), k = kosten(f.weg);
    const b = neu('button', 'Bild'); b.onclick = () => oeffneBild(f, f.spur ?? []);
    li.append(neu('b', d.toLocaleDateString('de', { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('de', { hour: '2-digit', minute: '2-digit' })),
      neu('b', komma(f.weg) + ' km'), neu('small', `${dauer(f.zeit)} h, Schnitt ${schnitt(f)}, max ${Math.round(f.max)} km/h` + (n ? `, Note ${komma(n)}` : '') + (k ? `, ${euro(k)}` : '')), b);
    return li;
  }));
}
function ausduennen(p, n) { const s = Math.ceil(p.length / n); return p.filter((_, i) => i % s === 0 || i === p.length - 1); }
function beendeFahrt() {
  const kurz = fahrt.weg <= .1;
  if (!demo && !kurz) {
    const f = { ...fahrt, start: fahrt.start || Date.now(), spur: ausduennen(spur, 300).map(p => p.map(x => +x.toFixed(5))) };
    f.punkte = punkteFuer(f); fahrten = [f, ...fahrten].slice(0, 1000);
    fahrten.forEach((x, i) => { if (i >= 30) delete x.spur; });   // Platz sparen: Strecke nur bei den letzten 30
    merke('fahrten', fahrten); zaehle(profil.stat, f); pruefeAbzeichen(); sende();
  }
  fahrt = leer(); spitze = { gas: 0, bremse: 0, quer: 0, ps: 0 }; spur.length = 0; linie?.setLatLngs([]);
  if (!demo) { merke('fahrt', fahrt); merke('spur', []); }
  return kurz;
}
function alteFahrt() { if (fahrt.ende && Date.now() - fahrt.ende > 1800000) beendeFahrt(); }
$('ende').onclick = () => {
  const kurz = beendeFahrt();
  zeigeFahrten(); text('ende', demo ? 'Nicht gespeichert, Demo' : kurz ? 'Zu kurz' : 'Gespeichert'); setTimeout(() => text('ende', 'Fahrt beenden'), 1800);
};
$('jetztbild').onclick = () => oeffneBild({ ...fahrt, start: fahrt.start || Date.now() }, spur.slice());
$('spiegel').onclick = () => { $('hud').hidden = false; };
$('hud').onclick = () => { $('hud').hidden = true; };

/* ---------- Designs ---------- */
const REGENBOGEN = 'conic-gradient(#f22,#fb0,#2e4,#1de,#36f,#e3f,#f22)';
const DESIGNS = {
  m: ['M-Farben', '#6cb8e8', '#2561bd', '#ee2737', '#f4f5f6', 'conic-gradient(#6cb8e8 0 30%,#2561bd 36% 63%,#ee2737 70% 94%,#6cb8e8)'],
  rgb: ['RGB', '#1de0ee', '#8b5cff', '#ff3d6e', '#f4f5f6', REGENBOGEN],
  neon: ['Neon', '#ff4fd8', '#8a3ffc', '#19e3ff', '#ffd9f7', 'conic-gradient(#ff4fd8,#8a3ffc,#19e3ff,#ff4fd8)'],
  e90: ['E90 Orange', '#ff9a3d', '#ff6a1a', '#ff3b1f', '#ff8433', 'linear-gradient(#ff8433,#ff4a12)'],
  rot: ['Rot', '#ff6b6b', '#e0202e', '#ff2a1f', '#ffe3e3', 'linear-gradient(#ff3b3b,#8d0613)'],
  gift: ['Giftgrün', '#8dff3a', '#28c940', '#ffe600', '#eaffdc', 'linear-gradient(#a6ff3d,#0fa83a)'],
  eis: ['Eisblau', '#9be8ff', '#3aa0ff', '#ffffff', '#dff6ff', 'linear-gradient(#c8f4ff,#1c7dff)'],
  atmen: ['Eigene', null, null, null, '#f4f5f6', null],
};
function design(k) {
  const d = DESIGNS[k] ?? DESIGNS.m;
  return d[1] ? d : [d[0], opt.eigen, opt.eigen, opt.eigen, d[4], opt.eigen];
}
function setzeDesign() {
  if (!DESIGNS[opt.design]) opt.design = 'm';
  const [, hell, blau, rot, ziffer, ring] = design(opt.design), s = document.documentElement.style;
  for (const [n, w] of Object.entries({ hell, blau, rot, ziffer, ring })) s.setProperty('--' + n, w);
  document.body.dataset.design = opt.design;
  linie?.setStyle({ color: hell });
  $('eigenfarbe').hidden = opt.design !== 'atmen'; $('farbwahl').value = opt.eigen;
  $('designs').replaceChildren(...Object.keys(DESIGNS).map(k => {
    const b = neu('button'), i = b.appendChild(neu('i')), d = design(k); i.style.setProperty('--p', d[5].startsWith('#') ? `linear-gradient(${d[5]},${d[5]})` : d[5]);
    b.append(d[0]); b.setAttribute('aria-pressed', k === opt.design);
    b.onclick = () => { opt.design = k; merke('opt', opt); setzeDesign(); };
    return b;
  }));
}
$('farbwahl').oninput = e => { opt.eigen = e.target.value; merke('opt', opt); setzeDesign(); };

/* ---------- Motorsound beim Start ---------- */
function motorklang() {
  if (!opt.ton || !audio) return;
  const spiele = () => {
    const t = audio.currentTime + .05, aus = audio.createGain(), filter = audio.createBiquadFilter();
    filter.type = 'lowpass'; filter.Q.value = 3; filter.connect(aus).connect(audio.destination);
    aus.gain.setValueAtTime(0, t);
    for (let i = 0; i < 5; i++) { aus.gain.linearRampToValueAtTime(.16, t + i * .13 + .03); aus.gain.linearRampToValueAtTime(.03, t + i * .13 + .12); }   // Anlasser
    aus.gain.linearRampToValueAtTime(.26, t + .8); aus.gain.linearRampToValueAtTime(.16, t + 1.9); aus.gain.linearRampToValueAtTime(0, t + 3.5);
    filter.frequency.setValueAtTime(350, t); filter.frequency.setValueAtTime(350, t + .68); filter.frequency.linearRampToValueAtTime(1900, t + 1.05); filter.frequency.linearRampToValueAtTime(420, t + 2);
    for (const [mal, typ] of [[1, 'sawtooth'], [1.012, 'sawtooth'], [.5, 'square'], [1.5, 'sawtooth']]) {
      const o = audio.createOscillator(); o.type = typ;
      o.frequency.setValueAtTime(62 * mal, t); o.frequency.setValueAtTime(62 * mal, t + .66);
      o.frequency.exponentialRampToValueAtTime(250 * mal, t + 1.05); o.frequency.exponentialRampToValueAtTime(82 * mal, t + 2.1);
      o.connect(filter); o.start(t); o.stop(t + 3.6);
    }
  };
  audio.state === 'running' ? spiele() : audio.resume().then(spiele).catch(() => {});
}

/* ---------- Fahrt als Bild ---------- */
let bildFahrt = null, bildDatei = null, bildUrl = '';
function kappe(p, meter) {                            // Anfang und Ende abschneiden
  const luft = (a, b) => Math.hypot(...versatz(a[0], a[1], b[0], b[1]));
  return p.length ? p.filter(x => luft(x, p[0]) > meter && luft(x, p[p.length - 1]) > meter) : p;
}
async function maleBild() {
  const { f, spur: voll = [], probe, rueck } = bildFahrt, privat = $('b_privat').checked, strecke = privat ? kappe(voll, 400) : voll;
  try { await Promise.all([document.fonts.load('50px Marker'), document.fonts.ready]); } catch {}
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const x = c.getContext('2d'), d = design(opt.design), farben = opt.design === 'rgb' ? ['#ff2222', '#ffbb00', '#22ee44', '#11ddee', '#3366ff', '#ee33ff'] : [d[1], d[2], d[3]];
  const H = '"Helvetica Neue",Helvetica,Arial,sans-serif';
  const g = x.createRadialGradient(540, 800, 100, 540, 800, 1200); g.addColorStop(0, '#1d2026'); g.addColorStop(1, '#060708');
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  const schreibe = (t, px, py, schrift, farbe = '#fff', aus = 'left') => { x.font = schrift; x.fillStyle = farbe; x.textAlign = aus; x.fillText(t, px, py); };
  farben.forEach((w, i) => { const b = 936 / farben.length; x.fillStyle = w; x.beginPath(); x.moveTo(80 + i * b, 250); x.lineTo(80 + (i + 1) * b, 250); x.lineTo(68 + (i + 1) * b, 284); x.lineTo(68 + i * b, 284); x.fill(); });
  if (rueck) maleRueck(x, rueck, farben, schreibe, H);
  else {
  schreibe(probe ? 'Probefahrt' : 'Meine Fahrt', 72, 420, `italic 700 104px ${H}`);
  schreibe(new Date(f.start).toLocaleDateString('de', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), 74, 486, `400 40px ${H}`, '#a3a8b0');
  if (strecke.length > 2) {
    const la0 = strecke[0][0], lo0 = strecke[0][1], p = strecke.map(q => versatz(la0, lo0, q[0], q[1]));
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
    const s = Math.min(860 / Math.max(1, x2 - x1), 640 / Math.max(1, y2 - y1)), q = p.map(([a, b]) => [540 + (a - (x1 + x2) / 2) * s, 880 - (b - (y1 + y2) / 2) * s]);
    const v = x.createLinearGradient(110, 560, 970, 1200); farben.forEach((w, i) => v.addColorStop(i / (farben.length - 1), w));
    x.lineJoin = x.lineCap = 'round'; x.strokeStyle = v;
    for (const [dick, a] of [[46, .12], [28, .2], [13, 1]]) { x.lineWidth = dick; x.globalAlpha = a; x.beginPath(); q.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); }
    x.globalAlpha = 1;
    for (const [a, b] of [q[0], q[q.length - 1]]) { x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, 17, 0, 7); x.fill(); }
  } else {                                            // keine Strecke: Kilometer als großes Instrument
    x.lineWidth = 26; x.lineCap = 'round';
    farben.forEach((w, i) => { const a = Math.PI * .75, t = Math.PI * 1.5 / farben.length; x.strokeStyle = w; x.beginPath(); x.arc(540, 880, 300, a + i * t + .05, a + (i + 1) * t - .05); x.stroke(); });
    schreibe(komma(f.weg), 540, 930, `italic 700 190px ${H}`, '#fff', 'center'); schreibe('km', 540, 1010, `400 50px ${H}`, '#a3a8b0', 'center');
  }
  const n = note(f), felder = [[komma(f.weg) + ' km', 'Strecke'], [dauer(f.zeit) + ' h', 'Fahrzeit'], [schnitt(f) + ' km/h', 'Schnitt']];
  if (n) felder.push([komma(n), 'Fahrstil-Note']);
  if ($('b_max').checked) felder.push([Math.round(f.max) + ' km/h', 'Höchsttempo']);
  felder.forEach(([w, t], i) => { const a = i % 2 ? 580 : 74, b = 1350 + Math.floor(i / 2) * 145; schreibe(w, a, b, `italic 700 76px ${H}`); schreibe(t, a, b + 46, `400 34px ${H}`, '#a3a8b0'); });
  }
  schreibe('Fahrt-Cockpit', 74, 1790, `italic 700 44px ${H}`); schreibe('by Matthias', 1006, 1790, '48px Marker,cursive', farben[0], 'right');
  return new Promise(r => c.toBlob(r, 'image/png'));
}
async function neuesBild() {
  $('b_teilen').disabled = true;
  const blob = await maleBild(); if (!blob) return;
  bildDatei = new File([blob], 'fahrt.png', { type: 'image/png' });
  if (bildUrl) URL.revokeObjectURL(bildUrl);
  $('bildvorschau').src = bildUrl = URL.createObjectURL(blob);
  let geht = false; try { geht = !!navigator.canShare?.({ files: [bildDatei] }); } catch {}
  $('b_teilen').disabled = !geht;
  text('b_hinweis', geht ? 'Oder Bild gedrückt halten und sichern.' : 'Bild gedrückt halten und sichern.');
}
function oeffneBild(f, s) { bildFahrt = { f, spur: s, probe: demo && f.start >= demoStart }; $('b_fahrtopt').hidden = false; $('b_max').checked = false; $('b_privat').checked = true; $('bilddialog').showModal(); neuesBild(); }
$('b_privat').onchange = $('b_max').onchange = neuesBild;
$('b_zu').onclick = () => $('bilddialog').close();
$('b_teilen').onclick = () => navigator.share({ files: [bildDatei] }).catch(e => { if (e.name !== 'AbortError') text('b_hinweis', 'Teilen geht hier nicht. Bild gedrückt halten und sichern.'); });

/* ---------- Auto: Sprit, Tankbuch, Parken, Notfall ---------- */
let teil = 'sprit';
function zeigeTeil(t) {
  teil = t;
  for (const b of $('teile').children) { const an = b.dataset.t === t; b.setAttribute('aria-pressed', an); $('t_' + b.dataset.t).hidden = !an; }
  if (t === 'tank') zeigeTank();
  if (t === 'park') zeigeDauer();
  if (t === 'tanken') zeigeTanken();
  if (t === 'wetter') { zeigeWetter(); holeWetter(); }
  rechne(); zeigeAuto();
}
$('teile').onclick = e => { if (e.target.dataset.t) { zeigeTeil(e.target.dataset.t); $('auto').scrollTop = 0; } };
const zahl = w => { const s = String(w).trim().replace(/\s/g, ''), x = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return s && Number.isFinite(x) ? x : NaN; };
const euro = x => x.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d)(?=.*,))/g, '.') + ' €';

const sprit = { km: '', verbrauch: '', preis: '', personen: '1', zurueck: false, ...hole('sprit', {}) };
function kosten(km) { const v = zahl(sprit.verbrauch), p = zahl(sprit.preis); return v > 0 && p > 0 ? km * v / 100 * p : null; }
for (const k of ['km', 'verbrauch', 'preis', 'personen']) {
  $('s_' + k).value = sprit[k];
  $('s_' + k).oninput = e => { sprit[k] = e.target.value; merke('sprit', sprit); rechne(); };
}
function setzeSprit(k, w) { sprit[k] = w; $('s_' + k).value = w; merke('sprit', sprit); rechne(); }
function rechne() {
  const km = zahl(sprit.km) * (sprit.zurueck ? 2 : 1), k = kosten(km), n = Math.max(1, Math.floor(zahl(sprit.personen)) || 1);
  $('s_zurueck').setAttribute('aria-pressed', sprit.zurueck);
  text('s_kosten', km > 0 && k != null ? euro(k) : '0,00 €');
  text('s_info', km > 0 && k != null ? `${komma(km * zahl(sprit.verbrauch) / 100)} Liter für ${komma(km)} km` + (n > 1 ? `, ${euro(k / n)} pro Person` : '') : 'Trag Strecke, Verbrauch und Preis ein.');
  const e = tankAuswertung().schnitt;
  $('s_echt').hidden = $('s_nimm').hidden = !e; if (e) text('s_echt', `Laut Tankbuch verbrauchst du ${komma(e)} l auf 100 km.`);
}
$('s_zurueck').onclick = () => { sprit.zurueck = !sprit.zurueck; merke('sprit', sprit); rechne(); };
$('s_fahrt').onclick = () => setzeSprit('km', komma(fahrt.weg));
$('s_nimm').onclick = () => setzeSprit('verbrauch', komma(tankAuswertung().schnitt));

/* Tankbuch: Verbrauch immer von voll bis voll */
let tank = hole('tank', []), geloescht = null;
function tankAuswertung() {
  const s = [...tank].sort((a, b) => a.km - b.km), werte = new Map();
  let voll = null, liter = 0, l = 0, km = 0;
  for (const e of s) {
    if (voll) liter += e.liter;
    if (e.voll) { if (voll && e.km > voll.km) { werte.set(e.id, liter / (e.km - voll.km) * 100); l += liter; km += e.km - voll.km; } voll = e; liter = 0; }
  }
  return { werte, schnitt: km ? l / km * 100 : null, letzte: s[s.length - 1] };
}
const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function zeigeTank() {
  const { werte, schnitt: v, letzte: l } = tankAuswertung(), monat = heute().slice(0, 7), summe = a => a.reduce((s, e) => s + e.liter * e.preis, 0);
  if (!$('k_datum').value) $('k_datum').value = heute();
  $('tankwerte').replaceChildren(...[['Verbrauch', v ? komma(v) : '--', 'l/100 km'], ['Dieser Monat', euro(summe(tank.filter(e => e.datum.startsWith(monat)))), ''], ['Gesamt', euro(summe(tank)), '']].map(([n, w, e]) => {
    const d = neu('div'); d.append(neu('span', n), neu('b', w), ' ', neu('small', e)); return d;
  }));
  $('tankleer').hidden = tank.length > 1; $('k_kopie').hidden = !tank.length; $('k_weg').hidden = !geloescht;
  $('k_km').placeholder = l ? 'zuletzt ' + l.km : '';
  $('tankliste').replaceChildren(...[...tank].sort((a, b) => b.km - a.km).map(e => {
    const li = neu('li'), b = neu('button', 'Löschen'), w = werte.get(e.id);
    b.setAttribute('aria-label', 'Eintrag bei ' + e.km + ' km löschen');
    b.onclick = () => { geloescht = e; tank = tank.filter(x => x !== e); merke('tank', tank); zeigeTank(); };
    li.append(neu('b', e.datum.split('-').reverse().join('.')), neu('b', euro(e.liter * e.preis)), b,
      neu('small', `${e.km.toLocaleString('de')} km, ${komma(e.liter, 2)} l zu ${komma(e.preis, 3)} €` + (w ? `, ${komma(w)} l/100 km` : e.voll ? '' : ', nicht voll')));
    return li;
  }));
}
$('k_undo').onclick = () => { if (geloescht) tank.push(geloescht); geloescht = null; merke('tank', tank); zeigeTank(); };
$('tankform').onsubmit = ev => {
  ev.preventDefault();
  const e = { id: Date.now(), datum: $('k_datum').value, km: Math.round(zahl($('k_km').value.replace(/\./g, ''))), liter: zahl($('k_liter').value), preis: zahl($('k_preis').value), voll: $('k_voll').checked };
  const f = !e.datum ? 'Wähle ein Datum.' : !(e.km > 0) ? 'Trag den Kilometerstand ein.' : tank.some(x => x.km === e.km) ? 'Diesen Kilometerstand gibt es schon.' : !(e.liter > 0 && e.liter < 300) ? 'Trag die Liter ein, zum Beispiel 42,5.' : !(e.preis > .2 && e.preis < 10) ? 'Trag den Literpreis ein, zum Beispiel 1,799.' : '';
  $('k_fehler').hidden = !f; text('k_fehler', f); if (f) return;
  tank.push(e); geloescht = null; merke('tank', tank); pruefeAbzeichen(); setzeSprit('preis', komma(e.preis, 3));
  for (const k of ['km', 'liter', 'preis']) $('k_' + k).value = '';
  $('k_datum').value = heute(); $('k_voll').checked = true; document.activeElement?.blur(); zeigeTank();
};
async function kopiere(t, knopf) {
  const alt = knopf.textContent; let ok = true;
  try { await navigator.clipboard.writeText(t); } catch { ok = false; }
  knopf.textContent = ok ? 'Kopiert' : 'Kopieren nicht erlaubt'; setTimeout(() => { knopf.textContent = alt; }, 1800);
}
$('k_kopie').onclick = e => kopiere('Datum;Kilometerstand;Liter;Euro pro Liter;voll\n' + [...tank].sort((a, b) => a.km - b.km).map(x => [x.datum, x.km, komma(x.liter, 2), komma(x.preis, 3), x.voll ? 'ja' : 'nein'].join(';')).join('\n'), e.currentTarget);

/* Parkplatz */
let parkplatz = hole('park', null), marke = null, scheinGemeldet = false;
const merkePark = () => { if (!demo) merke('park', parkplatz); };
const frisch = s => m.la != null && zuletzt && performance.now() - zuletzt < s * 1000;
const himmel = g => ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'][Math.round(g / 45) % 8];
$('p_merken').onclick = () => {
  const ok = frisch(60); $('p_fehler').hidden = ok; text('p_fehler', ok ? '' : 'Noch kein GPS. Geh kurz ins Freie und versuch es noch einmal.');
  if (!ok) return;
  parke(Date.now());
};
$('p_notiz').value = parkplatz?.notiz ?? ''; $('p_bis').value = parkplatz?.bis && !parkplatz.min ? new Date(parkplatz.bis).toTimeString().slice(0, 5) : '';
$('p_notiz').oninput = e => { parkplatz.notiz = e.target.value; merkePark(); };
$('p_bis').onchange = e => {
  const [h, min] = e.target.value.split(':').map(Number);
  if (e.target.value) { const d = new Date(); d.setHours(h, min, 0, 0); if (d < Date.now()) d.setDate(d.getDate() + 1); parkplatz.bis = +d; } else parkplatz.bis = '';
  parkplatz.min = null; zeigeDauer();
  scheinGemeldet = false; merkePark(); zeigeAuto();
};
$('p_loeschen').onclick = () => { parkplatz = null; merkePark(); zeigeParkmarke(); zeigeAuto(); };
$('p_karte').onclick = () => { folgen = false; zeige('karte'); karte?.setView([parkplatz.la, parkplatz.lo], 17); };
function zeigeParkmarke() {
  marke?.remove(); marke = null;
  if (karte && parkplatz) marke = L.marker([parkplatz.la, parkplatz.lo], { icon: L.divIcon({ className: 'pmarke', iconSize: [34, 34], html: 'P' }) }).bindPopup('Hier steht dein Auto').addTo(karte);
}
function pruefeParkschein() {
  if (!parkplatz?.bis || scheinGemeldet || parkplatz.bis - Date.now() > 900000) return;
  scheinGemeldet = true; piep(880); piep(1100, .2); piep(1320, .4);
}

/* Parkregel aus OpenStreetMap: Parkscheibe, Höchstparkdauer, Gebühr */
const PARKDAUER = [30, 60, 90, 120, 180, 240];
function parkMinuten(w) {                             // "2 hours", "90 min", "1:30", "1 h 30 min"
  const s = String(w ?? '').toLowerCase().split('@')[0].trim(), u = s.match(/^(\d+):(\d\d)$/);
  if (u) return u[1] * 60 + +u[2];
  let min = 0;
  for (const [, z, e] of s.matchAll(/(\d+(?:[.,]\d+)?)\s*(hours?|hrs?|h|std|stunden?|minutes?|minuten?|mins?|m)\b/g)) min += z.replace(',', '.') * (/^(h|st)/.test(e) ? 60 : 1);
  return min > 0 && min <= 1440 ? Math.round(min) : null;
}
function parkInfo(t, p, alt) {                        // p: aktuelles Schema, alt: veraltetes "parking:condition"
  const bed = k => t[p + k + ':conditional'], stay = t[p + 'maxstay'] ?? bed('maxstay') ?? (alt && t[alt + ':maxstay']);
  const disc = t[p + 'authentication:disc'] === 'yes' || /^yes/.test(bed('authentication:disc') ?? '') || !!(alt && t[alt] === 'disc');
  const zeit = ((bed('maxstay') ?? bed('authentication:disc') ?? '').match(/@\s*\(?([^();]+)/)?.[1] ?? (alt && t[alt + ':time_interval']) ?? '').trim();
  const fee = t[p + 'fee'] === 'yes' || /^yes/.test(bed('fee') ?? '') || !!(alt && t[alt] === 'ticket');
  const min = parkMinuten(stay);
  return min || disc || fee ? { min, disc, fee, zeit: zeit.slice(0, 60) } : null;
}
function parkAuswahl(elemente, la, lo) {
  const liste = [];
  for (const e of elemente) {
    const t = e.tags ?? {}, platz = t.amenity === 'parking';
    if (/^(private|no)$/.test(t.access)) continue;
    let weit = Infinity, drin = false;
    if (e.type === 'node') weit = Math.hypot(...versatz(la, lo, e.lat, e.lon));
    for (const g of [e.geometry, ...(e.members ?? []).map(x => x.geometry)]) for (let i = 1; i < (g?.length ?? 0); i++) {
      if (!g[i - 1] || !g[i]) continue;
      const [x1, y1] = versatz(la, lo, g[i - 1].lat, g[i - 1].lon), [x2, y2] = versatz(la, lo, g[i].lat, g[i].lon), dx = x2 - x1, dy = y2 - y1, q = dx * dx + dy * dy;
      const k = q ? klemme(-(x1 * dx + y1 * dy) / q, 0, 1) : 0;
      weit = Math.min(weit, Math.hypot(x1 + k * dx, y1 + k * dy));
      if (platz && y1 > 0 !== y2 > 0 && x1 - y1 * dx / dy > 0) drin = !drin;
    }
    let info;
    if (platz) info = parkInfo(t, '', null);
    else {
      const seiten = ['both', 'left', 'right'].map(s => parkInfo(t, `parking:${s}:`, `parking:condition:${s}`)).filter(Boolean);
      info = seiten.sort((a, b) => (a.min ?? 9999) - (b.min ?? 9999))[0] ?? null;
      if (info) info.seite = !parkInfo(t, 'parking:both:', 'parking:condition:both');
    }
    liste.push({ weit: drin ? 0 : weit, drin, info, name: platz ? t.name : '' });
  }
  const innen = liste.filter(x => x.drin), wahl = (innen.length ? innen : liste).filter(x => x.info && x.weit <= 40).sort((a, b) => a.weit - b.weit)[0];
  return wahl ? { ...wahl.info, name: (wahl.name ?? '').slice(0, 60) } : null;
}
async function sucheParkregel(la, lo) {
  if (demo) return { min: 120, disc: true, fee: false, zeit: 'Mo-Fr 08:00-18:00', name: 'Beispiel der Probefahrt' };
  const o = `${la.toFixed(5)},${lo.toFixed(5)}`;
  return parkAuswahl(await overpass(`is_in(${o})->.a;(wr(pivot.a)[amenity=parking];nwr[amenity=parking](around:40,${o});way[highway][~"^parking:"~"."](around:30,${o}););out tags geom;`), la, lo);
}
const spanne = min => (min >= 60 ? Math.floor(min / 60) + ' h' : '') + (min >= 60 && min % 60 ? ' ' : '') + (min % 60 ? min % 60 + ' min' : '');
const uhrzeit = t => new Date(t).toLocaleTimeString('de', { hour: '2-digit', minute: '2-digit' });
const scheibe = t => Math.ceil(t / 1800000) * 1800000;   // Parkscheibe: nächste halbe Stunde
function regelText(r) {
  if (!r) return 'In der Karte ist hier keine Regel eingetragen. Schau aufs Schild und wähle die Dauer selbst.';
  const teile = [r.disc ? 'Parkscheibe nötig' : r.min ? 'Parkdauer begrenzt' : '', r.min ? `höchstens ${spanne(r.min)}` : '', r.fee ? 'kostet vermutlich Geld' : '', r.zeit ? `gilt ${r.zeit}` : ''].filter(Boolean);
  return `Laut Karte${r.name ? ` (${r.name})` : ''}: ${teile.join(', ')}.` + (r.seite ? ' Eventuell nur auf einer Straßenseite.' : '') + ' Es gilt immer das Schild.';
}
function setzeDauer(min) {
  parkplatz.min = min; parkplatz.bis = min ? scheibe(parkplatz.zeit) + min * 60000 : ''; scheinGemeldet = false;
  $('p_bis').value = ''; merkePark(); zeigeDauer(); zeigeAuto();
}
function zeigeDauer() {
  $('p_dauer').replaceChildren(...PARKDAUER.map(d => {
    const b = neu('button', spanne(d)); b.setAttribute('aria-pressed', parkplatz?.min === d);
    b.onclick = () => setzeDauer(parkplatz.min === d ? null : d); return b;
  }));
  text('p_regel', !parkplatz ? '' : parkplatz.regel === undefined ? 'Suche Parkregel in der Karte.' : parkplatz.regel === false ? 'Parkregel konnte nicht geladen werden. Schau aufs Schild und wähle die Dauer selbst.' : regelText(parkplatz.regel));
}
async function parke(zeit, regel) {
  const p = parkplatz = { la: m.la, lo: m.lo, genau: m.genau, zeit, notiz: '', bis: '', min: null, regel };
  scheinGemeldet = false; $('p_notiz').value = $('p_bis').value = '';
  merkePark(); zeigeParkmarke(); zeigeDauer(); zeigeAuto();
  if (regel === undefined) {
    let r = false; try { r = await sucheParkregel(p.la, p.lo); } catch {}
    if (parkplatz !== p) return;
    p.regel = r; merkePark(); zeigeDauer();
  }
  if (p.regel?.min && !p.bis) setzeDauer(p.regel.min);
}

/* Merkt, dass du geparkt hast: gefahren, dann 2 Minuten Stillstand */
let gefahren = false, standSeit = 0, parkFrage = null;
function erkenneParken() {
  if (m.v > 20) { gefahren = true; if (parkFrage) $('parkdialog').close(); }
  if (m.v >= 2) standSeit = 0; else if (!standSeit) standSeit = Date.now();
  if (!opt.parken || demo || !gefahren || !standSeit || Date.now() - standSeit < 120000 || m.la == null) return;
  gefahren = false;
  const seit = standSeit;
  sucheParkregel(m.la, m.lo).then(r => {
    if (!r || standSeit !== seit || document.querySelector('dialog[open]')) return;
    parkFrage = { seit, r }; text('f_text', regelText(r)); $('parkdialog').showModal(); piep(880); piep(1175, .2);
  }).catch(() => {});
}
$('parkdialog').addEventListener('close', () => { parkFrage = null; });
$('f_nein').onclick = () => $('parkdialog').close();
$('f_ja').onclick = () => { const f = parkFrage; $('parkdialog').close(); if (f) { zeige('auto'); zeigeTeil('park'); parke(f.seit, f.r); } };

/* Kalender-Erinnerung: klingelt auch bei geschlossener App */
const icsZeit = t => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, '');
function kalenderText() {
  const s = x => String(x).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'), b = parkplatz.bis, titel = `Parkzeit endet um ${uhrzeit(b)}`;
  const alarm = min => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + s(titel), `TRIGGER:-PT${min}M`, 'END:VALARM'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fahrt-Cockpit//DE', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:parken-${parkplatz.zeit}-${b}@fahrt-cockpit`, 'DTSTAMP:' + icsZeit(Date.now()), 'DTSTART:' + icsZeit(b), 'DTEND:' + icsZeit(b + 300000),
    'SUMMARY:' + s(titel), 'DESCRIPTION:' + s('Zurück zum Auto.' + (parkplatz.notiz ? ' ' + parkplatz.notiz : '')), ...alarm(15), ...alarm(5), 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
$('p_ics').onclick = async () => {
  const d = new File([kalenderText()], 'parkzeit.ics', { type: 'text/calendar' });
  const app = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (app) try { if (navigator.canShare?.({ files: [d] })) { await navigator.share({ files: [d] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = neu('a'), u = URL.createObjectURL(d); a.href = u; a.download = d.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
};

/* Notfall */
const eigene = hole('nummer', '');
$('o_nummer').value = eigene;
function zeigeNummer(w) { const n = w.replace(/[^\d+]/g, ''); $('o_eigen').hidden = n.length < 3; $('o_eigen').href = 'tel:' + n; $('o_eigen').firstElementChild.textContent = w; }
$('o_nummer').oninput = e => { merke('nummer', e.target.value); zeigeNummer(e.target.value); }; zeigeNummer(eigene);
const ortstext = () => `${m.la.toFixed(5)}, ${m.lo.toFixed(5)}`;
async function sucheAdresse() {
  const a = (await json(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=de&lat=${m.la.toFixed(5)}&lon=${m.lo.toFixed(5)}`)).address ?? {};
  const strasse = [a.road, a.house_number].filter(Boolean).join(' '), stadt = [a.postcode, a.city ?? a.town ?? a.village ?? a.municipality].filter(Boolean).join(' ');
  return [strasse, stadt].filter(Boolean).join(', ');
}
$('o_suche').onclick = async e => {
  const b = e.currentTarget;
  if (demo || m.la == null) { text('o_adresse', 'Dafür braucht die App echtes GPS.'); return; }
  b.disabled = true; text('o_adresse', 'Suche Adresse');
  text('o_adresse', await sucheAdresse().catch(() => '') || 'Adresse nicht gefunden. Gib die Zahlen oben durch.');
  b.disabled = false;
};
$('o_teilen').onclick = e => {
  if (demo || m.la == null) { text('o_adresse', 'Dafür braucht die App echtes GPS.'); return; }
  const t = `Ich bin hier: ${ortstext()} https://maps.google.com/?q=${m.la.toFixed(5)},${m.lo.toFixed(5)}`, b = e.currentTarget;
  if (navigator.share) navigator.share({ text: t }).catch(f => { if (f.name !== 'AbortError') kopiere(t, b); }); else kopiere(t, b);
};

/* Wird zweimal pro Sekunde aufgerufen, solange die Seite offen ist */
function zeigeAuto() {
  if (teil === 'sprit') {
    const k = kosten(fahrt.weg);
    text('s_jetzt', k == null ? 'Trag oben Verbrauch und Preis ein, dann siehst du hier laufend die Kosten.' : `${komma(fahrt.weg)} km gefahren, bisher etwa ${euro(k)}.`);
  }
  if (teil === 'park') {
    $('p_leer').hidden = !!parkplatz; $('p_da').hidden = !parkplatz;
    if (parkplatz) {
      const [x, y] = m.la == null ? [0, 0] : versatz(m.la, m.lo, parkplatz.la, parkplatz.lo), weit = Math.hypot(x, y), g = (Math.atan2(x, y) / R + 360) % 360, da = frisch(30);
      text('p_weit', !da ? '--' : weit < 1000 ? Math.round(weit) + ' m' : komma(weit / 1000) + ' km');
      text('p_info', (!da ? 'Warte auf GPS.' : weit < 15 ? 'Du bist da.' : `Luftlinie Richtung ${himmel(g)}. Oben im Kreis ist Norden.`) + ` Geparkt um ${new Date(parkplatz.zeit).toLocaleTimeString('de', { hour: '2-digit', minute: '2-digit' })} Uhr` + (parkplatz.genau ? `, auf ${Math.round(parkplatz.genau)} m genau.` : '.'));
      $('p_pfeil').setAttribute('transform', `rotate(${Math.round(g)})`);
      const ziel = `${parkplatz.la.toFixed(6)},${parkplatz.lo.toFixed(6)}`;
      $('p_apple').href = `https://maps.apple.com/?daddr=${ziel}&dirflg=w`; $('p_google').href = `https://www.google.com/maps/dir/?api=1&destination=${ziel}&travelmode=walking`;
      const min = parkplatz.bis ? Math.ceil((parkplatz.bis - Date.now()) / 60000) : null;
      text('p_uhr', min == null ? '' : min <= 0 ? 'Parkzeit ist abgelaufen.' : `Noch ${spanne(min)}, bis ${uhrzeit(parkplatz.bis)} Uhr.`);
      text('p_scheibe', parkplatz.min ? `Stell die Parkscheibe auf ${uhrzeit(scheibe(parkplatz.zeit))} Uhr.` : '');
      $('p_erinnern').hidden = !(min > 0);
      if (min > 0) {
        text('p_timer', min > 15 ? `Oder stell auf dem Handy einen Timer auf ${spanne(min - 15)}.` : 'Geh jetzt zurück zum Auto.');
        $('p_gcal').href = 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: 'Parkzeit endet um ' + uhrzeit(parkplatz.bis), dates: icsZeit(parkplatz.bis - 900000) + '/' + icsZeit(parkplatz.bis) });
      }
    }
  }
  if (teil === 'not') {
    const alt = Math.round((performance.now() - zuletzt) / 1000);
    text('o_ort', demo ? 'Kein echter Standort' : m.la == null ? 'Standort noch unbekannt' : ortstext());
    text('o_info', demo ? 'Die Probefahrt ist erfunden. Starte die App mit GPS.' : m.la == null ? 'GPS sucht noch. Warte nicht darauf, ruf an.' :
      `Breite, Länge. Auf ${Math.round(m.genau ?? 0)} m genau${alt > 10 ? `, vor ${alt < 120 ? alt + ' Sekunden' : Math.round(alt / 60) + ' Minuten'} gemessen` : ''}.` + (m.kurs != null ? ` Zuletzt gefahren Richtung ${himmel(m.kurs)}.` : ''));
  }
}

/* ---------- Tag und Nacht ---------- */
function sonneHoch(la, lo, t = Date.now()) {          // Sonnenhöhe in Grad
  const d = t / 86400000 - 10957.5, g = (357.529 + .98560028 * d) * R, l = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, e = 23.439 * R;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dek = Math.asin(Math.sin(e) * Math.sin(l)), h = (18.697374558 + 24.06570982441908 * d) * 15 * R + lo * R - ra;
  return Math.asin(Math.sin(la * R) * Math.sin(dek) + Math.cos(la * R) * Math.cos(dek) * Math.cos(h)) / R;
}
function setzeModus() {
  const h = new Date().getHours(), tag = opt.modus === 'tag' || opt.modus === 'auto' && (m.la != null ? sonneHoch(m.la, m.lo) > -2 : h >= 7 && h < 19);
  document.body.classList.toggle('tag', tag);
}

/* ---------- Kurze Hinweise oben ---------- */
const hinweise = [];
let hinweisBis = 0;
function hinweis(t) { if (!hinweise.includes(t)) hinweise.push(t); }
function aktuellerHinweis(jetzt) {
  if (hinweisBis && jetzt > hinweisBis) { hinweise.shift(); hinweisBis = 0; }
  if (hinweise.length && !hinweisBis) hinweisBis = jetzt + 9000;
  return hinweise[0] ?? '';
}

/* ---------- Wetter von Open-Meteo ---------- */
let wetter = null, wetterZeit = -Infinity, wetterOrt = null, wetterLaeuft = false, wetterFehler = false, gewarnt = {};
const WETTERWORT = c => c === 0 ? 'Klar' : c <= 2 ? 'Leicht bewölkt' : c === 3 ? 'Bedeckt' : c === 45 || c === 48 ? 'Nebel' : [56, 57, 66, 67].includes(c) ? 'Gefrierender Regen' : c <= 55 ? 'Nieselregen' : c <= 65 ? 'Regen' : c <= 77 ? 'Schnee' : c <= 82 ? 'Regenschauer' : c <= 86 ? 'Schneeschauer' : 'Gewitter';
function wetterWarnungen(s) {                         // s: { t, r, c, b, w } = Temperatur, Regen mm, Code, Böen, Sicht m
  const w = [];
  if ([56, 57, 66, 67].includes(s.c) || s.t <= 1 && (s.r > 0 || [45, 48].includes(s.c))) w.push('Glättegefahr');
  else if (s.t <= 3) w.push('Frost, Glätte möglich');
  if (s.c >= 95) w.push('Gewitter');
  if (s.c >= 71 && s.c <= 77 || s.c === 85 || s.c === 86) w.push('Schnee');
  if (s.r >= 5 || [65, 82].includes(s.c)) w.push('Starkregen, Aquaplaning möglich');
  if (s.b >= 60) w.push(s.b >= 90 ? 'Schwerer Sturm' : 'Sturmböen');
  if ([45, 48].includes(s.c) || s.w != null && s.w < 500) w.push('Nebel');
  return w;
}
async function holeWetter(sofort) {
  if (demo || m.la == null || wetterLaeuft) return;
  const alt = performance.now() - wetterZeit, weit = wetterOrt ? Math.hypot(...versatz(wetterOrt[0], wetterOrt[1], m.la, m.lo)) : Infinity;
  if (!sofort && (alt < 60000 || alt < 900000 && weit < 15000)) return;
  wetterLaeuft = true; wetterZeit = performance.now();
  const ort = [m.la, m.lo], s = new AbortController(), uhr = setTimeout(() => s.abort(), 15000);
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${m.la.toFixed(2)}&longitude=${m.lo.toFixed(2)}&hourly=temperature_2m,precipitation,weather_code,wind_gusts_10m,visibility&forecast_hours=7&timezone=auto`, { signal: s.signal });
    if (!r.ok) throw Error(r.status);
    const h = (await r.json()).hourly;
    wetter = h.time.map((z, i) => ({ zeit: z.slice(11, 16), t: h.temperature_2m[i], r: h.precipitation[i] ?? 0, c: h.weather_code[i], b: h.wind_gusts_10m[i] ?? 0, w: h.visibility?.[i] ?? null }));
    wetterOrt = ort; wetterFehler = false;
    if (opt.wetter) for (const w of wetterWarnungen(wetter[0])) if (!(Date.now() - gewarnt[w] < 7200000)) { gewarnt[w] = Date.now(); hinweis(`${w}, ${Math.round(wetter[0].t)} °C`); piep(660); piep(880, .2); }
  } catch { wetterFehler = true; } finally { clearTimeout(uhr); wetterLaeuft = false; if (teil === 'wetter') zeigeWetter(); }
}
function zeigeWetter() {
  const w = wetter?.[0];
  text('w_jetzt', w ? Math.round(w.t) + ' °C' : '--');
  text('w_text', w ? `${WETTERWORT(w.c)}, Böen ${Math.round(w.b)} km/h` : demo ? 'In der Probefahrt gibt es kein echtes Wetter.' : wetterFehler ? 'Wetter konnte nicht geladen werden.' : 'Lädt, sobald GPS da ist.');
  const warn = [];
  for (const s of wetter ?? []) for (const x of wetterWarnungen(s)) if (!warn.some(y => y[0] === x)) warn.push([x, s === w ? 'jetzt' : 'ab ' + s.zeit + ' Uhr']);
  $('w_warnungen').replaceChildren(...(warn.length ? warn.map(([x, z]) => neu('li', `${x}, ${z}`)) : w ? [neu('li', 'Keine Gefahr in den nächsten 6 Stunden', 'gut')] : []));
  $('w_stunden').replaceChildren(...(wetter ?? []).map(s => { const l = neu('li'); l.append(neu('b', s.zeit), neu('span', WETTERWORT(s.c)), neu('span', s.r ? komma(s.r) + ' mm' : ''), neu('b', Math.round(s.t) + '°')); return l; }));
}
$('w_neu').onclick = () => holeWetter(true);

/* ---------- Tankstellen von Tankerkönig ---------- */
const SORTEN = { e5: 'Super E5', e10: 'Super E10', diesel: 'Diesel' };
const tanken = { sorte: 'e5', umkreis: 5, nach: 'preis', schluessel: '', ...hole('tanken', {}) };
let stationen = null, stationZeit = -Infinity, stationOrt = null;
$('g_schluessel').value = tanken.schluessel;
$('g_schluessel').onchange = e => { tanken.schluessel = e.target.value.trim(); merke('tanken', tanken); stationZeit = -Infinity; zeigeTanken(); };
$('g_umkreis').value = tanken.umkreis;
$('g_umkreis').onchange = e => { tanken.umkreis = +e.target.value; merke('tanken', tanken); stationZeit = -Infinity; };
const preis = p => p.toFixed(3).replace('.', ',') + ' €';
function wahlKnoepfe(id, auswahl, jetzt, setze) {
  $(id).replaceChildren(...Object.entries(auswahl).map(([k, n]) => { const b = neu('button', n); b.setAttribute('aria-pressed', k === jetzt); b.onclick = () => setze(k); return b; }));
}
function zeigeTanken() {
  wahlKnoepfe('g_sorte', SORTEN, tanken.sorte, k => { tanken.sorte = k; merke('tanken', tanken); zeigeTanken(); });
  wahlKnoepfe('g_nach', { preis: 'Günstigste', weit: 'Nächste' }, tanken.nach, k => { tanken.nach = k; merke('tanken', tanken); zeigeTanken(); });
  $('g_hilfe').open = !tanken.schluessel;
  const liste = (stationen ?? []).filter(s => s[tanken.sorte] > 0).sort((a, b) => b.isOpen - a.isOpen || (tanken.nach === 'preis' ? a[tanken.sorte] - b[tanken.sorte] || a.dist - b.dist : a.dist - b.dist));
  if (stationen) text('g_info', liste.length ? `${liste.length} Tankstellen mit ${SORTEN[tanken.sorte]}, Stand ${uhrzeit(stationen.zeit)} Uhr` : 'Keine Tankstelle mit dieser Sorte gefunden. Nimm einen größeren Umkreis.');
  $('g_liste').replaceChildren(...liste.slice(0, 40).map(s => {
    const li = neu('li', null, s.isOpen ? '' : 'zu'), a = neu('a', 'Route', 'knopf'), b = neu('button', 'In Rechner');
    a.href = `https://maps.apple.com/?daddr=${+s.lat},${+s.lng}`; a.target = '_blank'; a.rel = 'noopener';
    b.onclick = () => { setzeSprit('preis', komma(s[tanken.sorte], 3)); b.textContent = 'Übernommen'; };
    const d = neu('div'); d.append(neu('b', s.brand || s.name), neu('small', `${s.street ?? ''} ${s.houseNumber ?? ''}, ${s.place ?? ''}`.replace(/\s+/g, ' ').replace(' ,', ',')), neu('small', `${komma(+s.dist)} km entfernt${s.isOpen ? '' : ', geschlossen'}`));
    li.append(d, neu('b', preis(s[tanken.sorte]), 'preis'), a, b); return li;
  }));
}
$('g_laden').onclick = async () => {
  if (demo || m.la == null) return text('g_info', 'Dafür braucht die App echtes GPS.');
  if (!/^[0-9a-f-]{36}$/i.test(tanken.schluessel)) { $('g_hilfe').open = true; return text('g_info', 'Trag zuerst deinen Tankerkönig-Schlüssel ein.'); }
  if (performance.now() - stationZeit < 60000 && Math.hypot(...versatz(stationOrt[0], stationOrt[1], m.la, m.lo)) < 2000) return text('g_info', 'Die Preise sind noch keine Minute alt.');
  $('g_laden').disabled = true; text('g_info', 'Lade Preise');
  const ort = [m.la, m.lo];
  try {
    const r = await fetch('https://creativecommons.tankerkoenig.de/json/list.php?' + new URLSearchParams({ lat: m.la.toFixed(4), lng: m.lo.toFixed(4), rad: tanken.umkreis, sort: 'dist', type: 'all', apikey: tanken.schluessel })), j = await r.json();
    if (!j.ok) throw Error('api');
    stationen = j.stations ?? []; stationen.zeit = Date.now(); stationZeit = performance.now(); stationOrt = ort; zeigeTanken();
  } catch (e) { text('g_info', e.message === 'api' ? 'Tankerkönig hat die Abfrage abgelehnt. Prüf deinen Schlüssel.' : 'Preise konnten nicht geladen werden. Versuch es später noch einmal.'); }
  $('g_laden').disabled = false;
};

/* ---------- Profil, Punkte, Abzeichen ---------- */
const profil = { name: '', abz: {}, gruppe: '', stat: null, ...hole('profil', {}) };
const merkeProfil = () => merke('profil', profil);
function punkteFuer(f) {                              // 10 Punkte pro km, ruhig fahren zählt mehr
  const n = note(f);
  return n == null ? 0 : Math.round(f.weg * 10 * (n < 1.5 ? 1.5 : n < 2.5 ? 1.2 : n < 3.5 ? 1 : n < 4.5 ? .5 : 0));
}
function zaehle(s, f) {
  const n = note(f);
  s.km += f.weg; s.fahrten++; s.punkte += f.punkte ?? punkteFuer(f); s.laengste = Math.max(s.laengste, f.weg);
  if (n == null) return;
  s.noteKm += f.weg; s.noteSumme += n * f.weg;
  if (n <= 1.5) { s.sauber++; s.serie++; s.besteSerie = Math.max(s.besteSerie, s.serie); if (f.weg >= 5) s.butter++; } else s.serie = 0;
  if (f.weg >= 20 && !f.bremse && !f.gas && !f.kurve) s.ohneRuck++;
}
if (!profil.stat) { profil.stat = { km: 0, fahrten: 0, punkte: 0, laengste: 0, noteKm: 0, noteSumme: 0, sauber: 0, serie: 0, besteSerie: 0, butter: 0, ohneRuck: 0 }; for (const f of [...fahrten].reverse()) zaehle(profil.stat, f); }
const ABZEICHEN = [
  ['Erste Fahrt', '1 Fahrt speichern', s => s.fahrten, 1], ['Stammfahrer', '25 Fahrten', s => s.fahrten, 25], ['Dauergast', '100 Fahrten', s => s.fahrten, 100],
  ['Warmgefahren', '100 km gesamt', s => s.km, 100], ['Vielfahrer', '1000 km gesamt', s => s.km, 1000], ['Einmal durch Europa', '5000 km gesamt', s => s.km, 5000],
  ['Langstrecke', '100 km in einer Fahrt', s => s.laengste, 100], ['Butterweich', 'Note 1,5 oder besser auf 5 km', s => s.butter, 1], ['Ruhige Hand', '10 Fahrten mit Note 1,5 oder besser', s => s.sauber, 10],
  ['Serie', '5 saubere Fahrten am Stück', s => s.besteSerie, 5], ['Ohne Ruck', '20 km ohne hartes Manöver', s => s.ohneRuck, 1], ['Buchhalter', '5 Einträge im Tankbuch', () => tank.length, 5],
];
function pruefeAbzeichen(still) {
  for (const [n, , wert, ziel] of ABZEICHEN) if (!profil.abz[n] && wert(profil.stat) >= ziel) { profil.abz[n] = Date.now(); if (!still) { hinweis(`Neues Abzeichen: ${n}, +100 Punkte`); piep(880); piep(1175, .15); piep(1568, .3); } }
  merkeProfil();
}
const gesamtPunkte = () => profil.stat.punkte + 100 * Object.keys(profil.abz).length;
const RAENGE = [[0, 'Fahrschüler'], [500, 'Anfänger'], [2000, 'Fahrer'], [6000, 'Routinier'], [15000, 'Profi'], [40000, 'Meister'], [100000, 'Legende']];
const ganz = x => Math.round(x).toLocaleString('de');
const schnittNote = () => profil.stat.noteKm ? profil.stat.noteSumme / profil.stat.noteKm : null;
let fahrerTeil = 'punkte';
function zeigeProfil() {
  for (const b of $('fahrerteile').children) { const an = b.dataset.t === fahrerTeil; b.setAttribute('aria-pressed', an); $('f_' + b.dataset.t).hidden = !an; }
  const p = gesamtPunkte(), i = RAENGE.findLastIndex(r => p >= r[0]), n = RAENGE[i + 1], s = profil.stat, no = schnittNote();
  text('r_name', profil.name || 'Fahrer'); text('r_punkte', ganz(p)); text('r_rang', RAENGE[i][1] + (n ? `, noch ${ganz(n[0] - p)} Punkte bis ${n[1]}` : ''));
  $('r_balken').style.transform = `scaleX(${n ? ((p - RAENGE[i][0]) / (n[0] - RAENGE[i][0])).toFixed(3) : 1})`;
  $('r_werte').replaceChildren(...[['Kilometer', ganz(s.km)], ['Fahrten', ganz(s.fahrten)], ['Fahrstil', no ? komma(no) : '--']].map(([a, b]) => { const d = neu('div'); d.append(neu('span', a), neu('b', b)); return d; }));
  $('abzeichen').replaceChildren(...ABZEICHEN.map(([a, h, wert, ziel]) => {
    const da = profil.abz[a], li = neu('li', null, da ? 'da' : ''), w = Math.min(ziel, wert(s));
    li.append(neu('i'), neu('b', a), neu('small', da ? h : `${h} (${ganz(Math.floor(w))} von ${ganz(ziel)})`)); return li;
  }));
  if (fahrerTeil === 'rueck') zeigeRueck();
  if (fahrerTeil === 'liste') { zeigeGruppe(); holeListe(); }
}
$('fahrerteile').onclick = e => { if (e.target.dataset.t) { fahrerTeil = e.target.dataset.t; zeigeProfil(); $('fahrer').scrollTop = 0; } };
const putze = n => n.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
function setzeName(n) { n = putze(n); if (!n) return false; profil.name = n; merkeProfil(); $('name').value = $('r_eingabe').value = n; sende(); return true; }
$('name').value = $('r_eingabe').value = profil.name;
$('namefeld').hidden = !!profil.name;
$('r_eingabe').onchange = e => { if (!setzeName(e.target.value)) e.target.value = profil.name; zeigeProfil(); };

/* ---------- Rückblick: Woche und Monat ---------- */
let rueckArt = 'woche', rueckVor = 0;
function zeitraum(art, vor) {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (art === 'woche') { d.setDate(d.getDate() - (d.getDay() + 6) % 7 - 7 * vor); const e = new Date(d); e.setDate(e.getDate() + 7); return [d, e]; }
  d.setDate(1); d.setMonth(d.getMonth() - vor); const e = new Date(d); e.setMonth(e.getMonth() + 1); return [d, e];
}
const tagKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function bilanz(art, vor) {
  const [von, bis] = zeitraum(art, vor), f = fahrten.filter(x => x.start >= +von && x.start < +bis), tage = [];
  for (const d = new Date(von); d < bis; d.setDate(d.getDate() + 1)) tage.push({ d: new Date(d), km: 0 });
  let km = 0, zeit = 0, punkte = 0, nk = 0, ns = 0, lang = 0, beste = null;
  for (const x of f) {
    const n = note(x), t = tage.find(y => tagKey(y.d) === tagKey(new Date(x.start)));
    km += x.weg; zeit += x.zeit; punkte += x.punkte ?? punkteFuer(x); lang = Math.max(lang, x.weg); if (t) t.km += x.weg;
    if (n != null) { nk += x.weg; ns += n * x.weg; beste = beste == null ? n : Math.min(beste, n); }
  }
  const kurz = { day: 'numeric', month: 'short' };
  const titel = art === 'monat' ? von.toLocaleDateString('de', { month: 'long', year: 'numeric' }) : `${von.toLocaleDateString('de', kurz)} bis ${new Date(bis - 43200000).toLocaleDateString('de', kurz)}`;
  return { art, titel, von, zahl: f.length, km, zeit, punkte, note: nk ? ns / nk : null, lang, beste, tage };
}
function rueckWerte(b) { return [[komma(b.km) + ' km', 'Strecke'], [String(b.zahl), 'Fahrten'], [dauer(b.zeit) + ' h', 'Fahrzeit'], [ganz(b.punkte), 'Punkte'], [b.note ? komma(b.note) : '--', 'Fahrstil'], [komma(b.lang) + ' km', 'Längste Fahrt']]; }
function zeigeRueck() {
  wahlKnoepfe('k_art', { woche: 'Woche', monat: 'Monat' }, rueckArt, k => { rueckArt = k; rueckVor = 0; zeigeRueck(); });
  const b = bilanz(rueckArt, rueckVor), v = bilanz(rueckArt, rueckVor + 1), wort = rueckArt === 'woche' ? 'Woche' : 'Monat';
  text('k_titel', b.titel); $('k_vor').disabled = rueckVor === 0;
  $('k_werte').replaceChildren(...rueckWerte(b).map(([w, n]) => { const d = neu('div'); d.append(neu('span', n), neu('b', w)); return d; }));
  const u = b.km - v.km;
  text('k_vergleich', !b.zahl ? 'In dieser Zeit ist keine Fahrt gespeichert.' : !v.zahl ? '' : `${komma(Math.abs(u))} km ${u >= 0 ? 'mehr' : 'weniger'} als ${rueckArt === 'woche' ? 'in der Woche' : 'im Monat'} davor.`);
  const hoch = Math.max(1, ...b.tage.map(t => t.km)), br = 340 / b.tage.length;
  $('k_tage').setAttribute('aria-label', `Kilometer pro Tag, ${wort}`);
  $('k_tage').innerHTML = b.tage.map((t, i) => { const h = t.km / hoch * 92, x = i * br; return `<rect x="${x + br * .14}" y="${112 - Math.max(2, h)}" width="${br * .72}" height="${Math.max(2, h)}" rx="2" fill="var(--${t.km ? 'hell' : 'hoch'})"/>` + (rueckArt === 'woche' ? `<text x="${x + br / 2}" y="129" font-size="12">${t.d.toLocaleDateString('de', { weekday: 'short' }).slice(0, 2)}</text>${t.km ? `<text x="${x + br / 2}" y="${106 - h}" font-size="12">${t.km < 10 ? komma(t.km) : Math.round(t.km)}</text>` : ''}` : (i % 7 === 0 ? `<text x="${x + br / 2}" y="129" font-size="12">${i + 1}.</text>` : '')); }).join('');
  $('k_bild').disabled = !b.zahl;
}
$('k_zurueck').onclick = () => { rueckVor++; zeigeRueck(); };
$('k_vor').onclick = () => { rueckVor = Math.max(0, rueckVor - 1); zeigeRueck(); };
$('k_bild').onclick = () => { bildFahrt = { rueck: bilanz(rueckArt, rueckVor) }; $('b_fahrtopt').hidden = true; $('bilddialog').showModal(); neuesBild(); };
function maleRueck(x, b, farben, schreibe, H) {
  schreibe(b.art === 'woche' ? 'Meine Woche' : 'Mein Monat', 72, 420, `italic 700 104px ${H}`); schreibe(b.titel, 74, 486, `400 40px ${H}`, '#a3a8b0');
  const hoch = Math.max(1, ...b.tage.map(t => t.km)), br = 936 / b.tage.length, v = x.createLinearGradient(72, 0, 1008, 0); farben.forEach((w, i) => v.addColorStop(i / (farben.length - 1), w));
  b.tage.forEach((t, i) => { const h = Math.max(6, t.km / hoch * 520); x.fillStyle = t.km ? v : '#2b2f35'; x.fillRect(72 + i * br + br * .12, 1120 - h, br * .76, h); if (b.art === 'woche') schreibe(t.d.toLocaleDateString('de', { weekday: 'short' }).slice(0, 2), 72 + (i + .5) * br, 1170, `400 34px ${H}`, '#a3a8b0', 'center'); });
  rueckWerte(b).forEach(([w, t], i) => { const a = i % 2 ? 580 : 74, c = 1330 + Math.floor(i / 2) * 145; schreibe(w, a, c, `italic 700 76px ${H}`); schreibe(t, a, c + 46, `400 34px ${H}`, '#a3a8b0'); });
}

/* ---------- Rangliste über Firestore ---------- */
const netzAn = () => !!(VERBINDUNG.projekt && VERBINDUNG.schluessel);
let konto = hole('konto', null), marke1 = null, liste = null, listeZeit = -Infinity, listeArt = 'monat', listeNach = 'punkte', sendeUhr = 0;
async function json(url, o) { const r = await fetch(url, o); if (!r.ok) { const f = Error('http'); f.status = r.status; throw f; } return r.json(); }
async function anmelden() {                           // anonymes Konto, ohne E-Mail
  if (marke1 && marke1.bis > Date.now() + 60000) return marke1.token;
  const k = '?key=' + encodeURIComponent(VERBINDUNG.schluessel);
  if (konto) {
    try {
      const j = await json('https://securetoken.googleapis.com/v1/token' + k, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: konto.frisch }) });
      konto.frisch = j.refresh_token; merke('konto', konto); marke1 = { token: j.id_token, bis: Date.now() + j.expires_in * 1000 }; return marke1.token;
    } catch (e) { if (e.status !== 400) throw e; konto = null; }
  }
  const j = await json('https://identitytoolkit.googleapis.com/v1/accounts:signUp' + k, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"returnSecureToken":true}' });
  konto = { uid: j.localId, frisch: j.refreshToken }; merke('konto', konto); marke1 = { token: j.idToken, bis: Date.now() + j.expiresIn * 1000 }; return marke1.token;
}
async function speicher(g, zusatz, o = {}) {
  const t = await anmelden();
  return json(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(VERBINDUNG.projekt)}/databases/(default)/documents/gruppen/${g}/fahrer${zusatz ? '/' + konto.uid : '?pageSize=100'}`, { ...o, headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' } });
}
function meinEintrag() {
  const w = bilanz('woche', 0), mo = bilanz('monat', 0), r = x => Math.round(x * 10) / 10;
  return { name: profil.name, punkte: gesamtPunkte(), km: r(profil.stat.km), note: profil.stat.noteKm >= 20 ? r(schnittNote()) : 0, fahrten: profil.stat.fahrten, abz: Object.keys(profil.abz).length, wKey: tagKey(w.von), wPunkte: w.punkte, wKm: r(w.km), mKey: tagKey(mo.von).slice(0, 7), mPunkte: mo.punkte, mKm: r(mo.km) };
}
const eintragFelder = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? { stringValue: v } : { doubleValue: v }]));
const ausFeldern = d => ({ id: d.name.split('/').pop(), ...Object.fromEntries(Object.entries(d.fields ?? {}).map(([k, v]) => [k, 'stringValue' in v ? v.stringValue : Number(v.doubleValue ?? v.integerValue ?? 0)])) });
const schreibeEintrag = g => speicher(g, true, { method: 'PATCH', body: JSON.stringify({ fields: eintragFelder(meinEintrag()) }) });
function sende() { if (!netzAn() || !profil.gruppe || demo) return; clearTimeout(sendeUhr); sendeUhr = setTimeout(() => schreibeEintrag(profil.gruppe).then(() => { listeZeit = -Infinity; }).catch(() => {}), 1500); }
async function holeListe(sofort) {
  if (!netzAn() || !profil.gruppe || demo || !sofort && performance.now() - listeZeit < 30000) return;
  listeZeit = performance.now(); text('l_info', 'Lade Rangliste');
  try { await schreibeEintrag(profil.gruppe); liste = ((await speicher(profil.gruppe, false)).documents ?? []).map(ausFeldern); text('l_info', `Stand ${uhrzeit(Date.now())} Uhr`); }
  catch (e) { text('l_info', e.status === 403 ? 'Zugriff verweigert. Die Regeln bei Firebase stimmen noch nicht.' : 'Rangliste konnte nicht geladen werden.'); }
  zeigeListe();
}
function zeigeGruppe() {
  $('l_aus').hidden = netzAn(); $('l_ohne').hidden = !netzAn() || !!profil.gruppe; $('l_mit').hidden = !netzAn() || !profil.gruppe;
  text('l_code', profil.gruppe); zeigeListe();
}
function zeigeListe() {
  wahlKnoepfe('l_zeit', { woche: 'Woche', monat: 'Monat', gesamt: 'Gesamt' }, listeArt, k => { listeArt = k; zeigeListe(); });
  wahlKnoepfe('l_nach', { punkte: 'Punkte', km: 'Kilometer', note: 'Fahrstil' }, listeNach, k => { listeNach = k; if (k === 'note') listeArt = 'gesamt'; zeigeListe(); });
  $('l_zeit').hidden = listeNach === 'note';
  const e = meinEintrag(), wert = f => listeNach === 'note' ? f.note : listeArt === 'gesamt' ? f[listeNach] : listeArt === 'woche' ? (f.wKey === e.wKey ? f[listeNach === 'km' ? 'wKm' : 'wPunkte'] : 0) : f.mKey === e.mKey ? f[listeNach === 'km' ? 'mKm' : 'mPunkte'] : 0;
  const alle = (liste ?? []).map(f => ({ f, w: wert(f) || 0 })).sort((a, b) => listeNach === 'note' ? (a.w || 9) - (b.w || 9) : b.w - a.w);
  $('l_liste').replaceChildren(...alle.map(({ f, w }) => {
    const li = neu('li', null, f.id === konto?.uid ? 'ich1' : ''), platz = 1 + alle.filter(x => listeNach === 'note' ? (x.w || 9) < (w || 9) : x.w > w).length;
    li.append(neu('b', platz + '.'), neu('span', String(f.name ?? '').slice(0, 20) + (f.id === konto?.uid ? ' (du)' : '')), neu('b', listeNach === 'note' ? (w ? komma(w) : '--') : listeNach === 'km' ? komma(w) + ' km' : ganz(w)), neu('small', `${f.abz || 0} Abzeichen, ${f.fahrten || 0} Fahrten`)); return li;
  }));
}
const codeAus = t => (String(t).toUpperCase().match(/(?:GRUPPE=|^)\s*([A-Z2-9]{10})\s*$/) ?? [])[1] ?? '';
function trittBei(c) { profil.gruppe = c; merkeProfil(); liste = null; listeZeit = -Infinity; zeigeProfil(); }
$('l_neu').onclick = () => { const z = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; trittBei([...crypto.getRandomValues(new Uint8Array(10))].map(x => z[x % 32]).join('')); };
$('l_rein').onclick = () => { const c = codeAus($('l_eingabe').value); text('l_fehler', c ? '' : 'Der Code hat 10 Buchstaben und Ziffern.'); if (c) trittBei(c); };
$('l_einladen').onclick = e => {
  const b = e.currentTarget, t = `Fahr mit in meiner Rangliste im Fahrt-Cockpit: ${location.origin}${location.pathname}#gruppe=${profil.gruppe}\nGruppencode: ${profil.gruppe}`;
  if (navigator.share) navigator.share({ text: t }).catch(f => { if (f.name !== 'AbortError') kopiere(t, b); }); else kopiere(t, b);
};
$('l_frisch').onclick = () => holeListe(true);
function zweimal(id, frage, tun) {                    // erst fragen, beim zweiten Tippen ausführen
  const b = $(id), alt = b.textContent; let uhr = 0;
  b.onclick = () => { if (uhr) { clearTimeout(uhr); uhr = 0; b.textContent = alt; tun(); } else { b.textContent = frage; uhr = setTimeout(() => { uhr = 0; b.textContent = alt; }, 4000); } };
}
zweimal('l_raus', 'Wirklich verlassen?', async () => {
  try { clearTimeout(sendeUhr); await speicher(profil.gruppe, true, { method: 'DELETE' }); trittBei(''); } catch { text('l_info', 'Konnte deinen Eintrag nicht löschen. Versuch es mit Internet noch einmal.'); }
});
{ const c = codeAus(location.hash); if (c && c !== profil.gruppe) { $('l_eingabe').value = c; fahrerTeil = 'liste'; hinweis('Einladung erkannt: Tippe unten auf Profil'); } }

/* ---------- Unfallbericht ---------- */
const UNFALL = [['datum', 'Datum', 'date'], ['uhr', 'Uhrzeit', 'time'], ['ort', 'Ort', 'text', 1], ['verletzte', 'Verletzte? Wer?', 'text', 1],
  ['polizei', 'Polizei, Dienststelle', 'text'], ['akte', 'Aktenzeichen', 'text'],
  ['name', 'Name des anderen Fahrers', 'text', 1], ['tel', 'Telefon', 'tel'], ['kennzeichen', 'Kennzeichen', 'text'], ['anschrift', 'Anschrift', 'text', 1], ['versicherung', 'Versicherung', 'text'], ['vnr', 'Versicherungsnummer', 'text'],
  ['zeugen', 'Zeugen mit Telefon', 'area', 1], ['schaden', 'Schäden an beiden Autos', 'area', 1], ['hergang', 'Was ist passiert? Nur Fakten', 'area', 1]];
let unfall = hole('unfall', {}), fotos = [];
const fotoLager = new Promise(r => { try { const q = indexedDB.open('cockpit', 1); q.onupgradeneeded = () => q.result.createObjectStore('fotos', { keyPath: 'id' }); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch { r(null); } });
const lager = (modus, tun) => fotoLager.then(db => db && new Promise((r, x) => { const t = db.transaction('fotos', modus), q = tun(t.objectStore('fotos')); t.oncomplete = () => r(q.result); t.onerror = t.onabort = () => x(t.error); }));
lager('readonly', s => s.getAll()).then(f => { fotos = f ?? []; zeigeFotos(); }).catch(() => {});
$('u_felder').replaceChildren(...UNFALL.map(([k, n, art, breit]) => {
  const l = neu('label', n, breit ? 'breit' : ''), e = neu(art === 'area' ? 'textarea' : 'input'); if (art !== 'area') e.type = art; else e.rows = 3;
  e.id = 'u_' + k; e.autocomplete = 'off'; e.value = unfall[k] ?? ''; e.oninput = () => { unfall[k] = e.value; merke('unfall', unfall); }; l.append(e); return l;
}));
function unfallSetze(k, w) { unfall[k] = w; $('u_' + k).value = w; merke('unfall', unfall); }
$('u_hier').onclick = async () => {
  const d = new Date(); unfallSetze('datum', tagKey(d)); unfallSetze('uhr', d.toTimeString().slice(0, 5));
  if (demo || m.la == null) return text('u_info', 'Datum und Uhrzeit eingetragen. Für den Ort braucht die App echtes GPS.');
  const roh = ortstext(); unfallSetze('ort', roh); text('u_info', 'Suche Adresse');
  const a = await sucheAdresse().catch(() => ''); if (a && unfall.ort === roh) unfallSetze('ort', `${a} (${roh})`);
  text('u_info', a ? 'Ort, Datum und Uhrzeit eingetragen.' : 'Eingetragen. Die Adresse war nicht zu finden, die Koordinaten stehen drin.');
};
async function verkleinere(datei) {
  const u = URL.createObjectURL(datei), b = new Image(); b.src = u;
  try { await b.decode(); } finally { URL.revokeObjectURL(u); }
  const s = Math.min(1, 1800 / Math.max(b.naturalWidth, b.naturalHeight)), c = document.createElement('canvas'); c.width = b.naturalWidth * s; c.height = b.naturalHeight * s;
  c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); return new Promise(r => c.toBlob(r, 'image/jpeg', .85));
}
$('u_foto').onchange = async e => {
  const d = [...e.target.files]; e.target.value = ''; text('u_info', 'Speichere Fotos'); let fehlt = 0;
  for (const x of d) try { const daten = await (await verkleinere(x)).arrayBuffer(), f = { id: Date.now() + Math.random(), daten }; await lager('readwrite', s => s.put(f)); fotos.push(f); } catch { fehlt++; }
  text('u_info', fehlt ? `${fehlt} Foto konnte nicht gespeichert werden. Mach es mit der Kamera-App.` : 'Fotos gespeichert.'); zeigeFotos();
};
let fotoUrls = [];
function zeigeFotos() {
  fotoUrls.forEach(u => URL.revokeObjectURL(u)); fotoUrls = [];
  $('u_fotos').replaceChildren(...fotos.map((f, i) => {
    const d = neu('div'), b = neu('img'), x = neu('button', 'Löschen'), u = URL.createObjectURL(new Blob([f.daten], { type: 'image/jpeg' })); fotoUrls.push(u); b.src = u; b.alt = 'Unfallfoto ' + (i + 1);
    let sicher = false; x.onclick = async () => { if (!sicher) { sicher = true; x.textContent = 'Sicher?'; setTimeout(() => { sicher = false; x.textContent = 'Löschen'; }, 4000); return; } fotos = fotos.filter(y => y !== f); await lager('readwrite', s => s.delete(f.id)).catch(() => {}); zeigeFotos(); };
    d.append(b, x); return d;
  }));
}
const unfallText = () => 'Unfallbericht\n\n' + UNFALL.filter(([k]) => unfall[k]).map(([k, n, art]) => `${n}: ${art === 'date' ? unfall[k].split('-').reverse().join('.') : unfall[k]}`).join('\n');
$('u_teilen').onclick = async e => {
  const b = e.currentTarget, files = [new File([unfallText()], 'unfallbericht.txt', { type: 'text/plain' }), ...fotos.map((f, i) => new File([f.daten], `unfall-${i + 1}.jpg`, { type: 'image/jpeg' }))];
  try { if (navigator.canShare?.({ files })) return await navigator.share({ files }); if (navigator.share) return await navigator.share({ text: unfallText() }); } catch (f) { if (f.name === 'AbortError') return; }
  kopiere(unfallText(), b);
};
$('u_kopie').onclick = e => kopiere(unfallText(), e.currentTarget);
zweimal('u_neu', 'Alles löschen?', async () => { unfall = {}; merke('unfall', unfall); for (const [k] of UNFALL) $('u_' + k).value = ''; fotos = []; await lager('readwrite', s => s.clear()).catch(() => {}); zeigeFotos(); text('u_info', 'Bericht geleert.'); });

/* ---------- Bildschirm anlassen ---------- */
let wach = null;
async function haltWach() {
  if (!laeuft || document.visibilityState !== 'visible') return;
  audio?.resume().catch(() => {});
  try { if (!wach || wach.released) wach = await navigator.wakeLock?.request('screen'); } catch {}
}
document.addEventListener('visibilitychange', haltWach);

/* ---------- Starten ---------- */
function los(ohneIntro) {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; audio ??= new AudioContext(); audio.resume(); } catch {}
  $('start').hidden = true; laeuft = true; haltWach();
  if (!opt.intro || ohneIntro) { schwenk = performance.now(); return; }
  const i = $('intro'); i.hidden = false; motorklang();
  const weg = () => { if (i.hidden) return; i.hidden = true; clearTimeout(uhr); schwenk = performance.now(); };
  const uhr = setTimeout(weg, matchMedia('(prefers-reduced-motion:reduce)').matches ? 1700 : 3800);
  i.onclick = weg;
}
function fehler(t) { $('intro').hidden = true; text('fehler', t); $('fehler').hidden = false; $('start').hidden = false; laeuft = false; }
let wache = null;
const starte = ohneIntro => {
  $('fehler').hidden = true;
  if (!ohneIntro && !profil.name && !setzeName($('name').value)) { $('name').focus(); return fehler('Gib zuerst deinen Namen ein.'); }
  if (!navigator.geolocation) return fehler('Dieser Browser hat kein GPS.');
  los(ohneIntro);
  if (wache != null) navigator.geolocation.clearWatch(wache);
  wache = navigator.geolocation.watchPosition(position, e => {
    if (e.code !== 1) return;                         // kein Empfang: weiter suchen
    fehler(vorschau() ? 'In dieser Vorschau ist GPS gesperrt. Nimm die Probefahrt oder öffne die App über deine GitHub-Adresse.'
      : 'GPS ist nicht erlaubt. iPhone: Einstellungen, Datenschutz, Ortungsdienste, Safari-Websites auf „Beim Verwenden“. Dann neu laden.');
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
};
$('motor').onclick = () => starte(false);
$('sos').onclick = () => { teil = 'not'; zeige('auto'); if (vorschau()) { $('start').hidden = true; } else starte(true); };
$('probe').onclick = () => {
  demo = true; demoStart = Date.now(); fahrt = leer(); spur.length = 0; letzte = null; parkplatz = null; if (limitWahl === 'auto') setzeAuto(50);
  los();
  const P = [[0, 0], [3, 0], [9, 48], [14, 50], [17, 62], [22, 61], [25, 47], [31, 49], [35, 0], [44, 0]], t0 = performance.now();
  let la = 48.1755, lo = 11.5518, kurs = 40, alt = 0;
  const tick = () => {
    const t = (performance.now() - t0) / 1000, r = t % 44, i = P.findIndex(p => p[0] > r), [t1, v1] = P[i - 1], [t2, v2] = P[i];
    const v = v1 + (v2 - v1) * (r - t1) / (t2 - t1), dt = t - alt; alt = t;
    if (v > 5) kurs = (kurs + Math.sin(t * .7) * 16 * dt + 360) % 360;
    la += v / 3.6 * dt * Math.cos(kurs * R) / 111195; lo += v / 3.6 * dt * Math.sin(kurs * R) / 111195 / Math.cos(la * R);
    messwert(v, performance.now(), { la, lo, kurs, hoehe: 515 + 4 * Math.sin(t / 20) });
  };
  tick(); setInterval(tick, 500);
};

if (!demo) alteFahrt();
pruefeAbzeichen(true); setzeModus();
setzeDesign(); baueInstrumente(); zeigeLimit(); zeigeOptionen(); zeigeModi(); zeige('tacho'); requestAnimationFrame(bild);
if ('serviceWorker' in navigator && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
