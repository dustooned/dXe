// Scene type: 'dialog'. Runs one NPC's node graph (FEELZ pick -> swipe ->
// reaction -> next node) to completion, then hands control back to the
// sequencer. See docs/SCENE_TYPES.md for the full contract.
//
// scene shape: { type: 'dialog', id: string, npc: <NPC content JSON> }
import { resolveCard, resolveGatedNode, restAfter, LOW_BATTERY, EMPTY_BATTERY } from '../engine/cardEngine.js';
import { later, cancelLater, onPauseChange } from '../shell/pauseBus.js';
import { composeReaction } from '../engine/reactions.js';
import { composeSay } from '../engine/sayTone.js';
import { kid } from '../engine/kidVoice.js';
import { checkBloomTriggers } from '../engine/debtEngine.js';
import { BLOOM_IT_TEXT } from '../engine/itBlooms.js';
import { emotionLeanText } from '../engine/itEmotionLean.js';
import { SO_BLOOM_TEXT, soEmotionLeanText } from '../engine/soRebuttals.js';
import { FLIP_TEXT, encounterSide } from '../engine/itFindings.js';
import { fillReadings, hazeFor } from '../engine/lake.js';
import { recordTrust, shouldUnlockTrust, isTrusted } from '../engine/trust.js';
import { giftFor, giftLine, giftTagText, waitingFeelings } from '../engine/unlocks.js';
import { giftNote, giftTag, placeGiftTag, flyToSlice } from '../ui/feelingGift.js';
import { STALL_MARKS, FAST_MS, FAST_STREAK, SKIM_STREAK, pressureLine } from '../engine/itPressure.js';
import { createTypewriter } from '../ui/typewriterText.js';
import { createFeelzNotification } from '../ui/feelzNotification.js';
import { createItPopup, resolveItText } from '../ui/itPopup.js';
import { sharpen } from '../engine/itSharpen.js';
import { createStatusBar } from '../ui/statusBar.js';
import { CONTACTS, contactsFor, therapistReachable, voicemailFor, callFor } from '../engine/contacts.js';
import { sightOf, SIGHT_LINES } from '../engine/sight.js';
import { createNpcPortrait } from '../ui/npcPortrait.js';
import { characterArt, hatForContext, TUTORIAL_HATS, tutorialHatForBeat } from '../engine/characters.js';
import { createFeelzDartboard } from '../ui/feelzDartboard.js';
import { EMOTIONS, emotionColor, emotionsForClass, getDominantEmotion, withClassMoods } from '../engine/loadout.js';
import { createSwipeCard } from '../ui/swipeCard.js';
import { hasDelivery, deliveryKind, buildDelivery, previewDelivery, previewText, hasAilment, tooTired, WHITE_BUDGET } from '../engine/delivery.js';
import { createLakeGauge } from '../ui/lakeGauge.js';
import { lakeMarks } from '../engine/firstMarks.js';
import { wearsMask, unmaskCause, maskLine } from '../engine/masks.js';
import { iconHtml, placeBody } from '../ui/feelingIcons.js';
import { SETTLE_MS } from '../ui/portraitGlitch.js';
import { createMindDive } from '../ui/mindDive.js';
import { createOscilloscope, wheelSteps } from '../ui/oscilloscope.js';
import { createSpotlight } from '../ui/spotlight.js';
import { loadSettings } from '../shell/settings.js';
import * as encounterMusic from '../shell/encounterMusic.js';
import * as fx from '../shell/fx.js';
import * as audio from '../shell/audio.js';
import * as voices from '../shell/voices.js';
import { quoteSpeech } from '../ui/speech.js';
import { createOpponentFx } from '../ui/opponentFx.js';

// Weak vs strong hit feedback is derived from how big a swipe's effects
// are, not from truth/lie — intensity signals weight, not judgment.
const STRONG_HIT_THRESHOLD = 8;

// Which node this NPC opens on. A confrontation scene earlier in the chapter
// can have written an opener id into run.openers (see confrontationScene.js);
// without one, or with a stale id, fall back to the first authored node.
function openingNodeId(scene, npc, state) {
  const chosen = state.openers?.[scene.id];
  return chosen && npc.nodes[chosen] ? chosen : Object.keys(npc.nodes)[0];
}

// The oscilloscope draws on a canvas, which can't read CSS variables, so
// resolve the mood's --color-feelz-* token to its hex value.
function moodHex(mood) {
  if (!mood || !EMOTIONS[mood]) return '#ffffff';
  const token = EMOTIONS[mood].color.match(/--[\w-]+/)?.[0];
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim() || '#ffffff';
}

// What each NPC says when they catch you contradicting yourself and the
// answer has no CAUGHT line of its own.
// IT and SO turn co-conspirators on a lie streak: [IT, SO], one pair per
// encounter, in order across the run. They make lying feel good, which is
// the point — the cost shows up later and quietly (the haze, foggy calls,
// the ending), never as a scolding here.
const COZY_LINES = [
  ["Smooth. They didn't even blink.", 'See? Easier. Nobody drowns from one more.'],
  ["Feel that? Warm. That's what it's like when nobody's mad at you.", "And they're smiling. You did that. Why fix what works?"],
  ["The water's nice down here. Quiet.", "The truth can wait. It's patient. You're tired."],
  ["You're good at this. Like, actually good.", "Everybody's happier. That's not a lie. That's a fact."],
];

const CAUGHT_FALLBACK = {
  DEBORAH: '"That\'s not what you said a minute ago, honey."',
  RWANDA: '"Huh. That\'s a different answer."',
  SAMUN: '"Wait, wait. You just said the opposite."',
  RICK: '"Thought you said different."',
};

// The shortest a tapped-through breath in the connection story can be.
const HURRY_FLOOR_MS = 180;

// How long the committed card hangs before the answer plays out.
const FREEZE_MS = 150;

export function mount(stageEl, scene, { run, onComplete }) {
  // Moods resolved for this player's class (an NPC can feel differently
  // toward their kin or foe; engine/loadout.js withClassMoods).
  const npc = withClassMoods(scene.npc, run.get().loadout);
  let currentNodeId = resolveGatedNode(openingNodeId(scene, npc, run.get()), npc, run.get());
  // Which beat of the encounter we're on — drives the cadence, see
  // harmonicFunction(). Starts at -1 so the first enterNode() lands on 0.
  let beatIndex = -1;
  let activeEmotion = null;
  let activeEmotionColor = null;
  // 'prompt' (NPC's opening line, FEELZ + swipe card) -> 'say' (the player's
  // own SAY: line, drawn once a swipe resolves) -> 'reaction' (NPC's REACT:).
  let stage = 'prompt';
  let promptRevealed = false;
  let pendingEdge = null;
  let reactionEmotion = null;
  let reactionSwipeKey = null;
  // What turning toward this answer's bid gave: a feeling, null (turned
  // toward, nothing left to give), or undefined (no bid met).
  let reactionGift;
  let typewriter = null;
  let itPopup = null;
  let oscilloscope = null;
  let dartboard = null;
  // The Therapist's PICK: line for the current feeling, drawn under his
  // prompt the moment a wedge is picked (see the prompt branch of render()).
  let pickTypewriter = null;
  // Set by a wedge pick, consumed by the next render — makes the swipe card
  // wiggle once, pointing at it as the next thing to touch.
  let justPicked = false;
  // The tutorial vignette currently darkening everything but what she's
  // talking about (ui/spotlight.js). Rebuilt per render like everything else.
  let spotlight = null;
  // Nodes answered in *this* encounter — drives npc.reveal (a HUD piece
  // stays hidden until its node is answered) — and which HUD pieces have
  // already played their one-time reveal animation.
  const answered = new Set();
  const revealAnimated = new Set();
  // npc.outro playback: what's left to play, the beat on screen, and whether
  // the call has hung up (sticks for the rest of the outro once a HANGUP
  // beat is reached).
  let outroQueue = [];
  // For IT/SO's end-of-encounter findings (showFindingIfAny): every swipe
  // made in this encounter, and whether a bloom already interrupted it.
  const encounterSwipes = [];
  let bloomedThisEncounter = false;
  let outroBeat = null;
  let hungUp = false;
  // Set once a TRYCALL outro beat has put the therapist's own contact in
  // the dock; it stays on screen for the rest of the call.
  let dockIntroduced = false;
  // Slices lit so far by the Therapist's intake read (see promptText's lit_ cues).
  const intakeLit = new Set();
  // The tutorial's last exercise (outro TRYFEEL): find him on your wheel
  // and watch the vectorscope. { target, matched, drawn, pickedAt }.
  let trial = null;
  // His comments while you look for him (manuscript TRYNEAR / TRYFAR).
  let trialComments = { near: null, far: null };
  // Set once the player turns toward one of this NPC's bids; warms the
  // portrait for the rest of the encounter (engine/trust.js).
  let turnedTowardThisEncounter = false;
  // The kind of reaction their face plays when your answer lands (portrait.react).
  let pendingReact = null;
  let livePortrait = null;
  let avatarArrives = false; // set by the mind dive: the next portrait drawn arrives
  // The Therapist's hat in his tutorial (engine/characters.js TUTORIAL_HATS): bare to start.
  let tutorialHat = null;
  const putOnHat = (hat) => { if (hat === undefined) return; tutorialHat = hat; livePortrait?.setHat(hat); };
  // Their face is close while they speak and drops back while you choose: it
  // reads as you stepping away to think. `shownBig` is what is on screen;
  // `choosing` is true from your first touch of the wheel until they speak again.
  let shownBig = true;
  let choosing = false;
  const faceWanted = () => {
    if (stage === 'say') return false;      // your answer is on screen: they wait, at a distance
    if (stage === 'reaction') return true;  // they answer you: close
    return !choosing;                       // their prompt, or a line of his: close until you reach for a feeling
  };
  // Send the live face back at once (the wheel was just touched; no redraw).
  function faceStepsBack() {
    choosing = true;
    if (!shownBig) return;
    shownBig = false;
    livePortrait?.el.classList.remove('dx-portrait--big');
  }
  // Answers this encounter that neither met their mood nor turned toward a
  // bid — each pushes the oscilloscope's two lines a little further apart.
  let missesHere = 0;
  // How the last answer landed (TRU+STB moved) and whether it missed them
  // entirely — read by enterReaction for the voice bark and the drift.
  let reactionDelta = 0;
  let reactionMissed = false;
  // Nodes whose shut-out sound already played.
  const signalLostAt = new Set();
  // Every feeling picked in this encounter, in order: the history strip.
  const encounterPicks = [];
  // The battle beats (ui/oscilloscope.js reads this every frame): wind-up
  // tension as the NPC's line types, their mood color easing between
  // moments, the impact ring when they react, a gold ripple on a bid.
  const drama = { tension: 0, color: null, shock: null, ripple: null, mismatch: false, onEdge: !!run.get().onEdge };
  // This node's mask (engine/masks.js), settled on as the node opens:
  //   wearing  they came in wearing it
  //   crackAt  when it cracked: you hold their real feeling, or (`earned`) you
  //            fixed something in their room and opened with it
  //   off      { cause, side, at } your answer took it off; `at` is set as the
  //            reaction lands, which is when you see it go
  const mask = { wearing: false, crackAt: null, earned: false, off: null };
  // Set at the swipe, spent when the reaction lands.
  let pendingImpact = null;
  // A feeling just given, waiting for the wheel to show it (see giveFeeling).
  let freshFeeling = null; // { emotion, from } making its entrance on this card's wheel
  let giftNoted = false;   // this reaction's gift note has already played
  // This NPC just crossed into trusting the player: their connection moment
  // plays after the reaction that tipped it (see showConnection).
  let pendingConnect = false;
  let connectionShown = false;
  // The delivery spectrum (engine/delivery.js): white lies told this
  // encounter, and their guard just broke (the truth comes out next).
  let whiteUsed = 0;
  // White lies an encounter: one more if the check-in said you're practiced
  // at "fine" (engine/checkIn.js).
  const whiteBudget = () => WHITE_BUDGET + (run.get().whiteBonus ?? 0);
  let pendingCrack = false;
  // Pace pressure (engine/itPressure.js): the stall clock for the current
  // card, when the card appeared, and the rushing streaks.
  let stallTimers = [];
  let cardShownAt = null;
  let fastStreak = 0;
  let skimStreak = 0;
  // Rushing comments are once per run, and never in the tutorial.
  const pressureAllowed = (kind) => npc.npc !== 'THERAPIST' && !run.get().pressureSaid?.[kind];
  let pendingPressure = null;
  // An answer that contradicts something said to someone earlier this run.
  let pendingContradiction = null;
  // This NPC's own callout, when they catch you contradicting yourself in
  // front of them: shown as the last page of their reaction.
  let pendingCaught = null;
  // IT and SO cheering a lie streak on (COZY_LINES), shown after the reaction.
  let pendingCozy = null;
  // A coach line (first-time moment): one short line in the dialog itself,
  // under their words, with the piece it's about glowing gold, until the
  // player does the thing it asks (until: 'sync' | 'pick' | 'swipe' | 'call')
  // or the moment passes. Each key once a run (run.coachSeen); never popups.
  let coach = null;
  // A new friend in a late encounter, where he doesn't call: their button
  // pulses on this card instead, so the dock still gets noticed.
  let quietPulse = null;
  // The opponent's weather (ui/opponentFx.js); picking their real feeling
  // settles it until this time.
  let opfx = null;
  // A lie that warmed them: they relax, and their next feeling shows on your wheel.
  // A GLOW node (the secret opener you earned in their room) starts with
  // their first feeling glowing on your wheel, the way a relaxing lie does.
  let pendingRelax = !!npc.nodes[currentNodeId]?.glow;
  // Set on unmount, so a delayed call can't land in the next scene.
  let unmounted = false;
  let settleUntil = 0;
  let cozyThisEncounter = false;
  // Phone: the live status bar (rebuilt each render; its clock ticks), and
  // who's already been called this encounter (one call per contact).
  let statusBar = null;
  let itTyping = false;
  const calledThisEncounter = new Set();
  // A contact's read, kept glowing on the wheel until the next moment.
  let hintedEmotion = null;

  function clearStall() {
    stallTimers.forEach(cancelLater);
    stallTimers = [];
    itTyping = false;
  }

  // The card and wheel just appeared: start the clock. The tutorial's very
  // first question is exempt — people are still learning the wheel.
  function startStall() {
    clearStall();
    cardShownAt = performance.now();
    if (npc.npc === 'THERAPIST' && beatIndex === 0) return;
    for (const mark of STALL_MARKS) {
      stallTimers.push(later(() => {
        itTyping = true;
        statusBar?.setTyping(true);
      }, mark.ms - 2500));
      stallTimers.push(later(() => {
        itTyping = false;
        statusBar?.setTyping(false);
        if (itPopup || stage !== 'prompt') return;
        itPopup = sayIt({
          text: pressureLine(mark.pool),
          loadout: run.get().loadout,
          voice: mark.voice,
          onClose: () => { itPopup?.destroy(); itPopup = null; },
        });
      }, mark.ms));
    }
  }

  // A tap on a line: cutting it short while it draws counts toward
  // skimming; a line read to the end resets the streak.
  function tapLine(tw) {
    if (tw?.isDrawing()) {
      skimStreak += 1;
      if (skimStreak >= SKIM_STREAK && pressureAllowed('skim')) pendingPressure = 'skim';
    }
    tw?.finish();
  }

  function lineReadThrough(readToEnd) {
    if (readToEnd) skimStreak = 0;
  }

  // Your side of how they look (engine/sight.js): your meters, and the color of
  // the feeling you're holding, or the last one you held with them.
  let lastHeld = null;
  const yourSight = () => {
    const { lucidity, integrity, stability } = run.get();
    const held = activeEmotion ?? lastHeld;
    return { lucidity, integrity, stability, mine: held ? moodHex(held) : null };
  };
  // The first time each low meter spoils the picture, the card says why.
  let sightLine = null;
  function noteSight() {
    sightLine = null;
    const kind = npc.reveal || !guideOn() ? null : sightOf(run.get());
    const seen = run.get().coachSeen ?? [];
    if (!kind || seen.includes(`sight_${kind}`) || (kind === 'clock' && !lastHeld)) return;
    run.set({ coachSeen: [...seen, `sight_${kind}`] });
    sightLine = SIGHT_LINES[kind];
  }
  const portraitTint = {}; // the color on their picture, kept across redraws (ui/portraitGlitch.js)
  function easeMoodTo(mood) {
    const to = moodHex(mood);
    const now = performance.now();
    const from = drama.color ? currentMoodColor(now) : to;
    drama.color = { from, to, t0: now };
  }

  // Where the color easing currently is (so a new ease starts from what's
  // on screen, not from the old target).
  function currentMoodColor(now) {
    const c = drama.color;
    if (!c) return '#ffffff';
    return now - c.t0 >= 450 ? c.to : c.from;
  }

  function currentNode() {
    return npc.nodes[currentNodeId];
  }

  // The feeling a node shows: its MASK if it wears one, else its MOOD.
  function shownMood(node) {
    // On this card it holds until you see it go, whatever their guard just did.
    const on = node && node === currentNode() && beatIndex >= 0 ? mask.wearing && !mask.off?.at : wearsMask(node, npc.guard ? guardNow() : undefined);
    return on ? node.mask : node?.mood ?? node?.mask;
  }
  // What the portrait's signal is doing (ui/portraitGlitch.js), or null.
  function maskLook() {
    const node = currentNode();
    if (!mask.wearing || stage === 'outro') return null;
    const look = { shown: moodHex(node.mask), real: moodHex(node.mood), onEdge: drama.onEdge };
    if (mask.off?.at) return { ...look, mode: 'settle', since: mask.off.at, cracked: !!mask.crackAt };
    return mask.crackAt ? { ...look, mode: 'crack', since: mask.crackAt } : { ...look, mode: 'hint' };
  }
  function crackMask(on) {
    mask.crackAt = on ? mask.crackAt ?? performance.now() : null;
    drama.cracked = !!mask.crackAt;
  }
  // Their guard (manuscript GUARD:), kept on the run so it survives a reload.
  function guardNow() {
    return run.get().guard?.[npc.npc] ?? npc.guard ?? 0;
  }

  // The encounter is shaped as a cadence: it opens in the predominant area,
  // sits in dominant tension through the body, and resolves on its last
  // beat — each step one fourth/fifth of root motion. Whether that
  // resolution lands as unison or as a tritone is decided by how the
  // choices went, not by where you are (see shell/harmony.js).
  //
  // A node with nowhere left to go is the resolution however early it
  // arrives, however short the encounter.
  function harmonicFunction() {
    const swipes = currentNode()?.swipes ?? {};
    const terminal = Object.values(swipes).every((swipe) => !swipe.nextNodeId);
    if (terminal) return 'tonic';
    return beatIndex === 0 ? 'predominant' : 'dominant';
  }

  function enterNode() {
    beatIndex++;
    choosing = false;
    activeEmotion = null;
    quietPulse = null;
    activeEmotionColor = null;
    stage = 'prompt';
    promptRevealed = false;
    drama.tension = 0;
    drama.mismatch = false;
    hintedEmotion = null;
    freshFeeling = waitingFeelings(run.get())[0] ?? null;
    giftNoted = false;
    noteSight();
    // Relaxed by a comforting lie: what they feel now glows on your wheel,
    // the way a friend's read does.
    if (pendingRelax && currentNode()?.mood) hintedEmotion = currentNode().mood;
    pendingRelax = false;
    // A masked node shows its mask; the real mood comes through under it now and
    // then on the oscilloscope (the tell), and only the real one syncs.
    mask.wearing = wearsMask(currentNode(), npc.guard ? guardNow() : undefined);
    mask.off = null;
    mask.crackAt = null;
    mask.earned = mask.wearing && currentNodeId.endsWith('_secret'); // not the bluffs, which glow too
    crackMask(mask.earned);
    easeMoodTo(shownMood(currentNode()));
    drama.under = mask.wearing ? moodHex(currentNode().mood) : null;
    coach = null;
    // The heartbeat would fight an arrangement's own drums.
    if (!encounterMusic.claims(npc.npc)) audio.startPulse(() => drama.tension);
    audio.strikeChord(emotionsForClass(run.get().loadout, run.get().unlocked), harmonicFunction());
    render();
  }

  // npc.reveal ({ meters?: nodeId, debt?: nodeId }, authored as REVEAL:
  // lines) keeps a HUD piece off screen until the Therapist reaches it, so a
  // first-time player isn't handed every readout at once with nothing
  // pointing at any of it. Debt also shows early the moment it's non-zero —
  // a lie shouldn't land invisibly. NPCs without `reveal` show everything.
  let lakeCued = false;
  // Pieces revealed `on cue` ({cue:scope}, {cue:instruments}, the TRYCALL
  // for the dock, and each meter's {cue:stability|trust|lucidity|integrity}).
  const cuesFired = new Set();
  const METERS = ['stability', 'trust', 'lucidity', 'integrity'];
  function fireCue(name) {
    const first = !cuesFired.has(name);
    cuesFired.add(name);
    if (METERS.includes(name)) {
      if (first) statusBar?.reveal?.(name); else statusBar?.flash?.(name);
    }
    // {cue:allmeters}: after the four are named one at a time, all of them together.
    if (name === 'allmeters') statusBar?.flashAll?.();
    // {cue:tone_fifth} etc.: the interval he's describing, played (the science lesson).
    if (name.startsWith('tone_')) audio.playIntervalDemo(name.slice(5));
  }
  // The little screen (the two lines across the picture, the needle and the
  // shape) belongs to Rwanda's round, where the Therapist teaches it. On a
  // first playthrough it stays dark before then (Deborah's round), so nobody
  // meets a readout nothing has pointed at. A repeat player sees it everywhere.
  function scopeNotYet() {
    const r = run.get();
    return npc.npc === 'DEBORAH' && !r.repeat && !(r.coachSeen ?? []).includes('scope');
  }
  // First playthrough, features arrive one round at a time and stack: Deborah
  // the waves, Rwanda the little screen, Samun the mask and the delivery
  // spectrum (soft / harsh / white / bait), Rick the hard version of all of it.
  // A returning player (run.repeat) has everything from the start.
  const deliveryOn = (node) => hasDelivery(node) && (!!run.get().repeat || npc.npc === 'SAMUN' || npc.npc === 'RICK');
  function isRevealed(kind) {
    const gateNode = npc.reveal?.[kind];
    if (gateNode === 'cue') return cuesFired.has(kind);
    // After its gate node — or earlier, when a reaction reaches a
    // {mark:lake} cue (a lie put debt on the lake before its turn: the
    // therapist finishes the bars first, then points at the lake).
    return !gateNode || answered.has(gateNode) || (kind === 'debt' && lakeCued);
  }

  // Returns true when this render is the piece's first appearance — the
  // caller spotlights it for exactly that one beat.
  function applyReveal(el, kind) {
    if (!isRevealed(kind)) {
      el.classList.add('is-concealed');
    } else if (npc.reveal?.[kind] && !revealAnimated.has(kind)) {
      revealAnimated.add(kind);
      el.classList.add('is-revealing');
      return true;
    }
    return false;
  }

  // The node was answered and her reaction is starting — the point where
  // REVEAL'd HUD pieces tied to this node come in.
  function enterReaction() {
    answered.add(currentNodeId);
    stage = 'reaction';
    if (mask.off) {
      // The mask goes as their reaction lands; the real feeling's own tone
      // rings as the picture finishes opening.
      mask.off.at = performance.now();
      drama.under = null;
      drama.cracked = false;
      const real = currentNode().mood;
      const voices = emotionsForClass(run.get().loadout, run.get().unlocked);
      later(() => audio.strikeEmotionVoice(real, voices.includes(real) ? voices : [...voices, real], harmonicFunction()), SETTLE_MS);
    }
    landImpact();
    // Their voice answers first: one word, by how your answer landed.
    voices.bark(npc.npc, reactionDelta, { delayMs: 220 });
    if (reactionMissed) audio.playDrift();
    // The lake answers too: a splash pitched by its current quality, once
    // the gauge is on screen (audio.js's playLakeSplash).
    if (isRevealed('debt')) audio.playLakeSplash(run.get().truthDebt);
    ringFeelings();
  }

  // Their feeling and yours, struck together after the other sounds of the
  // landing (and after the mask's own tone, if it came off). It says what the
  // little screen shows, so it's only heard when that screen can be read: not
  // before it has been taught, nor shut out, nor on low battery.
  const PAIR_DELAY_MS = 900;
  function ringFeelings() {
    const nodeId = currentNodeId;
    const steps = wheelSteps(reactionEmotion, currentNode()?.mood);
    if (steps === null || lowBattery() || scopeNotYet() || !isRevealed('instruments')) return;
    if (/(_shut_down|_closed|_hard)$/.test(nodeId ?? '')) return;
    const fn = harmonicFunction();
    later(() => {
      // Tapped on already, or left: the moment has passed.
      if (stage !== 'reaction' || currentNodeId !== nodeId || !livePortrait?.el.isConnected) return;
      audio.playFeelingPair(steps, fn);
    }, mask.off ? SETTLE_MS + 900 : PAIR_DELAY_MS);
  }

  function render() {
    const runState = run.get();
    typewriter?.destroy();
    typewriter = null;
    pickTypewriter?.destroy();
    pickTypewriter = null;
    spotlight?.destroy();
    spotlight = null;
    // HUD pieces making their first appearance this render (see applyReveal).
    const spotlitHud = [];
    oscilloscope?.destroy();
    oscilloscope = null;
    // Only stops a lingering hover preview, not the select drone — see
    // feelzDartboard.js's destroy(). This whole screen gets rebuilt from
    // scratch below, same as typewriter/oscilloscope above.
    dartboard?.destroy();
    dartboard = null;
    stageEl.innerHTML = '';

    const screen = document.createElement('div');
    screen.className = `dx-screen dx-game-screen${hungUp ? ' dx-game-screen--hungup' : ''}`;

    // The battle background, not a decorative pattern — a live dual-trace
    // read on both sides of the encounter (docs/STAT_MATH.md's
    // "Confrontation oscilloscope"), present through every stage of the
    // fight, same as the leitmotif it's partly drawing from. Recreated
    // each render() (this whole screen is rebuilt from scratch every
    // stage change) rather than held across renders, matching how the
    // portrait below already does this — the underlying signals
    // (analyser, run state) are read live regardless of when the canvas
    // itself was created, so there's no continuity to lose.
    // Its own band across the portrait (a heart monitor running through
    // their picture), so no text box ever covers it. Placed once the
    // portrait has laid out; see placeScopeBand().
    const scopeCanvas = document.createElement('canvas');
    scopeCanvas.className = 'dx-pattern-bg dx-scope-band';
    screen.appendChild(scopeCanvas);
    const mood = stage === 'prompt' ? currentNode()?.mood : null;
    const shutOutNow = stage === 'prompt' && /(_shut_down|_closed|_hard)$/.test(currentNodeId ?? '');
    oscilloscope = createOscilloscope(scopeCanvas, {
      getPlayerStats: () => run.get(),
      npcColor: drama.color?.to ?? '#ffffff',
      isSynced: () => !!mood && activeEmotion === mood,
      getDrama: () => drama,
      getConnection: () => connection(mood, shutOutNow),
      getPlayerColor: () => {
        const held = activeEmotion ?? encounterPicks.at(-1);
        return held ? moodHex(held) : null;
      },
      getHistory: () => encounterPicks.map(moodHex),
      // The feelings the vectorscope and correlation needle compare: yours
      // (held, else the last you picked) against the one they're showing.
      // Theirs is the real feeling, not a mask: the line can lie, the shape
      // can't (the same feeling that syncs, so the tutorial's lesson holds).
      getFeelings: () => ({ mine: activeEmotion ?? encounterPicks.at(-1) ?? null, theirs: (stage === 'outro' && trial ? trial.target : currentNode()?.mood ?? shownMood(currentNode())) ?? null, dimmed: lowBattery() }),
      getHighlight: () => (guideOn() ? coach?.highlight ?? trialHighlight() : null),
      getVisibility: npc.reveal
        ? () => ({ traces: isRevealed('scope'), instruments: isRevealed('instruments') })
        : scopeNotYet() ? () => ({ traces: true, instruments: false }) : undefined,
    });

    const content = document.createElement('div');
    content.className = 'dx-game-content dx-game-content--live-bg';
    screen.appendChild(content);

    statusBar?.destroy();
    const shutOut = stage === 'prompt' && /(_shut_down|_closed|_hard)$/.test(currentNodeId ?? '');
    // In the tutorial, the meters come in one at a time as he names them.
    const hiddenMeters = npc.reveal?.meters ? METERS.filter((m) => !cuesFired.has(m)) : [];
    statusBar = createStatusBar(runState, { typing: itTyping, airplane: shutOut, quiet: !isRevealed('meters'), hidden: hiddenMeters });
    if (shutOut && !signalLostAt.has(currentNodeId)) {
      signalLostAt.add(currentNodeId);
      audio.playSignalLost();
    }
    const meters = statusBar.el;
    if (applyReveal(meters, 'meters')) spotlitHud.push(meters);
    content.appendChild(meters);

    // render() rebuilds the portrait each time: put the old one's animation away.
    livePortrait?.destroy();
    // His tutorial hat follows what he is explaining (the meters' own cues come
    // in mid-line, below). Everyone else has none.
    if (npc.npc === 'THERAPIST' && npc.reveal) {
      if (stage === 'outro' && outroBeat) putOnHat(tutorialHatForBeat(outroBeat));
      else if (stage === 'reaction') putOnHat(TUTORIAL_HATS.reactions[currentNodeId]);
      else if (stage === 'prompt') putOnHat(TUTORIAL_HATS.nodes[currentNodeId]);
    }
    const portrait = createNpcPortrait(npc.npc, npc.accentColor, npc.portrait, { hat: npc.reveal ? tutorialHat : null, tint: portraitTint, you: yourSight });
    livePortrait = portrait;
    // Close while they speak, back while you choose (faceWanted). A redraw
    // rebuilds the face, so it starts in the state the last one left and, if
    // that has to change, eases there once it is on screen (a CSS transition
    // on `scale`: the face never changes the layout, so nothing moves under
    // your finger).
    const wantBig = faceWanted();
    portrait.el.classList.toggle('dx-portrait--big', shownBig);
    if (wantBig !== shownBig) {
      requestAnimationFrame(() => {
        if (livePortrait !== portrait) return; // redrawn again already
        void portrait.el.offsetWidth;          // settle the start state first
        portrait.el.classList.toggle('dx-portrait--big', wantBig);
      });
    }
    shownBig = wantBig;
    // Just out of their mind: their avatar arrives on the battle page (once).
    if (avatarArrives) { avatarArrives = false; portrait.el.classList.add('is-arriving'); portrait.nameplate.classList.add('is-arriving'); }
    content.appendChild(portrait.el);
    content.appendChild(portrait.nameplate);
    // render() rebuilds the portrait from scratch every call, so syncing here
    // (rather than only right after a swipe) covers every case for free —
    // including the very first render, where mood is still neutral (0).
    const feeling = shownMood(currentNode());
    portrait.updateMood(audio.getLeitmotifMood(), feeling && EMOTIONS[feeling] ? moodHex(feeling) : null);
    portrait.setMask(maskLook());
    if (turnedTowardThisEncounter) portrait.el.classList.add('is-warm');
    // Waiting on you in the feeling they're in (a mask shows its shown feeling).
    portrait.setMood(stage === 'prompt' ? shownMood(currentNode()) : null);
    // Your answer just landed: they take it a moment before they speak.
    if (stage === 'reaction' && pendingReact) { portrait.react(pendingReact); pendingReact = null; }

    if (stage === 'outro') {
      const line = document.createElement('p');
      line.className = `dx-text dx-reaction${outroBeat.kind === 'hangup' ? ' dx-hangup-line' : ''}`;
      if (outroBeat.kind === 'hangup') content.appendChild(line);
      else speechBubble(content, 'them').appendChild(line);

      const tapHint = document.createElement('p');
      tapHint.className = 'dx-text dx-tap-hint';
      tapHint.textContent = '(tap to continue)';
      tapHint.hidden = true;
      content.appendChild(tapHint);

      const tryCall = outroBeat.kind === 'trycall';
      const tryFeel = outroBeat.kind === 'tryfeel';
      if (tryCall) tapHint.textContent = '(tap his contact)';
      if (tryCall) fireCue('dock');
      if (tryFeel) {
        // Each pick is explained by what it drew: the lesson is in the doing.
        const steps = activeEmotion ? wheelSteps(activeEmotion, trial.target) : null;
        tapHint.textContent = trial.matched
          ? (trial.want === 'miss' ? '(tap to continue)' : '(a still circle: you found him. Tap to continue)')
          : trial.want === 'miss' ? (activeEmotion ? '(try a different one)' : '(pick any feeling)')
          : steps === null ? '(watch the color of his line, then find it on your wheel)'
          : steps >= 3 ? '(the needle leans left: you two are pulling apart. Try another)'
          : '(a busy shape: close, not there yet. Try another)';
        if (trial.drawn) tapHint.hidden = false; // a re-render after a pick: the line is already up
      }
      // While you look for him, he reacts to each pick in his own way.
      if (tryFeel && trial.comment && !trial.matched) {
        const said = document.createElement('p');
        said.className = 'dx-text dx-pick-line';
        content.insertBefore(said, tapHint);
        pickTypewriter = createTypewriter(said, trial.comment, { onChar: audio.playTypewriterTick, startRevealed: !trial.commentFresh });
        trial.commentFresh = false;
      }
      typewriter = createTypewriter(line, outroBeat.text, {
        onChar: audio.playTypewriterTick,
        onDone: () => { tapHint.hidden = false; if (trial) trial.drawn = true; },
        onMark: fireCue, // {cue:scope} / {cue:instruments}: the scope pieces appear as he names them
        startRevealed: tryFeel && trial.drawn, // re-renders on each pick don't replay the line
      });
      if (outroBeat.kind !== 'hangup') markSpeaking(portrait.el, typewriter);

      // His last exercise: the wheel comes back without a card. Each pick
      // redraws the vectorscope against his feeling; his own feeling closes
      // it into a still circle, and only then does the call move on.
      if (tryFeel) {
        const board = createFeelzDartboard({
          loadout: run.get().loadout,
          unlocked: run.get().unlocked,
          selected: activeEmotion,
          harmonicFunction: 'tonic',
          onUse: faceStepsBack,
          onSelect: (emotion) => {
            choosing = true;
            activeEmotion = emotion;
            trial.pickedAt = performance.now();
            // want:miss is done by any feeling but his; want:match by his.
            const done = trial.want === 'miss' ? emotion !== trial.target : emotion === trial.target;
            if (done && !trial.matched) {
              trial.matched = true;
              if (trial.want !== 'miss') audio.playSyncChime();
            }
            if (!done && trial.want !== 'miss') {
              const comment = wheelSteps(emotion, trial.target) >= 3 ? trialComments.far : trialComments.near;
              if (comment && comment !== trial.comment) { trial.comment = comment; trial.commentFresh = true; }
            }
            render();
            placeBody(); // his comment may have moved the wheel
          },
        });
        dartboard = board;
        content.appendChild(board.el);
      }

      screen.addEventListener('click', () => {
        if (typewriter && !typewriter.isDone()) typewriter.finish();
        else if (tryFeel) {
          // The tap that picked a slice also lands here; it doesn't count.
          if (trial.matched && performance.now() - (trial.pickedAt ?? 0) > 700) { audio.stopFeelzDrone(); nextOutroBeat(); }
        } else if (!tryCall) nextOutroBeat();
      });
    } else if (stage === 'say') {
      // Its own bordered box, in the same screen slot the swipe card and
      // dartboard just occupied — the player's line replaces the choice UI
      // rather than appearing as loose text, so it reads as "this is what
      // that choice was" in the exact place the choice just happened.
      const sayBox = speechBubble(content, 'you');
      sayBox.classList.add('dx-say-box');
      portrait.el.classList.add('is-listening'); // your turn: their picture steps back

      const say = document.createElement('p');
      say.className = 'dx-text dx-say';
      sayBox.appendChild(say);


      const tapHint = document.createElement('p');
      tapHint.className = 'dx-text dx-tap-hint';
      tapHint.textContent = '(tap to continue)';
      tapHint.hidden = true;
      content.appendChild(tapHint);

      typewriter = createTypewriter(say, quoteSpeech(composeSay(pendingEdge.playerText, reactionEmotion, reactionSwipeKey)), {
        onChar: audio.playTypewriterTick,
        onDone: () => { tapHint.hidden = false; },
      });

      // Same tap-once-to-finish, tap-again-to-continue gesture every other
      // beat in the game already uses.
      screen.addEventListener('click', () => {
        if (typewriter && !typewriter.isDone()) typewriter.finish();
        else {
          enterReaction();
          render();
        }
      });
    } else if (stage === 'reaction') {
      const reaction = document.createElement('p');
      reaction.className = 'dx-text dx-reaction';
      speechBubble(content, 'them').appendChild(reaction);
      if (mask.off) content.appendChild(maskOffNote(currentNode().mask, currentNode().mood, mask.off.cause, mask.off.side));
      if (reactionGift) {
        const after = mask.off ? 2600 : 900; // the mask goes first
        const note = giftNote({ emotion: reactionGift, line: giftLine(npc.npc, reactionSwipeKey), after, again: giftNoted });
        content.appendChild(note.el);
        if (!giftNoted) {
          const gift = reactionGift;
          const voices = emotionsForClass(run.get().loadout, run.get().unlocked);
          requestAnimationFrame(() => note.lift(portrait.el));
          later(() => { if (note.el.isConnected) audio.strikeEmotionVoice(gift, voices, harmonicFunction()); }, after + 200);
        }
        giftNoted = true;
      }

      const tapHint = document.createElement('p');
      tapHint.className = 'dx-text dx-tap-hint';
      tapHint.textContent = '(tap to continue)';
      tapHint.hidden = true;
      content.appendChild(tapHint);

      // The tutorial's meter pages (one meter each, then all four) turn
      // themselves after a beat; a tap still skips ahead. Not the last page.
      let inMeterRun = false;
      const autoAdvance = ({ index, last, marks }) => {
        if (!npc.reveal) return;
        if (marks.some((m) => METERS.includes(m))) inMeterRun = true;
        if (marks.includes('allmeters')) inMeterRun = false;
        if (!inMeterRun || last) return;
        const tw = typewriter;
        later(() => {
          if (!unmounted && typewriter === tw && tw.pageIndex() === index) tw.finish();
        }, loadSettings().textSize === 'large' ? 8000 : 6000);
      };
      typewriter = createTypewriter(
        reaction,
        reactionTextFor(pendingEdge)
          + (pendingCaught ? ` {mark:caught}${pendingCaught}` : ''),
        {
          onChar: audio.playTypewriterTick,
          narration: 'reaction',
          onDone: () => { tapHint.hidden = false; },
          onPageDone: autoAdvance,
          onMark: (name) => {
            if (name === 'lake') cueLake(screen, reaction);
            if (name === 'caught') landCaught(screen);
            // {mark:stability|trust|lucidity|integrity}: that icon appears and
            // flashes, lit alone while he explains it; {mark:allmeters}: the
            // whole bar again, all four together.
            fireCue(name);
            if (npc.reveal) putOnHat(TUTORIAL_HATS.marks[name]);
            if (METERS.includes(name) || name === 'allmeters') {
              const target = name === 'allmeters' ? statusBar?.el : statusBar?.el.querySelector(`[data-meter="${name}"]`);
              if (target) {
                spotlight?.destroy();
                spotlight = createSpotlight(screen, [livePortrait?.el, target, bubbleOf(reaction)]);
              }
            }
          },
        },
      );
      markSpeaking(portrait.el, typewriter);

      screen.addEventListener('click', () => {
        if (typewriter && !typewriter.isDone()) tapLine(typewriter);
        else continueAfterReaction();
      });
    } else {
      const prompt = document.createElement('p');
      prompt.className = 'dx-text dx-prompt';
      const promptBubble = speechBubble(content, 'them');
      promptBubble.appendChild(prompt);

      // The Therapist's read of the feeling just picked — imagery, never the
      // emotion's name (feelings are symbols only). Only nodes with PICK
      // lines have any; everyone else skips this entirely.
      const pickText = activeEmotion && currentNode().picks?.[activeEmotion];
      if (pickText) {
        const pickLine = document.createElement('p');
        pickLine.className = 'dx-text dx-pick-line';
        promptBubble.appendChild(pickLine);
        pickTypewriter = createTypewriter(pickLine, pickText, {
          onChar: audio.playTypewriterTick,
          startRevealed: !justPicked,
        });
      }

      // Card + dartboard build up front but stay hidden until the prompt
      // finishes drawing — tapping the screen still finishes the draw early.
      const interactive = document.createElement('div');
      interactive.className = 'dx-dialog-interactive';
      interactive.hidden = !promptRevealed;
      content.appendChild(interactive);
      const wasRevealed = promptRevealed;

      const card = createSwipeCard({
        // Holding the feeling under their mask: the card says what gave.
        promptText: !activeEmotion ? sightLine ?? kid.on ? 'Pick a toy first.' : 'Pick a feeling first.'
          : mask.wearing && activeEmotion === currentNode().mood ? maskLine(npc.npc, currentNode().mask, 'found')
          : 'Swipe to respond.',
        delivery: activeEmotion && deliveryOn(currentNode()) ? deliveryPreview : null,
        onSwipe: (key, how) => {
          if (!activeEmotion) {
            // A completed swipe with no feeling picked yet doesn't count as
            // a choice — snap the card back and give a clearly smaller jolt
            // than any real choice gets, so it reads as "that didn't
            // register," not as a lighter version of an actual answer.
            card.reset();
            fx.shake('subtle');
            audio.playHit('subtle');
            return;
          }
          handleSwipe(key, how);
        },
      });
      interactive.appendChild(card.el);

      if (activeEmotionColor) {
        card.setSelectedColor(activeEmotionColor);
      }
      if (justPicked) {
        justPicked = false;
        card.nudge();
      }

      dartboard = createFeelzDartboard({
        loadout: run.get().loadout,
        unlocked: run.get().unlocked,
        fresh: freshFeeling?.emotion ?? null,
        dropTarget: card,
        selected: activeEmotion,
        harmonicFunction: harmonicFunction(),
        lit: [...intakeLit], // slices the intake read already lit, if this redraws mid-read
        exhausted: exhaustedFeeling(),
        // Both tap and drag color the card now — a tap that changes nothing
        // visible reads as broken, not as restraint. (`source` is kept in
        // the callback signature in case a future pass wants to bring back
        // a lighter tap-only treatment; it isn't used for that today.)
        onUse: faceStepsBack,
        onClear: () => { activeEmotion = null; activeEmotionColor = null; render(); },
        onSelect: (emotion, _source) => {
          choosing = true;
          freshFeeling = null;
          if (run.get().giftTag?.emotion === emotion) run.set({ giftTag: null }); // used: it's yours now
          // Touching and switching on the wheel are free. A feeling your class
          // isn't used to costs battery only when you commit to it (the swipe:
          // cardEngine.js resolveCard, loadout.js effortCost).
          activeEmotion = lastHeld = emotion;
          activeEmotionColor = emotionColor(emotion);
          justPicked = true;
          const nodeMood = currentNode().mood;
          if (mask.wearing) {
            if (emotion === nodeMood) mask.crackAt = null; // found it: it tears again
            crackMask(mask.earned || emotion === nodeMood);
          }
          if (nodeMood) {
            drama.mismatch = emotion !== nodeMood;
            if (drama.mismatch) audio.playGrind();
            else { audio.playSyncChime(); settleUntil = performance.now() + 1400; }
          }
          // A coach waiting on a pick (or on finding their feeling) is done.
          coachDid('pick'); // any feeling tried: what it means is the player's call
          render();
        },
      });
      interactive.appendChild(dartboard.el);
      // Who the last new feeling came from, until you use it.
      const showGiftTag = (arriving) => {
        const tag = run.get().giftTag;
        if (!tag || activeEmotion || !giftTagText(tag.from)) return;
        document.querySelector('.dx-feel-body')?.remove(); // your last answer's line, still fading where this goes
        dartboard.el.appendChild(giftTag({ emotion: tag.emotion, text: giftTagText(tag.from), arriving }));
        if (arriving) placeGiftTag(stageEl);
        else requestAnimationFrame(() => placeGiftTag(stageEl));
      };
      if (!freshFeeling) showGiftTag(false);
      if (hintedEmotion) dartboard.hint(hintedEmotion);

      // The intake read ({intake} in the prompt): the wheel is up but asleep,
      // the card not yet, and each feeling he names in your read lights its
      // slice, the way the FEELZ profile screen did, before he says "See the
      // three lighting up?" The wheel wakes when the prompt is done.
      const intakeReading = !promptRevealed && currentNode().prompt?.includes('{intake}') && !!run.get().intakeRead;
      if (intakeReading) {
        interactive.hidden = false;
        card.el.style.visibility = 'hidden';
        dartboard.el.classList.add('is-dormant');
      }

      // Re-renders triggered by picking a FEELZ emotion reuse this same node's
      // prompt — startRevealed skips replaying the draw from scratch.
      const promptChars = promptText().replace(/{[^}]*}/g, '').length || 1;
      let typed = 0;
      typewriter = createTypewriter(prompt, promptText(), {
        onMark: (name) => {
          if (name.startsWith('lit_')) { intakeLit.add(name.slice(4)); dartboard?.light(name.slice(4)); }
        },
        onChar: () => {
          audio.playTypewriterTick();
          typed += 1;
          drama.tension = Math.max(drama.tension, Math.min(1, typed / promptChars));
        },
        onDone: () => {
          // Instant text draws nothing to cut short, so it always counts as read.
          if (!promptRevealed) lineReadThrough(typed >= promptChars || loadSettings().textSpeed === 'instant');
          promptRevealed = true;
          drama.tension = 1;
          interactive.hidden = false;
          // A new mechanic here? He calls once the question and the wheel are up.
          if (!npc.reveal) { const at = currentNodeId; later(() => { if (stage === 'prompt' && currentNodeId === at) nodeCoach(); }, freshFeeling ? 3400 : 500); } // a new slice lands first
          if (intakeReading) {
            // Any of the class's feelings the read didn't name light now, then it wakes.
            emotionsForClass(run.get().loadout).forEach((e) => dartboard?.light(e));
            dartboard?.wake();
            // ...and it closes on the class's own sound from the evaluation (the
            // gunshot, the bowl, the choir): a throwback to where it came from.
            audio.playClassSigil(run.get().loadout);
            card.el.style.visibility = '';
          }
          // Wheel and card fade in the first time they appear on a node,
          // not on every re-render a pick triggers.
          if (!wasRevealed) {
            placeGiftTag(stageEl); // the wheel has a size now
            interactive.classList.add('is-entering');
            startStall();
            // The new slice arrives (feelzDartboard.js `fresh`, ~1.6s): input
            // waits, its own voice rings as it slams in, then the whole chord
            // sounds with it added — the wheel audibly gets bigger.
            if (freshFeeling) {
              const { emotion: f, from } = freshFeeling;
              const voices = emotionsForClass(run.get().loadout, run.get().unlocked);
              // A moment of its own (~3s): the screen dims, the wheel lifts to
              // the center at nearly double size, the slice cracks in and slams,
              // its tone rings, the whole chord swells with it, the wheel
              // settles back. Input waits.
              // The piece that came loose from them flies in, and the slice
              // opens under it (ui/feelingGift.js).
              const slice = dartboard.rectOf(f);
              if (slice) flyToSlice(stageEl, { emotion: f, slice, wheel: dartboard.el, givers: from.length });
              run.set({ pendingFresh: waitingFeelings(run.get()).slice(1), giftTag: from.length ? { emotion: f, from } : null });
              showGiftTag(true);
              interactive.classList.add('is-receiving');
              const dim = document.createElement('div');
              dim.className = 'dx-receive-dim';
              dim.style.setProperty('--gift', emotionColor(f));
              stageEl.appendChild(dim);
              setTimeout(() => { audio.strikeEmotionVoice(f, voices, harmonicFunction()); fx.shake('weak'); }, 1250);
              setTimeout(() => audio.strikeChord(voices, harmonicFunction()), 1700);
              setTimeout(() => { interactive.classList.remove('is-receiving'); dim.remove(); freshFeeling = null; }, 3000);
            }
            spotlightInteractive();
          }
        },
        startRevealed: promptRevealed,
      });
      if (!wasRevealed) markSpeaking(portrait.el, typewriter);

      screen.addEventListener('click', () => {
        if (typewriter && !typewriter.isDone()) tapLine(typewriter);
        else if (pickTypewriter && !pickTypewriter.isDone()) pickTypewriter.finish();
      });
    }

    // Truth Debt, shown as the lake's water quality (ui/lakeGauge.js).
    const lake = createLakeGauge(runState.truthDebt, { marks: lakeMarks(runState) }).el;
    if (applyReveal(lake, 'debt')) spotlitHud.push(lake);
    // The contacts dock sits just above the lake gauge; the lake stays the
    // floor of the screen.
    if (stage === 'outro' && (outroBeat?.kind === 'trycall' || dockIntroduced)) {
      const dock = createSelfDock(outroBeat.kind === 'trycall');
      content.appendChild(dock);
      if (outroBeat.kind === 'trycall') spotlitHud.push(dock);
    }
    if (stage === 'prompt' && isRevealed('meters') && isRevealed('dock')) content.appendChild(createDock(runState));
    content.appendChild(lake);
    // Deep water: a warm haze closes in from the edges and the sound goes
    // soft, the deeper the lake gets. Cozy, not threatening.
    const haze = hazeFor(runState.truthDebt ?? 0);
    audio.setHaze(haze);
    if (haze > 0) {
      const hazeEl = document.createElement('div');
      hazeEl.className = 'dx-haze';
      hazeEl.style.setProperty('--haze', haze.toFixed(2));
      screen.appendChild(hazeEl);
    }
    stageEl.appendChild(screen);
    opfx ??= createOpponentFx({ npc: npc.npc, getLevel: fxLevel });
    opfx.attach(screen);
    later(placeTask, 60); // after layout: the "try this" line by its target
    placeScopeBand(screen, scopeCanvas, portrait.el);

    // A HUD piece's first appearance is spotlit together with the line
    // introducing it (her reaction), for as long as that beat lasts.
    if (spotlitHud.length) {
      const words = content.querySelector('.dx-reaction');
      spotlight = createSpotlight(screen, [livePortrait?.el, ...spotlitHud, bubbleOf(words)]);
    }
    if (stage === 'prompt' && promptRevealed) spotlightInteractive();
  }

  // What they showed, over what was under it, and why it came off.
  function maskOffNote(shown, real, cause, side, again = false) {
    const note = document.createElement('div');
    note.className = 'dx-mask-off';
    if (again) note.classList.add('is-landed'); // a redraw: already played
    const pair = document.createElement('span');
    pair.className = 'dx-mask-off__pair';
    pair.innerHTML = `<span class="dx-mask-off__real" style="color:${emotionColor(real)}">${iconHtml(real)}</span><span class="dx-mask-off__shown" style="color:${emotionColor(shown)}">${iconHtml(shown)}</span>`;
    const why = document.createElement('p');
    why.className = 'dx-mask-off__why';
    why.textContent = maskLine(npc.npc, shown, cause, side);
    note.append(pair, why);
    return note;
  }

  // Caught: they stop on it. The warmth goes out of their portrait, the
  // scope's lines snap apart with a crack of static, and they say it.
  function landCaught(screen) {
    pendingCaught = null;
    turnedTowardThisEncounter = false;
    screen.querySelector('.dx-portrait')?.classList.remove('is-warm');
    drama.shock = { t0: performance.now(), strength: 1, color: '#ff4040' };
    audio.playStaticNoise(260);
    audio.playGrind();
    fx.shake('weak');
    voices.bark(npc.npc, -1, { delayMs: 120 });
  }

  // The lake arrives mid-reaction: the spotlight moves off the bars and
  // onto the lake, with the words that introduce it. Only when it's still
  // hidden and there's actually something in it (debt above 0).
  function cueLake(screen, words) {
    if (lakeCued || isRevealed('debt') || run.get().truthDebt <= 0) return;
    lakeCued = true;
    revealAnimated.add('debt');
    const lake = screen.querySelector('.dx-lake');
    if (!lake) return;
    lake.classList.remove('is-concealed');
    lake.classList.add('is-revealing');
    audio.playLakeSplash(run.get().truthDebt);
    spotlight?.destroy();
    spotlight = createSpotlight(screen, [livePortrait?.el, lake, bubbleOf(words)]);
  }

  // SPOTLIGHT: on a node — before a pick, the wheel (plus her prompt, so
  // "see the three lighting up?" stays readable); after one, the card (plus
  // her read of the pick). Once the node is answered this never runs again,
  // so it's a first-time-only teaching beat, not permanent chrome.
  function spotlightInteractive() {
    const wants = currentNode()?.spotlight ?? [];
    const screen = stageEl.querySelector('.dx-game-screen');
    if (!screen) return;
    let targets = null;
    if (!activeEmotion && wants.includes('wheel')) {
      targets = [dartboard?.el, screen.querySelector('.dx-prompt')];
    } else if (activeEmotion && wants.includes('card')) {
      targets = [
        screen.querySelector('.dx-swipe-card-wrap'),
        screen.querySelector('.dx-pick-line') ?? screen.querySelector('.dx-prompt'),
      ];
    }
    if (!targets) return;
    spotlight?.destroy();
    spotlight = createSpotlight(screen, [livePortrait?.el, ...targets.map(bubbleOf)]); // the speaker's face is never in the dark
  }

  // While dragging a delivery card: the answer the drag is on, and its
  // numbers unless a status ailment hides them.
  function deliveryPreview(side, hard) {
    const state = run.get();
    // Too tired to push all the way: the full push is the short one.
    const tired = hard && tooTired(state);
    const kind = deliveryKind(side === 'left' ? 'truth' : 'lie', hard && !tired);
    const p = previewDelivery(state, currentNode(), kind, activeEmotion, { whiteUsed, budget: whiteBudget(), baitFail: npc.baitFail });
    const shutOut = /(_shut_down|_closed|_hard)$/.test(currentNodeId ?? '');
    const text = previewText(p, { hidden: hasAilment(state, { shutOut }) });
    if (tired) text.parts = ['TOO TIRED TO PUSH', ...text.parts];
    return text;
  }

  function handleSwipe(sideKey, { hard = true } = {}) {
    clearStall();
    // A delivery card: how far you pushed picks how you said it, built as an
    // ordinary edge (engine/delivery.js) so everything below reads it as one.
    let swipeKey = sideKey;
    let delivered = null;
    if (deliveryOn(currentNode())) {
      if (tooTired(run.get())) hard = false; // no strength to push all the way
      delivered = buildDelivery(currentNode(), deliveryKind(sideKey, hard), { whiteUsed, budget: whiteBudget(), trust: run.get().trust ?? 5, baitFail: npc.baitFail });
      swipeKey = delivered.swipeKey;
      if (delivered.kind === 'white') whiteUsed += 1;
    }
    if (cardShownAt !== null) {
      fastStreak = performance.now() - cardShownAt < FAST_MS ? fastStreak + 1 : 0;
      if (fastStreak >= FAST_STREAK && pressureAllowed('fast')) pendingPressure = 'fast';
      cardShownAt = null;
    }

    // The choice just locked in and the wheel is about to disappear (SAY/
    // REACT replaces it below) — the picked feeling's background hum has
    // nothing left to represent once it's no longer "the current pick."
    audio.stopFeelzDrone();

    const before = run.get();
    const cardNode = delivered ? { ...currentNode(), swipes: { [swipeKey]: delivered.edge } } : currentNode();
    const { edge, patch } = resolveCard(before, cardNode, swipeKey, activeEmotion, { fog: !npc.reveal }); // the tutorial doesn't fog the Wi-Fi
    if (delivered && npc.guard) {
      const was = guardNow();
      const guard = Math.max(0, Math.min(npc.guard, was + delivered.guardDelta));
      patch.guard = { ...(before.guard ?? {}), [npc.npc]: guard };
      if (was > 0 && guard === 0 && npc.story?.length && !(before.storiesHeard ?? []).includes(npc.npc) && !connectionShown) pendingCrack = true;
    }
    run.set(patch);
    // Which way each node went, for anything later that reads it back —
    // today an outro beat's [node=truth|lie] condition.
    run.set({ choices: { ...before.choices, [currentNodeId]: swipeKey } });
    // Every line the player says, for IT to quote back if they contradict it.
    run.set({ said: { ...(before.said ?? {}), [currentNodeId]: edge.playerText ?? '' } });
    // Contradictions. Seen (this NPC heard both lines, earlier in this same
    // encounter) beats heard-about (word traveled from someone else):
    //   seen   -2 syncs, -1 TRU, the bid on this answer doesn't count, and
    //          they call it out themselves (CAUGHT, or a fallback line)
    //   heard  -1 sync, IT quotes the earlier line back
    // Only truth-then-lie pairs are authored: correcting yourself (a lie,
    // then the truth) never counts.
    const tripped = (edge.contradicts ?? []).filter((c) => before.choices?.[c.node] === c.side);
    const seen = tripped.find((c) => npc.nodes[c.node]);
    const heard = tripped.find((c) => !npc.nodes[c.node]);
    if (seen || heard) {
      const bonds = run.get().bonds ?? {};
      const mine = bonds[npc.npc] ?? { syncs: 0, bids: 0 };
      run.set({ bonds: { ...bonds, [npc.npc]: { ...mine, syncs: Math.max(0, mine.syncs - (seen ? 2 : 1)) } } });
    }
    if (seen) {
      run.set({ trust: Math.max(0, (run.get().trust ?? 0) - 1) });
      pendingCaught = edge.caught?.[seen.node] ?? edge.caught?.['*'] ?? CAUGHT_FALLBACK[npc.npc] ?? '"That\'s not what you said."';
    } else if (heard) {
      pendingContradiction = { node: heard.node, text: before.said?.[heard.node] ?? '' };
    }
    encounterSwipes.push(swipeKey);

    const node = currentNode();
    const synced = !!node.mood && activeEmotion === node.mood;
    // Caught contradicting yourself cancels the bid: it can't help and hurt.
    const turnedToward = !seen && !!node.bid?.includes(delivered ? delivered.bidKey : swipeKey);
    if (synced || turnedToward) {
      const wasTrusted = isTrusted(run.get().bonds?.[npc.npc]);
      run.set({ bonds: recordTrust(run.get().bonds ?? {}, npc.npc, { synced, turnedToward }) });
      // Once per encounter: being caught contradicting yourself can cost a sync, and
      // earning it back must not play their story a second time.
      if (!wasTrusted && isTrusted(run.get().bonds[npc.npc]) && npc.connect && !connectionShown) pendingConnect = true;
    }
    // The mask: felt, pushed, or it held (engine/masks.js). Guards as they were
    // on the way into this answer and as it left them.
    const cause = mask.wearing && unmaskCause(node, {
      emotion: activeEmotion,
      guard: npc.guard ? before.guard?.[npc.npc] ?? npc.guard : undefined,
      guardAfter: npc.guard ? guardNow() : undefined,
      caught: !!seen,
    });
    if (cause) mask.off = { cause, side: swipeKey, at: null };
    if (turnedToward) turnedTowardThisEncounter = true;
    if (!synced && !turnedToward) missesHere += 1;
    reactionMissed = !synced && !turnedToward;
    reactionGift = turnedToward ? giveFeeling() : undefined;

    // How this specific choice actually landed with the NPC — trust and
    // stability are their rapport/comfort with you, not a right-or-wrong
    // score (see docs/HANDOFF.md's stat meanings). Uses the post-clamp
    // delta, not the raw authored effect, so a stat already maxed out
    // doesn't overstate how much this choice moved anything. Bends their
    // leitmotif live and moves the confrontation chord's voicing.
    const trustDelta = (patch.trust ?? before.trust) - before.trust;
    const stabilityDelta = (patch.stability ?? before.stability) - before.stability;
    if (before.stability > 2 && (patch.stability ?? before.stability) <= 2) audio.playLowBattery();
    audio.nudgeLeitmotifMood(trustDelta + stabilityDelta);
    encounterMusic.react({ delta: trustDelta + stabilityDelta, caught: !!seen, missed: !synced && !turnedToward, closeness: connection(null, false).closeness });
    reactionDelta = seen ? -1 : trustDelta + stabilityDelta;
    // A lie that warmed them: they relax, and their next feeling shows plainly.
    pendingRelax = swipeKey === 'lie' && trustDelta > 0 && !npc.reveal;
    coach = null;

    // The impact lands on their reaction: how hard is how much their TRU
    // and STB moved; the new color is the mood this answer sends them into
    // (the next moment's), or holds if this was their last.
    audio.stopPulse();
    const nextMood = edge.nextNodeId ? shownMood(npc.nodes[edge.nextNodeId]) : shownMood(node);
    pendingImpact = {
      strength: Math.min(1, (Math.abs(trustDelta) + Math.abs(stabilityDelta)) / 4),
      mood: nextMood ?? shownMood(node),
      turnedToward,
    };
    drama.mismatch = false;

    // Tally every FEELZ pick for the whole run, not just this node — feeds
    // the dominant-emotion IT read at the end of the encounter (proceed()).
    const counts = run.get().emotionCounts;
    run.set({ emotionCounts: { ...counts, [activeEmotion]: (counts[activeEmotion] ?? 0) + 1 } });
    // In order, for the oscilloscope's history strip (this encounter only).
    encounterPicks.push(activeEmotion);

    pendingEdge = edge;
    reactionEmotion = activeEmotion;
    // How it lands on them, for their face (a big swing, a turn toward you, or
    // just truth or lie): played once when the reaction stage opens.
    const swing = Object.values(edge.effects || {}).reduce((sum, v) => sum + Math.abs(v), 0) + Math.abs(edge.debtDelta || 0);
    pendingReact = swing >= STRONG_HIT_THRESHOLD ? 'hit' : turnedToward ? 'warm' : swipeKey;
    reactionSwipeKey = swipeKey;
    if (edge.playerText) stage = 'say';
    else enterReaction();

    const magnitude =
      Object.values(edge.effects || {}).reduce((sum, v) => sum + Math.abs(v), 0) +
      Math.abs(edge.debtDelta || 0);
    const intensity = magnitude >= STRONG_HIT_THRESHOLD ? 'strong' : 'weak';

    fx.flash(intensity, activeEmotionColor);
    audio.playHit(intensity);
    // Struck *after* the mood nudge above, so what you hear is the chord as
    // this choice just left it — the answer to the swipe, not a repeat of
    // where things stood before it.
    audio.strikeChord(emotionsForClass(run.get().loadout, run.get().unlocked), harmonicFunction());

    // A lie goes down easy: a warm exhale, and the water gets a little
    // cozier. Two in a row and IT and SO start cheering (once an encounter,
    // never in the tutorial). A truth breaks the streak.
    if (swipeKey === 'lie') {
      audio.playRelief();
      const streak = (run.get().lieStreak ?? 0) + 1;
      run.set({ lieStreak: streak });
      const said = run.get().cozySaid ?? 0;
      if (streak >= 2 && !cozyThisEncounter && !npc.reveal && said < COZY_LINES.length) {
        pendingCozy = COZY_LINES[said];
        cozyThisEncounter = true;
        run.set({ cozySaid: said + 1 });
      }
    } else {
      run.set({ lieStreak: 0 });
    }

    // Freeze frame: the committed card hangs for a beat before anything
    // answers it.
    stageEl.classList.add('is-frozen');
    setTimeout(() => {
      stageEl.classList.remove('is-frozen');
      if (stage === 'reaction') landImpact();
      render();
    }, FREEZE_MS);
  }

  // Impact: ring out from the center in the new mood's color, shake as hard
  // as it landed, ease the wave to the new mood, gold ripple on a bid.
  function landImpact() {
    if (!pendingImpact) return;
    const { strength, turnedToward } = pendingImpact;
    // A mask that just came off: the moment belongs to what was under it.
    const mood = mask.off ? currentNode().mood : pendingImpact.mood;
    pendingImpact = null;
    const now = performance.now();
    easeMoodTo(mood);
    drama.shock = { t0: now, strength, color: moodHex(mood) };
    drama.ripple = turnedToward ? { t0: now + 300 } : drama.ripple;
    fx.shake(strength > 0.6 ? 'strong' : strength > 0.2 ? 'weak' : 'subtle');
  }

  // A shared moment: the NPC's feeling becomes the player's (engine/
  // unlocks.js). It comes loose from them as their reaction lands, and flies
  // into the wheel the next time the wheel shows.
  function giveFeeling() {
    const state = run.get();
    const gift = giftFor(npc.npc, state);
    if (!gift) return null;
    run.set({
      unlocked: [...(state.unlocked ?? []), gift],
      giftedBy: { ...(state.giftedBy ?? {}), [npc.npc]: gift },
      pendingFresh: [...waitingFeelings(state), { emotion: gift, from: [npc.npc] }],
    });
    return gift;
  }

  // How strongly the opponent bends the screen (ui/opponentFx.js), 0..1:
  // the battle's phase (answers given) sets the ceiling, getting close calms
  // it, their trust clears it, and finding their feeling settles it a beat.
  // Light in the tutorial; off once the talking is done.
  function fxLevel() {
    if (stage !== 'prompt' && stage !== 'say' && stage !== 'reaction') return 0;
    const { closeness, merged } = connection(null, false);
    if (merged) return 0;
    const ceiling = 0.35 + 0.65 * Math.min(1, encounterSwipes.length / 3);
    let level = ceiling * (1 - closeness * 0.8);
    if (performance.now() < settleUntil) level *= 0.25;
    if (npc.reveal) level *= 0.6;
    return level;
  }


  // ── The battery as a resource ──
  // Low: FEELZ dims to save power (the little screen and needle go dark).
  // Empty: your most-used feeling greys out too. Never in the tutorial.
  function lowBattery() {
    return !npc.reveal && (run.get().stability ?? 5) <= LOW_BATTERY;
  }
  function exhaustedFeeling() {
    if (npc.reveal || (run.get().stability ?? 5) > EMPTY_BATTERY) return null;
    const counts = run.get().emotionCounts ?? {};
    const mine = emotionsForClass(run.get().loadout, run.get().unlocked);
    return [...mine].sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0))[0] ?? null;
  }

  // ── Who's talking ──
  // Their words sit in a bubble on the left with their name on a tag in
  // their color and a tail up toward their picture; yours sit on the right
  // under a YOU tag. Narration (a hangup) gets no bubble and no name.
  function speechBubble(content, side) {
    const b = document.createElement('div');
    b.className = `dx-speech dx-speech--${side}`;
    if (side === 'them') b.style.setProperty('--speaker', npc.accentColor || 'var(--color-white)');
    const tag = document.createElement('span');
    tag.className = 'dx-speech__name';
    tag.textContent = side === 'them' ? npc.npc : 'YOU';
    b.appendChild(tag);
    content.appendChild(b);
    return b;
  }

  // The speaker's picture (or call avatar) glows while their words type.
  function markSpeaking(el, tw) {
    // The mouth follows quoted speech only (typewriterText.js onSpeech):
    // narration, directions and pauses leave it on its rest frame.
    if (el?._portrait && tw?.onSpeech) tw.onSpeech((on) => el._portrait.speak(on));
    if (!el || !tw || tw.isDone()) return;
    el.classList.add('is-speaking');
    const check = () => { if (tw.isDone()) el.classList.remove('is-speaking'); else later(check, 120); };
    later(check, 120);
  }

  // ── Coach lines ──
  // Start one (each key once a run, one at a time, not in the tutorial,
  // which teaches these itself) and redraw so it shows under their words.
  // His call about a mechanic, step by step: each line lights up the exact
  // thing he's talking about (the rest of the screen dims, a label points at
  // it) and the call box moves out of its way. When he hangs up, one plain
  // "try this" line stays by the thing until you've tried it (coach.task).
  // He shows what to watch, never which answer is right: what the player
  // does with it is theirs.
  // Settings > TIPS: off, his calls still talk but nothing lights up.
  const guideOn = () => loadSettings().guideHighlights !== false;

  function startCoach(key, guide) {
    // TIPS off (Settings, or a repeat player who said no to check-ins): no
    // tip calls. Calling him yourself still works.
    if (unmounted || npc.reveal || coach || itPopup || !guideOn()) return;
    const seen = run.get().coachSeen ?? [];
    if (seen.includes(key)) return;
    run.set({ coachSeen: [...seen, key] });
    coach = { key, guide, task: null, until: [], highlight: null, pulseWho: null };
    placeIncoming(guide.steps);
  }

  // A guide target as an element: their line (the scope band), the little
  // screen (a stand-in box over where it's drawn), the wheel, the card, or a
  // contact in the dock ('who:DEBORAH').
  function guideTarget(name, screen = stageEl.querySelector('.dx-game-screen')) {
    if (!name || !screen) return null;
    if (name === 'trace') return screen.querySelector('.dx-scope-band');
    if (name === 'wheel') return screen.querySelector('.dx-dartboard');
    if (name === 'card') return screen.querySelector('.dx-swipe-card');
    if (name === 'meters') return screen.querySelector('.dx-status');
    if (name === 'bars') return screen.querySelector('.dx-status [data-meter="trust"]');
    if (name === 'lake') return screen.querySelector('.dx-lake');
    if (name.startsWith('who:')) return screen.querySelector(`.dx-dock__contact[data-who="${name.slice(4)}"]`);
    if (name === 'scope' || name === 'needle') {
      const r = oscilloscope?.rectOf?.(name);
      if (!r) return null;
      screen.querySelector('.dx-guide-ghost')?.remove();
      const s = screen.getBoundingClientRect();
      const ghost = document.createElement('div');
      ghost.className = 'dx-guide-ghost';
      Object.assign(ghost.style, { left: `${r.left - s.left}px`, top: `${r.top - s.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      screen.appendChild(ghost);
      return ghost;
    }
    return null;
  }

  // Words in the dark are lit with their whole speech bubble: the frame and
  // the name tag on it, not just the letters (the tag sat in the vignette).
  function bubbleOf(el) {
    return el?.closest?.('.dx-speech') ?? el;
  }

  // A label with a pixel arrow, just above (or below) a target, inside host.
  function guideLabel(host, target, text, cls = 'dx-guide-label') {
    const label = document.createElement('div');
    label.className = cls;
    label.textContent = text;
    host.appendChild(label);
    const h = host.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    const above = r.top - h.top > 70;
    label.classList.add(above ? 'is-above' : 'is-below');
    const center = r.left - h.left + r.width / 2;
    label.style.left = `${center}px`;
    // The whole label stays on screen (a target near a side would push half of
    // it out), and the arrow slides along it to keep pointing at the target.
    const half = label.offsetWidth / 2;
    const left = Math.max(half + 8, Math.min(h.width - half - 8, center));
    label.style.left = `${left}px`;
    label.style.setProperty('--arrow-shift', `${center - left}px`);
    if (above) label.style.bottom = `${h.bottom - r.top + 8}px`;
    else label.style.top = `${r.bottom - h.top + 8}px`;
    return label;
  }

  // After the call: the "try this" line stays by its target across redraws.
  function placeTask() {
    stageEl.querySelector('.dx-guide-task')?.remove();
    if (!coach?.task || stage !== 'prompt' || itPopup || unmounted) return;
    const target = guideTarget(coach.task.target);
    if (!target || target.closest('[hidden]')) return;
    // Aimed at the card or the wheel: the line goes on the card itself. A
    // floating label above them sat on the card's words or the TRUTH / LIE
    // hints (playtest check 2026-10-17).
    const cardText = (coach.task.target === 'card' || coach.task.target === 'wheel') && stageEl.querySelector('.dx-swipe-card__text');
    if (cardText) {
      cardText.textContent = coach.task.text;
      cardText.classList.add('is-task');
      return;
    }
    guideLabel(stageEl, target, coach.task.text, 'dx-guide-task');
  }

  // A coach waiting on something the player did: 'pick', 'call' or 'swipe'.
  function coachDid(event) {
    if (!coach?.until.includes(event)) return;
    coach = null;
    clearCoachVisuals();
  }

  // The "try this" line, its ghost box and the dock pulse come off right away,
  // not on the next redraw (a friend's call doesn't redraw).
  function clearCoachVisuals() {
    stageEl.querySelector('.dx-guide-task')?.remove();
    const cardText = stageEl.querySelector('.dx-swipe-card__text.is-task');
    if (cardText) {
      cardText.classList.remove('is-task');
      cardText.textContent = activeEmotion ? 'Swipe to respond.' : sightLine ?? kid.on ? 'Pick a toy first.' : 'Pick a feeling first.';
    }
    stageEl.querySelector('.dx-guide-ghost')?.remove();
    stageEl.querySelectorAll('.dx-dock__contact.is-coached').forEach((b) => b.classList.remove('is-coached'));
  }

  // His incoming call: rings (on repeat) until tapped, then his lines one
  // step at a time, then he hangs up. Nothing else moves while it's up.
  // steps: [{ say, target?, label? }] (a plain string is one untargeted step).
  // A call's picture: their drawn face when they have one (it talks only on
  // their quoted words, like in the battle), else their letter.
  function callAvatar(name, { hat = null } = {}) {
    if (characterArt(name, 'idle', { hat })) {
      const portrait = createNpcPortrait(name.toUpperCase(), null, null, { hat });
      portrait.el.classList.add('dx-call__avatar', 'dx-call__avatar--art');
      return portrait.el;
    }
    const el = document.createElement('div');
    el.className = 'dx-call__avatar';
    el.textContent = name.charAt(0).toUpperCase();
    return el;
  }

  // The Therapist's hat for this call (engine/characters.js HAT_RULES): a dry
  // visual gag, never mentioned. Remembers the last one so it never repeats.
  function therapistHat(kind) {
    const s = run.get();
    const { hat } = hatForContext({ kind, truthDebt: s.truthDebt, stability: s.stability, lucidity: s.lucidity, trust: s.trust, lieStreak: s.lieStreak, last: s.lastHat });
    run.set({ lastHat: hat });
    return hat;
  }

  function placeIncoming(steps) {
    clearStall();
    const said = (Array.isArray(steps) ? steps : [steps]).map((s) => (typeof s === 'string' ? { say: s } : s));
    const overlay = document.createElement('div');
    overlay.className = 'dx-call is-incoming';
    overlay.style.setProperty('--contact', contactColor('THERAPIST'));
    overlay.innerHTML = '<p class="dx-call__who">THERAPIST CALLING…</p><p class="dx-text dx-tap-hint">(tap to answer)</p>';
    stageEl.appendChild(overlay);
    liftAboveLake(overlay);
    // His T, lit above the dim right where it sits in your dock, ringing.
    const dockT = [...stageEl.querySelectorAll('.dx-dock__contact')].find((b) => b.textContent === 'T');
    const ringIcon = document.createElement('span');
    ringIcon.className = 'dx-call__ringing';
    ringIcon.textContent = 'T';
    if (dockT) {
      dockT.style.visibility = 'hidden'; // one T: the lit one stands in for it while it rings
      const s = overlay.getBoundingClientRect(); // the icon is placed inside the overlay
      const r = dockT.getBoundingClientRect();
      ringIcon.style.left = `${r.left - s.left}px`;
      ringIcon.style.top = `${r.top - s.top}px`;
      ringIcon.style.width = `${r.width}px`;
      ringIcon.style.height = `${r.height}px`;
    } else {
      ringIcon.classList.add('is-floating');
    }
    overlay.appendChild(ringIcon);
    itPopup = { destroy: () => overlay.remove() };
    let answered = false;
    let ringTimer = null;
    const ring = () => {
      if (answered || !overlay.isConnected) return;
      ringTimer = later(ring, audio.playRingtone('THERAPIST') + 400);
    };
    ring();
    const box = document.createElement('div');
    box.className = 'dx-call__box';
    const avatar = callAvatar('THERAPIST', { hat: therapistHat((coach?.key ?? 'coach').split(':')[0]) });
    const p = document.createElement('p');
    p.className = 'dx-text';
    box.append(avatar, p);
    let i = 0;
    let tw = null;
    let spot = null;
    let label = null;
    // One step: light up what he's talking about, label it, keep the box clear of it.
    function showStep(step) {
      spot?.destroy();
      spot = null;
      label?.remove();
      label = null;
      const screen = stageEl.querySelector('.dx-game-screen');
      const target = guideOn() ? guideTarget(step.target, screen) : null;
      overlay.classList.toggle('is-guiding', !!target);
      if (coach) coach.highlight = ['trace', 'scope', 'needle'].includes(step.target) ? step.target : null;
      if (target && screen) {
        // He's the one talking (his face is in the call box), so the person
        // in front of you dims with everything else unless he means their line.
        spot = createSpotlight(screen, step.target === 'trace' ? [livePortrait?.el, target] : [target]);
        // The four meters: the label points at the icons on the right, not
        // the middle of the bar (where it sat on their portrait).
        const anchor = step.target === 'meters' ? screen.querySelector('.dx-status__right') ?? target : target;
        if (step.label) label = guideLabel(overlay, anchor, step.label);
        // The wave band runs behind the portrait and the speech bubble, so a
        // label hung below it prints over their words: sit it on the band's top.
        if (label && step.target === 'trace') {
          const h = overlay.getBoundingClientRect();
          label.classList.remove('is-above', 'is-below');
          label.classList.add('is-inside');
          label.style.bottom = 'auto';
          label.style.top = `${target.getBoundingClientRect().top - h.top + 14}px`;
        }
        const ov = overlay.getBoundingClientRect();
        const r = target.getBoundingClientRect();
        overlay.classList.toggle('is-top', r.top + r.height / 2 > ov.top + ov.height * 0.5);
      } else {
        overlay.classList.remove('is-top');
      }
    }
    function next() {
      if (i >= said.length) {
        spot?.destroy();
        stageEl.querySelector('.dx-guide-ghost')?.remove();
        audio.playHangup();
        overlay.remove();
        itPopup = null;
        if (coach) {
          coach.task = coach.guide?.task ?? null;
          coach.until = coach.task?.until ?? [];
          coach.highlight = coach.task?.glow ?? null;
          coach.pulseWho = coach.task?.pulseWho ?? null;
          if (!coach.task || !guideOn()) coach = null;
        }
        render(); // the "try this" line and any glow come up with the redraw
        startStall();
        return;
      }
      const step = said[i];
      showStep(step);
      tw = createTypewriter(p, quoteSpeech(step.say), { onChar: audio.playTypewriterTick });
      markSpeaking(avatar, tw);
      i += 1;
    }
    overlay.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!answered) {
        answered = true;
        cancelLater(ringTimer);
        overlay.querySelector('.dx-call__who').textContent = 'THERAPIST';
        overlay.querySelector('.dx-tap-hint').remove();
        ringIcon.remove();
        if (dockT) dockT.style.visibility = '';
        overlay.appendChild(box);
        voices.say('THERAPIST', 'greet', { phone: true });
        next();
        return;
      }
      if (tw && !tw.isDone()) tw.finish();
      else next();
    });
  }

  // He calls about something new: the little screen once it's for real
  // (first battle, a reminder of his exercise), a mask, a new friend in your
  // phone. Runs once the question's words
  // are up and the wheel is showing.
  let coachCheckedFor = null;
  // His words in the player's terms: a line per class, the plain one for no class.
  const inClass = (plain, byClass) => byClass[run.get().loadout] ?? plain;

  function nodeCoach() {
    // TIPS off: no tip calls and no dock pulse.
    if (coachCheckedFor === currentNodeId || !guideOn()) return;
    coachCheckedFor = currentNodeId;
    const node = currentNode();
    const facing = npc.npc.charAt(0) + npc.npc.slice(1).toLowerCase();
    const seenKeys = run.get().coachSeen ?? [];
    // The demo is the tutorial (docs/PHASE_11.md): each round teaches one
    // thing, on its first node, in the same shape (a short call, then one
    // "try this"). Deborah: the battle itself, then how you say it (delivery,
    // on her next card). Rwanda: the little screen. Samun: masks, then delivery.
    // Rick: a warning about bait.
    // The first connection of the run: he saw it. What it is, what it gave you,
    // and what more of it does. Fires on the next card after their story (so
    // possibly in the next person's round), once a run.
    const connectedWith = run.get().pendingConnected;
    if (connectedWith && !seenKeys.includes('connected')) {
      const who = CONTACTS[connectedWith]?.name ?? connectedWith;
      const gift = run.get().giftedBy?.[connectedWith];
      startCoach('connected', {
        steps: [
          { say: inClass(`It's me. I saw that. ${who} just let you in. Whatever you do next, that part was real.`, { Guns: `It's me. I saw that. ${who} lowered their guard. Whatever you do next, that part was real.` }) },
          ...(gift ? [{ say: `And ${who} left you something: you can feel ${gift} now. That's what a shared moment gives. It's on your wheel.`, target: 'wheel', label: `NEW: ${gift.toUpperCase()}` }] : []),
          { say: `They're in your phone now. Tap them for their read on whoever's next. People who trust you will tell you things.`, target: `who:${connectedWith}`, label: who.toUpperCase() },
          { say: "Get enough people to trust you and you unlock a feeling you can't get any other way. It's not a win. It's one person. Okay. Bye." },
        ],
        task: null,
      });
      if ((run.get().coachSeen ?? []).includes('connected')) {
        // He has now told you about the phone: his friend call has nothing left to say.
        const seen = run.get().coachSeen ?? [];
        run.set({ pendingConnected: null, coachSeen: seen.includes('friend') ? seen : [...seen, 'friend'] });
      }
      return;
    }
    // Rick: no new mechanic, a warning. Bait is the tool that works on him and
    // the costliest, so the Therapist asks for care (a deliberate exception to
    // "tip calls are early-game only").
    if (npc.npc === 'RICK') {
      if (seenKeys.includes('rick')) return;
      startCoach('rick', {
        steps: [
          { say: inClass("It's me. Last one, and I'll be honest, this is the hard one.", { Guns: "It's me. Last one, and I'll be honest, this is the hard one. Armored." }) },
          { say: "He's been told the truth a lot. It doesn't land anymore. Soft, harsh, none of it gets in the way it did with the others.", target: 'card', label: 'TRUTH BOUNCES OFF' },
          { say: "Bait is the lie that gets a person to blurt the truth. All the way on the lie side. It's the one that can work on him.", target: 'card', label: 'ALL THE WAY: BAIT' },
          { say: "But it costs you bars and it goes on the lake, and if your bars are low it bounces. Spend them on purpose.", target: 'bars', label: 'YOUR BARS' },
          { say: "So go slow. Read him before you answer. Watch both colors. It's not about winning. Okay. Bye.", target: 'trace', label: 'READ HIM FIRST' },
        ],
        task: null,
      });
      return;
    }
    // Only if they came in wearing one (the line you earned in their room):
    // the first mask of the run, so one step for it here. Samun's round has the whole call.
    const slipStep = mask.wearing ? [{ say: `See the other color coming through ${facing}'s picture? That's what's under the face. Feel that one with them, and the face comes down.`, target: 'trace', label: 'UNDER THE FACE' }] : [];
    if (npc.npc === 'DEBORAH' && !seenKeys.includes('battle')) {
      startCoach('battle', {
        steps: [
          { say: inClass("It's me. This one's for real. I'll be quick, I'm double-booked.", { Guns: "It's me. Live fire now. I'll be quick, I'm double-booked." }) },
          { say: `Same as with me. Pick how you feel about what ${facing} just said.`, target: 'wheel', label: 'YOUR WHEEL' },
          { say: inClass(`See the wave across the picture? That's ${facing}'s feeling, as a signal. The one under it is yours. They start apart. Pick a feeling and yours moves.`, {
            Guns: `See the wave across the picture? That's ${facing}, your target, as a signal. The one under it is you. They start apart. Pick a feeling and yours moves.`,
            Bible: `See the wave across the picture? That's ${facing}'s feeling, as a signal. The one under it is yours. Two voices, one frame. Pick a feeling and yours moves.`,
            Crystals: `See the wave across the picture? That's ${facing}'s feeling, ringing. The one under it is yours. Pick a feeling and watch yours answer.`,
          }), target: 'trace', label: `${facing.toUpperCase()} · YOU` },
          ...slipStep,
          { say: 'When the two waves line up, you are connected. That is the whole game. Everything else is just how you get there.', target: 'trace', label: 'LINED UP = CONNECTED' },
          { say: 'Then push the card. Truth left, lie right. Both are allowed. I checked the policy.', target: 'card', label: 'TRUTH · LIE' },
          { say: 'Whatever you say, your batteries pay for it, up here.', target: 'meters', label: 'YOUR BATTERIES' },
          { say: inClass("And the lake keeps count of the lies. It's not grading you. It's just counting. Okay. Bye.", {
            Guns: "And the lake keeps count of the lies. Range log. It's not grading you. Okay. Bye.",
            Bible: "And the lake keeps count of the lies. A ledger, not a judge. Okay. Bye.",
            Crystals: "And the lake keeps count of the lies. It holds what you leave in it. Mom's words. Okay. Bye.",
          }), target: 'lake', label: 'THE LAKE' },
        ],
        task: { text: 'Pick a feeling. Then push the card.', target: 'wheel', glow: null, until: ['swipe'] },
      });
      return;
    }
    // The delivery spectrum (engine/delivery.js), on the first card that has
    // it for this player (Samun's round on a first run). It carries the
    // old lie-trade lesson (a white lie relaxes them).
    if (deliveryOn(node) && !seenKeys.includes('delivery')) {
      startCoach('delivery', {
        steps: [
          { say: inClass(`It's me again. ${facing} won't open up for just anyone. One new trick, then I'm gone.`, { Guns: `It's me again. ${facing} won't open up for just anyone. One new move, then I'm gone.` }) },
          { say: 'How far you push the card is how you say it. A little: gentle. All the way: hard.', target: 'card', label: 'A LITTLE · ALL THE WAY' },
          { say: inClass('A soft truth is cheap on you. A harsh one costs more and gets further.', {
            Guns: 'A soft truth is a warning shot. A harsh one costs more rounds and gets further.',
            Bible: "A soft truth is cheap on you. A harsh one costs more and gets further. Tough love, I think it's called.",
          }), target: 'card', label: 'SOFT · HARSH' },
          { say: "Lie side: a white lie relaxes them. Two's fine. A third lands heavy.", target: 'card', label: 'WHITE LIE' },
          { say: "All the way on the lie side is bait. A lie to make them blurt the truth. It costs bars and it goes on the lake, so use it rarely.", target: 'bars', label: 'YOUR BARS' },
          { say: "Drag slow and FEELZ shows you the numbers. Unless you're not well. Then it can't. Okay. Bye.", target: 'card', label: 'DRAG SLOW' },
        ],
        task: { text: 'Drag slow. Read the numbers.', target: 'card', until: ['swipe'] },
      });
      return;
    }
    // Rwanda's round: the little screen, now that it's for real (the opening
    // call keeps it hidden; this points at each piece in place).
    if (npc.npc !== 'DEBORAH' && isRevealed('instruments') && !seenKeys.includes('scope')) {
      startCoach('scope', {
        steps: [
          { say: inClass("It's me. Quick one, now that it's for real.", { Guns: "It's me. Radio check. Quick one, now that it's for real.", Bible: "It's me. A quick word, now that it's for real." }) },
          { say: inClass(`That line across the picture is ${facing}. The one under it is you.`, {
            Guns: `That line across the picture is ${facing}, your target. The one under it is you.`,
            Bible: `That line across the picture is ${facing}. The one under it is you. Two voices, one frame.`,
            Crystals: `That line across the picture is ${facing}'s. The one under it is yours. Two strings on a harp.`,
          }), target: 'trace', label: `${facing.toUpperCase()} · YOU` },
          ...slipStep,
          { say: inClass('Same as with me. Try feelings and watch the little screen.', {
            Guns: 'Same as with me. Try feelings and watch your group tighten or spread on the little screen.',
            Bible: 'Same as with me. Try feelings and watch the little screen. It shows whether you are singing the same hymn.',
            Crystals: 'Same as with me. Try feelings and watch the little screen. It shows whether you are ringing at the same pitch.',
          }), target: 'scope', label: 'LITTLE SCREEN' },
          { say: inClass("And the needle: moving together, or pulling apart. It's not grading you. It's just showing you. Okay. Bye.", {
            Guns: "And the needle: lined up, or off target. It's not grading you. It's just showing you. Okay. Bye.",
            Bible: "And the needle: moving together, or pulling apart. Not a judgment. Just a reading. Okay. Bye.",
          }), target: 'needle', label: 'NEEDLE' },
        ],
        task: { text: 'Try a feeling. Watch the little screen.', target: 'wheel', glow: 'scope', until: ['pick', 'swipe'] },
      });
      return;
    }
    if (mask.wearing) {
      startCoach('mask', {
        steps: [
          { say: "It's me. I'm between clients, this'll be quick. Something new." },
          { say: "See the other color coming through the picture? It's in their line too, behind it.", target: 'trace', label: 'THEIR SIGNAL' },
          { say: inClass("One is what they're showing you. The one that comes through is what's going on inside.", {
            Guns: "One is the front they're holding. The one that comes through is what's behind it, like a target behind cover.",
            Bible: "One is the face they bring to church. The one that comes through is what's going on inside.",
            Crystals: "One is the surface. The one that comes through is the inclusion, the thing inside the stone.",
          }), target: 'trace', label: 'WHAT\'S UNDER IT' },
          { say: 'Find that one on your wheel. Feel it with them, then answer, and the face usually comes down by itself.', target: 'wheel', label: 'YOUR WHEEL' },
          { say: 'And watch the little screen while you do. What you make of it is up to you. Okay. Bye.', target: 'scope', label: 'LITTLE SCREEN' },
        ],
        task: { text: 'Try a feeling. Watch the little screen.', target: 'wheel', glow: 'scope', until: ['pick', 'swipe'] },
      });
      return;
    }
    // He's early-game only: the friend call teaches the dock once, for the
    // first friend, and never past the third encounter (so never on Rick).
    // A first friend that arrives later just pulses in the dock, quietly.
    // (Saves from before 2026-10-10 keyed this call per friend: 'friend:X'.)
    const friends = contactsFor(run.get(), npc.npc).filter((w) => w !== 'THERAPIST');
    const who = friends.at(-1);
    const seen = run.get().coachSeen ?? [];
    if (!who || !isRevealed('dock') || seen.some((k) => k === 'friend' || k.startsWith('friend:'))) return;
    const metBefore = new Set(Object.keys(run.get().choices ?? {}).map((id) => id.split('_')[0]).filter((n) => n !== 'therapist' && n !== npc.npc.toLowerCase()));
    if (metBefore.size >= 3 || run.get().didCall) {
      run.set({ coachSeen: [...seen, 'friend'] });
      quietPulse = who;
      render();
      return;
    }
    const name = CONTACTS[who].name;
    startCoach('friend', {
      steps: [
        { say: `It's me. FEELZ tells me ${name}'s in your phone now.`, target: `who:${who}`, label: name.toUpperCase() },
        { say: inClass(`Tap them anytime for their read on ${facing}. Their own way. Doesn't mean they're right. Okay. Bye.`, {
          Guns: `Tap them anytime for their read on ${facing}. Think of them as a spotter. Doesn't mean they're right. Okay. Bye.`,
          Bible: `Tap them anytime for their read on ${facing}. Think of a second opinion from the pew. Doesn't mean they're right. Okay. Bye.`,
          Crystals: `Tap them anytime for their read on ${facing}. A second pair of eyes. Doesn't mean they're right. Okay. Bye.`,
        }), target: `who:${who}`, label: name.toUpperCase() },
      ],
      task: { text: `${name} is here when you want a read.`, target: `who:${who}`, pulseWho: who, until: ['call', 'swipe'] },
    });
  }

  // The Therapist's find-me exercise: the piece of the little screen your
  // last pick is about glows, the same way a coach line points.
  function trialHighlight() {
    if (stage !== 'outro' || !trial || trial.matched) return null;
    if (!activeEmotion) return 'trace';
    return wheelSteps(activeEmotion, trial.target) >= 3 ? 'needle' : 'scope';
  }


  // Contacts dock (engine/contacts.js): the Therapist always, reachable only
  // with enough bars (Trust) and Wi-Fi (Lucidity); anyone who trusts you.
  function createDock(state) {
    const dock = document.createElement('div');
    dock.className = 'dx-dock';
    for (const who of contactsFor(state, npc.npc)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dx-dock__contact';
      btn.textContent = CONTACTS[who].name.charAt(0);
      btn.setAttribute('aria-label', `Call ${CONTACTS[who].name}`);
      btn.style.setProperty('--contact', contactColor(who));
      btn.dataset.who = who;
      if (coach?.pulseWho === who || quietPulse === who) btn.classList.add('is-coached');
      const offline = who === 'THERAPIST' && !therapistReachable(state);
      if (offline) btn.classList.add('is-offline');
      if (calledThisEncounter.has(who)) btn.classList.add('is-used');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (itPopup || calledThisEncounter.has(who)) return;
        if (offline) {
          // Once an encounter, his voicemail says why; after that, just the fail.
          if (!voicemailHeard) { voicemailHeard = true; placeVoicemail(); return; }
          audio.playCallFailed();
          btn.classList.add('is-failed');
          setTimeout(() => btn.classList.remove('is-failed'), 900);
          return;
        }
        calledThisEncounter.add(who);
        btn.classList.add('is-used');
        placeCall(who);
      });
      dock.appendChild(btn);
    }
    return dock;
  }

  // Calls open above the water meter and the dock, not over them: the
  // overlay's bottom padding grows to clear whichever sits highest.
  function liftAboveLake(overlay) {
    const floor = [...stageEl.querySelectorAll('.dx-game-content > .dx-dock, .dx-game-content > .dx-lake')]
      .filter((el) => !el.classList.contains('is-concealed'))
      .map((el) => el.getBoundingClientRect().top);
    if (!floor.length) return;
    const gap = Math.max(0, stageEl.getBoundingClientRect().bottom - Math.min(...floor));
    overlay.style.paddingBottom = `${gap + 8}px`;
  }

  // How close this person is to you, for the oscilloscope's gap (0..1):
  // what you've built with them (engine/trust.js's syncs and bids, scaled
  // to what trust takes), less each answer here that neither met their
  // mood nor turned toward a bid. Holding a feeling previews it: theirs
  // pulls the lines in a little, a different one pushes them apart.
  function connection(mood, shutOut) {
    if (stage === 'outro' && trial) return trial.matched && trial.want !== 'miss' ? { closeness: 1, merged: true, shutOut: false } : { closeness: 0.25, merged: false, shutOut: false };
    const bond = run.get().bonds?.[npc.npc] ?? { syncs: 0, bids: 0 };
    if (isTrusted(bond)) return { closeness: 1, merged: true, shutOut };
    let c = Math.min(1, (bond.syncs / 2) * 0.6 + bond.bids * 0.4) - missesHere * 0.12;
    if (mood && activeEmotion) c += activeEmotion === mood ? 0.15 : -0.1;
    return { closeness: Math.max(0, Math.min(0.9, c)), merged: false, shutOut };
  }

  // The scope band spans the portrait, edge to edge.
  function placeScopeBand(screen, canvas, portraitEl) {
    const s = screen.getBoundingClientRect();
    const p = portraitEl.getBoundingClientRect();
    if (!p.height) return;
    canvas.style.top = `${p.top - s.top - 18}px`;
    canvas.style.height = `${p.height + 34}px`;
  }

  // A contact's color: their dominant feeling's, or the Therapist's grey.
  function contactColor(who) {
    const dominant = CONTACTS[who]?.dominant;
    return dominant ? emotionColor(dominant) : 'var(--color-therapist)';
  }

  // The reaction text for this answer, composed once (the closing coda
  // alternates between versions, so a redraw mustn't pick again).
  let composedFor = null;
  let composedText = '';
  function reactionTextFor(edge) {
    if (composedFor !== edge) {
      composedFor = edge;
      composedText = composeReaction(npc.npc, varyReaction(edge), reactionEmotion, reactionSwipeKey, run.get().loadout);
    }
    return composedText;
  }

  // The tutorial's TRYCALL beat: the therapist's own contact pops into the
  // dock while he's still on the line. `live` = this is the beat where you
  // try it; afterwards the dock just stays, for show.
  function createSelfDock(live) {
    const dock = document.createElement('div');
    dock.className = 'dx-dock';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dx-dock__contact';
    btn.textContent = CONTACTS.THERAPIST.name.charAt(0);
    btn.setAttribute('aria-label', `Call ${CONTACTS.THERAPIST.name}`);
    btn.style.setProperty('--contact', contactColor('THERAPIST'));
    dock.appendChild(btn);
    if (!live) {
      btn.tabIndex = -1;
      btn.style.pointerEvents = 'none';
      return dock;
    }
    if (!dockIntroduced) {
      dock.classList.add('is-introducing');
      audio.playFeelzPing();
    }
    dockIntroduced = true;
    btn.classList.add('is-beckoning');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typewriter && !typewriter.isDone()) typewriter.finish();
      placeEchoCall(() => nextOutroBeat());
    }, { once: true });
    return dock;
  }

  // Calling him while he's already on the phone with you: it rings, he
  // answers, and his own "Hello?" comes back at him twice through the
  // speaker, with feedback. The joke lands in his next LINE.
  const ECHO = ['Hello?', '…hello?', '…lo?'];
  function placeEchoCall(onDone) {
    spotlight?.destroy();
    spotlight = null;
    const overlay = document.createElement('div');
    overlay.className = 'dx-call';
    overlay.style.setProperty('--contact', contactColor('THERAPIST'));
    overlay.innerHTML = `<p class="dx-call__who">CALLING ${CONTACTS.THERAPIST.name.toUpperCase()}…</p>`;
    stageEl.appendChild(overlay);
    liftAboveLake(overlay);
    const ringMs = audio.playRingtone('THERAPIST');
    let ready = false;
    setTimeout(() => {
      overlay.querySelector('.dx-call__who').textContent = CONTACTS.THERAPIST.name.toUpperCase();
      const box = document.createElement('div');
      box.className = 'dx-call__box';
      const avatar = callAvatar('THERAPIST'); // the tutorial: bare-headed
      const p = document.createElement('p');
      p.className = 'dx-text dx-call__echo';
      box.append(avatar, p);
      overlay.appendChild(box);
      p.textContent = ECHO[0];
      audio.playFeedback();
      [0, 380, 760].forEach((delayMs, k) => voices.say('THERAPIST', 'hello', { phone: k > 0, delayMs, gain: 1 - k * 0.35 }));
      ECHO.slice(1).forEach((word, i) => {
        setTimeout(() => {
          const echo = document.createElement('span');
          echo.className = `dx-call__echo-copy dx-call__echo-copy--${i + 1}`;
          echo.textContent = word;
          p.appendChild(echo);
          fx.shake('subtle');
          if (i === ECHO.length - 2) ready = true;
        }, 380 * (i + 1));
      });
    }, ringMs);
    overlay.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!ready) return;
      audio.playHangup();
      overlay.remove();
      onDone();
    });
  }

  // He won't pick up (bars or Wi-Fi under 4): it rings out to his voicemail
  // greeting, which tells you which one. No read, no advice, no call used up.
  let voicemailHeard = false;
  function placeVoicemail() {
    clearStall();
    const lines = voicemailFor(run.get());
    const overlay = document.createElement('div');
    overlay.className = 'dx-call is-voicemail';
    overlay.style.setProperty('--contact', contactColor('THERAPIST'));
    overlay.innerHTML = '<p class="dx-call__who">CALLING THERAPIST…</p>';
    stageEl.appendChild(overlay);
    liftAboveLake(overlay);
    itPopup = { destroy: () => overlay.remove() };
    // It rings out: twice as long as a call that connects, then the greeting.
    const ringMs = audio.playRingtone('THERAPIST');
    later(() => audio.playRingtone('THERAPIST'), ringMs);
    const box = document.createElement('div');
    box.className = 'dx-call__box';
    const avatar = callAvatar('THERAPIST', { hat: therapistHat('voicemail') });
    const p = document.createElement('p');
    p.className = 'dx-text';
    box.append(avatar, p);
    let i = 0;
    let tw = null;
    function next() {
      if (i >= lines.length) {
        audio.playHangup();
        overlay.remove();
        itPopup = null;
        startStall();
        return;
      }
      tw = createTypewriter(p, lines[i], { onChar: audio.playTypewriterTick });
      markSpeaking(avatar, tw);
      i += 1;
    }
    later(() => {
      overlay.querySelector('.dx-call__who').textContent = 'VOICEMAIL · THERAPIST';
      overlay.appendChild(box);
      next();
      overlay.addEventListener('click', () => {
        if (tw && !tw.isDone()) tw.finish();
        else next();
      });
    }, ringMs * 2);
  }

  // A call: it rings, then greeting, their read (that slice glows on the
  // wheel), their advice. Tap through; the wheel and card wait underneath.
  function placeCall(who) {
    clearStall();
    coachDid('call');
    if (!run.get().didCall) run.set({ didCall: true }); // the Therapist won't teach the dock to someone who's used it
    const node = currentNode();
    const name = npc.npc.charAt(0) + npc.npc.slice(1).toLowerCase();
    // The little screen isn't on yet in Deborah's round: he saves that science for Rwanda's.
    const call = callFor(who, { state: scopeNotYet() ? { ...run.get(), scopeExplained: true } : run.get(), currentName: name, currentKey: npc.npc, mood: node.mood });
    if (call.explained) run.set({ scopeExplained: true }); // the science is said once a run
    const overlay = document.createElement('div');
    overlay.className = 'dx-call';
    overlay.style.setProperty('--contact', contactColor(who));
    overlay.innerHTML = `<p class="dx-call__who">CALLING ${CONTACTS[who].name.toUpperCase()}…</p>`;
    stageEl.appendChild(overlay);
    liftAboveLake(overlay);
    itPopup = { destroy: () => overlay.remove() };
    const ringMs = audio.playRingtone(who);
    let i = 0;
    let tw = null;
    const box = document.createElement('div');
    box.className = 'dx-call__box';
    const avatar = callAvatar(CONTACTS[who].name, { hat: who === 'THERAPIST' ? therapistHat('call') : null });
    const p = document.createElement('p');
    p.className = 'dx-text';
    box.append(avatar, p);
    function next() {
      if (i >= call.lines.length) {
        voices.say(who, 'bye', { phone: true });
        audio.playHangup();
        overlay.remove();
        itPopup = null;
        startStall();
        return;
      }
      // Low Wi-Fi: the read comes through, but the wheel doesn't light.
      if (i === 1 && !call.fogged) { hintedEmotion = call.read; dartboard?.hint(call.read); }
      tw = createTypewriter(p, quoteSpeech(call.lines[i]), { onChar: audio.playTypewriterTick, onMark: fireCue });
      markSpeaking(avatar, tw);
      i += 1;
    }
    setTimeout(() => {
      overlay.querySelector('.dx-call__who').textContent = CONTACTS[who].name.toUpperCase();
      overlay.appendChild(box);
      voices.say(who, 'greet', { phone: true });
      next();
      overlay.addEventListener('click', () => {
        if (tw && !tw.isDone()) tw.finish();
        else next();
      });
    }, ringMs);
  }

  // The connection moment: this person just let you in. A breath, then the
  // pull (two tones closing while the music ducks and the dark closes in),
  // the lock (each class has its own sound), and their face arrives. Their
  // connection line; a breath with only the portrait; then the story they
  // tell you, a beat at a time with a dip of silence between, a held look at
  // the end, and only then IT and SO. A tap finishes the line being typed
  // and moves to the next beat; it never skips a breath. Bracketed stage
  // directions stand alone first and turn themselves.
  function showConnection(onDone, { crack = false } = {}) {
    connectionShown = true;
    // The first time anyone lets you in, the Therapist rings after (nodeCoach).
    if (!npc.reveal && !(run.get().coachSeen ?? []).includes('connected')) run.set({ pendingConnected: npc.npc });
    const loadout = run.get().loadout;
    const lines = crack && npc.crack ? npc.crack : npc.connect;
    const text = lines[loadout] ?? Object.values(lines)[0];
    const story = npc.story ?? [];
    const beats = [{ text }];
    for (const raw of story) {
      const m = raw.match(/^(\[[^\]]*\])\s*([\s\S]*)$/);
      if (m && m[2]) beats.push({ text: m[1], action: true }, { text: m[2] });
      else beats.push({ text: raw });
    }

    const overlay = document.createElement('div');
    overlay.className = 'dx-connect is-story';
    stageEl.appendChild(overlay);
    let box = null;
    let p = null;
    let tw = null;
    let storyBust = null;
    let beat = 0;
    let busy = true; // a breath is happening: a tap hurries it
    let over = false;
    // The breaths are for a player who lets it play. A tap during one cuts it
    // short (after a beat, so it never snaps), so tapping draws the reveal
    // as fast as the player wants it.
    let pending = null;
    const wait = (ms, fn) => {
      const fire = () => { pending = null; if (!unmounted && !over) fn(); };
      pending = { fire, at: performance.now(), timer: setTimeout(fire, ms) };
    };
    const hurry = () => {
      if (!pending) return;
      const { fire, at, timer } = pending;
      clearTimeout(timer);
      const left = Math.max(0, HURRY_FLOOR_MS - (performance.now() - at));
      pending = { fire, at, timer: setTimeout(fire, left) };
    };

    function show(i) {
      if (!box) {
        box = document.createElement('div');
        box.className = 'dx-connect__beat';
        p = document.createElement('p');
        p.className = 'dx-text';
        box.appendChild(p);
        overlay.appendChild(box);
      }
      box.classList.remove('is-dipping');
      const b = beats[i];
      p.classList.toggle('is-action', !!b.action);
      tw?.destroy();
      busy = false;
      tw = createTypewriter(p, b.text, {
        onChar: audio.playTypewriterTick,
        onDone: () => {
          if (b.action) { busy = true; wait(900, advance); } // held, then the words
        },
      });
      // Their mouth moves on their quoted words only (the [stage directions] don't).
      tw.onSpeech((on) => storyBust?.speak(on));
    }

    function finish() {
      over = true;
      audio.duckMusic(false, 3);
      encounterMusic.duck(false, 3);
      overlay.remove();
      onDone();
    }

    // The next beat, after a dip of silence; after the last, a held look.
    function advance() {
      busy = true;
      box?.classList.add('is-dipping');
      if (beat + 1 < beats.length) {
        const next = beats[beat + 1];
        const breath = beat === 0 ? 1500 : next.action ? 800 : 650;
        wait(breath, () => { beat += 1; show(beat); });
        return;
      }
      wait(1800, () => {
        if (story.length && npc.storyIt && npc.storySo) { over = true; showStoryThoughts(() => { audio.duckMusic(false, 3); encounterMusic.duck(false, 3); overlay.remove(); onDone(); }); }
        else finish();
      });
    }

    overlay.addEventListener('click', () => {
      if (over) return;
      if (busy) { hurry(); return; }
      if (tw && !tw.isDone()) { tw.finish(); return; }
      advance();
    });

    // 1. A breath on the answer, then the pull.
    wait(500, () => {
      overlay.classList.add('is-closing');
      audio.duckMusic(true, 0.8);
      encounterMusic.duck(true, 0.8);
      const pullMs = audio.playConnectionPull(loadout, 2600);
      // 2. The lock: a flash of gold, and their face arrives.
      wait(pullMs, () => {
        overlay.classList.add('is-open', 'is-locking');
        fx.flash('weak', '#ffc94d');
        wait(500, () => {
          overlay.classList.add('is-asking');
          const bust = createNpcPortrait(npc.npc, npc.accentColor, npc.portrait);
          storyBust = bust;
          bust.el.classList.add('dx-connect__bust');
          const name = document.createElement('p');
          name.className = 'dx-connect__name';
          name.textContent = npc.npc;
          overlay.append(bust.el, name);
          if (story.length) run.set({ storiesHeard: [...(run.get().storiesHeard ?? []), npc.npc] });
          // 3. Let the face be there a moment before the first words.
          wait(1500, () => show(0));
        });
      });
    });
  }

  // After their story, with the music still down: IT weighs how true it rings,
  // SO doubts a corner of it without doubting them (manuscript STORYIT/STORYSO).
  // Their usual sting and typing, but not sharpened by the lake: this moment is
  // about them, not about what the player owes.
  function showStoryThoughts(onDone) {
    const loadout = run.get().loadout;
    itPopup = createItPopup(stageEl, {
      text: npc.storyIt, loadout, flashClose: true,
      onClose: () => {
        itPopup?.destroy();
        itPopup = createItPopup(stageEl, {
          text: npc.storySo, loadout, voice: 'so',
          onClose: () => { itPopup?.destroy(); itPopup = null; onDone(); },
        });
      },
    });
  }

  // No connection this time: the same close-up as the number ask, but they
  // push you away, and say what they wish someone had done just now — one
  // feeling-colored word is the hint (manuscript PUSHAWAY, per class). Not a
  // verdict: it's them telling you what would have reached them.
  function showPushAway(onDone) {
    const text = npc.pushAway[run.get().loadout] ?? Object.values(npc.pushAway)[0];
    stageEl.innerHTML = '';
    const overlay = document.createElement('div');
    overlay.className = 'dx-connect is-asking is-pushing';
    stageEl.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('is-closing'));
    const bust = createNpcPortrait(npc.npc, npc.accentColor, npc.portrait);
    bust.el.classList.add('dx-connect__bust');
    overlay.appendChild(bust.el);
    const name = document.createElement('p');
    name.className = 'dx-connect__name';
    name.textContent = npc.npc;
    overlay.appendChild(name);
    const box = document.createElement('div');
    box.className = 'dx-connect__beat';
    const p = document.createElement('p');
    p.className = 'dx-text';
    box.appendChild(p);
    let tw = null;
    audio.playDrift();
    setTimeout(() => {
      overlay.appendChild(box);
      tw = createTypewriter(p, text, { onChar: audio.playTypewriterTick });
    }, 1300);
    overlay.addEventListener('click', () => {
      if (!tw) return;
      if (!tw.isDone()) { tw.finish(); return; }
      tw.destroy();
      overlay.remove();
      onDone();
    });
  }

  // The last beat of an encounter where they came to trust you: the room
  // goes dark, their bust fades in large and centered, one on one — the
  // way it felt walking into their place — and they ask to stay in touch.
  // Tapping through drops their contact into the dock for later encounters.
  function showContactAsk(onDone) {
    const text = npc.contactAsk[run.get().loadout] ?? Object.values(npc.contactAsk)[0];
    stageEl.innerHTML = '';
    const overlay = document.createElement('div');
    overlay.className = 'dx-connect is-asking';
    stageEl.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('is-closing'));
    const bust = createNpcPortrait(npc.npc, npc.accentColor, npc.portrait);
    bust.el.classList.add('dx-connect__bust');
    overlay.appendChild(bust.el);
    const name = document.createElement('p');
    name.className = 'dx-connect__name';
    name.textContent = npc.npc;
    overlay.appendChild(name);
    const box = document.createElement('div');
    box.className = 'dx-connect__beat';
    const p = document.createElement('p');
    p.className = 'dx-text';
    box.appendChild(p);
    let tw = null;
    setTimeout(() => {
      overlay.appendChild(box);
      tw = createTypewriter(p, text, { onChar: audio.playTypewriterTick });
    }, 1300);
    overlay.addEventListener('click', () => {
      if (!tw) return;
      if (!tw.isDone()) { tw.finish(); return; }
      tw.destroy();
      audio.playFeelzPing();
      // Numbers swapped: they send you off in their own voice.
      voices.say(npc.npc, 'farewell', { delayMs: 350 });
      overlay.remove();
      onDone();
    });
  }

  // Every IT/SO popup in an encounter goes through here, so their lines
  // sharpen as the lake worsens (engine/itSharpen.js) — except their
  // co-conspirator lines (opts.cozy), which stay warm all the way down.
  function sayIt(opts) {
    if (kid.on) return createItPopup(stageEl, { ...opts, text: kid.thought(opts.voice ?? 'it') });
    const resolved = resolveItText(opts.text, run.get().loadout);
    const text = opts.cozy ? resolved : sharpen(resolved, opts.voice ?? 'it', run.get().truthDebt);
    return createItPopup(stageEl, { ...opts, text });
  }

  // The prompt as the player sees it: the NPC's read on their class before
  // the first line of the encounter (OPENER), and any per-class line for
  // this node (CLASS), then the authored prompt.
  function promptText() {
    const loadout = run.get().loadout;
    const node = currentNode();
    const parts = [];
    if (beatIndex === 0 && npc.opener?.[loadout]) parts.push(npc.opener[loadout]);
    if (node.byClass?.[loadout]) parts.push(node.byClass[loadout]);
    // {intake}: the intake read saved by the questionnaire, quoted as his
    // own words (therapist_01). Nothing saved (a debug jump) = dropped.
    const read = run.get().intakeRead;
    // Each feeling-colored word in the read carries a cue that lights its slice.
    // A beat after each one, so the player can watch it land.
    const cued = read?.replace(/\{color:(\w+)\}/g, '{cue:lit_$1}{color:$1}').replace(/\{\/color\}/g, '{/color}{pause:550}');
    parts.push(node.prompt.replace('{intake}', cued ? `"${cued}"` : ''));
    return parts.join(' ');
  }

  // Authored variations around the reaction (manuscript IF PICK / IF GIFT).
  function varyReaction(edge) {
    const before = edge.byPick?.[reactionEmotion];
    const after = reactionGift === undefined ? null : edge.byGift?.[reactionGift ?? 'none'];
    // A class's own version of the reaction (manuscript REACT [Guns]:), else the plain one.
    const main = edge.reactByClass?.[run.get().loadout] ?? edge.npcReaction;
    return [before, main, after].filter(Boolean).join(' ');
  }

  function continueAfterReaction() {
    if (stage !== 'reaction' || !pendingEdge) return;
    if (pendingCrack) {
      // Their guard broke: the truth comes out (their STORY), opened by their
      // CRACK line instead of the connection's. Once; a later connection
      // doesn't replay it.
      pendingCrack = false;
      pendingConnect = false;
      showConnection(continueAfterReaction, { crack: true });
      return;
    }
    if (pendingConnect) {
      pendingConnect = false;
      showConnection(continueAfterReaction);
      return;
    }
    if (pendingContradiction) {
      const { node, text } = pendingContradiction;
      pendingContradiction = null;
      const who = node.split('_')[0];
      const name = who.charAt(0).toUpperCase() + who.slice(1);
      const lines = [
        `Funny. You told ${name} "${text}"`,
        `Word travels. ${name} heard "${text}"`,
        `That's not what you told ${name}. You said "${text}"`,
      ];
      itPopup = sayIt({
        text: lines[Math.floor(Math.random() * lines.length)],
        voice: 'it',
        onClose: () => { itPopup?.destroy(); itPopup = null; continueAfterReaction(); },
      });
      return;
    }
    if (pendingPressure) {
      const kind = pendingPressure;
      pendingPressure = null;
      run.set({ pressureSaid: { ...(run.get().pressureSaid ?? {}), [kind]: true } });
      if (kind === 'fast') fastStreak = 0;
      else skimStreak = 0;
      showItThenSo(pressureLine(`${kind}It`), pressureLine(`${kind}So`), continueAfterReaction);
      return;
    }
    const edge = pendingEdge;
    pendingEdge = null;
    stage = 'prompt';
    advance(edge);
  }

  function advance(edge) {
    const bloom = checkBloomTriggers(run.get());
    run.set(bloom.patch);

    // A newly-crossed threshold interrupts right here, over whatever's
    // already on screen (the reaction the player just read) — "the player
    // doesn't choose this, IT just shows up" (docs/IT_DESIGN.md). If more
    // than one threshold was crossed in a single swipe (a big lie landing
    // on a debt that was already close), only the highest gets a line —
    // one intrusion, not a stack of them.
    if (bloom.newlyFired.length > 0) {
      bloomedThisEncounter = true;
      // One voice at a time: the cheer waits for the next lie.
      if (pendingCozy) {
        pendingCozy = null;
        cozyThisEncounter = false;
        run.set({ cozySaid: Math.max(0, (run.get().cozySaid ?? 0) - 1) });
      }
      showBloomIt(Math.max(...bloom.newlyFired), () => proceed(edge));
      return;
    }
    proceed(edge);
  }

  // SO answers both of this scene's own IT moments — the pattern-reading
  // ones (a bloom, or an end-of-encounter finding), not IT generally.
  // The generic authored `it` beat in cutsceneScene.js and the ending's
  // closing line (endingScene.js — "IT gets the actual last word of the
  // chapter," deliberately) stay single-voice on purpose; see
  // docs/IT_DESIGN.md's "SO — the doubt rebuttal" for why the two are
  // scoped differently. `flashClose: true` on IT's own popup signals
  // "there's another one coming," same convention a multi-beat IT sequence
  // already used before SO existed. `onClose` only fires once SO's own
  // popup is dismissed, so callers don't need to know a second popup is
  // involved at all.
  function showItThenSo(itText, soText, onClose, { cozy = false } = {}) {
    const debt = run.get().truthDebt;
    itPopup = sayIt({
      text: fillReadings(itText, debt),
      loadout: run.get().loadout,
      flashClose: true,
      cozy,
      onClose: () => {
        itPopup?.destroy();
        itPopup = sayIt({
          text: fillReadings(soText, debt),
          loadout: run.get().loadout,
          flashClose: false, // last one in the sequence
          voice: 'so',
          cozy,
          onClose: () => {
            itPopup?.destroy();
            itPopup = null;
            onClose();
          },
        });
      },
    });
  }

  function showBloomIt(threshold, onClose) {
    showItThenSo(BLOOM_IT_TEXT[threshold], SO_BLOOM_TEXT[threshold], onClose);
  }

  // An answer can carry its own IT/SO reaction (manuscript IT:/SO: under a
  // swipe), shown after the NPC's reaction and before anything else moves.
  function proceed(edge) {
    const cozy = pendingCozy;
    pendingCozy = null;
    if (cozy && !edge.itText && !edge.soText) {
      showItThenSo(cozy[0], cozy[1], () => proceedAfterIt(edge), { cozy: true });
    } else if (edge.itText && edge.soText) {
      showItThenSo(edge.itText, edge.soText, () => proceedAfterIt(edge));
    } else if (edge.itText || edge.soText) {
      itPopup = sayIt({
        text: fillReadings(edge.itText ?? edge.soText, run.get().truthDebt),
        loadout: run.get().loadout,
        voice: edge.itText ? 'it' : 'so',
        onClose: () => {
          itPopup?.destroy();
          itPopup = null;
          proceedAfterIt(edge);
        },
      });
    } else {
      proceedAfterIt(edge);
    }
  }

  function proceedAfterIt(edge) {
    if (edge.nextNodeId) {
      currentNodeId = resolveGatedNode(edge.nextNodeId, npc, run.get());
      enterNode();
      return;
    }

    const afterAsk = () => {
      if (shouldUnlockTrust(run.get())) showTrustUnlock(() => finishEncounter());
      else finishEncounter();
    };
    // How you left this person: the next contact you call will know (engine/contacts.js afterLast).
    if (npc.contactAsk && isTrusted(run.get().bonds?.[npc.npc])) {
      run.set({ lastParting: { npc: npc.npc, outcome: 'connected' } });
      showContactAsk(afterAsk);
    } else if (npc.pushAway) {
      run.set({ lastParting: { npc: npc.npc, outcome: 'pushed' } });
      showPushAway(afterAsk);
    }
    else afterAsk();
  }

  // Two people trust you: the Trust feeling lights up on the wheel for the
  // rest of the run. Said in FEELZ's flat voice, like the homework ping.
  // It waits on the run (the encounter is ending) and makes its entrance on
  // the next encounter's wheel: a piece from each of the two who let you in.
  function showTrustUnlock(onDone) {
    const state = run.get();
    const from = Object.keys(state.bonds ?? {}).filter((k) => isTrusted(state.bonds[k]));
    run.set({ unlocked: [...(state.unlocked ?? []), 'Trust'], pendingFresh: [...waitingFeelings(state), { emotion: 'Trust', from }] });
    onDone();
  }

  function finishEncounter() {
    // An authored outro (the Therapist's homework + IT/SO sign-off) *is*
    // this encounter's closing IT moment, so it replaces the emotion-lean
    // read below rather than stacking a second IT/SO pair on top of it.
    if (npc.outro?.length) {
      startOutro();
      return;
    }

    showFindingIfAny(() => showRest(onComplete));
  }

  // The walk out: a short beat showing what the battery got back
  // (engine/cardEngine.js restAfter) — more if they let you in. Big pixel
  // battery, the new cells charging in one by one, tap to go on.
  function showRest(onDone) {
    const before = run.get().stability ?? 5;
    const connected = isTrusted(run.get().bonds?.[npc.npc]);
    run.set(restAfter(run.get(), { connected }));
    const after = run.get().stability ?? 5;
    const gained = after - before;
    const overlay = document.createElement('div');
    overlay.className = 'dx-rest';
    const title = connected ? 'THEY LET YOU IN' : gained > 0 ? 'YOU WALK IT OFF' : 'STILL CHARGED';
    const line = connected
      ? 'Being let in charges you up.'
      : gained > 0 ? 'You catch your breath on the way.' : 'Nothing to recover. You keep walking.';
    const cells = Array.from({ length: 10 }, (_, i) => {
      const cls = i < before ? 'is-on' : i < after ? 'is-gain' : '';
      const delay = i >= before && i < after ? ` style="animation-delay:${0.5 + (i - before) * 0.28}s"` : '';
      return `<span class="dx-rest__cell ${cls}"${delay}></span>`;
    }).join('');
    overlay.innerHTML = `
      <p class="dx-rest__title">${title}</p>
      <div class="dx-rest__battery${after <= 2 ? ' is-low' : ''}"><div class="dx-rest__cells">${cells}</div><span class="dx-rest__nub"></span></div>
      <p class="dx-rest__gain">${gained > 0 ? `+${gained} battery` : 'battery holding'}</p>
      <p class="dx-text dx-rest__line">${line}</p>
      <p class="dx-text dx-tap-hint">(tap to continue)</p>`;
    stageEl.appendChild(overlay);
    for (let i = 0; i < gained; i++) later(() => audio.playMeterChange([{ meter: 'stability', up: true }]), 500 + i * 280);
    const shownAt = performance.now();
    overlay.addEventListener('click', () => {
      if (performance.now() - shownAt < 600) return; // the tap that got here doesn't count
      overlay.remove();
      onDone();
    });
  }

  // End of encounter: IT and SO speak only if they've noticed something
  // new (engine/itFindings.js) — at most once per encounter, and not at all
  // if a bloom already interrupted it. Both records update either way, so
  // the next encounter is compared against where the player is now.
  function showFindingIfAny(onDone) {
    const state = run.get();

    const side = encounterSide(encounterSwipes);
    const flipped = side && state.itLastSide && side !== state.itLastSide;
    if (side) run.set({ itLastSide: side });

    // Below 2 picks there's no lean yet — a single data point is a coin flip.
    const counts = state.emotionCounts;
    const totalPicks = Object.values(counts).reduce((a, b) => a + b, 0);
    const dominant = totalPicks >= 2 ? getDominantEmotion(counts) : undefined;
    const leanShifted = dominant !== undefined && dominant !== state.itLastLean;
    if (dominant !== undefined) run.set({ itLastLean: dominant });

    if (bloomedThisEncounter) {
      onDone();
    } else if (flipped) {
      showItThenSo(FLIP_TEXT[side].it, FLIP_TEXT[side].so, onDone);
    } else if (leanShifted) {
      showEmotionLeanIt(dominant, onDone);
    } else {
      onDone();
    }
  }

  // npc.outro: beats after the last node, each optionally gated on the
  // player's class and/or how a given node was answered. LINE/HANGUP draw
  // in the reaction slot, tap to continue; IT/SO pop up over whatever's on
  // screen, same popup the rest of the game uses.
  // The parting watch-out (manuscript WATCH): the lake if it moved, else the
  // weakest meter if it's low, else a word about everything holding.
  function watchFor(state) {
    if ((state.truthDebt ?? 0) >= 3) return 'lake';
    const [worst, value] = ['stability', 'trust', 'lucidity', 'integrity']
      .map((k) => [k, state[k] ?? 5])
      .sort((a, b) => a[1] - b[1])[0];
    return value <= 4 ? worst : 'steady';
  }

  function outroBeatApplies(beat) {
    const state = run.get();
    if (beat.watch && beat.watch !== watchFor(state)) return false;
    if (beat.when?.class && beat.when.class !== state.loadout) return false;
    if (beat.when?.noClass && ['Guns', 'Bible', 'Crystals'].includes(state.loadout)) return false;
    const choice = beat.when?.choice;
    if (choice && state.choices?.[choice.node] !== choice.side) return false;
    return true;
  }

  function startOutro() {
    // TRYNEAR / TRYFAR aren't beats: they're his comments during the exercise.
    trialComments = {
      near: npc.outro.find((b) => b.kind === 'trynear' && outroBeatApplies(b))?.text ?? null,
      far: npc.outro.find((b) => b.kind === 'tryfar' && outroBeatApplies(b))?.text ?? null,
    };
    outroQueue = npc.outro.filter((b) => b.kind !== 'trynear' && b.kind !== 'tryfar' && outroBeatApplies(b));
    nextOutroBeat();
  }

  function nextOutroBeat() {
    let beat = outroQueue.shift();
    if (!beat) {
      onComplete();
      return;
    }
    if (beat.kind === 'tryfeel') {
      // {feel:X} names the feeling he's in (never shown); his line wears its
      // color. {want:miss} asks for any feeling but his (to see
      // what apart looks like); otherwise his is the one to find.
      const tag = (k) => beat.text.match(new RegExp(`\\{${k}:(\\w+)\\}`))?.[1] ?? null;
      trial = { target: tag('feel'), want: tag('want') ?? 'match', matched: false, drawn: false, pickedAt: 0 };
      beat = { ...beat, text: beat.text.replace(/\{(feel|want):\w+\}/g, '') }; // a copy: the script stays intact for a replay
      activeEmotion = null;
      easeMoodTo(trial.target);
    }
    if (beat.kind === 'it' || beat.kind === 'so') {
      const next = outroQueue[0];
      itPopup = sayIt({
        text: beat.text,
        loadout: run.get().loadout,
        voice: beat.kind,
        flashClose: next?.kind === 'it' || next?.kind === 'so',
        onClose: () => {
          itPopup?.destroy();
          itPopup = null;
          nextOutroBeat();
        },
      });
      return;
    }
    if (beat.kind === 'notify') {
      stageEl.innerHTML = '';
      itPopup = createFeelzNotification(stageEl, {
        text: beat.text,
        onClose: () => {
          itPopup?.destroy();
          itPopup = null;
          nextOutroBeat();
        },
      });
      return;
    }
    if (beat.kind === 'hangup' && !hungUp) {
      hungUp = true;
      // Mid-sentence, the way his calls end: "Take ca—", click, dead line.
      const byeMs = voices.say(npc.npc, 'bye', { phone: true, cut: 0.55 });
      setTimeout(() => audio.playHangup(), byeMs + 40);
      // The call is over — the Therapist's underscore goes with it, so the
      // hang-up (and IT after it) lands in the lake's silence.
      audio.stopLeitmotif();
    }
    outroBeat = beat;
    stage = 'outro';
    choosing = false;
    render();
  }

  function showEmotionLeanIt(dominant, onClose) {
    const loadout = run.get().loadout;
    showItThenSo(emotionLeanText(loadout, dominant), soEmotionLeanText(loadout, dominant), onClose);
  }

  // The NPC's leitmotif is this character's continuous underscore for the
  // whole encounter — started once here, not in enterNode(), so it doesn't
  // restart on every node. Must run before the first enterNode() below,
  // which strikes a chord built on this NPC's tonic and needs to know who's
  // playing. See STAT_MATH.md "Per-NPC leitmotif".
  // Time spent paused (a phone held sideways) isn't time spent hesitating.
  const offPause = onPauseChange((paused, forMs) => {
    if (!paused && cardShownAt !== null) cardShownAt += forMs;
  });
  audio.preloadTypewriterTick();
  function begin() {
    mindDive = null;
    // A baked arrangement carries the battle if the NPC has one; otherwise the leitmotif.
    if (encounterMusic.engage(npc.npc)) audio.beginEncounter(npc.npc, encounterMusic.tonic());
    else audio.startLeitmotif(npc.npc);
    enterNode();
  }
  // The first time you face them this run, the camera goes in through their
  // forehead and cuts to the battle (ui/mindDive.js); the confrontation's music
  // carries under it. Not the Therapist: he's a voice on the phone.
  let mindDive = null;
  const met = run.get().mindsEntered ?? [];
  if (npc.reveal || met.includes(npc.npc) || loadSettings().reduceEffects) begin();
  else {
    run.set({ mindsEntered: [...met, npc.npc] });
    mindDive = createMindDive(stageEl, npc, { onDone: () => { avatarArrives = true; begin(); }, bust: scene.bust });
  }

  return function unmount() {
    mindDive?.destroy();
    livePortrait?.destroy();
    unmounted = true;
    opfx?.destroy();
    offPause();
    typewriter?.destroy();
    pickTypewriter?.destroy();
    spotlight?.destroy();
    itPopup?.destroy();
    oscilloscope?.destroy();
    dartboard?.destroy();
    // Also cuts any chord, FEELZ drone, or hover tone still sounding — a
    // strike/drone outlasts a scene exit, so without this the encounter's
    // audio bleeds into the next scene.
    audio.stopLeitmotif();
    audio.stopPulse();
    audio.duckMusic(false, 0.05);
    audio.setHaze(0, 1.5);
    encounterMusic.end();
    clearStall();
    statusBar?.destroy();
    stageEl.classList.remove('is-frozen');
    stageEl.innerHTML = '';
  };
}
