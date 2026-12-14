// enemy-intent-ai.js — the heart of SUNFALL BANNER: every foe publicly plans
// its next blow (who it will hit, from which tile, for how much) and the
// player breaks that plan. Also holds the movement pathfinding both sides use.

import { BOARD_COLS, BOARD_ROWS, isInsideBoard, terrainAt } from "./maps-and-terrain.js";
import { effectiveRange, forecastStrike, manhattanDistance } from "./combat-rules.js";

const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function unitAt(units, x, y) {
  return units.find((unit) => unit.alive && unit.x === x && unit.y === y) || null;
}

// Dijkstra over terrain costs: every tile a unit can reach this activation,
// with the cheapest path to each. Occupied tiles block; allies can be passed
// through but not stopped on.
export function reachableTiles(unit, map, units) {
  const key = (x, y) => x + "," + y;
  const cost = new Map([[key(unit.x, unit.y), 0]]);
  const cameFrom = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift();
    if (current.cost > cost.get(key(current.x, current.y))) continue;
    for (const [dx, dy] of DIRECTIONS) {
      const nx = current.x + dx, ny = current.y + dy;
      if (!isInsideBoard(nx, ny)) continue;
      const terrain = terrainAt(map, nx, ny);
      if (!terrain || terrain.blocks) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const nextCost = current.cost + terrain.moveCost;
      if (nextCost > unit.move) continue;
      if (nextCost < (cost.get(key(nx, ny)) ?? Infinity)) {
        cost.set(key(nx, ny), nextCost);
        cameFrom.set(key(nx, ny), { x: current.x, y: current.y });
        queue.push({ x: nx, y: ny, cost: nextCost });
      }
    }
  }
  const tiles = [];
  for (const [tileKey, tileCost] of cost) {
    const [x, y] = tileKey.split(",").map(Number);
    if (x === unit.x && y === unit.y) continue;
    if (unitAt(units, x, y)) continue;
    const path = [];
    let step = { x, y };
    while (step && !(step.x === unit.x && step.y === unit.y)) {
      path.unshift(step);
      step = cameFrom.get(key(step.x, step.y));
    }
    tiles.push({ x, y, cost: tileCost, path });
  }
  return tiles;
}

// Every foe a unit could strike from where it stands (red-ring targets).
export function strikeTargetsFrom(unit, map, units, rangeOverride) {
  const reach = rangeOverride || effectiveRange(unit, map);
  return units.filter((other) =>
    other.alive && other.side !== unit.side &&
    manhattanDistance(unit, other) <= reach &&
    manhattanDistance(unit, other) >= 1);
}

// Choose the hero a foe most wants to hurt: a blow it can actually land this
// turn beats everything, then a kill, then damage; healers and archers look
// tastier than the bell warden. The declared plan is always executable.
export function chooseEnemyTarget(foe, heroes, map, units, standingSpots) {
  let best = null;
  for (const hero of heroes) {
    const forecast = forecastStrike(foe, hero, map, units, { noCounter: true });
    const squishyBonus = hero.id === "odo" || hero.id === "sella" ? 2 : 0;
    const canLandBlow = standingSpots.some((spot) => {
      const distance = Math.abs(spot.x - hero.x) + Math.abs(spot.y - hero.y);
      const terrain = terrainAt(map, spot.x, spot.y);
      const reach = foe.range + (foe.range > 1 && terrain ? terrain.rangeBonus : 0);
      return distance >= 1 && distance <= reach;
    });
    const distance = manhattanDistance(foe, hero);
    const value = (canLandBlow ? 60 : 0) + (forecast.kills ? 100 : 0) +
      forecast.damage + squishyBonus - distance * 0.4;
    if (!best || value > best.value) best = { hero, value, damage: forecast.damage };
  }
  return best;
}

// Plan one foe's telegraphed intent: walk toward its chosen hero, stop at the
// best striking tile it can reach, and declare the blow. If it cannot reach
// anyone it still declares who it is hunting and where it will advance to.
export function planEnemyIntent(foe, map, units, surgeBonus) {
  const heroes = units.filter((unit) => unit.alive && unit.side === "hero");
  if (!heroes.length || foe.stunned) {
    foe.intent = foe.stunned ? { stunned: true } : null;
    return foe.intent;
  }
  const reach = foe.range;
  const standingSpots = [{ x: foe.x, y: foe.y, path: [] }, ...reachableTiles(foe, map, units)];
  const choice = chooseEnemyTarget(foe, heroes, map, units, standingSpots);
  const target = choice.hero;
  let strikeSpot = null;
  let advanceSpot = null;
  for (const spot of standingSpots) {
    const distance = Math.abs(spot.x - target.x) + Math.abs(spot.y - target.y);
    const terrain = terrainAt(map, spot.x, spot.y);
    const spotReach = reach + (reach > 1 && terrain ? terrain.rangeBonus : 0);
    if (distance >= 1 && distance <= spotReach) {
      const cover = terrain ? terrain.defBonus : 0;
      if (!strikeSpot || cover > strikeSpot.cover) strikeSpot = { ...spot, cover };
    }
    if (!advanceSpot || distance < advanceSpot.distance) {
      advanceSpot = { ...spot, distance };
    }
  }
  const from = strikeSpot || advanceSpot;
  const ghost = { ...foe, x: from.x, y: from.y, atk: foe.atk + (surgeBonus || 0) };
  const forecast = forecastStrike(ghost, target, map, units, { noCounter: true });
  foe.intent = {
    targetUid: target.uid,
    targetName: target.name,
    moveTo: { x: from.x, y: from.y },
    path: from.path || [],
    canStrike: Boolean(strikeSpot),
    damage: forecast.damage,
    kills: forecast.kills,
    surge: Boolean(surgeBonus),
  };
  return foe.intent;
}

// Re-plan every living foe after anything changes, so the telegraphs on
// screen are always the truth the player is playing against.
export function refreshAllIntents(map, units, surgeBonus) {
  for (const foe of units) {
    if (foe.alive && foe.side === "foe") planEnemyIntent(foe, map, units, surgeBonus);
  }
}

export function intentSummary(foe) {
  if (!foe.intent) return "";
  if (foe.intent.stunned) return "💫 STUNNED — no plan!";
  if (foe.intent.canStrike) {
    return "⚠ " + foe.name + " → " + foe.intent.targetName + " for " + foe.intent.damage +
      (foe.intent.kills ? " ☠ LETHAL" : "") + (foe.intent.surge ? " (Storm Surge +2)" : "");
  }
  return "👁 " + foe.name + " hunts " + foe.intent.targetName + " (advancing)";
}

export { BOARD_COLS, BOARD_ROWS };
