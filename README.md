# maze-game — Lumen Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/williamwwww244-sys/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/williamwwww244-sys/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Entered for the [make.fun](https://make.fun) best-maze-game bounty. Lumen Maze is a small browser game about Lumen, a teal robot with a lamp on its antenna, who has to find the golden EXIT door in three seeded mazes (15×15, 21×21, 27×27). The ground around the robot lights up as it walks, a side map fills in with everything explored, light shards reward detours, and every run is timed and step-counted. The whole game is static files with synthesised WebAudio sounds — no downloads and no network requests.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

To produce the hand-in bundle, run `node main.ts` (Node 22): it copies `game/` and `screenshots/` into `/output` and writes `/output/dossier.json`. For a local check, set `MAKEFUN_OUTPUT_DIR` to a folder of your choice.

## How to play

- Move with the arrow keys or WASD, or tap the on-screen direction pad.
- Click any lit cell and Lumen walks the shortest route there.
- Newly explored cells score 10 points, light shards 50; clearing a level adds 100 plus 5 points per second under par (75s / 120s / 180s).
- `R` restarts the level, `P` pauses, `M` toggles sound.

---

<sub>Entered on [make.fun](https://make.fun/?ref=gsj9xgzq&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
