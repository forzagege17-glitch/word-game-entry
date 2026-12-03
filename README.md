# TIDEWORDS — outspell the rising tide

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/forzagege17-glitch/word-game-entry/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/forzagege17-glitch/word-game-entry/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A small word game for the make.fun bounty **"Build a Word Game People Want to Play"**.

The sea is rising over a 5×5 board of letters. Spell words by linking neighbouring
tiles (diagonals count) and forge them: every forged word pushes the tide down, longer
words push harder, and a streak multiplies your score up to ×2.5. Reach each round's
target before the tide tops the board — Calm, Swell, then Storm. Waves periodically
swap the bottom row for fresh letters, hints glow a starting tile for 40 points, and
two shuffles per round redeal the board at the cost of a little tide.

**The twist:** the sea itself is the clock. There is no timer bar to watch — the water
climbing your letter board is the pressure, and your vocabulary is the only thing
holding it back.

## Play

Open `game/index.html` in a desktop browser (no install, no network), or serve it:

```sh
node serve.ts   # http://localhost:8080
```

Controls: click or drag across neighbouring letters, then **Forge word** — or type
letters on the keyboard, **Enter** to forge, **Backspace** to undo, **Escape** to clear.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json` with the
vendored make.fun library, exactly as the grader's gate rebuilds it.

## Layout

- `game/src/words.js` — the dictionary the game judges by
- `game/src/grid.js` — dealing boards seeded with real words, path rules, the solver behind hints
- `game/src/game.js` — rounds, tide, scoring, streaks (pure state + step, replayable headlessly)
- `game/src/render.js` — tiles, water, path line, HUD, overlays
- `game/src/input.js` — pointer and keyboard play
- `game/src/audio.js` — WebAudio sound effects, no audio files
- `game/src/shots.js` — the `?shot=` scenes the screenshots are taken from, played by a solver autopilot
