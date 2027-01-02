import { CHARACTERS, DUEL_MAPS, FFA_MAPS, MAPS, MODE_INFO, ROYALE_MAPS, TEAM_MAPS, type MatchConfig, type Mode, type OnlineMode } from '@afterverse/shared';
import { portrait } from '../../game/rig';
import { rpc, state } from '../../net';
import { t, tt } from '../../settings';
import { MODE_NAME, MODE_TEXT, bar, gated, mapLabel, mapTitle, modeSize, owns } from '../common';
import { button, empty, field, h, icon, live, load, modal, redraw, tabs } from '../dom';
import { playLocal } from '../game';
import { go, register } from '../router';

const MODES = Object.keys(MODE_INFO) as OnlineMode[];
let tab: 'online' | 'local' | 'watch' = 'online';
let mode: OnlineMode = 'duel';

register('play', (p?: { tab?: typeof tab }) => {
  if (p?.tab) tab = p.tab;
  else if (state.status === 'offline' && !state.queue) tab = 'local';
  const body = h('main.fill');
  const head = h('div');
  const draw = () => {
    head.replaceChildren(tabs([['online', 'Online'], ['local', t('Lokal', 'Local')], ['watch', t('Zuschauen', 'Spectate')]], tab, (k) => {
      tab = k;
      draw();
    }));
    body.replaceChildren(tab === 'online' ? onlineTab() : tab === 'local' ? localTab() : watchTab());
  };
  draw();
  return { el: h('section', bar(t('Spielmodus', 'Game mode'), head), body) };
});

/** Aufstellung als Bild: links deine Seite, rechts die Gegner. */
function lineup(m: OnlineMode) {
  const me = state.me ?? { ch: 0, skin: 0 };
  const img = (ch: number, skin: number, cls: string, i: number) => h('img', { src: portrait(ch, skin, false), alt: '', class: cls, style: `--i:${i}` });
  const n = { duel: [1, 1], team2: [2, 2], team3: [3, 3], ffa: [1, 4], royale: [1, 7] }[m] as [number, number];
  return h(`div.lineup.${m}`, h('div.side', Array.from({ length: n[0] }, (_, i) => img(i ? (me.ch + i * 2) % 8 : me.ch, i ? 0 : me.skin, 'ally', i))), h('div.side.foe', Array.from({ length: n[1] }, (_, i) => img((me.ch + 3 + i) % 8, 0, 'foe', i))));
}

function onlineTab() {
  return gated('div.modes', () => t('Online-Modi brauchen eine Verbindung zum Spielserver. Lokal kannst du sofort kämpfen.', 'Online modes need the game server. You can fight locally right away.'), () => {
    const list = h('div.modelist');
    const detail = live('div.modedetail', ['queue', 'lobby', 'me'], () => {
      const q = state.queue;
      const info = MODE_INFO[mode];
      const party = state.lobby && state.lobby.members.filter((m) => !m.bot && !m.spectator).length > 1;
      if (q)
        return [lineup(q.mode), h('div.searching', h('h2', t('Gegner werden gesucht', 'Looking for opponents')), h('p', `${MODE_NAME[q.mode]()}${q.ranked ? ` · ${t('Rangliste', 'Ranked')}` : ''}`), timer(q.since), h('p.dim', t(`${q.waiting} in der Warteschlange`, `${q.waiting} in the queue`)), button('danger', t('Suche abbrechen', 'Cancel search'), () => rpc('queue.leave'), { 'data-k': 'cancel' }))];
      return [
        lineup(mode),
        h('div.modetext', h('h2', MODE_NAME[mode]()), h('p', MODE_TEXT[mode]()), party && h('p.note', t('Deine Lobby sucht gemeinsam.', 'Your lobby searches together.'))),
        h('div.actions',
          mode === 'duel' && button('primary', [icon('crown'), t('Rangliste', 'Ranked')], () => rpc('queue.join', { mode, ranked: true }), { 'data-k': 'ranked' }),
          button(mode === 'duel' ? '' : 'primary', [icon('play'), mode === 'duel' ? t('Ungewertet', 'Casual') : t('Match suchen', 'Find match')], () => rpc('queue.join', { mode, ranked: false }), { 'data-k': 'casual' }),
          button('', [icon('lock'), t('Private Lobby', 'Private lobby')], () => create(false), { 'data-k': 'private' }),
          button('', [icon('globe'), t('Öffentliche Lobby', 'Public lobby')], () => create(true), { 'data-k': 'public' })),
      ];
    });
    const create = async (isPublic: boolean) => {
      await rpc('lobby.create', { mode, isPublic });
      go('lobby');
    };
    const drawList = () => list.replaceChildren(...MODES.map((m) => button(`moderow${m === mode ? ' on' : ''}`, [h('b', MODE_NAME[m]()), h('small', t(`${modeSize(m)} Spieler`, `${modeSize(m)} players`))], () => {
      mode = m;
      drawList();
      redraw(detail);
      list.querySelector<HTMLElement>('.on')?.focus();
    })), h('hr'), button('moderow slim', [icon('door'), t('Code eingeben', 'Enter code')], joinDialog), button('moderow slim', [icon('search'), t('Offene Lobbys', 'Open lobbies')], browse));
    drawList();
    return [list, detail];
  });
}
function timer(since: number) {
  const e = h('b.clock', '0:00');
  const tick = () => {
    const s = Math.max(0, Math.floor((Date.now() - since) / 1000));
    e.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (e.isConnected || s < 2) setTimeout(tick, 500);
  };
  tick();
  return e;
}
export function joinDialog() {
  const input = h<HTMLInputElement>('input.code', { maxLength: 5, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'XXXXX', 'aria-label': t('Einladungscode', 'Invite code') });
  input.oninput = () => (input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  input.onkeydown = (e) => e.key === 'Enter' && (m.el.querySelector('footer .primary') as HTMLElement).click();
  const join = async (spectate: boolean) => {
    await rpc('lobby.join', { code: input.value, spectate });
    m.close();
    go('lobby');
  };
  const m = modal(t('Lobby beitreten', 'Join lobby'), field(t('Einladungscode', 'Invite code'), input, t('Fünf Zeichen, vom Host der Lobby.', 'Five characters, from the lobby host.')), [button('', t('Zuschauen', 'Spectate'), () => join(true)), button('primary', t('Beitreten', 'Join'), () => join(false))]);
}
function browse() {
  const list = load('div.rows', () => rpc('lobby.list'), (rows) =>
    rows.length
      ? rows.map((l) => h('div.row', h('div', h('b', t(`Lobby von ${l.host}`, `${l.host}'s lobby`)), h('small', `${MODE_NAME[l.mode]()} · ${mapTitle(l.mapName) || t('Zufällige Map', 'Random map')}`)), h('span.mono', `${l.players}/${l.max}`), button('small', l.state === 'match' || l.players >= l.max ? t('Zuschauen', 'Spectate') : t('Beitreten', 'Join'), async () => {
          await rpc('lobby.join', { code: l.code, spectate: l.state === 'match' || l.players >= l.max });
          m.close();
          go('lobby');
        })))
      : empty(t('Gerade ist keine öffentliche Lobby offen. Eröffne die erste.', 'No public lobby is open right now. Open the first one.')));
  const m = modal(t('Offene Lobbys', 'Open lobbies'), list, [button('', t('Aktualisieren', 'Refresh'), () => redraw(list))], 'wide');
}

function watchTab() {
  return gated('div.pad', () => t('Zum Zuschauen brauchst du eine Verbindung zum Spielserver.', 'Spectating needs the game server.'), () => {
    const list = load('div.rows', () => rpc('match.live'), (rows) =>
      rows.length
        ? rows.map((m) => h('div.row', h('div', h('b', m.players.slice(0, 4).join(' · ') + (m.players.length > 4 ? ` +${m.players.length - 4}` : '')), h('small', `${MODE_NAME[m.mode]()} · ${mapTitle(m.mapName)}${m.ranked ? ` · ${t('Rangliste', 'Ranked')}` : ''}`)), h('span.dim', icon('eye'), ` ${m.spectators}`), button('small primary', t('Zuschauen', 'Watch'), () => rpc('match.spectate', { id: m.id }))))
        : empty(t('Im Moment läuft kein Match.', 'No match is running right now.')));
    return [h('div.headline', h('h2', t('Laufende Matches', 'Live matches')), button('small', t('Aktualisieren', 'Refresh'), () => redraw(list))), list];
  });
}

// ---------- Lokal ----------
const local = { kind: 'cpu' as 'cpu' | 'versus' | 'training', mode: 'duel' as OnlineMode, map: 'threshold', level: 2, p1: -1, p2: 1 };
const mapsOf = (m: OnlineMode) => (m === 'royale' ? ROYALE_MAPS : m === 'ffa' ? FFA_MAPS : m === 'duel' ? DUEL_MAPS : TEAM_MAPS);
function localTab() {
  const e = h('div.localsetup');
  if (local.p1 < 0) local.p1 = state.me?.ch ?? 0;
  const draw = () => {
    const m = local.kind === 'cpu' ? local.mode : 'duel';
    const maps = mapsOf(m);
    if (!maps.includes(local.map)) local.map = maps[0]!;
    const pickRow = (label: string, key: 'p1' | 'p2') => h('div.pickrow', h('h3', label), h('div.chips', CHARACTERS.map((c, i) => button(`chip${local[key] === i ? ' on' : ''}`, [h('img', { src: portrait(i, 0), alt: '' }), h('span', c.name)], () => {
      local[key] = i;
      draw();
    }, { disabled: key === 'p1' && !owns(i), title: key === 'p1' && !owns(i) ? t('Noch nicht freigeschaltet', 'Not unlocked yet') : tt(c.role), 'data-k': `${key}${i}` }))));
    const seg = <T extends string | number>(label: string, items: [T, string][], cur: T, set: (v: T) => void) => h('div.pickrow', h('h3', label), h('div.seg', items.map(([v, l]) => button(v === cur ? 'on' : '', l, () => {
      set(v);
      draw();
    }, { 'data-k': `${label}${v}` }))));
    const focus = (document.activeElement as HTMLElement | null)?.dataset?.k;
    e.replaceChildren(
      h('div.setup',
        seg(t('Art', 'Type'), [['cpu', t('Gegen CPU', 'Versus CPU')], ['versus', t('Zu zweit', 'Two players')], ['training', t('Training', 'Training')]], local.kind, (v) => (local.kind = v)),
        local.kind === 'cpu' && seg(t('Modus', 'Mode'), MODES.map((x) => [x, MODE_NAME[x]()]), local.mode, (v) => (local.mode = v)),
        local.kind === 'cpu' && seg(t('Stärke', 'Difficulty'), [[1, t('Leicht', 'Easy')], [2, t('Mittel', 'Medium')], [3, t('Schwer', 'Hard')]], local.level, (v) => (local.level = v)),
        pickRow(local.kind === 'versus' ? t('Spieler 1', 'Player 1') : t('Dein Kämpfer', 'Your fighter'), 'p1'),
        (local.kind !== 'cpu' || m === 'duel') && pickRow(local.kind === 'versus' ? t('Spieler 2', 'Player 2') : local.kind === 'training' ? t('Puppe', 'Dummy') : t('Gegner', 'Opponent'), 'p2'),
        seg('Map', maps.map((x) => [x, mapLabel(x, MAPS[x]!.name)]), local.map, (v) => (local.map = v))),
      h('div.setupgo', h('p.dim', local.kind === 'versus' ? t('Spieler 2 nutzt die Pfeiltasten mit Ziffernblock oder ein Gamepad.', 'Player 2 uses the arrow keys with the numpad, or a gamepad.') : t('Lokale Kämpfe geben keine XP, sie laufen ohne Server.', 'Local fights grant no XP because no server checks them.')), button('primary big', [icon('fist'), t('Kampf starten', 'Start fight')], startLocal)),
    );
    if (focus) e.querySelector<HTMLElement>(`[data-k="${CSS.escape(focus)}"]`)?.focus();
  };
  draw();
  return e;
}
function startLocal() {
  const m: Mode = local.kind === 'training' ? 'training' : local.kind === 'versus' ? 'duel' : local.mode;
  playLocal(localConfig(m, local.map, local.p1, local.p2, local.level, local.kind === 'versus'), local.kind === 'versus');
}
export function localConfig(m: Mode, map: string | MatchConfig['map'], p1: number, p2: number, level: number, versus: boolean): MatchConfig {
  const info = MODE_INFO[m === 'training' ? 'duel' : m];
  const teams = info.teams;
  const data = typeof map === 'string' ? MAPS[map]! : map;
  // Gemischte Gegner, damit sich Figuren erst ab dem neunten Kämpfer wiederholen.
  const pool = CHARACTERS.map((_, i) => i).filter((i) => i !== p1).sort(() => Math.random() - 0.5);
  pool.push(p1, ...pool);
  return {
    mode: m, map: data, rounds: info.rounds, time: info.time, score: info.score, seed: Math.floor(Math.random() * 2 ** 31),
    players: Array.from({ length: info.size }, (_, i) => {
      const ch = i === 0 ? p1 : i === 1 && info.size === 2 ? p2 : pool[i - 1]!;
      const mine = i === 0 && state.me?.ch === ch;
      const human = i === 0 || (versus && i === 1);
      // Gleiche Figur: Gegner bekommt eine andere Farbe, damit man sie unterscheidet.
      const skin = mine ? state.me!.skin : i > 0 && (ch === p1 || i > 8) ? 1 : 0;
      return { id: `local${i}`, name: i === 0 ? (state.me?.name ?? t('Du', 'You')) : versus ? t('Spieler 2', 'Player 2') : `${CHARACTERS[ch]!.name}${i > 8 ? ' II' : ''}`, ch, skin, team: teams ? i % 2 : i, bot: human ? 0 : level };
    }),
  };
}
