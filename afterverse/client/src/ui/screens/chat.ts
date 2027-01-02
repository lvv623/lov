import { openChat, pushChat, rpc, setState, state, watch } from '../../net';
import { settings, t } from '../../settings';
import { avatar, bar, gated } from '../common';
import { button, h, icon, live, toast } from '../dom';
import { playerMenu } from '../people';
import { register } from '../router';

/** Verlauf und Eingabe für einen Kanal; `ch` ist global, lobby oder eine Spieler-ID. */
export function chatPane(ch: string, compact = false): HTMLElement {
  const dm = ch !== 'global' && ch !== 'lobby';
  const where = dm ? { ch: 'dm' as const, to: ch } : { ch: ch as 'global' | 'lobby' };
  const log = h('div.chatlog', { tabIndex: 0, role: 'log' });
  let n = -1;
  const draw = () => {
    const list = state.chats[ch] ?? [];
    if (list.length === n) return;
    const stick = n < 0 || log.scrollTop + log.clientHeight > log.scrollHeight - 40;
    n = list.length;
    log.replaceChildren(...(list.length
      ? list.map((m, i) => {
          const mine = m.from.id === state.me?.id;
          const head = list[i - 1]?.from.id !== m.from.id || m.at - list[i - 1]!.at > 300_000;
          return h(`div.msg${mine ? '.mine' : ''}`, head && h('header', mine ? h('b', t('Du', 'You')) : button('link', m.from.name, () => playerMenu(m.from.id, m.from.name)), h('time', new Date(m.at).toLocaleTimeString(settings.lang, { hour: '2-digit', minute: '2-digit' }))), h('p', m.text));
        })
      : [h('p.dim.center', dm ? t('Noch keine Nachrichten. Schreib die erste.', 'No messages yet. Write the first one.') : t('Hier ist es noch still.', 'It is quiet in here.'))]));
    if (stick) requestAnimationFrame(() => (log.scrollTop = log.scrollHeight));
  };
  const read = () => {
    openChat.key = ch;
    if (state.unread[ch]) setState('unread', { ...state.unread, [ch]: 0 });
  };
  const input = h<HTMLInputElement>('input', { maxLength: 300, placeholder: t('Nachricht schreiben', 'Write a message'), 'aria-label': t('Nachricht', 'Message'), autocomplete: 'off', enterKeyHint: 'send' });
  const send = async (e: Event) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    try {
      pushChat(await rpc('chat.send', { ...where, text }));
    } catch (x) {
      input.value = text;
      toast((x as Error).message, 'bad');
    }
  };
  const el = h(`div.chat${compact ? '.compact' : ''}`, log, h('form', { onsubmit: send }, input, h('button.icon', { type: 'submit', 'aria-label': t('Senden', 'Send') }, icon('send'))));
  draw();
  read();
  void rpc('chat.history', where).then((l) => {
    setState('chats', { ...state.chats, [ch]: l });
    n = -1;
    draw();
  }, () => {});
  let seen = false;
  const stop = watch((k) => {
    if (el.isConnected) seen = true;
    else if (seen) {
      if (openChat.key === ch) openChat.key = '';
      return stop();
    }
    if (k === 'chats') {
      draw();
    }
  });
  return el;
}

register('chat', (p?: { ch?: string }) => {
  let ch = p?.ch ?? 'global';
  const main = h('div.chatmain');
  const open = (k: string) => {
    ch = k;
    main.replaceChildren(chatPane(k));
    setState('unread', { ...state.unread, [k]: 0 });
  };
  const body = gated('main.chatgrid', () => t('Zum Chatten brauchst du eine Verbindung zum Spielserver.', 'Chat needs the game server.'), () => {
    const list = live('aside.channels', ['friends', 'unread', 'lobby'], () => {
      const row = (k: string, name: string, pic: Node, sub = '') => button(`channel${k === ch ? ' on' : ''}`, [pic, h('div', h('b', name), sub && h('small', sub)), (state.unread[k] ?? 0) > 0 && h('em', state.unread[k])], () => open(k), { 'data-k': k });
      return [
        row('global', t('Alle', 'Everyone'), icon('globe'), t('Öffentlicher Chat', 'Public chat')), state.lobby && row('lobby', 'Lobby', icon('users'), state.lobby.code),
        h('h3', t('Freunde', 'Friends')), state.friends.filter((f) => f.status === 'friend').sort((a, b) => Number(b.presence !== 'offline') - Number(a.presence !== 'offline')).map((f) => row(f.id, f.name, avatar(f, f.presence === 'offline' ? '' : 'online'))),
        !state.friends.some((f) => f.status === 'friend') && h('p.dim', t('Direktnachrichten gehen an Freunde.', 'Direct messages go to friends.')),
      ];
    });
    open(ch === 'lobby' && !state.lobby ? 'global' : ch);
    return [list, main];
  });
  return { el: h('section', bar('Chat'), body), dispose: () => void (openChat.key = '') };
});
