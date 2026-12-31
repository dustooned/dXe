// Chapter 2, first slice: the bootleg emulator it opens in, its title
// screen, her house, the rabbit and the toys (FEELZ), the flooded yard, one
// fight, and the crash that ends the demo. Walking is scenes/roamScene.js; the fight is Chapter 1's dialog
// scene untouched, with a pixel-art portrait. Playable as a BETA
// (chapters/registry.js), with a page up front that says so.
// Nothing here is saved, so it can't disturb a Chapter 1 run.
import { createStore } from '../../shell/state.js';
import { createSceneSequencer } from '../../engine/sceneSequencer.js';
import { playStaticTransition } from '../../ui/staticTransition.js';
import { forgetMeters } from '../../ui/statusBar.js';
import * as hud from '../../shell/hud.js';
import * as audio from '../../shell/audio.js';
import { kid, join, FRIENDS } from '../../engine/kidVoice.js';
import * as dialogScene from '../../scenes/dialogScene.js';
import * as roamScene from '../../scenes/roamScene.js';
import { playToyMusic, stopToyMusic } from '../../shell/toyMusic.js';
import { playAnimal, hushAnimals, preloadAnimals } from '../../shell/animalVoices.js';
import * as betaScene from './betaScene.js';
import * as crashScene from './crashScene.js';
import * as emulatorScene from './emulatorScene.js';
import * as titleScene from './titleScene.js';
import * as feelzScene from './feelzScene.js';
import { thing, girl, portraitUrl } from '../../roam/art.js';
import { GREY, PALETTES, majorEmotion } from '../../roam/palettes.js';
import { WORLD } from './world.js';
import fish from './content/fish.json';

export const id = 'flamingo-express';

const girlFace = (palette) => portraitUrl(girl('down'), { crop: [1, 0, 14, 14], paper: GREY[1], palette });
const fishFace = (palette) => portraitUrl(thing('fish'), { palette });
const charm = (name) => (palette) => portraitUrl(thing(name), { palette });
const fishMood = majorEmotion(fish);

// After a fight they join her backpack, and she's back where she was standing. The
// body line lives outside the scene, so it's cleared here or it would hang over
// the pad.
const battle = {
  mount(el, scene, ctx) {
    const unmount = dialogScene.mount(el, scene, {
      ...ctx,
      onComplete: () => {
        const mood = majorEmotion(scene.npc);
        const before = ctx.run.get();
        if (!before.party.some((p) => p.emotion === mood)) kid.joined[mood] = FRIENDS[scene.id];
        const party = join(before.party, scene.id, mood);
        kid.carry(party);
        ctx.run.set({ party, joined: scene.id });
        ctx.onComplete({ jumpTo: 'roam' });
      },
    });
    return () => { unmount?.(); document.querySelectorAll('.dx-feel-body').forEach((n) => n.remove()); };
  },
};

// Choosing the toys goes back to the room as well.
const toys = {
  mount: (el, scene, ctx) => feelzScene.mount(el, scene, { ...ctx, onComplete: () => ctx.onComplete({ jumpTo: 'roam' }) }),
};

const scenes = () => [
  { type: 'beta', id: 'beta' },
  { type: 'emulator', id: 'emulator' },
  { type: 'title', id: 'title' },
  { type: 'roam', id: 'roam', world: WORLD, moods: { fish: fishMood }, avatars: { 'THE GIRL': girlFace, FISH: fishFace, IT: charm('it'), SO: charm('so'), RABBIT: charm('rabbit'), PHONE: charm('phone') } },
  { type: 'feelz', id: 'feelz', face: charm('rabbit') },
  { type: 'battle', id: 'fish', npc: { ...fish, portrait: fishFace() }, bust: portraitUrl(thing('fish'), { paper: null, palette: PALETTES[fishMood] }) },
  { type: 'crash', id: 'crash' },
];

// What Chapter 1's battle expects a run to hold. Her wheel is
// her backpack (kid.wheel), so the class is only there to be read; the Therapist's lessons count as heard.
const startState = {
  integrity: 5, trust: 5, stability: 5, lucidity: 5,
  truthDebt: 0, lieStreak: 0, cozySaid: 0, lakeHealth: 1,
  loadout: 'Crystals', noPhone: true, scopeExplained: true,
  coachSeen: ['battle', 'scope', 'delivery', 'mask', 'connected', 'sight_fog', 'sight_clock', 'sight_battery'],
  ledger: [], bloomsFired: [], mindsEntered: [], unlocked: [], pendingFresh: [], storiesHeard: [],
  emotionCounts: {}, choices: {}, bonds: {}, giftedBy: {}, pressureSaid: {}, said: {}, guard: {}, openers: {}, secrets: {}, checkIn: {},
  itLastSide: null, giftTag: null, whiteBonus: 0, onEdge: false,
  party: [], joined: null, // her backpack, and who has just climbed in (kidVoice.js)
  roam: null, // where she is (roam/roam.js snapshot)
  // Left behind by a fight; named here so the demo's restart clears them too.
  pendingConnected: null, lastParting: null, cheer: false, lastHat: null, itLastLean: null, didCall: false,
};

// The demo's end: back to the title as if none of it happened.
const crash = {
  mount: (el, scene, ctx) => crashScene.mount(el, scene, {
    ...ctx,
    onComplete: () => { ctx.run.set(startState); kid.carry([]); kid.joined = {}; forgetMeters(); ctx.onComplete({ jumpTo: 'title' }); },
  }),
};

// The fight has its own sound; the phone has none.
const MUSIC = { title: 'title', roam: 'lake', feelz: 'lake' };

export function mount(stageEl, { exit, restart, startSceneId }) {
  forgetMeters();
  kid.set({ it: charm('it')(), so: charm('so')() });
  preloadAnimals();
  audio.setWheelVoice(playAnimal); // the wheel's notes, sung by the toys
  const sequencer = createSceneSequencer({
    scenes: scenes(),
    handlers: { beta: betaScene, crash, emulator: emulatorScene, title: titleScene, feelz: toys, roam: roamScene, battle },
    context: { run: createStore(startState), exit, chapterId: id },
    transitionFn: playStaticTransition,
    startSceneId,
    onSceneChange: (scene) => { hud.setSkip(null); playToyMusic(MUSIC[scene.type] ?? null); },
  });
  hud.setChapterActive({ onRestart: restart, getLedger: () => [] });
  sequencer.mount(stageEl);
  return function unmount() {
    hud.setChapterActive(null);
    sequencer.unmount();
    audio.stopLeitmotif();
    stopToyMusic();
    hushAnimals();
    audio.setWheelVoice(null);
    kid.clear();
  };
}
