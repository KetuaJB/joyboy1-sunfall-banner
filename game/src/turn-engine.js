// turn-engine.js — campaign state and the initiative machine: who acts next,
// when a round ends (Storm Surge, banner held, shrine healing), how each map
// is won or lost, and the boons offered between maps.

import { HERO_ROSTER, enemyDefinition, heroDefinition, spawnUnit } from "./heroes-and-enemies.js";
import { CAMPAIGN_MAPS, bannerTile, terrainAt } from "./maps-and-terrain.js";
import { refreshAllIntents } from "./enemy-intent-ai.js";
import { healUnit } from "./combat-rules.js";

export const BOON_CHOICES = [
  {
    id: "sunFeast", name: "🍞 Sun Feast", blurb: "All heroes +6 max HP and fully healed",
    apply(state) {
      for (const hero of livingHeroes(state)) { hero.maxHp += 6; hero.hp = hero.maxHp; }
      state.boons.maxHp += 6;
    },
  },
  {
    id: "warDrums", name: "🥁 War Drums", blurb: "All heroes +2 ATK for the rest of the campaign",
    apply(state) {
      for (const hero of livingHeroes(state)) hero.atk += 2;
      state.boons.atk += 2;
    },
  },
  {
    id: "swiftBoots", name: "👢 Swift Boots", blurb: "All heroes +1 MOVE — outrun every telegraph",
    apply(state) {
      for (const hero of livingHeroes(state)) hero.move += 1;
      state.boons.move += 1;
    },
  },
];

export function createCampaignState(rng) {
  return {
    rng,
    mapIndex: 0,
    round: 1,
    score: 0,
    kills: 0,
    units: [],
    turnOrder: [],
    turnIndex: 0,
    phase: "tutorial", // tutorial | hero | enemy | boon | won | lost
    boons: { atk: 0, move: 0, maxHp: 0 },
    heroHpCarry: {}, // hero id -> hp carried between maps (healed a little)
    logLines: [],
  };
}

export function currentMap(state) {
  return CAMPAIGN_MAPS[state.mapIndex];
}

export function livingHeroes(state) {
  return state.units.filter((unit) => unit.alive && unit.side === "hero");
}

export function livingFoes(state) {
  return state.units.filter((unit) => unit.alive && unit.side === "foe");
}

export function activeUnit(state) {
  const uid = state.turnOrder[state.turnIndex];
  return state.units.find((unit) => unit.uid === uid) || null;
}

// Storm Surge: every 3rd round the storm lends foes +2 ATK — declared in the
// telegraphs, so the player sees the bigger numbers coming and can break them.
export function stormSurgeBonus(state) {
  return state.round % 3 === 0 ? 2 : 0;
}

export function setupMap(state, mapIndex) {
  state.mapIndex = mapIndex;
  state.round = 1;
  const map = currentMap(state);
  state.units = [];
  for (const heroDef of HERO_ROSTER) {
    const [x, y] = map.heroStarts[heroDef.id];
    const hero = spawnUnit(heroDefinition(heroDef.id), "hero", x, y, 1);
    hero.atk += state.boons.atk;
    hero.move += state.boons.move;
    hero.maxHp += state.boons.maxHp;
    const carried = state.heroHpCarry[heroDef.id];
    hero.hp = carried === undefined
      ? hero.maxHp
      : Math.min(hero.maxHp, Math.max(12, carried + 12));
    state.units.push(hero);
  }
  map.foes.forEach(([kind, x, y], index) => {
    state.units.push(spawnUnit(enemyDefinition(kind), "foe", x, y, index + 1));
  });
  beginRound(state);
  return map;
}

// Initiative: fastest first, heroes win ties — the strip on screen is this list.
export function buildTurnOrder(state) {
  return state.units
    .filter((unit) => unit.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === "hero" ? -1 : 1) || a.name.localeCompare(b.name))
    .map((unit) => unit.uid);
}

export function beginRound(state) {
  state.turnOrder = buildTurnOrder(state);
  state.turnIndex = 0;
  for (const unit of state.units) {
    if (unit.cooldown > 0) unit.cooldown -= 1;
  }
  refreshAllIntents(currentMap(state), state.units, stormSurgeBonus(state));
}

// Start-of-activation upkeep: shrine healing, stun skipping, backstab expiry.
export function beginActivation(state, unit, announce) {
  const terrain = terrainAt(currentMap(state), unit.x, unit.y);
  if (terrain && terrain.key === "shrine" && unit.hp < unit.maxHp) {
    const healed = healUnit(unit, 5);
    if (healed > 0) announce("✚ " + unit.name + " rests at the dawn shrine (+" + healed + " HP).");
  }
  if (unit.stunned) {
    unit.stunned = false;
    announce("💫 " + unit.name + " is stunned and loses the turn — plan broken!");
    return false;
  }
  return true;
}

// Advance to the next living unit; wrapping past the end closes the round
// (banner check, Storm Surge warning) and opens the next one.
export function advanceTurn(state, announce) {
  for (let guard = 0; guard < 64; guard++) {
    state.turnIndex += 1;
    if (state.turnIndex >= state.turnOrder.length) {
      const bannerHeld = checkBannerHeld(state);
      if (bannerHeld) return "banner";
      state.round += 1;
      announce("— Round " + state.round + " —" +
        (stormSurgeBonus(state) ? " ⚡ STORM SURGE: foes +2 ATK this round!" : ""));
      beginRound(state);
    }
    const unit = activeUnit(state);
    if (unit && unit.alive) return unit;
  }
  return null;
}

export function checkBannerHeld(state) {
  const map = currentMap(state);
  if (map.winCondition !== "banner") return false;
  const tile = bannerTile(map);
  return livingHeroes(state).some((hero) => hero.x === tile.x && hero.y === tile.y);
}

// Returns "won" / "lost" / null for the current map.
export function checkMapEnd(state) {
  if (livingHeroes(state).length === 0) return "lost";
  const map = currentMap(state);
  if (map.winCondition === "boss") {
    const vex = state.units.find((unit) => unit.boss);
    if (vex && !vex.alive) return "won";
  } else if (livingFoes(state).length === 0) {
    return "won";
  }
  return null;
}

export function awardKill(state, foe) {
  state.kills += 1;
  state.score += foe.score;
}

export function finishMapScore(state) {
  const heroBonus = livingHeroes(state).reduce((sum, hero) => sum + hero.hp * 2, 0);
  const speedBonus = Math.max(0, 400 - state.round * 40);
  state.score += heroBonus + speedBonus;
  for (const hero of state.units.filter((unit) => unit.side === "hero")) {
    state.heroHpCarry[hero.id] = hero.alive ? hero.hp : 8;
  }
  return { heroBonus, speedBonus };
}
