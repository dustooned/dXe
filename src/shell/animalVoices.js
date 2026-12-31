// Flamingo Express's toys, instead of the wheel's tones: same notes, but the
// animal says it. The files are made by scripts/make-animal-sounds.mjs.
import { getAudioGraph, loadAudio } from './audio.js';
import { ANIMALS, ANIMAL_NOTE } from '../engine/kidVoice.js';

const url = (emotion) => `/assets/flamingo-express/animals/${ANIMALS[emotion]}.wav`;
const LOUD = 0.32;

const charmUrl = (who) => `/assets/flamingo-express/animals/${who}.wav`;

export function preloadAnimals() { [...Object.keys(ANIMALS).map(url), charmUrl('it'), charmUrl('so')].forEach((u) => loadAudio(u)); }

let last = null;   // one animal at a time
let asked = 0;
export async function playAnimal(emotion, frequency, { quiet = false } = {}) {
  const mine = ++asked;
  const buffer = await loadAudio(url(emotion));
  if (mine !== asked) return; // someone else spoke while it loaded
  hushAnimals();
  const { ctx, out } = getAudioGraph();
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = frequency / ANIMAL_NOTE;
  const gain = ctx.createGain();
  gain.gain.value = LOUD * (quiet ? 0.35 : 1);
  src.connect(gain).connect(out);
  src.start();
  src.onended = () => gain.disconnect();
  last = { ctx, src, gain };
}

export function hushAnimals() {
  asked += 1;
  if (!last) return;
  const { ctx, src, gain } = last;
  last = null;
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
  try { src.stop(ctx.currentTime + 0.12); } catch (_) { /* already over */ }
}

// The keychain, as either of them speaks up: IT is hollow plastic, SO squeaks.
export async function playCharm(who) {
  const buffer = await loadAudio(charmUrl(who));
  const { ctx, out } = getAudioGraph();
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = 0.26;
  src.connect(gain).connect(out);
  src.start();
  src.onended = () => gain.disconnect();
}
