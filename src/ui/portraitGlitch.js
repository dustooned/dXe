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
// And with no mask, the plain change from one feeling to the next: the new color
// washes up the picture (washAt).
//
// Edges (user, 2026-12-16): the glitch is hard-edged, a signal breaking in. What
// your choices do to the color is feathered: the wash, and the mask coming off.
//
// Calm on purpose (playtest 2026-12-16: torn strips and hard steps read as
// flicker): one band, one smooth move at a time, never a jump. It is only ever
// the color layer that changes: the drawing has nothing over it and nothing
// moves in it. Reduce Effects: no motion, a still band for hint and crack, a
// straight cut for the rest.
//
// Stateless on purpose: dialogScene rebuilds the portrait on every redraw, so
// what shows is worked out from the clock and `since`, never from this element.
import { maskShowing, MASK_BEAT } from '../engine/masks.js';

export const SETTLE_MS = 900;
export const WASH_MS = 900;
const OPEN_MS = 500;
const EYES = [27, 45];   // where a cracked mask stays open, % from the top
const DRIFT = 14;        // the drifting band's height, %
const WASH_FEATHER = 45; // how long the wash's soft edge is, %

const calm = () => document.documentElement.classList.contains('is-reduced-effects');
const ease = (p) => p * p * (3 - 2 * p);
const part = (age, ms) => ease(Math.max(0, Math.min(1, age / ms)));

// The soft edge outside a band, %. The glitch (hint, crack) has none; a mask
// coming off starts from that hard band and softens as it opens.
export const featherFor = ({ mode, cracked = false }, [top, bottom]) => (
  mode === 'settle' ? Math.min(20, (bottom - top - (cracked ? EYES[1] - EYES[0] : 0)) * 0.6) : 0);

// Where the real color is solid: [top %, bottom %], or
// null for nowhere. [0, 100] is the whole picture. Exported for the tests.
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
  return [top, top + DRIFT];
}

// How far up the next feeling's color has washed: the [solid, gone] ends of its
// soft edge, % from the top, or null once it has the whole picture.
export function washAt(age, reduced = false) {
  if (reduced || age >= WASH_MS) return null;
  const solid = 100 + WASH_FEATHER - part(age, WASH_MS) * (100 + WASH_FEATHER);
  return [solid, solid - WASH_FEATHER];
}

// setTint(paint) is the portrait's own color layer (a CSS background);
// `el` the portrait, to know when it has left the page. `memory` is whatever the
// scene keeps between redraws, so a wash carries on in the next element.
export function createPortraitGlitch(el, setTint, memory = {}) {
  let state = null;
  let raf = null;
  let last = '';
  const at = (n) => `${n.toFixed(1)}%`;

  // The picture's own color, and whether it's done changing.
  function base(now) {
    if (state?.mode === 'settle') return [state.shown, true];
    const edge = memory.from && memory.from !== memory.to ? washAt(now - memory.since, calm()) : null;
    if (!edge) return [memory.to, true];
    return [`linear-gradient(${memory.from} ${at(edge[1])}, ${memory.to} ${at(edge[0])})`, false];
  }

  function draw() {
    const now = performance.now();
    const [under, still] = base(now);
    const band = state && bandFor(state, now, calm());
    const done = state?.mode === 'settle' && band[0] <= 0 && band[1] >= 100;
    let paint = under;
    if (done) paint = state.real;
    else if (band && band[1] - band[0] >= 0.1) {
      const f = featherFor(state, band);
      paint = `linear-gradient(transparent ${at(band[0] - f)}, ${state.real} ${at(band[0])} ${at(band[1])}, transparent ${at(band[1] + f)}), ${under}`;
    }
    if (paint !== last) { last = paint; setTint(paint); }
    return done || (!state && still);
  }
  function tick() {
    raf = null;
    if (draw()) return;       // nothing left to change
    if (el.isConnected) raf = requestAnimationFrame(tick);
  }
  // Drawn once now (the portrait isn't on the page yet), then every frame.
  function start() {
    last = '';
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    if (!draw()) raf = requestAnimationFrame(tick);
  }

  return {
    // The color they're showing. A new one washes in over the old.
    color(to) {
      if (to !== memory.to) Object.assign(memory, { from: memory.to ?? null, to, since: performance.now() });
      start();
    },
    // { mode, shown, real, since, onEdge, cracked } (colors), or null for a plain face.
    set(next) {
      state = next;
      // A mask coming off brings the real color in itself: no wash after it.
      if (next?.mode === 'settle') Object.assign(memory, { from: null, to: next.real });
      start();
    },
    destroy() { if (raf) cancelAnimationFrame(raf); raf = null; state = null; },
  };
}
