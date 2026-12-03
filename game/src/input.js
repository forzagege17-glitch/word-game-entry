// Player input: click or drag across tiles, or type letters on the keyboard.
// Every route ends in the same path the Forge button judges, so feedback is identical.
import { areNeighbours } from './grid.js';
import { clearPath, touchCell, undoStep } from './game.js';
import { playSelect } from './audio.js';

let dragging = false;

/** Wire pointer input on the tiles; returns nothing (render owns the tile elements). */
export function tilePointer(state, index, phase) {
  if (phase === 'down') {
    dragging = true;
    touchCell(state, index);
    playSelect(state.path.length);
  } else if (phase === 'enter' && dragging) {
    const before = state.path.length;
    touchCell(state, index);
    if (state.path.length !== before) playSelect(state.path.length);
  }
}

/** Stop drag-selection when the pointer is released anywhere. */
export function endDrag() {
  dragging = false;
}

/**
 * Keyboard play: a letter extends the path to a matching neighbouring tile (or starts
 * one), Enter forges, Backspace undoes a letter, Escape clears. Returns an action tag
 * for the caller: 'forge' | 'select' | ''.
 */
export function keyInput(state, key) {
  if (state.screen !== 'play' || state.paused) return '';
  if (key === 'Enter') return 'forge';
  if (key === 'Backspace') { undoStep(state); return 'select'; }
  if (key === 'Escape') { clearPath(state); return 'select'; }
  if (!/^[a-zA-Z]$/.test(key)) return '';
  const letter = key.toUpperCase();
  const head = state.path[state.path.length - 1];
  const candidates = state.grid
    .map((cell, index) => ({ cell, index }))
    .filter(({ cell, index }) =>
      cell === letter &&
      !state.path.includes(index) &&
      (head === undefined || areNeighbours(head, index)));
  if (candidates.length === 0) return '';
  touchCell(state, candidates[0].index);
  playSelect(state.path.length);
  return 'select';
}
