// Scene type: 'roam'. Walking around a place, top down. The rules live in
// roam/roam.js; this draws them, reads the pad and keys, and runs the talking:
// the cinema bars close in and the avatars speak under them. A thing with a
// `battle` ends the scene with { jumpTo: battle }, an ordinary 'dialog' scene;
// where she stood waits in run.roam for the way back.
//
// scene shape: { type: 'roam', id, world,
//   moods: { [battle id]: the opponent's main feeling },   (colors their room)
//   avatars: { [who]: (palette) => image url } }
import './roam.css';
import { createRoam, createClock } from '../roam/roam.js';
import { ROAM, layout, cinemaBars } from '../roam/config.js';
import { GREY, PALETTES, recolor } from '../roam/palettes.js';
import { toyIcon, backpack, drawTile, thing as thingArt, girl } from '../roam/art.js';
import { BODY, PHONE, partyToy } from '../engine/kidVoice.js';
import { hasCloseup, showCloseup, disposeCloseups } from '../roam/closeup.js';
import { loadSettings } from '../shell/settings.js';
import { playCharm } from '../shell/animalVoices.js';
import { playReward } from '../shell/toyMusic.js';
import { createTypewriter } from '../ui/typewriterText.js';
import { quoteSpeech } from '../ui/speech.js';
import { isPaused } from '../shell/pauseBus.js';
import { playSfx, playTypewriterTick, preloadTypewriterTick } from '../shell/audio.js';

const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  Enter: 'act', ' ': 'act', z: 'act', x: 'act',
};
const T = ROAM.tile;
const NO_QUOTES = new Set(['IT', 'SO', 'PHONE']);
const NARRATOR = 'NARRATOR'; // reads from the page at the top, not the dialog box

// The last picture shown, for whatever comes next (the crash).
export let lastFrame = null;

export function mount(stageEl, scene, { run, onComplete }) {
  preloadTypewriterTick();
  const sim = createRoam(scene.world, { state: run.get().roam ?? null });
  const clock = createClock();
  const { maxRows } = layout();
  const W = ROAM.cols * T;
  const H = maxRows * T;

  const el = document.createElement('div');
  el.className = 'dx-roam';
  el.innerHTML = `
    <div class="dx-roam__view"><canvas></canvas><div class="dx-roam__bar"></div><div class="dx-roam__bar dx-roam__bar--foot"></div>
      <div class="dx-roam__closeup" hidden><canvas></canvas><span hidden>ALL BETTER</span></div>
      <div class="dx-roam__page" hidden><b></b><p></p></div></div>
    <div class="dx-roam__controls">
      <div class="dx-roam__pad" aria-label="Move"><span></span><span></span></div>
      <div class="dx-roam__side"><button type="button" class="dx-roam__pack" aria-label="Open the backpack"></button><button type="button" class="dx-roam__a" aria-label="Look or talk">A</button></div>
    </div>
    <div class="dx-roam__bag" hidden></div>
    <div class="dx-roam__talk" hidden><img class="dx-roam__face" alt=""><div class="dx-roam__words"><p class="dx-roam__who"></p><p class="dx-text dx-roam__line"></p><div class="dx-roam__fix" hidden><button type="button" class="dx-btn">FIX IT</button><button type="button" class="dx-btn">LEAVE IT</button></div></div></div>`;
  stageEl.appendChild(el);
  const canvas = el.querySelector('.dx-roam__view canvas');
  const packEl = el.querySelector('.dx-roam__pack');
  const bagEl = el.querySelector('.dx-roam__bag');
  const party = run.get().party ?? [];
  packEl.hidden = !party.length;
  packEl.appendChild(backpack(party.map((p) => toyIcon(partyToy(p), PALETTES[p.emotion][2]))));
  const [barTop, barFoot] = el.querySelectorAll('.dx-roam__bar');
  const controls = el.querySelector('.dx-roam__controls');
  const pad = el.querySelector('.dx-roam__pad');
  const talkEl = el.querySelector('.dx-roam__talk');
  const closeEl = el.querySelector('.dx-roam__closeup');
  let endCloseup = () => {};
  // What she's looking at, up close, in the middle of the picture.
  // `show`: something else instead, that has just turned up.
  function openCloseup(show = null) {
    const t = sim.talk;
    const art = show ?? t.art;
    if (!art || !hasCloseup(art)) return;
    endCloseup();
    closeEl.style.top = `${((barsAt.top + barsAt.open / 2) / H) * 100}%`;
    closeEl.hidden = false;
    closeEl.querySelector('span').hidden = !!show || !sim.isFixed(t);
    endCloseup = showCloseup(closeEl.querySelector('canvas'), art, { palette: palette(), still: loadSettings().reduceEffects, fixed: sim.isFixed(t) });
  }
  function hideCloseup() { endCloseup(); endCloseup = () => {}; closeEl.hidden = true; }

  // Something here is wrong and she can put it right (world.js `fix`), the way
  // Chapter 1's rooms let you. Tapping the picture does it too.
  const fixEl = el.querySelector('.dx-roam__fix');
  const [fixBtn, leaveBtn] = fixEl.querySelectorAll('button');
  let offered = false;
  function offerFix() {
    offered = true;
    queue = [sim.talk.fix.hint];
    showLine();
    fixEl.hidden = false;
    closeEl.classList.add('is-fixable');
    fixBtn.focus({ preventScroll: true });
  }
  function endOffer() { fixEl.hidden = true; closeEl.classList.remove('is-fixable'); document.activeElement?.blur?.(); }
  function fixIt(e) {
    e?.stopPropagation();
    if (fixEl.hidden) return;
    endOffer();
    sim.fix(sim.talk);
    playReward();
    openCloseup();
    queue = [sim.talk.fix.done, ...(sim.talk.fix.finds ?? [])];
    openedAt = performance.now();
    showLine();
  }
  fixBtn.addEventListener('click', fixIt);
  closeEl.addEventListener('click', (e) => { if (!fixEl.hidden) fixIt(e); });
  leaveBtn.addEventListener('click', (e) => { e.stopPropagation(); endOffer(); typewriter?.finish(); nextLine(); });
  const pageEl = el.querySelector('.dx-roam__page');
  const lineEl = el.querySelector('.dx-roam__line');

  // Drawn once at true size, then blown up by a whole number, so every art
  // pixel is the same size; the browser only trims the last fraction.
  const small = document.createElement('canvas');
  small.width = W;
  small.height = H;
  const g = small.getContext('2d', { willReadFrequently: true });
  const out = canvas.getContext('2d');
  function fit() {
    const k = Math.max(1, Math.ceil((canvas.clientWidth * (window.devicePixelRatio || 1)) / W));
    if (canvas.width !== W * k) { canvas.width = W * k; canvas.height = H * k; }
    out.imageSmoothingEnabled = false;
  }

  // Ordinary places are grey; a room with an opponent wears their feeling,
  // until the opponent leaves with her.
  const palette = () => PALETTES[scene.moods[sim.things().find((t) => t.battle)?.battle]] ?? GREY;

  // ── Input ──────────────────────────────────────────────────────────────────
  const keys = new Set();
  let padDirs = {};
  let act = false;
  const press = () => { if (sim.talk) nextLine(); else act = true; };
  function onKey(e) {
    const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    // Settings and the like have their own keys; a focused button keeps Enter.
    if (!k || held() || e.target.closest?.('input, .dx-hud-btn')) return;
    e.preventDefault();
    if (!fixEl.hidden) { // choosing: left and right move, A picks
      if (k === 'act') { if (!e.repeat) (document.activeElement === leaveBtn ? leaveBtn : fixBtn).click(); } else (document.activeElement === leaveBtn ? fixBtn : leaveBtn).focus({ preventScroll: true });
      return;
    }
    if (k === 'act') { if (!e.repeat) press(); } else keys.add(k);
  }
  const onKeyUp = (e) => keys.delete(KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]);
  const letGo = () => { keys.clear(); padDirs = {}; pad.removeAttribute('data-on'); };
  // The pad reads the angle from its middle: eight ways, a dead spot inside.
  function onPad(e) {
    const r = pad.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    if (Math.hypot(x, y) < 0.1) { padDirs = {}; return; }
    const slice = Math.round(Math.atan2(y, x) / (Math.PI / 4)); // 0 = right, clockwise
    padDirs = { right: Math.abs(slice) <= 1, left: Math.abs(slice) >= 3, down: slice >= 1 && slice <= 3, up: slice <= -1 && slice >= -3 };
    pad.dataset.on = Object.keys(padDirs).filter((d) => padDirs[d]).join(' ');
  }
  pad.addEventListener('pointerdown', (e) => { pad.setPointerCapture(e.pointerId); onPad(e); });
  pad.addEventListener('pointermove', (e) => { if (pad.hasPointerCapture(e.pointerId)) onPad(e); });
  for (const type of ['pointerup', 'pointercancel']) pad.addEventListener(type, () => { padDirs = {}; pad.removeAttribute('data-on'); });
  el.querySelector('.dx-roam__a').addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
  el.addEventListener('click', () => { if (sim.talk) nextLine(); });
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', letGo);

  // The game is held while Settings is open or the phone is sideways.
  const held = () => isPaused() || !!document.querySelector('.dx-hud-panel, .dx-runcode');

  // ── Talking ────────────────────────────────────────────────────────────────
  let queue = [];
  let battle = null;
  let typewriter = null;
  let bars = 0;        // 0 open, 1 closed in
  let barsAt = null;
  let waiting = false;
  let openedAt = 0;    // the press that opened it doesn't also turn the page

  function openTalk() {
    const t = sim.talk;
    pageEl.hidden = true;
    palette().forEach((c, i) => el.style.setProperty(`--shade-${i}`, c));
    queue = [...sim.linesOf(t)];
    battle = sim.battleOf(t);
    const offset = (H - sim.room().map.length * T) / 2;
    const them = t.y === undefined ? sim.player.y + 8 : t.y + t.h / 2;
    // With a narrator the whole view drops, so the page has the space above it.
    const paged = queue.some((l) => l.who === NARRATOR) || [t.fix?.done, ...(t.fix?.finds ?? [])].some((l) => l?.who === NARRATOR);
    const focus = paged ? H : (sim.player.y + 8 + them) / 2 + offset;
    barsAt = cinemaBars(maxRows, focus);
    openedAt = performance.now();
    letGo();
    controls.hidden = true;
    waiting = true; // nobody speaks until the bars are in (see the loop)
  }
  function showLine() {
    const { who, text, show } = queue.shift();
    if (show) openCloseup(show);
    if (who === 'PHONE') playSfx('vibrate');
    if (who === 'IT' || who === 'SO') playCharm(who.toLowerCase());
    typewriter?.destroy();
    if (who === NARRATOR) { // a storybook page: the first letter big, the rest typed
      talkEl.hidden = true;
      pageEl.hidden = false;
      pageEl.querySelector('b').textContent = text[0];
      const p = pageEl.querySelector('p');
      p.innerHTML = '';
      typewriter = createTypewriter(p, text.slice(1), { onChar: playTypewriterTick });
      return;
    }
    talkEl.hidden = false;
    const face = scene.avatars[who]?.(palette()) ?? null;
    const img = el.querySelector('.dx-roam__face');
    img.hidden = !face;
    if (face) img.src = face;
    talkEl.querySelector('.dx-roam__who').textContent = who;
    lineEl.innerHTML = '';
    typewriter = createTypewriter(lineEl, NO_QUOTES.has(who) ? text : quoteSpeech(text), { onChar: playTypewriterTick });
  }
  // The backpack: everyone in it, and how each one feels in the body.
  function openBag() {
    if (sim.talk || sim.door || sim.script) return;
    sim.talk = { id: 'bag' };
    openedAt = performance.now();
    letGo();
    bagEl.innerHTML = '<p class="dx-roam__who">BACKPACK</p>';
    for (const p of [PHONE, ...party]) {
      const row = document.createElement('div');
      const words = document.createElement('p');
      const name = document.createElement('b');
      const toy = p.name ? p : partyToy(p);
      name.textContent = toy.name;
      words.append(name, p.about ?? BODY[p.emotion]);
      row.append(toyIcon(toy, p.emotion ? PALETTES[p.emotion][2] : GREY[2]), words);
      bagEl.appendChild(row);
    }
    bagEl.hidden = false;
  }
  packEl.addEventListener('click', (e) => { e.stopPropagation(); openBag(); });

  function nextLine() {
    if (performance.now() - openedAt < 150) return;
    if (waiting) return;
    if (!bagEl.hidden) { bagEl.hidden = true; sim.endTalk(); return; }
    if (typewriter && !typewriter.isDone()) { typewriter.finish(); return; }
    if (queue.length) { showLine(); return; }
    if (!fixEl.hidden) return; // the two buttons answer this one
    if (sim.talk.art && !offered && sim.canFix(sim.talk)) { offerFix(); return; }
    offered = false;
    typewriter?.destroy();
    typewriter = null;
    if (sim.talk.then && !battle) { // not the talk before the fight
      onComplete({ jumpTo: sim.talk.then }); return;
    }
    if (battle) {
      // Their fight counts as had once it's begun; her place is kept.
      sim.flags[sim.talk.id] = true;
      run.set({ roam: sim.snapshot() });
      onComplete({ jumpTo: battle });
      return;
    }
    hideCloseup();
    sim.endTalk();
    talkEl.hidden = true;
    pageEl.hidden = true;
    controls.hidden = !!sim.script; // her feet have it for now
  }

  // ── Drawing ────────────────────────────────────────────────────────────────
  function draw() {
    fit();
    const { map } = sim.room();
    const p = sim.player;
    const slow = Math.floor(sim.tick / 20) % 4;
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    g.save();
    g.translate(0, Math.floor((H - map.length * T) / 2)); // a shorter room sits in the middle
    map.forEach((row, r) => [...row].forEach((ch, c) => drawTile(g, ch, c * T, r * T, c, r, slow)));
    // Back to front, by their feet.
    const items = sim.things().map((t) => ({ foot: t.y + t.h, draw: () => {
      const bob = t.art === 'fish' || t.art === 'float' ? (slow > 1 ? 1 : 0) : 0;
      g.drawImage(thingArt(t.art), t.x, t.y + bob);
    } }));
    if (!(sim.door && sim.door.t >= ROAM.door.switchAt && sim.door.t < ROAM.door.placeAt)) {
      items.push({ foot: p.y + 16, draw: () => {
        const x = Math.round(p.x);
        const y = Math.round(p.y);
        g.drawImage(girl(p.facing, p.moving ? Math.floor(p.steps / 8) % 4 : 0), x, y);
        if (p.wading) { // the water comes up over her boots
          g.fillStyle = GREY[2];
          g.fillRect(x + 2, y + 12, 12, 4);
          g.fillStyle = GREY[3];
          g.fillRect(x + 1 + (slow % 2), y + 11, 13, 1);
        }
      } });
    }
    items.sort((a, b) => a.foot - b.foot).forEach((i) => i.draw());
    const near = sim.inReach();
    if (near) { // something to look at: a small mark over it
      const x = Math.round(near.x + near.w / 2);
      const y = near.y - 7 - (slow % 2);
      g.fillStyle = GREY[0]; g.fillRect(x - 4, y, 8, 5); g.fillRect(x - 1, y + 5, 2, 2);
      g.fillStyle = GREY[3]; g.fillRect(x - 3, y + 1, 6, 3);
    }
    g.restore();
    recolor(g, palette(), Math.round(sim.fade() * 3));
    out.drawImage(small, 0, 0, canvas.width, canvas.height);
    if (barsAt) {
      const glide = bars * bars * (3 - 2 * bars); // eases off at both ends
      barTop.style.height = `${((barsAt.top * glide) / H) * 100}%`;
      barFoot.style.height = `${((barsAt.bottom * glide) / H) * 100}%`;
    }
  }

  // ── The loop: whole simulation steps, drawn as often as the screen likes ───
  let raf = 0;
  let last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const ms = now - last;
    last = now;
    if (held()) { letGo(); return; }
    for (let n = clock.advance(ms); n > 0; n--) {
      const input = { act };
      for (const d of ['up', 'down', 'left', 'right']) input[d] = keys.has(d) || !!padDirs[d];
      act = false;
      sim.step(input);
      bars = Math.max(0, Math.min(1, bars + (sim.talk?.lines ? 1 : -1) / ROAM.barTicks));
      if (waiting && bars === 1) {
        waiting = false;
        openCloseup();
        showLine();
      }
      for (const e of sim.events) {
        if (e.type === 'talk') openTalk();
        else if (e.type === 'door') playSfx('doorOpen');
      }
    }
    draw();
  }
  raf = requestAnimationFrame(frame);
  if (run.get().cheer) { run.set({ cheer: false }); playReward(); } // the backpack's just been packed
  // Back from a fight: whoever it was climbs in.
  const { joined } = run.get();
  if (joined) {
    run.set({ joined: null });
    const friend = sim.room().things.find((t) => t.battle === joined);
    if (friend?.joins) {
      sim.say({ id: `joined:${joined}`, lines: friend.joins, then: friend.then });
      openTalk();
      playReward();
    }
  }
  if (import.meta.env.DEV) window.__roam = sim;

  return function unmount() {
    cancelAnimationFrame(raf);
    lastFrame = small;
    hideCloseup();
    disposeCloseups();
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', letGo);
    typewriter?.destroy();
    stageEl.innerHTML = '';
  };
}
