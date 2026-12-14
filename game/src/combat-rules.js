// combat-rules.js — how a blow lands: exact damage forecasts the player can trust,
// terrain defence, the +3 flank bonus for surrounding a foe, hit chances that
// explain every miss, and counterattacks that punish careless positioning.

import { terrainAt } from "./maps-and-terrain.js";

export function manhattanDistance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// A unit's striking reach: base range, +1 on a sunhill for ranged units.
export function effectiveRange(unit, map) {
  const terrain = terrainAt(map, unit.x, unit.y);
  const hillBonus = unit.range > 1 && terrain ? terrain.rangeBonus : 0;
  return unit.range + hillBonus;
}

export function defenceOf(unit, map, ignoreTerrain) {
  const terrain = terrainAt(map, unit.x, unit.y);
  return unit.def + (ignoreTerrain || !terrain ? 0 : terrain.defBonus);
}

// Flanking: an ally of the attacker standing on the opposite side of the
// target turns a hit into a +3 pincer — positioning that pays.
export function flankBonusFor(attacker, target, units) {
  const opposite = {
    x: target.x + (target.x - attacker.x),
    y: target.y + (target.y - attacker.y),
  };
  const allyThere = units.some((unit) =>
    unit.alive && unit.side === attacker.side && unit.uid !== attacker.uid &&
    unit.x === opposite.x && unit.y === opposite.y);
  return allyThere ? 3 : 0;
}

// Forest cover is the one place a shot can miss — and the forecast says so.
export function hitChanceAgainst(target, map) {
  const terrain = terrainAt(map, target.x, target.y);
  return terrain && terrain.key === "forest" ? 75 : 95;
}

// The full forecast shown before the player commits: damage, flank, hit
// chance, whether it kills, and what counterattack comes back.
export function forecastStrike(attacker, target, map, units, options = {}) {
  const bonus = options.bonusDamage || 0;
  const flank = flankBonusFor(attacker, target, units);
  const backstab = attacker.backstabBonus || 0;
  const defence = defenceOf(target, map, options.ignoreTerrain);
  const damage = Math.max(1, attacker.atk + bonus + flank + backstab - defence);
  const hitChance = options.alwaysHits ? 100 : hitChanceAgainst(target, map);
  const distance = manhattanDistance(attacker, target);
  const canCounter = target.alive && !options.noCounter &&
    distance <= effectiveRange(target, map);
  const counterDamage = canCounter
    ? Math.max(1, target.atk - defenceOf(attacker, map, false))
    : 0;
  return {
    damage, flank, backstab, defence, hitChance,
    kills: damage >= target.hp,
    counterDamage,
    counterKills: counterDamage >= attacker.hp,
  };
}

export function forecastText(attacker, target, forecast) {
  const parts = [
    "<b>" + attacker.name + "</b> → <b>" + target.name + "</b>: " +
    forecast.damage + " dmg · " + forecast.hitChance + "% hit",
  ];
  if (forecast.flank) parts.push("⚔ flank +" + forecast.flank);
  if (forecast.backstab) parts.push("🌀 backstab +" + forecast.backstab);
  if (forecast.kills) parts.push("<span class='good'>☠ KILL!</span>");
  if (forecast.counterDamage) {
    parts.push("counter " + forecast.counterDamage + (forecast.counterKills ? " ☠" : ""));
  }
  return parts.join(" · ");
}

// Apply one strike. Returns a report the UI turns into log lines, floating
// damage numbers and sound — including *why* a shot missed.
export function resolveStrike(attacker, target, map, units, rng, options = {}) {
  const forecast = forecastStrike(attacker, target, map, units, options);
  const roll = Math.floor(rng() * 100);
  if (roll >= forecast.hitChance) {
    return {
      hit: false, damage: 0, forecast,
      reason: target.name + " slips between the pines — " + forecast.hitChance + "% shot missed!",
    };
  }
  target.hp = Math.max(0, target.hp - forecast.damage);
  if (target.hp === 0) target.alive = false;
  let counter = null;
  if (target.alive && forecast.counterDamage > 0) {
    attacker.hp = Math.max(0, attacker.hp - forecast.counterDamage);
    if (attacker.hp === 0) attacker.alive = false;
    counter = { damage: forecast.counterDamage, killed: !attacker.alive };
  }
  return {
    hit: true, damage: forecast.damage, forecast, counter,
    killed: !target.alive,
    reason: attacker.name + " hits " + target.name + " for " + forecast.damage +
      (forecast.flank ? " (flank +" + forecast.flank + ")" : "") +
      (!target.alive ? " — " + target.name + " FALLS! ☠" : ""),
  };
}

export function healUnit(unit, amount) {
  const healed = Math.min(amount, unit.maxHp - unit.hp);
  unit.hp += healed;
  return healed;
}
