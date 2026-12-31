// The IT popup — an uninvited thought, not a line of dialog. Shared by any
// scene that needs one: the cutscene 'it' beat (src/scenes/cutsceneScene.js)
// and dialogScene's bloom-event interrupt. See docs/IT_DESIGN.md for what
// IT is and docs/SCENE_TYPES.md's "IT beat" section for the fuller writeup
// of the interaction choices below — this file is the factored-out render,
// not a new design.
import { kid } from '../engine/kidVoice.js';
import { createTypewriter } from './typewriterText.js';
import { playCharm } from '../shell/animalVoices.js';
import { playTypewriterTick, playItSting, playStaticNoise } from '../shell/audio.js';
import * as fx from '../shell/fx.js';

// The name under the icon, as segments: [text, hiddenUntilReveal]. The
// hidden letters are what IT and SO were short for all along — their last
// lines with Pastor Gabriel (reckoningScene.js) pass `reveal` and slide
// them in: SH+IT, S+H+O+W.
const NAMES = {
  it: [['SH', true], ['IT', false]],
  so: [['S', false], ['H', true], ['O', false], ['W', true]],
};
const REVEAL_MS = 900;

// `text` is either a plain string (class-neutral — the only option before
// the player has a loadout) or a { Guns, Bible, Crystals } object, resolved
// against the player's class. Unknown/missing loadout falls back to the
// first variant rather than rendering blank, same rule ui/walkRoom.js's
// captions use — a half-authored line still shows something.
export function resolveItText(text, loadout) {
  if (typeof text === 'string') return text;
  return text?.[loadout] ?? Object.values(text ?? {})[0] ?? '';
}

// Mounts as an absolutely-positioned overlay inside `stageEl` — it does not
// clear or own the rest of `stageEl`'s content, so a caller can pop it up
// over a screen that's already rendered (dialogScene's bloom interrupt) or
// into a freshly-cleared one (cutsceneScene's beat). Returns { destroy }.
//
// `flashClose` controls whether the X flashes once the line finishes
// drawing, signaling "there's another one of these coming" — leave it off
// for a one-off interrupt (nothing follows), on for a beat mid-sequence
// that isn't the last one. `onClose` fires once, when the player dismisses it;
// this popup does not call destroy() on itself afterward — the caller does,
// same as it owns deciding what happens next.
//
// `voice` picks which of the two counterpart voices this is (see
// docs/IT_DESIGN.md's "SO — the doubt rebuttal") — 'it' (default) or 'so'.
// Same box, same font, same dismiss gesture; 'so' just inverts the color
// scheme (scenes.css's `.dx-it-box--so`) rather than getting new art —
// SO doesn't need its own visual language, it needs to read as IT's own
// box turned inside out, since that's literally what it's doing to
// whatever IT just said.
export function createItPopup(stageEl, { text, loadout, flashClose = false, onClose, voice = 'it', reveal = false, silent = false } = {}) {
  let typewriter = null;
  let revealTimer = null;

  // IT's own sting — distinct from tyagl.mp3, which stays under the
  // Therapist's diagnosis reveal (questionnaireScene.js). Fires the instant
  // the popup mounts, ahead of the typewriter draw, to land with the
  // appearance. `silent` is for the paused-sideways screen, which speaks
  // into a deliberately silent game (shell/orientationPause.js).
  if (!silent) { if (kid.on) playCharm(voice); else playItSting(); }

  const screen = document.createElement('div');
  screen.className = 'dx-screen dx-it-screen';
  stageEl.appendChild(screen);

  const scrim = document.createElement('div');
  scrim.className = 'dx-it-scrim';
  screen.appendChild(scrim);

  const box = document.createElement('div');
  box.className = voice === 'so' ? 'dx-it-box dx-it-box--so' : 'dx-it-box';
  screen.appendChild(box);

  const face = document.createElement('div');
  face.className = 'dx-it-face';
  box.appendChild(face);

  const icon = document.createElement('img');
  icon.className = 'dx-it-icon';
  // Each voice has its own mark (SO's is IT's inverted, redrawn by the artist).
  icon.src = kid.icons?.[voice] ? kid.icons[voice] : voice === 'so' ? '/assets/shared/sprites/spr_so_icon.png' : '/assets/shared/sprites/spr_it_icon.png';
  icon.alt = '';
  face.appendChild(icon);

  const segments = NAMES[voice] ?? NAMES.it;
  const name = document.createElement('span');
  name.className = 'dx-it-name';
  name.setAttribute('aria-label', voice === 'so' ? 'SO' : 'IT');
  for (const [letters, hidden] of segments) {
    const seg = document.createElement('span');
    seg.textContent = letters;
    if (hidden) seg.className = 'dx-it-name-hidden';
    seg.setAttribute('aria-hidden', 'true');
    name.appendChild(seg);
  }
  face.appendChild(name);

  if (reveal) {
    revealTimer = setTimeout(() => {
      name.classList.add('is-revealed');
      name.setAttribute('aria-label', segments.map(([l]) => l).join(''));
      playStaticNoise(260);
      fx.shake('weak');
    }, REVEAL_MS);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'dx-it-close';
  closeBtn.setAttribute('aria-label', 'Dismiss');
  closeBtn.textContent = 'X';
  box.appendChild(closeBtn);

  const textEl = document.createElement('p');
  textEl.className = 'dx-it-text';
  box.appendChild(textEl);

  typewriter = createTypewriter(textEl, resolveItText(text, loadout), {
    onChar: silent ? undefined : playTypewriterTick,
    onDone: () => { if (flashClose) closeBtn.classList.add('is-flashing'); },
  });

  // Same tap-anywhere gesture as every other beat: the first tap finishes
  // the draw, the next one dismisses. It used to be X-only (IT had to be
  // *noticed and dismissed*, like an intrusive ad), but playtesters read
  // the one screen that ignored taps as clunky rather than intrusive — the
  // X stays as the visible "close this" signal, it just isn't the only way.
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    onClose?.();
  }
  screen.addEventListener('click', (e) => {
    e.stopPropagation();
    if (typewriter && !typewriter.isDone()) typewriter.finish();
    else close();
  });
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    close();
  });

  return {
    destroy() {
      clearTimeout(revealTimer);
      typewriter?.destroy();
      screen.remove();
    },
  };
}
