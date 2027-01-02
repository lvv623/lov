import '@fontsource-variable/archivo/wdth.css';
import './style.css';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { StatusBar } from '@capacitor/status-bar';
import { audioContext, setMood, sfx } from './audio';
import { start } from './auth';
import { bootGame } from './game/scene';
import { on, rpc, setState, state, watch } from './net';
import { onSetting, settings, t } from './settings';
import { chatKey } from './net';
import { MODE_NAME } from './ui/common';
import { toast } from './ui/dom';
import { inMatch } from './ui/game';
import { back, current, go, mount } from './ui/router';
import './ui/screens/home';
import { nameDialog } from './ui/screens/login';
import './ui/screens/play';
import './ui/screens/lobby';
import './ui/screens/characters';
import './ui/screens/shop';
import './ui/screens/friends';
import './ui/screens/chat';
import './ui/screens/profile';
import './ui/screens/ladder';
import './ui/screens/tournaments';
import './ui/screens/editor';
import './ui/screens/settings';

const root = document.documentElement;
function look() {
  root.lang = settings.lang;
  root.style.setProperty('--text', String(settings.textScale));
  root.classList.toggle('calm', settings.reducedMotion);
  root.classList.toggle('contrast', settings.contrast);
  root.classList.toggle('lowfx', settings.quality === 'low');
}
look();
onSetting(look);

mount(document.querySelector<HTMLElement>('#ui')!);
bootGame(document.querySelector<HTMLElement>('#game')!);
document.body.append(Object.assign(document.createElement('div'), { className: 'rotate', innerHTML: '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="20" y="6" width="24" height="44" rx="4"/><path d="M8 40a26 26 0 0012 16M20 56l-1-8M20 56l-8 0"/></svg><p></p>' }));
const turn = () => (document.querySelector('.rotate p')!.textContent = t('Dreh dein Gerät ins Querformat', 'Turn your device sideways'));
turn();
onSetting(turn);

// Browser erlauben Ton erst nach einer Berührung.
const unlock = () => {
  void audioContext().resume();
  if (!inMatch()) setMood('menu');
  removeEventListener('pointerdown', unlock);
  removeEventListener('keydown', unlock);
};
addEventListener('pointerdown', unlock);
addEventListener('keydown', unlock);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) setMood('off');
  else setMood(inMatch() ? 'fight' : 'menu');
});
let hover: Element | null = null;
addEventListener('pointerover', (e) => {
  const b = (e.target as Element).closest?.('button');
  if (b && b !== hover && e.pointerType === 'mouse') sfx.hover();
  hover = b;
});
// Auf Handys im Browser: Vollbild und Querformat beim Kampf.
if (!Capacitor.isNativePlatform() && matchMedia('(pointer: coarse)').matches)
  addEventListener('click', () => {
    if (!document.fullscreenElement && root.requestFullscreen)
      void root.requestFullscreen({ navigationUI: 'hide' }).then(() => (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape'), () => {}).catch(() => {});
  });
if (Capacitor.isNativePlatform()) {
  void StatusBar.hide().catch(() => {});
  void App.addListener('backButton', () => (current() === 'home' ? void App.exitApp() : back()));
}

// ---------- Ereignisse, die überall gelten ----------
on('lobby.invite', (i) => toast(t(`${i.from} lädt dich ein: ${MODE_NAME[i.mode]()}`, `${i.from} invites you: ${MODE_NAME[i.mode]()}`), 'info', {
  label: t('Beitreten', 'Join'),
  run: async () => {
    await rpc('lobby.join', { code: i.code });
    go('lobby');
  },
}));
on('tour.call', (c) => toast(t(`${c.name}: Dein Match gegen ${c.opponent} beginnt gleich`, `${c.name}: your match against ${c.opponent} starts soon`), 'info', undefined, 7000));
on('kicked', (k) => toast(k.reason === 'replaced' ? t('Du bist jetzt auf einem anderen Gerät oder Tab angemeldet.', 'You are now signed in on another device or tab.') : k.reason === 'version' ? t('Es gibt eine neue Version. Lade das Spiel neu.', 'A new version is available. Reload the game.') : t('Die Verbindung wurde wegen auffälliger Eingaben getrennt.', 'You were disconnected because of irregular input.'), 'bad', undefined, 12_000));
on('chat', (m) => {
  const k = chatKey(m);
  if (m.ch === 'dm' && m.from.id !== state.me?.id && (state.unread[k] ?? 0) > 0 && !inMatch()) toast(`${m.from.name}: ${m.text.slice(0, 80)}`, 'info', { label: t('Öffnen', 'Open'), run: () => go('chat', { ch: k }) });
});
let known = new Set<string>();
let asked = false;
watch((k) => {
  if (k === 'friends') {
    const inc = state.friends.filter((f) => f.status === 'incoming');
    for (const f of inc) if (!known.has(f.id) && known.size + 1 && seenFriends) toast(t(`${f.name} möchte dein Freund sein`, `${f.name} wants to be your friend`), 'info', { label: t('Ansehen', 'View'), run: () => go('friends') });
    known = new Set(inc.map((f) => f.id));
    seenFriends = true;
    if (!Object.keys(state.unread).length) setState('unread', Object.fromEntries(state.friends.filter((f) => f.unread).map((f) => [f.id, f.unread])));
  }
  if (k === 'me' && state.me?.fresh && !asked && !inMatch()) {
    asked = true;
    setTimeout(() => state.me?.fresh && nameDialog(true), 500);
  }
});
let seenFriends = false;

// ---------- Start ----------
go('home');
// Einladungslinks: …/?lobby=CODE
const code = new URLSearchParams(location.search).get('lobby');
void start().then((r) => {
  if (r === 'login') go('login');
  if (code) {
    history.replaceState(null, '', location.pathname);
    const stop = watch((k) => {
      if (k !== 'me' || !state.me) return;
      stop();
      void rpc('lobby.join', { code: code.toUpperCase() }).then(() => go('lobby'), (e: Error) => toast(e.message, 'bad'));
    });
  }
});
// Ausgefallener Server: alle 20 Sekunden erneut versuchen, solange niemand lokal kämpft.
setInterval(() => {
  if (state.status === 'offline' && !state.needLogin && !state.me && !inMatch() && !document.hidden) void start().then((r) => r === 'login' && current() === 'home' && go('login'));
}, 20_000);
if (import.meta.env.DEV || new URLSearchParams(location.search).has('e2e')) void import('./testhook');
