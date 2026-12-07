// The FEELZ feed's channel music: the artist's own recordings only, each
// heard through a "playback device", because in the fiction you're hearing it
// through someone's phone or TV:
//
//   pastor  the Living Water Hour: Funky Lantern, through a TV speaker
//
// A channel with no song here gets the lake song under the whole feed
// (feedScene.js, the scene's `ambient`). To give a channel its own song, add
// an entry with its file. No synthesized placeholder loops.
// Everything goes into the game's master output (shell/audio.js
// getAudioGraph), so volume, mute and the sideways pause apply.
import { getAudioGraph, loadAudio } from './audio.js';

let current = null;

// ── The playback devices ────────────────────────────────────────────────────
function shaper(ctx, amount) {
  const ws = ctx.createWaveShaper();
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  ws.curve = curve;
  return ws;
}
function noiseBuffer(ctx, sec = 2) {
  const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
// A bed of noise (radio static, a crowd), band-limited, looping.
function noiseBed(ctx, dest, { freq, q = 0.7, gain }) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(bp).connect(g).connect(dest);
  src.start();
  return src;
}

// Input -> device -> out. Returns { input, stop }.
function device(ctx, out, kind) {
  const input = ctx.createGain();
  const level = ctx.createGain();
  const nodes = [];
  let chain = input;
  const add = (node) => { chain.connect(node); chain = node; nodes.push(node); return node; };
  const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return add(b); };
  const extras = [];
  if (kind === 'radio') {           // a car / shop radio, AM-ish
    filt('highpass', 320);
    filt('lowpass', 2100, 1.2);
    add(shaper(ctx, 2.2));
    level.gain.value = 0.55;
    extras.push(noiseBed(ctx, level, { freq: 3200, q: 0.5, gain: 0.05 }));
  } else if (kind === 'tv') {       // a TV in the next room
    filt('highpass', 160);
    filt('lowpass', 3600);
    level.gain.value = 0.55;
  } else if (kind === 'speaker') {  // a tiny Bluetooth speaker
    filt('highpass', 750, 1.4);
    filt('lowpass', 4800);
    add(shaper(ctx, 4));
    level.gain.value = 0.38;
  } else if (kind === 'wall') {     // through the bar wall, on a phone mic
    filt('lowpass', 280, 1.1);
    add(shaper(ctx, 1.6));
    level.gain.value = 0.14;
    extras.push(noiseBed(ctx, level, { freq: 900, q: 0.4, gain: 0.05 }));
  } else if (kind === 'echo') {     // clean, with a cold feedback echo
    const d = ctx.createDelay(1);
    d.delayTime.value = 0.43;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2600;
    input.connect(d).connect(tone).connect(fb).connect(d);
    tone.connect(level);
    level.gain.value = 0.45;
  } else {                          // 'clean'
    level.gain.value = 0.4;
  }
  chain.connect(level);
  level.connect(out);
  // Fade in.
  const g = level.gain.value;
  level.gain.setValueAtTime(0.0001, ctx.currentTime);
  level.gain.linearRampToValueAtTime(g, ctx.currentTime + 0.6);
  return {
    input,
    level,
    base: g,
    stop() {
      const t = ctx.currentTime;
      level.gain.cancelScheduledValues(t);
      level.gain.setValueAtTime(level.gain.value, t);
      level.gain.linearRampToValueAtTime(0.0001, t + 0.25);
      setTimeout(() => { extras.forEach((s) => { try { s.stop(); } catch { /* gone */ } }); level.disconnect(); }, 400);
    },
  };
}

const SONGS = {
  pastor: { device: 'tv', file: '/assets/lake-ulysses/audio/funky_lantern.mp3' },
};

export const CHANNEL_SONGS = Object.keys(SONGS);

// Start a channel's loop (stops the one before). Unknown id: silence.
export function playChannelMusic(id) {
  stopChannelMusic();
  const song = SONGS[id];
  if (!song) return;
  const { ctx, out } = getAudioGraph();
  const dev = device(ctx, out, song.device);
  const mine = { id, dev, src: null };
  current = mine;
  loadAudio(song.file).then((buffer) => {
    if (current !== mine) return; // left the channel while it loaded
    mine.src = fileLoop(ctx, dev, buffer);
  });
}

// A recorded track, looped, scaled to a steady level
// (rms ~0.01 into the device) so a hot master doesn't shout over the dialogue.
const TARGET_RMS = 0.01;
function fileLoop(ctx, dev, buffer) {
  const d = buffer.getChannelData(0);
  let sum = 0;
  const stride = 8;
  for (let i = 0; i < d.length; i += stride) sum += d[i] * d[i];
  const rms = Math.sqrt(sum / Math.ceil(d.length / stride)) || TARGET_RMS;
  const g = ctx.createGain();
  g.gain.value = Math.min(TARGET_RMS / rms, 4);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.connect(g).connect(dev.input);
  src.start();
  return src;
}

export function stopChannelMusic() {
  if (!current) return;
  try { current.src?.stop(); } catch { /* not started */ }
  current.dev.stop();
  current = null;
}
