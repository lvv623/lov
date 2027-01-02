import { ACHIEVEMENTS, TIERS, levelOf, type HistoryEntry } from '@afterverse/shared';
import { rpc, setState, state } from '../../net';
import { num, t, tt } from '../../settings';
import { MODE_NAME, STAT_ROWS, ago, avatar, badgeIcon, bar, gated, levelBar, mapTitle, tierTag, time } from '../common';
import { button, empty, h, icon, load, modal, tabs } from '../dom';
import { playReplay } from '../game';
import { playerMenu } from '../people';
import { register } from '../router';
import { nameDialog } from './login';

type P = { id?: string; tab?: 'stats' | 'history' | 'feats' };
register('profile', (p: P = {}) => {
  let tab = p.tab ?? 'stats';
  const body = gated('main.fill', () => t('Profile liegen auf dem Spielserver.', 'Profiles are stored on the game server.'), () => {
    const id = p.id ?? state.me!.id;
    const own = id === state.me!.id;
    return load('div.profile', () => rpc('profile.get', { id }), (d) => {
      const u = own ? { ...d.profile, name: state.me!.name } : d.profile;
      const content = h('div.scroll');
      const nav = h('div');
      const tt_ = d.totals;
      const draw = () => {
        p.tab = tab;
        nav.replaceChildren(tabs([['stats', t('Statistik', 'Stats')], ['history', t('Verlauf', 'History')], ['feats', t('Erfolge', 'Achievements')]], tab, (k) => {
          tab = k;
          draw();
        }));
        content.replaceChildren(tab === 'stats' ? stats() : tab === 'feats' ? feats() : load('div.rows', () => rpc('history.list', { id }), (l) => (l.length ? l.map(entry) : empty(own ? t('Noch kein Online-Match gespielt.', 'No online match played yet.') : t('Noch keine Matches.', 'No matches yet.')))));
      };
      const stats = () => {
        const big = (v: string, l: string) => h('div.bigstat', h('b', v), h('span', l));
        return h('div',
          h('div.bigstats', big(num(tt_.matches), 'Matches'), big(num(tt_.wins), t('Siege', 'Wins')), big(tt_.matches ? `${Math.round((tt_.wins / tt_.matches) * 100)} %` : '–', t('Siegquote', 'Win rate')), big(tt_.deaths ? num(Math.round((tt_.kills / tt_.deaths) * 100) / 100) : num(tt_.kills), t('K. o. je Tod', 'KOs per death')), big(tt_.seconds >= 3600 ? `${num(Math.round(tt_.seconds / 360) / 10)} h` : `${Math.round(tt_.seconds / 60)} min`, t('Kampfzeit', 'Time fought'))),
          h('div.statlist', STAT_ROWS.map(([k, l]) => h('div', h('span', l()), h('b', num(Math.round(tt_[k])))))),
          h('h3', t('Rangliste', 'Ranked')), h('div.statlist', h('div', h('span', t('Saisonbilanz', 'Season record')), h('b', `${d.wins} : ${d.losses}`)), h('div', h('span', t('Bester Wert', 'Peak')), h('b', num(d.peak)))),
          h('div.tiers', TIERS.map((x) => h(`div${u.rating >= x.min ? '.got' : ''}`, { style: `--c:${x.color}` }, h('i'), h('span', tt(x.name)), h('small', num(x.min))))));
      };
      const feats = () => {
        const x = own ? { level: state.me!.level, rating: state.me!.peak, friends: state.friends.filter((f) => f.status === 'friend').length, maps: NaN, items: state.me!.items.length, royaleWins: NaN, tournaments: NaN } : { level: u.level, rating: d.peak, friends: NaN, maps: NaN, items: NaN, royaleWins: NaN, tournaments: NaN };
        return h('div.feats', ACHIEVEMENTS.map((a) => {
          const got = d.achievements.includes(a.id);
          const v = a.value(d.totals, x);
          const wear = own && got;
          const inner = [h('span.medal', icon(a.icon)), h('div', h('b', tt(a.name)), h('small', tt(a.text)), !got && Number.isFinite(v) && a.goal > 1 && h('div.prog', h('i', { style: `width:${Math.min(100, (v / a.goal) * 100)}%` }))), got ? icon('check') : h('small.reward', `${a.shards}`, icon('shard'))];
          return wear ? button(`feat got${state.me!.badge === a.id ? ' on' : ''}`, inner, async () => {
            setState('me', await rpc('me.badge', { id: state.me!.badge === a.id ? null : a.id }));
            head.querySelector('.badgeslot')?.replaceChildren(...[badgeIcon(state.me!.badge)].filter((n): n is NonNullable<typeof n> => n !== null));
            draw();
          }, { title: t('Als Abzeichen tragen', 'Wear as badge') }) : h(`div.feat${got ? '.got' : ''}`, inner);
        }));
      };
      const lv = own ? levelOf(state.me!.xp) : null;
      const nameEl = h('h2', u.name, h('span.badgeslot', badgeIcon(own ? state.me!.badge : u.badge)));
      const head = h('div.phead', avatar(u, 'big'), h('div', nameEl, h('p', `Level ${u.level}`, lv && h('small', ` ${num(lv.into)} / ${num(lv.need)} XP`)), own && levelBar(state.me!.xp)), tierTag(u.rating), h('div.gap'),
        own ? button('small', [icon('edit'), t('Namen ändern', 'Change name')], () => nameDialog()) : button('small', [icon('more'), t('Aktionen', 'Actions')], () => playerMenu(id, u.name)));
      draw();
      return [head, nav, content];
    });
  });
  const entry = (e: HistoryEntry) => h(`div.row.hist${e.won ? '.won' : ''}`, avatar({ ch: e.ch, skin: 0 }),
    h('div', h('b', e.won ? t('Sieg', 'Win') : e.mode === 'ffa' || e.mode === 'royale' ? t(`Platz ${e.place}`, `Place ${e.place}`) : t('Niederlage', 'Loss')), h('small', `${MODE_NAME[e.mode]()}${e.ranked ? ` · ${t('Rangliste', 'Ranked')}` : ''} · ${mapTitle(e.mapName)} · ${time(e.seconds)}`)),
    h('div.opp', h('span', e.opponents.slice(0, 2).join(', ') + (e.opponents.length > 2 ? ` +${e.opponents.length - 2}` : '')), h('small', ago(e.at))),
    e.ranked && h(`b.delta${e.ratingDelta < 0 ? '.minus' : ''}`, `${e.ratingDelta >= 0 ? '+' : '−'}${Math.abs(e.ratingDelta)}`),
    button('small', t('Details', 'Details'), () => modal(`${mapTitle(e.mapName)} · ${new Date(e.at).toLocaleString()}`, h('div.statlist', STAT_ROWS.map(([k, l]) => h('div', h('span', l()), h('b', num(Math.round(e.stats[k])))))))),
    e.replay && button('small', [icon('film'), 'Replay'], () => playReplay(e.matchId)));
  return { el: h('section', bar(p.id && p.id !== state.me?.id ? t('Spielerprofil', 'Player profile') : t('Dein Profil', 'Your profile')), body) };
});
