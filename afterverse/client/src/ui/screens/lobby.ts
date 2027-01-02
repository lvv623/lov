import { CHARACTERS, DUEL_MAPS, FFA_MAPS, MAPS, MODE_INFO, ROYALE_MAPS, TEAM_MAPS, type LobbyMember, type LobbyState, type MapListing, type OnlineMode } from '@afterverse/shared';
import { portrait } from '../../game/rig';
import { TEAM_COLORS } from '../../game/scene';
import { rpc, state, watch } from '../../net';
import { num, t } from '../../settings';
import { leaveVoice, mutePeer, isMuted, onVoice, voice } from '../../voice';
import { MODE_NAME, bar, copy, hex, mapLabel, tierTag } from '../common';
import { button, empty, h, icon, live, load, modal, tabs, toast } from '../dom';
import { voiceButtons } from '../game';
import { playerMenu } from '../people';
import { current, go, register } from '../router';
import { chatPane } from './chat';
import { mapThumb } from '../thumb';

const MODES = Object.keys(MODE_INFO) as OnlineMode[];
const mapsOf = (m: OnlineMode) => (m === 'royale' ? ROYALE_MAPS : m === 'ffa' ? FFA_MAPS : m === 'duel' ? DUEL_MAPS : TEAM_MAPS);

register('lobby', () => {
  const offs: (() => void)[] = [];
  const me = () => state.lobby?.members.find((m) => m.id === state.me?.id);
  const host = () => state.lobby?.hostId === state.me?.id;

  const card = (l: LobbyState, m: LobbyMember) => {
    const v = voice.peers.find((p) => p.id === m.id);
    const talking = m.id === state.me?.id ? voice.active && voice.speaking : v?.speaking;
    const self = m.id === state.me?.id;
    return h(`div.seat${m.ready || m.bot || m.id === l.hostId ? '.ready' : ''}${m.online ? '' : '.away'}${talking ? '.talking' : ''}`, { style: MODE_INFO[l.mode as OnlineMode].teams ? `--c:${hex(TEAM_COLORS()[m.team] ?? 0x8f7bff)}` : '' },
      button('face', h('img', { src: portrait(m.ch, m.skin, false), alt: '' }), () => (self ? go('characters') : m.bot ? undefined : playerMenu(m.id, m.name)), { 'aria-label': m.name, 'data-k': `f-${m.id}` }),
      h('div.seatname', m.id === l.hostId && icon('crown'), h('b', m.name)),
      h('small', !m.online ? t('Verbindung weg', 'Disconnected') : m.bot ? `CPU · ${[t('Leicht', 'Easy'), t('Mittel', 'Medium'), t('Schwer', 'Hard')][m.bot - 1]}` : m.id === l.hostId ? 'Host' : m.ready ? t('Bereit', 'Ready') : t('Nicht bereit', 'Not ready')),
      !m.bot && tierTag(m.rating, false),
      h('div.seatact',
        v && button('icon tiny', icon(isMuted(m.id) ? 'mute' : 'sound'), () => mutePeer(m.id, !isMuted(m.id)), { 'aria-label': isMuted(m.id) ? t('Wieder hören', 'Unmute') : t('Stummschalten', 'Mute'), 'data-k': `v-${m.id}` }),
        host() && !self && button('icon tiny', icon('close'), () => (m.bot ? rpc('lobby.bot', { remove: m.id }) : rpc('lobby.kick', { id: m.id })), { 'aria-label': t('Entfernen', 'Remove'), 'data-k': `x-${m.id}` })));
  };
  const free = (l: LobbyState, team: number, n: number) => {
    const mine = me();
    return h('div.seat.free', h('div.slot', icon('plus')),
      mine && !mine.spectator && MODE_INFO[l.mode as OnlineMode].teams && mine.team !== team ? button('small', t('Hierher wechseln', 'Move here'), () => rpc('lobby.team', { team }), { 'data-k': `t${team}${n}` }) : h('small', t('Freier Platz', 'Open slot')),
      host() && button('small', [icon('bot'), 'CPU'], () => addBot(), { 'data-k': `b${team}${n}` }));
  };
  const addBot = () => {
    const m = modal(t('CPU hinzufügen', 'Add CPU'), h('div.menu', ([1, 2, 3] as const).map((lv) => button('wide', [t('Leicht', 'Easy'), t('Mittel', 'Medium'), t('Schwer', 'Hard')][lv - 1]!, async () => {
      await rpc('lobby.bot', { add: lv });
      m.close();
    }))), [], 'slim');
  };
  const seats = live('div.seats', ['lobby'], () => {
    const l = state.lobby;
    if (!l) return null;
    const play = l.members.filter((m) => !m.spectator);
    if (MODE_INFO[l.mode as OnlineMode].teams) {
      const per = l.max / 2;
      return [0, 1].map((team) => {
        const list = play.filter((m) => m.team === team);
        return [h(`div.teamcol.t${team}`, list.map((m) => card(l, m)), Array.from({ length: Math.max(0, per - list.length) }, (_, i) => free(l, team, i))), team === 0 && h('div.vs', 'VS')];
      });
    }
    return h('div.ffacol', { 'data-scroll': '' }, play.map((m) => card(l, m)), play.length < l.max && free(l, -1, 0));
  });
  const watchers = live('div.watchers', ['lobby'], () => {
    const list = state.lobby?.members.filter((m) => m.spectator) ?? [];
    return list.length > 0 && [icon('eye'), list.map((m) => m.name).join(', ')];
  });

  const rules = live('div.rules', ['lobby'], () => {
    const l = state.lobby;
    if (!l) return null;
    const mode = l.mode as OnlineMode;
    const h0 = host();
    const open = l.state === 'open';
    const set = (p: Parameters<typeof rpc<'lobby.update'>>[1]) => rpc('lobby.update', p);
    const pick = <T extends string | number>(label: string, v: T, items: [T, string][], f: (v: T) => Promise<unknown>) => {
      const s = h<HTMLSelectElement>('select', { disabled: !h0 || !open, 'aria-label': label, 'data-k': label }, items.map(([k, n]) => h('option', { value: String(k), selected: k === v }, n)));
      s.addEventListener('change', () => void f(items.find(([k]) => String(k) === s.value)![0]).catch((e: Error) => toast(e.message, 'bad')));
      return h('label.rule', h('span', label), s);
    };
    const times = [...new Set([60, 99, 120, 150, 180, 240, 300, l.time])].sort((a, b) => a - b);
    return [
      button('mapcard', [mapThumb(MAPS[l.map] ?? null, l.map), h('div', h('small', 'Map'), h('b', mapLabel(l.map, l.mapName)))], () => h0 && mapPicker(mode), { disabled: !h0 || !open, 'data-k': 'map' }),
      pick(t('Modus', 'Mode'), mode, MODES.map((m) => [m, MODE_NAME[m]()]), (m) => set({ mode: m })),
      MODE_INFO[mode].teams && pick(t('Siege bis', 'Rounds to win'), l.rounds, [1, 2, 3, 4, 5].map((n) => [n, String(n)]), (n) => set({ rounds: n })),
      mode === 'ffa' && pick(t('K. o. bis Sieg', 'Knockouts to win'), l.score, [5, 10, 15, 20, 30].concat([5, 10, 15, 20, 30].includes(l.score) ? [] : [l.score]).map((n) => [n, String(n)]), (n) => set({ score: n })),
      mode !== 'royale' && pick(t('Zeit', 'Time'), l.time, times.map((n) => [n, `${num(n)} s`]), (n) => set({ time: n })),
      pick(t('Zugang', 'Access'), l.isPublic ? 1 : 0, [[0, t('Nur mit Code', 'Code only')], [1, t('Öffentlich', 'Public')]], (v) => set({ isPublic: v === 1 })),
    ];
  });
  const mapPicker = (mode: OnlineMode) => {
    const body = h('div');
    let tab: 'std' | 'mine' | 'all' = 'std';
    const choose = async (map: string) => {
      await rpc('lobby.update', { map });
      m.close();
    };
    const custom = (get: () => Promise<MapListing[]>, none: string) => load('div.rows', get, (r) => (r.length ? r.map((x) => h('div.row', h('div', h('b', x.name), h('small', `${x.owner} · ${x.code}`)), button('small primary', t('Wählen', 'Choose'), () => choose(`code:${x.code}`)))) : empty(none)));
    const draw = () => body.replaceChildren(tabs([['std', t('Arenen', 'Arenas')], ['mine', t('Meine Maps', 'My maps')], ['all', t('Community', 'Community')]], tab, (k) => {
      tab = k;
      draw();
    }), tab === 'std'
      ? h('div.mapgrid', ['random', ...mapsOf(mode)].map((id) => button('mapcard', [mapThumb(MAPS[id] ?? null, id), h('b', mapLabel(id, MAPS[id]?.name ?? ''))], () => choose(id))))
      : tab === 'mine' ? custom(() => rpc('maps.mine'), t('Du hast noch keine Map gespeichert. Der Map-Editor steht im Hauptmenü.', 'You have not saved a map yet. The map editor is in the main menu.')) : custom(() => rpc('maps.browse', {}), t('Noch hat niemand eine Map veröffentlicht.', 'Nobody has published a map yet.')));
    draw();
    const m = modal(t('Map wählen', 'Choose map'), body, [], 'wide');
  };

  const foot = live('div.lobbyfoot', ['lobby', 'queue'], () => {
    const l = state.lobby;
    const mine = me();
    if (!l || !mine) return null;
    if (l.state === 'match') return [h('p', t('Ein Match dieser Lobby läuft.', 'A match from this lobby is running.'))];
    if (state.queue) return [h('p', t('Deine Lobby sucht Gegner …', 'Your lobby is looking for opponents …')), host() && button('danger', t('Abbrechen', 'Cancel'), () => rpc('queue.leave'), { 'data-k': 'q' })];
    const waiting = l.members.filter((m) => !m.bot && !m.spectator && m.id !== l.hostId && !m.ready);
    return [
      button('', [icon('eye'), mine.spectator ? t('Mitspielen', 'Play') : t('Zuschauen', 'Spectate')], () => rpc('lobby.spectate', { spectate: !mine.spectator }), { 'data-k': 'spec' }),
      host()
        ? button('primary big', [icon('fist'), t('Kampf starten', 'Start fight')], () => rpc('lobby.start'), { 'data-k': 'start', title: waiting.length ? t(`Warten auf ${waiting.map((m) => m.name).join(', ')}`, `Waiting for ${waiting.map((m) => m.name).join(', ')}`) : '' })
        : !mine.spectator && button(mine.ready ? 'big' : 'primary big', mine.ready ? t('Doch nicht bereit', 'Not ready') : t('Bereit', 'Ready'), () => rpc('lobby.ready', { ready: !mine.ready }), { 'data-k': 'ready' }),
    ];
  });

  const invite = () => modal(t('Freunde einladen', 'Invite friends'), live('div.rows', ['friends', 'lobby'], () => {
    const list = state.friends.filter((f) => f.status === 'friend' && f.presence !== 'offline' && !state.lobby?.members.some((m) => m.id === f.id));
    return list.length
      ? list.map((f) => h('div.row', h('div', h('b', f.name), h('small', f.presence === 'match' ? t('Im Match', 'In a match') : 'Online')), button('small primary', t('Einladen', 'Invite'), async () => {
          await rpc('lobby.invite', { id: f.id });
          toast(t(`${f.name} ist eingeladen`, `${f.name} has been invited`), 'good');
        }, { 'data-k': `i-${f.id}` })))
      : empty(t('Gerade ist kein Freund online. Teile stattdessen den Code.', 'No friend is online right now. Share the code instead.'));
  }));
  const code = live('div.codebox', ['lobby'], () => state.lobby && [
    h('small', t('Einladungscode', 'Invite code')), h('b.mono', state.lobby.code),
    button('icon', icon('copy'), () => copy(state.lobby!.code), { 'aria-label': t('Code kopieren', 'Copy code'), 'data-k': 'copy' }),
    'share' in navigator && button('icon', icon('share'), () => navigator.share({ title: 'STICKMAN: AFTERVERSE', text: t(`Kämpf mit mir! Lobby-Code: ${state.lobby!.code}`, `Fight me! Lobby code: ${state.lobby!.code}`) }).catch(() => {}), { 'aria-label': t('Teilen', 'Share'), 'data-k': 'share' }),
    button('small', [icon('users'), t('Freunde einladen', 'Invite friends')], invite, { 'data-k': 'inv' }),
  ]);
  const mic = voiceButtons(true);
  offs.push(mic.off, onVoice(() => {
    // Nur die Hervorhebung ändern, damit offene Menüs und Fokus bleiben.
    (seats as unknown as { redraw(): void }).redraw();
  }));
  offs.push(watch((k) => k === 'lobby' && !state.lobby && current() === 'lobby' && go('play', { tab: 'online' }, { back: true })));
  const leave = async () => {
    leaveVoice();
    await rpc('lobby.leave').catch(() => {});
    if (current() === 'lobby') go('play', { tab: 'online' }, { back: true });
  };
  const el = h('section.lobby', bar('Lobby', code), h('main.lobbygrid', h('div.left', seats, watchers, foot), h('aside.glass', rules, mic.el, chatPane('lobby', true))));
  if (!state.lobby) queueMicrotask(() => current() === 'lobby' && go('play', { tab: 'online' }, { replace: true }));
  el.querySelector('.bar .gap')?.after(button('small', [icon('door'), t('Verlassen', 'Leave')], leave));
  void CHARACTERS;
  return { el, dispose: () => offs.forEach((f) => f()) };
});
