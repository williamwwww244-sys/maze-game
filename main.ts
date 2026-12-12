// Lumen Maze — entry hand-in program (Node 22, built-ins only).
//
// What it does: copies the game/ and screenshots/ folders that sit beside
// this file into the output directory, then asks the vendored make.fun
// helper to seal everything into dossier.json.
//
// The grader provides /output; for a local dry run, point
// MAKEFUN_OUTPUT_DIR at any writable folder instead:
//   MAKEFUN_OUTPUT_DIR=./out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const entryDir = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(outputDir, { recursive: true });
cpSync(join(entryDir, "game"), join(outputDir, "game"), { recursive: true });

const shotsSource = join(entryDir, "screenshots");
mkdirSync(join(outputDir, "screenshots"), { recursive: true });
if (existsSync(shotsSource)) {
  cpSync(shotsSource, join(outputDir, "screenshots"), { recursive: true });
}

// Size budget from the bounty rules: at most four screenshots of 256 KiB
// each, and the game folder stays under 993 entries / 48 MiB with paths of
// at most 1000 bytes; text payloads are capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const sealed = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, "dossier.json"), sealed);
  console.log("dossier.json written to " + outputDir);
} catch (problem) {
  if (!(problem instanceof DossierError)) throw problem;
  console.error("main.ts: dossier refused: " + problem.message);
  process.exitCode = 1;
}
