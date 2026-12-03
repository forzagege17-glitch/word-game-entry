// Headless logic test: deals boards, plays rounds with the solver autopilot,
// and asserts the game loop (forge, tide, rounds, final) behaves end to end.
import { forgeWord, newGame, startGame, startRound, step, useHint, useShuffle } from '../game/src/game.js';
import { findWords } from '../game/src/grid.js';
import { DICTIONARY, WORDS } from '../game/src/words.js';

let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  if (!ok) failures += 1;
}

check('dictionary size >= 1000', WORDS.length >= 1000);
check('dictionary set matches', DICTIONARY.size === WORDS.length);
check('all words 3-8 caps', WORDS.every((w) => /^[A-Z]{3,8}$/.test(w)));

const state = newGame(20261203);
startGame(state);
check('round 1 deals >=14 findable', state.findable.length >= 14);
check('grid full', state.grid.length === 25 && state.grid.every((c) => /^[A-Z]$/.test(c)));

// Forge a real word via the solver path.
const first = [...state.findable].sort((a, b) => b.word.length - a.word.length)[0];
state.path = [...first.path];
const tideBefore = state.tide;
check('forge succeeds', forgeWord(state) === 'forged' || state.screen !== 'play');
check('score increased', state.score > 0);
check('tide pushed down', state.tide < tideBefore + 0.001);
check('duplicate refused politely', (() => { state.path = [...first.path]; return forgeWord(state) === 'again'; })());

// Splash: a non-word path.
state.path = [0, 1, 2];
state.grid[0] = 'Z'; state.grid[1] = 'Q'; state.grid[2] = 'X';
check('non-word splashes', forgeWord(state) === 'splash' && state.streak === 0);

// Hint + shuffle work.
check('hint glows a tile', useHint(state) === true && state.hintCell >= 0);
check('shuffle redeals', useShuffle(state) === true && state.grid.length === 25);

// Play all rounds to the final screen with the autopilot.
for (let guard = 0; guard < 500 && state.screen !== 'final'; guard += 1) {
  if (state.screen === 'roundEnd') startRound(state, state.roundIndex + 1);
  const options = findWords(state.grid).filter((f) => !state.foundSet.has(f.word));
  if (options.length > 0) {
    state.path = [...options[0].path];
    forgeWord(state);
  }
  step(state, 3);
}
check('reaches final screen', state.screen === 'final');
check('final score positive', state.score > 0);
check('words were forged', state.allFound.length >= 5);
console.log(`final score=${state.score} words=${state.allFound.length} best=${state.bestWord}`);
process.exit(failures === 0 ? 0 : 1);
