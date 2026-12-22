// Sunset Sprint Kart — entrypoint for the make.fun "best kart racer" bounty.
//
// This script packages the game for the grader. The game itself lives in
// game/ (a static top-down kart racer: game/index.html plus plain ES
// modules under game/src/, no libraries and no network requests, so it runs
// offline in a desktop browser) and its screenshots live in screenshots/.
// The script copies both into the output directory, then writes the
// dossier.json summary there — the file the judge reads to score the entry.
//
// Run it locally with:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader sets MAKEFUN_OUTPUT_DIR to /output on its own. Exit 0 means
// the dossier was written; any other exit means the entry was refused, and
// the reason is printed on stderr so it can be fixed before submitting.

import {
  closeSync,
  cpSync,
  existsSync,
  mkdirSync,
  openSync,
  readSync,
  readdirSync,
  statSync,
  writeFileSync,
  type Dirent,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from "./vendor/makefun-game.ts";

// The folder this file sits in, and the folder the packaged entry goes to.
const entryDir = fileURLToPath(new URL(".", import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The scorer's caps (reference/gate.json): the text cap shapes the dossier's
// byte size, while the rest refuse an entry the scorer would refuse — more
// than 4 screenshots or one over 256 KiB, more than 993 files in game/ or
// 48 MiB of game files in all, or a path under game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// How many screenshots the entry may carry, how big one may be, and which
// file types count as screenshots.
const MAX_SCREENSHOTS = 4;
const MAX_SCREENSHOT_BYTES = 262144;
const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg"];

// ---- small filesystem helpers ------------------------------------------------

interface TreeEntry {
  rel: string;
  bytes: number;
  kind: "file" | "dir" | "other";
}

/** Plain files directly inside `dir`, sorted by name; an empty list when the directory cannot be read. */
function listFiles(dir: string): string[] {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort();
  } catch {
    return [];
  }
}

/** Every entry under `root`, depth-first, with paths relative to `root`. */
function walkTree(root: string): TreeEntry[] {
  const found: TreeEntry[] = [];
  const visit = (dir: string, rel: string): void => {
    let children: Dirent[];
    try {
      children = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const child of children) {
      const childRel = rel === "" ? child.name : `${rel}/${child.name}`;
      const childPath = join(dir, child.name);
      if (child.isDirectory()) {
        found.push({ rel: childRel, bytes: 0, kind: "dir" });
        visit(childPath, childRel);
      } else if (child.isFile()) {
        found.push({ rel: childRel, bytes: statSync(childPath).size, kind: "file" });
      } else {
        found.push({ rel: childRel, bytes: 0, kind: "other" });
      }
    }
  };
  visit(root, "");
  return found;
}

/** True when the first bytes look like a PNG or a JPEG. */
function looksLikeImage(path: string): boolean {
  const head = Buffer.alloc(8);
  const fd = openSync(path, "r");
  try {
    readSync(fd, head, 0, 8, 0);
  } finally {
    closeSync(fd);
  }
  const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (pngMagic.every((byte, i) => head[i] === byte)) return true;
  return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}

// ---- checks before anything is copied ----------------------------------------

/**
 * The problems that would make this entry unusable, found before copying:
 * a missing game page, or screenshots that are absent, too many, or too
 * large. Anything subtler is left for buildDossier to refuse below.
 */
function preflightProblems(): string[] {
  const problems: string[] = [];
  if (!existsSync(join(entryDir, "game", "index.html"))) {
    problems.push("game/index.html is missing (the page a browser opens)");
  }
  const shotNames = listFiles(join(entryDir, "screenshots")).filter((name) =>
    IMAGE_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext)),
  );
  if (shotNames.length === 0) {
    problems.push("screenshots/ holds no PNG or JPEG image (the first by name is the cover)");
  }
  if (shotNames.length > MAX_SCREENSHOTS) {
    problems.push(`screenshots/ holds ${shotNames.length} images (max ${MAX_SCREENSHOTS})`);
  }
  for (const name of shotNames) {
    const bytes = statSync(join(entryDir, "screenshots", name)).size;
    if (bytes > MAX_SCREENSHOT_BYTES) {
      problems.push(
        `screenshots/${name} is ${bytes.toLocaleString("en-US")} bytes (max ${MAX_SCREENSHOT_BYTES.toLocaleString("en-US")})`,
      );
    }
  }
  return problems;
}

// ---- what buildDossier would refuse, in our own words ------------------------

/**
 * Every refusal the dossier builder would make of the packaged output under
 * `caps`, one line each, where buildDossier itself stops at the first. The
 * builder only reports the first problem it meets; this lists them all so a
 * single run shows everything to fix.
 */
function dossierProblems(dir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const count = (n: number): string => n.toLocaleString("en-US");

  // game/: every file, directory and link counts as an entry, and the files' sizes add up.
  const gameEntries = walkTree(join(dir, "game"));
  const gameFiles = gameEntries.filter((e) => e.kind === "file");
  if (gameEntries.length === 0 && !existsSync(join(dir, "game"))) {
    problems.push("game/ is missing or not a directory (a directory of static files, its index.html at its root)");
  }
  const pathCap = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  const longPaths = gameEntries.filter((e) => Buffer.byteLength(e.rel) > pathCap);
  for (const entry of longPaths.slice(0, 5)) {
    problems.push(`dossier cap: game/${entry.rel} is a path of ${count(Buffer.byteLength(entry.rel))} bytes (max ${count(pathCap)})`);
  }
  if (longPaths.length > 5) {
    problems.push(`dossier cap: ... and ${count(longPaths.length - 5)} more paths under game/ over ${count(pathCap)} bytes`);
  }
  if (gameEntries.length > caps.game_max_files) {
    problems.push(`dossier cap: game/ has ${count(gameEntries.length)} files and directories (max ${count(caps.game_max_files)})`);
  }
  const gameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
  if (gameBytes > caps.game_max_bytes) {
    const largest = [...gameFiles]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `game/${f.rel} (${count(f.bytes)} bytes)`);
    problems.push(`dossier cap: game/'s files come to ${count(gameBytes)} bytes (max ${count(caps.game_max_bytes)}); the largest: ${largest.join(", ")}`);
  }
  const index = gameFiles.find((f) => f.rel === "index.html");
  if (index === undefined && existsSync(join(dir, "game"))) {
    problems.push("game/index.html is missing (the page a browser opens, at game/'s root)");
  } else if (index !== undefined && index.bytes > INDEX_HTML_MAX_BYTES) {
    problems.push(`dossier cap: game/index.html is ${count(index.bytes)} bytes (max ${count(INDEX_HTML_MAX_BYTES)})`);
  }
  for (const entry of gameEntries.filter((e) => e.kind === "other")) {
    problems.push(`game/${entry.rel} is a symbolic link or special file (game/ holds plain files and directories only)`);
  }

  // screenshots/: plain files whose names do not start with '.', in name order.
  const shotsDir = join(dir, "screenshots");
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir)) {
    problems.push("screenshots/ is missing or not a directory (it holds the PNG or JPEG screenshots, the first by name the cover)");
  } else {
    const shots = listFiles(shotsDir);
    if (shots.length === 0) problems.push("screenshots/ holds no image (the first by name is the cover)");
    if (shots.length > maxShots) {
      problems.push(`dossier cap: screenshots/ has ${count(shots.length)} files (max ${count(maxShots)}): ${shots.join(", ")}`);
    }
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const shotBytes = statSync(path).size;
      if (shotBytes > maxShotBytes) {
        problems.push(`dossier cap: screenshots/${name} is ${count(shotBytes)} bytes (max ${count(maxShotBytes)})`);
      }
      if (!looksLikeImage(path)) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }
  return problems;
}

// ---- package the entry ---------------------------------------------------------

const preflight = preflightProblems();
if (preflight.length > 0) {
  console.error("main.ts: refusing to package Sunset Sprint Kart:");
  for (const problem of preflight) console.error(`  - ${problem}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
cpSync(join(entryDir, "game"), join(outDir, "game"), { recursive: true });
mkdirSync(join(outDir, "screenshots"), { recursive: true });
if (existsSync(join(entryDir, "screenshots"))) {
  cpSync(join(entryDir, "screenshots"), join(outDir, "screenshots"), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, "dossier.json"), dossier);

  // A short summary of what was handed in, so a local run shows the entry is complete.
  const packagedGameFiles = walkTree(join(outDir, "game")).filter((e) => e.kind === "file").length;
  const packagedShots = listFiles(join(outDir, "screenshots"));
  const dossierBytes = statSync(join(outDir, "dossier.json")).size;
  console.log(
    `Sunset Sprint Kart packaged: ${packagedGameFiles} game files, ` +
      `${packagedShots.length} screenshots (${packagedShots.join(", ")}), ` +
      `dossier.json ${dossierBytes.toLocaleString("en-US")} bytes -> ${outDir}`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every one, each path with the cap it is over, and exit 1.
  const found = dossierProblems(outDir, caps);
  if (found.length === 0) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
  } else {
    console.error(
      [
        `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? "1 reason" : `${found.length} reasons`}):`,
        ...found.map((line) => `  ${line}`),
        `(buildDossier stopped at the first it met: ${err.message})`,
      ].join("\n"),
    );
  }
  process.exitCode = 1;
}
