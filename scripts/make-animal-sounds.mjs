#!/usr/bin/env node
// The eight toy animals' voices, and the two charms on her keychain, made from scratch: no recordings, nothing
// borrowed. Crunchy on purpose (8 bit, 22 kHz). PLACEHOLDER: to use a real
// recording, save it over the file in public/assets/flamingo-express/animals/
// with its held note at 261.63 Hz (middle C), so it still sings the wheel's tones.
//   node scripts/make-animal-sounds.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { ANIMAL_NOTE } from '../src/engine/kidVoice.js';

const RATE = 22050;
const OUT = 'public/assets/flamingo-express/animals';
let seed = 5;
const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
// A value drawn through [time, value] points.
const curve = (points) => (t) => {
  for (let i = 1; i < points.length; i++) {
    const [t0, a] = points[i - 1]; const [t1, b] = points[i];
    if (t <= t1) return a + (b - a) * Math.max(0, (t - t0) / (t1 - t0));
  }
  return points[points.length - 1][1];
};
// A throat: harmonics of the note, louder near each formant (a mouth shape).
//   pitch(t): times the note. formants(t): [[Hz, width, loudness]...]
function throat({ sec, pitch, loud, formants, breath = 0, rough = () => 1, harmonics = 24 }) {
  const out = new Float32Array(Math.round(sec * RATE));
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const f = ANIMAL_NOTE * pitch(t);
    phase += (f / RATE) * Math.PI * 2;
    const mouth = formants(t);
    let v = 0;
    for (let h = 1; h <= harmonics && h * f < RATE * 0.42; h++) {
      let a = 0.12 / h;
      for (const [hz, width, amp] of mouth) a += amp * Math.exp(-(((h * f - hz) / width) ** 2));
      v += a * Math.sin(phase * h);
    }
    out[i] = (v * rough(t) + noise() * breath) * loud(t);
  }
  return out;
}
const after = (gap, ...clips) => {
  const parts = clips.flatMap((c, i) => (i ? [new Float32Array(Math.round(gap * RATE)), c] : [c]));
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const still = (...f) => () => f;

const bark = () => throat({ sec: 0.17, pitch: curve([[0, 0.8], [0.03, 1], [0.1, 1], [0.17, 0.65]]), loud: curve([[0, 0], [0.01, 1], [0.09, 0.8], [0.17, 0]]),
  formants: still([650, 260, 1], [1250, 320, 0.7]), breath: 0.25 });
const squeak = (up) => throat({ sec: 0.09, pitch: curve([[0, 3.6 * up], [0.03, 4], [0.07, 4], [0.09, 4.4 * up]]), loud: curve([[0, 0], [0.015, 1], [0.06, 0.8], [0.09, 0]]),
  formants: still([1100, 700, 1]), harmonics: 3 });
const ribbit = (sec, p) => throat({ sec, pitch: curve([[0, p], [sec, p * 1.03]]), loud: curve([[0, 0], [0.02, 1], [sec * 0.8, 1], [sec, 0]]),
  formants: still([700, 250, 0.9], [1700, 400, 0.7]), rough: (t) => ((t * 42) % 1 < 0.55 ? 1 : 0.08) });

// Something empty being tapped: a few loose resonances that die at once.
function knock(p) {
  const out = new Float32Array(Math.round(0.13 * RATE));
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    for (const [hz, amp, ring] of [[392, 1, 0.035], [905, 0.6, 0.02], [1710, 0.35, 0.01]]) out[i] += amp * Math.exp(-t / ring) * Math.sin(t * Math.PI * 2 * hz * p);
    if (t < 0.004) out[i] += noise() * 0.6;
  }
  return out;
}

const ANIMALS = {
  dog: after(0.07, bark(), bark()),
  // Up into the note, a flutter down the trunk, and off.
  elephant: throat({ sec: 0.85, pitch: curve([[0, 0.6], [0.12, 1], [0.65, 1], [0.85, 0.75]]), loud: curve([[0, 0], [0.06, 0.8], [0.3, 1], [0.65, 0.8], [0.85, 0]]),
    formants: still([900, 350, 1], [1900, 600, 0.9], [3100, 700, 0.5]), breath: 0.12, rough: (t) => 0.75 + 0.25 * Math.sin(t * Math.PI * 2 * 27) }),
  mouse: after(0.05, squeak(1), squeak(1.05), squeak(1.1)),
  frog: after(0.04, ribbit(0.13, 0.8), ribbit(0.24, 1)),
  whale: throat({ sec: 1.5, pitch: (t) => curve([[0, 0.55], [0.5, 1], [1.05, 1], [1.5, 0.7]])(t) * (1 + 0.012 * Math.sin(t * 32)), loud: curve([[0, 0], [0.35, 0.9], [1, 1], [1.5, 0]]),
    formants: still([300, 200, 1]), harmonics: 4 }),
  // Ee - ah - oo.
  cat: throat({ sec: 0.7, pitch: curve([[0, 0.85], [0.12, 1], [0.48, 1], [0.7, 0.75]]), loud: curve([[0, 0], [0.08, 0.7], [0.3, 1], [0.7, 0]]),
    formants: (t) => [[curve([[0, 350], [0.25, 950], [0.7, 400]])(t), 220, 1], [curve([[0, 2300], [0.25, 1700], [0.7, 900]])(t), 350, 0.7]], breath: 0.03 }),
  // An octave down: the same note, on a bigger animal.
  bull: throat({ sec: 1, pitch: curve([[0, 0.42], [0.18, 0.5], [0.75, 0.5], [1, 0.4]]), loud: curve([[0, 0], [0.12, 0.9], [0.7, 1], [1, 0]]),
    formants: (t) => [[curve([[0, 250], [0.3, 520], [1, 330]])(t), 170, 1], [900, 260, 0.4]], breath: 0.04 }),
  // The keychain (not on the wheel). IT: two knocks on hollow plastic.
  it: after(0.045, knock(1), knock(1.19)),
  // SO: the squeaker inside, pressed and let go.
  so: after(0.03, throat({ sec: 0.13, pitch: curve([[0, 2.4], [0.09, 3.4], [0.13, 3.2]]), loud: curve([[0, 0], [0.02, 1], [0.13, 0.1]]), formants: still([950, 500, 1], [2600, 700, 0.5]), breath: 0.08, harmonics: 6 }),
    throat({ sec: 0.12, pitch: curve([[0, 2.9], [0.12, 2.1]]), loud: curve([[0, 0], [0.02, 0.5], [0.12, 0]]), formants: still([950, 500, 1]), breath: 0.2, harmonics: 4 })),
  // Nobody knows what a worm says. A small wet wiggle.
  worm: throat({ sec: 0.5, pitch: (t) => 1 + 0.16 * Math.sin(t * Math.PI * 2 * 11), loud: (t) => curve([[0, 0], [0.03, 1], [0.35, 0.8], [0.5, 0]])(t) * (0.55 + 0.45 * Math.sin(t * Math.PI * 2 * 11)),
    formants: still([500, 260, 0.9]), harmonics: 5 }),
};

mkdirSync(OUT, { recursive: true });
for (const [name, clip] of Object.entries(ANIMALS)) {
  const peak = clip.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const b = Buffer.alloc(44 + clip.length);
  b.write('RIFF', 0); b.writeUInt32LE(36 + clip.length, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34);
  b.write('data', 36); b.writeUInt32LE(clip.length, 40);
  clip.forEach((v, i) => { b[44 + i] = Math.max(0, Math.min(255, Math.round(128 + (v / peak) * 120))); });
  writeFileSync(`${OUT}/${name}.wav`, b);
}
console.log(`wrote ${Object.keys(ANIMALS).length} sounds to ${OUT}`);
