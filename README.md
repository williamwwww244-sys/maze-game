# maze-game

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/williamwwww244-sys/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/williamwwww244-sys/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Lumen Maze: guide a little robot with a lamp through three seeded mazes. The exploration map lights up as you go, light shards are worth collecting, every run is timed and step-counted, and the golden EXIT door is always worth finding. Keyboard, mouse click-to-walk, and an on-screen direction pad all work; sounds are synthesised in the browser, so the game needs no downloads and makes no network requests.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

To hand the entry in, run `node main.ts` (Node 22): it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`. Outside the grader, set `MAKEFUN_OUTPUT_DIR` to a local folder.

## How to play

- Arrow keys or WASD move Lumen; click any lit cell and Lumen walks there.
- New ground scores 10, a light shard 50; clearing a level adds 100 plus a time bonus for beating par.
- `R` restarts the level, `P` pauses, `M` mutes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=gsj9xgzq&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
