// The portrait as a bad signal: someone wearing a mask (engine/masks.js) shows
// one color, and the real one comes through in a band.
//
//   hint    one band of the real color drifts up the picture, on the same beat
//           as their line behind it; still and clean in between
//   crack   you're close (you hold their real feeling, or you fixed something
//           in their room): a band opens across their eyes and stays, still
//   settle  the mask comes off: the band opens the rest of the way, once, and
//           the picture is simply theirs in the real color
//
// Calm on purpose (playtest 2026-12-16: torn strips and hard steps read as
// flicker): one band, one smooth move at a time, never a jump. It is only ever
// the color layer that changes: the drawing has nothing over it and nothing
// moves in it. Reduce Effects: no motion, a still band for hint and crack, a
// straight cut to settle.
//
// Stateless on purpose: dialogScene rebuilds the portrait on every redraw, so
// what shows is worked out from the clock and `since`, never from this element.
import { maskShowing, MASK_BEAT } from '../engine/masks.js';

export const SETTLE_MS = 700;
const OPEN_MS = 400;
const EYES = [27, 45];   // where a cracked mask stays open, % from the top
const DRIFT = 14;        // the drifting band's height, %

const calm = () => document.documentElement.classList.contains('is-reduced-effects');
const ease = (p) => p * p * (3 - 2 * p);
const part = (age, ms) => ease(Math.max(0, Math.min(1, age / ms)));

// Where the real color shows: [top %, bottom %], or null for nowhere.
// [0, 100] is the whole picture. Exported for the tests.
export function bandFor({ mode, since = 0, onEdge = false, cracked = false }, now, reduced = false) {
  const mid = (EYES[0] + EYES[1]) / 2;
  if (mode === 'settle') {
    if (reduced) return [0, 100];
    const p = part(now - since, SETTLE_MS);
    const [top, bottom] = cracked ? EYES : [mid, mid];
    return [top * (1 - p), bottom + (100 - bottom) * p];
  }
  if (mode === 'crack') {
    const p = reduced ? 1 : part(now - since, OPEN_MS);
    return [mid - (mid - EYES[0]) * p, mid + (EYES[1] - mid) * p];
  }
  if (reduced) return [EYES[0], EYES[0] + 6];
  if (!maskShowing(now, onEdge)) return null;
  const p = (now % MASK_BEAT.every) / (onEdge ? MASK_BEAT.edgeMs : MASK_BEAT.ms);
  const top = 100 - p * (100 + DRIFT); // from under the picture to over it: it never pops in
  return [Math.max(0, top), Math.max(0, Math.min(100, top + DRIFT))];
}

// setTint(paint) is the portrait's own color layer (a CSS background);
// `el` the portrait, to know when it has left the page.
export function createPortraitGlitch(el, setTint) {
  let state = null;
  let raf = null;
  let last = '';

  function draw() {
    const now = performance.now();
    const band = bandFor(state, now, calm());
    const { shown, real } = state;
    const done = state.mode === 'settle' && band[0] <= 0 && band[1] >= 100;
    const at = (n) => `${n.toFixed(1)}%`;
    const paint = done ? real
      : !band || band[1] - band[0] < 0.1 ? shown
        : `linear-gradient(${shown} ${at(band[0])}, ${real} ${at(band[0])} ${at(band[1])}, ${shown} ${at(band[1])})`;
    if (paint !== last) { last = paint; setTint(paint); }
    return done;
  }
  function tick() {
    raf = null;
    if (!state || draw()) return;       // settled: nothing left to run
    if (el.isConnected) raf = requestAnimationFrame(tick);
  }

  return {
    // { mode, shown, real, since, onEdge, cracked } (colors), or null for a plain face.
    set(next) {
      state = next;
      last = '';
      if (raf) cancelAnimationFrame(raf);
      raf = null;
      if (!next) return;
      // Drawn once now (the portrait isn't on the page yet), then every frame.
      if (!draw()) raf = requestAnimationFrame(tick);
    },
    destroy() { if (raf) cancelAnimationFrame(raf); raf = null; state = null; },
  };
}
