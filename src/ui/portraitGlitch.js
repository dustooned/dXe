// The portrait as a bad signal: someone wearing a mask (engine/masks.js) shows
// one color, and the real one breaks into the picture the way a second channel
// does on an old TV.
//
//   hint    one band of the real color rolls up the picture, on the same beat
//           as their line behind it; clean in between
//   crack   you're close (you hold their real feeling, or you fixed something
//           in their room): a short tear, then the real color stays across
//           their eyes while the band keeps rolling
//   settle  the mask comes off: one short tear, then the picture is simply
//           theirs in the real color, with nothing left over it
//
// The art itself is never touched. The real color is a second copy of the
// same frame, shown through narrow strips; a tear nudges a strip sideways by
// MAX_SHIFT at most, covers a fifth of the picture at most, and lasts
// TEAR_MS. At rest every strip lines up with the drawing exactly. Reduce
// Effects: no motion, a still band for hint and crack, a straight cut to settle.
//
// Stateless on purpose: dialogScene rebuilds the portrait on every redraw, so
// what shows is worked out from the clock and `since`, never from this element.
import { maskShowing, MASK_BEAT } from '../engine/masks.js';

const TEAR_MS = 480;
const STEP_MS = 120;     // hard steps, slow enough not to strobe
const MAX_SHIFT = 3;     // % of the picture's width
const EYES = [27, 45];   // where a cracked mask stays open, % from the top
const ROLL = 16;         // the rolling band's height, %

const calm = () => document.documentElement.classList.contains('is-reduced-effects');
// Repeatable noise, 0..1: the same step always tears the same way.
const noise = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };

// The strips on show: [top %, bottom %, shift %]. Exported for the tests.
export function stripsFor({ mode, since = 0, onEdge = false }, now, reduced = false) {
  if (reduced) return mode === 'settle' ? [] : mode === 'crack' ? [[...EYES, 0]] : [[EYES[0], EYES[0] + 6, 0]];
  const age = now - since;
  if (mode !== 'hint' && age >= 0 && age < TEAR_MS) {
    const step = Math.floor(age / STEP_MS);
    return [0, 1, 2].map((i) => {
      const top = Math.round(8 + i * 30 + noise(step, i) * 20);
      return [top, top + 4 + Math.round(noise(step, i + 5) * 2), (noise(step, i + 9) - 0.5) * 2 * MAX_SHIFT];
    });
  }
  if (mode === 'settle') return [];
  const strips = mode === 'crack' ? [[...EYES, 0]] : [];
  if (maskShowing(now, onEdge)) {
    const span = onEdge ? MASK_BEAT.edgeMs : MASK_BEAT.ms;
    const at = Math.floor((now % MASK_BEAT.every) / STEP_MS) / Math.ceil(span / STEP_MS);
    const top = Math.round(92 - at * 92);
    strips.push([top, Math.min(100, top + ROLL), 0]);
  }
  return strips;
}

// Puts the effect on a portrait element whose --mask-url is its current frame.
// setTint(color) is the portrait's own color layer.
export function createPortraitGlitch(el, setTint) {
  const layer = document.createElement('div');
  layer.className = 'dx-portrait__glitch';
  layer.setAttribute('aria-hidden', 'true');
  const strips = [0, 1, 2].map(() => {
    const strip = document.createElement('div');
    strip.className = 'dx-portrait__strip';
    strip.innerHTML = '<i></i><b></b>';
    layer.appendChild(strip);
    return strip;
  });
  el.appendChild(layer);
  let state = null;
  let raf = null;
  let last = '';

  function draw() {
    const now = performance.now();
    const on = stripsFor(state, now, calm());
    const key = JSON.stringify(on);
    if (key !== last) {
      last = key;
      strips.forEach((strip, i) => {
        strip.hidden = !on[i];
        if (!on[i]) return;
        const [top, bottom, shift] = on[i];
        strip.style.clipPath = `inset(${top}% 0 ${100 - bottom}% 0)`;
        strip.style.transform = shift ? `translateX(${shift.toFixed(1)}%)` : 'none';
      });
    }
    const settled = state.mode === 'settle' && (calm() || now - state.since >= TEAR_MS);
    setTint(settled ? state.real : state.shown);
    return settled;
  }
  function tick() {
    raf = null;
    if (!state || draw()) return;       // settled: nothing left to run
    if (el.isConnected) raf = requestAnimationFrame(tick);
  }

  return {
    // { mode, shown, real, since, onEdge } (colors), or null for a plain face.
    set(next) {
      state = next;
      last = '';
      if (raf) cancelAnimationFrame(raf);
      raf = null;
      layer.hidden = !next;
      if (!next) return;
      layer.style.setProperty('--real', next.real);
      // Drawn once now (the portrait isn't on the page yet), then every frame.
      if (!draw()) raf = requestAnimationFrame(tick);
    },
    destroy() { if (raf) cancelAnimationFrame(raf); raf = null; state = null; },
  };
}
export const SETTLE_MS = TEAR_MS;
