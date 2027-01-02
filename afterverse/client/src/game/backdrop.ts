/** Gemalte Hintergründe je Thema: Himmel plus drei Silhouettenebenen, einmalig auf Canvas erzeugt. */
import type { Theme } from '@afterverse/shared';

export interface Palette {
  sky: [string, string, string];
  /** Ferne, mittlere und nahe Silhouetten. */
  far: string;
  mid: string;
  near: string;
  light: string;
  /** Kantenlicht der Plattformen. */
  edge: number;
  body: number;
  ambient: number;
}
export const PALETTES: Record<Theme, Palette> = {
  void: { sky: ['#030207', '#0b0717', '#1d1240'], far: '#140d2b', mid: '#0d081c', near: '#070411', light: '#9d7bff', edge: 0x9d7bff, body: 0x0c0916, ambient: 0xb9a2ff },
  ruins: { sky: ['#040608', '#0a1218', '#1b2b35'], far: '#15222b', mid: '#0d161d', near: '#070c11', light: '#9fd0dc', edge: 0x8fb9c9, body: 0x0b1116, ambient: 0xbfdbe4 },
  storm: { sky: ['#03040b', '#0a1026', '#232f5c'], far: '#161f42', mid: '#0d1329', near: '#070a17', light: '#9fb4ff', edge: 0x8da6ff, body: 0x0a0e1c, ambient: 0xaebfff },
  magma: { sky: ['#080303', '#1a0807', '#4a170c'], far: '#2d100b', mid: '#190907', near: '#0c0404', light: '#ff8b4d', edge: 0xff8a52, body: 0x130908, ambient: 0xffa066 },
  garden: { sky: ['#04060a', '#0c1218', '#2a2440'], far: '#1b1f31', mid: '#10141f', near: '#080b11', light: '#f1b6ff', edge: 0xc79be0, body: 0x0d0f16, ambient: 0xf4c9ff },
};

const W = 1536;
const H = 768;
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
const canvas = (w = W, h = H) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
};

function sky(th: Theme): HTMLCanvasElement {
  const p = PALETTES[th];
  const [c, g] = canvas();
  const r = rng(11 + th.length * 7);
  const grad = g.createLinearGradient(0, 0, 0, H);
  p.sky.forEach((col, i) => grad.addColorStop([0, 0.5, 1][i]!, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  if (th !== 'magma')
    for (let i = 0; i < 150; i++) {
      g.globalAlpha = r() * 0.55;
      g.fillStyle = '#fff';
      g.fillRect(r() * W, r() * H * 0.7, r() > 0.92 ? 2 : 1, r() > 0.92 ? 2 : 1);
    }
  g.globalAlpha = 1;
  const [x, y, R] = { void: [W * 0.62, 250, 128], ruins: [W * 0.3, 210, 74], storm: [W * 0.5, 330, 250], magma: [W * 0.55, 520, 190], garden: [W * 0.7, 230, 112] }[th] as [number, number, number];
  const halo = g.createRadialGradient(x, y, R * 0.6, x, y, R * 3.2);
  halo.addColorStop(0, p.light + '55');
  halo.addColorStop(1, p.light + '00');
  g.fillStyle = halo;
  g.fillRect(0, 0, W, H);
  if (th === 'void') {
    // Finsternis: schwarze Scheibe mit unregelmäßigem Lichtkranz
    for (let i = 0; i < 160; i++) {
      const a = r() * 7;
      const l = R + 4 + r() * r() * 70;
      g.strokeStyle = p.light;
      g.globalAlpha = 0.1;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
      g.lineTo(x + Math.cos(a + 0.06) * l, y + Math.sin(a + 0.06) * l);
      g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#020106';
    g.beginPath();
    g.arc(x, y, R, 0, 7);
    g.fill();
    g.strokeStyle = '#e9deff';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(x, y, R, 3.5, 5.6);
    g.stroke();
  } else if (th === 'garden' || th === 'ruins') {
    g.fillStyle = p.light;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.arc(x, y, R, 0, 7);
    g.fill();
    g.globalAlpha = 0.25;
    g.fillStyle = p.sky[1];
    for (let i = 0; i < 9; i++) {
      const a = r() * 7;
      const d = r() * R * 0.75;
      g.beginPath();
      g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r() * R * 0.22 + 4, 0, 7);
      g.fill();
    }
  } else if (th === 'storm') {
    for (let i = 0; i < 46; i++) {
      const cy = 60 + r() * 420;
      const cw = 120 + r() * 420;
      const cx = r() * W;
      const cl = g.createRadialGradient(cx, cy, 0, cx, cy, cw / 2);
      cl.addColorStop(0, i % 3 ? '#0a0f2299' : '#33417a44');
      cl.addColorStop(1, '#0a0f2200');
      g.fillStyle = cl;
      g.save();
      g.translate(0, cy * 0.7);
      g.scale(1, 0.3);
      g.fillRect(cx - cw, cy - cw, cw * 2, cw * 2);
      g.restore();
    }
  }
  g.globalAlpha = 1;
  return c;
}

/** Nahtlos kachelbare Silhouette: alles, was rechts übersteht, wird links noch einmal gezeichnet. */
function layer(th: Theme, depth: 0 | 1 | 2): HTMLCanvasElement {
  const p = PALETTES[th];
  const [c, g] = canvas();
  const r = rng(97 + depth * 31 + th.length * 13);
  const color = [p.far, p.mid, p.near][depth]!;
  const base = [520, 590, 670][depth]!;
  const twice = (x: number, w: number, draw: (x: number) => void) => {
    draw(x);
    if (x + w > W) draw(x - W);
    if (x < 0) draw(x + W);
  };
  const mist = g.createLinearGradient(0, base - 160, 0, H);
  mist.addColorStop(0, p.light + '00');
  mist.addColorStop(1, p.light + ['20', '12', '08'][depth]);
  g.fillStyle = color;
  g.fillRect(0, base, W, H);
  const poly = (pts: [number, number][]) => {
    g.beginPath();
    pts.forEach(([a, b]) => g.lineTo(a, b));
    g.fill();
  };
  const n = [13, 9, 6][depth]!;
  for (let i = 0; i < n; i++) {
    const x = ((i + r() * 0.6) / n) * W;
    const s = [0.7, 1, 1.5][depth]!;
    const h = (120 + r() * 220) * s;
    if (th === 'void' || th === 'storm') {
      // schwebende bzw. aufragende Splitter
      const w = (26 + r() * 56) * s;
      const lean = (r() - 0.5) * 60;
      twice(x - w, w * 3, (q) => poly([[q, base + 8], [q + w * 0.2 + lean * 0.4, base - h * 0.6], [q + w * 0.5 + lean, base - h], [q + w * 0.8 + lean * 0.5, base - h * 0.5], [q + w * 1.2, base + 8]]));
      if (depth === 0 && r() > 0.4) {
        const fy = base - h - 70 - r() * 120;
        twice(x, 60, (q) => poly([[q, fy], [q + 30, fy - 14], [q + 56, fy + 3], [q + 32, fy + 44]]));
      }
    } else if (th === 'ruins') {
      // gebrochene Bögen und Säulen
      const w = (58 + r() * 40) * s;
      const broken = r() > 0.5;
      twice(x, w * 2, (q) => {
        g.fillRect(q, base - h, 14 * s, h + 8);
        g.fillRect(q + w, base - h * (broken ? 0.55 : 1), 14 * s, h + 8);
        g.fillRect(q - 5 * s, base - h - 8 * s, 24 * s, 8 * s);
        if (!broken) {
          g.lineWidth = 13 * s;
          g.strokeStyle = color;
          g.beginPath();
          g.arc(q + w / 2 + 7 * s, base - h, w / 2, Math.PI, 0);
          g.stroke();
        }
      });
    } else if (th === 'magma') {
      const w = (130 + r() * 170) * s;
      twice(x - w / 2, w * 1.5, (q) => poly([[q, base + 8], [q + w * 0.35, base - h * 0.75], [q + w * 0.44, base - h * 0.7], [q + w * 0.55, base - h * 0.78], [q + w, base + 8]]));
    } else {
      // Bäume mit hängenden Kronen
      const tw = 9 * s;
      twice(x - 90 * s, 200 * s, (q) => {
        const t = q + 90 * s;
        poly([[t - tw, base + 8], [t - tw * 0.4, base - h * 0.7], [t + tw * 0.4, base - h * 0.7], [t + tw, base + 8]]);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * 7;
          g.beginPath();
          g.ellipse(t + Math.cos(a) * 46 * s, base - h * 0.82 + Math.sin(a) * 24 * s, 40 * s, 26 * s, 0, 0, 7);
          g.fill();
        }
      });
    }
  }
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = mist;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  return c;
}
export const BACKDROP_SIZE = { w: W, h: H };
export function paintBackdrop(th: Theme): HTMLCanvasElement[] {
  return [sky(th), layer(th, 0), layer(th, 1), layer(th, 2)];
}
