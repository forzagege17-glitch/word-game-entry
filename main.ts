// TIDEWORDS entrypoint (Node 22, standard library only).
//
// The game itself is the static site under game/ (game/index.html plus its ES
// modules, fully offline). This program hands the entry in: it copies game/
// and screenshots/ next to this file into the output directory and writes
// dossier.json there with the vendored make.fun library, which is the summary
// the judge reads.
//
// Local run (MAKEFUN_OUTPUT_DIR stands in for /output outside the grader):
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Mirror the game and its screenshots into the output directory.
mkdirSync(outDir, { recursive: true });
cpSync(join(entryDir, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(entryDir, 'screenshots'))) {
  cpSync(join(entryDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The scorer's caps for this competition: at most 4 screenshots of 256 KiB,
// at most 993 entries under game/ totalling 48 MiB, no game path over 1000
// bytes, and 160 KiB of dossier text.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first problem it meets; list every refusal so
  // a local run shows all of them at once, then fail the run.
  console.error(describeRefusals(outDir, caps, err));
  process.exitCode = 1;
}

// ---------------------------------------------------------------------------
// Refusal reporting: re-scan the output the way buildDossier does and collect
// one line per problem (a cap exceeded, or a rule a file breaks).
// ---------------------------------------------------------------------------

const fmt = (value: number): string => value.toLocaleString('en-US');

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function listDir(path: string, shown: string, problems: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

function scanGameTree(out: string, limits: DossierCaps, problems: string[]): void {
  const gameDir = join(out, 'game');
  const maxEntries = limits.game_max_files ?? Infinity;
  const maxBytes = limits.game_max_bytes ?? Infinity;
  const maxPathBytes = limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  if (!isDir(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory (it holds the static files, index.html at its root)');
    return;
  }

  const files: { path: string; bytes: number }[] = [];
  const dirs: string[] = [];
  const longPaths: string[] = [];
  const perTopDir = new Map<string, number>();
  let entries = 0;

  const pending = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    const shown = rel === '' ? 'game/' : `game/${rel}/`;
    for (const entry of listDir(rel === '' ? gameDir : join(gameDir, rel), shown, problems)) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > maxPathBytes) {
        longPaths.push(`dossier cap: game/${path} is a path of ${fmt(pathBytes)} bytes (max ${fmt(maxPathBytes)})`);
      }
      entries += 1;
      const stat = lstatSync(join(gameDir, path));
      if (stat.isDirectory()) {
        dirs.push(path);
        pending.push(path);
      } else if (stat.isFile()) {
        files.push({ path, bytes: stat.size });
      } else {
        problems.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
      if (rel !== '') {
        const top = path.split('/')[0]!;
        perTopDir.set(top, (perTopDir.get(top) ?? 0) + 1);
      }
    }
  }

  problems.push(...longPaths.slice(0, 5));
  if (longPaths.length > 5) {
    problems.push(`dossier cap: ... and ${fmt(longPaths.length - 5)} more paths under game/ over ${fmt(maxPathBytes)} bytes`);
  }
  if (entries > maxEntries) {
    const busiest = [...perTopDir]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `game/${top}/ (${fmt(count)})`);
    problems.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(maxEntries)})${busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : ''}`);
  }
  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
  if (totalBytes > maxBytes) {
    const largest = [...files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `game/${f.path} (${fmt(f.bytes)} bytes)`);
    problems.push(`dossier cap: game/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(maxBytes)}); the largest: ${largest.join(', ')}`);
  }

  const index = files.find((f) => f.path === 'index.html');
  if (dirs.includes('index.html')) {
    problems.push('dossier: game/index.html is a directory, not the page');
  } else if (index === undefined) {
    problems.push("dossier: game/index.html is missing (the page a browser opens, at game's root)");
  } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    problems.push(`dossier cap: game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }
}

function scanScreenshots(out: string, limits: DossierCaps, problems: string[]): void {
  const shotsDir = join(out, 'screenshots');
  const maxShots = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
    return;
  }

  const shots = listDir(shotsDir, 'screenshots/', problems)
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();

  if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) {
    problems.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
  }

  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > maxShotBytes) {
      problems.push(`dossier cap: screenshots/${name} is ${fmt(bytes)} bytes (max ${fmt(maxShotBytes)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
}

function describeRefusals(out: string, limits: DossierCaps, err: Error): string {
  const problems: string[] = [];
  try {
    scanGameTree(out, limits, problems);
    scanScreenshots(out, limits, problems);
  } catch {
    // A file vanished mid-scan; fall back to buildDossier's own message.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  const count = problems.length === 1 ? '1 reason' : `${problems.length} reasons`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${count}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
