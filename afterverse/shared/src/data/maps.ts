import type { MapData, MapObject, Platform } from '../sim/types';

const solid = (x: number, y: number, w: number, h: number): Platform => ({ t: 'solid', x, y, w, h });
const one = (x: number, y: number, w: number): Platform => ({ t: 'oneway', x, y, w, h: 16 });
const mov = (x: number, y: number, w: number, dx: number, dy: number, per: number): Platform => ({ t: 'moving', x, y, w, h: 18, dx, dy, per });
const ob = (t: MapObject['t'], x: number, y: number, w: number, h: number, to?: number): MapObject => (to === undefined ? { t, x, y, w, h } : { t, x, y, w, h, to });
const sp = (...p: [number, number][]) => p.map(([x, y]) => ({ x, y }));

/** Mitgelieferte Maps. Koordinaten: links oben, y nach unten; Spawnpunkte sind Fußpositionen. */
export const MAPS: Record<string, MapData> = {
  threshold: {
    name: 'Schwelle', w: 1600, h: 900, bg: 'void',
    plats: [solid(0, 740, 1600, 160), one(300, 560, 240), one(1060, 560, 240), one(660, 420, 280)],
    objs: [],
    spawns: sp([480, 740], [1120, 740], [360, 740], [1240, 740], [240, 740], [1360, 740]),
  },
  cathedral: {
    name: 'Kathedrale der Scherben', w: 1800, h: 960, bg: 'ruins',
    plats: [solid(0, 780, 700, 180), solid(1100, 780, 700, 180), solid(700, 860, 400, 100), one(780, 600, 240), one(220, 600, 220), one(1360, 600, 220), mov(640, 440, 180, 340, 0, 420)],
    objs: [ob('spikes', 760, 836, 280, 24), ob('crate', 330, 724, 56, 56), ob('crate', 1414, 724, 56, 56)],
    spawns: sp([520, 780], [1280, 780], [400, 780], [1400, 780], [260, 780], [1540, 780]),
  },
  stormspire: {
    name: 'Sturmspitze', w: 1700, h: 980, bg: 'storm',
    plats: [solid(260, 760, 1180, 220), one(420, 590, 200), one(1080, 590, 200), mov(40, 640, 170, 0, -220, 360), mov(1490, 420, 170, 0, 220, 360), one(740, 440, 220)],
    objs: [ob('pad', 815, 744, 70, 16), ob('barrel', 560, 712, 40, 48), ob('barrel', 1100, 712, 40, 48)],
    spawns: sp([460, 760], [1240, 760], [620, 760], [1040, 760], [340, 760], [1360, 760]),
  },
  crucible: {
    name: 'Schmelztiegel', w: 1900, h: 980, bg: 'magma',
    plats: [solid(0, 760, 560, 220), solid(1340, 760, 560, 220), solid(560, 920, 780, 60), solid(830, 780, 240, 140), mov(480, 600, 180, 760, 0, 480), one(800, 480, 300), one(180, 560, 220), one(1500, 560, 220)],
    objs: [ob('lava', 560, 880, 270, 40), ob('lava', 1070, 880, 270, 40), ob('heal', 930, 430, 40, 40), ob('pad', 60, 744, 70, 16), ob('pad', 1770, 744, 70, 16)],
    spawns: sp([420, 760], [1480, 760], [300, 760], [1600, 760], [200, 760], [1700, 760]),
  },
  orchard: {
    name: 'Garten der Ruhenden', w: 2100, h: 1000, bg: 'garden',
    plats: [solid(0, 820, 2100, 180), one(240, 640, 260), one(1600, 640, 260), one(620, 500, 260), one(1220, 500, 260), solid(960, 680, 180, 140)],
    objs: [ob('portal', 60, 730, 50, 90, 1), ob('portal', 1990, 730, 50, 90, 0), ob('crate', 700, 764, 56, 56), ob('crate', 1344, 764, 56, 56), ob('heal', 1030, 620, 40, 40)],
    spawns: sp([560, 820], [1540, 820], [420, 820], [1680, 820], [280, 820], [1820, 820]),
  },
  wasteland: {
    name: 'Letzte Ebene', w: 5200, h: 1200, bg: 'ruins',
    plats: [
      solid(0, 1000, 1500, 200), solid(1500, 1080, 500, 120), solid(2000, 1000, 1200, 200), solid(3200, 1080, 500, 120), solid(3700, 1000, 1500, 200),
      one(260, 820, 260), one(640, 660, 260), one(1040, 820, 240), solid(820, 940, 120, 60), mov(1560, 900, 180, 220, 0, 400),
      one(2120, 820, 240), one(2460, 660, 280), one(2840, 820, 240), solid(2540, 920, 120, 80), mov(3260, 900, 180, 220, 0, 400),
      one(3900, 820, 240), one(4260, 660, 280), one(4660, 820, 260), solid(4240, 940, 120, 60), one(1320, 560, 260), one(3580, 560, 260),
    ],
    objs: [
      ob('spikes', 1600, 1056, 300, 24), ob('spikes', 3300, 1056, 300, 24), ob('barrel', 420, 952, 40, 48), ob('barrel', 2220, 952, 40, 48), ob('barrel', 4740, 952, 40, 48),
      ob('crate', 1120, 944, 56, 56), ob('crate', 2940, 944, 56, 56), ob('crate', 4020, 944, 56, 56), ob('pad', 60, 984, 70, 16), ob('pad', 5070, 984, 70, 16),
      ob('heal', 2580, 860, 40, 40), ob('portal', 1340, 470, 50, 90, 12), ob('portal', 3760, 470, 50, 90, 11), ob('pad', 2400, 984, 70, 16),
    ],
    spawns: sp([180, 1000], [560, 1000], [1000, 1000], [1380, 1000], [2080, 1000], [2420, 1000], [2780, 1000], [3120, 1000], [3820, 1000], [4160, 1000], [4560, 1000], [5000, 1000]),
  },
};
export const MAP_NAMES_EN: Record<string, string> = {
  threshold: 'Threshold', cathedral: 'Shard Cathedral', stormspire: 'Stormspire', crucible: 'Crucible', orchard: 'Orchard of Rest', wasteland: 'Last Plain',
};
/** Welche Maps in welchem Modus gewählt werden. */
export const DUEL_MAPS = ['threshold', 'cathedral', 'stormspire', 'crucible', 'orchard'];
export const TEAM_MAPS = ['cathedral', 'orchard', 'crucible'];
export const FFA_MAPS = ['orchard', 'crucible', 'cathedral'];
export const ROYALE_MAPS = ['wasteland'];
