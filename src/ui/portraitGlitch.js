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
// Analog (user, 2026-12-16): inside the band the picture is a bad broadcast. Its
// rows bend sideways, the color slips off the drawing, there's static in it. How
// bad is how clearly YOU are seeing (Lucidity, the Wi-Fi: lies fog it, truth
// clears it), see signalNoise. Fogged, the hidden color is partly lost in grey,
// and a colorless tear rolls through anyone's picture, mask or not. Feeling it
// with them tunes it in. Your other meters spoil it their own way, one at a time
// (engine/sight.js): clock low, your own feeling's color takes rows of the band
// and rolls through anyone's picture; battery low, everything is dim and the
// band is faint and sinks back before it gets up the picture.
//
// Calm on purpose (playtest 2026-12-16: torn strips and hard steps read as
// flicker): one band, slow bends, never a jump, and the drawing is clean and
// untouched outside the band and once it settles. Reduce Effects: no motion, a still band for hint and crack, a
// straight cut for the rest.
//
// Stateless on purpose: dialogScene rebuilds the portrait on every redraw, so
// what shows is worked out from the clock and `since`, never from this element.
import { maskShowing, MASK_BEAT } from '../engine/masks.js';
import { FOG_WIFI } from '../engine/contacts.js';
import { sightOf } from '../engine/sight.js';

export const SETTLE_MS = 900;
export const WASH_MS = 900;
const OPEN_MS = 500;
const EYES = [27, 45];   // where a cracked mask stays open, % from the top
const DRIFT = 14;        // the drifting band's height, %
const TIRED_CLIMB = 58;  // how far up it gets when you're worn out, %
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
export function bandFor({ mode, since = 0, onEdge = false, cracked = false, tired = false }, now, reduced = false) {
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
  if (tired) { const up = 100 - Math.sin(p * Math.PI) * TIRED_CLIMB; return [up, up + DRIFT]; }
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

// How bad the signal is, 0..1, from your Lucidity: never quite clean (it's a
// glitch), steadily worse under 8. Holding what they really feel tunes it in.
export function signalNoise(lucidity = 5, tuned = false) {
  const n = 0.12 + 0.88 * Math.max(0, Math.min(1, (8 - lucidity) / 8));
  return tuned ? n * 0.4 : n;
}
// How far a row of the picture is pushed sideways, as a share of its width.
// `y` is the row, 0..1. Slow sines, so it bends like tape and never jumps.
export const MAX_BEND = 0.1;
export function bendAt(y, now, noise) {
  return MAX_BEND * noise * (0.55 * Math.sin(y * 21 + now * 0.0021) + 0.3 * Math.sin(y * 57 - now * 0.0034) + 0.15 * Math.sin(y * 140 + now * 0.005));
}
// Fogged: is the real color lost to grey on this row? About half of them.
export const rowLost = (y, now) => Math.sin(y * 48 + now * 0.0011) + Math.sin(y * 19 - now * 0.0007) > 0.1;
// Fogged, anyone's picture: the colorless tear, between the mask's own beats.
const ROLL = { at: 1900, ms: 1700, height: 10 };
export function rollFor(now, reduced = false) {
  const t = (now % MASK_BEAT.every) - ROLL.at - 300;
  if (reduced || t < 0 || t >= ROLL.ms - 100) return null;
  const top = 100 - (t / (ROLL.ms - 100)) * (100 + ROLL.height);
  return [top, top + ROLL.height];
}

// setTint(paint) is the portrait's own color layer (a CSS background);
// `el` the portrait, to know when it has left the page. `memory` is whatever the
// scene keeps between redraws, so a wash carries on in the next element.
// `you()` is your own state right now, { lucidity, integrity, stability, mine }
// (`mine`: the color of the feeling you're holding or last held); without it the
// signal is plain.
export function createPortraitGlitch(el, setTint, memory = {}, you = null) {
  const img = el.querySelector('.dx-portrait__img');
  const canvas = document.createElement('canvas');
  canvas.className = 'dx-portrait__signal';
  canvas.setAttribute('aria-hidden', 'true');
  el.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let dirty = false;

  // Two colors, part way: canvas fillStyle turns any CSS color into #rrggbb.
  const hex = (color) => { ctx.fillStyle = '#ffffff'; ctx.fillStyle = color; return ctx.fillStyle; };
  function blend(a, b, t) {
    const [x, y] = [hex(a), hex(b)].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
  }

  // The rows of `band` (%), redrawn badly over the clean picture. `color` is
  // what's coming through, or null for a tear that carries nothing; `over` is what
  // takes some of its rows (grey when fogged, your own color when the clock slips).
  function drawSignal(band, color, own, now, noise, over = null) {
    if (dirty) { ctx.clearRect(0, 0, canvas.width, canvas.height); dirty = false; }
    if (!band || !img?.complete || !img.naturalWidth) return;
    // The art's own pixels, so the bends step like the drawing does.
    const n = Math.min(256, img.naturalWidth);
    if (canvas.width !== n) canvas.width = canvas.height = n;
    const sy = img.naturalHeight / n;
    const from = Math.max(0, Math.round((band[0] / 100) * n));
    const to = Math.min(n, Math.round((band[1] / 100) * n));
    if (to <= from) return;
    dirty = true;
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'source-over';
    const bends = [];
    for (let y = from; y < to; y++) {
      const bend = Math.round(bendAt(y / n, now, noise) * n);
      bends.push(bend);
      ctx.drawImage(img, 0, y * sy, img.naturalWidth, sy, bend, y, n, 1);
      // Wrap the row, so the bend never opens a black gap at the side.
      if (bend) ctx.drawImage(img, 0, y * sy, img.naturalWidth, sy, bend > 0 ? bend - n : bend + n, y, n, 1);
    }
    // Static, held for a tenth of a second at a time.
    const tick = Math.floor(now / 110);
    const specks = Math.round((to - from) * n * 0.05 * noise * noise);
    let seed = (tick * 7919 + 13) >>> 0;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < specks; i++) {
      ctx.fillStyle = rnd() < 0.5 ? '#000' : '#fff';
      ctx.fillRect(Math.floor(rnd() * n), from + Math.floor(rnd() * (to - from)), 1 + Math.floor(rnd() * 3), 1);
    }
    ctx.globalCompositeOperation = 'multiply';
    for (let y = from; y < to; y++) {
      // The color drags further than the drawing: it slips off its edges.
      const slip = color ? bends[y - from] * 2 : 0;
      const paint = over && rowLost(y / n, now) ? over : color ?? own;
      if (slip) { ctx.fillStyle = own; ctx.fillRect(slip > 0 ? 0 : n + slip, y, Math.abs(slip), 1); }
      ctx.fillStyle = paint;
      ctx.fillRect(Math.max(0, slip), y, n - Math.abs(slip), 1);
    }
  }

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
    const me = you?.();
    const sight = me ? sightOf(me) : null;
    const hinting = !state || state.mode === 'hint';
    const tired = sight === 'battery';
    el.classList.toggle('is-tired-of', tired);
    const band = state && bandFor(tired && hinting ? { ...state, tired } : state, now, calm());
    const done = state?.mode === 'settle' && band[0] <= 0 && band[1] >= 100;
    let paint = under;
    if (done) paint = state.real;
    else if (band && band[1] - band[0] >= 0.1 && !(tired && hinting)) { // faint: the canvas mixes it
      const f = featherFor(state, band);
      paint = `linear-gradient(transparent ${at(band[0] - f)}, ${state.real} ${at(band[0])} ${at(band[1])}, transparent ${at(band[1] + f)}), ${under}`;
    }
    if (paint !== last) { last = paint; setTint(paint); }

    // The worst one only: with another meter lower, the fog stays at its edge.
    const luc = sight === 'fog' ? me.lucidity : Math.max(FOG_WIFI, me?.lucidity ?? 5);
    const leak = sight === 'clock' ? me.mine : null;
    const restless = sight === 'fog' || !!leak;
    const roll = hinting && restless ? rollFor(now, calm()) : null;
    const at0 = calm() ? 0 : now; // Reduce Effects: bent, but still
    if (!me) drawSignal(null);
    else if (state?.mode === 'settle') {
      // It locks as it opens: the bend eases out of the band it had.
      const left = 1 - Math.min(1, (now - state.since) / (SETTLE_MS * 0.4));
      drawSignal(state.cracked && !calm() && left > 0 ? EYES : null, state.real, state.shown, at0, signalNoise(luc, true) * left);
    } else if (band) {
      const color = tired && hinting ? blend(state.shown, state.real, 0.5) : state.real;
      drawSignal(band, color, state.shown, at0, signalNoise(luc, !hinting), !hinting ? null : sight === 'fog' ? '#8a8a92' : leak);
    } else drawSignal(still && roll ? roll : null, null, memory.to, at0, signalNoise(luc), leak);
    return done || (!state && still && !restless);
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
