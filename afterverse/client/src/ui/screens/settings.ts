import { accountInfo, signOut, start, upgrade } from '../../auth';
import { capturePad, captureKey, keyName, padName } from '../../input';
import { fetchInfo, disconnect, rpc, serverUrl, state } from '../../net';
import { sfx } from '../../audio';
import { ACTIONS, DEFAULTS, DEFAULT_KEYS, DEFAULT_PAD, setSetting, settings, t, type Action, type PadMap, type Settings } from '../../settings';
import { closeMic, micLevel, openMic, voice } from '../../voice';
import { ACTION_NAME, bar } from '../common';
import { attempt, button, confirmBox, field, h, icon, live, modal, tabs, toast } from '../dom';
import { current, go, refresh, register } from '../router';
import { PADS } from '../touch';
import { nameDialog } from './login';

type Tab = 'video' | 'audio' | 'controls' | 'touch' | 'access' | 'account';
type Of<T> = { [K in keyof Settings]: Settings[K] extends T ? K : never }[keyof Settings];
const row = (label: string, control: Node, hint?: string) => h('div.setrow', h('div', h('span', label), hint && h('small', hint)), control);
function toggle(k: Of<boolean>, label: string, hint?: string) {
  const i = h<HTMLInputElement>('input.switch', { type: 'checkbox', checked: settings[k] as boolean, 'aria-label': label, onchange: () => (setSetting(k, i.checked as never), sfx.click()) });
  return row(label, i, hint);
}
function slider(k: Of<number>, label: string, min: number, max: number, step: number, show: (v: number) => string = (v) => `${Math.round(v * 100)} %`, after?: () => void) {
  const out = h('output', show(settings[k] as number));
  const i = h<HTMLInputElement>('input', { type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label });
  i.value = String(settings[k]);
  const paint = () => i.style.setProperty('--v', `${((Number(i.value) - min) / (max - min)) * 100}%`);
  paint();
  i.addEventListener('input', () => {
    setSetting(k, Number(i.value) as never);
    out.textContent = show(Number(i.value));
    paint();
  });
  if (after) i.addEventListener('change', after);
  return row(label, h('div.range', i, out));
}
function seg<K extends keyof Settings>(k: K, label: string, items: [Settings[K], string][], after?: () => void, hint?: string) {
  const box = h('div.seg');
  const draw = () => box.replaceChildren(...items.map(([v, l]) => button(settings[k] === v ? 'on' : '', l, () => {
    setSetting(k, v);
    draw();
    (box.querySelector('.on') as HTMLElement | null)?.focus();
    after?.();
  }, { 'aria-pressed': String(settings[k] === v) })));
  draw();
  return row(label, box, hint);
}

function video() {
  return [
    seg('quality', t('Grafikqualität', 'Graphics quality'), [['low', t('Niedrig', 'Low')], ['medium', t('Mittel', 'Medium')], ['high', t('Hoch', 'High')]], undefined, t('Bestimmt Effekte, Partikel und Hintergrundebenen.', 'Controls effects, particles and background layers.')),
    seg('resolution', t('Auflösung', 'Resolution'), [[50, '50 %'], [75, '75 %'], [100, '100 %']], undefined, t('Anteil der Bildschirmauflösung. Weniger spart Akku.', 'Share of the screen resolution. Lower saves battery.')),
    seg('fps', t('FPS-Limit', 'FPS limit'), [[30, '30'], [60, '60'], [120, '120'], [0, t('Ohne', 'None')]]),
    toggle('showFps', t('FPS anzeigen', 'Show FPS')),
  ];
}
function audio(offs: (() => void)[]) {
  const dev = h<HTMLSelectElement>('select', { 'aria-label': t('Mikrofon', 'Microphone'), onchange: () => setSetting('micDevice', dev.value) });
  const fill = async () => {
    const list = (await navigator.mediaDevices?.enumerateDevices?.().catch(() => [])) ?? [];
    dev.replaceChildren(h('option', { value: '' }, t('Standardgerät', 'Default device')), ...list.filter((d) => d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default').map((d, i) => h('option', { value: d.deviceId }, d.label || `${t('Mikrofon', 'Microphone')} ${i + 1}`)));
    dev.value = settings.micDevice;
  };
  void fill();
  const meter = h('div.meter', h('i'));
  let raf = 0;
  let testing = false;
  const stop = () => {
    cancelAnimationFrame(raf);
    testing = false;
    meter.style.setProperty('--v', '0');
    if (!voice.active) closeMic();
  };
  offs.push(stop);
  const test = button('small', t('Mikrofon testen', 'Test microphone'), async () => {
    if (testing) {
      stop();
      test.textContent = t('Mikrofon testen', 'Test microphone');
      return;
    }
    try {
      await openMic();
    } catch {
      throw new Error(t('Kein Zugriff auf das Mikrofon.', 'No microphone access.'));
    }
    testing = true;
    test.textContent = t('Test beenden', 'Stop test');
    void fill();
    const tick = () => {
      meter.style.setProperty('--v', micLevel().toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    tick();
  });
  return [
    slider('master', t('Gesamtlautstärke', 'Master volume'), 0, 1, 0.05), slider('music', t('Musik', 'Music'), 0, 1, 0.05), slider('sfx', t('Soundeffekte', 'Sound effects'), 0, 1, 0.05, undefined, () => sfx.hit(10)), slider('voice', t('Sprachchat', 'Voice chat'), 0, 1, 0.05),
    h('h3', t('Mikrofon', 'Microphone')), row(t('Gerät', 'Device'), dev), slider('micGain', t('Empfindlichkeit', 'Sensitivity'), 0, 3, 0.1), row(t('Pegel', 'Level'), h('div.mictest', meter, test)),
  ];
}
function controls(offs: (() => void)[]) {
  const box = h('div');
  let dev: 'p1' | 'p2' | 'pad' = 'p1';
  offs.push(() => (captureKey(null), capturePad(null)));
  const draw = () => {
    captureKey(null);
    capturePad(null);
    const pad = dev === 'pad';
    const i = dev === 'p2' ? 1 : 0;
    const label = (a: Action) => (pad ? padName(settings.pad[a as keyof PadMap]) : keyName(settings.keys[i][a]));
    const list = pad ? ACTIONS.filter((a) => a in DEFAULT_PAD) : ACTIONS;
    box.replaceChildren(
      h('div.headline', h('div.seg', ([['p1', t('Tastatur', 'Keyboard')], ['p2', t('Spieler 2', 'Player 2')], ['pad', 'Gamepad']] as const).map(([k, l]) => button(k === dev ? 'on' : '', l, () => {
        dev = k;
        draw();
      }))), button('small', t('Zurücksetzen', 'Reset'), () => {
        if (pad) setSetting('pad', { ...DEFAULT_PAD });
        else setSetting('keys', (i ? [settings.keys[0], { ...DEFAULT_KEYS[1] }] : [{ ...DEFAULT_KEYS[0] }, settings.keys[1]]) as Settings['keys']);
        draw();
      })),
      pad ? h('p.dim', t('Bewegen mit Stick oder Steuerkreuz. Tippe auf eine Aktion und drücke die neue Taste am Gamepad.', 'Move with the stick or d-pad. Pick an action, then press the new button on the gamepad.')) : h('p.dim', t('Wähle eine Aktion und drücke die neue Taste. Doppelte Belegungen werden getauscht.', 'Pick an action and press the new key. Duplicates are swapped.')),
      h('div.binds', list.map((a) => {
        const b = button('bind', [h('span', ACTION_NAME[a]()), h('kbd', label(a))], () => {
          box.querySelectorAll('.bind.wait').forEach((x) => x.classList.remove('wait'));
          b.classList.add('wait');
          b.querySelector('kbd')!.textContent = '…';
          if (pad) capturePad((n) => {
            const p = { ...settings.pad };
            const other = (Object.keys(p) as (keyof PadMap)[]).find((x) => p[x] === n);
            if (other) p[other] = p[a as keyof PadMap];
            p[a as keyof PadMap] = n;
            setSetting('pad', p);
            draw();
          });
          else captureKey((code) => {
            if (code !== 'Escape') {
              const keys = structuredClone(settings.keys);
              const other = ACTIONS.find((x) => keys[i][x] === code);
              if (other) keys[i][other] = keys[i][a];
              keys[i][a] = code;
              setSetting('keys', keys);
            }
            draw();
            box.querySelector<HTMLElement>(`[data-k="b-${a}"]`)?.focus();
          });
        }, { 'data-k': `b-${a}` });
        return b;
      })));
  };
  draw();
  return [box];
}
function touchTab(offs: (() => void)[]) {
  const demo = h('div.touchdemo', h('div.touch.static', h('div.stickzone', h('div.stick', h('i.knob'))), PADS.map(([a, x, y, s, ic]) => h('div.tbtn', { style: `--x:${x};--y:${y};--s:${s}` }, icon(ic)))));
  const el = demo.firstElementChild as HTMLElement;
  const apply = () => {
    el.style.setProperty('--ts', String(settings.touchScale));
    el.style.setProperty('--to', String(settings.touchOpacity));
    el.classList.toggle('swap', settings.touchSwap);
  };
  apply();
  const tick = setInterval(apply, 60);
  offs.push(() => clearInterval(tick));
  return [slider('touchScale', t('Größe der Tasten', 'Button size'), 0.7, 1.4, 0.05), slider('touchOpacity', t('Deckkraft', 'Opacity'), 0.25, 1, 0.05), toggle('touchSwap', t('Seiten tauschen', 'Swap sides'), t('Stick rechts, Tasten links.', 'Stick on the right, buttons on the left.')), toggle('vibration', 'Vibration'), demo];
}
function access(redrawAll: () => void) {
  return [
    seg('lang', t('Sprache', 'Language'), [['de', 'Deutsch'], ['en', 'English']], redrawAll),
    slider('textScale', t('Schriftgröße', 'Text size'), 0.9, 1.3, 0.05),
    toggle('contrast', t('Hoher Kontrast', 'High contrast')),
    toggle('colorblind', t('Farbenblind-Modus', 'Colour-blind mode'), t('Teams in Blau und Orange.', 'Teams in blue and orange.')),
    toggle('reducedMotion', t('Weniger Bewegung', 'Reduced motion'), t('Ruhigere Übergänge in den Menüs.', 'Calmer menu transitions.')),
    slider('shake', t('Bildschirmwackeln', 'Screen shake'), 0, 1, 0.1),
    toggle('flashes', t('Lichtblitze', 'Flashes')),
    toggle('captions', t('Geräusche als Text', 'Sound captions'), t('Zeigt wichtige Ereignisse im Kampf als Untertitel.', 'Shows key fight events as captions.')),
  ];
}
function account() {
  const server = h<HTMLInputElement>('input', { type: 'url', value: settings.server, placeholder: serverUrl() || 'https://…', 'aria-label': t('Serveradresse', 'Server address') });
  const who = live('div', ['me', 'needLogin', 'info'], () => {
    if (!state.me) return h('div.setrow', h('div', h('span', t('Nicht angemeldet', 'Not signed in')), h('small', state.info ? '' : t('Der Spielserver ist gerade nicht erreichbar.', 'The game server cannot be reached right now.'))), state.info && button('primary', t('Anmelden', 'Sign in'), () => go('login')));
    const kind = h('div');
    void accountInfo().then((a) => {
      const guest = a.kind === 'guest';
      kind.replaceChildren(
        h('p.dim', a.kind === 'email' ? a.email! : guest ? t('Gastkonto. Ohne E-Mail geht der Fortschritt beim Abmelden verloren.', 'Guest account. Without an email, progress is lost when you sign out.') : t('Gastkonto auf diesem Gerät. Beim Abmelden geht der Zugang verloren.', 'Guest account on this device. Signing out loses access to it.')),
        h('div.actions', button('', [icon('edit'), t('Namen ändern', 'Change name')], () => nameDialog()), guest && button('primary', t('Mit E-Mail sichern', 'Secure with email'), secure),
          button('', t('Abmelden', 'Sign out'), () => (a.kind === 'email' ? out() : confirmBox(t('Abmelden?', 'Sign out?'), t('Dieses Gastkonto lässt sich danach nicht wieder öffnen.', 'You will not be able to open this guest account again.'), t('Abmelden', 'Sign out'), out, true))),
          button('danger', [icon('trash'), t('Konto löschen', 'Delete account')], () => confirmBox(t('Konto endgültig löschen?', 'Delete account for good?'), t('Profil, Freunde, Inventar, Maps und Statistiken werden entfernt. Das lässt sich nicht rückgängig machen.', 'Your profile, friends, inventory, maps and stats will be removed. This cannot be undone.'), t('Konto löschen', 'Delete account'), async () => {
            await rpc('me.delete');
            await out();
          }, true))));
    });
    return [h('div.setrow', h('div', h('span', state.me.name), h('small', `${t('Freundescode', 'Friend code')} ${state.me.friendCode}`))), kind];
  });
  const out = async () => {
    await signOut();
    go('login');
  };
  return [
    who, h('h3', t('Spielserver', 'Game server')),
    h('div.setrow.stack', h('div', h('span', t('Serveradresse', 'Server address')), h('small', t('Leer lassen für den Standard. Nützlich, wenn du selbst einen Server betreibst.', 'Leave empty for the default. Useful when you host your own server.'))), h('div.inline', server, button('', t('Verbinden', 'Connect'), async () => {
      setSetting('server', server.value.trim().replace(/\/$/, ''));
      disconnect();
      const r = await start();
      toast(r === 'offline' ? t('Unter dieser Adresse antwortet kein Spielserver.', 'No game server answers at this address.') : t('Server gefunden', 'Server found'), r === 'offline' ? 'bad' : 'good');
    }))),
    h('div.setrow', h('div', h('span', t('Alle Einstellungen', 'All settings')), h('small', t('Setzt Grafik, Ton und Steuerung zurück.', 'Resets graphics, sound and controls.'))), button('', t('Zurücksetzen', 'Reset'), () => confirmBox(t('Einstellungen zurücksetzen?', 'Reset settings?'), t('Dein Konto bleibt unverändert.', 'Your account stays as it is.'), t('Zurücksetzen', 'Reset'), () => {
      for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) if (k !== 'lang' && k !== 'server') setSetting(k, structuredClone(DEFAULTS[k]) as never);
      refresh();
    }))),
  ];
}
function secure() {
  const mail = h<HTMLInputElement>('input', { type: 'email', autocomplete: 'email' });
  const pass = h<HTMLInputElement>('input', { type: 'password', autocomplete: 'new-password', minLength: 8 });
  const m = modal(t('Konto sichern', 'Secure account'), h('div', field('E-Mail', mail), field(t('Passwort', 'Password'), pass, t('Mindestens 8 Zeichen', 'At least 8 characters'))), [button('primary', t('Speichern', 'Save'), async () => {
    await upgrade(mail.value, pass.value);
    m.close();
    toast(t('Gespeichert. Falls eine Bestätigung kommt, öffne den Link in der E-Mail.', 'Saved. If you receive a confirmation, open the link in the email.'), 'good');
  })]);
}

export function settingsPanel(first: Tab = 'video', ingame = false) {
  let tab = first;
  const offs: (() => void)[] = [];
  const clean = () => offs.splice(0).forEach((f) => f());
  const nav = h('div');
  const body = h('div.setbody', { 'data-scroll': '' });
  const draw = () => {
    clean();
    const items: [Tab, string][] = [['video', t('Grafik', 'Graphics')], ['audio', t('Ton', 'Sound')], ['controls', t('Steuerung', 'Controls')], ['touch', 'Touch'], ['access', t('Sprache & Zugang', 'Language & access')]];
    if (!ingame) items.push(['account', t('Konto', 'Account')]);
    nav.replaceChildren(tabs(items, tab, (k) => {
      tab = k;
      draw();
      nav.querySelector<HTMLElement>('.on')?.focus();
    }));
    const redrawAll = () => {
      if (!ingame && current() === 'settings') go('settings', { tab: 'access' }, { replace: true });
      else draw();
    };
    body.replaceChildren(...{ video, audio: () => audio(offs), controls: () => controls(offs), touch: () => touchTab(offs), access: () => access(redrawAll), account }[tab]());
    body.scrollTop = 0;
  };
  draw();
  return { el: h('div.settings', nav, body), dispose: clean };
}
export function settingsModal() {
  const p = settingsPanel('audio', true);
  const m = modal(t('Einstellungen', 'Settings'), p.el, [], 'wide tall');
  const o = new MutationObserver(() => m.el.isConnected || (o.disconnect(), p.dispose()));
  o.observe(document.body, { childList: true });
}
register('settings', (q?: { tab?: Tab }) => {
  const p = settingsPanel(q?.tab);
  return { el: h('section', bar(t('Einstellungen', 'Settings')), h('main.fill', p.el)), dispose: p.dispose };
});
void attempt;
void fetchInfo;
