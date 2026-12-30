// The chapter's own title screen: night water, the flamingo float drifting,
// the name in chunky pixels, all in the four greys. Drawn at 160 px wide like the rooms, so its
// pixels are the same size as the game's. PLACEHOLDER art.
import '../../scenes/roam.css';
import { layout } from '../../roam/config.js';
import { GREY } from '../../roam/palettes.js';
import { thing } from '../../roam/art.js';
import { isPaused } from '../../shell/pauseBus.js';
import { loadSettings } from '../../shell/settings.js';
import { playSfx } from '../../shell/audio.js';

// 5x7 capitals, only the ones the name needs.
const FONT = {
  A: '01110100011000111111100011000110001', E: '11111100001000011110100001000011111',
  F: '11111100001000011110100001000010000', G: '01111100001000010011100011000101111',
  I: '11111001000010000100001000010011111', L: '10000100001000010000100001000011111',
  M: '10001110111010110001100011000110001', N: '10001110011010110011100011000110001',
  O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000',
  R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110',
  X: '10001100010101000100010101000110001',
};
const W = 160;
const H = Math.ceil(layout().refH - layout().top) + 2; // the stage, under the gear's strip
const SEA = 176; // the waterline

function word(g, text, y, size) {
  const step = 6 * size;
  const x0 = Math.round((W - (text.length * step - size)) / 2);
  // A dark drop one pixel down and right, then the letters.
  for (const [d, shade] of [[size, 1], [0, 3]]) {
    [...text].forEach((ch, i) => [...FONT[ch]].forEach((bit, n) => {
      if (bit !== '1') return;
      g.fillStyle = GREY[shade];
      g.fillRect(x0 + i * step + (n % 5) * size + d, y + Math.floor(n / 5) * size + d, size, size);
    }));
  }
}

function paint(g, t) {
  const box = (shade, x, y, w, h) => { g.fillStyle = GREY[shade]; g.fillRect(x, y, w, h); };
  box(0, 0, 0, W, 120);
  box(1, 0, 120, W, SEA - 120);
  for (let i = 0; i < 12; i++) box(3, (i * 53) % W, (i * 31) % 110, 1, 1);
  // Two roofs, up to their necks.
  for (const [x, w, h] of [[10, 40, 14], [112, 34, 12]]) for (let i = 0; i < h; i++) box(0, x + i, SEA - 1 - i, w - i * 2, 1);
  box(2, 0, SEA, W, H - SEA);
  for (let i = 0; i < 24; i++) box(3, (i * 47 + t) % (W + 8) - 8, SEA + 6 + ((i * 29) % (H - SEA - 8)), 7, 1);
  g.drawImage(thing('float'), 64 + Math.round(Math.sin(t / 9) * 6), SEA + 6 + (t % 8 < 4 ? 0 : 1));
  word(g, 'FLAMINGO', 46, 3);
  word(g, 'EXPRESS', 76, 3);
}

// The picture slipping: a few rows torn sideways, a band turned inside out.
// Bursts of it, starting just after the name has been up long enough to read.
const glitching = (t) => t >= 9 && (t - 9) % 40 < 7;
function tear(g, t) {
  for (let i = 0; i < 6; i++) {
    const y = (i * 41 + t * 67) % (H - 24);
    const h = 3 + ((i * 7 + t) % 14);
    g.drawImage(g.canvas, 0, y, W, h, ((i * 13 + t * 29) % 40) - 20, y, W, h);
  }
  g.globalCompositeOperation = 'difference';
  g.fillStyle = GREY[3];
  g.fillRect(0, 40 + ((t * 37) % 70), W, 9);
  g.globalCompositeOperation = 'source-over';
}

export function mount(stageEl, scene, { onComplete }) {
  const el = document.createElement('div');
  el.className = 'dx-flamingo';
  el.innerHTML = '<canvas role="img" aria-label="Flamingo Express"></canvas><button type="button" class="dx-btn">START</button>';
  const canvas = el.querySelector('canvas');
  const small = document.createElement('canvas');
  small.width = W; small.height = H;
  const g = small.getContext('2d');
  stageEl.appendChild(el);
  const k = Math.max(1, Math.ceil((canvas.clientWidth * (window.devicePixelRatio || 1)) / W));
  canvas.width = W * k; canvas.height = H * k;
  const out = canvas.getContext('2d');
  out.imageSmoothingEnabled = false;
  const still = loadSettings().reduceEffects;
  let t = 0;
  const show = () => { paint(g, t); if (!still && glitching(t)) tear(g, t); out.drawImage(small, 0, 0, canvas.width, canvas.height); };
  show();
  const timer = setInterval(() => { if (still || isPaused()) return; t += 1; if (t === 9) playSfx('static'); show(); }, 160);
  el.querySelector('button').addEventListener('click', () => { playSfx('ping'); onComplete(); }, { once: true });
  return () => { clearInterval(timer); stageEl.innerHTML = ''; };
}
