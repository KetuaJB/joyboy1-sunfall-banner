# joyboy1-sunfall-banner

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/KetuaJB/joyboy1-sunfall-banner/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/KetuaJB/joyboy1-sunfall-banner/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**☀ SUNFALL BANNER — every foe shows its next hit. BREAK THE STORM'S PLAN!**
A complete original turn-based tactics game on one bright 1280×480 screen:
each enemy publicly telegraphs who it will strike, from which tile, and for
exactly how much damage (dashed arrow, ⚠ danger tile, damage bubble) — so
every round is a puzzle of flanking, stunning, healing and stepping out of
the way before the blow lands.

- **3 maps that end:** Dawn Ford (rout the raiders across the ford) → Ember
  Hollow (seize the ⚑ Storm Banner and hold it a full round, or rout its
  guard) → The Storm Crown (bring down 👑 VEX, THE STORMKING, whose ⚡ Storm
  Nova burns everyone nearby every 3rd round). Boons between maps, score,
  win/lose screens.
- **5 named heroes, one signature skill each:** ☀ MIRA SUNBLADE (Solar Arc
  splash), 🔔 BRAM BULWARK (Bell Ringer stun — cancels a telegraphed plan),
  🏹 SELLA THORNBOW (Piercing Volley), ✚ ODO LANTERN (Dawn Mend), 🌀 PIP
  SKYDANCER (Gale Step teleport + backstab).
- **Real tactics systems:** initiative turn-order strip, blue move tiles
  (Dijkstra over terrain costs), red strike rings, hover combat forecast
  (damage / flank +3 / hit % / counter), terrain that changes the plan
  (pinewood +2 DEF, sunhill +1 DEF and range, river and crag block, dawn
  shrine heals), Storm Surge every 3rd round (foes +2 ATK, declared in the
  telegraphs), undo move, keyboard (arrows/WASD + Enter + 1 + Space) and
  mouse, synthesized WebAudio sound — no files, no network.
- **Source split by job** under `game/src/`: `heroes-and-enemies.js`,
  `maps-and-terrain.js`, `combat-rules.js`, `enemy-intent-ai.js`,
  `board-renderer.js`, `sound-effects.js`, `turn-engine.js`, `main.js`.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome — no build step, no
network. Hand-in program: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` and `screenshots/` to `out/` and writes `out/dossier.json`.
Playtest: `game/index.html?auto=1` runs a built-in autoplay (a floor, not a
ceiling — it barely reads the telegraphs): it wins the full 3-map campaign
on seeds 7, 3 and 11 (scores 2902–3432) and falls on seed 42, 0 errors.
Screenshots are staged real
game states via `?shot=cover|banner|boss|victory&seed=7` (see `shots.json`).

---

Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards
