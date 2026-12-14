// board-renderer.js — draws the whole battle on one bright canvas: terrain
// with readable icons, blue move tiles, red strike rings, dashed intent
// arrows with damage bubbles, and big named units whose silhouettes differ
// by class (sword, shield, bow, lantern, daggers, axe, maul, staff, crown).

import { BOARD_COLS, BOARD_ROWS, TILE_PIXELS, terrainAt } from "./maps-and-terrain.js";

const T = TILE_PIXELS;

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawTerrainTiles(ctx, map, timeMs) {
  for (let y = 0; y < BOARD_ROWS; y++) {
    for (let x = 0; x < BOARD_COLS; x++) {
      const terrain = terrainAt(map, x, y);
      ctx.fillStyle = (x + y) % 2 === 0 ? terrain.fill : terrain.fillAlt;
      ctx.fillRect(x * T, y * T, T, T);
      ctx.strokeStyle = "rgba(90,60,10,.25)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x * T + .5, y * T + .5, T - 1, T - 1);
      drawTerrainIcon(ctx, terrain.key, x * T, y * T, timeMs);
    }
  }
}

function drawTerrainIcon(ctx, key, px, py, timeMs) {
  const cx = px + T / 2, cy = py + T / 2;
  if (key === "forest") {
    ctx.fillStyle = "#14532d";
    for (const [ox, oy, s] of [[-14, 8, 15], [12, 10, 17], [0, -6, 19]]) {
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - s);
      ctx.lineTo(cx + ox - s * .62, cy + oy + s * .7);
      ctx.lineTo(cx + ox + s * .62, cy + oy + s * .7);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#6e4416";
    ctx.fillRect(cx - 3, cy + 8, 6, 9);
  } else if (key === "hill") {
    ctx.fillStyle = "#c98a2e";
    ctx.beginPath();
    ctx.moveTo(px + 6, py + T - 8);
    ctx.lineTo(cx, py + 12);
    ctx.lineTo(px + T - 6, py + T - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath();
    ctx.moveTo(cx - 8, py + 24); ctx.lineTo(cx, py + 12); ctx.lineTo(cx + 8, py + 24);
    ctx.closePath(); ctx.fill();
  } else if (key === "river") {
    ctx.strokeStyle = "rgba(255,255,255,.85)";
    ctx.lineWidth = 3; ctx.lineCap = "round";
    for (let row = 0; row < 3; row++) {
      const wy = py + 14 + row * 17 + Math.sin(timeMs / 600 + row) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 7, wy);
      ctx.quadraticCurveTo(px + 20, wy - 6, px + 32, wy);
      ctx.quadraticCurveTo(px + 44, wy + 6, px + T - 7, wy);
      ctx.stroke();
    }
  } else if (key === "crag") {
    ctx.fillStyle = "#7d6f5a";
    ctx.beginPath();
    ctx.moveTo(px + 8, py + T - 6); ctx.lineTo(px + 22, py + 14);
    ctx.lineTo(px + 36, py + 30); ctx.lineTo(px + 46, py + 10);
    ctx.lineTo(px + T - 6, py + T - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e8e0d0";
    ctx.beginPath();
    ctx.moveTo(px + 41, py + 20); ctx.lineTo(px + 46, py + 10); ctx.lineTo(px + 51, py + 20);
    ctx.closePath(); ctx.fill();
  } else if (key === "shrine") {
    ctx.fillStyle = "#fffdf2";
    ctx.strokeStyle = "#d98a1f"; ctx.lineWidth = 3;
    roundedRect(ctx, cx - 13, cy - 20, 26, 40, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e07b12";
    ctx.fillRect(cx - 3.5, cy - 14, 7, 26);
    ctx.fillRect(cx - 10, cy - 6, 20, 7);
  } else if (key === "banner") {
    const wave = Math.sin(timeMs / 300) * 3;
    ctx.strokeStyle = "#5e3808"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - 8, py + 6); ctx.lineTo(cx - 8, py + T - 5); ctx.stroke();
    ctx.fillStyle = "#c22e0e";
    ctx.beginPath();
    ctx.moveTo(cx - 8, py + 7);
    ctx.lineTo(cx + 22, py + 13 + wave);
    ctx.lineTo(cx - 8, py + 27);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd23e";
    ctx.font = "bold 15px Georgia";
    ctx.textAlign = "center";
    ctx.fillText("☀", cx + 3, py + 21 + wave / 2);
  }
}

// Blue move tiles with a centre dot — readable without hiding the terrain.
export function drawMoveTiles(ctx, tiles, colour) {
  for (const tile of tiles) {
    ctx.fillStyle = colour || "rgba(20,120,255,.38)";
    roundedRect(ctx, tile.x * T + 3, tile.y * T + 3, T - 6, T - 6, 9);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.9)";
    ctx.beginPath();
    ctx.arc(tile.x * T + T / 2, tile.y * T + T / 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Red rings on every foe the active hero can strike right now.
export function drawStrikeRings(ctx, targets, timeMs) {
  const pulse = 3 + Math.sin(timeMs / 180) * 1.4;
  for (const target of targets) {
    ctx.strokeStyle = "#ff2a1a";
    ctx.lineWidth = 4.5;
    roundedRect(ctx, target.x * T + pulse, target.y * T + pulse, T - pulse * 2, T - pulse * 2, 10);
    ctx.stroke();
    ctx.fillStyle = "#ff2a1a";
    ctx.font = "bold 19px Georgia";
    ctx.textAlign = "center";
    ctx.fillText("⚔", target.x * T + T - 11, target.y * T + 19);
  }
}

// The telegraph itself: dashed arrow from foe to its declared victim, a ⚠ on
// the tile it will strike from, and a bubble naming victim + exact damage.
export function drawIntentTelegraphs(ctx, units) {
  for (const foe of units) {
    if (!foe.alive || foe.side !== "foe" || !foe.intent || foe.intent.stunned) continue;
    const target = units.find((unit) => unit.uid === foe.intent.targetUid);
    if (!target || !target.alive) continue;
    const fromX = foe.x * T + T / 2, fromY = foe.y * T + T / 2;
    const toX = target.x * T + T / 2, toY = target.y * T + T / 2;
    ctx.strokeStyle = foe.intent.canStrike ? "rgba(217,43,30,.85)" : "rgba(217,43,30,.4)";
    ctx.lineWidth = foe.intent.canStrike ? 3.5 : 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.moveTo(fromX, fromY); ctx.lineTo(toX, toY); ctx.stroke();
    ctx.setLineDash([]);
    const angle = Math.atan2(toY - fromY, toX - fromX);
    ctx.fillStyle = "#d92b1e";
    ctx.beginPath();
    ctx.moveTo(toX - Math.cos(angle) * 24, toY - Math.sin(angle) * 24);
    ctx.lineTo(toX - Math.cos(angle - .45) * 36, toY - Math.sin(angle - .45) * 36);
    ctx.lineTo(toX - Math.cos(angle + .45) * 36, toY - Math.sin(angle + .45) * 36);
    ctx.closePath(); ctx.fill();
    if (foe.intent.canStrike && (foe.intent.moveTo.x !== foe.x || foe.intent.moveTo.y !== foe.y)) {
      ctx.font = "bold 21px Georgia";
      ctx.textAlign = "center";
      ctx.fillText("⚠", foe.intent.moveTo.x * T + T / 2, foe.intent.moveTo.y * T + 24);
    }
    if (foe.intent.canStrike) {
      const label = "→" + target.name + " " + foe.intent.damage + (foe.intent.kills ? " ☠" : "");
      ctx.font = "bold 13.5px Georgia";
      const w = ctx.measureText(label).width + 12;
      const bx = Math.max(2, Math.min(BOARD_COLS * T - w - 2, fromX - w / 2));
      const by = foe.y === 0 ? foe.y * T + T - 3 : foe.y * T - 17;
      ctx.fillStyle = foe.intent.kills ? "#d92b1e" : "#fff3cf";
      ctx.strokeStyle = "#8a2d05"; ctx.lineWidth = 2;
      roundedRect(ctx, bx, by, w, 19, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = foe.intent.kills ? "#fff" : "#8a2d05";
      ctx.textAlign = "center";
      ctx.fillText(label, bx + w / 2, by + 14.5);
    }
  }
}

function drawWeapon(ctx, weapon, cx, cy, scale, trim) {
  ctx.strokeStyle = "#3a2a12";
  ctx.lineWidth = 3.4 * scale;
  ctx.lineCap = "round";
  const hx = cx + 15 * scale, hy = cy + 2 * scale;
  if (weapon === "sword" || weapon === "stormblade") {
    ctx.strokeStyle = weapon === "stormblade" ? "#ffe14d" : "#e8f2ff";
    ctx.lineWidth = 4.4 * scale;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 11 * scale, hy - 20 * scale); ctx.stroke();
    ctx.strokeStyle = "#8a5a24"; ctx.lineWidth = 3.4 * scale;
    ctx.beginPath(); ctx.moveTo(hx - 5 * scale, hy - 3 * scale); ctx.lineTo(hx + 5 * scale, hy + 4 * scale); ctx.stroke();
  } else if (weapon === "shield") {
    ctx.fillStyle = "#cfd8ff"; ctx.strokeStyle = "#2749a8"; ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(hx - 2 * scale, hy - 16 * scale);
    ctx.lineTo(hx + 13 * scale, hy - 12 * scale);
    ctx.lineTo(hx + 13 * scale, hy + 6 * scale);
    ctx.quadraticCurveTo(hx + 6 * scale, hy + 16 * scale, hx - 2 * scale, hy + 18 * scale);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2749a8";
    ctx.font = "bold " + Math.round(14 * scale) + "px Georgia";
    ctx.textAlign = "center";
    ctx.fillText("🔔", hx + 5 * scale, hy + 3 * scale);
  } else if (weapon === "bow") {
    ctx.strokeStyle = "#6e4416"; ctx.lineWidth = 3.6 * scale;
    ctx.beginPath();
    ctx.arc(hx + 2 * scale, hy - 4 * scale, 15 * scale, -1.25, 1.25);
    ctx.stroke();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.moveTo(hx + 2 * scale + Math.cos(-1.25) * 15 * scale, hy - 4 * scale + Math.sin(-1.25) * 15 * scale);
    ctx.lineTo(hx + 2 * scale + Math.cos(1.25) * 15 * scale, hy - 4 * scale + Math.sin(1.25) * 15 * scale);
    ctx.stroke();
  } else if (weapon === "lantern") {
    ctx.strokeStyle = "#8a5a24"; ctx.lineWidth = 3 * scale;
    ctx.beginPath(); ctx.moveTo(hx, hy + 8 * scale); ctx.lineTo(hx + 4 * scale, hy - 16 * scale); ctx.stroke();
    ctx.fillStyle = "#ffd23e"; ctx.strokeStyle = "#b8860b"; ctx.lineWidth = 2.4 * scale;
    roundedRect(ctx, hx - 2 * scale, hy - 24 * scale, 13 * scale, 15 * scale, 4 * scale);
    ctx.fill(); ctx.stroke();
  } else if (weapon === "daggers") {
    ctx.strokeStyle = "#e8f2ff"; ctx.lineWidth = 3.6 * scale;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 10 * scale, hy - 13 * scale); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 15 * scale, hy); ctx.lineTo(cx - 25 * scale, hy - 13 * scale); ctx.stroke();
  } else if (weapon === "axe" || weapon === "maul") {
    ctx.strokeStyle = "#6e4416"; ctx.lineWidth = 4 * scale;
    ctx.beginPath(); ctx.moveTo(hx - 4 * scale, hy + 10 * scale); ctx.lineTo(hx + 8 * scale, hy - 16 * scale); ctx.stroke();
    ctx.fillStyle = weapon === "maul" ? "#ff8a3c" : "#c8d2e0";
    ctx.beginPath();
    ctx.arc(hx + 10 * scale, hy - 17 * scale, (weapon === "maul" ? 8 : 7) * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (weapon === "staff") {
    ctx.strokeStyle = "#3c1470"; ctx.lineWidth = 3.6 * scale;
    ctx.beginPath(); ctx.moveTo(hx, hy + 12 * scale); ctx.lineTo(hx + 5 * scale, hy - 18 * scale); ctx.stroke();
    ctx.fillStyle = "#b9f2ff";
    ctx.beginPath(); ctx.arc(hx + 6 * scale, hy - 21 * scale, 6 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3c1470";
    ctx.font = "bold " + Math.round(11 * scale) + "px Georgia";
    ctx.textAlign = "center";
    ctx.fillText("⚡", hx + 6 * scale, hy - 17 * scale);
  }
}

// One big readable unit: shadow, team-coloured coat, head, class weapon,
// name plate and HP bar — identity survives shrinking to contact-sheet size.
export function drawUnitFigure(ctx, unit, isActive, isHovered, timeMs) {
  const cx = unit.x * T + T / 2;
  const baseY = unit.y * T + T - 13;
  const scale = unit.boss ? 1.22 : 1;
  const bob = isActive ? Math.sin(timeMs / 220) * 2.2 : 0;
  const cy = baseY - 17 * scale + bob;
  ctx.fillStyle = "rgba(60,40,0,.3)";
  ctx.beginPath(); ctx.ellipse(cx, baseY + 4, 17 * scale, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  if (isActive) {
    ctx.strokeStyle = "#ffd23e"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(cx, baseY + 4, 23, 8.5, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (isHovered) {
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 3;
    roundedRect(ctx, unit.x * T + 2, unit.y * T + 2, T - 4, T - 4, 10); ctx.stroke();
  }
  // Coat / body
  ctx.fillStyle = unit.coat;
  ctx.strokeStyle = "rgba(30,18,0,.65)"; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 13 * scale, baseY);
  ctx.quadraticCurveTo(cx - 14 * scale, cy - 4 * scale, cx - 7 * scale, cy - 9 * scale);
  ctx.lineTo(cx + 7 * scale, cy - 9 * scale);
  ctx.quadraticCurveTo(cx + 14 * scale, cy - 4 * scale, cx + 13 * scale, baseY);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Trim sash
  ctx.strokeStyle = unit.trim; ctx.lineWidth = 4.4 * scale;
  ctx.beginPath();
  ctx.moveTo(cx - 9 * scale, cy - 5 * scale);
  ctx.lineTo(cx + 9 * scale, baseY - 4 * scale);
  ctx.stroke();
  // Head
  ctx.fillStyle = unit.side === "hero" ? "#ffd9b3" : "#e8b48f";
  ctx.strokeStyle = "rgba(30,18,0,.6)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy - 16 * scale, 9.5 * scale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Hair / helm band in trim colour
  ctx.fillStyle = unit.trim;
  ctx.beginPath(); ctx.arc(cx, cy - 19 * scale, 9.5 * scale, Math.PI, Math.PI * 2); ctx.fill();
  if (unit.boss) {
    ctx.font = "17px Georgia"; ctx.textAlign = "center";
    ctx.fillText("👑", cx, cy - 27 * scale);
  }
  drawWeapon(ctx, unit.weapon, cx, cy, scale, unit.trim);
  if (unit.stunned) {
    ctx.font = "bold 17px Georgia"; ctx.textAlign = "center";
    ctx.fillText("💫", cx + 15, cy - 24 * scale);
  }
  drawNamePlateAndHp(ctx, unit, cx);
}

export function drawNamePlateAndHp(ctx, unit, cx) {
  const label = unit.name + " " + unit.hp;
  ctx.font = "bold 12px Georgia";
  const w = ctx.measureText(label).width + 10;
  const x = Math.max(1, Math.min(BOARD_COLS * T - w - 1, cx - w / 2));
  const y = unit.y * T + T - 16;
  ctx.fillStyle = unit.side === "hero" ? "rgba(4,65,76,.92)" : "rgba(110,15,10,.92)";
  ctx.strokeStyle = "#fff8dc"; ctx.lineWidth = 1.8;
  roundedRect(ctx, x, y, w, 16, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y + 12.5);
  // HP bar strip hugging the top edge of the name plate
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = "rgba(40,25,0,.8)";
  roundedRect(ctx, x, y - 6, w, 5, 2.5); ctx.fill();
  ctx.fillStyle = unit.side === "hero" ? "#3fe05a" : "#ff5a3c";
  if (frac > 0) { roundedRect(ctx, x + .5, y - 5.5, (w - 1) * frac, 4, 2); ctx.fill(); }
}

// Floating combat text: "-7", "MISS", "+13", "☠" — feedback that explains.
export function drawFloatingTexts(ctx, floaters, nowMs) {
  ctx.textAlign = "center";
  for (const floater of floaters) {
    const age = nowMs - floater.bornMs;
    if (age > 1300) continue;
    const rise = age / 1300 * 30;
    ctx.globalAlpha = 1 - age / 1300;
    ctx.font = "bold 23px Georgia";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(40,20,0,.85)";
    const x = floater.x * T + T / 2, y = floater.y * T + 22 - rise;
    ctx.strokeText(floater.text, x, y);
    ctx.fillStyle = floater.colour;
    ctx.fillText(floater.text, x, y);
    ctx.globalAlpha = 1;
  }
}

export function drawKeyboardCursor(ctx, cursor) {
  if (!cursor) return;
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 3.4;
  ctx.setLineDash([6, 4]);
  roundedRect(ctx, cursor.x * T + 2, cursor.y * T + 2, T - 4, T - 4, 10);
  ctx.stroke();
  ctx.setLineDash([]);
}

// Full frame: terrain, overlays, telegraphs under units, units, floaters.
export function renderBattlefield(ctx, view) {
  const { map, units, activeUid, hoverTile, moveTiles, moveColour, strikeTargets, floaters, cursor, timeMs } = view;
  ctx.clearRect(0, 0, BOARD_COLS * T, BOARD_ROWS * T);
  drawTerrainTiles(ctx, map, timeMs);
  if (moveTiles && moveTiles.length) drawMoveTiles(ctx, moveTiles, moveColour);
  drawIntentTelegraphs(ctx, units);
  if (strikeTargets && strikeTargets.length) drawStrikeRings(ctx, strikeTargets, timeMs);
  const sorted = [...units].filter((unit) => unit.alive).sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const hovered = hoverTile && hoverTile.x === unit.x && hoverTile.y === unit.y;
    drawUnitFigure(ctx, unit, unit.uid === activeUid, hovered, timeMs);
  }
  drawKeyboardCursor(ctx, cursor);
  drawFloatingTexts(ctx, floaters || [], timeMs);
}
