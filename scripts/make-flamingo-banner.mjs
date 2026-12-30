#!/usr/bin/env node
// Draws Flamingo Express's chapter card art: the float on a dithered lake, one
// seamless 500x288 tile in 7 frames, stacked, like the title screen's lake
// (import-gm-title.mjs), so the card and its backdrop pan and boil the same way.
// PLACEHOLDER art.   node scripts/make-flamingo-banner.mjs
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { ART } from '../src/roam/art.js';

const W = 500; const H = 288; const FRAMES = 7; const K = 5;
const OUT = 'public/assets/flamingo-express';
const bird = ART.float.replace(/^\n/, '').split('\n');
const SHADE = [0, 0.3, 1, 1];
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const wave = (x, k, p) => Math.sin((x / W) * Math.PI * 2 * k + p); // whole waves only: it tiles

const px = Buffer.alloc(W * H * FRAMES);
for (let f = 0; f < FRAMES; f++) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const hills = 58 - 16 * Math.abs(wave(x, 1, 0.6)) - 7 * wave(x, 3, 1);
      let v;
      if (y < hills) v = 0.2 + 0.6 * (y / 58) + 0.16 * wave(x, 2, y / 14) * wave(x, 1, 2);
      else if (y < 66) v = 0.06;
      else v = 0.5 - 0.3 * ((y - 66) / 222) + 0.2 * (wave(x, 9, y * 0.9) > 0.75 ? 1 : 0);
      px[(f * H + y) * W + x] = v > rnd() ? 235 : 12;
    }
  }
  for (const [bx, by] of [[60, 62 + (f % 4 < 2 ? 0 : 2)], [310, 84 + (f % 4 < 2 ? 2 : 0)]]) {
    bird.forEach((row, r) => [...row].forEach((ch, c) => {
      if (ch === '.') return;
      for (let i = 0; i < K * K; i++) {
        const x = (bx + c * K + (i % K)) % W; const y = by + r * K + Math.floor(i / K);
        if (y < H) px[(f * H + y) * W + x] = SHADE[ch] > rnd() ? 235 : 12;
      }
    }));
  }
}
mkdirSync(OUT, { recursive: true });
await sharp(px, { raw: { width: W, height: H * FRAMES, channels: 1 } }).png({ palette: true, colours: 4, compressionLevel: 9 }).toFile(`${OUT}/card_bg.png`);
console.log(`wrote ${OUT}/card_bg.png`);
