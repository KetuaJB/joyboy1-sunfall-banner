// heroes-and-enemies.js — the named cast of SUNFALL BANNER: five heroes with a
// signature skill each, and the Storm King's forces they must out-plan.
// Every number the combat rules and the enemy intent AI use starts here.

export const HERO_ROSTER = [
  {
    id: "mira", name: "MIRA", fullName: "MIRA SUNBLADE", role: "Sun Knight of the Dawn Ford",
    glyph: "☀", weapon: "sword", coat: "#0d7a8c", trim: "#ffd23e",
    maxHp: 29, atk: 9, def: 3, move: 4, range: 1, speed: 7,
    skill: "solarArc",
  },
  {
    id: "bram", name: "BRAM", fullName: "BRAM BULWARK", role: "Bell Warden — his toll stops armies",
    glyph: "🔔", weapon: "shield", coat: "#2749a8", trim: "#cfd8ff",
    maxHp: 34, atk: 7, def: 5, move: 3, range: 1, speed: 4,
    skill: "bellRinger",
  },
  {
    id: "sella", name: "SELLA", fullName: "SELLA THORNBOW", role: "Thornbow archer of the pinewood",
    glyph: "🏹", weapon: "bow", coat: "#1e7a34", trim: "#ffe08a",
    maxHp: 21, atk: 8, def: 2, move: 4, range: 3, speed: 8,
    skill: "piercingVolley",
  },
  {
    id: "odo", name: "ODO", fullName: "ODO LANTERN", role: "Lantern healer — dawn follows him",
    glyph: "✚", weapon: "lantern", coat: "#b8860b", trim: "#fff3cf",
    maxHp: 22, atk: 6, def: 2, move: 4, range: 2, speed: 6,
    skill: "dawnMend",
  },
  {
    id: "pip", name: "PIP", fullName: "PIP SKYDANCER", role: "Skydancer — never where the blow lands",
    glyph: "🌀", weapon: "daggers", coat: "#7a3fd1", trim: "#ffd7f2",
    maxHp: 20, atk: 8, def: 1, move: 5, range: 1, speed: 10,
    skill: "galeStep",
  },
];

// Signature skills: one button per hero, each built to break a telegraphed plan
// in a different way — splash, stun-cancel, armour-pierce, heal, teleport.
export const SIGNATURE_SKILLS = {
  solarArc: {
    name: "☀ Solar Arc", range: 2, cooldown: 3, kind: "splash",
    blurb: "range 2 · hits target + neighbours, +4 dmg",
    logLine: "☀ MIRA's Solar Arc bursts in a ring of dawnlight!",
  },
  bellRinger: {
    name: "🔔 Bell Ringer", range: 1, cooldown: 3, kind: "stun",
    blurb: "range 1 · +2 dmg and STUN — cancels its plan",
    logLine: "🔔 BRAM tolls the great bell — the foe's plan shatters!",
  },
  piercingVolley: {
    name: "🏹 Piercing Volley", range: 4, cooldown: 3, kind: "pierce",
    blurb: "range 4 · ignores terrain DEF, +3 dmg",
    logLine: "🏹 SELLA's thorn arrow threads every gap in the armour!",
  },
  dawnMend: {
    name: "✚ Dawn Mend", range: 3, cooldown: 2, kind: "heal",
    blurb: "range 3 · heal an ally for 13 HP",
    logLine: "✚ ODO lifts his lantern and dawn knits the wound shut.",
  },
  galeStep: {
    name: "🌀 Gale Step", range: 4, cooldown: 3, kind: "teleport",
    blurb: "teleport 4 tiles · next strike +5 backstab",
    logLine: "🌀 PIP rides the gale — gone, then behind them!",
  },
};

export const ENEMY_KINDS = {
  raider: {
    name: "RAIDER", fullName: "STORM RAIDER", role: "Storm raider — axe first, questions never",
    glyph: "🪓", weapon: "axe", coat: "#b3231b", trim: "#ffb287",
    maxHp: 18, atk: 8, def: 2, move: 4, range: 1, speed: 6, score: 100,
  },
  archer: {
    name: "ARCHER", fullName: "GALE ARCHER", role: "Gale archer — shoots over the river",
    glyph: "🎯", weapon: "bow", coat: "#8c2d6e", trim: "#ffd7f2",
    maxHp: 14, atk: 7, def: 1, move: 3, range: 3, speed: 7, score: 120,
  },
  brute: {
    name: "BRUTE", fullName: "CINDER BRUTE", role: "Cinder brute — a wall that hits back",
    glyph: "🔥", weapon: "maul", coat: "#6e2b12", trim: "#ffcf7a",
    maxHp: 30, atk: 9, def: 4, move: 3, range: 1, speed: 3, score: 180,
  },
  hexer: {
    name: "HEXER", fullName: "STORM HEXER", role: "Storm hexer — her curse eats armour",
    glyph: "⚡", weapon: "staff", coat: "#3c1470", trim: "#b9f2ff",
    maxHp: 15, atk: 8, def: 1, move: 3, range: 2, speed: 8, score: 150,
  },
  vex: {
    name: "VEX", fullName: "VEX, THE STORMKING", role: "THE STORMKING — every 3rd round: STORM NOVA",
    glyph: "👑", weapon: "stormblade", coat: "#1c1c3a", trim: "#ffe14d",
    maxHp: 48, atk: 12, def: 4, move: 3, range: 2, speed: 5, score: 1000, boss: true,
  },
};

export function heroDefinition(heroId) {
  return HERO_ROSTER.find((hero) => hero.id === heroId);
}

export function enemyDefinition(kind) {
  return ENEMY_KINDS[kind];
}

export function skillDefinition(skillId) {
  return SIGNATURE_SKILLS[skillId];
}

// Build a fresh battlefield unit from a roster definition. Bonuses from boons
// (extra attack / movement / health) are folded in by the turn engine.
export function spawnUnit(definition, side, x, y, serial) {
  return {
    uid: side + "-" + (definition.id || definition.name.toLowerCase()) + "-" + serial,
    id: definition.id || definition.name.toLowerCase(),
    name: definition.name,
    fullName: definition.fullName,
    role: definition.role,
    glyph: definition.glyph,
    weapon: definition.weapon,
    coat: definition.coat,
    trim: definition.trim,
    side, x, y,
    hp: definition.maxHp,
    maxHp: definition.maxHp,
    atk: definition.atk,
    def: definition.def,
    move: definition.move,
    range: definition.range,
    speed: definition.speed,
    skill: definition.skill || null,
    score: definition.score || 0,
    boss: Boolean(definition.boss),
    cooldown: 0,
    stunned: false,
    backstabBonus: 0,
    intent: null,
    alive: true,
  };
}
