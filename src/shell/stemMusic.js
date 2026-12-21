// Battle music from exported stems: one audio loop per stage of the fight,
// plus a secret layer, all cut from one long take of the song
// (docs/MUSIC_PIPELINE.md). Settings live in
// src/chapters/<chapter>/content/stems/<npc>.json; the files in
// public/assets/<chapter>/music/<npc>/.
//
//   const music = createStemMusic(settings);
//   music.start();            // from a user gesture; loads, then plays stage 1
//   music.answerGiven();      // the next stage comes in on the next bar line
//   music.setCloseness(0.7);  // the secret layer fades in near a full connection
//   music.end({ fade: 0.8 });
//
// Every loop keeps running in step under the others, so a stage change is a
// quick crossfade on a bar line and the song never restarts.
import { getAudioGraph, loadAudio } from './audio.js';
import { barSeconds, nextBarTime, loopOffset, stageFor, secretWanted } from '../engine/stemClock.js';

const XFADE = 0.03; // seconds: short enough to land on the beat, long enough not to click

export function createStemMusic(settings) {
  const dir = settings.dir.endsWith('/') ? settings.dir : settings.dir + '/';
  const barSec = barSeconds(settings.bpm, settings.beatsPerBar ?? 4);
  const level = settings.volume ?? 0.12;
  const secret = settings.secret ?? null;

  let graph = null;
  let bus = null;
  let t0 = 0;
  let loops = [];        // [{ src, gain }] per stage, all running in step
  let secretLoop = null; // { src, gain }
  let stage = 0;
  let answers = 0;
  let secretOn = false;
  let ducked = false;
  let generation = 0;
  let running = false;

  const fadeTo = (param, value, at, sec) => {
    param.cancelScheduledValues(at);
    param.setValueAtTime(param.value, at);
    param.linearRampToValueAtTime(value, at + sec);
  };

  function showStage(next, now) {
    if (!running || next === stage) { stage = next; return; }
    const at = nextBarTime(t0, now, barSec);
    fadeTo(loops[stage].gain.gain, 0, at, XFADE);
    fadeTo(loops[next].gain.gain, 1, at, XFADE);
    stage = next;
  }

  return {
    settings,
    // Loads the loops (once per encounter) and starts them on stage 1.
    // Must follow a user gesture. Resolves when the music is playing.
    async start() {
      const mine = ++generation;
      graph = getAudioGraph();
      const urls = settings.stages.map((s) => dir + s.file);
      const buffers = await Promise.all([...urls, ...(secret ? [dir + secret.file] : [])].map(loadAudio));
      if (mine !== generation) return; // ended while loading
      const { ctx, out } = graph;
      bus = ctx.createGain();
      bus.gain.value = ducked ? 0.0001 : level;
      bus.connect(out);
      t0 = ctx.currentTime + 0.1;
      const make = (buffer, on) => {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const gain = ctx.createGain();
        gain.gain.value = on ? 1 : 0;
        src.connect(gain).connect(bus);
        src.start(t0);
        return { src, gain };
      };
      stage = stageFor(answers, settings.stages.length);
      loops = buffers.slice(0, urls.length).map((b, i) => make(b, i === stage));
      if (secret) secretLoop = make(buffers[urls.length], secretOn);
      running = true;
    },
    // One answer moves the fight one stage on (warm or cold alike: the music
    // is the conversation getting deeper, never a verdict).
    answerGiven() {
      answers++;
      const next = stageFor(answers, settings.stages.length);
      if (running) showStage(next, graph.ctx.currentTime); else stage = next;
    },
    // Closeness 0..1 (the scope's meter). Near a full connection the secret
    // layer fades in; it leaves only if the player drifts well away.
    setCloseness(c) {
      if (!secret) return false;
      const want = secretWanted(secretOn, c, secret.joinsAt ?? 0.6, secret.hysteresis ?? 0.15);
      if (want !== secretOn && running) {
        const t = graph.ctx.currentTime;
        fadeTo(secretLoop.gain.gain, want ? 1 : 0, t, secret.fadeSec ?? 2);
      }
      secretOn = want;
      return secretOn;
    },
    // A trauma story is told over near-silence: the whole song steps back.
    duck(on, fade = 0.8) {
      ducked = !!on;
      if (!bus) return;
      bus.gain.setTargetAtTime(on ? 0.0001 : level, graph.ctx.currentTime, Math.max(0.01, fade / 3));
    },
    end({ fade = 0.8 } = {}) {
      generation++;
      if (!running) return;
      running = false;
      const t = graph.ctx.currentTime;
      fadeTo(bus.gain, 0, t, fade);
      for (const l of [...loops, ...(secretLoop ? [secretLoop] : [])]) {
        try { l.src.stop(t + fade + 0.05); } catch { /* already stopped */ }
      }
      const closing = bus;
      setTimeout(() => closing.disconnect(), (fade + 0.3) * 1000);
      loops = [];
      secretLoop = null;
      bus = null;
    },
    // For checks: which stage is playing and whether the secret layer is on.
    state: () => ({ stage, answers, secretOn, running }),
  };
}
