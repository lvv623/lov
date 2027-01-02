import { describe, expect, it } from 'vitest';
import {
  BTN, CHARACTERS, CHAR_BY_ID, EV, MAPS, MOVE_ID, PHASE, St, botInput, createWorld, hashWorld, newMind, packWorld, rlePush, rleReader, step, unpackWorld,
  type MatchConfig, type Mode, type World,
} from '../src';

const cfg = (mode: Mode = 'duel', n = 2, o: Partial<MatchConfig> = {}): MatchConfig => ({
  mode, map: MAPS[mode === 'royale' ? 'wasteland' : 'threshold']!, rounds: 2, time: 99, score: 5, seed: 42,
  players: Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, ch: 0, skin: 0, team: mode === 'duel' || mode.startsWith('team') ? i % 2 : i, bot: 0 })), ...o,
});
/** Startet im Kampf, beide Figuren nah beieinander, Figur 0 links. */
function arena(o: Partial<MatchConfig> = {}, gap = 60, mode: Mode = 'duel') {
  const c = cfg(mode, 2, o);
  const w = createWorld(c);
  while (w.phase !== PHASE.FIGHT) step(c, w, [0, 0]);
  place(w, gap);
  return { c, w, a: w.f[0]!, b: w.f[1]! };
}
function place(w: World, gap: number) {
  w.f[0]!.x = 700;
  w.f[1]!.x = 700 + gap;
  w.f[0]!.dir = 1;
  w.f[1]!.dir = -1;
  for (const f of w.f) f.y = 740;
}
function run(c: MatchConfig, w: World, n: number, in0 = 0, in1 = 0, on?: (w: World) => void) {
  for (let i = 0; i < n; i++) {
    step(c, w, [in0, in1]);
    on?.(w);
  }
}

describe('Bewegung', () => {
  it('läuft, springt, springt doppelt und landet', () => {
    const { c, w, a } = arena({}, 400);
    const x = a.x;
    run(c, w, 20, BTN.RIGHT);
    expect(a.x).toBeGreaterThan(x + 60);
    run(c, w, 1, BTN.JUMP);
    run(c, w, 15, BTN.JUMP);
    expect(a.ground).toBe(0);
    const y = a.y;
    run(c, w, 8);
    run(c, w, 8, BTN.JUMP);
    expect(a.y).toBeLessThan(y);
    expect(a.jumps).toBe(0);
    run(c, w, 120);
    expect(a.ground).toBe(1);
  });
  it('Dash ist schneller als Laufen und kostet Ausdauer', () => {
    const { c, w, a } = arena({}, 700);
    const x = a.x;
    run(c, w, 1, BTN.DASH | BTN.RIGHT);
    run(c, w, 11);
    expect(a.x - x).toBeGreaterThan(130);
    expect(a.sta).toBeLessThan(90);
  });
  it('fällt mit unten+Sprung durch Einwegplattformen', () => {
    const { c, w, a } = arena({}, 400);
    Object.assign(a, { x: 400, y: 500, vy: 0, ground: 0, st: St.Air });
    run(c, w, 40);
    expect(a.y).toBe(560);
    run(c, w, 1, BTN.DOWN | BTN.JUMP);
    run(c, w, 60);
    expect(a.y).toBe(740);
  });
  it('bewegt Figuren mit Plattformen mit', () => {
    const map = { ...MAPS.threshold!, plats: [...MAPS.threshold!.plats, { t: 'moving' as const, x: 500, y: 600, w: 160, h: 18, dx: 300, dy: 0, per: 200 }] };
    const { c, w, a } = arena({ map }, 600);
    const p = { x: 580, y: 590, vy: 0, ground: 0, st: St.Air };
    w.mt = 200;
    Object.assign(a, p);
    run(c, w, 60);
    expect(a.y).toBe(600);
    expect(a.x).toBeGreaterThan(680);
  });
});

describe('Kampf', () => {
  it('Schlag trifft, zieht Leben ab und löst Hitstop aus', () => {
    const { c, w, a, b } = arena();
    let stop = 0;
    run(c, w, 1, BTN.PUNCH);
    run(c, w, 10, 0, 0, () => (stop = Math.max(stop, b.stop)));
    expect(b.hp).toBeLessThan(200);
    expect(stop).toBeGreaterThan(0);
    expect(a.combo).toBe(1);
    expect(w.stats[0]!.hits).toBe(1);
  });
  it('verkettet p1→p2→p3 zu einer Combo mit Rückstoß', () => {
    const { c, w, a, b } = arena();
    let combo = 0;
    for (let i = 0; i < 60; i++) {
      step(c, w, [i % 6 === 0 ? BTN.PUNCH : 0, 0]);
      combo = Math.max(combo, a.combo);
    }
    expect(combo).toBe(3);
    expect(b.x).toBeGreaterThan(800);
    expect(w.stats[0]!.maxCombo).toBe(3);
  });
  it('Block verringert Schaden, Parry verhindert ihn und bestraft', () => {
    const one = arena();
    run(one.c, one.w, 30, 0, BTN.BLOCK);
    run(one.c, one.w, 1, BTN.KICK, BTN.BLOCK);
    run(one.c, one.w, 20, 0, BTN.BLOCK);
    expect(one.b.hp).toBeGreaterThan(198);
    expect(one.b.hp).toBeLessThan(200);
    const two = arena();
    run(two.c, two.w, 1, BTN.KICK);
    run(two.c, two.w, 3);
    run(two.c, two.w, 6, 0, BTN.BLOCK);
    expect(two.b.hp).toBe(200);
    expect(two.a.st).toBe(St.Stagger);
    expect(two.w.stats[1]!.parries).toBe(1);
  });
  it('Dauerblock bricht, wenn die Ausdauer leer ist', () => {
    const { c, w, b } = arena();
    let broke = false;
    for (let i = 0; i < 600 && !broke; i++) {
      step(c, w, [i % 45 === 0 ? BTN.HEAVY : 0, BTN.BLOCK]);
      w.f[0]!.sta = 100;
      w.f[0]!.x = b.x - 60;
      broke = w.ev.some((e) => e[0] === EV.GUARD_BREAK);
    }
    expect(broke).toBe(true);
    expect(b.st).toBe(St.Stagger);
  });
  it('Griff schlägt Block und wirft; rechtzeitiges Gegengreifen löst ihn', () => {
    const { c, w, b } = arena({}, 45);
    run(c, w, 10, 0, BTN.BLOCK);
    run(c, w, 1, BTN.GRAB, BTN.BLOCK);
    run(c, w, 45, 0, BTN.BLOCK);
    expect(b.hp).toBeLessThan(190);
    expect(w.stats[0]!.throws).toBe(1);
    const t = arena({}, 45);
    run(t.c, t.w, 1, BTN.GRAB);
    while (t.b.st !== St.Grabbed) run(t.c, t.w, 1);
    run(t.c, t.w, 1, 0, BTN.GRAB);
    run(t.c, t.w, 2);
    expect(t.b.hp).toBe(200);
    expect(t.b.st).not.toBe(St.Grabbed);
  });
  it('schwerer Schlag hat Panzerung gegen leichte Treffer', () => {
    const { c, w, a, b } = arena();
    run(c, w, 1, BTN.HEAVY);
    run(c, w, 4);
    run(c, w, 1, 0, BTN.PUNCH);
    run(c, w, 40);
    expect(a.hp).toBeLessThan(200);
    expect(b.hp).toBeLessThan(a.hp);
  });
  it.each(CHARACTERS.map((ch) => [ch.name, CHAR_BY_ID[ch.id]!]))('%s: Spezialattacke und Ultimate treffen', (_, ch) => {
    for (const [btn, gap] of [[BTN.SPECIAL, 130], [BTN.ULT, 130]] as const) {
      let dealt = 0;
      // Je nach Flugbahn passt eine andere Entfernung.
      for (const g of [gap, 60, 240, 330]) {
        const { c, w, a } = arena({ players: [0, 1].map((i) => ({ id: `${i}`, name: '', ch, skin: 0, team: i, bot: 0 })) }, g);
        a.met = 100;
        run(c, w, 1, btn);
        expect(a.st).toBe(St.Attack);
        run(c, w, 200);
        dealt = Math.max(dealt, w.stats[0]!.dealt);
        if (btn === BTN.SPECIAL) expect(w.stats[0]!.specials).toBe(1);
      }
      expect(dealt).toBeGreaterThan(5);
    }
  });
  it('Aegis wirft Projektile zurück', () => {
    const { c, w } = arena({ players: [{ id: 'a', name: '', ch: 0, skin: 0, team: 0, bot: 0 }, { id: 'b', name: '', ch: CHAR_BY_ID.halo!, skin: 0, team: 1, bot: 0 }] }, 300);
    run(c, w, 1, BTN.SPECIAL);
    while (!w.p.length) run(c, w, 1);
    while (w.p[0] && w.p[0].x < 860) run(c, w, 1);
    run(c, w, 1, 0, BTN.SPECIAL);
    run(c, w, 80);
    expect(w.f[0]!.hp).toBeLessThan(200);
    expect(w.f[1]!.hp).toBe(CHARACTERS[CHAR_BY_ID.halo!]!.hp);
  });
  it('Team-Mitglieder verletzen sich nicht', () => {
    const c = cfg('team2', 4);
    const w = createWorld(c);
    while (w.phase !== PHASE.FIGHT) step(c, w, []);
    w.f[0]!.x = 700;
    w.f[2]!.x = 740;
    w.f[1]!.x = 1300;
    w.f[3]!.x = 1350;
    for (let i = 0; i < 40; i++) step(c, w, [i % 8 ? 0 : BTN.PUNCH]);
    expect(w.f[2]!.hp).toBe(200);
  });
});

describe('Regeln', () => {
  it('spielt Best-of-3 bis zum Sieg, mit Zeitlupe beim K. o.', () => {
    const { c, w, b } = arena();
    let slow = false;
    for (let r = 0; r < 2; r++) {
      while (w.phase !== PHASE.FIGHT) step(c, w, [0, 0]);
      place(w, 60);
      b.hp = 2;
      b.inv = 0;
      run(c, w, 1, BTN.PUNCH);
      for (let i = 0; i < 1000 && ![PHASE.COUNTDOWN, PHASE.MATCH_END].includes(w.phase as 0); i++) {
        step(c, w, [0, 0]);
        slow ||= w.slow > 0;
      }
    }
    expect(slow).toBe(true);
    expect(w.winner).toBe(0);
    expect(w.wins).toEqual([2, 0]);
  });
  it('wertet bei Zeitablauf nach Leben', () => {
    const { c, w, a } = arena({ time: 3 });
    a.hp = 50;
    place(w, 500);
    run(c, w, 200);
    expect(w.wins).toEqual([0, 1]);
  });
  it('Aufgabe beendet das Duell sofort', () => {
    const { c, w } = arena();
    step(c, w, [BTN.FORFEIT, 0]);
    expect(w.phase).toBe(PHASE.MATCH_END);
    expect(w.winner).toBe(1);
  });
  it('FFA: Wiedereinstieg und Sieg nach Punkten', () => {
    const { c, w, b } = arena({ score: 2 }, 60, 'ffa');
    for (let k = 0; k < 2; k++) {
      while (b.st === St.KO) step(c, w, [0, 0]);
      b.inv = 0;
      w.f[0]!.x = b.x - 60;
      w.f[0]!.y = b.y;
      w.f[0]!.dir = 1;
      b.hp = 1;
      run(c, w, 1, BTN.PUNCH);
      run(c, w, 12);
    }
    expect(w.winner).toBe(0);
    expect(b.place).toBe(2);
  });
  it('Battle Royale endet durch die Zone mit eindeutigen Plätzen', () => {
    const c = cfg('royale', 12, { time: 300 });
    const w = createWorld(c);
    for (let i = 0; i < 60 * 300 && w.phase !== PHASE.MATCH_END; i++) step(c, w, []);
    expect(w.phase).toBe(PHASE.MATCH_END);
    expect(w.f.filter((f) => f.place === 1).length).toBe(1);
  });
});

/** Ganzes Match nur mit Bots; liefert Spuren und Endzustand. */
export function botMatch(c: MatchConfig, max = 60 * 400) {
  const w = createWorld(c);
  const minds = c.players.map((p, i) => newMind(p.bot || 3, c.seed + i));
  const tracks: number[][] = c.players.map(() => []);
  while (w.phase !== PHASE.MATCH_END && w.tick < max) {
    const inp = w.f.map((f, i) => botInput(c, w, f, minds[i]!));
    inp.forEach((v, i) => rlePush(tracks[i]!, v));
    step(c, w, inp);
  }
  return { w, tracks };
}

describe('Determinismus und Bots', () => {
  it.each([['duel', 2], ['team3', 6], ['ffa', 6], ['royale', 12]] as [Mode, number][])('%s: Bots spielen zu Ende, Replay ist identisch', (mode, n) => {
    for (const mapId of mode === 'royale' ? ['wasteland'] : ['cathedral', 'stormspire', 'crucible', 'orchard']) {
      const c = cfg(mode, n, { map: MAPS[mapId]!, time: 120, seed: 7 + n });
      c.players.forEach((p, i) => (p.ch = (i * 3 + n) % CHARACTERS.length));
      const { w, tracks } = botMatch(c);
      expect(w.phase).toBe(PHASE.MATCH_END);
      expect(w.stats.reduce((s, x) => s + x.dealt, 0)).toBeGreaterThan(100);
      expect(w.f.every((f) => Number.isFinite(f.x + f.y + f.hp))).toBe(true);
      const r = createWorld(c);
      const read = tracks.map(rleReader);
      while (r.tick < w.tick) step(c, r, read.map((f) => f()));
      expect(hashWorld(r)).toBe(hashWorld(w));
      expect(r.stats).toEqual(w.stats);
    }
  });
  it('stärkere Bots gewinnen meistens', () => {
    let wins = 0;
    for (let s = 0; s < 12; s++) {
      const c = cfg('duel', 2, { seed: 100 + s });
      c.players[0]!.bot = 3;
      c.players[1]!.bot = 1;
      if (botMatch(c).w.winner === 0) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(9);
  });
  it('Snapshot-Kodierung erhält den Zustand', () => {
    const { c, w } = arena();
    run(c, w, 50, BTN.SPECIAL);
    const u = unpackWorld(JSON.parse(JSON.stringify({ ...packWorld(w, []), a: 0 })));
    expect(u.f[0]!.x).toBeCloseTo(w.f[0]!.x, 1);
    expect(u.p.length).toBe(w.p.length);
    expect(u.phase).toBe(w.phase);
    expect(u.o).toEqual(w.o);
  });
  it('kein endloser Combo: Hitstun und Schaden nehmen ab', () => {
    // Aggressivster Bot gegen eine stehende Figur: kein Treffer darf mehr als halbes Leben kosten.
    const { c, w, b } = arena();
    const mind = newMind(3, 5);
    let max = 0;
    for (let i = 0; i < 1500 && w.phase === PHASE.FIGHT; i++) {
      step(c, w, [botInput(c, w, w.f[0]!, mind), 0]);
      max = Math.max(max, w.f[0]!.comboDmg);
    }
    expect(MOVE_ID.p1).toBe(0);
    expect(b.hp).toBeLessThan(200);
    expect(max).toBeLessThan(130);
  });
});
