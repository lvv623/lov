/** Kleines Bild einer Map aus ihren echten Daten. */
import type { MapData } from '@afterverse/shared';
import { PALETTES } from '../game/backdrop';
import { hex } from './common';
import { h, icon } from './dom';

export function mapThumb(map: MapData | null, id = ''): HTMLElement {
  if (!map) return h('div.thumb.unknown', icon(id === 'random' ? 'dice' : 'compass'));
  const c = h<HTMLCanvasElement>('canvas.thumb', { width: 240, height: 128 });
  drawMap(c, map);
  return c;
}
export function drawMap(c: HTMLCanvasElement, map: MapData) {
  const g = c.getContext('2d')!;
  const pal = PALETTES[map.bg];
  const s = Math.max(c.width / map.w, c.height / map.h);
  const top = Math.max(0, map.h - c.height / s);
  const sky = g.createLinearGradient(0, 0, 0, c.height);
  sky.addColorStop(0, '#07050d');
  sky.addColorStop(1, hex(pal.body));
  g.fillStyle = sky;
  g.fillRect(0, 0, c.width, c.height);
  g.setTransform(s, 0, 0, s, (c.width - map.w * s) / 2, -top * s);
  for (const p of map.plats) {
    g.fillStyle = hex(pal.body);
    g.fillRect(p.x, p.y, p.w, p.h);
    g.fillStyle = hex(pal.edge);
    g.globalAlpha = p.t === 'moving' ? 0.55 : 1;
    g.fillRect(p.x, p.y, p.w, 9);
    g.globalAlpha = 1;
  }
  const col = { spikes: '#ff6a7f', lava: '#ff7a3c', pad: '#7ff0c8', barrel: '#ffb066', crate: '#b9a88a', portal: '#5ce0ff', heal: '#7ff0a8' };
  for (const o of map.objs) {
    g.fillStyle = col[o.t];
    g.fillRect(o.x, o.y, o.w, o.h);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
