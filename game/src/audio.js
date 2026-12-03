// Sound effects from WebAudio oscillators only: no audio files, no network.
// Every forged word rings a little higher than the last, so a streak is audible.

let context = null;
let enabled = true;

function ctx() {
  if (context === null) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, duration, type = 'sine', gain = 0.12) {
  const audio = ctx();
  if (!audio || !enabled) return;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  const t0 = audio.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(amp).connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

/** A soft blip as a letter joins the path; pitch climbs with path length. */
export function playSelect(pathLength) {
  tone(380 + pathLength * 55, 0, 0.09, 'triangle', 0.07);
}

/** A bright arpeggio for a forged word; longer words and streaks ring higher. */
export function playForge(wordLength, streak) {
  const base = 440 * Math.pow(2, Math.min(streak, 8) / 12);
  const notes = Math.min(3 + wordLength - 3, 6);
  for (let i = 0; i < notes; i += 1) {
    tone(base * Math.pow(2, i / 6), i * 0.055, 0.22, 'sine', 0.11);
  }
}

/** A dull splash for a word the dictionary refuses. */
export function playSplash() {
  tone(150, 0, 0.16, 'sawtooth', 0.05);
  tone(105, 0.05, 0.2, 'sawtooth', 0.04);
}

/** A low swell as a wave rolls through the bottom row. */
export function playWave() {
  tone(196, 0, 0.4, 'sine', 0.09);
  tone(262, 0.12, 0.4, 'sine', 0.08);
  tone(330, 0.24, 0.45, 'sine', 0.07);
}

/** The round-clear fanfare. */
export function playRoundClear() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.3, 'triangle', 0.12));
}

/** Turn sound on or off; returns the new state. */
export function setSound(on) {
  enabled = on;
  return enabled;
}
