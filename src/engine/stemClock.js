// Bar math for stem music (shell/stemMusic.js): pure numbers, no audio, so
// it can be tested with a fake clock (scripts/test-music.mjs).
//
// Every stage loop of an NPC's battle song is the same bars of the same song
// with more layers on, so a stage change never restarts the song: the next
// loop comes in on the next bar line at the point the old one had reached.

// Seconds in one bar.
export const barSeconds = (bpm, beatsPerBar = 4) => (60 / bpm) * beatsPerBar;

// The first bar line at or after `now + lead` (lead: time to schedule it),
// counting bars from `t0`, when the loops started.
export function nextBarTime(t0, now, barSec, lead = 0.05) {
  const bars = Math.ceil((now + lead - t0) / barSec - 1e-9);
  return t0 + Math.max(0, bars) * barSec;
}

// Where in a loop of `loopSec` the song is at time `t`.
export function loopOffset(t0, t, loopSec) {
  const o = (t - t0) % loopSec;
  return o < 0 ? o + loopSec : o;
}

// The stage for a number of answers given: one step per answer, held at the last.
export const stageFor = (answers, stages) => Math.max(0, Math.min(stages - 1, answers));

// Whether the secret layer should be on: in at `joinsAt` closeness, out only
// once closeness drops below `joinsAt - hysteresis` (so it doesn't flicker).
export function secretWanted(on, closeness, joinsAt, hysteresis) {
  if (!on && closeness >= joinsAt) return true;
  if (on && closeness < joinsAt - hysteresis) return false;
  return on;
}
