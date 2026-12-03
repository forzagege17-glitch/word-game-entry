// Tidewords rules and state: three rounds against a rising tide. The tide is the clock;
// every forged word pushes it down, longer words and streaks push harder. This module is
// pure state plus a step function, so screenshot scenes can replay real play headlessly.
import { DICTIONARY } from './words.js';
import { areNeighbours, dealGrid, findWords, pathWord, waveRow } from './grid.js';
import { makeRng } from './random.js';

export const ROUNDS = [
  { name: 'Calm', target: 600, tideSpeed: 0.0072, waveEvery: 30 },
  { name: 'Swell', target: 950, tideSpeed: 0.0098, waveEvery: 25 },
  { name: 'Storm', target: 1300, tideSpeed: 0.0130, waveEvery: 20 },
];

export const HINT_COST = 40;
export const SHUFFLES_PER_ROUND = 2;

const BASE_POINTS = { 3: 30, 4: 60, 5: 100, 6: 150, 7: 210, 8: 280 };

/** Points for a word before the streak multiplier. */
export function basePoints(word) {
  return BASE_POINTS[Math.min(word.length, 8)] ?? 30;
}

/** Score multiplier from the current streak (streak 0 = x1.0, capped at x2.5). */
export function streakMultiplier(streak) {
  return Math.min(1 + streak * 0.25, 2.5);
}

/** A fresh game at the start overlay. */
export function newGame(seed) {
  return {
    seed,
    rng: makeRng(seed),
    screen: 'start', // start | play | roundEnd | final
    paused: false,
    roundIndex: 0,
    score: 0,
    roundScore: 0,
    grid: [],
    findable: [],
    path: [],
    found: [], // { word, points } this round, newest last
    foundSet: new Set(),
    allFound: [], // every word forged this game
    tide: 0.12,
    streak: 0,
    bestStreak: 0,
    bestWord: '',
    shufflesLeft: SHUFFLES_PER_ROUND,
    waveTimer: ROUNDS[0].waveEvery,
    hintCell: -1,
    hintTimer: 0,
    feedback: { kind: 'info', text: 'Spell a word of 3+ letters.' },
    banner: '',
    bannerTimer: 0,
    lastForged: [],
    lastSplash: [],
    lastWaved: [],
    roundWon: false,
    roundBonus: 0,
    elapsed: 0,
  };
}

function setFeedback(state, kind, text) {
  state.feedback = { kind, text };
}

function setBanner(state, text, seconds = 1.6) {
  state.banner = text;
  state.bannerTimer = seconds;
}

/** Deal the current round's board and reset its counters. */
export function startRound(state, roundIndex) {
  state.roundIndex = roundIndex;
  state.screen = 'play';
  state.paused = false;
  state.roundScore = 0;
  state.path = [];
  state.found = [];
  state.foundSet = new Set();
  state.tide = 0.12;
  state.streak = 0;
  state.shufflesLeft = SHUFFLES_PER_ROUND;
  state.waveTimer = ROUNDS[roundIndex].waveEvery;
  state.hintCell = -1;
  state.hintTimer = 0;
  state.lastForged = [];
  state.lastSplash = [];
  state.lastWaved = [];
  state.roundWon = false;
  state.roundBonus = 0;
  const dealt = dealGrid(state.rng, 14 + roundIndex * 2);
  state.grid = dealt.grid;
  state.findable = dealt.findable;
  setFeedback(state, 'info', `Round ${roundIndex + 1} — ${ROUNDS[roundIndex].name}. Reach ${ROUNDS[roundIndex].target} before the tide tops the board!`);
  setBanner(state, `ROUND ${roundIndex + 1} · ${ROUNDS[roundIndex].name.toUpperCase()}`);
}

/** Begin a whole game from the start overlay. */
export function startGame(state) {
  state.score = 0;
  state.allFound = [];
  state.bestStreak = 0;
  state.bestWord = '';
  state.elapsed = 0;
  startRound(state, 0);
}

function endRound(state, won) {
  state.roundWon = won;
  state.roundBonus = won ? Math.round((1 - state.tide) * 200) : 0;
  state.score += state.roundBonus;
  state.roundScore += state.roundBonus;
  state.screen = state.roundIndex >= ROUNDS.length - 1 ? 'final' : 'roundEnd';
  setBanner(state, won ? 'TIDE TURNED!' : 'THE TIDE WINS…', 2.2);
}

/**
 * Advance time: the tide rises, waves roll in, timers tick. Returns an event tag
 * ('wave', 'roundEnd', '') so the caller can play sounds.
 */
export function step(state, dt) {
  if (state.screen !== 'play' || state.paused) return '';
  state.elapsed += dt;
  if (state.bannerTimer > 0) state.bannerTimer -= dt;
  if (state.hintTimer > 0) {
    state.hintTimer -= dt;
    if (state.hintTimer <= 0) state.hintCell = -1;
  }
  const round = ROUNDS[state.roundIndex];
  state.tide += round.tideSpeed * dt;
  state.waveTimer -= dt;
  let event = '';
  if (state.waveTimer <= 0) {
    state.waveTimer = round.waveEvery;
    const waved = waveRow(state.rng, state.grid);
    state.grid = waved.grid;
    state.lastWaved = waved.changed;
    state.path = state.path.filter((i) => !waved.changed.includes(i));
    state.findable = findWords(state.grid);
    setBanner(state, 'WAVE! NEW LETTERS ASHORE');
    event = 'wave';
  }
  if (state.tide >= 1) {
    state.tide = 1;
    endRound(state, false);
    return 'roundEnd';
  }
  return event;
}

/** Extend, start or trim the letter path with a clicked cell. */
export function touchCell(state, index) {
  if (state.screen !== 'play' || state.paused) return;
  const at = state.path.indexOf(index);
  if (at !== -1) {
    state.path = state.path.slice(0, at + 1);
    return;
  }
  if (state.path.length === 0 || areNeighbours(state.path[state.path.length - 1], index)) {
    state.path = [...state.path, index];
    state.hintCell = -1;
  }
}

/** Remove the last letter of the path. */
export function undoStep(state) {
  state.path = state.path.slice(0, -1);
}

/** Clear the path. */
export function clearPath(state) {
  state.path = [];
}

/**
 * Forge the current path as a word. Returns 'forged' | 'again' | 'splash' | 'short' | 'roundEnd'.
 */
export function forgeWord(state) {
  if (state.screen !== 'play' || state.paused) return 'short';
  const word = pathWord(state.grid, state.path);
  if (word.length < 3) {
    setFeedback(state, 'bad', 'Words need at least 3 letters.');
    return 'short';
  }
  if (state.foundSet.has(word)) {
    setFeedback(state, 'info', `${word} is already forged this round.`);
    state.path = [];
    return 'again';
  }
  if (!DICTIONARY.has(word)) {
    state.streak = 0;
    state.tide = Math.min(1, state.tide + 0.015);
    state.lastSplash = [...state.path];
    setFeedback(state, 'bad', `${word} is not in the word list — splash! The tide creeps up.`);
    state.path = [];
    return 'splash';
  }
  const points = Math.round(basePoints(word) * streakMultiplier(state.streak));
  state.score += points;
  state.roundScore += points;
  state.found.push({ word, points });
  state.foundSet.add(word);
  state.allFound.push(word);
  if (word.length > state.bestWord.length) state.bestWord = word;
  state.lastForged = [...state.path];
  state.path = [];
  state.streak += 1;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  const push = 0.02 + (word.length - 2) * 0.045;
  state.tide = Math.max(0.02, state.tide - push);
  setFeedback(state, 'good', `${word} forged for ${points} points — the tide falls back!`);
  if (state.streak >= 3) setBanner(state, `STREAK ×${streakMultiplier(state.streak).toFixed(2).replace(/0$/, '')}`);
  if (state.roundScore >= ROUNDS[state.roundIndex].target) {
    endRound(state, true);
    return 'roundEnd';
  }
  return 'forged';
}

/** Buy a hint: glow the first letter of a findable word not yet forged. */
export function useHint(state) {
  if (state.screen !== 'play' || state.paused) return false;
  const candidates = state.findable.filter((f) => !state.foundSet.has(f.word));
  if (candidates.length === 0) {
    setFeedback(state, 'info', 'No new words hide in this board — try Shuffle.');
    return false;
  }
  state.score = Math.max(0, state.score - HINT_COST);
  state.roundScore = Math.max(0, state.roundScore - HINT_COST);
  state.tide = Math.min(1, state.tide + 0.01);
  const choice = candidates[Math.floor(state.rng() * candidates.length)];
  state.hintCell = choice.path[0];
  state.hintTimer = 2.4;
  setFeedback(state, 'info', `Hint: a ${choice.word.length}-letter word starts at the glowing tile.`);
  return true;
}

/** Redeal the board, keeping forged words; the tide rises a little for the favour. */
export function useShuffle(state) {
  if (state.screen !== 'play' || state.paused || state.shufflesLeft <= 0) return false;
  state.shufflesLeft -= 1;
  state.tide = Math.min(1, state.tide + 0.03);
  state.path = [];
  state.hintCell = -1;
  const dealt = dealGrid(state.rng, 14);
  state.grid = dealt.grid;
  state.findable = dealt.findable;
  setBanner(state, 'FRESH BOARD!');
  setFeedback(state, 'info', `New letters dealt. Shuffles left: ${state.shufflesLeft}.`);
  return true;
}

/** The end-of-game rank title for a final score. */
export function rankTitle(score) {
  if (score >= 3400) return 'Word Tsunami';
  if (score >= 2600) return 'Tidecaller';
  if (score >= 1900) return 'Reef Runner';
  if (score >= 1200) return 'Beachcomber';
  if (score >= 600) return 'Puddle Hopper';
  return 'Driftwood';
}
