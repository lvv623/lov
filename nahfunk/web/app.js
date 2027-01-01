{
const $ = id => document.getElementById(id);
const DEMO = document.documentElement.dataset.quelle === 'demo';
const MAX_DB = 65;
const mhz = f => f.toFixed(4).replace('.', ',');
const merke = (k, v) => { try { localStorage.setItem('nahfunk-' + k, JSON.stringify(v)); } catch {} };
const hole = (k, sonst) => { try { return JSON.parse(localStorage.getItem('nahfunk-' + k)) ?? sonst; } catch { return sonst; } };

/* Ansichten */
const ansichten = ['live', 'verlauf', 'aufbau'];
function zeigeAnsicht() {
  const a = ansichten.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'live';
  for (const x of ansichten) $(x).hidden = x !== a;
  for (const l of document.querySelectorAll('nav a'))
    l.hash === '#' + a ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current');
  document.body.dataset.ansicht = a;
  if (a === 'verlauf') maleVerlauf();
}
addEventListener('hashchange', zeigeAnsicht);

/* Alarmschwelle */
let schwelle = hole('schwelle', 30);
function zeigeSchwelle() {
  $('schwelle').value = schwelle;
  $('schwellenwert').textContent = schwelle + ' dB';
}
$('schwelle').addEventListener('input', e => { schwelle = +e.target.value; merke('schwelle', schwelle); zeigeSchwelle(); });

/* Ton: Browser erlauben ihn erst nach einem Tippen */
let audio = null, tonAn = false, naechster = 0;
function piep(hz, dauer = .12, wann = 0) {
  if (!tonAn || audio?.state !== 'running') return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + wann;
  o.type = 'square'; o.frequency.value = hz;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.35, t + .01);
  g.gain.setValueAtTime(.35, t + dauer - .02);
  g.gain.linearRampToValueAtTime(0, t + dauer);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dauer);
}
function zeigeTon() {
  const laeuft = tonAn && audio?.state === 'running';
  $('ton').textContent = laeuft ? 'Ton ist an' : tonAn ? 'Ton fortsetzen' : 'Ton einschalten';
  $('ton').setAttribute('aria-pressed', laeuft);
}
$('ton').addEventListener('click', async () => {
  if (tonAn && audio.state === 'running') tonAn = false;
  else {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone: auch bei Stummschalter
      audio ??= new AudioContext();
      audio.onstatechange = zeigeTon;
      tonAn = true;
      await audio.resume();
      piep(880);
    } catch { tonAn = false; }
  }
  zeigeTon(); haltWach();
});

/* Bildschirm anlassen, wo der Browser es erlaubt (nur über https) */
let wach = null;
async function haltWach() {
  if (document.visibilityState !== 'visible') return;
  try { if (!wach || wach.released) wach = await navigator.wakeLock?.request('screen'); } catch {}
}
document.addEventListener('visibilitychange', () => { haltWach(); if (tonAn) audio.resume().catch(() => {}); });

/* Verlauf */
let eintraege = DEMO ? [] : hole('verlauf', []);
function notiere(kanaele) {
  const jetzt = Date.now();
  let neu = false;
  for (const k of kanaele) {
    const e = eintraege.find(e => e.f === k.f && jetzt - e.bis < 30000);
    if (e) { e.bis = jetzt; if (k.db > e.db) { e.db = k.db; neu = true; } }
    else { eintraege.unshift({ f: k.f, von: jetzt, bis: jetzt, db: k.db }); neu = true; }
  }
  if (!neu) return;
  eintraege = eintraege.slice(0, 200);
  if (!DEMO) merke('verlauf', eintraege);
  if (!$('verlauf').hidden) maleVerlauf();
}
function maleVerlauf() {
  $('leer').hidden = eintraege.length > 0;
  $('loeschen').hidden = !eintraege.length;
  $('eintraege').replaceChildren(...eintraege.map(e => {
    const li = document.createElement('li'), d = new Date(e.von);
    const tag = d.toDateString() === new Date().toDateString() ? '' : d.toLocaleDateString('de', { day: '2-digit', month: '2-digit' }) + ' ';
    for (const [art, text] of [['span', tag + d.toLocaleTimeString('de')], ['span', mhz(e.f) + ' MHz'], ['b', Math.round(e.db) + ' dB']])
      li.appendChild(document.createElement(art)).textContent = text;
    return li;
  }));
}
$('loeschen').addEventListener('click', () => { eintraege = []; if (!DEMO) merke('verlauf', []); maleVerlauf(); });

/* Live-Anzeige */
const nadeln = new Map();
const linie = $('nadeln').appendChild(document.createElement('hr'));
let lageVorher = '', skalaVorher = '';
function setze(id, text) { if ($(id).textContent !== text) $(id).textContent = text; }

function zeige(s) {
  const k = s.ok ? s.kanaele : [], top = k[0];
  const lage = !s.ok ? 'aus' : !top ? 'ruhe' : top.db >= schwelle ? 'stark' : 'signal';
  document.body.dataset.lage = lage;
  setze('status', !s.ok ? 'Kein Empfang' : DEMO ? 'Demo, Testdaten' : s.simulation ? 'Simulation, Testdaten' : 'Empfang läuft');
  setze('wort', { aus: 'Kein Empfang', ruhe: 'Ruhe', signal: 'Signal', stark: 'Stark' }[lage]);
  setze('satz', lage === 'aus' ? s.fehler
    : s.uebersteuert ? 'Der Empfänger ist übersteuert oder gestört. Stell die Verstärkung niedriger.'
    : lage === 'ruhe' ? 'Gerade sendet kein Funkgerät in Reichweite.'
    : (k.length === 1 ? 'Ein Kanal aktiv' : k.length + ' Kanäle aktiv') + ', der stärkste auf ' + mhz(top.f) + ' MHz.');

  const von = s.von ?? 380, bis = s.bis ?? 385;
  if (skalaVorher !== von + '-' + bis) {
    skalaVorher = von + '-' + bis;
    $('zahlen').replaceChildren(...Array.from({ length: 6 }, (_, i) => {
      const e = document.createElement('span');
      e.textContent = +(von + (bis - von) * i / 5).toFixed(2) + '';
      return e;
    }));
  }
  const hoehe = db => Math.min(100, Math.max(3, db / MAX_DB * 100)) + '%';
  linie.style.bottom = hoehe(schwelle);
  for (const x of k) {
    let n = nadeln.get(x.f);
    if (!n) { n = $('nadeln').appendChild(document.createElement('i')); n.style.left = (x.f - von) / (bis - von) * 100 + '%'; nadeln.set(x.f, n); }
    n.style.height = hoehe(x.db);
  }
  for (const [f, n] of nadeln) if (!k.some(x => x.f === f)) { n.remove(); nadeln.delete(f); }

  $('kanaele').replaceChildren(...k.slice(0, 3).map(x => {
    const li = document.createElement('li');
    li.appendChild(document.createElement('div')).textContent = mhz(x.f) + ' MHz';
    li.appendChild(document.createElement('span')).appendChild(document.createElement('i')).style.width = hoehe(x.db);
    li.appendChild(document.createElement('b')).textContent = Math.round(x.db) + ' dB';
    return li;
  }));

  notiere(k);
  const jetzt = performance.now();
  if (lage === 'stark' && jetzt >= naechster) {       // je stärker, desto schneller und höher
    const r = Math.min(1, (top.db - schwelle) / 25);
    piep(760 + 600 * r);
    naechster = jetzt + 1300 - 900 * r;
  }
  if (lage === 'aus' && lageVorher && lageVorher !== 'aus') { piep(330, .2); piep(220, .3, .25); }
  lageVorher = lage;
}

/* Quelle: der Pi oder die Demo */
function verbinde() {
  let quelle, zuletzt = performance.now();
  const start = () => {
    quelle?.close();
    quelle = new EventSource('api/live');
    quelle.onmessage = e => { zuletzt = performance.now(); zeige(JSON.parse(e.data)); };
  };
  start();
  let versuch = performance.now();
  setInterval(() => {
    const jetzt = performance.now();
    if (jetzt - zuletzt < 2500) return;
    zeige({ ok: false, fehler: 'Keine Verbindung zum Pi. Ist das Handy im richtigen WLAN?' });
    if (jetzt - versuch > 5000) { versuch = jetzt; start(); }
  }, 500);
}
function demo() {
  const auftritte = [[2, 11, 380.4125, 24], [5, 19, 383.0875, 54], [9, 17, 381.7625, 36], [25, 33, 384.2375, 22]], runde = 38;
  const start = performance.now() - 5500;
  const tick = () => {
    const t = (performance.now() - start) / 1000 % runde;
    zeige({ ok: true, von: 380, bis: 385, kanaele: auftritte.filter(a => t > a[0] && t < a[1])
      .map(([a, b, f, db]) => ({ f, db: Math.max(4, db * Math.sin(Math.PI * (t - a) / (b - a)) + Math.sin(t * 9 + f) * 1.5) }))
      .sort((x, y) => y.db - x.db) });
  };
  tick(); setInterval(tick, 200);
}

$('kopieren').addEventListener('click', async e => {
  const knopf = e.currentTarget;
  try { await navigator.clipboard.writeText($('befehl').textContent); knopf.textContent = 'Kopiert'; }
  catch { getSelection().selectAllChildren($('befehl')); knopf.textContent = 'Markiert, jetzt kopieren'; }
  setTimeout(() => { knopf.textContent = 'Befehle kopieren'; }, 2500);
});

zeigeSchwelle(); zeigeTon(); zeigeAnsicht(); haltWach();
DEMO ? demo() : verbinde();
}
