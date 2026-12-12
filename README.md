# Lantern Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/2129984020-eng/best-maze-game-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/2129984020-eng/best-maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Eight dark mazes, one lantern, and a clock that never stops. **Lantern Maze** is a complete 2D canvas maze game: every level is procedurally generated with a seeded recursive-backtracker, so the same seed always rebuilds the same maze. Your lantern lights the stone around you, explored corridors stay dimly visible on screen and fill in on the corner minimap, and the unexplored dark stays dark. The way out is a glowing portal — from level 3 onward it is barred by a gate, and you must hunt down one or two golden keys hidden in dead ends before it opens. Cyan gems tucked into side passages add score.

Every run is timed and counted. The HUD always shows the level, a countdown with a colour-shifting time bar, your step count, keys held versus needed, gems collected, and score. Beat the clock to earn a level-complete panel with one to three stars (for time left and an efficient route), unlock the next of the eight levels — growing from 15×11 up to 33×23 cells with tighter clocks — and clear level 8 for the victory screen and total score. Run out of time and the lantern dies: retry from the time-up screen. Progress, unlocked levels and best times persist in `localStorage`, and the title screen offers level select with locked levels disabled. Pause any time with P, Esc or the pause button.

Controls are built for keyboard, mouse and phone alike: arrow keys or WASD with smooth tile-to-tile movement and key-hold to keep walking, click any reachable tile to walk there by the shortest BFS path, or swipe and use the on-screen D-pad on touch screens. The layout is responsive from phone to desktop. Sound effects — steps, gems, keys, unlocking, winning and losing — are synthesised live with WebAudio (no audio files, nothing external at all), start only after your first gesture, and can be muted from the HUD. The hooded explorer, lantern glow, sparkling gems and pulsing exit portal are all drawn in canvas.

## Run it locally

```sh
node serve.ts
```

Then open http://localhost:8080 in a browser. `serve.ts` is a tiny Node standard-library static server for the `game/` folder. Deterministic screenshot states are available at `?shot=start&seed=7`, `?shot=play&seed=7`, `?shot=play2&seed=11` and `?shot=end&seed=7`.

## Handing it in

```sh
node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory (`MAKEFUN_OUTPUT_DIR`, default `/output`) and writes `dossier.json` there using `buildDossier` from `vendor/makefun-game.ts`, exiting non-zero with the reason on stderr if the dossier is refused. The output is deterministic: the same input writes the same bytes every run.
