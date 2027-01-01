{
const $ = id => document.getElementById(id);
const hole = (k, s) => { try { return JSON.parse(localStorage.getItem('cockpit-' + k)) ?? s; } catch { return s; } };
const merke = (k, v) => { try { localStorage.setItem('cockpit-' + k, JSON.stringify(v)); } catch {} };
const text = (id, t) => { if ($(id).textContent !== String(t)) $(id).textContent = t; };
const komma = (x, n = 1) => x.toFixed(n).replace('.', ',');
const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
const neu = (art, t, klasse) => { const e = document.createElement(art); if (t != null) e.textContent = t; if (klasse) e.className = klasse; return e; };

/* ---------- Einstellungen ---------- */
const opt = { ton: true, toleranz: 3, vorwarnung: true, farbe: 'weiss', max: 260, gewicht: 1600, ...hole('opt', {}) };
const OPTIONEN = [
  ['ton', 'Warnton', 'Piept, wenn du zu schnell bist'],
  ['toleranz', 'Alarm ab', 'So weit über dem Limit', { 0: 'sofort', 3: '+3 km/h', 5: '+5 km/h', 10: '+10 km/h' }],
  ['vorwarnung', 'Leuchtleiste', 'Füllt sich kurz vor dem Limit'],
  ['farbe', 'Beleuchtung', 'Farbe der Skalen', { weiss: 'Weiß', amber: 'Bernstein', blau: 'Hellblau' }],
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
  $('u' + n).innerHTML = `<svg viewBox="-101 -101 202 202" role="img" aria-label="${titel}"><defs>
    <linearGradient id="c${n}" x2="0" y2="1"><stop stop-color="#e9ecef"/><stop offset=".4" stop-color="#4b5057"/><stop offset=".62" stop-color="#26292e"/><stop offset="1" stop-color="#9aa0a8"/></linearGradient>
    <radialGradient id="f${n}"><stop offset=".3" stop-color="#17191d"/><stop offset="1" stop-color="#060708"/></radialGradient>
    <linearGradient id="n${n}" x2="0" y2="1"><stop stop-color="#ff2a1f"/><stop offset=".62" stop-color="#ff2a1f"/><stop offset=".7" stop-color="#ff2a1f" stop-opacity="0"/></linearGradient></defs>
    <circle r="98" fill="url(#f${n})" stroke="url(#c${n})" stroke-width="3"/>
    <path id="b${n}" fill="none" stroke="#ee2737" stroke-width="4"/>${s}
    <g id="n_${n}" transform="rotate(-135)"><path d="M-3.200 0L-1 -90H1L3.200 0z" fill="url(#n${n})"/></g>
    <circle r="43" fill="#0a0b0d" stroke="#2b2f35"/>
    <text class="d" id="z${n}" y="13" font-size="42">0</text><text class="k" y="27">${einheit}</text>
    <g transform="translate(-10 -35) skewX(-18)"><path fill="#6cb8e8" d="M0 0h7v4H0z"/><path fill="#2561bd" d="M7 0h7v4H7z"/><path fill="#ee2737" d="M14 0h7v4h-7z"/></g></svg>`;
}
function baueInstrumente() {
  instrument(1, opt.max, opt.max === 180 ? 5 : 10, opt.max === 330 ? 30 : 20, 10, 'km/h', 'Tacho');
  instrument(2, 400, 10, 50, 10, 'PS, geschätzt', 'Leistung');
}
$('gfeld').innerHTML = `<svg viewBox="-150 -104 300 208" role="img" aria-label="G-Kräfte"><g fill="none" stroke="#3a3f47"><circle r="96"/><circle r="64"/><circle r="32"/><path d="M-96 0H96M0 -96V96"/></g>
  <g font-size="10" style="--ziffer:#a3a8b0"><text x="122" y="4">Kurve</text><text x="-122" y="4">Kurve</text><text x="52" y="-90">Gas</text><text x="58" y="98">Bremse</text><text x="39" y="-4">0,3</text><text x="71" y="-4">0,6</text></g>
  <polyline id="gspur" fill="none" stroke="#6cb8e8" stroke-width="3" stroke-linejoin="round" opacity=".55"/><circle id="gball" r="9" fill="#ee2737" stroke="#fff" stroke-width="2.500"/></svg>`;
$('led').innerHTML = Array.from({ length: 15 }, (_, i) => `<i style="--c:var(--${i < 5 ? 'hell' : i < 10 ? 'blau' : 'rot'})"></i>`).join('');
const leds = [...$('led').children];

/* ---------- Zustand ---------- */
const leer = () => ({ weg: 0, zeit: 0, max: 0, start: 0 });
let fahrt = { ...leer(), ...hole('fahrt', {}) };
const m = { v: 0, laengs: 0, quer: 0, ps: 0, la: null, lo: null, kurs: null, hoehe: null };   // letzter Messwert
const a = { v: 0, laengs: 0, quer: 0, ps: 0 };                                               // gleitende Anzeige
let spitze = { gas: 0, bremse: 0, quer: 0, ps: 0 };
let letzte = null, zuletzt = 0, laeuft = false, demo = false, alarm = false, schwenk = 0;
const verlauf = [], gspur = [], spur = [];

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
    sprint(letzte.v, kmh, letzte.t, t);
  }
  fahrt.max = Math.max(fahrt.max, kmh);
  m.v = kmh;
  if (ort.la != null) { m.la = ort.la; m.lo = ort.lo; }
  if (ort.hoehe != null) m.hoehe = ort.hoehe;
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
  messwert((v ?? 0) * 3.6, t, { la, lo, kurs, hoehe: altitude });
}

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
  linie = L.polyline(spur, { color: '#6cb8e8', weight: 6 }).addTo(karte);
  ich = L.marker([0, 0], { icon: L.divIcon({ className: 'ich', iconSize: [40, 40], html: '<svg width="40" height="40" viewBox="-20 -20 40 40"><path d="M0 -18L13 15L0 8L-13 15z" fill="#ee2737" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/></svg>' }), interactive: false });
  blitzEbene = L.layerGroup().addTo(karte);
  karte.on('dragstart', () => { folgen = false; });
  karteNeu(); zeigeBlitzer();
}
function karteNeu() {
  if (m.la == null) return;
  const e = spur[spur.length - 1];
  if (!e || Math.hypot(...versatz(e[0], e[1], m.la, m.lo)) > 12) { spur.push([m.la, m.lo]); if (spur.length > 5000) spur.shift(); linie?.setLatLngs(spur); }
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
  }
  if (!demo && laeuft) merke('fahrt', fahrt);
  const t = demo ? 'Probefahrt, kein echtes Tempo' : laeuft && !zuletzt ? 'Suche GPS, am besten unter freiem Himmel' : laeuft && !signal ? 'GPS-Signal weg' : '';
  $('meldung').hidden = !t || !$('mehr').hidden; text('meldung', t);
  if (!$('karte').hidden && !kacheln && kachelFehler) { kachelFehler = 0; if (!blitzer) text('blitzinfo', vorschau() ? 'Kartenbilder sind in dieser Vorschau gesperrt. Die echte Karte kommt über deine GitHub-Adresse.' : 'Karte lädt nicht. Prüf deine Internetverbindung.'); }
}
function maleKurve(jetzt) {
  const s = $('kurve'), b = s.clientWidth, h = s.clientHeight;
  if (!b || !h) return;
  const top = Math.max(60, Math.ceil(Math.max(0, ...verlauf.map(x => x[1])) / 20) * 20), y = v => h - 3 - v / top * (h - 8), x = t => 32 + (b - 32) * (1 - (jetzt - t) / 120000);
  s.setAttribute('viewBox', `0 0 ${b} ${h}`);
  const p = verlauf.map(([t, v]) => `${x(t).toFixed(1)} ${y(v).toFixed(1)}`).join('L');
  s.innerHTML = `<path d="M32 ${y(top)}H${b}M32 ${y(top / 2)}H${b}M32 ${y(0)}H${b}" stroke="#2b2f35"/><g font-size="12" style="--ziffer:#a3a8b0"><text x="13" y="${y(top) + 9}">${top}</text><text x="13" y="${y(0)}">0</text></g>${p ? `<path d="M${p}" fill="none" stroke="#6cb8e8" stroke-width="3" stroke-linejoin="round"/>` : ''}`;
}

/* ---------- Bedienung ---------- */
function zeige(seite) {
  for (const b of document.querySelectorAll('nav button')) {
    const an = b.dataset.s === seite;
    $(b.dataset.s).hidden = !an; an ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
  }
  if (seite === 'karte') { baueKarte(); karte?.invalidateSize(); karteNeu(); blitzStand = ''; zeigeBlitzer(); }
  if (seite === 'mehr') zeigeFahrten();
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
  document.body.dataset.farbe = opt.farbe;
  $('optionen').replaceChildren(...OPTIONEN.map(([k, name, hilfe, auswahl]) => {
    const z = neu('div', null, 'opt'), l = z.appendChild(neu('label', name));
    l.htmlFor = 'o_' + k; if (hilfe) l.append(neu('small', hilfe));
    let e;
    const setze = w => { opt[k] = w; merke('opt', opt); if (k === 'max') { baueInstrumente(); zeigeLimit(); } document.body.dataset.farbe = opt.farbe; };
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
    const li = neu('li'), d = new Date(f.start);
    li.append(neu('b', d.toLocaleDateString('de', { weekday: 'short', day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('de', { hour: '2-digit', minute: '2-digit' })),
      neu('b', komma(f.weg) + ' km'), neu('small', `${dauer(f.zeit)} h, Schnitt ${schnitt(f)}, max ${Math.round(f.max)} km/h`));
    return li;
  }));
}
$('ende').onclick = () => {
  if (!demo && fahrt.weg > .1) { fahrten = [{ ...fahrt, start: fahrt.start || Date.now() }, ...fahrten].slice(0, 100); merke('fahrten', fahrten); }
  fahrt = leer(); spitze = { gas: 0, bremse: 0, quer: 0, ps: 0 }; spur.length = 0; linie?.setLatLngs([]);
  if (!demo) merke('fahrt', fahrt);
  zeigeFahrten(); text('ende', 'Beendet'); setTimeout(() => text('ende', 'Fahrt beenden'), 1800);
};
$('spiegel').onclick = () => { $('hud').hidden = false; };
$('hud').onclick = () => { $('hud').hidden = true; };

/* ---------- Bildschirm anlassen ---------- */
let wach = null;
async function haltWach() {
  if (!laeuft || document.visibilityState !== 'visible') return;
  audio?.resume().catch(() => {});
  try { if (!wach || wach.released) wach = await navigator.wakeLock?.request('screen'); } catch {}
}
document.addEventListener('visibilitychange', haltWach);

/* ---------- Starten ---------- */
function los() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; audio ??= new AudioContext(); audio.resume(); } catch {}
  $('start').hidden = true; laeuft = true; schwenk = performance.now(); haltWach();
}
function fehler(t) { text('fehler', t); $('fehler').hidden = false; $('start').hidden = false; laeuft = false; }
let wache = null;
$('motor').onclick = () => {
  $('fehler').hidden = true;
  if (!navigator.geolocation) return fehler('Dieser Browser hat kein GPS.');
  los();
  if (wache != null) navigator.geolocation.clearWatch(wache);
  wache = navigator.geolocation.watchPosition(position, e => {
    if (e.code !== 1) return;                         // kein Empfang: weiter suchen
    fehler(vorschau() ? 'In dieser Vorschau ist GPS gesperrt. Nimm die Probefahrt oder öffne die App über deine GitHub-Adresse.'
      : 'GPS ist nicht erlaubt. iPhone: Einstellungen, Datenschutz, Ortungsdienste, Safari-Websites auf „Beim Verwenden“. Dann neu laden.');
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
};
$('probe').onclick = () => {
  demo = true; fahrt = leer(); letzte = null; if (limitWahl === 'auto') setzeAuto(50);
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

baueInstrumente(); zeigeLimit(); zeigeOptionen(); zeigeModi(); zeige('tacho'); requestAnimationFrame(bild);
if ('serviceWorker' in navigator && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
