import { moveId } from './moves';

export type Accessory = 'none' | 'band' | 'horns' | 'halo' | 'crown' | 'scarf' | 'visor' | 'mohawk' | 'hood' | 'antenna';
export interface Skin {
  id: string;
  name: [de: string, en: string];
  /** Linienfarbe, Akzent/Glühen, Effektfarbe. */
  line: number;
  glow: number;
  fx: number;
  acc: Accessory;
  /** Preis in Shards, 0 = Standard. */
  price: number;
  rarity: 0 | 1 | 2 | 3;
}
export interface Character {
  id: string;
  name: string;
  role: [string, string];
  bio: [string, string];
  hp: number;
  speed: number;
  /** Schadensfaktor. */
  power: number;
  /** Teilt Rückstoß. */
  weight: number;
  jump: number;
  special: number;
  ult: number;
  specialCd: number;
  specialText: [string, string];
  ultText: [string, string];
  price: number;
  /** Ab diesem Level kostenlos. */
  level: number;
  skins: Skin[];
}

const sk = (id: string, de: string, en: string, line: number, glow: number, fx: number, acc: Accessory, price: number, rarity: 0 | 1 | 2 | 3): Skin =>
  ({ id, name: [de, en], line, glow, fx, acc, price, rarity });

export const CHARACTERS: Character[] = [
  {
    id: 'ash', name: 'ASH', role: ['Allrounder', 'All-rounder'],
    bio: ['Verbrannt, aber nicht vergangen. Ash kennt keine Schwäche und keinen Rückzug.', 'Burnt, but not gone. Ash has no weak spot and no reverse gear.'],
    hp: 200, speed: 1, power: 1, weight: 1, jump: 1, special: moveId('emberbolt'), ult: moveId('phoenix'), specialCd: 150,
    specialText: ['Glutgeschoss: gerades Projektil mit guter Reichweite.', 'Ember bolt: straight projectile with good reach.'],
    ultText: ['Phönixaufstieg: brennender Aufstieg mit vielen Treffern.', 'Phoenix rise: burning ascent that hits many times.'],
    price: 0, level: 1,
    skins: [
      sk('ash0', 'Glut', 'Ember', 0xf4efff, 0xa06bff, 0xff7a3c, 'band', 0, 0),
      sk('ash1', 'Kaltes Feuer', 'Cold Fire', 0xe8fbff, 0x3cc8ff, 0x56e0ff, 'scarf', 400, 1),
      sk('ash2', 'Kohle', 'Charcoal', 0x8f8a9c, 0xff4d2e, 0xff4d2e, 'mohawk', 900, 2),
      sk('ash3', 'Phönix', 'Phoenix', 0xffe9b8, 0xffb02e, 0xffd04a, 'crown', 2200, 3),
    ],
  },
  {
    id: 'grave', name: 'GRAVE', role: ['Brecher', 'Bruiser'],
    bio: ['Der Totengräber hat sich selbst ausgegraben. Langsam, aber jeder Schlag zählt.', 'The gravedigger dug himself out. Slow, but every hit counts.'],
    hp: 250, speed: 0.84, power: 1.18, weight: 1.3, jump: 0.94, special: moveId('gravequake'), ult: moveId('tombfall'), specialCd: 210,
    specialText: ['Grabesbeben: Schockwellen in beide Richtungen.', 'Gravequake: shock waves in both directions.'],
    ultText: ['Grabsturz: Sprung mit vernichtendem Einschlag.', 'Tombfall: a leap with a crushing impact.'],
    price: 0, level: 1,
    skins: [
      sk('grave0', 'Erde', 'Soil', 0xd9d2e4, 0x7d6bb0, 0xb59cff, 'hood', 0, 0),
      sk('grave1', 'Moos', 'Moss', 0xdff0d2, 0x5fbf5a, 0x8be06d, 'horns', 400, 1),
      sk('grave2', 'Obsidian', 'Obsidian', 0x6f6880, 0xb14dff, 0xd07bff, 'horns', 900, 2),
      sk('grave3', 'Grabkönig', 'Tomb King', 0xfff1c9, 0xe3a92b, 0xffcf5c, 'crown', 2200, 3),
    ],
  },
  {
    id: 'volt', name: 'VOLT', role: ['Tempo', 'Speed'],
    bio: ['Vom Blitz getroffen und einfach weitergerannt.', 'Struck by lightning and simply kept running.'],
    hp: 175, speed: 1.2, power: 0.92, weight: 0.9, jump: 1.05, special: moveId('boltdash'), ult: moveId('thunderstorm'), specialCd: 130,
    specialText: ['Blitzsprint: rast durch Gegner hindurch.', 'Bolt dash: rushes straight through opponents.'],
    ultText: ['Gewitterfront: fünf Blitze schlagen nacheinander vor dir ein.', 'Thunderstorm: five bolts strike in front of you.'],
    price: 0, level: 1,
    skins: [
      sk('volt0', 'Strom', 'Current', 0xfafcff, 0x6b8cff, 0xaec2ff, 'antenna', 0, 0),
      sk('volt1', 'Neon', 'Neon', 0xf2ffe0, 0xa6ff3c, 0xc8ff7a, 'visor', 400, 1),
      sk('volt2', 'Ultraviolett', 'Ultraviolet', 0xffe4ff, 0xe04dff, 0xf08cff, 'mohawk', 900, 2),
      sk('volt3', 'Kugelblitz', 'Ball Lightning', 0xfffbe0, 0xffe14a, 0xfff08a, 'halo', 2200, 3),
    ],
  },
  {
    id: 'vanta', name: 'VANTA', role: ['Assassine', 'Assassin'],
    bio: ['Schwärzer als die Nacht, die sie verschluckt hat.', 'Blacker than the night that swallowed her.'],
    hp: 170, speed: 1.12, power: 1.04, weight: 0.88, jump: 1.04, special: moveId('shadowstep'), ult: moveId('thousandcuts'), specialCd: 190,
    specialText: ['Schattenschritt: erscheint hinter dem nächsten Gegner.', 'Shadow step: appears behind the nearest opponent.'],
    ultText: ['Tausend Schnitte: Klingenwirbel nach einem Teleport.', 'Thousand cuts: a whirl of blades after a teleport.'],
    price: 800, level: 8,
    skins: [
      sk('vanta0', 'Schatten', 'Shadow', 0xb9a6e6, 0x6a2cff, 0x8c5bff, 'hood', 0, 0),
      sk('vanta1', 'Blutmond', 'Blood Moon', 0xffd6dc, 0xff2e56, 0xff5c7c, 'scarf', 400, 1),
      sk('vanta2', 'Frost', 'Frost', 0xe4f8ff, 0x7fdcff, 0xb5ecff, 'horns', 900, 2),
      sk('vanta3', 'Sternenlos', 'Starless', 0x5b5170, 0xd9c8ff, 0xffffff, 'halo', 2200, 3),
    ],
  },
  {
    id: 'mire', name: 'MIRE', role: ['Kontrolle', 'Control'],
    bio: ['Aus dem Moor zurückgekehrt. Das Moor kam mit.', 'Came back from the bog. The bog came along.'],
    hp: 205, speed: 0.94, power: 0.98, weight: 1.08, jump: 0.98, special: moveId('mirepool'), ult: moveId('plague'), specialCd: 230,
    specialText: ['Sumpfloch: verlangsamt und verletzt alle, die darin stehen.', 'Mire pool: slows and hurts anyone standing in it.'],
    ultText: ['Seuchennebel: heilt dich und vergiftet die Umgebung.', 'Plague fog: heals you and poisons the area.'],
    price: 800, level: 12,
    skins: [
      sk('mire0', 'Moor', 'Bog', 0xe6f5e4, 0x4fc48a, 0x6fe0a4, 'antenna', 0, 0),
      sk('mire1', 'Gift', 'Toxin', 0xf2ffd0, 0xb8e022, 0xd2f25a, 'mohawk', 400, 1),
      sk('mire2', 'Koralle', 'Coral', 0xffe5de, 0xff7d66, 0xffa08f, 'horns', 900, 2),
      sk('mire3', 'Tiefsee', 'Deep Sea', 0xd2f6ff, 0x1fa8c9, 0x4fe6ff, 'crown', 2200, 3),
    ],
  },
  {
    id: 'halo', name: 'HALO', role: ['Konter', 'Counter'],
    bio: ['Zu stur für den Himmel. Wirft alles zurück, was kommt.', 'Too stubborn for heaven. Sends everything right back.'],
    hp: 215, speed: 0.96, power: 1, weight: 1.12, jump: 1, special: moveId('aegis'), ult: moveId('judgement'), specialCd: 180,
    specialText: ['Aegis: Schildstoß, der Projektile zurückwirft.', 'Aegis: shield burst that reflects projectiles.'],
    ultText: ['Urteil: Lichtstrahl quer über die Arena.', 'Judgement: a beam of light across the arena.'],
    price: 1200, level: 16,
    skins: [
      sk('halo0', 'Licht', 'Light', 0xffffff, 0xd8c6ff, 0xf3eaff, 'halo', 0, 0),
      sk('halo1', 'Morgenrot', 'Dawn', 0xffeee6, 0xff9d7a, 0xffc0a6, 'halo', 400, 1),
      sk('halo2', 'Gefallen', 'Fallen', 0x8c8499, 0xff3c5a, 0xff6a80, 'horns', 900, 2),
      sk('halo3', 'Seraph', 'Seraph', 0xfff7d9, 0xffd35c, 0xffe79a, 'crown', 2200, 3),
    ],
  },
  {
    id: 'rook', name: 'ROOK', role: ['Sprengmeister', 'Demolition'],
    bio: ['Starb bei einer Explosion. Fand es großartig.', 'Died in an explosion. Loved it.'],
    hp: 195, speed: 0.98, power: 1.02, weight: 1.05, jump: 1, special: moveId('frag'), ult: moveId('barrage'), specialCd: 170,
    specialText: ['Splitterladung: abprallende Granate mit Flächenschaden.', 'Frag charge: bouncing grenade with splash damage.'],
    ultText: ['Sperrfeuer: fünf Raketen im Bogen.', 'Barrage: five arcing rockets.'],
    price: 1200, level: 20,
    skins: [
      sk('rook0', 'Warnung', 'Warning', 0xfff4e0, 0xff9d2e, 0xffb85c, 'visor', 0, 0),
      sk('rook1', 'Marine', 'Navy', 0xdfe8ff, 0x4a78ff, 0x7c9dff, 'band', 400, 1),
      sk('rook2', 'Pink Noise', 'Pink Noise', 0xffe2f3, 0xff4db2, 0xff86cc, 'mohawk', 900, 2),
      sk('rook3', 'Ground Zero', 'Ground Zero', 0xf7ffea, 0xe8ff5a, 0xf4ff9c, 'crown', 2200, 3),
    ],
  },
  {
    id: 'echo', name: 'ECHO', role: ['Distanz', 'Ranged'],
    bio: ['Alles, was sie wirft, kommt zurück. Sie selbst auch.', 'Everything she throws comes back. So does she.'],
    hp: 185, speed: 1.05, power: 0.97, weight: 0.94, jump: 1.06, special: moveId('ringblade'), ult: moveId('singularity'), specialCd: 150,
    specialText: ['Echoring: Klinge, die zurückkehrt und zweimal trifft.', 'Echo ring: a blade that returns and hits twice.'],
    ultText: ['Singularität: zieht alle Gegner an und explodiert.', 'Singularity: pulls in every opponent, then bursts.'],
    price: 1600, level: 25,
    skins: [
      sk('echo0', 'Resonanz', 'Resonance', 0xf0eaff, 0xb04dff, 0xc98aff, 'scarf', 0, 0),
      sk('echo1', 'Türkis', 'Teal', 0xe0fffa, 0x2ee0c0, 0x7af2dc, 'visor', 400, 1),
      sk('echo2', 'Rauschen', 'Static', 0xc4c4cc, 0xffffff, 0xffffff, 'antenna', 900, 2),
      sk('echo3', 'Ereignishorizont', 'Event Horizon', 0xffe8d4, 0xff6a2e, 0xffa36b, 'halo', 2200, 3),
    ],
  },
];
export const CHAR_BY_ID: Record<string, number> = Object.fromEntries(CHARACTERS.map((c, i) => [c.id, i]));
/** Kosmetik-Artikel aller Figuren, nach id. */
export const SKINS: Record<string, { ch: number; idx: number; skin: Skin }> = {};
CHARACTERS.forEach((c, ch) => c.skins.forEach((skin, idx) => (SKINS[skin.id] = { ch, idx, skin })));
