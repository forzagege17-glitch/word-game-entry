// Tidewords boot: wires the state, renderer, input and sound into one playable loop.
// With ?shot=cover|howto|storm|end it stages a frozen screenshot scene instead of live play.
import {
  clearPath, forgeWord, newGame, startGame, startRound, step, undoStep, useHint, useShuffle,
} from './game.js';
import { initRender, render, tickRender } from './render.js';
import { endDrag, keyInput, tilePointer } from './input.js';
import { playForge, playRoundClear, playSplash, playWave, setSound } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 20261203) || 20261203;
const shot = params.get('shot');
const state = newGame(seed);
let soundOn = true;

function onForge() {
  const streakBefore = state.streak;
  const result = forgeWord(state);
  if (result === 'forged') playForge(state.lastForged.length, streakBefore);
  else if (result === 'splash') playSplash();
  else if (result === 'roundEnd') { playForge(state.lastForged.length, streakBefore); playRoundClear(); }
}

initRender((index, phase) => tilePointer(state, index, phase));
document.addEventListener('pointerup', endDrag);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Backspace') event.preventDefault();
  const action = keyInput(state, event.key);
  if (action === 'forge') onForge();
});

document.getElementById('btn-forge').addEventListener('click', onForge);
document.getElementById('btn-undo').addEventListener('click', () => undoStep(state));
document.getElementById('btn-clear').addEventListener('click', () => clearPath(state));
document.getElementById('btn-hint').addEventListener('click', () => useHint(state));
document.getElementById('btn-shuffle').addEventListener('click', () => useShuffle(state));
document.getElementById('btn-pause').addEventListener('click', () => { state.paused = !state.paused; });
document.getElementById('btn-sound').addEventListener('click', () => {
  soundOn = setSound(!soundOn);
});
document.getElementById('overlay-btn').addEventListener('click', () => {
  if (state.screen === 'start' || state.screen === 'final') startGame(state);
  else if (state.screen === 'roundEnd') startRound(state, state.roundIndex + 1);
});

if (shot) {
  stageShot(shot, state);
  render(state, soundOn);
  requestAnimationFrame(() => {
    render(state, soundOn);
    window.__shotReady = true;
  });
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const event = step(state, dt);
    if (event === 'wave') playWave();
    if (event === 'roundEnd') playRoundClear();
    tickRender(dt);
    render(state, soundOn);
    requestAnimationFrame(frame);
  }
  render(state, soundOn);
  requestAnimationFrame(frame);
}
