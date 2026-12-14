# joyboy1-sunfall-banner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/KetuaJB/joyboy1-sunfall-banner/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/KetuaJB/joyboy1-sunfall-banner/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**SUNFALL BANNER — BREAK THE STORM'S PLAN: every foe shows who it will hit, for how much.** A complete original
turn-based tactics game in one static page: the enemy's intent is fully telegraphed
(dashed line to its target, exact damage, ⚠ danger tile), so every round is a puzzle
of breaking the storm's plan before it lands.

- **3 maps that end:** Dawn Ford (rout the raiders) → Ember Hollow (seize the
  ⚑ Storm Banner and hold it a full round, or rout the guard) → The Storm Crown
  (bring down VEX, THE STORMKING).
- **5 named heroes, each with a signature skill:** Mira Sunblade (Solar Arc),
  Bram Bulwark (Bell Ringer stun), Sella Thornbow (Piercing Volley),
  Odo Lantern (Dawn Mend), Pip Skydancer (Gale Step teleport + backstab).
- **Real tactics systems:** initiative turn-order strip, blue move tiles (Dijkstra,
  terrain costs), red strike range, combat forecast on hover, terrain
  (pinewood +2 DEF, sunhill +1 DEF/range, shrine heals, river/crag block),
  enemy AI that pathfinds around rivers, boons between maps, score, undo move,
  keyboard (arrows/WASD + Enter + Space + 1/2/3) and mouse, WebAudio sound.
- Bright one-screen board: grid, named units with HP, intent labels and the turn
  order are all visible at 1280×800 — nothing is cropped or hidden in menus.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome — no build step, no network.
Hand-in program: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and
`screenshots/` to `out/` and writes `out/dossier.json`.

Playtest: `game/index.html?auto=1` runs a built-in autoplay (hero AI ignores
intent, so it is a floor, not a ceiling): it clears maps 1–2 and reaches the
Storm Crown finale, downing 6 of 8 foes before falling in round 8, 0 errors.

---

Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards

Revision (R2): flank bonus +3 when an ally stands opposite the target, Storm Surge every 3rd round (foes +2 — break their telegraphed intent first), bigger hook and named roster strip (5 heroes, 3 maps, VEX) on the one-screen board.
