import { ACHIEVEMENTS, CHARACTERS } from '@afterverse/shared';
import { portrait } from '../../game/rig';
import { rpc, setState, state } from '../../net';
import { num, t, tt } from '../../settings';
import { bar, gated, hex, owns, ownsSkin } from '../common';
import { button, empty, h, icon, live, redraw, tabs } from '../dom';
import { go, register } from '../router';
import { RARITY, RCOLOR, buy } from './characters';

let filter: 'chars' | 'skins' = 'chars';
register('shop', () => ({
  el: h('section', bar('Shop'), gated('main.fill', () => t('Der Shop braucht eine Verbindung zum Spielserver.', 'The shop needs the game server.'), () => {
    const list = live('div.scroll', ['me'], () => {
      const chars = CHARACTERS.map((c, i) => ({ c, i })).filter((x) => !owns(x.i));
      const skins = CHARACTERS.flatMap((c, i) => c.skins.map((s, k) => ({ c, i, s, k }))).filter((x) => x.s.price > 0 && !ownsSkin(x.i, x.k) && !state.me!.items.includes(x.s.id)).sort((a, b) => Number(owns(b.i)) - Number(owns(a.i)) || a.s.price - b.s.price);
      return h('div', { 'data-scroll': '' }, h('div.headline', tabs([['chars', t('Kämpfer', 'Fighters')], ['skins', 'Skins']], filter, (k) => {
        filter = k;
        redraw(list);
      }), h('p.dim', t('Shards gibt es nur fürs Spielen, nicht für echtes Geld.', 'Shards are earned by playing, never for real money.'))),
      filter === 'chars'
        ? chars.length
          ? h('div.shopchars', chars.map(({ c, i }) => h('article.offer', { style: `--rc:${hex(c.skins[0]!.glow)}` }, button('pic', h('img', { src: portrait(i, 0, false), alt: '' }), () => go('characters', { ch: i }), { 'aria-label': t(`${c.name} ansehen`, `View ${c.name}`) }), h('div', h('b', c.name), h('small', tt(c.role)), h('small.dim', t(`Kostenlos ab Level ${c.level}`, `Free at level ${c.level}`))), button('primary', [icon('shard'), num(c.price)], () => buy(c.id, c.name, c.price), { 'data-k': c.id }))))
          : empty(t('Du besitzt alle Kämpfer.', 'You own every fighter.'))
        : skins.length
          ? h('div.shopskins', skins.map(({ c, i, s, k }) => h('article.offer.skinoffer', { style: `--rc:${RCOLOR[s.rarity]}` }, button('pic', h('img', { src: portrait(i, k), alt: '' }), () => go('characters', { ch: i, skin: k }), { 'aria-label': t('Ansehen', 'View') }), h('div', h('b', tt(s.name)), h('small', `${c.name} · ${RARITY[s.rarity]!()}`)), owns(i) ? button('small primary', [icon('shard'), num(s.price)], () => buy(s.id, `${c.name} ${tt(s.name)}`, s.price), { 'data-k': s.id }) : h('small.dim', icon('lock'), t(`Erst ${c.name} freischalten`, `Unlock ${c.name} first`)))))
          : empty(t('Du besitzt alle Skins.', 'You own every skin.')));
    });
    return list;
  })),
}));

register('inventory', () => ({
  el: h('section', bar(t('Inventar', 'Inventory')), gated('main.fill', () => t('Dein Inventar liegt auf dem Spielserver.', 'Your inventory is stored on the game server.'), () => live('div.scroll', ['me'], () => {
    const me = state.me!;
    const wear = async (ch: string, skin: number) => setState('me', await rpc('me.equip', { ch, skin }));
    return h('div', { 'data-scroll': '' },
      CHARACTERS.map((c, i) => owns(i) && h('div.invrow', h('div.invhead', h('b', c.name), h('small', tt(c.role))), h('div.invskins', c.skins.map((s, k) => ownsSkin(i, k) && button(`skin${(me.skins[c.id] ?? 0) === k ? ' worn' : ''}${me.ch === i && me.skin === k ? ' on' : ''}`, [h('img', { src: portrait(i, k), alt: '' }), h('span', tt(s.name)), me.ch === i && me.skin === k && icon('check')], () => wear(c.id, k), { 'data-k': s.id, style: `--rc:${RCOLOR[s.rarity]}`, title: t('Ausrüsten', 'Equip') }))))),
      h('h3', t('Abzeichen', 'Badges')),
      me.achievements.length
        ? h('div.badges', ACHIEVEMENTS.filter((a) => me.achievements.includes(a.id)).map((a) => button(`badgebtn${me.badge === a.id ? ' on' : ''}`, [icon(a.icon), h('span', tt(a.name))], async () => setState('me', await rpc('me.badge', { id: me.badge === a.id ? null : a.id })), { 'data-k': `a-${a.id}` })))
        : h('p.dim', t('Erfolge schalten Abzeichen für dein Profil frei.', 'Achievements unlock badges for your profile.')));
  }))),
}));
