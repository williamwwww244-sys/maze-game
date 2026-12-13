# maze-game — Lumen Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/williamwwww244-sys/maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/williamwwww244-sys/maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lumen Maze — Cute Edition** — guide Lumen, a round little robot with a twinkling star lamp, through seven pastel themed mazes (Peach Dawn, Bubble Sea, Berry Jam, Lavender Milk, Mint Soda, Lemon Drop, Sakura Milk; 15×15 up to 41×41) to the golden EXIT door. Move with the keyboard, a click, or the on-screen pad; the ground lights up as you walk, a side map fills in with everything explored, and star shards (+50) reward detours — chain them quickly for combo ripples, bonus points, and starry-eyed happy faces. Two difficulty layers: **Cozy 🌸** (the classic stroll) and **Challenge ⭐** (thicker fog, par 25% tighter, +50 clear bonus, and a sleepy patrol guard who boops Lumen back to the start). Pick your start level and difficulty right on the title screen. Every level is timed against par and rated with stars for speed plus shards — clear all seven to unlock endless mode, where the maze keeps growing. Static files only, synthesised WebAudio sounds, zero network requests.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

To produce the hand-in bundle, run `node main.ts` (Node 22): it copies `game/` and `screenshots/` into `/output` and writes `/output/dossier.json`. For a local check, set `MAKEFUN_OUTPUT_DIR` to a folder of your choice.

## How to play

- Move with the arrow keys or WASD, or tap the on-screen direction pad.
- Click any cell and Lumen walks the shortest route there.
- Newly explored cells score 10 points, star shards 50 — pocket shards within 4 seconds of each other to build a combo (+10 per extra chain link, with ripple rings and star bursts). Clearing a level adds 100 plus 5 points per second under par (75s / 120s / 180s / 230s / 290s / 320s / 360s), and earns 1–3 stars from your time and shards. After level 7, endless mode keeps generating bigger mazes.
- **Challenge ⭐** (pick it on the title screen): only the plus-shaped ground around Lumen clears the thicker fog, par shrinks to 75%, clears pay +50 extra — and a lavender patrol guard ambles the maze at half Lumen's pace; stepping into it boops it aside for +5, but if it walks into Lumen, Lumen goes back to the start for -30 points (explored ground and shards are kept, and the guard dozes off briefly).
- `R` restarts the level, `P` pauses, `M` toggles sound.

---

<sub>Entered on [make.fun](https://make.fun/?ref=gsj9xgzq&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
