// The FEELZ check-in, the way she'd do it: the rabbit asks, she packs a toy.
// Three questions, three animals, one per feeling. They go in her backpack, and
// they are what's on her wheel in the fights. PLACEHOLDER words.
import '../../scenes/roam.css';
import { EMOTION_ORDER } from '../../engine/loadout.js';
import { kid, TOYS } from '../../engine/kidVoice.js';
import { PALETTES, GREY } from '../../roam/palettes.js';
import { toyIcon } from '../../roam/art.js';
import { playSfx, playFeelzSelectTone } from '../../shell/audio.js';

const ASKS = [
  'Who stayed up with you last night?',
  'Who heard the water first?',
  'And who is best at looking for people?',
];

export function mount(stageEl, scene, { run, onComplete }) {
  const el = document.createElement('div');
  el.className = 'dx-kidfeelz';
  el.innerHTML = '<img class="dx-roam__face" alt=""><p class="dx-roam__who">RABBIT</p><p class="dx-text dx-kidfeelz__ask" aria-live="polite"></p><div class="dx-kidfeelz__wheel"></div>';
  el.querySelector('img').src = scene.face();
  const ask = el.querySelector('.dx-kidfeelz__ask');
  const picks = [];
  EMOTION_ORDER.forEach((emotion, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dx-kidfeelz__face';
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    b.style.left = `${50 + Math.cos(a) * 38}%`;
    b.style.top = `${50 + Math.sin(a) * 38}%`;
    b.append(toyIcon(TOYS[emotion], GREY[2]), TOYS[emotion].name);
    b.setAttribute('aria-pressed', 'false');
    // Tap to pack it, tap again to take it back out.
    b.addEventListener('click', () => {
      const packed = picks.includes(emotion);
      if (!packed && picks.length === ASKS.length) return; // full: take one out first
      if (packed) picks.splice(picks.indexOf(emotion), 1); else picks.push(emotion);
      b.setAttribute('aria-pressed', String(!packed));
      b.replaceChild(toyIcon(TOYS[emotion], packed ? GREY[2] : PALETTES[emotion][2]), b.firstChild);
      if (packed) playSfx('tap'); else playFeelzSelectTone(emotion, EMOTION_ORDER); // the animal answers
      next();
    });
    el.querySelector('div').appendChild(b);
  });
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'dx-btn';
  go.textContent = 'ZIP IT UP';
  go.addEventListener('click', () => {
    const party = picks.map((emotion) => ({ emotion }));
    kid.carry(party);
    run.set({ party, cheer: true });
    onComplete();
  }, { once: true });
  el.appendChild(go);
  function next() {
    const full = picks.length === ASKS.length;
    ask.textContent = full ? '"Three. I counted. Tap one if you want to swap."' : `"${ASKS[picks.length]}"`;
    go.style.visibility = full ? '' : 'hidden';
  }
  next();
  stageEl.appendChild(el);
  return () => { stageEl.innerHTML = ''; };
}
