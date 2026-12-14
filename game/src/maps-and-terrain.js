// maps-and-terrain.js — the three maps of the campaign and the terrain rules
// that make positioning matter: pinewood cover, sunhill high ground, rivers
// and crags that block movement, a healing shrine, and the Storm Banner.

export const BOARD_COLS = 11;
export const BOARD_ROWS = 6;
export const TILE_PIXELS = 62;

export const TERRAIN = {
  ".": { key: "plain", name: "Sunlit plain", moveCost: 1, defBonus: 0, rangeBonus: 0, blocks: false, fill: "#a8e063", fillAlt: "#9ad653" },
  "F": { key: "forest", name: "Pinewood (+2 DEF, slow)", moveCost: 2, defBonus: 2, rangeBonus: 0, blocks: false, fill: "#57b368", fillAlt: "#4da75f" },
  "H": { key: "hill", name: "Sunhill (+1 DEF, +1 range)", moveCost: 2, defBonus: 1, rangeBonus: 1, blocks: false, fill: "#f2d06b", fillAlt: "#eac65c" },
  "~": { key: "river", name: "River (blocks movement)", moveCost: 99, defBonus: 0, rangeBonus: 0, blocks: true, fill: "#4db8e8", fillAlt: "#3fabdd" },
  "^": { key: "crag", name: "Crag (blocks movement)", moveCost: 99, defBonus: 0, rangeBonus: 0, blocks: true, fill: "#b8a88f", fillAlt: "#ab9a7d" },
  "+": { key: "shrine", name: "Dawn shrine (heals 5)", moveCost: 1, defBonus: 1, rangeBonus: 0, blocks: false, fill: "#ffe9a8", fillAlt: "#ffe29a" },
  "B": { key: "banner", name: "⚑ STORM BANNER — hold it!", moveCost: 1, defBonus: 1, rangeBonus: 0, blocks: false, fill: "#ffd23e", fillAlt: "#ffc91f" },
};

// Each map: terrain rows (11 x 6), hero starts, foe placements, and how it ends.
// Win conditions: "rout" (defeat every foe), "banner" (end a round holding the
// banner, or rout), "boss" (bring down VEX, THE STORMKING).
export const CAMPAIGN_MAPS = [
  {
    title: "Map 1 · DAWN FORD",
    objectiveHtml: "🎯 <b>ROUT THE RAIDERS!</b> Cross the ford, use the pinewood, break every telegraphed hit.",
    winCondition: "rout",
    rows: [
      "..F...~~.F.",
      ".H..F.~~...",
      "....+.~..H.",
      "..F.......F",
      ".H..F.~~.F.",
      "..F....~~..",
    ],
    heroStarts: { mira: [1, 2], bram: [1, 3], sella: [0, 1], odo: [0, 4], pip: [2, 2] },
    foes: [
      ["raider", 8, 1], ["raider", 9, 3], ["archer", 10, 2],
      ["raider", 8, 4], ["hexer", 10, 0],
    ],
  },
  {
    title: "Map 2 · EMBER HOLLOW",
    objectiveHtml: "🎯 <b>SEIZE THE ⚑ STORM BANNER!</b> End a round with a hero on the banner — or rout its guard.",
    winCondition: "banner",
    rows: [
      ".F..^...F..",
      "..H.^..H...",
      "....+B..F..",
      ".F.....^...",
      "..H.F..^.H.",
      ".F....F....",
    ],
    heroStarts: { mira: [1, 2], bram: [1, 3], sella: [0, 1], odo: [0, 4], pip: [2, 3] },
    foes: [
      ["raider", 7, 1], ["brute", 7, 3], ["archer", 9, 2],
      ["hexer", 8, 0], ["raider", 8, 5], ["archer", 10, 4],
    ],
  },
  {
    title: "Map 3 · THE STORM CROWN",
    objectiveHtml: "🎯 <b>BRING DOWN VEX, THE STORMKING!</b> Beware his ⚡ STORM NOVA every 3rd round.",
    winCondition: "boss",
    rows: [
      "..F..^..F..",
      ".H...^...H.",
      "....+.H....",
      "..F.....F..",
      ".H..^......",
      "..F..^..F..",
    ],
    heroStarts: { mira: [1, 2], bram: [1, 3], sella: [0, 1], odo: [0, 4], pip: [2, 2] },
    foes: [
      ["raider", 7, 1], ["hexer", 8, 0], ["brute", 7, 4],
      ["archer", 10, 1], ["vex", 9, 2], ["raider", 8, 4], ["hexer", 10, 5],
    ],
  },
];

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= BOARD_COLS || y >= BOARD_ROWS) return null;
  return TERRAIN[map.rows[y][x]];
}

export function isInsideBoard(x, y) {
  return x >= 0 && y >= 0 && x < BOARD_COLS && y < BOARD_ROWS;
}

export function bannerTile(map) {
  for (let y = 0; y < BOARD_ROWS; y++) {
    const x = map.rows[y].indexOf("B");
    if (x >= 0) return { x, y };
  }
  return null;
}
