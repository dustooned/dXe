// Renders one mini-game room: a looping bg sprite with interactive object
// sprites layered over it. See docs/SCENE_TYPES.md for the interaction design
// and docs/ASSET_GUIDELINES.md for the art hand-off spec.
//
// Objects are separate sprites (never painted into the bg) because tapping one
// scales it up, which a flat background frame can't do.
//
// room shape:
//   { bg: {base, frames, fps, ext?},
//     intro?:   string | {Guns,Bible,Crystals},
//     npcClass?: 'Guns' | 'Bible' | 'Crystals',   ← whose room: badges the close-ups
//     hotspots: [{ x, y, w, h, sprite, closeup, text: {Guns,Bible,Crystals},
//                  mood?,      ← a feeling (resolved for this player's class):
//                                the object's tint and its close-up's tint
//                  pixel?,     ← low-res raster art: scale it with hard edges
//                  restore?: { by, hint, done, art? } }],  ← art replaces
//                                sprite and close-up once restored
//     advance:  { x, y, w, h, sprite, to } }
//
// Restoring: once every object has been opened, the one your class restores
// (restore.by) starts calling in your class's color. Open it again, the hint
// line says how your class would see to it, and tapping the picture does it:
// your class's sound, the done line, a stamp in your class's words, and
// onRestore() (the minigame records it; the confrontation reads it). Then
// what it earned you prints as a note (ui/carriedLine.js), and the note stays
// at the bottom of the room until you leave.
//
// x/y/w/h are DESIGN-SPACE PIXELS against the 390x844 frame — the numbers
// straight off the artboard. They're converted to percentages here so the room
// scales with the canvas; nothing pixel-valued ever reaches a style property.
import { createSpriteAnimator } from './spriteAnimator.js';
import { createTypewriter } from './typewriterText.js';
import { preloadTypewriterTick, playTypewriterTick, playClassSigil, playSfx } from '../shell/audio.js';
import { createItPopup } from './itPopup.js';
import { CLASSES, classColor, emotionColor, forClass } from '../engine/loadout.js';
import { loadSettings } from '../shell/settings.js';
import { fillCarriedLine } from './carriedLine.js';

const FRAME_W = 390;
const FRAME_H = 844;

function place(el, { x, y, w, h }) {
  el.style.left   = `${(x / FRAME_W) * 100}%`;
  el.style.top    = `${(y / FRAME_H) * 100}%`;
  el.style.width  = `${(w / FRAME_W) * 100}%`;
  el.style.height = `${(h / FRAME_H) * 100}%`;
}


// IT's nudge once every object is open, in your class's words (TIPS on).
const WHISPER = {
  Guns: 'One of these is broken in a way your hands understand.',
  Bible: 'Something in here was set down wrong. You could set it right.',
  Crystals: 'One of these is humming at you. Listen for it.',
};

export function createWalkRoom(room, { loadout, onAdvance, restored = false, onRestore, carried = null }) {
  // playTypewriterTick() no-ops until its buffer is loaded. In normal play a
  // cutscene has already preloaded it, but a deep link straight to a mini-game
  // would render every caption silently — don't depend on scene order.
  preloadTypewriterTick();

  const el = document.createElement('div');
  el.className = 'dx-room';

  const bg = document.createElement('img');
  bg.className = 'dx-room__bg';
  bg.alt = '';
  el.appendChild(bg);
  const bgAnimator = createSpriteAnimator(bg, room.bg);

  // Swaps a picture and the tint cut to it (restore.art).
  const repaint = (holder, src) => {
    holder.querySelector('img').src = src;
    holder.querySelector('.dx-room__tint')?.style.setProperty('--sprite', `url("${src}")`);
  };

  // Which hotspots have been inspected. Room-local by design — this is
  // ephemeral UI state, not run state (same convention as dialog/cutscene).
  const seen = new Set();
  let closeupEl = null;
  let typewriter = null;
  // The object this player's class restores here, if any.
  const mine = room.hotspots.findIndex((spot) => spot.restore?.by === loadout);
  let isRestored = restored;
  const buttons = [];
  el.style.setProperty('--cls', classColor(loadout));
  // Fogged (Wi-Fi under 4): the liar's lens. Each object shows whether it
  // would comfort them (warm) or not (grey) instead of what they feel, the
  // captions lose their colored word, and your class's object stops calling
  // (it can still be restored, if you remember which one it is).
  const fogged = !!room.fogged;
  if (fogged) el.classList.add('is-fogged');
  const tintOf = (spot) => (fogged ? (spot.comfort ? 'var(--color-comfort)' : 'var(--color-fog)') : emotionColor(spot.mood));
  const textOf = (text) => {
    const t = forClass(text, loadout);
    return fogged ? t.replace(/\{color:\w+\}|\{\/color\}/g, '') : t;
  };
  const allSeen = () => seen.size >= room.hotspots.length;

  const advanceEl = document.createElement('button');
  advanceEl.type = 'button';
  advanceEl.className = 'dx-room__object dx-room__advance';
  advanceEl.hidden = true;
  advanceEl.innerHTML = `<img src="${room.advance.sprite}" alt="">`;
  place(advanceEl, room.advance);
  advanceEl.addEventListener('click', () => {
    if (advanceEl.hidden) return;
    playSfx('doorOpen');
    onAdvance(room.advance.to);
  });

  // Everything opened: your class's object starts calling. The first time,
  // a faint echo of your class's sound (heard even fogged, when the colors
  // are gone), and, with TIPS on, IT says it in your class's words once the
  // close-up is closed.
  let called = false;
  let whisperPending = false;
  function callIfReady() {
    if (mine < 0 || isRestored || !allSeen()) return;
    buttons[mine].classList.add('is-calling');
    if (called) return;
    called = true;
    playClassSigil(loadout, { gain: 0.25 });
    if (loadSettings().guideHighlights !== false && WHISPER[loadout]) whisperPending = true;
  }

  function revealAdvanceIfDone() {
    callIfReady();
    if (!allSeen()) return;
    if (!advanceEl.hidden) return;
    advanceEl.hidden = false;
    // Animate in rather than snapping — this is the "you can move on" hint.
    advanceEl.classList.add('is-revealing');
    playSfx('clunk');
  }

  // The line you earned, as a note: over the close-up as it's fixed, then
  // docked at the foot of the room.
  function carriedNote(spot) {
    if (!carried?.line) return null;
    return fillCarriedLine(document.createElement('div'), { key: `${carried.key}:${spot.sound}`, loadout, tag: 'NEW THING TO SAY', line: carried.line });
  }
  let dockedNote = null;
  function dockNote() {
    if (dockedNote || mine < 0 || !isRestored) return;
    dockedNote = carriedNote(room.hotspots[mine]);
    if (!dockedNote) return;
    dockedNote.classList.add('dx-carried--docked');
    el.appendChild(dockedNote);
  }

  let itPopup = null;
  function closeCloseup() {
    typewriter?.destroy();
    typewriter = null;
    const wasOpen = !!closeupEl;
    closeupEl?.remove();
    closeupEl = null;
    if (wasOpen) dockNote();
    if (wasOpen && whisperPending) {
      whisperPending = false;
      itPopup = createItPopup(el, { text: WHISPER[loadout], loadout, onClose: () => { itPopup?.destroy(); itPopup = null; } });
    }
  }

  function openCloseup(spot, i) {
    closeCloseup();
    closeupEl = document.createElement('div');
    closeupEl.className = 'dx-room__closeup';

    // The picture, and their feeling laid over it the way old consoles
    // recolored a sprite: a flat tint cut to the picture's own shape.
    const art = document.createElement('div');
    art.className = 'dx-room__closeup-art';
    const img = document.createElement('img');
    img.className = 'dx-room__closeup-img';
    img.src = spot.closeup;
    img.alt = '';
    art.appendChild(img);
    if (spot.mood) {
      const tint = document.createElement('div');
      tint.className = 'dx-room__tint';
      tint.style.setProperty('--sprite', `url("${spot.closeup}")`);
      art.appendChild(tint);
      art.style.setProperty('--mood', tintOf(spot));
    }
    if (spot.pixel) art.classList.add('is-pixel');
    if (i === mine && isRestored && spot.restore.art) repaint(art, spot.restore.art);
    closeupEl.appendChild(art);

    // Whose room this is.
    if (CLASSES[room.npcClass]) {
      const badge = document.createElement('span');
      badge.className = 'dx-room__closeup-badge';
      badge.style.setProperty('--npc-cls', classColor(room.npcClass));
      badge.textContent = CLASSES[room.npcClass].glyph;
      closeupEl.appendChild(badge);
    }

    const restorable = i === mine && !isRestored && allSeen();
    if (i === mine && isRestored) art.classList.add('is-restored');
    if (restorable) {
      art.classList.add('is-restorable');
      art.addEventListener('click', (e) => {
        if (!art.classList.contains('is-restorable')) return;
        e.stopPropagation();
        if (typewriter && !typewriter.isDone()) { typewriter.finish(); return; }
        restore(art, p, spot);
      });
    }

    const box = document.createElement('div');
    box.className = 'dx-room__closeup-text';
    const p = document.createElement('p');
    p.className = 'dx-text';
    box.appendChild(p);
    closeupEl.appendChild(box);

    el.appendChild(closeupEl);
    const caption = textOf(spot.text);
    const hint = restorable && !fogged ? forClass(spot.restore.hint, loadout) : '';
    // The hint always gets its own page, so a long caption never splits it.
    typewriter = createTypewriter(p, hint ? `${caption}{mark:hint}${hint}` : caption, {
      onChar: playTypewriterTick,
    });

    // First tap finishes the draw, second dismisses — same language as
    // cutscene beats, so the gesture is already learned.
    closeupEl.addEventListener('click', () => {
      if (typewriter && !typewriter.isDone()) typewriter.finish();
      else closeCloseup();
    });
  }

  // Your class sees to it: the sound, the done line, the stamp.
  function restore(art, p, spot) {
    isRestored = true;
    art.classList.remove('is-restorable');
    art.classList.add('is-restored', 'is-restoring');
    buttons[mine].classList.remove('is-calling');
    buttons[mine].classList.add('is-restored');
    if (spot.restore.art) { repaint(art, spot.restore.art); repaint(buttons[mine], spot.restore.art); }
    playClassSigil(loadout);
    typewriter?.destroy();
    p.textContent = '';
    const box = p.parentElement;
    typewriter = createTypewriter(p, forClass(spot.restore.done, loadout), {
      onChar: playTypewriterTick,
      onDone: () => {
        const note = box.isConnected && !box.querySelector('.dx-carried') ? carriedNote(spot) : null;
        if (!note) return;
        note.classList.add('dx-carried--printed', 'is-arriving');
        note.setAttribute('role', 'status');
        box.appendChild(note);
        playSfx('ping');
      },
    });
    const stamp = document.createElement('span');
    stamp.className = 'dx-room__stamp';
    stamp.textContent = `${CLASSES[loadout].glyph} ${CLASSES[loadout].restored}`;
    closeupEl.appendChild(stamp);
    onRestore?.(spot);
  }

  room.hotspots.forEach((spot, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dx-room__object';
    btn.innerHTML = `<img src="${spot.sprite}" alt="">`;
    if (spot.mood) {
      // Their feeling as a flat sprite tint (see the close-up).
      const tint = document.createElement('span');
      tint.className = 'dx-room__tint';
      tint.style.setProperty('--sprite', `url("${spot.sprite}")`);
      btn.appendChild(tint);
      btn.classList.add('has-mood');
      btn.style.setProperty('--mood', tintOf(spot));
    }
    if (spot.pixel) btn.classList.add('is-pixel');
    if (i === mine && isRestored) {
      btn.classList.add('is-restored');
      if (spot.restore.art) repaint(btn, spot.restore.art);
    }
    buttons.push(btn);
    place(btn, spot);
    btn.addEventListener('click', () => {
      // Retrigger the pop even on a repeat tap — objects stay re-inspectable
      // forever, so the feedback shouldn't go dead after the first time.
      btn.classList.remove('is-popping');
      void btn.offsetWidth;
      btn.classList.add('is-popping');
      // The object's own sound; your class's object, once it's calling,
      // answers with the faint echo of your class instead.
      const echo = i === mine && called && !isRestored;
      if (echo) playClassSigil(loadout, { gain: 0.25 });
      else if (spot.sound) playSfx(spot.sound);
      seen.add(i);
      revealAdvanceIfDone();
      openCloseup(spot, i);
    });
    el.appendChild(btn);
  });

  el.appendChild(advanceEl);
  dockNote(); // back in a room you already fixed

  // Entry caption, if this room has one. Same two-tap gesture as a close-up:
  // finish the draw, then dismiss into the room. It covers the hotspots while
  // it's up, so the descriptive beat can't be tapped through by accident.
  let introEl = null;
  let introTypewriter = null;

  function closeIntro() {
    introTypewriter?.destroy();
    introTypewriter = null;
    introEl?.remove();
    introEl = null;
  }

  if (room.intro) {
    introEl = document.createElement('div');
    introEl.className = 'dx-room__intro';

    const box = document.createElement('div');
    box.className = 'dx-room__intro-text';
    const p = document.createElement('p');
    p.className = 'dx-text';
    box.appendChild(p);
    introEl.appendChild(box);
    el.appendChild(introEl);

    // The first room's tip (TIPS on): what the colors mean, said once, plainly.
    const tip = room.tip && loadSettings().guideHighlights !== false ? forClass(fogged ? room.tip.fogged : room.tip.clear, loadout) : '';
    // Then, in the first room, what you told FEELZ at the start (room.echoText).
    const said = [forClass(room.intro, loadout), tip, room.echoText].filter(Boolean).join(' {pause:300}');
    introTypewriter = createTypewriter(p, said, {
      onChar: playTypewriterTick,
    });

    introEl.addEventListener('click', () => {
      if (introTypewriter && !introTypewriter.isDone()) introTypewriter.finish();
      else closeIntro();
    });
  }

  return {
    el,
    destroy() {
      whisperPending = false;
      itPopup?.destroy();
      closeIntro();
      closeCloseup();
      bgAnimator.destroy();
    },
  };
}
