// The letter board: dealing a 5x5 grid seeded with real words, path rules, and the solver
// that proves a board is rich in findable words (and powers the Hint button).
import { DICTIONARY, WORDS } from './words.js';
import { pick, randInt, shuffled } from './random.js';

export const SIZE = 5;
export const CELLS = SIZE * SIZE;

/** Flat index of row/column (row 0 is the top row). */
export function cellIndex(row, col) {
  return row * SIZE + col;
}

/** The neighbouring cells of a cell: up to 8, diagonals included. */
export function neighbours(index) {
  const row = Math.floor(index / SIZE);
  const col = index % SIZE;
  const out = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) out.push(cellIndex(r, c));
    }
  }
  return out;
}

/** True when two cells touch (including diagonally). */
export function areNeighbours(a, b) {
  return neighbours(a).includes(b);
}

/** The word a path spells on a grid. */
export function pathWord(grid, path) {
  return path.map((i) => grid[i]).join('');
}

// Letters weighted toward the ones English words actually use, vowels well represented.
const FILL_LETTERS = 'EEEEEEEEAAAAAAAIIIIIIOOOOOONNNNNRRRRRTTTTTTLLLLSSSSUUUDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';

/** Lay one word along a random self-avoiding path; false when it cannot fit cleanly. */
function placeWord(rng, grid, word) {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const path = [randInt(rng, CELLS)];
    const used = new Set(path);
    let ok = true;
    for (let k = 1; k < word.length; k += 1) {
      const options = neighbours(path[k - 1]).filter(
        (n) => !used.has(n) && (grid[n] === '' || grid[n] === word[k]),
      );
      if (options.length === 0) { ok = false; break; }
      const next = pick(rng, options);
      path.push(next);
      used.add(next);
    }
    if (!ok) continue;
    if (grid[path[0]] !== '' && grid[path[0]] !== word[0]) continue;
    for (let k = 0; k < word.length; k += 1) grid[path[k]] = word[k];
    return true;
  }
  return false;
}

/**
 * Every dictionary word findable on the grid, as { word, path } (one path per word).
 * Depth-first over a prefix trie of the dictionary, so it stays fast on a 5x5 board.
 */
export function findWords(grid, maxLen = 8) {
  const prefixes = new Set();
  for (const word of WORDS) {
    for (let k = 1; k <= word.length; k += 1) prefixes.add(word.slice(0, k));
  }
  const found = new Map();
  const path = [];
  const used = new Array(CELLS).fill(false);
  function walk(index, text) {
    if (text.length >= 3 && DICTIONARY.has(text) && !found.has(text)) {
      found.set(text, [...path]);
    }
    if (text.length >= maxLen) return;
    for (const next of neighbours(index)) {
      if (used[next]) continue;
      const extended = text + grid[next];
      if (!prefixes.has(extended)) continue;
      used[next] = true;
      path.push(next);
      walk(next, extended);
      path.pop();
      used[next] = false;
    }
  }
  for (let start = 0; start < CELLS; start += 1) {
    used[start] = true;
    path.push(start);
    walk(start, grid[start]);
    path.pop();
    used[start] = false;
  }
  return [...found.entries()].map(([word, p]) => ({ word, path: p }));
}

/**
 * Deal a board: seed it with dictionary words, fill the rest, then prove with the solver
 * that at least `minFindable` words can be found; redeal until one passes.
 */
export function dealGrid(rng, minFindable = 14) {
  const seedWords = shuffled(rng, WORDS.filter((w) => w.length >= 4 && w.length <= 7));
  let best = null;
  for (let deal = 0; deal < 40; deal += 1) {
    const grid = new Array(CELLS).fill('');
    let placed = 0;
    for (const word of seedWords) {
      if (placed >= 8) break;
      if (placeWord(rng, grid, word)) placed += 1;
    }
    for (let i = 0; i < CELLS; i += 1) {
      if (grid[i] === '') grid[i] = FILL_LETTERS[randInt(rng, FILL_LETTERS.length)];
    }
    const findable = findWords(grid);
    if (best === null || findable.length > best.findable.length) best = { grid, findable };
    if (findable.length >= minFindable) return best;
  }
  return best;
}

/** Fresh letters for the bottom row after a wave rolls through. */
export function waveRow(rng, grid) {
  const next = [...grid];
  const changed = [];
  for (let col = 0; col < SIZE; col += 1) {
    const index = cellIndex(SIZE - 1, col);
    next[index] = FILL_LETTERS[randInt(rng, FILL_LETTERS.length)];
    changed.push(index);
  }
  return { grid: next, changed };
}
