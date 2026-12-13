# maze-game — Lumen Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/williamwwww244-sys/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/williamwwww244-sys/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lumen Maze** — guide Lumen, a little teal robot with a lamp on its antenna, through five glowing themed mazes (Dawn, Deep Sea, Ember, Violet, Aurora; 15×15 up to 35×35) to the golden EXIT door. Move with the keyboard, a click, or the on-screen pad; the ground lights up as you walk, a side map fills in with everything explored, and light shards (+50) reward detours. Every level is timed against par and rated with stars for speed plus shards — clear all five to unlock endless mode, where the maze keeps growing. Static files only, synthesised WebAudio sounds, zero network requests.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

To produce the hand-in bundle, run `node main.ts` (Node 22): it copies `game/` and `screenshots/` into `/output` and writes `/output/dossier.json`. For a local check, set `MAKEFUN_OUTPUT_DIR` to a folder of your choice.

## How to play

- Move with the arrow keys or WASD, or tap the on-screen direction pad.
- Click any lit cell and Lumen walks the shortest route there.
- Newly explored cells score 10 points, light shards 50; clearing a level adds 100 plus 5 points per second under par (75s / 120s / 180s / 230s / 290s), and earns 1–3 stars from your time and shards. After level 5, endless mode keeps generating bigger mazes.
- `R` restarts the level, `P` pauses, `M` toggles sound.

---

<sub>Entered on [make.fun](https://make.fun/?ref=gsj9xgzq&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
