// The walking rules (src/roam/), checked in plain node.   npm run test:roam
import { createRoam, createClock } from '../src/roam/roam.js';
import { ROAM, layout, cinemaBars } from '../src/roam/config.js';
import { readFileSync, existsSync } from 'node:fs';
import { PALETTES, majorEmotion, ditherShade } from '../src/roam/palettes.js';
import { kid, SAY, REACT, BODY, TOYS, FRIENDS, join, ANIMALS } from '../src/engine/kidVoice.js';
import { composeSay } from '../src/engine/sayTone.js';
import { EMOTION_ORDER, emotionsForClass } from '../src/engine/loadout.js';
import { TITLE_TUNE, TOY_TUNE } from '../src/shell/toyTunes.js';
import { noteToFrequency } from '../src/shell/harmony.js';
import { CHAPTERS, chapterStatus, featuredChapter } from '../src/chapters/registry.js';
import { createSceneSequencer } from '../src/engine/sceneSequencer.js';
import { MODELS } from '../src/roam/models.js';
import { WORLD } from '../src/chapters/flamingo-express/world.js';

let failed = 0; let passed = 0;
const check = (name, ok, detail = '') => { if (ok) passed++; else { failed++; console.log(`FAIL  ${name}  ${detail}`); } };
const hold = (sim, input, n) => { for (let i = 0; i < n; i++) sim.step(input); return sim; };

// An open 10x8 room with one block at (5,4).
const open = { start: { room: 'a', x: 32, y: 32 }, rooms: { a: { things: [], map: ['..........', '..........', '..........', '..........', '.....#....', '..........', '..........', '..........'] } } };
const place = (x, y, cfg) => createRoam(open, { cfg: cfg ?? ROAM, state: { room: 'a', x, y } });

let s = hold(place(32, 32), { right: true }, 40);
check('straight: 1 px a step', s.player.x === 72 && s.player.y === 32);
s = hold(place(32, 16), { right: true, down: true }, 20);
check('diagonal: 0.75 px on each axis', s.player.x === 47 && s.player.y === 31);
s = hold(place(32, 16, { ...ROAM, normalizeDiagonal: true }), { right: true, down: true }, 20);
check('diagonal, normalized: as fast as straight', Math.abs(Math.hypot(s.player.x - 32, s.player.y - 16) - 20) < 1e-6);
s = hold(place(32, 64), { right: true }, 200);
check('a wall stops her flush against it', s.player.x + ROAM.box.x + ROAM.box.w === 80, s.player.x);
s = hold(place(60, 57), { right: true, down: true }, 15);
check('pushing diagonally slides along a wall', s.player.x + ROAM.box.x + ROAM.box.w === 80 && s.player.y > 57, JSON.stringify(s.player));
s = hold(place(60, 52), { right: true }, 40);
check('a clipped corner eases her around it', s.player.x > 80, s.player.x);
s = hold(place(60, 52, { ...ROAM, cornerPx: 0 }), { right: true }, 40);
check('corner help can be turned off', s.player.x === 67, s.player.x);
for (const [d, axis, v] of [['left', 'x', -3], ['right', 'x', 147], ['up', 'y', -6], ['down', 'y', 113]]) {
  s = hold(place(96, 16), { [d]: true }, 300);
  check(`the room's edge holds: ${d}`, s.player[axis] === v || (d === 'down' && s.player.y === v), JSON.stringify(s.player));
}

// The clock: the same walk on any screen, and no fast-forward after a hitch.
for (const fps of [30, 60, 90, 144]) {
  const clock = createClock(); let n = 0;
  for (let i = 0; i < fps * 10; i++) n += clock.advance(1000 / fps);
  check(`clock: ${fps} fps gives 59.7 steps a second`, Math.abs(n - 597) <= 1, n);
}
check('clock: a long hitch is dropped', createClock().advance(5000) === ROAM.maxCatchUp);

const SEEN = { rabbit: true, 'story:house': true, 'story:yard': true };

// Doors: out to the yard and back, at the measured steps.
for (const [from, dir, to, lock] of [[{ room: 'house', x: 64, y: 130 }, 'down', 'yard', 62], [{ room: 'yard', x: 64, y: 46 }, 'up', 'house', 63]]) {
  s = createRoam(WORLD, { state: { ...from, flags: SEEN } });
  let n = 0;
  while (!s.door && n++ < 60) s.step({ [dir]: true });
  const { spawn } = s.door.door;
  hold(s, { [dir]: true }, 18);
  check(`door to the ${to}: still here at 18`, s.roomId === from.room && s.fade() > 0.9);
  s.step({});
  check(`door to the ${to}: room changes at 19, in the dark`, s.roomId === to && s.fade() === 1);
  hold(s, {}, 7);
  check(`door to the ${to}: placed at 26`, s.player.x === spawn.x && s.player.y === spawn.y && s.player.facing === spawn.facing);
  hold(s, { [dir]: true }, lock - 27);
  check(`door to the ${to}: no control before ${lock}`, !!s.door && s.player.y === spawn.y);
  s.step({}); s.step({ [dir]: true });
  check(`door to the ${to}: control after ${lock}`, !s.door && s.player.y !== spawn.y);
}

// The world: maps are square, arrivals are clear, and she can reach it all.
for (const [id, r] of Object.entries(WORLD.rooms)) {
  check(`${id}: every row is 10 wide and it fits the phone`, r.map.every((row) => row.length === ROAM.cols) && r.map.length <= layout().maxRows);
  for (const d of r.doors) check(`${d.id}: arrives somewhere clear`, !createRoam(WORLD, { state: { room: d.to, ...d.spawn } }).blocked(d.spawn.x, d.spawn.y));
  const start = id === 'house' ? WORLD.start : WORLD.rooms.house.doors[0].spawn;
  const w = createRoam(WORLD, { state: { ...start, room: id } });
  const seen = new Set(); const found = new Set(); const todo = [[start.x, start.y]];
  while (todo.length) {
    const [x, y] = todo.pop();
    if (seen.has(`${x},${y}`) || w.blocked(x, y)) continue;
    seen.add(`${x},${y}`);
    for (const facing of ['up', 'down', 'left', 'right']) { Object.assign(w.player, { x, y, facing }); const t = w.inReach(); if (t) found.add(t.id); }
    todo.push([x + 4, y], [x - 4, y], [x, y + 4], [x, y - 4]);
  }
  check(`${id}: everything can be reached`, found.size === r.things.length, [...found].join());
}

// The fish: talk, fight once, and her place is kept.
s = createRoam(WORLD, { state: { room: 'yard', x: 72, y: 158, facing: 'down', flags: SEEN } });
s.step({ act: true });
check('fish: A starts the talk, and it leads to the fight', s.talk?.id === 'fish' && s.battleOf(s.talk) === 'fish');
const y0 = s.player.y; hold(s, { up: true }, 30);
check('fish: she stands still while they talk', s.player.y === y0);
s.flags.fish = true;
s = createRoam(WORLD, { state: s.snapshot() });
check('fish: after the fight she is where she was, and the fish has left the yard', s.player.x === 72 && !s.things().some((t) => t.id === 'fish'));
const three = ['Anger', 'Happy', 'Trust'].map((emotion) => ({ emotion }));
const four = join(three, 'fish', 'Fear');
check('party: the fish joins, once', four.length === 4 && join(four, 'fish', 'Fear').length === 4);
kid.set(null); kid.carry(four);
check('party: her wheel is exactly who she carries', emotionsForClass('Guns').join() === 'Anger,Happy,Trust,Fear');
kid.carry(join([{ emotion: 'Fear' }], 'fish', 'Fear'));
check('party: two with one feeling share its place', emotionsForClass('Guns').join() === 'Fear');
kid.clear();
check('party: Chapter 1 has its own wheel back', emotionsForClass('Guns').join() === 'Anger,Fear,Sadness');

// Story points: once each. The keychain answers when nothing else does.
s = createRoam(WORLD); s.step({});
check('story: the house opens on the narrator', s.talk?.id === 'story:house' && s.talk.lines[0].who === 'NARRATOR');
s.endTalk(); s.step({}); check('story: only once', !s.talk);
s.step({ act: true }); const k1 = s.talk?.lines; s.endTalk(); s.step({ act: true });
check('keychain: A with nothing near talks to IT and SO, with something new next time', k1?.some((l) => l.who === 'IT') && s.talk.lines !== k1);
const who = new Set(['NARRATOR', 'THE GIRL', 'IT', 'SO', 'FISH', 'RADIO', 'RABBIT', 'PHONE']);
const spoken = Object.values(WORLD.rooms).flatMap((r) => [r.story, ...r.keychain, ...r.things.flatMap((t) => [t.lines, t.after ?? [], t.joins ?? [], t.fix ? [t.fix.hint, t.fix.done, ...t.fix.after, ...(t.fix.finds ?? []), ...(t.fix.then?.lines ?? [])] : []])]).flat();
check('lines: every speaker is known, and it fits the box', spoken.every((l) => who.has(l.who) && l.text.length <= (l.who === 'NARRATOR' ? 130 : 84)), JSON.stringify(spoken.find((l) => !who.has(l.who) || l.text.length > (l.who === 'NARRATOR' ? 130 : 84))));
for (const [n, t] of Object.entries({ SAY, REACT })) check(`kid voice: ${n} covers every feeling both ways`, EMOTION_ORDER.every((e) => t[e]?.truth && t[e]?.lie));
check('kid voice: a body line for every feeling', EMOTION_ORDER.every((e) => BODY[e]));
kid.set(null); const said = composeSay('That was my daddy.', 'Fear', 'truth'); kid.clear();
check('kid voice: on for her, off again for Chapter 1', said === `That was my daddy${SAY.Fear.truth}` && composeSay('X.', 'Fear', 'truth') !== `X${SAY.Fear.truth}`);

// Getting out: the door's locked, the radio has the key, her feet nearly leave
// without her, and the rabbit stops her on the doorstep to pack some friends.
const radio = WORLD.rooms.house.things.find((t) => t.id === 'radio');
s = createRoam(WORLD, { state: { room: 'house', x: 64, y: 130, flags: { 'story:house': true } } });
hold(s, { down: true }, 20);
check('door: locked, and points at the radio', !s.door && s.talk?.lines.some((l) => /radio/.test(l.text)));
s.endTalk(); hold(s, { down: true }, 20);
check('door: says so once per try, not forever', !s.talk && !s.door && !s.script);
for (const [x, y] of [[104, 40], [96, 48], [112, 40], [86, 40]]) {
  s = createRoam(WORLD, { state: { room: 'house', x, y, flags: { 'story:house': true } } });
  if (s.blocked(x, y)) continue;
  s.say(radio); s.fix(radio); s.endTalk();
  let n = 0; let ranInto = false;
  while (!s.talk && n++ < 600) { s.step({ up: true, left: true, act: true }); ranInto ||= !!s.door || s.blocked(s.player.x, s.player.y); }
  check(`key: from ${x},${y} she walks to the door by herself, whatever is pressed`, !ranInto && n < 260 && s.player.y === 134 && s.player.x === 64 && s.roomId === 'house', JSON.stringify(s.player));
}
check('key: the rabbit stops her, and it leads to the toys', s.talk.lines[0].text === 'Hold on.' && s.battleOf(s.talk) === 'feelz' && s.player.facing === 'up');
s.flags[s.talk.id] = true;
s = createRoam(WORLD, { state: s.snapshot() }); hold(s, { down: true }, 20);
check('key: packed, the door opens', !!s.door);
check('animals: a sound for every feeling, and the two charms', [...EMOTION_ORDER.map((e) => ANIMALS[e]), 'it', 'so'].every((n) => existsSync(new URL(`../public/assets/flamingo-express/animals/${n}.wav`, import.meta.url))));
check('toys: a 9x9 animal for every feeling', EMOTION_ORDER.every((e) => TOYS[e]?.rows.length === 9 && TOYS[e].rows.every((r) => /^[.#]{9}$/.test(r))) && Object.values(FRIENDS).every((f) => f.rows.length === 9 && f.rows.every((r) => r.length === 9)));

// Colors: the fish's place wears the fish's main feeling; every palette is four shades.
const fish = JSON.parse(readFileSync(new URL('../src/chapters/flamingo-express/content/fish.json', import.meta.url)));
check('palette: the fish is mostly afraid', majorEmotion(fish) === 'Fear');
check('palette: the most common mood wins', majorEmotion({ nodes: { a: { mood: 'Fear' }, b: { mood: 'Anger' }, c: { mood: 'Anger' } } }) === 'Anger');
check('palette: all eight feelings, four shades each', EMOTION_ORDER.every((e) => PALETTES[e]?.length === 4));

// Fixing: offered once, remembered, and the fish mentions it.
const yard = WORLD.rooms.yard.things; const floaty = yard.find((t) => t.id === 'float'); const fishy = yard.find((t) => t.id === 'fish');
s = createRoam(WORLD);
const quiet = s.linesOf(fishy).length;
check('fix: the float can be fixed, the mailbox has nothing wrong', s.canFix(floaty) && !s.canFix(yard.find((t) => t.id === 'mailbox')));
s.fix(floaty);
s = createRoam(WORLD, { state: s.snapshot() });
check('fix: stays fixed, with new words', !s.canFix(floaty) && s.linesOf(floaty)[0] === floaty.fix.after[0]);
check('fix: the fish saw', s.linesOf(fishy).length === quiet + 1);
// The models: every thing she can look at has one, built from known shapes.
check('demo: the fish joining leads to the crash, and she has the phone before the fight', fishy.then === 'crash' && WORLD.rooms.house.things.find((t) => t.id === 'radio').fix.then.lines.some((l) => /phone/.test(l.text)) && fishy.lines.some((l) => l.who === 'PHONE'));
const lookable = Object.values(WORLD.rooms).flatMap((r) => r.things).filter((t) => !t.battle && t.id !== 'rabbit');
check('models: every object has a close-up', lookable.every((t) => MODELS[t.art]?.length));
check('models: every fixable one looks different fixed', lookable.filter((t) => t.fix).every((t) => MODELS[t.art].some((m) => m.when === 'fixed') && MODELS[t.art].some((m) => m.when === 'broken')));
check('models: shapes and numbers make sense', Object.values(MODELS).flat().every((m) => ['box', 'tube', 'ring', 'gem', 'cone'].includes(m.shape) && m.size.every((n) => n > 0) && m.at.length === 3 && m.shade >= 0 && m.shade <= 1));

// Quitting during the static between scenes: the next scene must not turn up after.
{
  const mounted = []; let afterStatic;
  const seq = createSceneSequencer({
    scenes: [{ type: 'a', id: 'one' }, { type: 'a', id: 'two' }], context: {},
    handlers: { a: { mount: (el, scene, ctx) => { mounted.push(scene.id); seq.next = ctx.onComplete; } } },
    transitionFn: (el, done) => { afterStatic = done; },
  });
  seq.mount({ innerHTML: '' }); seq.next(); seq.unmount(); afterStatic();
  check('sequencer: nothing mounts after quitting mid-transition', mounted.join() === 'one', mounted.join());
}

// The dither: flat black and white stay flat, halfway is half dots.
const dots = (v, k) => { let n = 0; for (let i = 0; i < 16; i++) n += ditherShade(v, i % 4, i >> 2, k); return n; };
check('dither: the four greys stay solid', [0, 88, 168, 240].every((v, i) => dots(v) === i * 16) && dots(255) === 48);
check('dither: halfway is a checker, and 0 turns it off', dots(44) === 8 && dots(60, 0) === 16 && dots(30, 0) === 0);

// The tunes: both hands the same length, and every note is one we can play.
for (const [n, t] of Object.entries({ TITLE_TUNE, TOY_TUNE })) {
  check(`music: ${n} parts line up`, t.parts.every((p) => p.beats === t.beats), t.parts.map((p) => p.beats).join());
  check(`music: ${n} notes are real`, t.parts.flat().every((x) => noteToFrequency(x.note) > 50));
}
// The card.
check('card: the beta can be played and says BETA', !CHAPTERS['flamingo-express'].soon && chapterStatus('flamingo-express', { chaptersCompleted: [] }, null) === 'BETA');
check('card: a new player still starts with Chapter 1', featuredChapter({ chaptersCompleted: [] }, null) === 'lake-ulysses');

// The shape of the screen.
const l = layout();
check('ratio: 160 across a 390x844 phone leaves 14 rows and thumb room', l.scale === 2.4375 && l.maxRows === 14 && l.controls >= 98, JSON.stringify(l));
for (const focus of [0, 60, 112, 224]) { const b = cinemaBars(14, focus); check(`bars at ${focus}: always close to 10x8`, b.open === 128 && b.top >= 0 && b.bottom >= 0 && b.top + b.bottom + b.open === 224); }

console.log(failed ? `\n${failed} failed, ${passed} passed` : `all ${passed} passed`);
process.exit(failed ? 1 : 0);
