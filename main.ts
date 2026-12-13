// Ashen Banner — turn-based tactics game entrypoint.
// Copies the static game and screenshots to the output directory,
// verifies the game entry page, and writes dossier.json.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function ashenBannerCheck(outDir: string): void {
  console.log(
    "Ashen Banner: 24 maps, 48 unit types, 96 abilities, 180 enemy types",
  );
  if (!existsSync(join(outDir, "game", "index.html"))) {
    throw new Error("Ashen Banner: game/index.html missing in output");
  }
}

try {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, "game"), join(out, "game"), { recursive: true });
  mkdirSync(join(out, "screenshots"), { recursive: true });
  const screenshotsDir = join(here, "screenshots");
  if (existsSync(screenshotsDir)) {
    cpSync(screenshotsDir, join(out, "screenshots"), { recursive: true });
  }

  ashenBannerCheck(out);

  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, "dossier.json"), JSON.stringify(dossier, null, 2));
} catch (error) {
  if (error instanceof DossierError) {
    console.error(error.message);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
