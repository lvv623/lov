import { CHARACTERS, DAILY, MISSIONS } from '@afterverse/shared';
import { sfx } from '../../audio';
import { rpc, setState, state } from '../../net';
import type { Preview } from '../../preview3d';
import { num, t, tt } from '../../settings';
import { avatar, badgeIcon, levelBar, shards, statusChip, tierTag } from '../common';
import { button, h, icon, live, modal, redraw, toast } from '../dom';
import { go, register } from '../router';

const NAV: [string, () => string, () => string][] = [
  ['play', () => t('Spielen', 'Play'), () => t('Online, lokal, Training', 'Online, local, training')],
  ['characters', () => t('Kämpfer', 'Fighters'), () => t('Auswählen und ausrüsten', 'Choose and equip')],
  ['shop', () => 'Shop', () => t('Figuren und Skins', 'Fighters and skins')],
  ['inventory', () => t('Inventar', 'Inventory'), () => t('Alles, was dir gehört', 'Everything you own')],
  ['ladder', () => t('Rangliste', 'Leaderboard'), () => t('Laufende Saison', 'Current season')],
  ['tournaments', () => t('Turniere', 'Tournaments'), () => t('K.-o.-Turniere für 4 bis 16', 'Knockout cups for 4 to 16')],
  ['editor', () => t('Map-Editor', 'Map editor'), () => t('Eigene Arenen bauen', 'Build your own arenas')],
];

register('home', () => {
  let preview: Preview | null = null;
  let gone = false;
  const stage = h('div.stage');
  const ch = state.me?.ch ?? 0;
  const skin = state.me?.skin ?? 0;
  void import('../../preview3d').then(({ createPreview }) => {
    if (gone) return;
    preview = createPreview(ch, skin);
    stage.prepend(preview.el);
  });
  const caption = live('div.stagecap', ['me'], () => {
    const c = CHARACTERS[state.me?.ch ?? 0]!;
    preview?.show(state.me?.ch ?? 0, state.me?.skin ?? 0);
    return [h('b', c.name), h('span', tt(c.skins[state.me?.skin ?? 0]!.name)), button('small', t('Angriff zeigen', 'Show attack'), () => preview?.play([...['p3', 'k2', 'up', 'heavy'], ...[c.special, c.ult].map(idOf)][Math.floor(Math.random() * 6)]!), { 'data-k': 'atk' })];
  });
  stage.append(caption);

  const top = h('header.hometop',
    live('div.who', ['me', 'needLogin', 'status'], () =>
      state.me
        ? button('whoami', [avatar(state.me), h('div', h('div.name', state.me.name, badgeIcon(state.me.badge)), h('div.sub', `Level ${state.me.level}`, levelBar(state.me.xp)))], () => go('profile'), { 'data-k': 'who' })
        : state.needLogin ? button('primary', t('Anmelden', 'Sign in'), () => go('login'), { 'data-k': 'login' }) : h('span.dim', t('Lokales Spiel', 'Local play'))),
    h('div.gap'), statusChip(),
    live('div.topright', ['me', 'friends', 'unread'], () => {
      const on = state.friends.filter((f) => f.status === 'friend' && f.presence !== 'offline').length;
      const req = state.friends.filter((f) => f.status === 'incoming').length;
      const un = Object.values(state.unread).reduce((a, b) => a + b, 0);
      return [
        state.me && shards(state.me.shards),
        state.me && button('icon', [icon('gift'), (state.me.daily.available || claimable()) && h('em.dot')], rewards, { 'aria-label': t('Belohnungen und Missionen', 'Rewards and missions'), 'data-k': 'gift' }),
        button('icon', [icon('users'), req ? h('em', req) : on ? h('em.ok', on) : null], () => go('friends'), { 'aria-label': t('Freunde', 'Friends'), 'data-k': 'friends' }),
        button('icon', [icon('chat'), un > 0 && h('em', un)], () => go('chat'), { 'aria-label': 'Chat', 'data-k': 'chat' }),
        button('icon', icon('gear'), () => go('settings'), { 'aria-label': t('Einstellungen', 'Settings'), 'data-k': 'gear' }),
      ];
    }));
  const nav = h('nav.mainnav', h('div.logo', { 'aria-label': 'Stickman: Afterverse' }, h('small', 'STICKMAN'), h('strong', { 'data-t': 'AFTERVERSE' }, 'AFTERVERSE')),
    NAV.map(([id, label, sub]) => button(id === 'play' ? 'nav main' : 'nav', [h('span', label()), h('small', sub())], () => go(id))));
  const side = live('aside.homeside', ['me', 'lobby'], () => [
    state.lobby && button('lobbycard glass', [h('small', t('Deine Lobby', 'Your lobby')), h('b.mono', state.lobby.code), h('span', t(`${state.lobby.members.length} Mitglieder`, `${state.lobby.members.length} members`))], () => go('lobby'), { 'data-k': 'lobby' }),
    state.me && h('div.rankcard', tierTag(state.me.rating), h('small', t(`Saison ${state.me.season.name}`, `Season ${state.me.season.name}`))),
    state.me && missionList(true),
  ]);
  return { el: h('section.home', top, nav, stage, side), dispose: () => ((gone = true), preview?.dispose()) };
});
import { MOVES } from '@afterverse/shared';
const idOf = (i: number) => MOVES[i]!.id;
const claimable = () => state.me?.missions.some((m) => !m.claimed && m.progress >= (MISSIONS.find((x) => x.id === m.id)?.goal ?? Infinity));

function missionList(compact = false) {
  return h(compact ? 'div.missions' : 'div.missions.big', h('h3', t('Missionen heute', "Today's missions")),
    state.me!.missions.map((m) => {
      const d = MISSIONS.find((x) => x.id === m.id)!;
      const done = m.progress >= d.goal;
      return h(`div.mission${m.claimed ? '.claimed' : ''}`, h('div', h('span', tt(d.text)), h('small', m.claimed ? t('Abgeholt', 'Claimed') : `${num(m.progress)} / ${num(d.goal)} · ${d.xp} XP · ${d.shards} Shards`)),
        done && !m.claimed
          ? button('small primary', t('Abholen', 'Claim'), async () => {
              const r = await rpc('mission.claim', { id: m.id });
              setState('me', r.me);
              sfx.coin();
              toast(`+${r.xp} XP · +${r.shards} Shards`, 'good');
            }, { 'data-k': `m-${m.id}` })
          : m.claimed ? icon('check') : h('i.ring', { style: `--p:${(m.progress / d.goal) * 360}deg` }));
    }));
}
export function rewards() {
  const body = live('div', ['me'], () => {
    const d = state.me!.daily;
    const next = d.available ? d.streak : d.streak - 1;
    return [
      h('div.daily', DAILY.map((v, i) => h(`div.day${i < (next % 7) || (!d.available && i === next % 7) ? '.got' : i === next % 7 ? '.now' : ''}`, h('small', t(`Tag ${i + 1}`, `Day ${i + 1}`)), icon('shard'), h('b', v)))),
      button('primary wide', d.available ? t('Heutige Belohnung abholen', "Claim today's reward") : t('Morgen gibt es mehr', 'More tomorrow'), async () => {
        const r = await rpc('daily.claim');
        setState('me', r.me);
        sfx.coin();
        toast(`+${r.shards} Shards`, 'good');
      }, { disabled: !d.available, 'data-k': 'daily' }),
      missionList(),
    ];
  });
  modal(t('Belohnungen', 'Rewards'), body, [], 'wide');
  void redraw;
}
