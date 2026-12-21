// Going into their mind: the first time you face someone, the bust sprite the
// confrontation left on screen holds for a beat, the camera punches in through
// its forehead, and it cuts hard to the battle, where their avatar then
// arrives. Square frames in their color rush past on the way in.
//
//   const dive = createMindDive(stageEl, npc, { onDone, bust });
//   (bust: the confrontation's sprite URL; without one, their avatar is used)
//   dive.destroy();   // the scene left early: no onDone
//
// The movement is CSS (ui.css, .dx-mind); a tap cuts straight to the battle.
// Reduce Effects never sees it: the caller goes straight to the battle.
import { createNpcPortrait } from './npcPortrait.js';
import { playSfx } from '../shell/audio.js';
import { later, cancelLater } from '../shell/pauseBus.js';

const HOLD_MS = 450;  // their face, still: who this is
const DIVE_MS = 800;  // the way in
const FRAMES = 5;

export function createMindDive(stageEl, npc, { onDone, bust } = {}) {
  const el = document.createElement('div');
  el.className = 'dx-screen dx-mind';
  el.style.setProperty('--accent', npc.accentColor || 'var(--color-white)');
  el.style.setProperty('--mind-hold', `${HOLD_MS}ms`);
  el.style.setProperty('--mind-dive', `${DIVE_MS}ms`);

  let portrait = null;
  if (bust) {
    const img = document.createElement('img');
    img.className = 'dx-mind__bust dx-mind__sprite';
    img.src = bust;
    img.alt = '';
    el.appendChild(img);
  } else {
    portrait = createNpcPortrait(npc.npc, npc.accentColor, npc.portrait);
    portrait.el.classList.add('dx-mind__bust');
    el.appendChild(portrait.el);
  }
  for (let i = 0; i < FRAMES; i++) {
    const frame = document.createElement('div');
    frame.className = 'dx-mind__frame';
    frame.style.animationDelay = `${HOLD_MS + i * 110}ms`;
    el.appendChild(frame);
  }
  stageEl.innerHTML = '';
  stageEl.appendChild(el);

  let over = false;
  const sound = later(() => playSfx('mindDive'), HOLD_MS);
  const end = later(() => finish(), HOLD_MS + DIVE_MS);

  function destroy() {
    if (over) return;
    over = true;
    cancelLater(sound);
    cancelLater(end);
    portrait?.destroy?.();
    el.remove();
  }
  function finish() {
    if (over) return;
    destroy();
    onDone?.();
  }
  el.addEventListener('click', (e) => { e.stopPropagation(); finish(); });

  return { destroy };
}
