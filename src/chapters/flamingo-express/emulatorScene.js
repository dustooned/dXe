// How the chapter opens: a phone with a loud wallpaper and one app that should
// not be on it. Tap the icon, sit through its splash, and the "game" boots.
// The emulator is made up; so is everything it says. PLACEHOLDER.
import '../../scenes/roam.css';
import { thing } from '../../roam/art.js';
import { later, cancelLater } from '../../shell/pauseBus.js';
import { playSfx } from '../../shell/audio.js';

const LOAD = ['CHECKING LICENSE... SKIPPED', 'flamingo_express_FINAL(2).rom', 'REMOVING WATERMARK... FAILED', 'THIS IS NOT A VIRUS'];
const LINE_MS = 650;

// Big hard-pixel flamingo on sunset stripes, stretched like a downloaded JPEG.
function wallpaper(w, h, { icon = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const stripes = icon ? ['#ffe000', '#ff7a00'] : ['#2b00a8', '#7a00c8', '#d800b0', '#ff3c78', '#ff8a3c', '#ffd23c', '#00c8c8', '#0078d8'];
  stripes.forEach((s, i) => { g.fillStyle = s; g.fillRect(0, Math.floor((h / stripes.length) * i), w, h); });
  // The float, as a flat pink cut-out with its own dark outline.
  const src = thing('float');
  const bird = document.createElement('canvas');
  bird.width = src.width; bird.height = src.height;
  const b = bird.getContext('2d');
  b.drawImage(src, 0, 0);
  const img = b.getImageData(0, 0, bird.width, bird.height);
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i] > 40) { img.data[i] = 255; img.data[i + 1] = 100; img.data[i + 2] = 180; }
  b.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = false;
  if (icon) g.drawImage(bird, 1, 4, 24, 16); else g.drawImage(bird, -w * 0.15, h * 0.3, w * 1.35, h * 0.42);
  return c;
}

export function mount(stageEl, scene, { onComplete }) {
  const el = document.createElement('div');
  el.className = 'dx-emu';
  el.innerHTML = `
    <div class="dx-emu__status"><span>NO SIM</span><span>3:07</span><span>9%</span></div>
    <button type="button" class="dx-emu__app"><span class="dx-emu__icon"><b>99</b></span>PokitPlay 9000 FREE</button>
    <p class="dx-emu__toast">1 app from an unknown source</p>`;
  el.prepend(wallpaper(78, 160));
  el.querySelector('.dx-emu__icon').prepend(wallpaper(26, 24, { icon: true }));
  stageEl.appendChild(el);

  let timer = 0;
  el.querySelector('button').addEventListener('click', () => {
    playSfx('tap');
    el.classList.add('is-booting');
    el.innerHTML = `
      <p class="dx-emu__logo">PokitPlay<b>9000</b></p>
      <p class="dx-emu__tag">FREE EDITION. 100% LEGAL*</p>
      <div class="dx-emu__log" aria-live="polite"></div>
      <div class="dx-emu__bar"><i></i></div>
      <p class="dx-emu__tag">*in some places</p>`;
    let i = 0;
    const next = () => {
      if (i === LOAD.length) { onComplete(); return; }
      const p = document.createElement('p');
      p.textContent = LOAD[i++];
      el.querySelector('.dx-emu__log').appendChild(p);
      el.querySelector('i').style.width = `${[12, 71, 64, 99][i - 1]}%`;
      playSfx('tick');
      timer = later(next, i === LOAD.length ? LINE_MS * 2 : LINE_MS);
    };
    next();
  }, { once: true });

  return () => { cancelLater(timer); stageEl.innerHTML = ''; };
}
