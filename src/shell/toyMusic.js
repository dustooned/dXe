// Flamingo Express's music, played live from the notes in toyTunes.js.
// One thing at a time, never one over another:
//   title    a child's piano, round and round
//   lake     Chapter 1's ambience, for walking around
//   reward   the toy box, a few bars, when she does something good. The lake
//            steps out for it and comes back after.
// All original tunes, PLACEHOLDER until the artist has theirs.
// Everything runs on the audio clock through the master output, so volume,
// mute and the sideways pause apply.
import { getAudioGraph, noteToFrequency, startAmbient, stopAmbient, restAmbient } from './audio.js';
import { pianoNote, boxNote } from './toyVoices.js';
import { TITLE_TUNE, TOY_TUNE } from './toyTunes.js';

const LAKE = '/assets/lake-ulysses/audio/lk_01.mp3';
const REST = 1.5; // seconds of quiet before the title tune comes round again

let current = null; // { name, stop }
let box = null;     // the toy box, while it's playing

// Plays a tune on its own bus. -> stop()
function play(tune, voice, { loop = false } = {}) {
  const { ctx, out } = getAudioGraph();
  const bus = ctx.createGain();
  bus.connect(out);
  const beat = 60 / tune.bpm;
  const notes = tune.parts.flat().sort((a, b) => a.at - b.at);
  let start = ctx.currentTime + 0.15;
  let i = 0;
  let timer = 0;
  // Book the next half second of notes, five times a second.
  const book = () => {
    while (i < notes.length && start + notes[i].at * beat < ctx.currentTime + 0.5) {
      // Notes missed while the tab was asleep are skipped, not played all at once.
      const at = start + notes[i].at * beat;
      if (at > ctx.currentTime - 0.1) voice(ctx, bus, noteToFrequency(notes[i].note), Math.max(ctx.currentTime, at));
      i += 1;
      if (i === notes.length && loop) { i = 0; start += tune.beats * beat + REST; }
    }
    if (i === notes.length) clearInterval(timer);
  };
  timer = setInterval(book, 200);
  book();
  return () => {
    clearInterval(timer);
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
    setTimeout(() => bus.disconnect(), 600);
  };
}

// 'title', 'lake', or null for quiet. The same one again carries on.
export function playToyMusic(name) {
  if (current?.name === name) return;
  stopToyMusic();
  if (name === 'title') current = { name, stop: play(TITLE_TUNE, pianoNote, { loop: true }) };
  if (name === 'lake') {
    current = { name, stop: stopAmbient };
    startAmbient(LAKE).catch(() => {}); // no file: just quiet
  }
}

// She did something good. Again before it's done starts it over, not twice.
export function playReward() {
  box?.();
  restAmbient((TOY_TUNE.beats * 60) / TOY_TUNE.bpm + 1);
  box = play(TOY_TUNE, boxNote);
}

export function stopToyMusic() {
  if (box) restAmbient(0);
  box?.();
  box = null;
  current?.stop();
  current = null;
}
