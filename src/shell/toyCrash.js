// The toy console breaking: one note stuck and stuttering over a hum, wrong
// data played as sound, then everything sliding down and out.
// (chapters/flamingo-express/crashScene.js). Kept quiet: it's a joke, not a fright.
import { getAudioGraph } from './audio.js';

export function playCrash({ stuck, total }) {
  const { ctx, out } = getAudioGraph();
  const t = ctx.currentTime + 0.02;
  const bus = ctx.createGain();
  bus.gain.value = 0.5;
  bus.connect(out);
  const tone = (type, f, at, len, peak) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f, at);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peak, at);
    gain.gain.setTargetAtTime(0, at + len * 0.8, len * 0.1);
    osc.connect(gain).connect(bus);
    osc.start(at);
    osc.stop(at + len + 0.1);
    osc.onended = () => gain.disconnect();
    return osc;
  };
  tone('triangle', 58, t, total, 0.16);
  for (let at = 0; at < stuck; at += 0.11) tone('square', 587, t + at, 0.07, 0.07);          // the toy box's first note, stuck
  for (let at = 0.7; at < total - 0.6; at += 0.13 + Math.random() * 0.2) {                    // garbage
    tone(Math.random() < 0.5 ? 'square' : 'sawtooth', 90 * 2 ** (Math.random() * 4.5), t + at, 0.05 + Math.random() * 0.1, 0.045);
  }
  const slide = tone('sawtooth', 587, t + stuck, total - stuck, 0.07);                        // and down
  slide.frequency.exponentialRampToValueAtTime(38, t + total);
  return {
    // One dull beep per line of the restart; the last one is lower.
    blip(i) { tone('square', i === 4 ? 98 : 196, ctx.currentTime, 0.12, 0.07); },
    stop() { bus.gain.setTargetAtTime(0, ctx.currentTime, 0.05); setTimeout(() => bus.disconnect(), 400); },
  };
}
