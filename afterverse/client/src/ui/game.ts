/** Kampfbildschirm: Anzeige, Pausenmenü, Killcam, Zuschauen, Replay-Steuerung und Ergebnis. */
import {
  ACHIEVEMENTS, CHARACTERS, EV, PHASE, St, alive, isElimination, type Fighter, type GameEvent, type MatchConfig, type MatchResult, type PushMap, type ReplayData, type World,
} from '@afterverse/shared';
import { setMood, sfx } from '../audio';
import { LocalDriver, OnlineDriver, ReplayDriver, type Driver } from '../game/drivers';
import { portrait } from '../game/rig';
import { TEAM_COLORS, scene, sleepGame, wakeGame } from '../game/scene';
import { currentDevice, onDevice, onMenu, setInGame } from '../input';
import { on, openChat, rpc, state, watch } from '../net';
import { num, onSetting, settings, t, tt } from '../settings';
import { joinVoice, leaveVoice, onVoice, setMuted, voice } from '../voice';
import { MODE_NAME, STAT_ROWS, avatar, hex, keyFor, mapTitle, moveList, moveName, tierTag, time } from './common';
import { button, closeTopModal, confirmBox, h, icon, live, modal, toast } from './dom';
import { back, current, go, register } from './router';
import { playerMenu } from './people';
import { settingsModal } from './screens/settings';
import { touchControls } from './touch';

interface Session {
  driver: Driver;
  kind: 'local' | 'online' | 'replay';
  id?: string;
  ranked?: boolean;
  requeue?: NonNullable<PushMap['queue']>;
  /** Rückkehr aus dem lokalen Kampf, z. B. zum Editor. */
  exit?: () => void;
}
let active: { s: Session; end: (r: MatchResult) => void } | null = null;
export const inMatch = () => active !== null;

// ---------- Einstiege ----------
export function playLocal(cfg: MatchConfig, versus: boolean, exit?: () => void) {
  go('match', { driver: new LocalDriver(cfg, versus), kind: 'local', exit } satisfies Session, { replace: current() === 'match' });
}
export async function playReplay(matchId: string) {
  const data: ReplayData = await rpc('replay.get', { matchId });
  go('match', { driver: new ReplayDriver(data), kind: 'replay' } satisfies Session, { replace: current() === 'match' });
}
let lastQueue: { q: NonNullable<PushMap['queue']>; at: number } | null = null;
watch((k) => {
  if (k === 'queue' && state.queue) lastQueue = { q: state.queue, at: 0 };
  else if (k === 'queue' && lastQueue && !lastQueue.at) lastQueue.at = Date.now();
});
on('match.start', (m) => {
  const cur = active?.s;
  if (cur?.id === m.id && cur.driver instanceof OnlineDriver) {
    cur.driver.reset();
    return;
  }
  const requeue = lastQueue && (!lastQueue.at || Date.now() - lastQueue.at < 3000) && !state.lobby ? lastQueue.q : undefined;
  if (m.you >= 0 && !m.resumed) sfx.notify();
  go('match', { driver: new OnlineDriver(m.cfg, m.you), kind: 'online', id: m.id, ranked: m.ranked, requeue } satisfies Session, { replace: current() === 'match' });
});
on('s', (s) => active?.s.driver instanceof OnlineDriver && active.s.driver.snapshot(s));
on('match.end', (r) => active?.s.id === r.matchId && active.end(r));

// ---------- Lebensanzeige ----------
const set = (e: HTMLElement, k: string, v: number | string) => {
  const s = typeof v === 'number' ? v.toFixed(3) : v;
  const m = e as unknown as { _v?: Record<string, string> };
  if ((m._v ??= {})[k] === s) return;
  m._v[k] = s;
  e.style.setProperty(k, s);
};
const text = (e: HTMLElement, s: string) => e.textContent !== s && (e.textContent = s);
const flag = (e: HTMLElement, c: string, v: boolean) => e.classList.contains(c) !== v && e.classList.toggle(c, v);

class Vital {
  el: HTMLElement;
  private lag = 1;
  constructor(readonly cfg: MatchConfig, readonly i: number, flip: boolean, big: boolean) {
    const p = cfg.players[i]!;
    const team = isElimination(cfg) ? TEAM_COLORS()[p.team]! : CHARACTERS[p.ch]!.skins[p.skin]!.glow;
    this.el = h(`div.vital${flip ? '.flip' : ''}${big ? '.big' : ''}`, { style: `--c:${hex(team)}` },
      h('img', { src: portrait(p.ch, p.skin), alt: '' }),
      h('div.vbody', h('div.vname', h('b', p.name), p.bot > 0 && h('small', 'CPU')), h('div.hp', h('i.lag'), h('i.fill')), h('div.sta', h('i')), big && h('div.met', h('i'), h('span', 'ULT'))));
  }
  update(f: Fighter, dt: number) {
    const hp = Math.max(0, f.hp / CHARACTERS[f.ch]!.hp);
    this.lag = hp > this.lag ? hp : f.taken > 0 ? this.lag : Math.max(hp, this.lag - dt * 0.0009);
    set(this.el, '--hp', hp);
    set(this.el, '--lag', this.lag);
    set(this.el, '--sta', f.sta / 100);
    set(this.el, '--met', f.met / 100);
    flag(this.el, 'low', hp < 0.25 && hp > 0);
    flag(this.el, 'dead', f.out === 1 || f.st === St.KO);
    flag(this.el, 'full', f.met >= 100);
    flag(this.el, 'tired', f.sta < 18);
  }
}

register('match', (s: Session) => {
  const d = s.driver;
  const { cfg } = d;
  const elim = isElimination(cfg);
  const training = cfg.mode === 'training';
  const local = s.kind === 'local';
  const replay = d instanceof ReplayDriver ? d : null;
  const playing = d.you >= 0;
  const many = cfg.players.length > 2;
  let over = false;
  let paused = false;
  let result: MatchResult | null = null;
  const offs: (() => void)[] = [];
  const timers = new Set<number>();
  const later = (f: () => void, ms: number) => timers.add(window.setTimeout(f, ms));

  // ---------- Anzeige ----------
  const myTeam = playing ? cfg.players[d.you]!.team : 0;
  const vit: Vital[] = [];
  const side = (team: number, flip: boolean) => h(`div.vside${flip ? '.right' : ''}`, cfg.players.map((p, i) => ({ p, i })).filter((x) => x.p.team === team).sort((a, b) => Number(b.i === d.you) - Number(a.i === d.you)).map(({ i }) => (vit[i] = new Vital(cfg, i, flip, !many || i === d.you)).el));
  const clock = h('b.time');
  // Team 0 startet links: die Anzeige folgt der Seite, auf der man steht.
  const pips = [0, 1].map((team) => h('div.pips', { style: `--c:${hex(TEAM_COLORS()[team]!)}` }, Array.from({ length: cfg.rounds }, () => h('i'))));
  const score = h('div.scores');
  const info = h('div.infochip');
  const own = h('div.ownvital');
  const showOwn = (i: number) => {
    const v = (vit[i] ??= new Vital(cfg, i, false, true));
    own.replaceChildren(v.el);
  };
  const top = elim || training
    ? h('div.hudtop', side(0, false), h('div.mid', training ? h('span.trainlabel', t('Training', 'Training')) : clock, elim && h('div.rounds', pips[0], pips[1])), side(1, true))
    : h('div.hudtop.open', own, h('div.mid', clock, info), score);
  if (!elim && !training) showOwn(Math.max(0, d.you));

  const say = h('div.announce', { 'aria-live': 'assertive' });
  const combo = h('div.combo');
  const feed = h('div.feed');
  const caps = h('div.captions', { 'aria-live': 'polite' });
  const banner = h('div.netbanner');
  const fps = h('div.fps');
  const cut = h('div.killcam', h('div.bar1'), h('div.bar2'), h('div.kclabel', h('small', 'KILLCAM'), h('b')), button('small', t('Überspringen', 'Skip'), () => scene.skipCut()));
  const pad = playing ? touchControls() : null;
  const specBar = h('div.specbar');
  const el = h('section.match', { class: training ? 'training' : '' }, top, combo, say, feed, caps, banner, fps, pad?.el, specBar, cut);
  const dev = () => el.classList.toggle('usetouch', playing && !over && currentDevice() === 'touch');
  dev();
  offs.push(onDevice(dev));

  const announce = (big: string, small = '', ms = 1500, cls = '') => {
    say.replaceChildren(h(`div${cls ? `.${cls}` : ''}`, small && h('small', small), h('strong', { 'data-t': big }, big)));
    if (ms) later(() => say.firstElementChild?.classList.add('out'), ms);
  };
  const caption = (s: string) => {
    if (!settings.captions) return;
    const e = h('span', `[${s}]`);
    caps.append(e);
    while (caps.children.length > 3) caps.firstElementChild!.remove();
    later(() => e.remove(), 2600);
  };
  const name = (i: number) => cfg.players[i]?.name ?? '';
  const nameTag = (i: number) => h('b', { style: `color:${hex(elim ? TEAM_COLORS()[cfg.players[i]!.team]! : CHARACTERS[cfg.players[i]!.ch]!.skins[cfg.players[i]!.skin]!.glow)}` }, name(i));

  const onEvent = (e: GameEvent) => {
    const [type, , , a, b] = e;
    switch (type) {
      case EV.ROUND_START:
        announce(t('Kampf', 'Fight'), '', 700, 'go');
        break;
      case EV.ROUND_END:
        later(() => !result && announce(a === -2 ? t('Unentschieden', 'Draw') : d.view.clock <= 0 ? t('Zeit', 'Time') : 'K. O.', '', 1500, 'ko'), 60);
        break;
      case EV.KO:
        if (many) {
          const row = h('div', b >= 0 ? [nameTag(b), icon('skull')] : icon('skull'), nameTag(a));
          feed.append(row);
          while (feed.children.length > 4) feed.firstElementChild!.remove();
          later(() => row.remove(), 5000);
        }
        if (a === d.you && cfg.mode === 'royale') later(() => !over && spectateBar(true), 1200);
        caption(t(`${name(a)} ist K. o.`, `${name(a)} is knocked out`));
        break;
      case EV.PARRY: caption(t(`${name(a)} pariert`, `${name(a)} parries`)); break;
      case EV.GUARD_BREAK: caption(t('Deckung bricht', 'Guard breaks')); break;
      case EV.ULT:
        caption(`${name(a)}: ${moveName(b)}`);
        if (near(a)) announce(moveName(b), name(a), 1000, 'ult');
        break;
      case EV.EXPLODE: caption(t('Explosion', 'Explosion')); break;
      case EV.PICKUP: if (a === d.you) caption(t('Aufgesammelt', 'Picked up')); break;
      case EV.MATCH_END:
        later(() => finish(), local ? 2600 : 0);
        break;
    }
  };
  const near = (i: number) => {
    const me = d.view.f[focusOf()];
    const o = d.view.f[i];
    return !me || !o || Math.abs(me.x - o.x) < 800;
  };
  const focusOf = () => (scene.follow >= 0 ? scene.follow : playing ? d.you : 0);

  let last = performance.now();
  let lastRound = -1;
  let count = -1;
  let comboKey = '';
  let comboT = 0;
  let maxDmg = 0;
  const frame = (v: World, _d: Driver, lv: World) => {
    const now = performance.now();
    const dt = Math.min(100, now - last);
    last = now;
    vit.forEach((x) => x.update(lv.f[x.i]!, dt));
    if (!training) text(clock, elim ? String(Math.max(0, Math.ceil(lv.clock / 60))) : time(Math.max(0, Math.ceil(lv.clock / 60))));
    flag(clock, 'hurry', lv.clock < 600 && lv.phase === PHASE.FIGHT);
    if (lv.phase === PHASE.COUNTDOWN) {
      const n = Math.ceil((70 - lv.pt) / 60) + 1;
      if (lastRound !== lv.round) {
        lastRound = lv.round;
        sfx.count();
        if (elim) announce(t(`Runde ${lv.round}`, `Round ${lv.round}`), mapTitle(cfg.map.name), 1000);
        else announce(MODE_NAME[cfg.mode](), mapTitle(cfg.map.name), 1000);
      }
      count = n;
    }
    void count;
    if (elim) [0, 1].forEach((team) => [...pips[team]!.children].forEach((c, i) => flag(c as HTMLElement, 'on', i < (lv.wins[team] ?? 0))));
    if (cfg.mode === 'royale') {
      const n = lv.f.filter(alive).length;
      text(info, t(`${n} am Leben`, `${n} alive`));
      const f = lv.f[focusOf()];
      flag(el, 'outside', Boolean(f && alive(f) && lv.phase === PHASE.FIGHT && Math.abs(f.x - lv.zoneX) > lv.zoneR));
    }
    if (cfg.mode === 'ffa') {
      text(info, t(`Ziel: ${cfg.score} K. o.`, `First to ${cfg.score}`));
      const order = [...lv.f].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
      const k = order.map((f) => `${f.i}:${f.kills}:${f.gone}`).join();
      if (score.dataset.k !== k) {
        score.dataset.k = k;
        score.replaceChildren(...order.map((f) => h(`div${f.i === d.you ? '.me' : ''}${f.gone ? '.gone' : ''}`, nameTag(f.i), h('span', f.kills))));
      }
      const me = playing ? lv.f[d.you]! : undefined;
      flag(el, 'respawning', Boolean(me && me.resp > 0 && !over));
      if (me && me.resp > 0) el.style.setProperty('--resp', `"${t('Zurück in', 'Back in')} ${Math.ceil(me.resp / 60)}"`);
    }
    // Combozähler: die eigene, sonst die größte laufende.
    const c = (playing && lv.f[d.you]!.combo > 1 ? lv.f[d.you] : [...lv.f].sort((a, b) => b.combo - a.combo)[0])!;
    if (c.combo > 1) {
      const k = `${c.i}:${c.combo}`;
      if (k !== comboKey) {
        comboKey = k;
        combo.className = `combo on${elim && c.team === 1 ? ' right' : ''}`;
        combo.replaceChildren(h('b', c.combo), h('div', h('span', t('Treffer', 'Hits')), h('small', t(`${Math.round(c.comboDmg)} Schaden`, `${Math.round(c.comboDmg)} damage`))));
        maxDmg = Math.max(maxDmg, c.comboDmg);
        if (!settings.reducedMotion) combo.animate([{ transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 160, easing: 'ease-out' });
      }
      comboT = now;
    } else if (comboKey && now - comboT > 900) {
      comboKey = '';
      combo.classList.remove('on');
    }
    pad?.update(lv.f[d.you]);
    if (settings.showFps || d instanceof OnlineDriver) text(fps, [settings.showFps ? `${Math.round(scene.fps)} FPS` : '', d instanceof OnlineDriver && playing ? `${Math.round(d.rtt)} ms` : ''].filter(Boolean).join(' · '));
    else text(fps, '');
    if (d instanceof OnlineDriver) network(d);
    replayBar?.update();
    void v;
  };

  // ---------- Verbindung ----------
  let gonePlayer: { i: number; until: number } | null = null;
  let sinceOnline = performance.now();
  offs.push(watch((k) => k === 'status' && state.status === 'online' && (sinceOnline = performance.now())));
  const network = (o: OnlineDriver) => {
    let m = '';
    if (!result && o.stale > 1400 && lastRound >= 0) {
      m = state.status === 'online' ? t('Warte auf den Server …', 'Waiting for the server …') : t('Verbindung unterbrochen. Du kommst automatisch zurück ins Match.', 'Connection lost. You will rejoin automatically.');
      if (state.status === 'online' && o.stale > 7000 && performance.now() - sinceOnline > 6000) {
        toast(t('Das Match ist inzwischen zu Ende. Das Ergebnis steht in deinem Verlauf.', 'The match has ended. You will find the result in your history.'));
        return leave(false);
      }
    } else if (gonePlayer && !result) {
      const left = Math.ceil((gonePlayer.until - Date.now()) / 1000);
      m = left > 0 ? t(`${name(gonePlayer.i)} hat die Verbindung verloren. Noch ${left} s`, `${name(gonePlayer.i)} lost connection. ${left} s left`) : '';
    }
    text(banner, m);
    flag(banner, 'on', m !== '');
  };
  if (s.kind === 'online') {
    offs.push(on('match.peer', (p) => (gonePlayer = p.online ? null : p)), on('match.spectators', (n) => {
      text(specs, n ? String(n) : '');
      flag(specs.parentElement!, 'hidden', n === 0);
    }));
  }
  const specs = h('span');

  // ---------- Menü ----------
  const dummyRow = () => {
    const o = d as LocalDriver;
    const box = h('div.seg');
    const draw = () => box.replaceChildren(...([['stand', t('Steht', 'Stands')], ['block', t('Blockt', 'Blocks')], ['jump', t('Springt', 'Jumps')], ['fight', t('Kämpft', 'Fights')]] as const).map(([k, l]) => button(k === o.dummy ? 'on' : '', l, () => {
      o.dummy = k;
      draw();
    })));
    draw();
    return box;
  };
  const menu = () => {
    if (over) return;
    if (paused) return void closeTopModal();
    paused = true;
    if (local) d.paused = true;
    setInGame(false);
    const ch = cfg.players[Math.max(0, d.you)]!.ch;
    const m = modal(local ? t('Pause', 'Paused') : t('Menü', 'Menu'), h('div.pausegrid',
      h('div.pauseact',
        s.kind === 'online' && playing && h('p.dim', t('Das Match läuft weiter.', 'The match keeps running.')),
        button('primary wide', t('Weiterspielen', 'Resume'), () => m.close()),
        training && h('div', h('h3', t('Trainingspuppe', 'Training dummy')), dummyRow()),
        local && button('wide', t('Neu starten', 'Restart'), () => (m.close(), rematch())),
        button('wide', t('Einstellungen', 'Settings'), () => settingsModal()),
        button('wide danger', local ? t('Kampf beenden', 'Quit fight') : t('Match verlassen', 'Leave match'), () => (local ? leave(true) : confirmBox(t('Match verlassen?', 'Leave match?'), t('Das zählt als Niederlage.', 'This counts as a loss.'), t('Verlassen', 'Leave'), () => leave(true), true)))),
      h('div.pausemoves', { tabIndex: 0 }, h('h3', CHARACTERS[ch]!.name), moveList(ch))), [], 'wide pause');
    const gone = new MutationObserver(() => {
      if (m.el.isConnected && !m.el.classList.contains('out')) return;
      gone.disconnect();
      paused = false;
      if (over || active?.s !== s) return;
      if (local) d.paused = false;
      setInGame(playing);
    });
    gone.observe(document.body, { childList: true });
    gone.observe(m.el, { attributes: true });
    offs.push(() => gone.disconnect());
  };

  // ---------- Chat und Sprache im Match ----------
  const chatLog = h('div.mlog');
  const chatIn = h<HTMLInputElement>('input', { maxLength: 200, placeholder: t('Nachricht …', 'Message …'), 'aria-label': t('Nachricht', 'Message') });
  const chatBox = h('div.mchat', chatLog, h('form', { onsubmit: (e: Event) => {
    e.preventDefault();
    const v = chatIn.value.trim();
    chatIn.value = '';
    chatIn.blur();
    chatBox.classList.remove('open');
    if (v) void rpc('chat.send', { ch: 'match', text: v }).catch((x: Error) => toast(x.message, 'bad'));
  } }, chatIn));
  const openMatchChat = () => {
    chatBox.classList.add('open');
    chatIn.focus();
  };
  chatIn.addEventListener('blur', () => chatBox.classList.remove('open'));
  chatIn.addEventListener('keydown', (e) => e.key === 'Escape' && (e.stopPropagation(), chatIn.blur()));
  const corner = h('div.corner');
  if (s.kind === 'online') {
    delete state.chats.match;
    openChat.key = 'match';
    offs.push(() => (openChat.key = ''));
    offs.push(on('chat', (m) => {
      if (m.ch !== 'match') return;
      if (state.friends.some((f) => f.status === 'blocked' && f.id === m.from.id)) return;
      const row = h('div', h('b', m.from.name), ` ${m.text}`);
      chatLog.append(row);
      while (chatLog.children.length > 6) chatLog.firstElementChild!.remove();
      later(() => row.classList.add('old'), 9000);
    }));
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Enter' && document.activeElement !== chatIn && !paused && !over) {
        e.preventDefault();
        openMatchChat();
      }
    };
    addEventListener('keydown', key);
    offs.push(() => removeEventListener('keydown', key));
    const mic = voiceButtons();
    offs.push(mic.off);
    corner.append(h('div.spec.hidden', icon('eye'), specs), mic.el, button('icon', icon('chat'), openMatchChat, { 'aria-label': 'Chat' }));
    el.append(chatBox);
  }
  corner.append(button('icon', icon(local && !replay ? 'pause' : playing ? 'more' : 'close'), () => (playing ? menu() : leave(true)), { 'aria-label': t('Menü', 'Menu') }));
  el.append(corner);

  // ---------- Zuschauen ----------
  const spectateBar = (dead: boolean) => {
    const cycle = (k: number) => {
      const n = cfg.players.length;
      let i = scene.follow;
      for (let j = 0; j < n + 1; j++) {
        i += k;
        if (i >= n) i = -1;
        if (i < -1) i = n - 1;
        if (i === -1 || alive(d.view.f[i]!)) break;
      }
      scene.follow = i;
      draw();
    };
    const draw = () => {
      if (!elim && scene.follow >= 0) showOwn(scene.follow);
      specBar.replaceChildren(
        dead ? h('span', t(`Platz ${d.view.f[d.you]?.place ?? ''}`, `Place ${d.view.f[d.you]?.place ?? ''}`)) : h('span', replay ? 'Replay' : t('Du schaust zu', 'Spectating')),
        button('icon', icon('back'), () => cycle(-1), { 'aria-label': t('Vorige Figur', 'Previous fighter') }),
        h('b', scene.follow < 0 ? t('Freie Kamera', 'Auto camera') : name(scene.follow)),
        button('icon', icon('next'), () => cycle(1), { 'aria-label': t('Nächste Figur', 'Next fighter') }),
        ...(dead ? [button('small', t('Verlassen', 'Leave'), () => leave(true))] : []));
    };
    setInGame(false);
    if (dead) pad?.el.classList.add('hidden');
    draw();
    specBar.classList.add('on');
  };

  // ---------- Replay ----------
  let replayBar: { update(): void } | null = null;
  if (replay) {
    const range = h<HTMLInputElement>('input', { type: 'range', min: '0', max: String(replay.data.ticks), step: '1', 'aria-label': t('Zeitpunkt', 'Position') });
    const at = h('span.mono');
    const play = button('icon', icon('pause'), () => toggle(), { 'aria-label': t('Abspielen / Pause', 'Play / pause') });
    const toggle = () => {
      if (replay.paused && replay.tick >= replay.data.ticks) {
        replay.seek(0);
        say.replaceChildren();
      }
      replay.paused = !replay.paused;
    };
    let held = false;
    range.addEventListener('pointerdown', () => (held = true));
    range.addEventListener('input', () => {
      replay.seek(Number(range.value));
      say.replaceChildren();
    });
    range.addEventListener('change', () => (held = false));
    const speeds = h('div.seg');
    const drawSpeed = () => speeds.replaceChildren(...[0.25, 0.5, 1, 2].map((v) => button(v === replay.speed ? 'on' : '', `${num(v)}×`, () => {
      replay.speed = v;
      drawSpeed();
    })));
    drawSpeed();
    let was = false;
    replayBar = {
      update() {
        if (!held && document.activeElement !== range) range.value = String(replay.tick);
        text(at, `${time(Math.min(replay.tick, replay.data.ticks) / 60)} / ${time(replay.data.ticks / 60)}`);
        if (was !== replay.paused) {
          was = replay.paused;
          play.replaceChildren(icon(was ? 'play' : 'pause'));
        }
      },
    };
    el.append(h('div.replaybar.glass', play, at, range, speeds));
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(document.activeElement instanceof HTMLButtonElement)) {
        e.preventDefault();
        toggle();
      }
    };
    addEventListener('keydown', key);
    offs.push(() => removeEventListener('keydown', key));
  }
  if (!playing) spectateBar(false);

  // ---------- Ende ----------
  const rematch = () => {
    const c = structuredClone(cfg);
    c.seed = Math.floor(Math.random() * 2 ** 31);
    playLocal(c, (d as LocalDriver).versus, s.exit);
  };
  const leave = (tell: boolean) => {
    if (s.kind === 'online' && tell && !result) void rpc('match.leave').catch(() => {});
    while (closeTopModal());
    if (s.exit) return s.exit();
    if (state.lobby && s.kind === 'online') return go('lobby', undefined, { back: true, replace: true });
    if (local) return go('play', { tab: 'local' }, { back: true, replace: true });
    if (replay) {
      leaving = true;
      return back();
    }
    go('home', undefined, { back: true });
  };
  let leaving = false;
  const finish = () => {
    if (over || replay) return;
    if (s.kind === 'online' && !result) {
      const w = d.view.winner;
      say.replaceChildren();
      announce(w === -2 ? t('Unentschieden', 'Draw') : playing ? (w === myTeam ? t('Sieg', 'Victory') : t('Niederlage', 'Defeat')) : t('Ende', 'Finish'), '', 0, 'ko');
      return;
    }
    if (training) return;
    over = true;
    setInGame(false);
    dev();
    while (closeTopModal());
    el.classList.add('done');
    el.append(resultView(result ?? localResult(d), d, s, { rematch, leave: () => leave(false) }));
    el.querySelector<HTMLElement>('.result .primary')?.focus();
  };
  const end = (r: MatchResult) => {
    result = r;
    later(finish, scene.inCut ? 1500 : 400);
  };

  active = { s, end };
  scene.hooks = {
    frame, event: onEvent,
    killcam(onn, killer) {
      el.classList.toggle('cut', onn);
      cut.querySelector('b')!.textContent = killer;
    },
  };
  scene.start(d);
  wakeGame();
  setInGame(playing);
  onMenu(() => menu());
  setMood('fight');
  document.body.classList.add('fighting');
  const wake = (navigator as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen').catch(() => null);
  const hidden = () => document.hidden && local && playing && !paused && !over && menu();
  document.addEventListener('visibilitychange', hidden);
  offs.push(() => document.removeEventListener('visibilitychange', hidden));
  if (training) later(() => toast(t(`Menü (${currentDevice() === 'touch' ? 'Pausetaste' : 'Esc'}): Angriffsliste und Verhalten der Puppe`, `Menu (${currentDevice() === 'touch' ? 'pause button' : 'Esc'}): move list and dummy behaviour`)), 900);
  else if (local && !localStorage.getItem('afterverse.hint') && currentDevice() !== 'touch') {
    localStorage.setItem('afterverse.hint', '1');
    later(() => toast(t(`${keyFor('punch')} Schlag · ${keyFor('kick')} Kick · ${keyFor('heavy')} Schwer · ${keyFor('block')} Block · Esc zeigt alle Angriffe`, `${keyFor('punch')} punch · ${keyFor('kick')} kick · ${keyFor('heavy')} heavy · ${keyFor('block')} block · Esc lists every attack`), 'info', undefined, 8000), 1500);
  }

  return {
    el,
    back() {
      if (leaving) return false;
      if (over) leave(false);
      else if (playing && !specBar.classList.contains('on')) menu();
      else leave(true);
      return true;
    },
    dispose() {
      offs.forEach((f) => f());
      timers.forEach(clearTimeout);
      pad?.dispose();
      setInGame(false);
      onMenu(() => {});
      scene.hooks = null;
      scene.stop();
      if (active?.s === s) active = null;
      document.body.classList.remove('fighting');
      void wake?.then((w) => w?.release());
      if (s.kind === 'online' && !state.lobby) leaveVoice();
      // Folgt direkt ein neuer Kampf, läuft die Darstellung weiter.
      setTimeout(() => {
        if (active) return;
        sleepGame();
        setMood('menu');
      }, 0);
    },
  };
});

/** Mikrofontasten für Lobby und Match. */
export function voiceButtons(labels = false): { el: HTMLElement; off: () => void } {
  const el = h('div.voicebtns');
  const draw = () => {
    el.replaceChildren(...(voice.active
      ? [
          button(`icon${voice.muted ? ' off' : voice.speaking ? ' talk' : ' live'}`, [icon(voice.muted ? 'micoff' : 'mic')], () => setMuted(!voice.muted), { 'aria-label': voice.muted ? t('Mikrofon einschalten', 'Unmute microphone') : t('Mikrofon stummschalten', 'Mute microphone'), 'aria-pressed': String(voice.muted) }),
          ...(labels ? [button('small', t('Sprachchat verlassen', 'Leave voice'), () => leaveVoice())] : []),
          ...voice.peers.filter((p) => p.speaking).map((p) => h('span.speaker', icon('sound'), p.name)),
        ]
      : [button(labels ? 'small' : 'icon', [icon('mic'), labels ? (voice.joining ? t('Verbinde …', 'Connecting …') : t('Sprachchat', 'Voice chat')) : null], async () => {
          try {
            await joinVoice();
          } catch (e) {
            const n = (e as Error).name;
            throw n === 'NotAllowedError' ? new Error(t('Kein Zugriff auf das Mikrofon. Erlaube ihn in den Einstellungen des Browsers oder Geräts.', 'No microphone access. Allow it in your browser or device settings.')) : n === 'NotFoundError' ? new Error(t('Kein Mikrofon gefunden.', 'No microphone found.')) : e;
          }
        }, { 'aria-label': t('Sprachchat beitreten', 'Join voice chat') })]));
  };
  draw();
  return { el, off: onVoice(draw) };
}

function localResult(d: Driver): MatchResult {
  const w = d.view;
  const elim = isElimination(d.cfg);
  return {
    matchId: '', mode: d.cfg.mode, ranked: false, winner: w.winner, wins: w.wins, seconds: Math.round(w.tick / 60), replay: false,
    players: d.cfg.players.map((p, i) => ({ id: p.id, name: p.name, ch: p.ch, skin: p.skin, team: p.team, bot: p.bot, place: elim ? (w.winner === p.team ? 1 : 2) : w.f[i]!.place || 1, quit: false, stats: w.stats[i]! })),
  };
}

function resultView(r: MatchResult, d: Driver, s: Session, o: { rematch: () => void; leave: () => void }): HTMLElement {
  const teams = isElimination(d.cfg);
  const me = d.you >= 0 ? r.players[d.you] : undefined;
  const versus = d instanceof LocalDriver && d.versus;
  const won = me && r.winner === me.team;
  const winner = r.players.find((p) => p.team === r.winner);
  const title = r.winner === -2 ? t('Unentschieden', 'Draw') : versus || !me ? t(`${winner?.name ?? ''} gewinnt`, `${winner?.name ?? ''} wins`) : won ? t('Sieg', 'Victory') : teams ? t('Niederlage', 'Defeat') : t(`Platz ${me.place}`, `Place ${me.place}`);
  const order = [...r.players].sort((a, b) => a.place - b.place || b.stats.dealt - a.stats.dealt);
  const wide = order.length > 2;
  const g = r.gain;
  const hero = won || !winner ? (me ?? winner) : versus || !me ? winner : me;
  const gains = g && h('div.gains',
    h('div', h('b', `+${num(g.xp)}`), h('span', 'XP')),
    h('div', h('b', `+${num(g.shards)}`), h('span', 'Shards')),
    r.ranked && h(`div${g.rating < 0 ? '.minus' : ''}`, h('b', `${g.rating >= 0 ? '+' : '−'}${Math.abs(g.rating)}`), h('span', t('Rang', 'Rating')), state.me && tierTag(state.me.rating)),
    g.xp === 0 && h('p.dim', t('Kein XP: aufgegeben, unter 15 Sekunden oder kaum angegriffen.', 'No XP: quit, under 15 seconds or hardly any attacks.')),
    g.levelAfter > g.levelBefore && h('div.up', h('b', `Level ${g.levelAfter}`), h('span', t('Aufgestiegen', 'Level up'))),
    g.achievements.map((id) => {
      const a = ACHIEVEMENTS.find((x) => x.id === id)!;
      return h('div.ach', icon(a.icon), h('div', h('b', tt(a.name)), h('span', t('Erfolg freigeschaltet', 'Achievement unlocked'))));
    }));
  const person = (p: (typeof order)[0]) => {
    const real = s.kind === 'online' && p.bot === 0;
    const body = [avatar(p), h('span', p.name, p.bot > 0 && h('small', ' CPU'), p.quit && h('small', t(' aufgegeben', ' quit')))];
    return real && p.id !== state.me?.id ? button('who', body, () => playerMenu(p.id, p.name)) : h('div.who', body);
  };
  const table = wide
    ? h('div.tablewrap', { tabIndex: 0 }, h('table', h('thead', h('tr', h('th', '#'), h('th', t('Spieler', 'Player')), ['K. o.', t('Tode', 'Deaths'), t('Schaden', 'Damage'), 'Combo'].map((x) => h('th', x)))), h('tbody', order.map((p) => h(`tr${p === me ? '.me' : ''}${teams ? `.team${p.team}` : ''}`, h('td', teams ? '' : p.place), h('td', person(p)), h('td', p.stats.kills), h('td', p.stats.deaths), h('td', num(Math.round(p.stats.dealt))), h('td', p.stats.maxCombo))))))
    : h('div.compare', h('div.heads', person(r.players[0]!), teams && h('b.score', r.wins.join(' : ')), person(r.players[1]!)), STAT_ROWS.filter(([k]) => !['kills', 'deaths'].includes(k)).map(([k, l]) => {
        const [a, b] = [Math.round(r.players[0]!.stats[k]), Math.round(r.players[1]!.stats[k])];
        return h('div.cmp', h(`b${a > b ? '.hi' : ''}`, num(a)), h('span', l()), h(`b${b > a ? '.hi' : ''}`, num(b)));
      }));
  const tour = s.kind === 'online' && !state.lobby && !s.requeue;
  return h('div.result', h(`div.rhero${won ? '.won' : ''}`, hero && h('img', { src: portrait(hero.ch, hero.skin, false), alt: '' }), h('strong', { 'data-t': title }, title), h('p', `${MODE_NAME[r.mode]()}${r.ranked ? ` · ${t('Rangliste', 'Ranked')}` : ''} · ${mapTitle(d.cfg.map.name)} · ${time(r.seconds)}`), gains),
    h('div.rside.glass', table, h('div.actions',
      s.kind === 'local' && button('primary', [icon('restart'), t('Revanche', 'Rematch')], o.rematch),
      s.requeue && button('primary', [icon('play'), t('Nochmal suchen', 'Search again')], async () => {
        await rpc('queue.join', { mode: s.requeue!.mode, ranked: s.requeue!.ranked });
        go('play', { tab: 'online' }, { replace: true });
      }),
      s.kind === 'online' && state.lobby && button('primary', t('Zurück zur Lobby', 'Back to lobby'), o.leave),
      r.replay && button('', [icon('film'), 'Replay'], () => playReplay(r.matchId)),
      tour && d.you >= 0 && button('', [icon('cup'), t('Turniere', 'Tournaments')], () => go('tournaments', undefined, { replace: true })),
      !(s.kind === 'online' && state.lobby) && button(tour ? 'primary' : '', s.exit ? t('Zurück zum Editor', 'Back to editor') : s.kind === 'local' ? t('Andere Auswahl', 'Change setup') : t('Hauptmenü', 'Main menu'), o.leave))));
}
void live;
