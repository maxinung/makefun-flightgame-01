// Skypost Aurelia — the hand-in program.
// Copies the static game and its screenshots to the output directory and
// writes the dossier the judge reads, using the kit's own library.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The caps this competition's gate holds the entry to.
const GATE_CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1_000,
};

function handIn(): void {
  // Fail loudly rather than hand in half a game if the layout ever drifts.
  for (const part of ["game/index.html", "screenshots"]) {
    if (!existsSync(join(repoRoot, part))) {
      throw new Error(`Skypost Aurelia: missing ${part} next to main.ts`);
    }
  }
  mkdirSync(outputDir, { recursive: true });
  for (const part of ["game", "screenshots"]) {
    const destination = join(outputDir, part);
    rmSync(destination, { recursive: true, force: true });
    cpSync(join(repoRoot, part), destination, { recursive: true });
  }
  const dossier = buildDossier(outputDir, GATE_CAPS);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
  console.log(`Skypost Aurelia handed in: game, screenshots and dossier.json (${dossier.length} bytes) in ${outputDir}`);
}

handIn();
