// main.js — SUNFALL BANNER: wires the board, panels and input together.
// Click blue tiles to move, red-ringed foes to strike, read the dashed
// telegraphs, and break the Storm's plan across 3 maps to VEX, THE STORMKING.

import { skillDefinition } from "./heroes-and-enemies.js";
import { TILE_PIXELS, isInsideBoard, terrainAt } from "./maps-and-terrain.js";
import {
  forecastStrike, forecastText, healUnit, manhattanDistance, resolveStrike,
} from "./combat-rules.js";
import {
  intentSummary, reachableTiles, refreshAllIntents, strikeTargetsFrom, unitAt,
} from "./enemy-intent-ai.js";
import { renderBattlefield } from "./board-renderer.js";
import {
  BOON_CHOICES, activeUnit, advanceTurn, awardKill, beginActivation, checkMapEnd,
  createCampaignState, currentMap, finishMapScore, livingFoes, livingHeroes,
  setupMap, stormSurgeBonus,
} from "./turn-engine.js";
import {
  playBellSound, playBoonChime, playDefeatDirge, playFallSound, playHealSound,
  playMarchSound, playMissSound, playSelectSound, playStormNovaSound,
  playStrikeSound, playTeleportSound, playVictoryFanfare,
} from "./sound-effects.js";

// Deterministic seeded RNG so screenshots and playtests are reproducible.
function makeSeededRng(seed) {
  let value = seed >>> 0 || 1;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);
const shotMode = params.get("shot");
const autoMode = params.get("auto") === "1";
const state = createCampaignState(makeSeededRng(seed));

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const els = {
  hudMap: document.getElementById("hudMap"),
  hudRound: document.getElementById("hudRound"),
  hudScore: document.getElementById("hudScore"),
  turnOrder: document.getElementById("turnOrder"),
  objective: document.getElementById("objective"),
  unitName: document.getElementById("unitName"),
  unitRole: document.getElementById("unitRole"),
  hpFill: document.getElementById("hpFill"),
  hpText: document.getElementById("hpText"),
  statRow: document.getElementById("statRow"),
  skillButton: document.getElementById("skillButton"),
  undoButton: document.getElementById("undoButton"),
  waitButton: document.getElementById("waitButton"),
  forecast: document.getElementById("forecast"),
  log: document.getElementById("log"),
  tutorial: document.getElementById("tutorialOverlay"),
  boon: document.getElementById("boonOverlay"),
  boonTitle: document.getElementById("boonTitle"),
  boonChoices: document.getElementById("boonChoices"),
  end: document.getElementById("endOverlay"),
  endTitle: document.getElementById("endTitle"),
  endText: document.getElementById("endText"),
  endRoster: document.getElementById("endRoster"),
};

// Per-activation interaction state (not campaign state).
const play = {
  busy: false,
  moved: false,
  preMove: null,
  skillTargeting: false,
  hoverTile: null,
  cursor: null,
  inspectedUid: null,
  floaters: [],
  forecastHtml: "",
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, autoMode ? Math.min(ms, 70) : ms));

function announce(line) {
  state.logLines.unshift(line);
  state.logLines = state.logLines.slice(0, 4);
  els.log.innerHTML = state.logLines.map((entry) => "<div>" + entry + "</div>").join("");
}

function addFloater(unit, text, colour) {
  play.floaters.push({ x: unit.x, y: unit.y, text, colour, bornMs: performance.now() });
}

function activeHero() {
  const unit = activeUnit(state);
  return unit && unit.side === "hero" && state.phase === "hero" ? unit : null;
}

function currentMoveTiles() {
  const hero = activeHero();
  if (!hero || play.busy) return [];
  if (play.skillTargeting && hero.skill === "galeStep") return galeStepTiles(hero);
  if (play.skillTargeting && hero.skill === "dawnMend") return mendTargetTiles(hero);
  if (play.moved || play.skillTargeting) return [];
  return reachableTiles(hero, currentMap(state), state.units);
}

function galeStepTiles(hero) {
  const tiles = [];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 11; x++) {
    const distance = Math.abs(x - hero.x) + Math.abs(y - hero.y);
    const terrain = terrainAt(currentMap(state), x, y);
    if (distance >= 1 && distance <= 4 && terrain && !terrain.blocks &&
        !unitAt(state.units, x, y)) tiles.push({ x, y });
  }
  return tiles;
}

function mendTargetTiles(hero) {
  return livingHeroes(state)
    .filter((ally) => manhattanDistance(hero, ally) <= 3)
    .map((ally) => ({ x: ally.x, y: ally.y }));
}

function currentStrikeTargets() {
  const hero = activeHero();
  if (!hero || play.busy) return [];
  if (play.skillTargeting) {
    const skill = skillDefinition(hero.skill);
    if (skill.kind === "heal" || skill.kind === "teleport") return [];
    return strikeTargetsFrom(hero, currentMap(state), state.units, skill.range);
  }
  return strikeTargetsFrom(hero, currentMap(state), state.units);
}

// ---------- Panel rendering ----------

function renderPanels() {
  const map = currentMap(state);
  els.hudMap.textContent = (state.mapIndex + 1) + " / 3";
  els.hudRound.textContent = state.round;
  els.hudScore.textContent = state.score;
  els.objective.innerHTML = "<b>" + map.title + "</b> — " + map.objectiveHtml.replace(/^🎯 /, "");
  els.turnOrder.innerHTML = state.turnOrder.map((uid, index) => {
    const unit = state.units.find((candidate) => candidate.uid === uid);
    if (!unit || !unit.alive) return "";
    const classes = ["turnChip", unit.side === "foe" ? "foe" : "",
      index === state.turnIndex ? "now" : "", index < state.turnIndex ? "done" : ""].join(" ");
    return "<span class='" + classes + "'>" + unit.glyph + " " + unit.name + "</span>";
  }).join("");
  const inspected = state.units.find((unit) => unit.uid === play.inspectedUid && unit.alive);
  renderUnitCard(inspected || activeUnit(state));
  renderActionButtons();
  if (play.forecastHtml) els.forecast.innerHTML = play.forecastHtml;
}

function renderUnitCard(unit) {
  if (!unit) return;
  els.unitName.textContent = unit.glyph + " " + unit.fullName;
  els.unitRole.textContent = unit.role +
    (unit.side === "foe" && unit.intent ? " · " + intentSummary(unit) : "");
  const frac = Math.max(0, unit.hp / unit.maxHp) * 100;
  els.hpFill.style.width = frac + "%";
  els.hpFill.className = "hpfill" + (unit.side === "foe" ? " foe" : "");
  els.hpText.textContent = "HP " + unit.hp + " / " + unit.maxHp;
  const terrain = terrainAt(currentMap(state), unit.x, unit.y);
  els.statRow.innerHTML = [
    ["ATK", unit.atk], ["DEF", unit.def], ["MOVE", unit.move],
    ["RANGE", unit.range], ["SPEED", unit.speed],
    ["TILE", terrain ? terrain.name.split(" (")[0] : "—"],
  ].map(([label, value]) =>
    "<span class='stat'><span>" + label + "</span> " + value + "</span>").join("");
}

function renderActionButtons() {
  const hero = activeHero();
  const skill = hero ? skillDefinition(hero.skill) : null;
  if (hero && skill) {
    const ready = hero.cooldown <= 0;
    els.skillButton.innerHTML = skill.name + (ready ? "" : " ⏳" + hero.cooldown) +
      "<small>" + skill.blurb + "</small>";
    els.skillButton.disabled = play.busy || !ready;
    els.skillButton.style.outline = play.skillTargeting ? "4px solid #ffd23e" : "";
  } else {
    els.skillButton.innerHTML = "☀ Signature skill<small>ready on a hero's turn</small>";
    els.skillButton.disabled = true;
  }
  els.undoButton.disabled = !hero || play.busy || !play.moved;
  els.waitButton.disabled = !hero || play.busy;
}

function defaultForecast() {
  const hero = activeHero();
  const warnings = livingFoes(state)
    .filter((foe) => foe.intent && foe.intent.canStrike)
    .sort((a, b) => b.intent.damage - a.intent.damage);
  const warning = warnings.length
    ? "⚠ Biggest threat: <b>" + warnings[0].name + " → " + warnings[0].intent.targetName +
      " for " + warnings[0].intent.damage + "</b>" + (warnings[0].intent.kills ? " ☠ LETHAL!" : "") + ". "
    : "No foe can strike next turn — press the advantage! ";
  play.forecastHtml = hero
    ? "⚔ <b>" + hero.name + "</b> acts: move on blue, strike red-ringed foes, or use " +
      skillDefinition(hero.skill).name + ". " + warning
    : warning;
}

// ---------- Combat resolution shared by heroes and foes ----------

function reportStrike(attacker, target, result) {
  announce(result.reason);
  if (result.hit) {
    playStrikeSound();
    addFloater(target, "-" + result.damage, target.side === "hero" ? "#ff5a3c" : "#ffe14d");
    if (result.killed) {
      addFloater(target, "☠ FALLEN", "#fff");
      playFallSound();
      if (target.side === "foe") awardKill(state, target);
    }
    if (result.counter) {
      announce("↩ " + target.name + " counters " + attacker.name + " for " + result.counter.damage + ".");
      addFloater(attacker, "-" + result.counter.damage, "#ff9a7a");
      if (result.counter.killed) announce("☠ " + attacker.name + " FALLS to the counter!");
    }
  } else {
    playMissSound();
    addFloater(target, "MISS", "#b9f2ff");
  }
}

function refreshAfterAction() {
  refreshAllIntents(currentMap(state), state.units, stormSurgeBonus(state));
  renderPanels();
}

// ---------- Hero activation ----------

function startHeroActivation(hero) {
  state.phase = "hero";
  play.moved = false;
  play.preMove = null;
  play.skillTargeting = false;
  play.inspectedUid = hero.uid;
  play.cursor = { x: hero.x, y: hero.y };
  announce("⚔ " + hero.fullName + " acts — " + skillDefinition(hero.skill).name +
    (hero.cooldown > 0 ? " ready in " + hero.cooldown : " READY") + ".");
  defaultForecast();
  renderPanels();
  if (autoMode) setTimeout(() => autoPlayHero(hero), 60);
}

async function endHeroActivation() {
  play.skillTargeting = false;
  const ended = checkMapEnd(state);
  if (ended) return finishMap(ended);
  const next = advanceTurn(state, announce);
  if (next === "banner") return finishMap("won", "banner");
  refreshAfterAction();
  await runTurns();
}

async function heroMoveTo(hero, tile) {
  play.preMove = { x: hero.x, y: hero.y };
  hero.x = tile.x; hero.y = tile.y;
  play.moved = true;
  playMarchSound();
  const terrain = terrainAt(currentMap(state), tile.x, tile.y);
  announce("👣 " + hero.name + " moves to " + (terrain ? terrain.name : "the field") + ".");
  refreshAfterAction();
  defaultForecast();
  renderPanels();
}

async function heroStrike(hero, target) {
  play.busy = true;
  hero.backstabBonus = hero.backstabBonus || 0;
  const result = resolveStrike(hero, target, currentMap(state), state.units, state.rng);
  hero.backstabBonus = 0;
  reportStrike(hero, target, result);
  play.busy = false;
  refreshAfterAction();
  await sleep(420);
  await endHeroActivation();
}

async function heroUseSkill(hero, tile) {
  const skill = skillDefinition(hero.skill);
  const target = unitAt(state.units, tile.x, tile.y);
  play.skillTargeting = false;
  if (skill.kind === "teleport") {
    hero.x = tile.x; hero.y = tile.y;
    hero.backstabBonus = 5;
    hero.cooldown = skill.cooldown;
    play.moved = true;
    playTeleportSound();
    announce(skill.logLine + " Next strike +5 backstab!");
    refreshAfterAction();
    defaultForecast();
    renderPanels();
    return; // Gale Step does not end the activation — strike now!
  }
  play.busy = true;
  hero.cooldown = skill.cooldown;
  announce(skill.logLine);
  if (skill.kind === "heal") {
    const healed = healUnit(target, 13);
    playHealSound();
    addFloater(target, "+" + healed + " HP", "#3fe05a");
    announce("✚ " + target.name + " recovers " + healed + " HP (" + target.hp + "/" + target.maxHp + ").");
  } else if (skill.kind === "splash") {
    const result = resolveStrike(hero, target, currentMap(state), state.units, state.rng,
      { bonusDamage: 4, noCounter: true });
    reportStrike(hero, target, result);
    for (const neighbour of livingFoes(state)) {
      if (neighbour.uid !== target.uid && manhattanDistance(neighbour, target) === 1) {
        neighbour.hp = Math.max(0, neighbour.hp - 5);
        addFloater(neighbour, "-5 ☀", "#ffe14d");
        announce("☀ Solar splash scorches " + neighbour.name + " for 5.");
        if (neighbour.hp === 0) { neighbour.alive = false; awardKill(state, neighbour); }
      }
    }
  } else if (skill.kind === "stun") {
    const result = resolveStrike(hero, target, currentMap(state), state.units, state.rng,
      { bonusDamage: 2 });
    reportStrike(hero, target, result);
    if (result.hit && target.alive) {
      target.stunned = true;
      playBellSound();
      addFloater(target, "💫 STUNNED", "#b9f2ff");
      announce("💫 " + target.name + " is STUNNED — its telegraphed plan is cancelled!");
    }
  } else if (skill.kind === "pierce") {
    const result = resolveStrike(hero, target, currentMap(state), state.units, state.rng,
      { bonusDamage: 3, ignoreTerrain: true, noCounter: true });
    reportStrike(hero, target, result);
  }
  hero.backstabBonus = 0;
  play.busy = false;
  refreshAfterAction();
  await sleep(460);
  await endHeroActivation();
}

// ---------- Enemy activation: the telegraphed plan executes ----------

async function enemyActivation(foe) {
  state.phase = "enemy";
  play.inspectedUid = foe.uid;
  renderPanels();
  await sleep(520);
  const map = currentMap(state);
  // VEX's Storm Nova: every 3rd round, all heroes near the Stormking burn.
  if (foe.boss && state.round % 3 === 0) {
    playStormNovaSound();
    announce("⚡ VEX unleashes STORM NOVA — every hero within 2 tiles is struck!");
    addFloater(foe, "⚡ NOVA!", "#ffe14d");
    for (const hero of livingHeroes(state)) {
      if (manhattanDistance(foe, hero) <= 2) {
        const damage = Math.max(1, 10 - hero.def);
        hero.hp = Math.max(0, hero.hp - damage);
        addFloater(hero, "-" + damage + " ⚡", "#ff5a3c");
        announce("⚡ Storm Nova hits " + hero.name + " for " + damage + ".");
        if (hero.hp === 0) { hero.alive = false; announce("☠ " + hero.name + " FALLS to the storm!"); }
      }
    }
    refreshAfterAction();
    await sleep(560);
    return;
  }
  const intent = foe.intent;
  if (!intent || intent.stunned) return;
  if (intent.moveTo.x !== foe.x || intent.moveTo.y !== foe.y) {
    foe.x = intent.moveTo.x;
    foe.y = intent.moveTo.y;
    playMarchSound();
    refreshAfterAction();
    await sleep(380);
  }
  const target = state.units.find((unit) => unit.uid === intent.targetUid && unit.alive);
  if (target && manhattanDistance(foe, target) <= foe.range + 1 &&
      manhattanDistance(foe, target) >= 1 &&
      manhattanDistance(foe, target) <= (foe.range > 1 ? foe.range + 1 : foe.range)) {
    const surge = stormSurgeBonus(state);
    foe.atk += surge;
    const result = resolveStrike(foe, target, map, state.units, state.rng);
    foe.atk -= surge;
    announce("⚠ The plan lands: " + intentSummary(foe) + ".");
    reportStrike(foe, target, result);
  } else if (target) {
    announce("👁 " + foe.name + " advances on " + target.name + " — no blow lands this turn.");
  }
  refreshAfterAction();
  await sleep(480);
}

async function runTurns() {
  for (let guard = 0; guard < 200; guard++) {
    const ended = checkMapEnd(state);
    if (ended) return finishMap(ended);
    const unit = activeUnit(state);
    if (!unit || !unit.alive) {
      const next = advanceTurn(state, announce);
      if (next === "banner") return finishMap("won", "banner");
      continue;
    }
    const canAct = beginActivation(state, unit, announce);
    refreshAfterAction();
    if (!canAct) {
      const next = advanceTurn(state, announce);
      if (next === "banner") return finishMap("won", "banner");
      continue;
    }
    if (unit.side === "hero") {
      startHeroActivation(unit);
      return;
    }
    await enemyActivation(unit);
    const after = checkMapEnd(state);
    if (after) return finishMap(after);
    const next = advanceTurn(state, announce);
    if (next === "banner") return finishMap("won", "banner");
    refreshAfterAction();
  }
}

// ---------- Map endings, boons, campaign end ----------

function finishMap(result, how) {
  if (state.phase === "won" || state.phase === "lost") return;
  if (result === "lost") {
    state.phase = "lost";
    playDefeatDirge();
    els.endTitle.textContent = "🌩 THE BANNER FALLS…";
    els.endText.innerHTML = "The storm keeps " + currentMap(state).title +
      ". Score <b>" + state.score + "</b> · foes felled " + state.kills +
      ". Read the telegraphs, flank, stun — and try again!";
    els.endRoster.textContent = "MIRA · BRAM · SELLA · ODO · PIP — the dawn will return.";
    els.end.classList.add("show");
    if (autoMode) window.__autoResult = "lost map " + (state.mapIndex + 1) + " score " + state.score;
    return;
  }
  const bonus = finishMapScore(state);
  announce("🏆 " + currentMap(state).title + " CLEARED" +
    (how === "banner" ? " — the ⚑ banner is held!" : "!") +
    " Hero bonus +" + bonus.heroBonus + ", speed +" + bonus.speedBonus + ".");
  if (state.mapIndex >= 2) {
    state.phase = "won";
    playVictoryFanfare();
    els.endTitle.textContent = "🏆 THE BANNER FLIES AGAIN!";
    els.endText.innerHTML = "VEX, THE STORMKING is broken and dawn returns to the ford. " +
      "Final score <b>" + state.score + "</b> · foes felled " + state.kills +
      " · heroes standing " + livingHeroes(state).length + " / 5.";
    els.endRoster.textContent = "☀ MIRA · 🔔 BRAM · 🏹 SELLA · ✚ ODO · 🌀 PIP — breakers of the storm's plan.";
    els.end.classList.add("show");
    if (autoMode) window.__autoResult = "won campaign score " + state.score;
    renderPanels();
    return;
  }
  state.phase = "boon";
  playBoonChime();
  els.boonTitle.textContent = "☀ " + currentMap(state).title + " cleared!";
  els.boonChoices.innerHTML = "";
  for (const boon of BOON_CHOICES) {
    const button = document.createElement("button");
    button.innerHTML = boon.name + "<small>" + boon.blurb + "</small>";
    button.addEventListener("click", () => chooseBoon(boon));
    els.boonChoices.appendChild(button);
  }
  els.boon.classList.add("show");
  renderPanels();
  if (autoMode) setTimeout(() => chooseBoon(BOON_CHOICES[1]), 80);
}

async function chooseBoon(boon) {
  boon.apply(state);
  announce("🎁 Boon chosen: " + boon.name + " — " + boon.blurb + ".");
  els.boon.classList.remove("show");
  const map = setupMap(state, state.mapIndex + 1);
  announce("🗺 " + map.title + " — " + map.objectiveHtml.replace(/<[^>]+>/g, ""));
  refreshAfterAction();
  await runTurns();
}

// ---------- Input: mouse, hover forecasts, keyboard ----------

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / TILE_PIXELS);
  const y = Math.floor((event.clientY - rect.top) / TILE_PIXELS);
  return isInsideBoard(x, y) ? { x, y } : null;
}

async function handleTileChosen(tile) {
  const hero = activeHero();
  const occupant = unitAt(state.units, tile.x, tile.y);
  if (occupant) { play.inspectedUid = occupant.uid; renderPanels(); }
  if (!hero || play.busy) return;
  if (play.skillTargeting) {
    const skill = skillDefinition(hero.skill);
    if (skill.kind === "teleport" &&
        galeStepTiles(hero).some((t) => t.x === tile.x && t.y === tile.y)) {
      return heroUseSkill(hero, tile);
    }
    if (skill.kind === "heal" && occupant && occupant.side === "hero" &&
        manhattanDistance(hero, occupant) <= skill.range) {
      return heroUseSkill(hero, tile);
    }
    if (occupant && occupant.side === "foe" &&
        currentStrikeTargets().some((t) => t.uid === occupant.uid)) {
      return heroUseSkill(hero, tile);
    }
    play.skillTargeting = false;
    announce("Skill cancelled — " + hero.name + " still acts.");
    renderPanels();
    return;
  }
  if (occupant && occupant.side === "foe" &&
      currentStrikeTargets().some((t) => t.uid === occupant.uid)) {
    return heroStrike(hero, occupant);
  }
  if (!play.moved && !occupant &&
      currentMoveTiles().some((t) => t.x === tile.x && t.y === tile.y)) {
    return heroMoveTo(hero, tile);
  }
  if (occupant && occupant.side === "foe") {
    play.forecastHtml = "⚠ " + intentSummary(occupant) +
      " — move into range, flank it, stun it, or step away.";
    renderPanels();
  }
}

canvas.addEventListener("click", (event) => {
  const tile = tileFromEvent(event);
  if (tile) { playSelectSound(); handleTileChosen(tile); }
});

canvas.addEventListener("mousemove", (event) => {
  const tile = tileFromEvent(event);
  play.hoverTile = tile;
  if (!tile) return;
  const hero = activeHero();
  const occupant = unitAt(state.units, tile.x, tile.y);
  if (hero && occupant && occupant.side === "foe") {
    const skill = skillDefinition(hero.skill);
    const inSkillRange = play.skillTargeting &&
      manhattanDistance(hero, occupant) <= skill.range;
    const inStrikeRange = currentStrikeTargets().some((t) => t.uid === occupant.uid);
    if (inSkillRange || inStrikeRange) {
      const options = play.skillTargeting
        ? { bonusDamage: skill.kind === "splash" ? 4 : skill.kind === "pierce" ? 3 : 2,
            ignoreTerrain: skill.kind === "pierce" }
        : {};
      const forecast = forecastStrike(hero, occupant, currentMap(state), state.units, options);
      play.forecastHtml = "🎯 Forecast: " + forecastText(hero, occupant, forecast) +
        (play.skillTargeting ? " · " + skill.name : "") +
        "<br>⚠ Its plan: " + intentSummary(occupant);
      renderPanels();
      return;
    }
  }
  if (occupant && occupant.side === "foe") {
    play.forecastHtml = "⚠ " + intentSummary(occupant) +
      " · " + occupant.fullName + " HP " + occupant.hp + "/" + occupant.maxHp +
      " ATK " + occupant.atk + " DEF " + occupant.def + ".";
    renderPanels();
  } else if (hero && !play.busy) {
    defaultForecast();
    renderPanels();
  }
});

els.skillButton.addEventListener("click", () => {
  const hero = activeHero();
  if (!hero || hero.cooldown > 0 || play.busy) return;
  play.skillTargeting = !play.skillTargeting;
  playSelectSound();
  if (play.skillTargeting) {
    const skill = skillDefinition(hero.skill);
    play.forecastHtml = skill.name + ": " + skill.blurb +
      " — click a highlighted target (click again to cancel).";
  } else defaultForecast();
  renderPanels();
});
els.undoButton.addEventListener("click", () => {
  const hero = activeHero();
  if (!hero || !play.moved || !play.preMove || play.busy) return;
  hero.x = play.preMove.x; hero.y = play.preMove.y;
  play.moved = false; play.preMove = null;
  announce("↩ " + hero.name + " takes the move back.");
  refreshAfterAction();
  defaultForecast();
  renderPanels();
});
els.waitButton.addEventListener("click", async () => {
  const hero = activeHero();
  if (!hero || play.busy) return;
  announce("⏭ " + hero.name + " waits, watching the telegraphs.");
  await endHeroActivation();
});
document.getElementById("helpButton").addEventListener("click", () => {
  els.tutorial.classList.add("show");
});
document.getElementById("startButton").addEventListener("click", async () => {
  els.tutorial.classList.remove("show");
  playSelectSound();
  if (state.phase === "tutorial") {
    state.phase = "hero";
    await runTurns();
  }
});
document.getElementById("restartButton").addEventListener("click", () => location.reload());

window.addEventListener("keydown", (event) => {
  const hero = activeHero();
  if (!play.cursor) play.cursor = hero ? { x: hero.x, y: hero.y } : { x: 0, y: 0 };
  const moves = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1],
  };
  if (moves[event.key]) {
    const [dx, dy] = moves[event.key];
    play.cursor.x = Math.max(0, Math.min(10, play.cursor.x + dx));
    play.cursor.y = Math.max(0, Math.min(5, play.cursor.y + dy));
    event.preventDefault();
  } else if (event.key === "Enter") {
    handleTileChosen({ ...play.cursor });
  } else if (event.key === "1") {
    els.skillButton.click();
  } else if (event.key === " ") {
    event.preventDefault();
    els.waitButton.click();
  } else if (event.key === "Escape") {
    play.skillTargeting = false;
    renderPanels();
  }
});

// ---------- Autoplay (playtest floor: hero AI ignores telegraphs) ----------

async function autoPlayHero(hero) {
  if (play.busy || state.phase !== "hero") return;
  const map = currentMap(state);
  const foes = livingFoes(state);
  if (!foes.length) return;
  if (hero.skill === "dawnMend" && hero.cooldown <= 0) {
    const hurt = livingHeroes(state).filter((ally) => ally.hp <= ally.maxHp - 9)
      .sort((a, b) => a.hp - b.hp)[0];
    if (hurt && manhattanDistance(hero, hurt) <= 3) {
      play.skillTargeting = true;
      return heroUseSkill(hero, { x: hurt.x, y: hurt.y });
    }
  }
  let targets = strikeTargetsFrom(hero, map, state.units);
  if (!targets.length) {
    const tiles = reachableTiles(hero, map, state.units);
    let best = null;
    for (const tile of tiles) {
      const nearest = Math.min(...foes.map((foe) =>
        Math.abs(tile.x - foe.x) + Math.abs(tile.y - foe.y)));
      const canStrike = nearest <= hero.range;
      // Even the autoplay floor respects telegraphs a little: tiles a foe
      // has declared it will strike from are worth avoiding.
      const declaredDanger = foes.some((foe) => foe.intent && foe.intent.canStrike &&
        foe.intent.targetUid === hero.uid &&
        Math.abs(tile.x - foe.intent.moveTo.x) + Math.abs(tile.y - foe.intent.moveTo.y) <= foe.range);
      const terrain = terrainAt(map, tile.x, tile.y);
      const cover = terrain ? terrain.defBonus * 3 : 0;
      const value = (canStrike ? 100 : 0) - nearest + cover - (declaredDanger ? 25 : 0);
      if (!best || value > best.value) best = { tile, value };
    }
    if (best) {
      await heroMoveTo(hero, best.tile);
      targets = strikeTargetsFrom(hero, map, state.units);
    }
  }
  if (targets.length) {
    const weakest = targets.sort((a, b) => a.hp - b.hp)[0];
    if (hero.cooldown <= 0 && hero.skill !== "dawnMend" && hero.skill !== "galeStep") {
      play.skillTargeting = true;
      return heroUseSkill(hero, { x: weakest.x, y: weakest.y });
    }
    return heroStrike(hero, weakest);
  }
  announce("⏭ " + hero.name + " waits (autoplay).");
  await endHeroActivation();
}

// ---------- Screenshot staging (?shot=cover|banner|boss|victory) ----------
// Real game states, posed mid-battle so each screenshot shows the grid, move
// and strike ranges, the turn order, named units and telegraphed intents.

function stageShot(mapIndex, placements, round, activeHeroId, logLines, forecastTargetName) {
  setupMap(state, mapIndex);
  state.round = round;
  state.score = [0, 640, 1620][mapIndex];
  for (const [name, x, y, hp] of placements) {
    const unit = state.units.find((candidate) => candidate.name === name && candidate.alive &&
      !candidate.staged);
    if (!unit) continue;
    unit.x = x; unit.y = y;
    if (hp) unit.hp = hp;
    unit.staged = true;
  }
  // Rotate initiative so the chosen hero is acting now, earlier chips dimmed.
  const order = state.turnOrder;
  const heroUnit = state.units.find((unit) => unit.id === activeHeroId);
  const heroIndex = order.indexOf(heroUnit.uid);
  state.turnOrder = [...order.slice(heroIndex), ...order.slice(0, heroIndex)];
  state.turnIndex = 0;
  refreshAllIntents(currentMap(state), state.units, stormSurgeBonus(state));
  state.phase = "hero";
  play.moved = false;
  play.inspectedUid = heroUnit.uid;
  state.logLines = [];
  for (const line of [...logLines].reverse()) announce(line);
  const target = state.units.find((unit) => unit.name === forecastTargetName && unit.side === "foe");
  if (target) {
    const forecast = forecastStrike(heroUnit, target, currentMap(state), state.units);
    play.forecastHtml = "🎯 Forecast: " + forecastText(heroUnit, target, forecast) +
      "<br>⚠ Its plan: " + intentSummary(target);
  } else defaultForecast();
  renderPanels();
}

function stageNamedShot(name) {
  if (name === "cover") {
    stageShot(0, [
      ["MIRA", 7, 3, 22], ["BRAM", 6, 3, 30], ["SELLA", 4, 1, 21],
      ["ODO", 4, 2, 19], ["PIP", 8, 4, 16],
      ["RAIDER", 8, 3, 11], ["RAIDER", 8, 2, 18], ["ARCHER", 10, 2, 14],
      ["HEXER", 9, 0, 15], ["RAIDER", 9, 5, 18],
    ], 2, "mira", [
      "⚔ MIRA SUNBLADE acts — ☀ Solar Arc READY.",
      "👣 PIP SKYDANCER slipped across the ford behind the raiders!",
      "⚠ RAIDER → MIRA for 5 · ARCHER → PIP for 6 — break the plan!",
    ], "RAIDER");
  } else if (name === "banner") {
    stageShot(1, [
      ["MIRA", 7, 1, 19], ["BRAM", 7, 3, 28], ["SELLA", 2, 1, 17],
      ["ODO", 4, 2, 20], ["PIP", 5, 2, 14],
      ["BRUTE", 7, 2, 8], ["RAIDER", 8, 1, 13], ["ARCHER", 9, 2, 14],
      ["HEXER", 8, 0, 15], ["RAIDER", 8, 4, 18], ["ARCHER", 10, 4, 12],
    ], 3, "mira", [
      "⚑ PIP holds the STORM BANNER — survive the round to seize it!",
      "⚔ MIRA flanks the CINDER BRUTE with BRAM opposite: +3 — a kill!",
      "⚡ STORM SURGE round: foes +2 ATK — their telegraphs show it.",
    ], "BRUTE");
  } else if (name === "boss") {
    stageShot(2, [
      ["MIRA", 7, 2, 18], ["BRAM", 7, 3, 24], ["SELLA", 6, 0, 15],
      ["ODO", 4, 2, 18], ["PIP", 9, 2, 13],
      ["VEX", 8, 2, 21], ["BRUTE", 6, 4, 19], ["HEXER", 9, 0, 11],
      ["ARCHER", 10, 3, 14], ["RAIDER", 8, 4, 12], ["RAIDER", 10, 1, 16],
      ["HEXER", 10, 5, 15],
    ], 3, "mira", [
      "👑 VEX, THE STORMKING is flanked by MIRA and PIP — +3!",
      "⚡ STORM NOVA charges this round: clear 2 tiles from VEX!",
      "⚔ MIRA SUNBLADE acts — ☀ Solar Arc READY.",
    ], "VEX");
  } else if (name === "victory") {
    stageShot(2, [
      ["MIRA", 7, 2, 16], ["BRAM", 7, 3, 21], ["SELLA", 6, 1, 12],
      ["ODO", 4, 2, 15], ["PIP", 9, 2, 9],
      ["VEX", 8, 2, 1], ["BRUTE", 7, 4, 0], ["HEXER", 9, 0, 0],
      ["ARCHER", 10, 3, 0], ["RAIDER", 8, 4, 0], ["RAIDER", 7, 1, 0],
      ["HEXER", 10, 5, 0],
    ], 6, "mira", ["🏆 VEX FALLS — the storm breaks over Dawn Ford!"], null);
    const vex = state.units.find((unit) => unit.boss);
    vex.hp = 0; vex.alive = false;
    for (const foe of state.units.filter((unit) => unit.side === "foe")) foe.alive = false;
    state.kills = 17;
    state.score = 2140;
    state.phase = "hero";
    finishMap("won");
  }
}

// ---------- Boot + render loop ----------

function bootGame() {
  setupMap(state, 0);
  announce("🗺 Map 1 · DAWN FORD — rout the raiders. Every foe shows its next hit!");
  announce("☀ MIRA · 🔔 BRAM · 🏹 SELLA · ✚ ODO · 🌀 PIP take the field.");
  if (shotMode) {
    stageNamedShot(shotMode);
  } else if (autoMode) {
    state.phase = "hero";
    runTurns();
  } else {
    state.phase = "tutorial";
    els.tutorial.classList.add("show");
    defaultForecast();
    renderPanels();
  }
}

function renderFrame(timeMs) {
  const hero = activeHero();
  play.floaters = play.floaters.filter((floater) => timeMs - floater.bornMs < 1400);
  renderBattlefield(ctx, {
    map: currentMap(state),
    units: state.units,
    activeUid: hero ? hero.uid : (activeUnit(state) || {}).uid,
    hoverTile: play.hoverTile,
    moveTiles: currentMoveTiles(),
    moveColour: play.skillTargeting ? "rgba(160,60,255,.42)" : "rgba(20,120,255,.38)",
    strikeTargets: currentStrikeTargets(),
    floaters: play.floaters,
    cursor: shotMode ? null : play.cursor,
    timeMs,
  });
  requestAnimationFrame(renderFrame);
}

bootGame();
requestAnimationFrame(renderFrame);
