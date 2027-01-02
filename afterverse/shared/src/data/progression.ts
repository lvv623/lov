import type { Mode, Stats } from '../sim/types';

// ---------- Level ----------
/** XP, die für den Aufstieg von Level n nötig sind. */
export const xpForLevel = (n: number) => 200 + (n - 1) * 60;
export const MAX_LEVEL = 100;
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  let rest = xp;
  while (level < MAX_LEVEL && rest >= xpForLevel(level)) rest -= xpForLevel(level++);
  return { level, into: rest, need: xpForLevel(level) };
}
/** Shards beim Erreichen eines Levels. */
export const levelReward = (level: number) => (level % 10 === 0 ? 400 : level % 5 === 0 ? 200 : 75);

// ---------- Ränge ----------
export interface Tier {
  id: string;
  name: [string, string];
  min: number;
  color: string;
}
export const TIERS: Tier[] = [
  { id: 'bronze', name: ['Bronze', 'Bronze'], min: 0, color: '#c58a5c' },
  { id: 'silver', name: ['Silber', 'Silver'], min: 1000, color: '#c3cad6' },
  { id: 'gold', name: ['Gold', 'Gold'], min: 1200, color: '#f0c34e' },
  { id: 'platinum', name: ['Platin', 'Platinum'], min: 1400, color: '#6fe0d4' },
  { id: 'diamond', name: ['Diamant', 'Diamond'], min: 1600, color: '#79b0ff' },
  { id: 'master', name: ['Master', 'Master'], min: 1800, color: '#c07bff' },
  { id: 'champion', name: ['Champion', 'Champion'], min: 2000, color: '#ff6f9a' },
];
export const START_RATING = 900;
export const tierOf = (r: number): Tier => [...TIERS].reverse().find((t) => r >= t.min) ?? TIERS[0]!;
/** Elo mit erwarteter Punktzahl; die ersten zehn Spiele zählen stärker. */
export function eloDelta(own: number, opp: number, score: 0 | 0.5 | 1, games: number): number {
  const expected = 1 / (1 + Math.pow(10, (opp - own) / 400));
  const k = games < 10 ? 48 : 28;
  const d = Math.round(k * (score - expected));
  return score === 1 ? Math.max(1, d) : score === 0 ? Math.min(-1, d) : d;
}

// ---------- Matchbelohnung ----------
export interface RewardInput {
  mode: Mode;
  won: boolean;
  place: number;
  players: number;
  seconds: number;
  /** Menschliche Gegner im Match? Reine Bot-Kämpfe geben weniger. */
  humans: boolean;
  quit: boolean;
  stats: Stats;
}
export function matchReward(r: RewardInput): { xp: number; shards: number } {
  // Sehr kurze Matches und Abbrüche zählen nicht (verhindert Farmen).
  if (r.quit || r.seconds < 15 || r.stats.attacks < 5) return { xp: 0, shards: 0 };
  let xp = 50 + Math.min(120, r.seconds * 0.5) + r.stats.kills * 10 + r.stats.parries * 3 + Math.min(60, r.stats.dealt * 0.1);
  let shards = 15;
  if (r.won) {
    xp += 80;
    shards += 30;
  } else if (r.players > 2 && r.place <= Math.ceil(r.players / 2)) {
    xp += 30;
    shards += 10;
  }
  const f = r.humans ? 1 : 0.35;
  return { xp: Math.round(xp * f), shards: Math.round(shards * f) };
}

// ---------- Tägliche Belohnung ----------
export const DAILY = [50, 75, 100, 125, 150, 200, 400];

// ---------- Missionen ----------
export type Metric = keyof Stats | 'matches' | 'wins' | 'online';
export interface Mission {
  id: string;
  text: [string, string];
  metric: Metric;
  goal: number;
  xp: number;
  shards: number;
}
export const MISSIONS: Mission[] = [
  { id: 'play3', text: ['Spiele 3 Matches', 'Play 3 matches'], metric: 'matches', goal: 3, xp: 120, shards: 60 },
  { id: 'win2', text: ['Gewinne 2 Matches', 'Win 2 matches'], metric: 'wins', goal: 2, xp: 180, shards: 80 },
  { id: 'dmg1500', text: ['Verursache 1500 Schaden', 'Deal 1500 damage'], metric: 'dealt', goal: 1500, xp: 150, shards: 70 },
  { id: 'parry5', text: ['Pariere 5 Angriffe', 'Parry 5 attacks'], metric: 'parries', goal: 5, xp: 200, shards: 90 },
  { id: 'throw4', text: ['Wirf Gegner 4-mal', 'Throw opponents 4 times'], metric: 'throws', goal: 4, xp: 140, shards: 65 },
  { id: 'ko8', text: ['Schalte 8 Gegner aus', 'Knock out 8 opponents'], metric: 'kills', goal: 8, xp: 180, shards: 80 },
  { id: 'special12', text: ['Setze 12 Spezialattacken ein', 'Use 12 special attacks'], metric: 'specials', goal: 12, xp: 130, shards: 60 },
  { id: 'ult4', text: ['Zünde 4 Ultimates', 'Unleash 4 ultimates'], metric: 'ults', goal: 4, xp: 150, shards: 70 },
  { id: 'online2', text: ['Bestreite 2 Matches gegen Menschen', 'Play 2 matches against humans'], metric: 'online', goal: 2, xp: 200, shards: 100 },
  { id: 'block20', text: ['Blocke 20 Angriffe', 'Block 20 attacks'], metric: 'blocks', goal: 20, xp: 130, shards: 60 },
];
/** Drei Missionen pro Tag, für alle Spieler gleich. `day` ist JJJJ-MM-TT in UTC. */
export function missionsFor(day: string): Mission[] {
  let h = 7;
  for (const ch of day) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0;
  const pool = [...MISSIONS];
  const out: Mission[] = [];
  while (out.length < 3) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    out.push(pool.splice(Math.floor((h / 4294967296) * pool.length), 1)[0]!);
  }
  return out;
}

// ---------- Erfolge ----------
export interface Totals extends Stats {
  matches: number;
  wins: number;
  losses: number;
  /** Matches gegen Menschen. */
  online: number;
  seconds: number;
}
export interface Achievement {
  id: string;
  name: [string, string];
  text: [string, string];
  /** Abzeichen-Symbol für Profil und Liste. */
  icon: string;
  shards: number;
  goal: number;
  value: (t: Totals, x: { level: number; rating: number; friends: number; maps: number; items: number; royaleWins: number; tournaments: number }) => number;
}
const A = (id: string, icon: string, nde: string, nen: string, tde: string, ten: string, shards: number, goal: number, value: Achievement['value']): Achievement => ({ id, icon, name: [nde, nen], text: [tde, ten], shards, goal, value });
export const ACHIEVEMENTS: Achievement[] = [
  A('first', 'spark', 'Wiedergeburt', 'Reborn', 'Beende dein erstes Match', 'Finish your first match', 50, 1, (t) => t.matches),
  A('win1', 'fist', 'Erstes Blut', 'First Blood', 'Gewinne ein Match', 'Win a match', 50, 1, (t) => t.wins),
  A('win25', 'fist', 'Seriensieger', 'Serial Winner', 'Gewinne 25 Matches', 'Win 25 matches', 200, 25, (t) => t.wins),
  A('win100', 'crown', 'Legende', 'Legend', 'Gewinne 100 Matches', 'Win 100 matches', 600, 100, (t) => t.wins),
  A('ko100', 'skull', 'Seelensammler', 'Soul Collector', '100 K.-o.', '100 knockouts', 250, 100, (t) => t.kills),
  A('parry50', 'shield', 'Spiegelgeist', 'Mirror Mind', 'Pariere 50 Angriffe', 'Parry 50 attacks', 250, 50, (t) => t.parries),
  A('combo8', 'chain', 'Kettenreaktion', 'Chain Reaction', 'Lande eine 8er-Combo', 'Land an 8-hit combo', 150, 8, (t) => t.maxCombo),
  A('combo15', 'chain', 'Kein Entkommen', 'No Escape', 'Lande eine 15er-Combo', 'Land a 15-hit combo', 400, 15, (t) => t.maxCombo),
  A('throw50', 'grip', 'Bodenkontakt', 'Ground Contact', '50 Würfe', '50 throws', 200, 50, (t) => t.throws),
  A('dmg25k', 'flame', 'Zerstörer', 'Destroyer', 'Verursache 25.000 Schaden', 'Deal 25,000 damage', 300, 25000, (t) => t.dealt),
  A('online10', 'globe', 'Unter Menschen', 'Among Humans', '10 Matches gegen Menschen', '10 matches against humans', 200, 10, (t) => t.online),
  A('royale', 'zone', 'Letzte Ebene', 'Last Plain', 'Gewinne ein Battle Royale', 'Win a battle royale', 400, 1, (_, x) => x.royaleWins),
  A('cup', 'cup', 'Turniersieger', 'Cup Winner', 'Gewinne ein Turnier', 'Win a tournament', 500, 1, (_, x) => x.tournaments),
  A('gold', 'medal', 'Goldrausch', 'Gold Rush', 'Erreiche Rang Gold', 'Reach gold rank', 300, 1200, (_, x) => x.rating),
  A('diamond', 'gem', 'Ungebrochen', 'Unbroken', 'Erreiche Rang Diamant', 'Reach diamond rank', 800, 1600, (_, x) => x.rating),
  A('level10', 'star', 'Aufsteiger', 'Climber', 'Erreiche Level 10', 'Reach level 10', 150, 10, (_, x) => x.level),
  A('level30', 'star', 'Veteran', 'Veteran', 'Erreiche Level 30', 'Reach level 30', 500, 30, (_, x) => x.level),
  A('friend3', 'link', 'Seelenverwandte', 'Kindred', 'Habe 3 Freunde', 'Have 3 friends', 100, 3, (_, x) => x.friends),
  A('map1', 'compass', 'Weltenbauer', 'World Builder', 'Veröffentliche eine eigene Map', 'Publish a map of your own', 150, 1, (_, x) => x.maps),
  A('items8', 'chest', 'Sammler', 'Collector', 'Besitze 8 gekaufte Gegenstände', 'Own 8 purchased items', 200, 8, (_, x) => x.items),
];
