import type { Friend } from '@afterverse/shared';
import { rpc, setState, state } from '../../net';
import { t } from '../../settings';
import { avatar, bar, copy, gated, tierTag } from '../common';
import { button, empty, h, icon, live, toast } from '../dom';
import { playerMenu } from '../people';
import { go, register } from '../router';

const PRES = { offline: () => 'Offline', online: () => 'Online', lobby: () => t('In einer Lobby', 'In a lobby'), match: () => t('Im Match', 'In a match'), queue: () => t('Sucht ein Match', 'Searching for a match') };
register('friends', () => {
  const input = h<HTMLInputElement>('input', { maxLength: 20, placeholder: t('Name oder Freundescode', 'Name or friend code'), 'aria-label': t('Name oder Freundescode', 'Name or friend code'), autocomplete: 'off', spellcheck: false });
  const add = async (e: Event) => {
    e.preventDefault();
    if (!input.value.trim()) return;
    try {
      setState('friends', await rpc('friends.add', { query: input.value.trim() }));
      toast(t('Anfrage gesendet', 'Request sent'), 'good');
      input.value = '';
    } catch (x) {
      toast((x as Error).message, 'bad');
    }
  };
  const call = (n: 'friends.accept' | 'friends.remove', id: string) => async () => setState('friends', await rpc(n, { id }));
  const row = (f: Friend) => h(`div.row.person${f.presence === 'offline' ? '.off' : ''}`,
    button('who', [avatar(f, f.presence === 'offline' ? '' : 'online'), h('div', h('b', f.name), h('small', f.status === 'friend' ? PRES[f.presence]() : f.status === 'incoming' ? t('Möchte dein Freund sein', 'Wants to be friends') : f.status === 'outgoing' ? t('Anfrage gesendet', 'Request sent') : t('Blockiert', 'Blocked')))], () => playerMenu(f.id, f.name), { 'data-k': `w${f.id}` }),
    tierTag(f.rating, false),
    f.status === 'incoming' && [button('small primary', t('Annehmen', 'Accept'), call('friends.accept', f.id), { 'data-k': `a${f.id}` }), button('small', t('Ablehnen', 'Decline'), call('friends.remove', f.id), { 'data-k': `d${f.id}` })],
    f.status === 'friend' && [
      f.matchId && button('small', [icon('eye'), t('Zuschauen', 'Watch')], () => rpc('match.spectate', { id: f.matchId! }), { 'data-k': `s${f.id}` }),
      f.presence !== 'offline' && button('small', [icon('fist'), t('Einladen', 'Invite')], async () => {
        if (!state.lobby) await rpc('lobby.create', { mode: 'duel', isPublic: false });
        await rpc('lobby.invite', { id: f.id });
        toast(t(`${f.name} ist eingeladen`, `${f.name} has been invited`), 'good');
        go('lobby');
      }, { 'data-k': `i${f.id}` }),
      button('icon', [icon('chat'), (state.unread[f.id] ?? 0) > 0 && h('em', state.unread[f.id])], () => go('chat', { ch: f.id }), { 'aria-label': t('Nachricht schreiben', 'Send message'), 'data-k': `c${f.id}` })],
    f.status === 'blocked' && button('small', t('Aufheben', 'Unblock'), call('friends.remove', f.id), { 'data-k': `u${f.id}` }));
  return {
    el: h('section', bar(t('Freunde', 'Friends')), gated('main.friendsgrid', () => t('Deine Freundesliste braucht eine Verbindung zum Spielserver.', 'Your friends list needs the game server.'), () => [
      h('aside', h('form.addfriend', { onsubmit: add }, h('h3', t('Freund hinzufügen', 'Add a friend')), h('div.inline', input, h('button.primary', { type: 'submit' }, t('Senden', 'Send')))),
        h('div.mycode', h('small', t('Dein Freundescode', 'Your friend code')), h('b.mono', state.me!.friendCode), button('icon', icon('copy'), () => copy(state.me!.friendCode), { 'aria-label': t('Kopieren', 'Copy') }))),
      live('div.scroll', ['friends', 'unread'], () => {
        const by = (s: Friend['status']) => state.friends.filter((f) => f.status === s);
        const on = by('friend').filter((f) => f.presence !== 'offline');
        const off = by('friend').filter((f) => f.presence === 'offline');
        const part = (title: string, l: Friend[]) => l.length > 0 && [h('h3', `${title} (${l.length})`), h('div.rows', l.map(row))];
        return h('div', { 'data-scroll': '' }, state.friends.length ? [part(t('Anfragen', 'Requests'), by('incoming')), part('Online', on), part('Offline', off), part(t('Gesendet', 'Sent'), by('outgoing')), part(t('Blockiert', 'Blocked'), by('blocked'))] : empty(t('Noch keine Freunde. Gib deinen Code weiter oder trag einen Namen ein.', 'No friends yet. Share your code or enter a name.')));
      }),
    ])),
  };
});
