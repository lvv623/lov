import { TIERS, tierOf, type LeaderRow } from '@afterverse/shared';
import { rpc, state } from '../../net';
import { num, settings, t, tt } from '../../settings';
import { avatar, bar, gated, tierTag } from '../common';
import { button, empty, h, load, tabs } from '../dom';
import { go, register } from '../router';

register('ladder', () => {
  let scope: 'global' | 'friends' = 'global';
  let season: number | undefined;
  const el = h('section', bar(t('Rangliste', 'Leaderboard')), gated('main.laddergrid', () => t('Die Rangliste liegt auf dem Spielserver.', 'The leaderboard is stored on the game server.'), () => {
    const box = h('div.ladder');
    const draw = () => {
      box.replaceChildren(load('div.fillcol', () => rpc('ladder.get', { scope, season }), (d) => {
        const row = (r: LeaderRow, cls = '') => button(`lrow${r.id === state.me!.id ? ' me' : ''}${cls}`, [h(`b.rank${r.rank <= 3 ? '.top' : ''}`, r.rank), avatar(r), h('span.nm', r.name, h('small', `Level ${r.level}`)), h('span.wl', `${r.wins} : ${r.losses}`), tierTag(r.rating)], () => go('profile', { id: r.id }));
        const cur = d.seasons.find((s) => s.id === d.season);
        const pick = h<HTMLSelectElement>('select', { 'aria-label': t('Saison', 'Season') }, d.seasons.map((s) => h('option', { value: String(s.id), selected: s.id === d.season }, t(`Saison ${s.name}`, `Season ${s.name}`))));
        pick.onchange = () => {
          season = Number(pick.value);
          draw();
        };
        return [
          h('div.headline', tabs([['global', t('Weltweit', 'Global')], ['friends', t('Freunde', 'Friends')]], scope, (k) => {
            scope = k;
            draw();
          }), pick, cur && new Date(cur.ends) > new Date() && h('small.dim', t(`endet am ${new Date(cur.ends).toLocaleDateString(settings.lang)}`, `ends ${new Date(cur.ends).toLocaleDateString(settings.lang)}`))),
          d.rows.length ? h('div.scroll.rows', d.rows.map((r) => row(r))) : empty(t('In dieser Saison hat noch niemand ein Ranglisten-Match gespielt.', 'Nobody has played a ranked match this season yet.'), button('primary', t('Erstes Match suchen', 'Find the first match'), () => go('play', { tab: 'online' }))),
          d.me && !d.rows.some((r) => r.id === d.me!.id) && h('div.rows.pinned', row(d.me, ' pinned')),
        ];
      }));
    };
    draw();
    const me = state.me!;
    const tier = tierOf(me.rating);
    const next = TIERS[TIERS.indexOf(tier) + 1];
    return [box, h('aside.tierside', h('h3', t('Dein Rang', 'Your rank')), h('div.bigtier', { style: `--c:${tier.color}` }, h('i'), h('b', tt(tier.name)), h('span', num(me.rating))), next && h('p.dim', t(`Noch ${next.min - me.rating} Punkte bis ${tt(next.name)}`, `${next.min - me.rating} points to ${tt(next.name)}`)),
      h('div.tierlist', [...TIERS].reverse().map((x) => h(`div${x === tier ? '.on' : ''}`, { style: `--c:${x.color}` }, h('i'), h('span', tt(x.name)), h('small', num(x.min))))))];
  }));
  return { el };
});
