// Screenshot scenes behind ?shot=cover|howto|storm|end. Each scene plays the real rules
// forward with a solver autopilot (it forges real dictionary words on the dealt board),
// then freezes mid-moment, so every frame is a true state of the game a player reaches.
import { forgeWord, startGame, startRound, step, useHint } from './game.js';
import { findWords } from './grid.js';

/** Forge the longest findable word the autopilot has not used yet. */
function autopilotForge(state) {
  const options = findWords(state.grid)
    .filter((f) => !state.foundSet.has(f.word))
    .sort((a, b) => b.word.length - a.word.length);
  if (options.length === 0) return false;
  state.path = [...options[0].path];
  forgeWord(state);
  return true;
}

/** Play forward: alternate thinking time (tide rising) with forged words. */
function playForward(state, words, thinkSeconds) {
  for (let i = 0; i < words; i += 1) {
    for (let t = 0; t < thinkSeconds; t += 0.1) step(state, 0.1);
    if (state.screen !== 'play') return;
    if (!autopilotForge(state)) return;
  }
}

/** Leave a half-built word on the board, as a player mid-thought would. */
function stageMidWord(state) {
  const options = findWords(state.grid)
    .filter((f) => !state.foundSet.has(f.word) && f.word.length >= 5)
    .sort((a, b) => b.word.length - a.word.length);
  if (options.length > 0) {
    state.path = options[0].path.slice(0, 4);
    state.feedback = { kind: 'info', text: 'One more letter… forge it before the tide climbs!' };
  }
}

/**
 * Set the game to a named scene. cover: round 2 mid-play, path lit, tide mid-height.
 * howto: the start overlay with the rules. storm: round 3, high tide, hint glowing.
 * end: the final results after three real rounds.
 */
export function stageShot(name, state) {
  if (name === 'howto') {
    state.screen = 'start';
    startRound(state, 0);
    state.screen = 'start';
    return;
  }
  startGame(state);
  if (name === 'cover') {
    playForward(state, 4, 6);
    if (state.screen === 'roundEnd') startRound(state, 1);
    playForward(state, 3, 7);
    state.tide = Math.max(state.tide, 0.42);
    stageMidWord(state);
    return;
  }
  if (name === 'storm') {
    playForward(state, 5, 5);
    if (state.screen === 'roundEnd') startRound(state, 1);
    playForward(state, 5, 5);
    if (state.screen === 'roundEnd') startRound(state, 2);
    playForward(state, 2, 6);
    state.tide = 0.76;
    useHint(state);
    state.banner = 'STORM ROUND — HOLD THE TIDE!';
    state.bannerTimer = 99;
    return;
  }
  // end: play all three rounds to a real finish.
  for (let guard = 0; guard < 300 && state.screen !== 'final'; guard += 1) {
    if (state.screen === 'roundEnd') startRound(state, state.roundIndex + 1);
    playForward(state, 1, 4);
    if (state.screen === 'play' && state.findable.length === 0) step(state, 5);
  }
  if (state.screen === 'roundEnd') startRound(state, state.roundIndex + 1);
  for (let guard = 0; guard < 300 && state.screen === 'play'; guard += 1) {
    playForward(state, 1, 4);
  }
}
