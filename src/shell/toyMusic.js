// Flamingo Express's music, played live from the notes below: a child's piano
// for the title, a toy box for walking around. The toy box winds down and the
// lake's own ambience is left; after a while somebody winds it up again.
// All original tunes, PLACEHOLDER until the artist has theirs.
// Everything runs on the audio clock through the master output, so volume,
// mute and the sideways pause apply.
import { getAudioGraph, noteToFrequency, startAmbient, stopAmbient } from './audio.js';
import { pianoNote, boxNote } from './toyVoices.js';
import { TITLE_TUNE, TOY_TUNE } from './toyTunes.js';

const LAKE = '/assets/lake-ulysses/audio/lk_01.mp3';
const SONGS = {
  // rest: seconds of quiet (or ambience) before it comes round again
  title: { tune: TITLE_TUNE, voice: pianoNote, rest: 1.5 },
  walk: { tune: TOY_TUNE, voice: boxNote, rest: 26, ambient: LAKE },
};

let current = null; // { name, bus, timer }

export function playToyMusic(name) {
  if (current?.name === name) return;
  stopToyMusic();
  if (!name) return;
  const song = SONGS[name];
  const { ctx, out } = getAudioGraph();
  const bus = ctx.createGain();
  bus.connect(out);
  const beat = 60 / song.tune.bpm;
  const notes = song.tune.parts.flat().sort((a, b) => a.at - b.at);
  const me = { name, bus, timer: 0 };
  current = me;
  let start = ctx.currentTime + 0.3;
  let i = 0;
  let ambientOn = false;
  // Book the next half second of notes, five times a second.
  const book = () => {
    while (current === me && start + notes[i].at * beat < ctx.currentTime + 0.5) {
      // Notes missed while the tab was asleep are skipped, not played all at once.
      const at = start + notes[i].at * beat;
      if (at > ctx.currentTime - 0.1) song.voice(ctx, bus, noteToFrequency(notes[i].note), Math.max(ctx.currentTime, at));
      i += 1;
      if (i === notes.length) { i = 0; start += song.tune.beats * beat + song.rest; }
    }
    // Once the box has wound down the first time, the lake is there under it.
    if (song.ambient && !ambientOn && start > ctx.currentTime + 1 && i === 0 && ctx.currentTime > start - song.rest) {
      ambientOn = true;
      startAmbient(song.ambient).catch(() => {}); // no file: just the toy box
    }
  };
  me.timer = setInterval(book, 200);
  book();
}

export function stopToyMusic() {
  if (!current) return;
  const { bus, timer, name } = current;
  current = null;
  clearInterval(timer);
  if (SONGS[name].ambient) stopAmbient();
  const { ctx } = getAudioGraph();
  bus.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
  setTimeout(() => bus.disconnect(), 900);
}
