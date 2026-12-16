// Colored-initial placeholder until real portrait art lands (see docs/CONTENT_SCHEMA.md
// asset spec) — an NPC's content JSON can carry a `portrait` path once art exists,
// authored via the manuscript's `PORTRAIT:` header (SCRIPT_FORMAT.md); omitting it
// keeps today's placeholder.
//
// Mood mask: once a real portrait image exists, its own light/dark values become a
// CSS mask over a solid color layer — same live-value pattern as the leitmotif's
// fifths bend (shell/audio.js's getLeitmotifMood()), just visual instead of audible.
// Prototyped and confirmed working against real production art before this was
// wired in for real (see the Mood Mask Lab artifact). No-op with no portrait image:
// there's nothing to mask yet on the colored-letter placeholder.
import { createPortraitGlitch } from './portraitGlitch.js';
import { characterArt, restArt, idleGapMs } from '../engine/characters.js';
import { createCharacterAnimator, durationOf } from './characterAnimator.js';

const MOOD_CLAMP = 6;
const NEUTRAL = [242, 242, 240];
const TENSE = [255, 59, 59];
const RESONANT = [0, 230, 168];
// 'color' blend only shows a hue when the layer is saturated; a near-white
// neutral (and a faint lerp toward it) just greys the art. Boost it.
const MOOD_BOOST = 1.6;

function lerp(a, b, t) {
  return Math.round(a + (b - a) * t);
}

function moodToColor(mood) {
  const m = Math.max(-MOOD_CLAMP, Math.min(MOOD_CLAMP, mood));
  if (m === 0) return `rgb(${NEUTRAL.join(',')})`;
  const t = Math.min(1, (Math.abs(m) / MOOD_CLAMP) * MOOD_BOOST);
  const target = m < 0 ? TENSE : RESONANT;
  const rgb = [0, 1, 2].map((i) => lerp(NEUTRAL[i], target[i], t));
  return `rgb(${rgb.join(',')})`;
}

// Standard character art (engine/characters.js): when the NPC has drawn
// states, the portrait is a small state machine on one <img>:
//   rest       their idle still (else the first frame of their talk loop), held
//              (nothing moves). A looping idle plays once every few seconds
//              from that frame, then settles again.
//   speaking   the talk loop, only while quoted speech is drawing: speak(true/
//              false), fed by the typewriter (typewriterText.js onSpeech). A
//              brief grace keeps the mouth moving through the gaps between
//              words, but a real pause or narration closes it.
//   waiting    setMood(feeling): their wait_<feeling> anticipation, played once
//              and held, while it's your turn
//   reacting   react('hit' | 'truth' | 'lie' | 'warm' | 'cold'): that state
//              played once the moment your answer lands; returns how long it
//              takes (0 with no art) so a caller can let it finish
// `hat` picks the Therapist's hat for this call. setState('trauma_2') holds any
// other drawn state until setState(null).
export const MOUTH_GRACE_MS = 90;
//
// setMask(state) is someone wearing a mask: ui/portraitGlitch.js.

export function createNpcPortrait(npcName, accentColor, portraitUrl, { hat = null } = {}) {
  const el = document.createElement('div');
  el.className = 'dx-portrait';
  el.style.setProperty('--accent', accentColor || 'var(--color-white)');

  let maskLayer = null;
  let glitch = null;
  let teardown = null;
  const none = () => {};
  let speak = none;
  let setMood = none;
  let react = () => 0;
  let setState = none;

  let hatNow = hat;
  const restFor = () => restArt(npcName, { hat: hatNow });
  const rest0 = restFor();
  let setHat = none;
  if (rest0) {
    const img = document.createElement('img');
    img.className = 'dx-portrait__img dx-portrait__art';
    img.alt = npcName;
    el.appendChild(img);
    // The color layer wears whatever frame the picture is on, every frame
    // (talk, wait, react): a mask frozen on frame 0 left the tint floating off
    // the moving art.
    maskLayer = document.createElement('div');
    maskLayer.className = 'dx-portrait__mood';
    const anim = createCharacterAnimator(img, (url) => el.style.setProperty('--mask-url', `url('${url}')`)); // on el: the glitch strips wear it too
    const art = (state, emotion) => characterArt(npcName, emotion ? `${state}_${emotion}` : state, { hat: hatNow });
    let mood = null;
    let held = null;       // a named state set by setState
    let speaking = false;
    let reacting = false;
    let stopTimer = null;
    let idleTimer = null;

    // A looping idle: wait on frame 0, play it once, settle, wait again. Only
    // while truly resting; anything else (speech, a wait, a reaction) cancels it.
    const idleAfterGap = (rest) => {
      idleTimer = setTimeout(() => {
        if (!img.isConnected) return;
        anim.once(rest, show);
      }, idleGapMs());
    };
    const show = () => {
      clearTimeout(idleTimer);
      if (reacting) return;
      const rest = restFor();
      if (speaking) {
        const t = (mood && art('talk', mood)) || art('talk');
        if (t?.kind === 'anim') { anim.loop(t); return; }
      }
      if (held) { const h = art(held); if (h) { h.kind === 'anim' ? anim.once(h) : anim.hold(h); return; } }
      const w = mood ? art('wait', mood) : null;
      if (w?.key.startsWith('wait_')) { w.kind === 'anim' ? anim.once(w) : anim.hold(w); return; }
      anim.hold(rest, rest.frame ?? 0);
      if (rest.cycle) idleAfterGap(rest);
    };
    show();
    // A new hat, mid-line: the next frame is already in it.
    setHat = (h) => { hatNow = h ?? null; show(); };

    speak = (on) => {
      clearTimeout(stopTimer);
      if (on) { if (!speaking) { speaking = true; show(); } return; }
      // Off: only after a short grace, so the mouth doesn't flicker shut in the
      // gap between two words.
      stopTimer = setTimeout(() => { speaking = false; show(); }, MOUTH_GRACE_MS);
    };
    setMood = (m) => { mood = m ? String(m).toLowerCase() : null; show(); };
    setState = (s) => { held = s; show(); };
    react = (kind) => {
      const r = art(`react_${kind}`);
      if (!r?.key.startsWith('react_')) return 0; // nothing drawn for it: no reaction beat
      const ms = durationOf(r);
      reacting = true;
      const done = () => { reacting = false; show(); };
      if (r.kind === 'anim') anim.once(r, done); else { anim.hold(r); setTimeout(done, ms); }
      return ms;
    };
    teardown = () => { clearTimeout(stopTimer); clearTimeout(idleTimer); anim.destroy(); };
    el.appendChild(maskLayer);
  } else if (portraitUrl) {
    const img = document.createElement('img');
    img.className = 'dx-portrait__img';
    img.src = portraitUrl;
    img.alt = npcName;
    el.appendChild(img);

    maskLayer = document.createElement('div');
    maskLayer.className = 'dx-portrait__mood';
    el.style.setProperty('--mask-url', `url('${portraitUrl}')`);
    el.appendChild(maskLayer);
  } else {
    el.textContent = npcName.charAt(0).toUpperCase();
  }

  const setTint = (color) => maskLayer?.style.setProperty('--mood-color', color);
  if (maskLayer) glitch = createPortraitGlitch(el, setTint);

  const nameplate = document.createElement('div');
  nameplate.className = 'dx-nameplate';
  nameplate.textContent = npcName;

  const api = {
    el,
    nameplate,
    speak,
    setHat,
    setMood,
    react,
    setState,
    setMask(state) { glitch?.set(state); },
    destroy() { teardown?.(); glitch?.destroy(); },
    // Called after each resolved dialog choice with audio.getLeitmotifMood() —
    // no-ops when there's no portrait image (maskLayer is null).
    // `feeling`: the emotion they're showing (a hex/css color). When given it wins,
    // as in the Mood Mask Lab's FEELZ read; else the leitmotif mood tints it.
    updateMood(mood, feelingColor = null) {
      setTint(feelingColor || moodToColor(mood));
    },
  };
  el._portrait = api; // so a typewriter's speech can reach it (dialogScene markSpeaking)
  return api;
}
