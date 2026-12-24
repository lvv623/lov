// Pixelige Texturen, komplett per Code gemalt (keine fremden Fotos).
import * as THREE from "three";
import { random } from "remotion";

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
const cache = new Map<string, THREE.CanvasTexture>();

export const tex = (
  key: string,
  w: number,
  h: number,
  draw: Draw,
  rx = 1,
  ry = 1,
) => {
  const id = `${key}-${rx}-${ry}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  cache.set(id, t);
  return t;
};

const noise = (
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  a: number,
  seed: string,
  s = 2,
) => {
  for (let x = 0; x < w; x += s)
    for (let y = 0; y < h; y += s) {
      const r = random(`${seed}${x}-${y}`);
      c.fillStyle =
        r > 0.5
          ? `rgba(255,255,255,${(r - 0.5) * a})`
          : `rgba(0,0,0,${(0.5 - r) * a})`;
      c.fillRect(x, y, s, s);
    }
};

export const rough = (color: string, rx = 1, ry = 1, a = 0.3) =>
  tex(
    `rough${color}${a}`,
    64,
    64,
    (c, w, h) => {
      c.fillStyle = color;
      c.fillRect(0, 0, w, h);
      noise(c, w, h, a, color);
    },
    rx,
    ry,
  );

export const tiles = (color: string, joint: string, rx: number, ry: number) =>
  tex(
    `tiles${color}${joint}`,
    64,
    64,
    (c, w, h) => {
      c.fillStyle = joint;
      c.fillRect(0, 0, w, h);
      c.fillStyle = color;
      c.fillRect(2, 2, 60, 60);
      noise(c, w, h, 0.16, color, 4);
      c.fillStyle = "rgba(255,255,255,.25)";
      c.fillRect(4, 4, 56, 3);
    },
    rx,
    ry,
  );

export const plaid = (a: string, b: string, line: string) =>
  tex(
    `plaid${a}${b}`,
    32,
    32,
    (c, w, h) => {
      c.fillStyle = a;
      c.fillRect(0, 0, w, h);
      c.globalAlpha = 0.55;
      c.fillStyle = b;
      c.fillRect(0, 0, 14, h);
      c.fillRect(0, 0, w, 14);
      c.globalAlpha = 0.8;
      c.fillStyle = line;
      c.fillRect(22, 0, 2, h);
      c.fillRect(0, 22, w, 2);
    },
    3,
    3,
  );

export const quilt = (color: string) =>
  tex(`quilt${color}`, 128, 64, (c, w, h) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    noise(c, w, h, 0.25, color);
    for (let y = 0; y < h; y += 16) {
      c.fillStyle = "rgba(0,0,0,.4)";
      c.fillRect(0, y, w, 3);
      c.fillStyle = "rgba(255,255,255,.1)";
      c.fillRect(0, y + 3, w, 4);
    }
    // Reißverschluss vorn
    c.fillStyle = "#222";
    c.fillRect(-1, 0, 3, h);
    c.fillRect(w - 1, 0, 1, h);
  });

export const flowers = (color: string) =>
  tex(
    `flowers${color}`,
    64,
    64,
    (c, w, h) => {
      c.fillStyle = color;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        const x = Math.floor(random(`fx${i}`) * 60),
          y = Math.floor(random(`fy${i}`) * 60);
        c.fillStyle = ["#f5e6c0", "#e8a13c", "#d9606c"][i % 3];
        c.fillRect(x + 1, y, 2, 4);
        c.fillRect(x, y + 1, 4, 2);
      }
    },
    2,
    1,
  );

export const planks = (color: string, rx = 1, ry = 1) =>
  tex(
    `planks${color}`,
    64,
    64,
    (c, w, h) => {
      c.fillStyle = color;
      c.fillRect(0, 0, w, h);
      noise(c, w, h, 0.35, color);
      c.fillStyle = "rgba(0,0,0,.5)";
      for (let x = 0; x < w; x += 16) c.fillRect(x, 0, 2, h);
    },
    rx,
    ry,
  );

export const asphalt = (rx: number, ry: number) =>
  tex(
    "asphalt",
    128,
    128,
    (c, w, h) => {
      c.fillStyle = "#54575c";
      c.fillRect(0, 0, w, h);
      noise(c, w, h, 0.5, "asphalt");
    },
    rx,
    ry,
  );

export const shelf = () =>
  tex("shelf", 128, 128, (c, w, h) => {
    c.fillStyle = "#3a3d44";
    c.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) {
      let x = 2,
        i = 0;
      while (x < 124) {
        const bw = 7 + Math.floor(random(`w${r}${i}`) * 12),
          bh = 12 + Math.floor(random(`h${r}${i}`) * 13);
        c.fillStyle = [
          "#d64a2f",
          "#e9b22b",
          "#3a76b8",
          "#e8e4d8",
          "#5c9a53",
          "#a35a2a",
        ][Math.floor(random(`c${r}${i}`) * 6)];
        c.fillRect(x, r * 32 + 28 - bh, bw, bh);
        c.fillStyle = "rgba(255,255,255,.6)";
        c.fillRect(x + 2, r * 32 + 31 - bh, bw - 4, 3);
        x += bw + 1;
        i++;
      }
      c.fillStyle = "#9aa0a8";
      c.fillRect(0, r * 32 + 28, w, 4);
    }
  });

/** Schild mit Textzeilen: [Text, Größe, Farbe] */
export const sign = (
  w: number,
  h: number,
  bg: string,
  lines: [string, number, string][],
) =>
  tex(`sign${w}${bg}${lines.map((l) => l[0]).join()}`, w, h, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.textAlign = "center";
    c.textBaseline = "middle";
    const total = lines.reduce((s, l) => s + l[1] * 1.2, 0);
    let y = (h - total) / 2;
    for (const [text, size, color] of lines) {
      c.font = `bold ${size}px Arial, "Liberation Sans", sans-serif`;
      c.fillStyle = color;
      c.fillText(text, w / 2, y + size * 0.6, w * 0.94);
      y += size * 1.2;
    }
  });

export type Face = {
  skin: string;
  brow: string;
  iris: string;
  stubble?: string;
  fringe?: string;
  lips?: string;
  old?: boolean;
  tired?: boolean;
};

/** Kopftextur, das Gesicht liegt bei x=128 (Vorderseite der Kugel) */
export const face = (id: string, f: Face, open: boolean, blink: boolean) =>
  tex(`face${id}${open}${blink}`, 512, 256, (c, w, h) => {
    c.fillStyle = f.skin;
    c.fillRect(0, 0, w, h);
    noise(c, w, h, 0.13, id, 4);
    noise(c, w, h, 0.1, `${id}b`, 12);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(255,240,220,.25)");
    g.addColorStop(0.5, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(70,20,10,.45)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    if (f.fringe) {
      // Haarkranz um Seiten und Hinterkopf
      for (let x = 212; x < 556; x += 4)
        for (let y = 84; y < 168; y += 4) {
          c.fillStyle = random(`${id}h${x}${y}`) > 0.35 ? f.fringe : f.skin;
          c.globalAlpha = 0.75;
          c.fillRect(x % 512, y, 4, 4);
        }
      c.globalAlpha = 1;
    }
    if (f.stubble)
      for (let x = 60; x < 196; x += 3)
        for (let y = 144; y < 214; y += 3)
          if (random(`${id}s${x}${y}`) > 0.45) {
            c.fillStyle = f.stubble;
            c.globalAlpha = 0.4;
            c.fillRect(x, y, 3, 3);
          }
    c.globalAlpha = 1;
    // Wangen
    c.fillStyle = "rgba(200,60,40,.2)";
    c.fillRect(74, 132, 28, 18);
    c.fillRect(154, 132, 28, 18);
    // Falten
    c.fillStyle = "rgba(80,30,15,.32)";
    if (f.old) {
      c.fillRect(92, 74, 72, 2);
      c.fillRect(98, 82, 60, 2);
      c.fillRect(100, 144, 3, 20);
      c.fillRect(153, 144, 3, 20);
      c.fillRect(70, 118, 8, 2);
      c.fillRect(178, 118, 8, 2);
    }
    for (const s of [-1, 1]) {
      const x = 128 + s * 28;
      c.fillStyle = "rgba(80,30,20,.35)";
      c.fillRect(x - 17, 100, 34, 28);
      if (blink) {
        c.fillStyle = "rgba(60,20,10,.8)";
        c.fillRect(x - 12, 115, 24, 3);
      } else {
        c.fillStyle = "#efe9df";
        c.fillRect(x - 12, 107, 24, 13);
        c.fillStyle = f.iris;
        c.fillRect(x - 5, 107, 11, 12);
        c.fillStyle = "#0c0a0a";
        c.fillRect(x - 2, 110, 5, 6);
        c.fillStyle = "white";
        c.fillRect(x + 1, 109, 2, 2);
        // Schlupflider
        c.fillStyle = f.skin;
        c.fillRect(x - 13, 103, 26, f.tired ? 8 : 4);
        c.fillStyle = "rgba(50,20,10,.7)";
        c.fillRect(x - 13, f.tired ? 110 : 106, 26, 2);
      }
      if (f.tired) {
        c.fillStyle = "rgba(90,40,60,.35)";
        c.fillRect(x - 11, 122, 22, 5);
      }
      c.fillStyle = f.brow;
      c.fillRect(x - 15, s * 1 + 94, 30, 6);
    }
    // Mund
    if (open) {
      c.fillStyle = "#3a0d0d";
      c.fillRect(110, 164, 36, 18);
      c.fillStyle = "#e9dfc9";
      c.fillRect(114, 164, 28, 5);
      c.fillStyle = f.lips ?? "#a8584c";
      c.fillRect(110, 181, 36, 4);
    } else {
      c.fillStyle = f.lips ?? "#a8584c";
      c.fillRect(108, 168, 40, 5);
      c.fillStyle = "rgba(50,10,10,.8)";
      c.fillRect(108, 170, 40, 2);
    }
  });
