// How the demo ends: the toy console gives out. The last picture freezes, its
// tiles scramble, the sound sticks and slides, and it tries to restart and
// doesn't quite. Then the title again, with everything forgotten.
// Numbers to play with are here; the noises are shell/toyCrash.js.
import '../../scenes/roam.css';
import { GREY, PALETTES, recolor } from '../../roam/palettes.js';
import { lastFrame } from '../../scenes/roamScene.js';
import { later, cancelLater, isPaused } from '../../shell/pauseBus.js';
import { loadSettings } from '../../shell/settings.js';
import { playCrash } from '../../shell/toyCrash.js';

const STEP_MS = 90;
const FROZEN = 7;     // steps of nothing at all
const SCRAMBLE = 34;  // steps of coming apart
const DEAD = 9;       // steps of a blank screen with bars
const LINE_MS = 750;
const LINES = ['PokitPlay 9000', 'HARDWARE NOT RESPONDING', 'DEMO RESTART', 'INCOMPLETE'];
const HOLD_MS = 2200;

export function mount(stageEl, scene, { onComplete }) {
  const el = document.createElement('div');
  el.className = 'dx-crash';
  el.innerHTML = '<canvas width="160" height="224" role="img" aria-label="The game has crashed"></canvas><div class="dx-crash__log" aria-live="polite"></div>';
  const canvas = el.querySelector('canvas');
  const log = el.querySelector('.dx-crash__log');
  const g = canvas.getContext('2d', { willReadFrequently: true });
  if (lastFrame) g.drawImage(lastFrame, 0, 0); else { g.fillStyle = GREY[2]; g.fillRect(0, 0, 160, 224); }
  stageEl.appendChild(el);
  const still = loadSettings().reduceEffects;
  const rnd = (n) => Math.floor(Math.random() * n);

  // 8x8 tiles read from the wrong place, and whole bands slipping.
  function scramble(k) {
    for (let i = 0; i < 4 + k; i++) g.drawImage(canvas, rnd(20) * 8, rnd(28) * 8, 8 * (1 + rnd(3)), 8, rnd(20) * 8, rnd(28) * 8, 8 * (1 + rnd(3)), 8);
    const y = rnd(26) * 8;
    g.drawImage(canvas, 0, y, 160, 16, (rnd(5) - 2) * 8, y, 160, 16);
    // The wrong colors, now and then: slow enough not to strobe.
    if (k % 9 === 5) recolor(g, Object.values(PALETTES)[rnd(8)], 0, true);
  }
  function dead(k) {
    g.fillStyle = GREY[2];
    g.fillRect(0, 0, 160, 224);
    g.fillStyle = GREY[1];
    for (let y = (k * 5) % 32; y < 224; y += 32) g.fillRect(0, y, 160, 3);
  }

  const sound = playCrash({ stuck: (FROZEN + SCRAMBLE * 0.6) * STEP_MS / 1000, total: (FROZEN + SCRAMBLE + DEAD) * STEP_MS / 1000 });
  if (still) for (let k = 0; k < 6; k++) scramble(0);
  let step = 0;
  const timer = setInterval(() => {
    if (isPaused()) return;
    step += 1;
    const k = step - FROZEN;
    if (!still && k > 0 && k <= SCRAMBLE) scramble(k);
    if (k > SCRAMBLE && !still) dead(k);
    if (k > SCRAMBLE + DEAD) { clearInterval(timer); restart(); }
  }, STEP_MS);

  let wait = 0;
  let done = false;
  const finish = () => { if (done) return; done = true; onComplete(); };
  function restart() {
    canvas.hidden = true;
    let i = 0;
    const next = () => {
      if (i === LINES.length) { wait = later(finish, HOLD_MS); el.addEventListener('click', finish); return; }
      const p = document.createElement('p');
      p.textContent = LINES[i++];
      log.appendChild(p);
      sound.blip(i);
      wait = later(next, LINE_MS);
    };
    next();
  }

  return () => { clearInterval(timer); cancelLater(wait); sound.stop(); stageEl.innerHTML = ''; };
}
