/** Map-Editor: Zeichenfläche mit Palette, Eigenschaften, Verlauf, Testkampf, Speichern und Teilen. */
import { MAPS, MAP_LIMITS, THEMES, platformPos, validateMap, type MapData, type MapListing, type MapObject, type ObjType, type Platform, type PlatType, type Theme } from '@afterverse/shared';
import { PALETTES, paintBackdrop } from '../../game/backdrop';
import { rpc, state } from '../../net';
import { settings, t, tt } from '../../settings';
import { copy, hex, mapLabel } from '../common';
import { button, confirmBox, empty, field, h, icon, load, modal, tabs, toast } from '../dom';
import { playLocal } from '../game';
import { back, go, register } from '../router';
import { mapThumb } from '../thumb';
import { localConfig } from './play';

type Kind = 'plat' | 'obj' | 'spawn';
type Sel = { k: Kind; i: number };
type Tool = 'select' | PlatType | ObjType | 'spawn';
const GRID = 10;
const DRAFT = 'afterverse.draft';
const SIZE: Record<ObjType, [number, number]> = { spikes: [160, 24], lava: [240, 40], pad: [70, 16], barrel: [40, 48], crate: [56, 56], portal: [50, 90], heal: [40, 40] };
const NAMES: Record<Exclude<Tool, 'select'>, () => string> = {
  solid: () => t('Block', 'Block'), oneway: () => t('Steg', 'Ledge'), moving: () => t('Fahrend', 'Moving'), spikes: () => t('Stacheln', 'Spikes'), lava: () => 'Lava', pad: () => t('Sprungfeld', 'Jump pad'), barrel: () => t('Fass', 'Barrel'), crate: () => t('Kiste', 'Crate'), portal: () => 'Portal', heal: () => t('Heilung', 'Healing'), spawn: () => 'Spawn',
};
const THEME_NAME: Record<Theme, () => string> = { void: () => t('Leere', 'Void'), ruins: () => t('Ruinen', 'Ruins'), storm: () => t('Sturm', 'Storm'), magma: () => 'Magma', garden: () => t('Garten', 'Garden') };
const COL: Record<ObjType, string> = { spikes: '#d8dee8', lava: '#ff7a3c', pad: '#7ff0c8', barrel: '#ff5a4d', crate: '#b9a88a', portal: '#5ce0ff', heal: '#7ff0a8' };
interface Doc {
  map: MapData;
  id?: string;
  code?: string;
  isPublic: boolean;
}
const fresh = (): Doc => ({
  isPublic: false,
  map: { name: t('Neue Arena', 'New arena'), w: 1800, h: 960, bg: 'void', plats: [{ t: 'solid', x: 0, y: 780, w: 1800, h: 180 }, { t: 'oneway', x: 380, y: 600, w: 240, h: 16 }, { t: 'oneway', x: 1180, y: 600, w: 240, h: 16 }], objs: [], spawns: [{ x: 560, y: 780 }, { x: 1240, y: 780 }] },
});
function loadDraft(): Doc {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) ?? '') as Doc;
    if (Array.isArray(d.map.plats) && Array.isArray(d.map.objs) && Array.isArray(d.map.spawns) && THEMES.includes(d.map.bg)) return d;
  } catch {
    // kein Entwurf vorhanden
  }
  return fresh();
}

register('editor', () => {
  let doc = loadDraft();
  let sel: Sel | null = null;
  let tool: Tool = 'select';
  let snap = true;
  let undo: string[] = [];
  let redo: string[] = [];
  const view = { x: 0, y: 0, z: 0.5 };
  let fitted = false;
  const skies = new Map<Theme, HTMLCanvasElement[]>();

  const canvas = h<HTMLCanvasElement>('canvas.edcanvas', { tabIndex: 0, 'aria-label': t('Zeichenfläche', 'Canvas') });
  const g = canvas.getContext('2d')!;
  const palette = h('nav.edpalette');
  const props = h('aside.edprops.glass');
  const hist = h('div.edhist');
  const title = h('button.edtitle', { type: 'button', onclick: () => ((sel = null), drawProps(), (props.querySelector('input') as HTMLElement | null)?.focus()) });

  // ---------- Modell ----------
  const save = () => localStorage.setItem(DRAFT, JSON.stringify(doc));
  /** Vor einer Änderung aufrufen; gleiche Schritte werden zusammengefasst. */
  let lastTag = '';
  const mark = (tag = '') => {
    if (tag && tag === lastTag) return;
    lastTag = tag;
    undo.push(JSON.stringify(doc.map));
    if (undo.length > 100) undo.shift();
    redo = [];
  };
  const changed = () => {
    save();
    drawProps();
    drawHist();
    paint();
  };
  const step = (from: string[], to: string[]) => {
    const s = from.pop();
    if (!s) return;
    to.push(JSON.stringify(doc.map));
    doc.map = JSON.parse(s) as MapData;
    sel = null;
    lastTag = '';
    changed();
  };
  const rectOf = (s: Sel): { x: number; y: number; w: number; h: number } | null => {
    if (s.k === 'spawn') {
      const p = doc.map.spawns[s.i];
      return p ? { x: p.x - 20, y: p.y - 96, w: 40, h: 96 } : null;
    }
    return (s.k === 'plat' ? doc.map.plats[s.i] : doc.map.objs[s.i]) ?? null;
  };
  const sizable = (s: Sel): [boolean, boolean] => (s.k === 'plat' ? [true, doc.map.plats[s.i]!.t === 'solid'] : s.k === 'obj' ? [['spikes', 'lava', 'pad'].includes(doc.map.objs[s.i]!.t), doc.map.objs[s.i]!.t === 'lava'] : [false, false]);
  const sn = (v: number) => (snap ? Math.round(v / GRID) * GRID : Math.round(v));
  const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  const moveTo = (s: Sel, x: number, y: number) => {
    const m = doc.map;
    if (s.k === 'spawn') Object.assign(m.spawns[s.i]!, { x: clamp(sn(x), 30, m.w - 30), y: clamp(sn(y), 60, m.h) });
    else {
      const o = s.k === 'plat' ? m.plats[s.i]! : m.objs[s.i]!;
      o.x = clamp(sn(x), 0, Math.max(0, m.w - Math.min(o.w, m.w)));
      o.y = clamp(sn(y), 0, m.h - 10);
    }
  };
  const remove = (s: Sel) => {
    mark();
    if (s.k === 'plat') doc.map.plats.splice(s.i, 1);
    else if (s.k === 'spawn') doc.map.spawns.splice(s.i, 1);
    else {
      const o = doc.map.objs[s.i]!;
      // Portale gehören zu zweit: beide entfernen und Verweise nachziehen.
      const gone = new Set([s.i]);
      if (o.t === 'portal') doc.map.objs.forEach((q, i) => q.t === 'portal' && (q.to === s.i || i === o.to) && gone.add(i));
      const keep = doc.map.objs.map((_, i) => i).filter((i) => !gone.has(i));
      doc.map.objs = keep.map((i) => {
        const q = doc.map.objs[i]!;
        return q.to === undefined ? q : { ...q, to: keep.indexOf(q.to) };
      });
    }
    sel = null;
    changed();
  };
  const full = (k: Kind, n = 1) => {
    const [c, max] = k === 'plat' ? [doc.map.plats.length, MAP_LIMITS.plats] : k === 'obj' ? [doc.map.objs.length, MAP_LIMITS.objs] : [doc.map.spawns.length, MAP_LIMITS.maxSpawns];
    if (c + n <= max) return false;
    toast(t(`Mehr als ${max} davon passen nicht auf eine Map.`, `A map holds at most ${max} of these.`), 'bad');
    return true;
  };
  const place = (x: number, y: number): Sel | null => {
    const m = doc.map;
    if (tool === 'select') return null;
    if (tool === 'spawn') {
      if (full('spawn')) return null;
      mark();
      m.spawns.push({ x: clamp(sn(x), 30, m.w - 30), y: clamp(sn(y), 60, m.h) });
      return { k: 'spawn', i: m.spawns.length - 1 };
    }
    if (tool === 'solid' || tool === 'oneway' || tool === 'moving') {
      if (full('plat')) return null;
      mark();
      const p: Platform = { t: tool, x: sn(x), y: sn(y), w: tool === 'solid' ? 200 : 220, h: tool === 'solid' ? 80 : tool === 'moving' ? 18 : 16, ...(tool === 'moving' ? { dx: 260, dy: 0, per: 360 } : {}) };
      m.plats.push(p);
      const s: Sel = { k: 'plat', i: m.plats.length - 1 };
      moveTo(s, x - p.w / 2, y - p.h / 2);
      return s;
    }
    const portal = tool === 'portal';
    if (full('obj', portal ? 2 : 1)) return null;
    mark();
    const [w, hh] = SIZE[tool];
    const i = m.objs.length;
    m.objs.push({ t: tool, x: 0, y: 0, w, h: hh, ...(portal ? { to: i + 1 } : {}) });
    const s: Sel = { k: 'obj', i };
    moveTo(s, x - w / 2, y - hh / 2);
    if (portal) {
      m.objs.push({ t: 'portal', x: 0, y: 0, w, h: hh, to: i });
      moveTo({ k: 'obj', i: i + 1 }, x > m.w / 2 ? x - 400 : x + 350, y - hh / 2);
    }
    return s;
  };
  const duplicate = () => {
    if (!sel) return;
    const m = doc.map;
    const s = sel;
    const o = s.k === 'obj' ? m.objs[s.i]! : null;
    if (full(s.k, o?.t === 'portal' ? 2 : 1)) return;
    mark();
    if (s.k === 'spawn') m.spawns.push({ ...m.spawns[s.i]! });
    else if (s.k === 'plat') m.plats.push({ ...m.plats[s.i]! });
    else if (o!.t === 'portal') {
      const i = m.objs.length;
      const b = m.objs[o!.to!]!;
      m.objs.push({ ...o!, to: i + 1 }, { ...b, to: i, x: clamp(b.x + 40, 0, m.w - b.w) });
      sel = { k: 'obj', i };
      moveTo(sel, o!.x + 40, o!.y);
      return changed();
    } else m.objs.push({ ...o! });
    const n = (s.k === 'spawn' ? m.spawns : s.k === 'plat' ? m.plats : m.objs).length - 1;
    sel = { k: s.k, i: n };
    const p = s.k === 'spawn' ? m.spawns[n]! : rectOf(sel)!;
    moveTo(sel, p.x + 40, p.y - (s.k === 'plat' ? 40 : 0));
    changed();
  };

  // ---------- Zeichnen ----------
  const W = () => canvas.clientWidth;
  const H = () => canvas.clientHeight;
  const fit = () => {
    const { w, h: mh } = doc.map;
    view.z = Math.min(W() / (w + 160), H() / (mh + 120));
    view.x = w / 2 - W() / 2 / view.z;
    view.y = mh / 2 - H() / 2 / view.z;
  };
  let queued = false;
  const paint = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      render();
    });
  };
  const HANDLE = 9;
  const handles = (s: Sel) => {
    const r = rectOf(s);
    if (!r) return [];
    const [w, hh] = sizable(s);
    const out: { x: number; y: number; id: 'e' | 'w' | 's' | 'se' | 'end' }[] = [];
    if (w) out.push({ x: r.x + r.w, y: r.y + r.h / 2, id: 'e' }, { x: r.x, y: r.y + r.h / 2, id: 'w' });
    if (hh) out.push({ x: r.x + r.w / 2, y: r.y + r.h, id: 's' }, { x: r.x + r.w, y: r.y + r.h, id: 'se' });
    const p = s.k === 'plat' ? doc.map.plats[s.i]! : null;
    if (p?.t === 'moving') out.push({ x: p.x + (p.dx ?? 0) + p.w / 2, y: p.y + (p.dy ?? 0) + p.h / 2, id: 'end' });
    return out;
  };
  const render = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (!W()) return;
    if (canvas.width !== Math.round(W() * dpr) || canvas.height !== Math.round(H() * dpr)) {
      canvas.width = Math.round(W() * dpr);
      canvas.height = Math.round(H() * dpr);
    }
    if (!fitted) {
      fitted = true;
      fit();
    }
    const m = doc.map;
    const pal = PALETTES[m.bg];
    const z = view.z;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#050408';
    g.fillRect(0, 0, W(), H());
    g.setTransform(dpr * z, 0, 0, dpr * z, -view.x * z * dpr, -view.y * z * dpr);
    g.save();
    g.beginPath();
    g.rect(0, 0, m.w, m.h);
    g.clip();
    if (!skies.has(m.bg)) skies.set(m.bg, paintBackdrop(m.bg));
    const sky = skies.get(m.bg)!;
    const sc = Math.max(m.w / sky[0]!.width, m.h / sky[0]!.height);
    sky.forEach((c) => g.drawImage(c, 0, m.h - c.height * sc, c.width * sc, c.height * sc));
    g.restore();
    // Raster
    const gap = z > 0.55 ? 50 : 100;
    g.lineWidth = 1 / z;
    g.strokeStyle = settings.contrast ? 'rgba(255,255,255,.2)' : 'rgba(196,176,255,.09)';
    g.beginPath();
    for (let x = 0; x <= m.w; x += gap) (g.moveTo(x, 0), g.lineTo(x, m.h));
    for (let y = 0; y <= m.h; y += gap) (g.moveTo(0, y), g.lineTo(m.w, y));
    g.stroke();
    g.strokeStyle = hex(pal.edge);
    g.lineWidth = 2 / z;
    g.strokeRect(0, 0, m.w, m.h);
    for (const p of m.plats) drawPlat(p, pal.edge, pal.body, z);
    m.objs.forEach((o, i) => drawObj(o, i, z));
    m.spawns.forEach((s, i) => {
      g.strokeStyle = g.fillStyle = '#c4b0ff';
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(s.x, s.y - 84, 11, 0, 7);
      g.moveTo(s.x, s.y - 72);
      g.lineTo(s.x, s.y - 38);
      g.moveTo(s.x - 16, s.y - 48);
      g.lineTo(s.x, s.y - 64);
      g.lineTo(s.x + 16, s.y - 48);
      g.moveTo(s.x - 13, s.y);
      g.lineTo(s.x, s.y - 38);
      g.lineTo(s.x + 13, s.y);
      g.stroke();
      g.font = '700 15px "Archivo Variable"';
      g.textAlign = 'center';
      g.fillText(String(i + 1), s.x, s.y - 102);
    });
    if (sel) {
      const r = rectOf(sel);
      if (!r) return void (sel = null);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2 / z;
      g.setLineDash([7 / z, 5 / z]);
      g.strokeRect(r.x - 4 / z, r.y - 4 / z, r.w + 8 / z, r.h + 8 / z);
      g.setLineDash([]);
      for (const q of handles(sel)) {
        g.fillStyle = q.id === 'end' ? '#9d7bff' : '#ffffff';
        g.beginPath();
        g.arc(q.x, q.y, (HANDLE - 2) / z, 0, 7);
        g.fill();
        g.strokeStyle = '#050408';
        g.stroke();
      }
    }
  };
  const drawPlat = (p: Platform, edge: number, body: number, z: number) => {
    const box = (x: number, y: number, a: number) => {
      g.globalAlpha = a;
      g.fillStyle = hex(body);
      g.fillRect(x, y, p.w, p.h);
      g.strokeStyle = `${hex(edge)}55`;
      g.lineWidth = 1;
      g.strokeRect(x, y, p.w, p.h);
      g.fillStyle = p.t === 'moving' ? '#fff' : hex(edge);
      g.fillRect(x, y, p.w, 3);
      g.globalAlpha = 1;
    };
    if (p.t === 'moving') {
      const end = { x: p.x + (p.dx ?? 0), y: p.y + (p.dy ?? 0) };
      g.strokeStyle = '#9d7bff';
      g.lineWidth = 2 / z;
      g.setLineDash([8 / z, 6 / z]);
      g.beginPath();
      g.moveTo(p.x + p.w / 2, p.y + p.h / 2);
      g.lineTo(end.x + p.w / 2, end.y + p.h / 2);
      g.stroke();
      g.setLineDash([]);
      box(end.x, end.y, 0.35);
    }
    box(p.x, p.y, 1);
  };
  const drawObj = (o: MapObject, i: number, z: number) => {
    const c = COL[o.t];
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    g.fillStyle = g.strokeStyle = c;
    g.lineWidth = 2.5;
    if (o.t === 'spikes') {
      g.beginPath();
      for (let x = o.x; x < o.x + o.w - 6; x += 20) (g.moveTo(x + 1, o.y + o.h), g.lineTo(x + 10, o.y), g.lineTo(x + 19, o.y + o.h));
      g.fill();
    } else if (o.t === 'lava') {
      g.fillStyle = '#d8441a';
      g.fillRect(o.x, o.y, o.w, o.h);
      g.fillStyle = '#ffa23c';
      g.fillRect(o.x, o.y, o.w, 5);
    } else if (o.t === 'pad') {
      g.fillRect(o.x + 4, o.y + 4, o.w - 8, 4);
      g.beginPath();
      for (const d of [0, 12]) (g.moveTo(cx - 14, o.y - 4 - d), g.lineTo(cx, o.y - 12 - d), g.lineTo(cx + 14, o.y - 4 - d));
      g.stroke();
    } else if (o.t === 'portal') {
      for (const k of [1, 0.65, 0.3]) {
        g.beginPath();
        g.ellipse(cx, cy, (o.w / 2) * k, (o.h / 2) * k, 0, 0, 7);
        g.stroke();
      }
      const to = doc.map.objs[o.to ?? -1];
      if (to && (o.to ?? 0) > i) {
        g.globalAlpha = 0.5;
        g.setLineDash([6 / z, 8 / z]);
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(to.x + to.w / 2, to.y + to.h / 2);
        g.stroke();
        g.setLineDash([]);
        g.globalAlpha = 1;
      }
    } else if (o.t === 'heal') {
      g.beginPath();
      g.arc(cx, cy, 16, 0, 7);
      g.stroke();
      g.fillRect(cx - 7, cy - 2, 14, 4);
      g.fillRect(cx - 2, cy - 7, 4, 14);
    } else {
      g.fillStyle = '#191422';
      g.fillRect(o.x, o.y, o.w, o.h);
      g.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
      g.beginPath();
      if (o.t === 'crate') (g.moveTo(o.x, o.y), g.lineTo(o.x + o.w, o.y + o.h), g.moveTo(o.x + o.w, o.y), g.lineTo(o.x, o.y + o.h));
      else (g.moveTo(cx - 8, cy + 7), g.lineTo(cx, cy - 8), g.lineTo(cx + 8, cy + 7), g.closePath());
      g.stroke();
    }
  };

  // ---------- Zeiger ----------
  const at = (e: PointerEvent | WheelEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / view.z + view.x, y: (e.clientY - r.top) / view.z + view.y };
  };
  const pick = (x: number, y: number, touchy: boolean): Sel | null => {
    const pad = (touchy ? 12 : 4) / view.z;
    const inside = (s: Sel) => {
      const r = rectOf(s)!;
      return x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;
    };
    const m = doc.map;
    for (const [k, n] of [['spawn', m.spawns.length], ['obj', m.objs.length], ['plat', m.plats.length]] as const) for (let i = n - 1; i >= 0; i--) if (inside({ k, i })) return { k, i };
    return null;
  };
  const fingers = new Map<number, { x: number; y: number }>();
  let act: { kind: 'move' | 'size' | 'pan'; id: number; sx: number; sy: number; ox: number; oy: number; o?: Platform | MapObject; handle?: string; moved: boolean } | null = null;
  let pinch: { d: number; z: number; mx: number; my: number } | null = null;
  const pinchOf = () => {
    const [a, b] = [...fingers.values()];
    return { d: Math.hypot(a!.x - b!.x, a!.y - b!.y), mx: (a!.x + b!.x) / 2, my: (a!.y + b!.y) / 2 };
  };
  const zoomAt = (px: number, py: number, z: number) => {
    const nz = clamp(z, 0.12, 2.5);
    view.x += px / view.z - px / nz;
    view.y += py / view.z - py / nz;
    view.z = nz;
    paint();
  };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 2) {
      if (act?.kind !== 'pan' && act && !act.moved && tool !== 'select' && undo.length) step(undo, []);
      act = null;
      pinch = { ...pinchOf(), z: view.z };
      return;
    }
    const p = at(e);
    const touchy = e.pointerType === 'touch';
    if (e.button === 1 || e.button === 2) {
      act = { kind: 'pan', id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y, moved: false };
      return;
    }
    const hd = sel && handles(sel).find((q) => Math.hypot(q.x - p.x, q.y - p.y) < (touchy ? 22 : 12) / view.z);
    if (hd && sel) {
      mark();
      act = { kind: 'size', id: e.pointerId, sx: p.x, sy: p.y, ox: 0, oy: 0, o: { ...(rectOf(sel) as Platform) }, handle: hd.id, moved: false };
      return;
    }
    if (tool !== 'select') {
      const n = place(p.x, p.y);
      if (!n) return;
      sel = n;
      const portal = tool === 'portal';
      // Nach dem Setzen gleich weiterziehen.
      const r = n.k === 'spawn' ? doc.map.spawns[n.i]! : rectOf(n)!;
      act = { kind: 'move', id: e.pointerId, sx: p.x, sy: p.y, ox: r.x, oy: r.y, moved: false };
      if (!e.shiftKey || portal) tool = 'select';
      drawPalette();
      changed();
      return;
    }
    const hit = pick(p.x, p.y, touchy);
    const same = hit && sel && hit.k === sel.k && hit.i === sel.i;
    sel = hit;
    if (hit) {
      const r = hit.k === 'spawn' ? doc.map.spawns[hit.i]! : rectOf(hit)!;
      act = { kind: 'move', id: e.pointerId, sx: p.x, sy: p.y, ox: r.x, oy: r.y, moved: false };
      if (!same) lastTag = '';
    } else act = { kind: 'pan', id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y, moved: false };
    drawProps();
    paint();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && fingers.size === 2) {
      const q = pinchOf();
      const r = canvas.getBoundingClientRect();
      view.x -= (q.mx - pinch.mx) / view.z;
      view.y -= (q.my - pinch.my) / view.z;
      pinch.mx = q.mx;
      pinch.my = q.my;
      zoomAt(q.mx - r.left, q.my - r.top, pinch.z * (q.d / pinch.d));
      return;
    }
    if (!act || act.id !== e.pointerId) return;
    if (act.kind === 'pan') {
      view.x = act.ox - (e.clientX - act.sx) / view.z;
      view.y = act.oy - (e.clientY - act.sy) / view.z;
      return paint();
    }
    const p = at(e);
    const dx = p.x - act.sx;
    const dy = p.y - act.sy;
    if (!sel || (!act.moved && Math.hypot(dx, dy) * view.z < 4)) return;
    if (act.kind === 'move') {
      if (!act.moved) mark(`drag${act.sx}`);
      moveTo(sel, act.ox + dx, act.oy + dy);
    } else {
      const o = rectOf(sel) as Platform;
      const s = act.o as Platform;
      const mw = doc.map.w;
      if (act.handle === 'e' || act.handle === 'se') o.w = clamp(sn(s.w + dx), 40, mw - s.x);
      if (act.handle === 's' || act.handle === 'se') o.h = clamp(sn(s.h + dy), 20, doc.map.h);
      if (act.handle === 'w') {
        o.x = clamp(sn(s.x + dx), 0, s.x + s.w - 40);
        o.w = s.x + s.w - o.x;
      }
      if (act.handle === 'end') {
        o.dx = clamp(sn((s.dx ?? 0) + dx), -1200, 1200);
        o.dy = clamp(sn((s.dy ?? 0) + dy), -800, 800);
      }
    }
    act.moved = true;
    drawProps();
    paint();
  });
  const up = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    if (fingers.size < 2) pinch = null;
    if (act?.id !== e.pointerId) return;
    if (act.kind !== 'pan') {
      if (act.kind === 'size' && !act.moved) undo.pop();
      changed();
    }
    lastTag = '';
    act = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, view.z * Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const ctrl = e.ctrlKey || e.metaKey;
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
    if (ctrl && e.code === 'KeyZ') step(...((e.shiftKey ? [redo, undo] : [undo, redo]) as [string[], string[]]));
    else if (ctrl && e.code === 'KeyY') step(redo, undo);
    else if (ctrl && e.code === 'KeyD') duplicate();
    else if (ctrl && e.code === 'KeyS') void upload();
    else if ((e.code === 'Delete' || e.code === 'Backspace') && sel) remove(sel);
    else if (e.code === 'Escape' && (sel || tool !== 'select')) {
      sel = null;
      tool = 'select';
      drawPalette();
      drawProps();
      paint();
    } else if (arrow && sel) {
      mark('nudge');
      const r = sel.k === 'spawn' ? doc.map.spawns[sel.i]! : rectOf(sel)!;
      const d = snap ? GRID : 1;
      moveTo(sel, r.x + arrow[0]! * d, r.y + arrow[1]! * d);
      changed();
    } else return;
    e.preventDefault();
  });

  // ---------- Palette und Eigenschaften ----------
  const mini = (k: Exclude<Tool, 'select'>) => {
    const s = { solid: '<rect x="4" y="8" width="24" height="18" fill="currentColor" opacity=".25"/><path d="M4 8h24"/>', oneway: '<path d="M4 15h24"/><path d="M12 26v-6m0 0l-3 3m3-3l3 3M20 26v-6m0 0l-3 3m3-3l3 3" stroke-width="1.6"/>', moving: '<path d="M9 14h14M4 20l-2-2 2-2M28 20l2-2-2-2M5 18h22" />', spikes: '<path d="M3 24l5-14 5 14 4-14 5 14 4-14 3 14z"/>', lava: '<path d="M3 16c3-4 6-4 9 0s6 4 9 0 5-4 8-1v11H3z" fill="currentColor" opacity=".4"/><path d="M3 16c3-4 6-4 9 0s6 4 9 0 5-4 8-1"/>', pad: '<path d="M6 25h20M10 19l6-6 6 6M10 12l6-6 6 6"/>', barrel: '<rect x="8" y="5" width="16" height="22" rx="4"/><path d="M12 19h8l-4-8z"/>', crate: '<path d="M6 6h20v20H6zM6 6l20 20M26 6L6 26"/>', portal: '<ellipse cx="16" cy="16" rx="8" ry="12"/><ellipse cx="16" cy="16" rx="4" ry="6"/>', heal: '<circle cx="16" cy="16" r="10"/><path d="M16 11v10M11 16h10"/>', spawn: '<circle cx="16" cy="7" r="4"/><path d="M16 11v9M9 17l7-4 7 4M11 29l5-9 5 9"/>' }[k];
    const e = h('span.mini', { style: `color:${k in COL ? COL[k as ObjType] : '#c4b0ff'}` });
    e.innerHTML = `<svg viewBox="0 0 32 32">${s}</svg>`;
    return e;
  };
  const drawPalette = (): void =>
    palette.replaceChildren(button(`etool${tool === 'select' ? ' on' : ''}`, [icon('select'), h('span', t('Auswahl', 'Select'))], () => ((tool = 'select'), drawPalette())), ...(Object.keys(NAMES) as Exclude<Tool, 'select'>[]).map((k) => button(`etool${tool === k ? ' on' : ''}`, [mini(k), h('span', NAMES[k]())], () => ((tool = tool === k ? 'select' : k), drawPalette()), { 'data-tool': k })));
  const drawHist = () =>
    hist.replaceChildren(
      button('icon', icon('undo'), () => step(undo, redo), { disabled: !undo.length, 'aria-label': t('Rückgängig', 'Undo') }),
      button('icon', icon('redo'), () => step(redo, undo), { disabled: !redo.length, 'aria-label': t('Wiederholen', 'Redo') }),
      button('icon', icon('frame'), () => (fit(), paint()), { 'aria-label': t('Ganze Map zeigen', 'Show whole map') }));
  const numField = (label: string, get: () => number, set: (v: number) => void, min: number, max: number, stepBy = GRID) => {
    const i = h<HTMLInputElement>('input', { type: 'number', min: String(min), max: String(max), step: String(stepBy), value: String(get()), inputMode: 'numeric', 'data-f': label });
    i.addEventListener('change', () => {
      const v = Number(i.value);
      if (!Number.isFinite(v)) return;
      mark();
      set(clamp(Math.round(v), min, max));
      changed();
    });
    return h('label.nf', h('span', label), i);
  };
  const drawProps = () => {
    title.textContent = doc.map.name;
    const m = doc.map;
    const f = (document.activeElement as HTMLElement | null)?.dataset?.f;
    if (sel && !rectOf(sel)) sel = null;
    if (!sel) {
      const nm = h<HTMLInputElement>('input', { value: m.name, maxLength: MAP_LIMITS.name });
      nm.addEventListener('input', () => {
        mark('name');
        m.name = nm.value;
        title.textContent = nm.value;
        save();
      });
      props.replaceChildren(h('h3', 'Map'), field('Name', nm),
        h('div.field', h('span', t('Hintergrund', 'Background')), h('div.themes', THEMES.map((x) => button(`theme${m.bg === x ? ' on' : ''}`, h('span', THEME_NAME[x]()), () => {
          mark();
          m.bg = x;
          changed();
        }, { style: `--a:${PALETTES[x].sky[2]};--b:${PALETTES[x].light}` })))),
        h('div.nfs', numField(t('Breite', 'Width'), () => m.w, (v) => (m.w = v), MAP_LIMITS.minW, MAP_LIMITS.maxW, 100), numField(t('Höhe', 'Height'), () => m.h, (v) => (m.h = v), MAP_LIMITS.minH, MAP_LIMITS.maxH, 100)),
        h('label.check', h<HTMLInputElement>('input.switch', { type: 'checkbox', checked: snap, onchange: (e: Event) => (snap = (e.target as HTMLInputElement).checked) }), t('Am Raster ausrichten', 'Snap to grid')),
        h('p.dim', `${m.plats.length}/${MAP_LIMITS.plats} ${t('Plattformen', 'platforms')} · ${m.objs.length}/${MAP_LIMITS.objs} ${t('Objekte', 'objects')} · ${m.spawns.length}/${MAP_LIMITS.maxSpawns} Spawns`));
    } else {
      const s = sel;
      const o = (s.k === 'plat' ? m.plats[s.i] : s.k === 'obj' ? m.objs[s.i] : m.spawns[s.i]) as Platform;
      const [w, hh] = sizable(s);
      const kind = s.k === 'spawn' ? 'spawn' : o.t;
      props.replaceChildren(h('h3', NAMES[kind as 'solid'](), s.k === 'spawn' ? ` ${s.i + 1}` : ''),
        h('div.nfs', numField('X', () => o.x, (v) => (o.x = v), 0, m.w), numField('Y', () => o.y, (v) => (o.y = v), 0, m.h), w && numField(t('Breite', 'Width'), () => o.w, (v) => (o.w = v), 40, m.w), hh && numField(t('Höhe', 'Height'), () => o.h, (v) => (o.h = v), 20, m.h)),
        ...(kind === 'moving' ? [h('div.nfs', numField(t('Weg X', 'Travel X'), () => o.dx ?? 0, (v) => (o.dx = v), -1200, 1200), numField(t('Weg Y', 'Travel Y'), () => o.dy ?? 0, (v) => (o.dy = v), -800, 800), numField(t('Dauer (Ticks)', 'Duration (ticks)'), () => o.per ?? 300, (v) => (o.per = v), 120, 1200, 30)), h('p.dim', t('60 Ticks sind eine Sekunde. Den violetten Punkt ziehst du zum Zielort.', '60 ticks are one second. Drag the violet dot to the end point.'))] : []),
        h('div.actions', button('small', [icon('copy'), t('Kopieren', 'Duplicate')], duplicate), button('small danger', [icon('trash'), t('Löschen', 'Delete')], () => remove(s))));
    }
    if (f) props.querySelector<HTMLElement>(`[data-f="${CSS.escape(f)}"]`)?.focus();
  };

  // ---------- Testen, speichern, öffnen ----------
  const checked = (): MapData | null => {
    const r = validateMap(doc.map);
    if (r.ok) return r.map;
    toast(tt(r.error), 'bad', undefined, 6000);
    return null;
  };
  const test = () => {
    const map = checked();
    if (map) playLocal(localConfig('duel', map, state.me?.ch ?? 0, 1, 1, false), false, () => go('editor', undefined, { back: true, replace: true }));
  };
  const upload = async () => {
    const map = checked();
    if (!map) return;
    if (state.status !== 'online') return toast(t('Der Entwurf liegt auf diesem Gerät. Zum Teilen brauchst du eine Verbindung zum Spielserver.', 'Your draft is saved on this device. Sharing needs the game server.'), 'info', undefined, 6000);
    const pub = h<HTMLInputElement>('input.switch', { type: 'checkbox', checked: doc.isPublic });
    const mine = doc.id !== undefined;
    const go_ = async (asNew: boolean) => {
      const r = await rpc('maps.save', { ...(doc.id && !asNew ? { id: doc.id } : {}), data: map, isPublic: pub.checked });
      Object.assign(doc, { id: r.id, code: r.code, isPublic: r.isPublic });
      save();
      d.close();
      modal(t('Gespeichert', 'Saved'), h('div.center', h('p', r.isPublic ? t('Alle finden diese Map in der Community-Liste. Mit dem Code lässt sie sich direkt öffnen.', 'Everyone can find this map in the community list. The code opens it directly.') : t('Nur mit diesem Code lässt sich die Map öffnen.', 'Only this code opens the map.')), h('b.bigcode.mono', r.code), h('div.actions', button('', [icon('copy'), t('Code kopieren', 'Copy code')], () => copy(r.code)), button('primary', t('In privater Lobby spielen', 'Play in a private lobby'), async () => {
        if (!state.lobby) await rpc('lobby.create', { mode: 'duel', isPublic: false });
        await rpc('lobby.update', { map: `code:${r.code}` });
        go('lobby');
      }))));
    };
    const d = modal(t('Map speichern', 'Save map'), h('div', h('p', map.name), h('label.check', pub, t('In der Community-Liste veröffentlichen', 'Publish in the community list'))), [mine && button('', t('Als neue Map', 'As a new map'), () => go_(true)), button('primary', t('Speichern', 'Save'), () => go_(false))]);
  };
  const openDoc = (d: Doc) => {
    doc = structuredClone(d);
    undo = [];
    redo = [];
    sel = null;
    fitted = false;
    changed();
  };
  const openMenu = () => {
    let tab: 'mine' | 'all' | 'std' | 'file' = state.status === 'online' ? 'mine' : 'std';
    const body = h('div');
    const openCode = async (code: string) => {
      const r = await rpc('maps.get', { code });
      const own = r.info.ownerId === state.me?.id;
      openDoc({ map: r.data, isPublic: own && r.info.isPublic, ...(own ? { id: r.info.id, code: r.info.code } : {}) });
      m.close();
    };
    const row = (x: MapListing, mine: boolean) => h('div.row', h('div', h('b', x.name), h('small', mine ? `${x.code} · ${x.isPublic ? t('Öffentlich', 'Public') : t('Nur mit Code', 'Code only')}` : `${x.owner} · ${t(`${x.plays}-mal gespielt`, `played ${x.plays} times`)}`)), button('icon', icon('copy'), () => copy(x.code), { 'aria-label': t('Code kopieren', 'Copy code') }),
      mine && button('icon', icon('trash'), () => confirmBox(t('Map löschen?', 'Delete map?'), x.name, t('Löschen', 'Delete'), async () => {
        await rpc('maps.delete', { id: x.id });
        if (doc.id === x.id) (delete doc.id, delete doc.code, save());
        draw();
      }, true), { 'aria-label': t('Löschen', 'Delete') }), button('small primary', t('Öffnen', 'Open'), () => openCode(x.code)));
    const draw = () => {
      const on = state.status === 'online';
      const code = h<HTMLInputElement>('input', { maxLength: 12, placeholder: t('Map-Code', 'Map code'), 'aria-label': t('Map-Code', 'Map code'), autocapitalize: 'characters' });
      const file = h<HTMLInputElement>('input.hidden', { type: 'file', accept: '.json,application/json', onchange: async () => {
        try {
          const r = validateMap(JSON.parse(await file.files![0]!.text()));
          if (!r.ok) throw new Error(tt(r.error));
          openDoc({ map: r.map, isPublic: false });
          m.close();
        } catch (e) {
          toast(e instanceof SyntaxError ? t('Das ist keine Map-Datei.', 'This is not a map file.') : (e as Error).message, 'bad');
        }
      } });
      const query = h<HTMLInputElement>('input', { placeholder: t('Name suchen', 'Search by name'), 'aria-label': t('Name suchen', 'Search by name') });
      const results = h('div');
      const find = () => results.replaceChildren(load('div.rows', () => rpc('maps.browse', { query: query.value }), (l) => (l.length ? l.map((x) => row(x, false)) : empty(t('Keine Map gefunden.', 'No map found.')))));
      if (tab === 'all' && on) find();
      const need = () => empty(t('Dafür brauchst du eine Verbindung zum Spielserver.', 'This needs the game server.'));
      body.replaceChildren(tabs([['mine', t('Meine Maps', 'My maps')], ['all', 'Community'], ['std', t('Vorlagen', 'Templates')], ['file', t('Code & Datei', 'Code & file')]], tab, (k) => {
        tab = k;
        draw();
      }), tab === 'mine' ? (on ? load('div.rows', () => rpc('maps.mine'), (l) => (l.length ? l.map((x) => row(x, true)) : empty(t('Noch nichts gespeichert.', 'Nothing saved yet.')))) : need())
        : tab === 'all' ? (on ? h('div', h('form.inline', { onsubmit: (e: Event) => (e.preventDefault(), find()) }, query, h('button', { type: 'submit' }, t('Suchen', 'Search'))), results) : need())
        : tab === 'std' ? h('div.mapgrid', button('mapcard', [h('div.thumb.unknown', icon('plus')), h('b', t('Leere Map', 'Empty map'))], () => (openDoc(fresh()), m.close())), Object.entries(MAPS).filter(([, x]) => x.w <= MAP_LIMITS.maxW).map(([id, x]) => button('mapcard', [mapThumb(x, id), h('b', mapLabel(id, x.name))], () => (openDoc({ map: { ...structuredClone(x), name: mapLabel(id, x.name) }, isPublic: false }), m.close()))))
        : h('div.stackcol', h('div.inline', code, button('primary', t('Code öffnen', 'Open code'), () => openCode(code.value.trim().toUpperCase()))), h('div.actions', file, button('', t('Datei laden', 'Load file'), () => file.click()), button('', t('Als Datei sichern', 'Save as file'), () => {
            const a = h<HTMLAnchorElement>('a', { href: URL.createObjectURL(new Blob([JSON.stringify(doc.map, null, 1)], { type: 'application/json' })), download: `${doc.map.name.replace(/[^\p{L}\p{N}_-]+/gu, '-') || 'map'}.json` });
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }))));
    };
    draw();
    const m = modal(t('Map öffnen', 'Open map'), body, [], 'wide');
  };

  drawPalette();
  drawProps();
  drawHist();
  const ro = new ResizeObserver(() => paint());
  ro.observe(canvas);
  const el = h('section.editor', h('header.bar', button('icon back', icon('back'), back, { 'aria-label': t('Zurück', 'Back') }), title, h('div.gap'), hist, button('small', t('Öffnen', 'Open'), openMenu), button('small', [icon('play'), t('Testen', 'Test')], test), button('small primary', t('Speichern', 'Save'), upload)), h('main.edmain', palette, canvas, props));
  void platformPos;
  return { el, dispose: () => (ro.disconnect(), save()) };
});
