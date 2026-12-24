// A tiny synthesized vale: warm pad chords, pentatonic plucks, birdsong by
// day, crickets by night, and little fanfares when a task lands. No files,
// no network; the AudioContext wakes on the first key or click.

const CHORDS = [
  [196.0, 246.9, 293.7, 392.0], // G
  [174.6, 220.0, 261.6, 349.2], // F
  [164.8, 196.0, 246.9, 329.6], // E minor colour
  [146.8, 220.0, 293.7, 369.9], // D
];
const SCALE = [392.0, 440.0, 493.9, 587.3, 659.3, 783.99];

export function createAudio() {
  return { ctx: null, master: null, muted: false, chordAt: 0, chordIdx: 0, pluckAt: 0, birdAt: 0 };
}

export function initAudio(G) {
  const A = G.audio;
  if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    A.ctx = new Ctx();
    A.master = A.ctx.createGain();
    A.master.gain.value = A.muted ? 0 : 0.5;
    const warmth = A.ctx.createBiquadFilter();
    warmth.type = 'lowpass'; warmth.frequency.value = 2400;
    A.master.connect(warmth); warmth.connect(A.ctx.destination);
  } catch { /* silence is a fine ambience too */ }
}

function tone(G, freq, { type = 'sine', gain = 0.08, attack = 0.02, decay = 0.6, delay = 0 } = {}) {
  const A = G.audio;
  if (!A.ctx || A.muted) return;
  const t0 = A.ctx.currentTime + delay;
  const osc = A.ctx.createOscillator();
  const env = A.ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  osc.connect(env); env.connect(A.master);
  osc.start(t0); osc.stop(t0 + attack + decay + 0.1);
}

export function updateAudio(G) {
  const A = G.audio;
  if (!A.ctx || A.muted || G.paused) return;
  if (G.t >= A.chordAt) {
    A.chordAt = G.t + 7.5;
    const chord = CHORDS[A.chordIdx++ % CHORDS.length];
    for (const freq of chord) {
      tone(G, freq, { type: 'triangle', gain: 0.028, attack: 2.4, decay: 5.6 });
      tone(G, freq * 2.003, { type: 'sine', gain: 0.008, attack: 2.8, decay: 5.2 });
    }
  }
  if (G.t >= A.pluckAt) {
    A.pluckAt = G.t + 1.6 + Math.random() * 2.6;
    if (Math.random() > 0.3) {
      const note = SCALE[(Math.random() * SCALE.length) | 0];
      tone(G, note, { type: 'sine', gain: 0.045, attack: 0.01, decay: 1.5 });
      tone(G, note * 2, { type: 'sine', gain: 0.012, attack: 0.01, decay: 0.8 });
    }
  }
  if (G.t >= A.birdAt) {
    A.birdAt = G.t + 2.4 + Math.random() * 4.5;
    if (G.darkness < 0.35 && Math.random() > 0.35) {
      const base = 2400 + Math.random() * 900;
      for (let i = 0; i < 3; i++) {
        tone(G, base + i * 260, { gain: 0.016, attack: 0.015, decay: 0.13, delay: i * 0.17 });
      }
    } else if (G.darkness >= 0.35) {
      for (let i = 0; i < 4; i++) {
        tone(G, 4200, { gain: 0.008, attack: 0.01, decay: 0.07, delay: i * 0.11 });
      }
    }
  }
}

export function chime(G, kind = 'pickup') {
  if (kind === 'pickup') {
    tone(G, 1046.5, { gain: 0.07, decay: 0.9 });
    tone(G, 1568.0, { gain: 0.05, decay: 1.1, delay: 0.09 });
  } else if (kind === 'quest') {
    [523.3, 659.3, 784.0, 1046.5].forEach((f, i) =>
      tone(G, f, { type: 'triangle', gain: 0.075, decay: 1.4, delay: i * 0.13 }));
  } else if (kind === 'beacon') {
    tone(G, 196.0, { type: 'triangle', gain: 0.11, attack: 0.05, decay: 2.2 });
    tone(G, 392.0, { gain: 0.06, decay: 2.0, delay: 0.1 });
    tone(G, 587.3, { gain: 0.045, decay: 1.8, delay: 0.22 });
  } else if (kind === 'talk') {
    tone(G, 659.3, { gain: 0.04, decay: 0.35 });
    tone(G, 880.0, { gain: 0.032, decay: 0.45, delay: 0.08 });
  } else if (kind === 'mount') {
    tone(G, 329.6, { type: 'triangle', gain: 0.06, decay: 0.5 });
    tone(G, 493.9, { type: 'triangle', gain: 0.05, decay: 0.7, delay: 0.1 });
  }
}

export function toggleMute(G) {
  const A = G.audio;
  A.muted = !A.muted;
  if (A.master) A.master.gain.value = A.muted ? 0 : 0.5;
  return A.muted;
}
