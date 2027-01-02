import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright fehlt: npm i --no-save playwright && npx playwright install chromium');
  process.exit(1);
}
const URL_ = process.env.E2E_URL ?? 'http://localhost:8787';
const shots = resolve(dirname(fileURLToPath(import.meta.url)), 'shots');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const ok = (v, m) => {
  if (!v) throw new Error(m);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, m, ms = 15_000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const v = await f();
    if (v) return v;
    await wait(80);
  }
  throw new Error(`Zeit abgelaufen: ${m}`);
};
const S = (p, n) => p.screenshot({ path: `${shots}/${n}.png` });
const top = '.screen:not(.leave)';
const tap = (p, sel) => p.click(`${top} ${sel}`);
const view = (p, f, a) => p.evaluate(f, a);
const live = (p) => p.evaluate(() => {
  const d = window.__av?.scene.driver;
  return d ? { phase: d.view.phase, you: d.you, rtt: d.rtt, f: d.view.f.map((f) => ({ x: f.x, y: f.y, hp: f.hp, st: f.st, out: f.out, kills: f.kills })) } : null;
});

async function page({ mobile = false, url = URL_, settings = {}, size } = {}) {
  const c = await browser.newContext({ viewport: size ?? (mobile ? { width: 844, height: 390 } : { width: 1280, height: 720 }), locale: 'de-DE', hasTouch: mobile, isMobile: mobile, permissions: ['microphone'] });
  const p = await c.newPage();
  p.setDefaultTimeout(12_000);
  p.on('pageerror', (e) => errors.push(`${e.message}\n${e.stack?.split('\n').slice(1, 4).join('\n')}`));
  p.on('console', (m) => m.type() === 'error' && !/Failed to load resource|WebSocket|ERR_/.test(m.text()) && errors.push(m.text()));
  await c.addInitScript((s) => localStorage.getItem('afterverse.settings') || localStorage.setItem('afterverse.settings', JSON.stringify(s)), { resolution: 50, ...settings });
  await p.goto(`${url}/?e2e`);
  return p;
}
async function player(name, o) {
  const p = await page(o);
  await p.click('text=Als Gast spielen');
  await p.waitForSelector('.modal input');
  await p.fill('.modal input', name);
  await p.click('.modal .primary');
  await p.waitForSelector('.modal', { state: 'detached' });
  await p.waitForSelector(`text=${name}`);
  return p;
}
const nav = (p, n) => p.click(`${top} .mainnav button:has-text("${n}")`);
const back = async (p) => {
  await tap(p, '.bar .back');
  await wait(350);
};
const uid = Math.random().toString(36).slice(2, 6);

async function lobbyPair(a, b) {
  await nav(a, 'Spielen');
  await tap(a, '[data-k=private]');
  const code = (await a.textContent(`${top} .codebox b`)).trim();
  ok(/^[A-Z0-9]{5}$/.test(code), `Code ${code}`);
  await nav(b, 'Spielen');
  await b.click('text=Code eingeben');
  await b.fill('.modal input', code.toLowerCase());
  await b.click('.modal .primary');
  await b.waitForSelector(`${top} .teamcol`);
  return code;
}
/** Läuft zum Gegner und schlägt zu; liefert den gemessenen Schaden. */
async function brawl(p, ms) {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const v = await live(p);
    if (!v || v.phase !== 1) {
      await wait(100);
      if (v?.phase === 3) return;
      continue;
    }
    const me = v.f[v.you];
    const o = v.f.filter((_, i) => i !== v.you).sort((x, y) => Math.abs(x.x - me.x) - Math.abs(y.x - me.x))[0];
    const k = o.x > me.x ? 'KeyD' : 'KeyA';
    await p.keyboard.down(k);
    await wait(Math.min(400, Math.max(40, (Math.abs(o.x - me.x) - 60) * 2)));
    await p.keyboard.up(k);
    for (const a of ['KeyJ', 'KeyJ', 'KeyK']) {
      await p.keyboard.press(a);
      await wait(90);
    }
  }
}

async function menus(mobile) {
  const p = await player(`${mobile ? 'Mo' : 'De'}${uid}`, { mobile, settings: { resolution: 100 } });
  const pre = mobile ? 'mobile' : 'desktop';
  await wait(1200);
  await S(p, `${pre}-home`);
  await tap(p, '[data-k=gift]');
  await p.click('.modal [data-k=daily]');
  await until(() => view(p, () => window.__av.state.me.shards === 350), 'Tagesbelohnung gutgeschrieben');
  await p.click('.modal header button');
  await p.waitForSelector('.modal', { state: 'detached' });
  for (const [n, id] of [['Spielen', 'play'], ['Kämpfer', 'characters'], ['Shop', 'shop'], ['Inventar', 'inventory'], ['Rangliste', 'ladder'], ['Turniere', 'tournaments'], ['Map-Editor', 'editor']]) {
    await nav(p, n);
    await p.waitForSelector(`[data-screen=${id}]:not(.leave)`);
    await wait(id === 'characters' ? 1300 : 600);
    await S(p, `${pre}-${id}`);
    // Nichts darf seitlich aus dem Bildschirm ragen.
    const over = await view(p, () => [...document.querySelectorAll('.screen:not(.leave) button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.right > innerWidth + 2 || r.left < -2); }).map((b) => b.textContent));
    ok(!over.length, `${id}: ragt hinaus: ${over}`);
    await back(p);
  }
  for (const [k, id] of [['friends', 'friends'], ['chat', 'chat'], ['gear', 'settings'], ['who', 'profile']]) {
    await tap(p, `[data-k=${k}]`);
    await p.waitForSelector(`[data-screen=${id}]:not(.leave)`);
    await wait(500);
    await S(p, `${pre}-${id}`);
    if (id === 'settings')
      for (const n of ['Ton', 'Steuerung', 'Touch', 'Sprache & Zugang', 'Konto']) {
        await p.click(`${top} .tabs button:has-text("${n}")`);
        await wait(200);
        await S(p, `${pre}-settings-${n.slice(0, 5)}`);
      }
    if (id === 'profile')
      for (const n of ['Verlauf', 'Erfolge']) {
        await p.click(`${top} .tabs button:has-text("${n}")`);
        await wait(400);
      }
    if (id === 'profile') await S(p, `${pre}-profile-feats`);
    await back(p);
  }
}

const startLocal = async (p, o = {}) => {
  if (!(await p.$(`${top}[data-screen=play]`))) await nav(p, 'Spielen');
  await tap(p, '[data-k=tab-local]');
  if (o.kind) await tap(p, `[data-k="Art${o.kind}"]`);
  if (o.mode) await tap(p, `[data-k="Modus${o.mode}"]`);
  if (o.map) await tap(p, `[data-k="Map${o.map}"]`);
  await tap(p, '.setupgo .primary');
  await until(async () => (await live(p))?.phase === 1, 'Kampf beginnt');
};
const hurt = (p, team, hp = 1) => view(p, ([tm, v]) => window.__av.scene.driver.world.f.forEach((f) => f.team === tm && (f.hp = v)), [team, hp]);

const specs = {
  menus: () => menus(false),
  'menus-mobile': () => menus(true),

  async local() {
    const p = await page();
    await p.click('text=Ohne Konto lokal spielen');
    await startLocal(p, { map: 'threshold' });
    const a = await live(p);
    await p.keyboard.down('KeyD');
    await wait(400);
    await p.keyboard.up('KeyD');
    ok((await live(p)).f[0].x > a.f[0].x + 30, 'Figur läuft nach rechts');
    await p.keyboard.press('KeyW');
    await until(async () => (await live(p)).f[0].y < a.f[0].y - 20, 'Sprung');
    // Pause hält den Kampf an
    await p.keyboard.press('Escape');
    await p.waitForSelector('.modal.pause');
    const t = await view(p, () => window.__av.scene.driver.world.tick);
    await wait(400);
    ok((await view(p, () => window.__av.scene.driver.world.tick)) === t, 'Pause hält an');
    await S(p, 'pause');
    await p.keyboard.press('Escape');
    await until(async () => (await view(p, () => window.__av.scene.driver.world.tick)) > t, 'Weiter nach Pause');
    await brawl(p, 5000);
    await S(p, 'fight');
    ok((await view(p, () => window.__av.scene.driver.world.stats[0].hits)) > 0, 'Treffer gelandet');
    // Zwei Runden gewinnen: Gegner schwächen, der letzte Schlag ist echt.
    for (let r = 0; r < 2; r++) {
      await until(async () => (await live(p)).phase === 1, 'Runde läuft');
      await hurt(p, 1);
      await view(p, () => (window.__av.scene.driver.world.f[0].hp = 200));
      const s = Date.now();
      while ((await live(p)).phase === 1 && Date.now() - s < 14_000) {
        await hurt(p, 1);
        await brawl(p, 700);
      }
      if (r === 0) {
        await p.waitForSelector('.match.cut', { timeout: 5000 });
        await wait(300);
        await S(p, 'killcam');
      }
    }
    await p.waitForSelector('.result', { timeout: 15_000 });
    await wait(900);
    await S(p, 'result-local');
    ok((await p.textContent('.result .rhero strong')) === 'Sieg', 'Sieg angezeigt');
    await p.click('.result >> text=Revanche');
    await until(async () => (await live(p))?.phase === 1, 'Revanche läuft');
  },

  async modes() {
    const p = await page();
    await p.click('text=Ohne Konto lokal spielen');
    for (const m of ['team2', 'ffa', 'royale']) {
      await startLocal(p, { mode: m });
      await brawl(p, 3500);
      await S(p, `mode-${m}`);
      await p.keyboard.press('Escape');
      await p.click('.modal >> text=Kampf beenden');
      await p.waitForSelector(`${top}[data-screen=play]`);
    }
    await startLocal(p, { kind: 'training' });
    await p.keyboard.press('Escape');
    await p.click('.modal >> text=Blockt');
    await p.keyboard.press('Escape');
    await until(async () => (await live(p)).f[1].st === 4, 'Puppe blockt');
    await S(p, 'mode-training');
    await p.keyboard.press('Escape');
    await p.click('.modal >> text=Kampf beenden');
    await startLocal(p, { kind: 'versus' });
    const a = await live(p);
    await p.keyboard.down('ArrowLeft');
    await wait(400);
    await p.keyboard.up('ArrowLeft');
    const b = await live(p);
    ok(b.f[1].x < a.f[1].x - 30 && Math.abs(b.f[0].x - a.f[0].x) < 5, 'Spieler 2 steuert nur Figur 2');
  },

  async online() {
    const [a, b] = await Promise.all([player(`Ana${uid}`), player(`Ben${uid}`)]);
    await lobbyPair(a, b);
    // Chat in der Lobby
    await b.fill(`${top} .chat input`, 'Bereit?');
    await b.press(`${top} .chat input`, 'Enter');
    await a.waitForSelector('.msg >> text=Bereit?');
    // Sprachchat: echte WebRTC-Verbindung mit künstlichem Mikrofon
    await a.click(`${top} >> text=Sprachchat`);
    await until(() => view(a, () => window.__av.voice.active), 'A im Sprachchat');
    await b.click(`${top} >> text=Sprachchat`);
    for (const p of [a, b]) await until(() => view(p, () => window.__av.voice.peers.some((x) => x.state === 'connected')), 'Sprachverbindung');
    await until(() => view(a, () => window.__av.voice.peers[0].speaking), 'B ist zu hören');
    await b.click(`${top} .voicebtns button.icon`);
    await until(() => view(a, () => !window.__av.voice.peers[0].speaking), 'Stummschaltung wirkt');
    await S(a, 'lobby');
    await b.click(`${top} [data-k=ready]`);
    await a.waitForSelector('.seat:nth-child(1).ready');
    await until(() => view(a, () => window.__av.state.lobby.members.every((m) => m.ready || m.id === window.__av.state.lobby.hostId)), 'B bereit');
    await a.click(`${top} [data-k=start]`);
    for (const p of [a, b]) await until(async () => (await live(p))?.phase === 1, 'Online-Match läuft');
    // Bewegung kommt beim Gegner an
    const x0 = (await live(b)).f[0].x;
    await a.keyboard.down('KeyD');
    await wait(500);
    await a.keyboard.up('KeyD');
    await until(async () => Math.abs((await live(b)).f[0].x - x0) > 30, 'B sieht A laufen');
    await wait(400);
    const [va, vb] = await Promise.all([live(a), live(b)]);
    ok(Math.abs(va.f[0].x - vb.f[0].x) < 6, `Positionen stimmen überein (${va.f[0].x} / ${vb.f[0].x})`);
    await brawl(a, 5000);
    const hp = (await live(b)).f[1].hp;
    ok(hp < 200, `A hat B getroffen (${hp})`);
    await S(a, 'online-a');
    // Verbindungsabbruch und Rückkehr
    await view(b, () => window.__av.dropConnection());
    await a.waitForSelector('.netbanner.on', { timeout: 8000 });
    await until(async () => (await view(b, () => window.__av.state.status)) === 'online', 'B wieder verbunden');
    await until(() => view(a, () => !document.querySelector('.netbanner').classList.contains('on')), 'Hinweis verschwindet');
    const s1 = (await live(b)).f[1].x;
    await b.keyboard.down('KeyD');
    await wait(600);
    await b.keyboard.up('KeyD');
    await until(async () => Math.abs((await live(a)).f[1].x - s1) > 10, 'B steuert nach der Rückkehr wieder');
    // Matchchat
    await a.keyboard.press('Enter');
    await a.keyboard.type('gg');
    await a.keyboard.press('Enter');
    await b.waitForSelector('.mlog >> text=gg');
    // B gibt auf
    await b.keyboard.press('Escape');
    await b.click('.modal >> text=Match verlassen');
    await b.click('.modal >> text="Verlassen"');
    await a.waitForSelector('.result', { timeout: 15_000 });
    await wait(700);
    await S(a, 'result-online');
    ok((await a.textContent('.result .rhero strong')) === 'Sieg', 'A gewinnt durch Aufgabe');
    ok(await a.$('.gains'), 'Ertrag wird angezeigt');
    // Replay aus dem Ergebnis
    await a.click('.result >> text=Replay');
    await a.waitForSelector('.replaybar');
    await wait(1500);
    await S(a, 'replay');
    await view(a, () => { const r = document.querySelector('.replaybar input'); r.value = String(Math.floor(r.max * 0.8)); r.dispatchEvent(new Event('input')); });
    ok((await view(a, () => window.__av.scene.driver.tick)) > 100, 'Replay lässt sich spulen');
    await a.click('.corner button:last-child');
    // Verlauf
    await until(() => view(a, () => document.body.dataset.screen !== 'match'), 'Replay beendet');
    await wait(400);
    while ((await view(a, () => document.body.dataset.screen)) !== 'home') await back(a);
    await tap(a, '[data-k=who]');
    await a.click(`${top} .tabs >> text=Verlauf`);
    await a.waitForSelector('.hist.won');
    await S(a, 'history');
  },

  async social() {
    const [a, b] = await Promise.all([player(`Kim${uid}`), player(`Lou${uid}`)]);
    await tap(a, '[data-k=friends]');
    await a.fill(`${top} .addfriend input`, `Lou${uid}`);
    await a.press(`${top} .addfriend input`, 'Enter');
    await b.click('.toast >> text=Ansehen');
    await b.click(`${top} >> text=Annehmen`);
    await a.waitForSelector(`${top} .person >> text=Online`);
    await S(a, 'friends');
    await a.click(`${top} .person [aria-label="Nachricht schreiben"]`);
    await a.fill(`${top} .chatmain input`, 'Hallo Lou');
    await a.press(`${top} .chatmain input`, 'Enter');
    await b.click('.toast >> text=Öffnen');
    await b.waitForSelector(`${top} .msg >> text=Hallo Lou`);
    await S(b, 'chat-dm');
    await back(a);
    await a.click(`${top} .person >> text=Einladen`);
    await a.waitForSelector(`${top}[data-screen=lobby]`);
    await b.click('.toast >> text=Beitreten');
    await until(() => view(a, () => window.__av.state.lobby?.members.length === 2), 'B ist der Einladung gefolgt');
    await until(() => view(a, () => window.__av.state.friends[0].presence === 'lobby'), 'Status zeigt Lobby');
    // B wird gesperrt und sieht es
    await a.click(`${top} [data-k^="x-"]`);
    await until(() => view(b, () => window.__av.state.lobby === null), 'Rauswurf');
  },

  async queue() {
    const [a, b, c] = await Promise.all([player(`Quo${uid}`), player(`Rio${uid}`), player(`Sam${uid}`)]);
    for (const p of [a, b]) await nav(p, 'Spielen');
    await tap(a, '[data-k=ranked]');
    await a.waitForSelector(`${top} .searching`);
    await S(a, 'searching');
    await tap(b, '[data-k=ranked]');
    for (const p of [a, b]) await until(async () => (await live(p))?.phase === 1, 'Ranglisten-Match läuft', 25_000);
    await nav(c, 'Spielen');
    await tap(c, '[data-k=tab-watch]');
    await c.click(`${top} .row:has-text("Quo${uid}") >> text=Zuschauen`);
    await until(async () => (await live(c))?.phase === 1, 'Zuschauer sieht das Match');
    ok((await live(c)).you === -1, 'Zuschauer steuert niemanden');
    await until(() => view(a, () => !document.querySelector('.spec').classList.contains('hidden')), 'Zuschauerzahl beim Spieler');
    await wait(500);
    await S(c, 'spectate');
    await b.keyboard.press('Escape');
    await b.click('.modal >> text=Match verlassen');
    await b.click('.modal >> text="Verlassen"');
    await a.waitForSelector('.result .tier', { timeout: 15_000 });
    ok((await view(a, () => window.__av.state.me.rating)) > 900, 'Rang steigt');
    await S(a, 'result-ranked');
    await a.click('.result >> text=Hauptmenü');
    await nav(a, 'Rangliste');
    await a.waitForSelector(`${top} .lrow.me`);
    await wait(500);
    await S(a, 'ladder');
  },

  async editor() {
    const p = await player(`Edi${uid}`);
    await nav(p, 'Map-Editor');
    const box = await p.locator('.edcanvas').boundingBox();
    const at = (x, y) => [box.x + box.width * x, box.y + box.height * y];
    const doc = () => view(p, () => JSON.parse(localStorage.getItem('afterverse.draft')).map);
    for (const [tool, x, y] of [['moving', 0.35, 0.42], ['pad', 0.5, 0.68], ['portal', 0.15, 0.6], ['barrel', 0.7, 0.66], ['spawn', 0.25, 0.62]]) {
      await p.click(`[data-tool=${tool}]`);
      await p.mouse.click(...at(x, y));
    }
    let m = await doc();
    ok(m.plats.length === 4 && m.objs.length === 4 && m.spawns.length === 3, `gesetzt: ${m.plats.length}/${m.objs.length}/${m.spawns.length}`);
    await S(p, 'editor-filled');
    await p.click('[aria-label="Rückgängig"]');
    ok((await doc()).spawns.length === 2, 'Rückgängig');
    await p.click('[aria-label="Wiederholen"]');
    ok((await doc()).spawns.length === 3, 'Wiederholen');
    // Ziehen verschiebt
    const before = (await doc()).plats[3].x;
    await p.mouse.move(...at(0.35, 0.42));
    await p.mouse.down();
    await p.mouse.move(...at(0.45, 0.36), { steps: 5 });
    await p.mouse.up();
    ok((await doc()).plats[3].x > before + 50, 'Ziehen verschiebt die Plattform');
    await p.fill(`${top} .edprops [data-f="Dauer (Ticks)"]`, '240');
    await p.keyboard.press('Tab');
    ok((await doc()).plats[3].per === 240, 'Eigenschaft geändert');
    await p.click(`${top} >> text=Testen`);
    await until(async () => (await live(p))?.phase === 1, 'Testkampf läuft');
    await wait(500);
    await S(p, 'editor-test');
    await p.keyboard.press('Escape');
    await p.click('.modal >> text=Kampf beenden');
    await p.waitForSelector(`${top}[data-screen=editor]`);
    await p.click(`${top} .bar >> text=Speichern`);
    await p.check('.modal .switch');
    await p.click('.modal footer .primary');
    const code = (await p.textContent('.modal .bigcode')).trim();
    ok(code.length >= 5, `Map-Code ${code}`);
    await p.click('.modal >> text=In privater Lobby spielen');
    await until(() => view(p, () => window.__av.state.lobby?.mapName === 'Neue Arena'), 'Eigene Map in der Lobby');
    await p.click(`${top} [data-k^=b1]`);
    await p.click('.modal >> text=Leicht');
    await until(() => view(p, () => window.__av.state.lobby.members.length === 2), 'CPU in der Lobby');
    await p.click(`${top} [data-k=start]`);
    await until(async () => (await live(p))?.phase === 1, 'Online-Match auf eigener Map');
    ok((await view(p, () => window.__av.scene.driver.cfg.map.objs.length)) === 4, 'Server nutzt die eigene Map');
  },

  async touch() {
    const p = await page({ mobile: true, settings: { resolution: 100 } });
    await p.tap('text=Ohne Konto lokal spielen');
    await p.tap(`${top} .nav.main`);
    await p.tap(`${top} [data-k=tab-local]`);
    await p.tap(`${top} [data-k="Arttraining"]`);
    await p.tap(`${top} .setupgo .primary`);
    await until(async () => (await live(p))?.phase === 1, 'Kampf läuft');
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const a = await live(p);
    await touch('touchStart', [[120, 290]]);
    await touch('touchMove', [[175, 290]]);
    await wait(500);
    const b = await live(p);
    ok(b.f[0].x > a.f[0].x + 30, 'Stick bewegt nach rechts');
    // Zweiter Finger schlägt, während der Stick gehalten wird
    const r = await p.locator('.t-punch').boundingBox();
    const at = [r.x + r.width / 2, r.y + r.height / 2];
    await touch('touchStart', [[175, 290], at]);
    await until(async () => (await live(p)).f[0].st === 3, 'Schlag mit zweitem Finger', 3000);
    await S(p, 'touch');
    await touch('touchEnd', []);
    await wait(700);
    const c = (await live(p)).f[0].x;
    await wait(300);
    ok(Math.abs((await live(p)).f[0].x - c) < 40, 'Loslassen hält an');
    const sizes = await view(p, () => [...document.querySelectorAll('.tbtn')].map((e) => e.getBoundingClientRect()).map((q) => [q.width, q.right <= innerWidth && q.bottom <= innerHeight && q.top >= 0]));
    ok(sizes.every(([w, inside]) => w >= 38 && inside), `Tasten groß genug und sichtbar: ${JSON.stringify(sizes)}`);
    await p.tap('.corner button:last-child');
    await p.waitForSelector('.modal.pause');
    await S(p, 'touch-pause');
  },

  async tournament() {
    const { io } = require('socket.io-client');
    const p = await player(`Cup${uid}`);
    const bots = await Promise.all([0, 1, 2].map(async () => {
      const { token } = await (await fetch(`${URL_}/api/guest`, { method: 'POST' })).json();
      const s = io(URL_, { transports: ['websocket'], auth: { token, protocol: 1 } });
      await new Promise((r) => s.on('connect', r));
      const call = (n, x = null) => s.timeout(8000).emitWithAck('rpc', n, x);
      // Mitspieler geben sofort auf, damit der Turnierbaum schnell weiterläuft.
      s.on('match.start', (m) => m.you >= 0 && setTimeout(() => call('match.leave'), 400 + Math.random() * 600));
      return { s, call };
    }));
    await nav(p, 'Turniere');
    await p.click(`${top} >> text=Turnier ausrichten`);
    await p.fill('.modal input', `Probe ${uid}`);
    await p.click('.modal footer .primary');
    await p.waitForSelector(`${top} .entrants`);
    const id = await view(p, () => document.querySelector('.tourrow.on').dataset.k);
    for (const b of bots) ok((await b.call('tour.join', { id })).ok, 'Mitspieler tritt bei');
    await p.waitForSelector(`${top} .bracket`, { timeout: 5000 }).catch(() => {});
    if (await p.$('.bracket')) await S(p, 'bracket');
    for (let i = 0; i < 2; i++) {
      await p.waitForSelector('.result', { timeout: 30_000 });
      await p.click('.result >> text=Turniere');
      await wait(300);
    }
    await p.waitForSelector(`${top} .champion`, { timeout: 15_000 });
    await wait(400);
    await S(p, 'bracket-done');
    ok((await p.textContent('.champion b')) === `Cup${uid}`, 'Sieger steht fest');
    bots.forEach((b) => b.s.close());
  },

  async settings() {
    const p = await page();
    await p.click('text=Ohne Konto lokal spielen');
    await tap(p, '[data-k=gear]');
    await p.click(`${top} .tabs >> text=Steuerung`);
    await tap(p, '[data-k=b-punch]');
    await p.keyboard.press('KeyF');
    ok((await p.textContent(`${top} [data-k=b-punch] kbd`)) === 'F', 'Taste neu belegt');
    await p.click(`${top} .tabs >> text=Sprache`);
    await p.click(`${top} >> text=English`);
    await p.waitForSelector(`${top} h1:has-text("Settings")`);
    await p.click(`${top} .tabs >> text=Sound`);
    await p.click(`${top} >> text=Test microphone`);
    await until(() => view(p, () => Number(getComputedStyle(document.querySelector('.meter')).getPropertyValue('--v')) > 0.02), 'Mikrofonpegel schlägt aus');
    await p.reload();
    await p.waitForSelector('text=Play as guest');
    await p.click('text=Play locally without an account');
    await p.click(`${top} .nav.main`);
    await tap(p, '[data-k=tab-local]');
    await tap(p, '.setupgo .primary');
    await until(async () => (await live(p))?.phase === 1, 'Kampf läuft');
    await p.keyboard.press('KeyF');
    await until(async () => (await live(p)).f[0].st === 3, 'Neue Taste schlägt', 3000);
  },

  async offline() {
    // Nur die Web-App ohne Spielserver, wie bei einem reinen Dateihoster.
    const dist = process.env.E2E_DIST;
    const type = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
    const web = createServer(async (q, r) => {
      const f = q.url.split('?')[0];
      try {
        const d = await readFile(resolve(dist, `.${f === '/' ? '/index.html' : f}`));
        r.writeHead(200, { 'content-type': type[extname(f)] ?? 'text/html' }).end(d);
      } catch {
        r.writeHead(404).end();
      }
    }).listen(0);
    const p = await page({ url: `http://localhost:${web.address().port}` });
    await p.waitForSelector('.home .offline');
    await wait(900);
    await S(p, 'offline-home');
    await nav(p, 'Shop');
    await p.waitForSelector(`${top} .empty`);
    await back(p);
    await startLocal(p, {});
    web.close();
  },
};
specs.reload = async () => {
  const [a, b] = await Promise.all([player(`Uma${uid}`), player(`Vic${uid}`)]);
  await lobbyPair(a, b);
  await b.click(`${top} [data-k=ready]`);
  await until(() => view(a, () => window.__av.state.lobby.members.every((m) => m.ready || m.id === window.__av.state.lobby.hostId)), 'B bereit');
  await a.click(`${top} [data-k=start]`);
  for (const p of [a, b]) await until(async () => (await live(p))?.phase === 1, 'Match läuft');
  // Seite neu laden mitten im Kampf: Anmeldung, Lobby und Match kommen zurück.
  await b.reload();
  await until(async () => (await live(b))?.phase === 1, 'Match nach dem Neuladen', 20_000);
  const x0 = (await live(a)).f[1].x;
  await b.keyboard.down('KeyA');
  await wait(500);
  await b.keyboard.up('KeyA');
  await until(async () => (await live(a)).f[1].x < x0 - 20, 'B steuert nach dem Neuladen');
  await b.keyboard.press('Escape');
  await b.click('.modal >> text=Match verlassen');
  await b.click('.modal >> text="Verlassen"');
  // Zurück in dieselbe Lobby und Revanche
  await a.click('.result >> text=Zurück zur Lobby');
  await a.waitForSelector(`${top}[data-screen=lobby] .teamcol`);
  // Konto löschen
  await b.waitForFunction(() => document.body.dataset.screen !== 'match');
  await view(b, () => document.querySelector('.modal header button')?.click());
  while ((await view(b, () => document.body.dataset.screen)) !== 'home') {
    await b.keyboard.press('Escape');
    await wait(400);
  }
  await tap(b, '[data-k=gear]');
  await b.click(`${top} .tabs >> text=Konto`);
  await b.click(`${top} >> text=Konto löschen`);
  await b.click('.modal .danger');
  await b.waitForSelector('text=Als Gast spielen');
};
specs.gamepad = async () => {
  const p = await page();
  await view(p, () => {
    const g = { connected: true, index: 0, id: 'Test', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    window.__pad = g;
    navigator.getGamepads = () => [g];
    window.dispatchEvent(new Event('gamepadconnected'));
  });
  const press = async (i) => {
    await view(p, (n) => (window.__pad.buttons[n].pressed = true), i);
    await wait(120);
    await view(p, (n) => (window.__pad.buttons[n].pressed = false), i);
    await wait(150);
  };
  await p.click('text=Ohne Konto lokal spielen');
  await wait(400);
  // Menü nur mit dem Gamepad: bis „Spielen“ fokussiert ist, dann A.
  for (let i = 0; i < 12 && !(await view(p, () => document.activeElement?.classList.contains('main'))); i++) await press(13);
  ok(await view(p, () => document.activeElement?.classList.contains('main')), 'Steuerkreuz bewegt den Fokus');
  await press(0);
  await p.waitForSelector(`${top}[data-screen=play]`);
  await press(1);
  await p.waitForSelector(`${top}[data-screen=home]`);
  await startLocal(p, { kind: 'training' });
  const x = (await live(p)).f[0].x;
  await view(p, () => (window.__pad.axes[0] = 1));
  await wait(400);
  await view(p, () => (window.__pad.axes[0] = 0));
  ok((await live(p)).f[0].x > x + 30, 'Analogstick läuft');
  await view(p, () => (window.__pad.buttons[2].pressed = true));
  await until(async () => (await live(p)).f[0].st === 3, 'X schlägt', 3000);
  await view(p, () => (window.__pad.buttons[2].pressed = false));
  await press(9);
  await p.waitForSelector('.modal.pause');
};
const name = process.argv[2];
let code = 0;
try {
  await specs[name]();
  if (errors.length) throw new Error(`Fehler im Browser:\n${[...new Set(errors)].join('\n')}`);
} catch (e) {
  code = 1;
  console.error(e.message.split('\n').slice(0, 14).join('\n'));
  if (errors.length) console.error('Browser:', [...new Set(errors)].slice(0, 5).join('\n'));
  let i = 0;
  for (const c of browser.contexts()) for (const p of c.pages()) await S(p, `FEHLER-${name}-${i++}`).catch(() => {});
}
await browser.close();
process.exit(code);
