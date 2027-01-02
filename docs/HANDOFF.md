# Handoff / Project Status

Last updated: 2026-10-03. Read this first if you're picking this project
up cold — it's the "why," not the "what" (the code and the other docs in
this folder cover the what).

Other docs, roughly in reading order: `ARCHITECTURE.md` (shell/chapter
split, boot sequence), `SCENE_TYPES.md` (how to add a scene),
`ASSET_GUIDELINES.md` (preparing art and audio), `SCRIPT_FORMAT.md` +
`CONTENT_SCHEMA.md` (writing dialog), `STAT_MATH.md` (the numbers),
`ATTIC.md` (removed code, kept for reference).

Two collaborator packs live outside `docs/`, written for people who don't
touch code: `writer-handoff/` (every line of writing, on one page they can edit;
`docs/SCRIPT_PAGE.md` has how it comes back) and `sound-handoff/`
(music, MIDI leitmotifs, audio assets). Send those rather than this file.


**Chapter 2, first slice (2026-12-30):** Flamingo Express opens at `#/chapter/flamingo-express`; players reach it from its card, marked BETA. See `docs/ROAM.md`.

## What Dream Xtreme is

An episodic interactive zine hosted as a static site on GitHub Pages.
Each chapter is a self-contained short story/game played with a swipe,
tap, or click — same interaction model on mouse and touch. Native JS, no
UI framework, Vite for dev/build only.

## What's actually playable right now

Boot plays the inkflo Graphics intro (loading phase -> logo, skippable),
then lands on the title screen for new players or chapter select for
returning ones.

Shell chrome around it: title screen, chapter select, About/Contact. ENTER
on the title goes straight into the story the first time and to chapter
select after that; a returning player picking a chapter is asked SKIP
STORY / FROM THE START (`askReady()` in `main.js`). SKIP STORY bypasses
the three story cutscenes and drops you at FEELZ -> intake quiz ->
Therapist call. The Therapist call is never skipped, because it's the
tutorial.

One chapter: **Truth Debt: Lake Ulysses**, in scene order: Opening quote
(cutscene) -> Bob Baiter (cutscene, the councilman's lake-reopening pitch)
-> Prologue (typewriter-drawn narrative cutscene; ends on "Your phone
buzzes against the gravel") -> **FEELZ launch** (cutscene: the phone's
therapy app opens and runs a real-app-style check-in — two "over the
last 2 weeks, how often…" questions with the standard four frequency
answers, modeled on the PHQ-2, then "matching you with care" — the
game's whole UI *is* the FEELZ app from here on. The boot beat plays a
placeholder synth chime (`audio.playFeelzBoot`) over a glowing silhouette
of the FEELZ wheel, filled with a moving rainbow wave
(`ui/feelzSilhouette.js`). The check-in answers are saved to
`run.checkIn` and read back on the ending screen, set flat against what
FEELZ recorded: lies told, to how many people, and the final lake
reading. Self-report versus data, with no comment on the gap)
-> **Questionnaire** (the app's intake: three swipe questions
whose answers *implicitly* set your class — Guns / Bible / Crystals —
followed by the Therapist's cryptic diagnosis; the class name is never
shown) -> Therapist (location 1 — the tutorial, see "The Therapist
tutorial" below) -> Deborah -> Rwanda -> Samun -> Rick -> **Reckoning, as a baptism**
(Pastor Gabriel runs an altar call at the lake: confess or double down on
your lies, IT and SO walk you into the water as his hellhound gatekeepers,
and he holds you under at the lake's final level — see "Pastor Gabriel"
below) -> one of four endings (Clean Cut / Functional
Mask / Collapse / Living Lie) based on final Truth Debt.

Each of the four NPCs is now a three-beat unit — **explore -> confront ->
encounter**: a mini-game walk to their door, a confrontation where you see
them and pick how to open, then the dialog itself. The confrontation choice
isn't decoration: it selects which node the NPC opens on, so the same
character starts guarded, warm, or already cornered depending on how you
came at them. All of it is placeholder art and placeholder prose right now
(see "Known gaps"), but the shape is real and playable end to end.

### Pastor Gabriel (the Reckoning)

The chapter's judgment. He's the local evangelical pastor, and he embodies
the game's contradictions: grace and a ledger, welcome and surveillance,
new life by drowning. He calls himself **Gabriel** ("God gave me my chosen
name"). The town still calls him **Sam**. His mother named him **Samael**,
the Angel of Death and accuser in Jewish tradition, and that name comes
out at the baptism, when his nameplate switches to SAMAEL. Deborah's
"You're not the church" sets him up.

His lines (`content/pastor.json`, picked by `engine/pastor.js`) climb
from warm toward the contradictions. They're chosen from the player's own
data: the lake's live status, the FEELZ check-in answers (he knows them,
and "You never told him that"), and how many lies were told. Confessing is
never quite enough ("…Is that all of it?"). That's scrupulosity, religious
OCD in which confession becomes a compulsion, and it's where IT and SO's
doubt ends up. Confessing clears some of the water live on his screen (about half of
what the lie added, never below a third of the starting lake), while doubling
down fouls it a little (+1, or +2 for big lies). Even players with nothing to confess still go
under: "Even the clean ones go under."

### The Therapist tutorial

Rebuilt 2026-09-24 after playtest feedback: the tester liked the wheel
and swiping but didn't know what the colors, the meters, Truth Debt or
the goal were, and found the IT popup's X-only dismiss clunky. The fix
is guided discovery (the CBT technique: the therapist asks questions so
the client finds the answer, instead of telling them). He never explains
a mechanic. Each question makes the player use one new thing for the
first time:

1. *"How are you walking in today? Just point."* → the player picks a
   feeling → the card wiggles (`swipeCard.nudge()`) → he describes the
   symbol in an image (`PICK` lines). **Feelings are symbols only, never
   named**, in the UI or by him. After this node the four meters fade in
   ("four little lines").
2. *"What happened in the dream?"* → after it, the lake gauge fades in (or earlier: lie on
   the check-in and he points at it mid-reaction, after the bars, via {mark:lake}), and he hints at what it
   counts.
3. Outro: homework by class (surreal, not literal), a closing line by
   dream answer, HANGUP (screen dims, his music stops), then IT → SO,
   also by dream answer.

Each piece is **spotlit** as it's introduced: a black vignette mask
(`ui/spotlight.js`, a blurred SVG mask with holes) dims everything except
the thing he's talking about plus his line about it. The order is wheel,
then card, then meters, then debt. It's visual only
(`pointer-events: none`), so it never blocks input.

**Who he is:** an LCSW (licensed clinical social worker) at a community
clinic: a 40+ caseload, back-to-back telehealth, typing notes while you
talk. He's also somehow a guru who speaks in small aphorisms ("Weather,
not a verdict"), then gets pulled back by his actual day ("then I have to
take my two o'clock"). The wisdom is real, and so is the caseload. The
voice notes are at the top of `manuscript/therapist.txt`.

Engine pieces, all generic and opt-in per NPC: `PICK`/`REVEAL`/`SPOTLIGHT`/`=== OUTRO`
manuscript lines (`SCRIPT_FORMAT.md`), `run.choices` (nodeId → truth/lie),
IT popups dismiss on any tap, and touch-and-hold on a wheel wedge to hear
its tone without picking it (`feelzDartboard.js`'s `HOLD_MS`).

Prologue / Questionnaire / Therapist are deliberately one continuous
unit — **the chapter's opening call**, and the intended routine opener for
future chapters too: you're on site, the Therapist buzzes in, he evaluates
you. The order is load-bearing and the existing writing already assumed it.
Prologue's final beat is the phone buzzing; the Therapist dialog's opening
line is "The screen lights up... cuts through the ringing in your ears,"
which answers both that buzz and Prologue's earlier "Ears ringing" beat.
Questionnaire originally ran *before* Prologue, which fired the Therapist's
diagnosis before the story had established why he'd be talking to you —
swapping the two fixed a pre-existing content/order mismatch rather than
imposing a new one. Don't reorder these three without re-reading the copy.
`localStorage` persists endings seen and chapters completed; the latter
also decides where the intro drops you.

This is the *reduced demo scope* from the original design docs, not the
full vision — see "What was deliberately cut" below.

## Key decisions and why

- **Vanilla JS + Vite, not React/Zustand/Framer Motion/PixiJS/Howler.**
  The original build spec (`DX_DEMO_BUILD_SPEC.md`, kept on the design
  Desktop, not in this repo) called for that stack. Given the 1-bit art
  style and a swipe-card mechanic that's just pointer-drag physics, none
  of those five dependencies were pulling their weight. Swiping uses
  Pointer Events (`shell/input.js`) — one code path for mouse, touch, and
  pen. This also matches the original "native JS" goal directly.
- **Shell + chapter-module architecture.** `src/main.js` owns navigation,
  save data, and the persistent chrome (menu/about); a chapter only needs
  to implement `mount(stageEl, {exit}) -> unmount`. See `ARCHITECTURE.md`.
  This means adding a second chapter later is additive (one new folder +
  one registry entry), not a rewrite.
- **Scene sequencer inside the chapter (added after the initial build).**
  The first cut of `lake-ulysses` hardcoded "NPC -> NPC -> NPC ->
  reckoning -> ending" directly in the chapter's `index.js`. That got
  generalized into `engine/sceneSequencer.js` + `src/scenes/` (dialog /
  reckoning / ending as scene *types*) specifically so cutscenes and
  mini-games had a well-defined slot to drop into later without another
  rewrite. That paid off: `cutscene` and `questionnaire` have since slotted
  in with no sequencer changes, and `minigame` (`scenes/minigameScene.js`)
  followed — see `SCENE_TYPES.md` for the contract and the can't-lose design
  philosophy behind it. The pre-battle confrontations are the clearest
  vindication of the split: they needed no new scene type at all, just one
  extra field on the cutscene type that was already there.
- **Vite version pinned to latest (^8), not what the original spec
  implied.** Started on 5.x, found a moderate dev-server vulnerability in
  its bundled esbuild, bumped to 8.x, zero vulnerabilities. No reason to
  run an old pin on a brand-new project.
- **Dialog content has a manuscript layer now, ahead of a second writer
  joining.** `src/chapters/<id>/manuscript/*.txt` is a plain-text format
  (no JSON, no braces) that `scripts/build-content.mjs` compiles into
  `content/*.json`. The generated JSON is still committed to the repo
  (not gitignored) so the game works even if someone forgets to run the
  build step — treat the JSON as derived output, the manuscript as the
  real source. Verified lossless against the hand-written JSON it
  replaced (byte-identical data, only whitespace/array-formatting
  differs) before switching over. Full format in `SCRIPT_FORMAT.md`.
  Endings and any future cutscene/mini-game content aren't part of this
  pipeline yet — see that doc's last section for the boundary.
- **FEELZ is now a dartboard, not 3 buttons.** `ui/feelzDartboard.js` is
  an 8-segment SVG annulus (Plutchik wheel order, Joy centered at top,
  clockwise). The player's class loads 3 of the 8 segments — those are
  colored and interactive; the other 5 are faint outlines, locked for
  the run. Segment labels are abstract symbols (★ ◉ ▲ etc.), not emotion
  names. Tap or drag a segment onto the swipe card both select it and
  color the card border — tap used to skip the color change ("keeps drag
  meaningful"), but a tap that visibly did nothing read as broken rather
  than restrained, so both now give the same feedback. Both paths call
  the same `onSelect(emotion, source)`.
  The class definition, all 8 emotions, their symbols, colors, and what
  each amplifies lives in `engine/loadout.js`; `cardEngine.js` reads from
  there. Note for future testing: synthetic `.click()` calls don't trigger
  selection — real `pointerdown/pointerup` events are required.
- **Class loadout system, assigned by questionnaire not by menu.** Three
  classes (Guns / Bible / Crystals) each carry 3 emotions from the Plutchik
  8. Class was originally an explicit pick on a pre-prologue screen; it's
  now inferred from three swipe answers in `scenes/questionnaireScene.js`,
  which then delivers a Therapist "diagnosis" with individual words tinted
  in the class palette. The player is never told the class name — they just
  notice different emotions available on the dartboard. Stored as
  `run.loadout`, determines which segments are active for the entire run.
  Replay variety: same content, different amplification map.
  (`scenes/loadoutScene.js` is the old explicit-pick screen and is now dead
  code — nothing imports it.)
  Guns = Anger/Fear/Anticipation (same as the old 3-button default, so
  the existing authored FEELZ effects and amplifications are unchanged).
  Bible = Trust/Disgust/Anticipation. Crystals = Joy/Sadness/Surprise.
  Amplification table (×1.5, lucidity deliberately never amplified):
  Anger→stability, Fear→integrity, Anticipation→trust, Trust→trust,
  Disgust→integrity, Joy→stability, Sadness→integrity, Surprise→trust.

- **Every audio start/stop pair is generation-guarded, and a new one must
  be too.** `startAmbient`/`startLeitmotif`/`startTitleMusic` are
  fire-and-forget async: they `await loadAudio()` and only then create and
  start the source. A scene that unmounts while its track is still loading
  used to find nothing to stop — and the track would then start *after* the
  stop, loop forever, and have no handle left to kill it. That was the
  "Heavens Waiting Room never cuts out" bug, and the same shape let title
  music bleed over the opening cutscene. Each stop now bumps a generation
  counter and each start re-checks it after its await. It only reproduces on
  a cold cache, so it hides in dev and shows up on a real first visit —
  if you add a new looping track, copy the guard.

- **The boot logo has three independent escape hatches.** Browsers refuse
  video autoplay in at least three different ways (a rejected `play()`, a
  silent refusal that leaves it paused on frame 0, and a start that stalls
  before `'ended'`), and the logo phase advances on `'ended'`. Handling only
  the rejection left the player parked on a frozen logo with a tap as the
  only way out — and no reason to know that. `startLogo()` in `main.js`
  now covers all three. Don't collapse them back into one.

- **The canvas scales to the viewport; scene art must be relative.** The
  390×844 canvas is a design reference, not a fixed size. `.dx-canvas` takes
  `max-width: min(390px, 100dvh * 390/844)`, so it fills whatever the device
  gives it and letterboxes nothing — `dvh` rather than `vh` because mobile
  browser chrome shows and hides. The consequence for content: **anything
  positioned in raw pixels will break at real phone sizes.** Bob Baiter was
  cut off exactly this way (`bottom: 130px; height: 600px` on a canvas that
  had scaled below 844px tall). Cutscene sprites are now bottom-anchored
  with a percentage height. Use percentages or viewport-relative units for
  scene art.

- **Persistent HUD layer (`shell/hud.js`), added because scenes wipe their
  own container on every render.** `main.js`'s `.dx-canvas` used to be the
  same element every scene rendered into and wiped via `innerHTML = ''` —
  fine for full-screen content, but nowhere for chrome that should survive
  a scene's own re-renders. `.dx-canvas` now holds a `.dx-stage` child (what
  scenes actually render into and wipe) plus the HUD, mounted once as a
  sibling. Two buttons: a settings gear (volume/mute, Restart Chapter,
  Chapter Select — the latter two confirm first, since there's no
  mid-chapter save; `save.js` only ever records *completed* chapters) and a
  fast-forward icon. Fast-forward is deliberately the same exit a scene
  would use on its own — `sceneSequencer.js`'s `skip()` just calls the same
  `handleComplete()` a normal finish would, early. Only `cutscene` and
  `minigame` scenes are skippable (`SKIPPABLE_TYPES`) — `dialog`,
  `questionnaire`, `reckoning`, and `ending` have a real choice or a real
  ending in them, so skip is hidden rather than skipping content that
  matters. One known side effect: fast-forwarding a confrontation cutscene
  bypasses that cutscene's opener choice, so the dialog scene that follows
  starts on its default node instead of the one the choice would have
  picked — acceptable given how rarely that'll get used, but worth knowing.
- **Questionnaire diagnosis now has two variants per class, not one.**
  `scenes/questionnaireScene.js`'s `tallyClass()` used to only return the
  winning class; the exact same diagnosis text played every time a player
  landed on that class, regardless of how they actually answered. Each
  class is offered as an option on only 2 of the 3 questions (see
  `QUESTION_SLOTS`), so a true 3-of-3 unanimous result is mathematically
  unreachable — enumerated all 8 answer combinations to confirm before
  writing variants, so nothing shipped as dead content. The two real
  outcomes are a clean 2-of-3 (`majority` — the original text) and a
  genuine three-way tie resolved by first instinct (`split` — a new line
  that reads the tie back to the player instead of pretending it was
  clean). `DIAGNOSES[cls]` is keyed by variant accordingly.
- **Questionnaire questions now come from a pool, not 3 fixed prompts.**
  `QUESTION_SLOTS` holds 3 questions per class-pair (Crystals/Guns,
  Crystals/Bible, Bible/Guns — the same pairing structure the diagnosis
  math above depends on); `pickQuestions()` draws one at random per slot
  each run, so replays don't open with an identical questionnaire. The
  class-scoring math is unaffected either way — every question in a slot
  scores the exact same pair, only the wording differs.
- **The player's own SAY: line now has an emotion-driven tail
  (`engine/sayTone.js`).** Previously identical no matter which FEELZ
  emotion was active when you swiped. `composeSay()` appends one of 16
  short codas (8 emotions × truth/lie) to whatever the manuscript already
  authored — same trick as the per-NPC REACT codas (`engine/reactions.js`),
  just universal instead of per-NPC, since it's the player's tone, not an
  NPC's personality. Wired into `dialogScene.js`'s `stage === 'say'`
  render, so it covers Deborah/Rwanda/Samun/Rick/Therapist for free — all
  five run the same code path. No manuscript changes needed; `SAY:` stays
  one line same as always.
- **Swipe-card hints moved out of the card, into their own row above
  it.** `ui/swipeCard.js` used to overlay the TRUTH/LIE-style hint labels
  in the card's corners; once the questionnaire's question pool (above)
  introduced longer labels, corner-overlaid text crowded the centered
  prompt and orphaned arrow glyphs onto their own wrapped line. `el`
  returned by `createSwipeCard` is now a `.dx-swipe-card-wrap` containing a
  static `.dx-swipe-card__hints` row (doesn't move with the card) above the
  actual draggable `.dx-swipe-card`. Every caller only ever used the
  returned methods (`setSelectedColor` etc.), not the DOM shape directly,
  so this needed no changes in `dialogScene.js`, `questionnaireScene.js`,
  or `feelzDartboard.js`'s drop-target hit test.

## Stats — what's wired up and what isn't

Four meters (Integrity, Trust, Stability, Lucidity, 0–10) plus Truth Debt
(0–10, separate). Full semantics are in `CONTENT_SCHEMA.md`; the math
layered on top (Emotional Lean, the ending epilogue, meter-gated
branching) is in `STAT_MATH.md`. Truth Debt is still the only stat
driving the big structural stuff (picks the ending tier; since
2026-10-04 it no longer forces the Reckoning at 10). Its bloom thresholds at 3/6/8/10 (`debtEngine.js`'s
`checkBloomTriggers()`) now interrupt dialog scenes with an IT popup —
one placeholder line per class per threshold (`engine/itBlooms.js`),
overlaid on top of whatever's already on screen rather than replacing it,
since "the player doesn't choose this, IT just shows up" is the whole
point (`IT_DESIGN.md`). At 10 the popup still shows before the existing
force-to-Reckoning jump runs. The lake now shows Truth Debt:
`ui/lakeGauge.js` replaced the "DEBT N" box with a horizontal
water-quality chart. It's modeled on a real TDS (total dissolved solids)
chart: clean blue (20 ppm, IDEAL) through swamp green (520 ppm, OVER
LIMIT). A tamagotchi fish tank sits in its corner, going from three
thriving fish to one belly-up. It's deliberately indifferent: a sensor
readout with no sympathy words. Its five statuses line up exactly with
the ending tiers and bloom thresholds (`engine/lake.js`), and the ending
screen shows the final reading, full size, as the payoff. The lake is
audible too: `audio.playLakeSplash(debt)` is a square-wave water splash
whose pitch and brightness drop as the water turns. It plays at each
reaction once the gauge is on screen, and once at the ending. The four meters
feed two things:
the ending epilogue line (names whichever meter moved furthest from
baseline), and **actual content gating**: a node can carry an opt-in
`gate` that redirects to a different node if a stat condition is met
(`resolveGatedNode()` in `cardEngine.js`, authored via a manuscript
`GATE:` line). Only Rick uses it so far (gated on trust, at his opening
node). Extending this to more NPCs/stats is just more content authored
the same way — no further engine work needed.

Emotional Lean now covers all 8 Plutchik emotions (not just the original
3) — `cardEngine.js` reads the amplification table from `loadout.js`.
Existing authored content only references Anger/Fear/Anticipation effects,
so nothing breaks; Bible and Crystals players just get different stats
amplified.

## What was deliberately cut from the original design docs

The design Desktop has six source docs. Two (`DreamXtreme Game
Concept.pdf`, `DreamXtreme Game Design Document v2.pdf`) and two large
`.md` files describe an earlier, much larger concept ("Medical
Underground" — 9 social classes, phone-battery health system, Frogger
traffic navigation, a dozen mini-games) that was explicitly shelved in
favor of something smaller and shippable. `DX Bible.md` and
`DX_DEMO_BUILD_SPEC.md` are the source of what's actually built. The demo
spec originally scoped the build down to 3 NPCs and 2–3 endings; Rick
(the biker bar, 4th NPC location) and the **Collapse** ending have since
been added, so the chapter now matches `DX Bible.md`'s full 4-NPC,
4-ending set.

## Asset inventory

**Site** (repo root `public/`, referenced from `index.html`):
- `favicon.png` (32×32) / `apple-touch-icon.png` (180×180) — Bob Baiter's
  face over the "dXe" wordmark, both downsized from a 1200×1200 source
  PNG. First real favicon; the site had none before.

**Sprites** (all in `public/assets/lake-ulysses/sprites/`):
- `spr_lake_bg_001/` — 46-frame animated lake background, 390×844px WebP,
  ~5.1MB total. Used in `bob_baiter` scene. This is dense halftone/dither
  art (1-bit-style black/white dot pattern), not flat-color pixel art —
  **full native resolution on purpose**. A half-res + `image-rendering:
  pixelated` pass was tried first and reverted: shrinking the dither and
  upscaling it back in the browser caused moire (the dot spacing doesn't
  divide evenly into the upscale factor), which read as blurry regardless
  of resize kernel. At native res, lossy quality tuning alone barely
  shrinks it (dither noise doesn't compress well — no smooth gradient to
  exploit), so this sequence is close to its original size; the fix here
  is about correctness, not file size. See
  `scripts/compress-cutscene-frames.mjs`.
- `spr_bb/` — 10-frame bob_baiter character sprite, 600×600px WebP (same
  native-res reasoning), ~720KB total. Was ~1MB — the transparency was
  stored as a **lossless** alpha channel, the single biggest cost per
  frame; lossy alpha (`alphaQuality: 60`) still saves real space here
  without touching resolution. Used in `bob_baiter` scene.
- `spr_QuoteBG/` — 5-frame quote-screen background. Used in `opening_quote` scene.

**Shared sprites** (`public/assets/shared/sprites/`):
- `spr_it_icon.png` and `spr_so_icon.png` (both ~230B, from the artist's GIFs 2026-10-10; the old webp is gone) — IT's mark, the portrait-slot art in every IT
  popup (`ui/itPopup.js`, `.dx-it-icon` in `scenes.css`). Native 32×32
  pixel-art source, lossless WebP, displayed with `image-rendering:
  pixelated` for a crisp upscale to the 56px slot rather than a blurry
  smooth scale — same treatment as the Bob Baiter sprites.
- `spr_inkflo_logo.webm` (609KB) / `.mp4` (308KB) — inkflo Graphics logo animation, white-on-black. Played by the preloader screen.
  The white-on-black is **baked into the encode**, not a CSS filter. Source
  PNGs are RGBA with a transparent background and black ink, so the ffmpeg
  pipeline maps ink alpha straight to luma
  (`geq=r='alpha(X,Y)':g='alpha(X,Y)':b='alpha(X,Y)'`). Don't reach for
  `negate` if these ever get re-encoded — it inverts the alpha channel too
  and yields an all-white video.

**Audio** (`public/assets/lake-ulysses/audio/`):
- `lk_01.mp3` (1.2MB) — lake ambient loop. Used in `bob_baiter` scene.
- `heavens_waiting_room.mp3` (501KB) — questionnaire scene's ambient bed.
  Used to double as the Therapist's dialog-scene leitmotif too, stacking
  on top of the confrontation chord for a short tutorial beat that didn't
  need it — removed from `LEITMOTIFS` (`shell/audio.js`) so it only plays
  during the questionnaire now. See `STAT_MATH.md`'s "Per-NPC leitmotif".
- `funky_lantern.mp3` — the pastor's TV in the feed (`shell/feedMusic.js`).
  The old `ann_01.mp3` (a duplicate of `lk_01.mp3`) has been deleted.

**Shared audio** (`public/assets/shared/audio/`):
- `snd_inkflo_logo.mp3` (160KB) — logo sting, plays during preloader.
- `tyagl.mp3` (14KB) — the Therapist's diagnosis-reveal sting
  (`scenes/questionnaireScene.js`), the "thank you and good luck" line.
  Was also standing in for IT's sting before `it_sting.mp3` existed —
  no longer; see below.
- `it_sting.mp3` (27KB) — IT's own sting, plays on every IT popup mount
  (`ui/itPopup.js`). Sourced from `E:/2026/Music/dXe/SFX/IT/IT.wav`
  (48kHz/32-bit-float, 658KB) and re-encoded at 128kbps stereo MP3 via
  `scripts/compress-it-sting.mjs` — the delivered `IT.mp3` alongside it
  was 320kbps CBR (68.5KB), full quality this ~1.7s UI sting doesn't
  need. 128kbps matches this project's existing one-shot SFX convention.
- `typewriter_tick.mp3` — SFX.
- `title/snd_lake_title.mp3`, `snd_titlemusic.mp3`, `snd_start.mp3` — title screen music + jingle.

**Mini-game room art** (`public/assets/lake-ulysses/sprites/`):
- Four rooms — `spr_{hallway,alley,garage,barlot}_bg/` (6 SVG frames each) plus
  a sprite and `_closeup.svg` pair per object — and four confrontation busts,
  `npc_{deborah,rwanda,samun,rick}.svg`. **All generated placeholders**,
  produced by `scripts/make-placeholder-room.mjs` (deterministic, so
  regenerating causes no git churn). They exist so the walk and confrontation
  systems could be built and played before real art. Replace them and delete
  the script when real art lands.

**NPC portraits** (`public/assets/lake-ulysses/characters/<npc>/`) — real art for the
Therapist, Deborah, Rwanda and Gabriel, partial for Rick and Samun. See Known gaps.

**Novel plates** (`public/assets/lake-ulysses/plates/<npc>/`) — Deborah and Samun.

## Known gaps (not bugs, just not done)

_Updated 2026-12-20._ The code is done; what's left is mostly art. The full
list, with sizes and status per file, is `docs/ASSET_BIBLE.html` (regenerate
with `npm run asset-bible`).

- **Character art is partial.** `ui/npcPortrait.js` plays real art when it
  exists and falls back to colored initials when it doesn't.
  - Done: the Therapist (full set), Deborah (idle / open / squint / talk),
    Rwanda (idle / squint / talk), Pastor Gabriel (one GIF).
  - Partial: Rick (talk only), Samun (idle only; talk falls back to idle).
  - Still missing: reaction faces for most NPCs, and the confrontation busts
    (`npc_{deborah,rwanda,samun,rick}.svg` are generated placeholders).
- **Novel plates** exist for Deborah and Samun only (`plates/`). Rwanda and
  Rick have none yet.
- **Mini-game rooms are still placeholder.** Backgrounds, objects and close-ups
  are generated SVGs from `scripts/make-placeholder-room.mjs`. The one
  exception is the hallway diploma (`hallway_diploma.gif` plus its `_cursed`
  variant). Replace each SVG with drawn art at the same name; the asset bible
  counts a drawn `.gif/.png/.webp` as done. Delete the script once every room
  is drawn.
- **Music: the artist's own songs only.** No made-up synth melodies.
  - Rwanda: her FL arrangement (`content/arrangements/`, `shell/encounterMusic.js`).
  - Samun and Rick: `lk_01.mp3` for now, until their songs exist.
  - Deborah: still the oscillator leitmotif fallback in `shell/audio.js`.
  - The confrontation polychord and hit sounds are still bare oscillator
    tones (`shell/harmony.js`). It's a real harmonic system with placeholder
    timbre.
- **Mini-game and confrontation prose** was written to exercise the branching
  paths, not to be read. The co-writer's pass (see `CLAUDE.md` and
  `writer-handoff/`) is the place to fix it.
- `loadoutScene.js` and the unread `firstPlayScene` field were removed from
  the build. Both are kept verbatim in `docs/ATTIC.md` with restore steps.

## What's next

**Chapter select and per-chapter saves (2026-12-30).** Groundwork for Chapter 2.
- **Registry:** `src/chapters/registry.js` holds `CHAPTERS` (moved out of `main.js`), the card status (NEW / UP NEXT / IN PROGRESS / PLAYED / BETA / COMING SOON) and which card is drawn big. `soon: true` = a slot, not a button; `beta: true` = playable, marked BETA.
- **Saves (`shell/save.js`):** endings, last run and checkpoint are per chapter. Chapter 1's endings stay bare keys (`CLEAN_CUT`), so old saves and run codes still work; later chapters' are `chapter-id:KEY`. Use `hasEnding` / `loadLastRun(id)` / `loadCheckpoint(id)`; the title's CONTINUE uses `latestCheckpoint()`.
- A finished run exits to chapter select, not the title.
- **Still tied to Chapter 1:** the character and plate art folders (`engine/characters.js`, `markerScene.js`), the DEBUG page (`hud.js`), `runCode.js` NPC initials, the run card and FEELZ record's LAKE ULYSSES labels.

**Phase 11 (2026-10-16), from the JT & Sarina playtest.** Plan and open questions: `docs/PHASE_11.md`.
- **Colorblind mode:** Settings > COLOR cycles NORMAL / RED-GREEN / BLUE-YELLOW (`settings.colorVision`, classes `is-colorblind` + `is-cvd-*` on `<html>`). Each set re-tints the eight `--color-feelz-*` tokens (worst-case simulated gap between two feelings goes from ~13 to 33 CIELAB dE), and every `{color:X}` word gets its feeling's symbol in front (`.dx-cb-mark`, from `loadout.js` EMOTIONS; always emitted, shown only in the mode, so pagination doesn't shift). **Rule from now on: color never carries meaning alone.**
- **Toback quote:** narration over animated art (`dx-cutscene-screen--over-art`) gets a flat black stroke behind each glyph.
- **The demo is the tutorial.** The opening call teaches only the app (FEELZ, the card, the four batteries, the lake, his contact): his find-my-feeling exercise, the lie trade and the parting watch-outs are cut from it. Each round teaches one thing on its first node, as a Therapist tip call (`dialogScene.js nodeCoach`): Deborah `battle` (wheel > card > batteries > lake), Rwanda `scope` (the little screen), Samun `delivery` then `mask`, Rick none.
- **FEELZ install + the feed (step 5, phase 1).** After the prologue's buzz: `feelz-install` (a cutscene: HOLD TO INSTALL, three permission screens, pick a username into `run.handle`, the FEELZ boot logo, moved here from `feelz_launch.json`), then `feed` (`scenes/feedScene.js`, new scene type): live channels on one shared clock, stacked like a phone feed (2026-10-17): drag and the next channel follows your finger in from below, a short pull springs back, and every ~5 s the screen bounces up to show the top of the next one with its name (and "N MORE" on the first run) until you have flipped once / found them all; arrows only for a mouse (and Reduced Effects, which drops the bounce), keys and the mouse wheel flip too, a scrubber per channel, comments that arrive with each beat (tap to heart). Channels: Bob Baiter LIVE (`bob_baiter.json` word for word, comments in `feed.json` bobComments), a FEELZ ad, and the Widow's Grade documentary (fictional road; Caleb named, nothing from Deborah's STORY). First run: CLOSE APP appears once every channel has been visited ("ALL 3 CHANNELS FOUND"), and the HUD skip flips to an unseen channel until then; repeat runs skip as usual (`sceneSequencer` `setSkipHandler`). Beat timing: `engine/feedClock.js`. Rule for new channels: show the surface of an NPC's world, never their STORY. Phase 2 added four more (7 in all): THE LIVING WATER HOUR (Pastor Gabriel's public-access show with Brother Bubbles), BAR LOT (a stranger's phone video of Rick's fight in the lot), WALL WORK (Rwanda painting her mural), SAMUN FIXES ANYTHING (his repair stream; his layers of shirts and pants, from the original design doc). Pictures are PLACEHOLDER: a channel with no art shows its name on black; `plate: samun` plays his chapter plate. Phase 3, the morning after: the ending's button is THE NEXT MORNING, then a FEELZ notification card, then the same channels (`morning-feed`), each in the variant the run earned (`content/feed_epilogue.json`, picked by `engine/feedEpilogue.js`: the ending, who trusted you, whose story you heard, Rick shutting you out, Samun's guard breaking, your baptism answers, your lie count). No visit-all rule; CLOSE APP goes to the title; no checkpoint is saved there.
- **Battery rebalance (2026-10-17).** The battery wasn't a threat: an honest run hit empty in 9-47% of simulated runs, and the empty battery blocked 0% of key moments; liars never saw it. Now the battery is the energy to say hard things: at battery 1 or less you can't push all the way (`delivery.js tooTired`; the strip says TOO TIRED TO PUSH and a full push plays as the short one), a harsh truth costs 1 more battery than authored, a bait costs 1, rest after each person is +1 (+2 if they trust you; was +2/+3), and a lie refills at most +1 (`cardEngine.js LIE_REFILL_MAX`, after the feeling's lean). Sim (`scripts/balance-sim.mjs`, now playing soft/harsh/white/bait on Samun and Rick), 80%-attuned player, honest runs hitting empty: Guns 27 > 54%, Bible 9 > 41%, Crystals 47 > 60%; half-and-half stays 1-2% (a refill of 0 would bring them to 6-14%, not done); liars 0%. Trust reach unchanged within a few points.
- **Delivery spectrum on every round (2026-11-02):** Deborah and Rwanda now have it too (written lines, guard 6, cracks, bounce lines), by the user's call, so it is no longer Samun's lesson alone: the delivery coach call now lands on Deborah's second card and names whoever you face. This retires the one-mechanic-per-round teaching for delivery.
- **Samun's delivery spectrum** (`engine/delivery.js`, format in `docs/SCRIPT_FORMAT.md`): push distance picks SOFT TRUTH / HARSH TRUTH / WHITE LIE / BAIT (full push starts at 55% of the card's width). Each is built as an ordinary card edge, so bids, contradictions, the lake and the ledger work unchanged; bait is never a bid. A strip under the card shows the answer and its real numbers (after soft caps, lean and effort) and his GUARD; low battery, fogged Wi-Fi, clock <= 2 or being shut out show "? ? ?" instead. White lies: 2 an encounter, the 3rd is the full authored lie. Bait bounces with bars under 4. GUARD 6: mask slips at 3, STORY at 0 (opened by CRACK, once; a later connection doesn't replay it). His tip call `delivery` replaced `trade`. Checked: engine tests, balance check, a headless Samun run (harsh, bait, soft strips and numbers; guard 6 > 0 played the story). Not yet seen live: the 3rd white lie, the hidden strip.
- **Rick's delivery spectrum (2026-10-17):** same system as Samun (GUARD 6, CRACK per class, BAITFAIL) on every node but `rick_shut_down`. Every new line is `TK:` in `manuscript/rick.txt` (placeholders, user's call); no tip call on Rick (on your own).
- **First choices that matter (step 6, 2026-10-17, `engine/firstMarks.js`):** the install stores `permFace` / `permVoice` (ALLOW / DON'T ALLOW) and the username; the intake counts `intakeLean` { still, move } (left vs right answers). They mark the run: the lake gauge gets classes (`lakeMarks`): username sets the swim (lakeboy_88 dart, DampButFine drift, STILL_RINGING halt), face refused = shy fish low in the tank, voice refused = no bubbles, the lean = a still or choppy surface line; only while the fish are well (stages 0-2). Deborah's hallway intro adds a callback line (`hallwayEcho`, room `echo: true`). Each choice lands with a dotted pixel ripple (`ui/ripple.js`, on the canvas) and a slosh (static on a refusal). Meters untouched: atmosphere only.
- **QR save (step 8, 2026-10-17, `engine/runCode.js`):** every ending adds the run to `save.history` (id = record file + time). The run code packs endings seen, chapters and the last 5 runs into base64url JSON + a 4-hex checksum; the link is `<origin>/#r=<code>` (never sent anywhere). Shown as a QR (`ui/qrCode.js`, qrcode-generator 2.0.4, MIT, dark on white for scanners) in SAVE & HISTORY (`ui/runCodePanel.js`: QR, COPY LINK, DOWNLOAD SAVE (.json), IMPORT SAVE, runs on this device), opened from the ending's RUN CODE button and Settings; also printed bottom right on the PNG record (SCAN FOR YOUR RUN). Opening a link shows a read-only run card (`main.js renderRunCard`): IMPORT TO THIS DEVICE (merges, never replaces) or START YOUR OWN; a bad code says so.
- **The check-in counts (2026-10-17, `feelz_launch.json`):** each answer carries `effects` / `set` and a `reply` (the app's one-line hint, cutsceneScene option fields, held for reading time). 'Told someone fine': not at all = bars +1 battery -1; more than half = battery +1 bars -1; nearly every day = that plus `whiteBonus` 1 (a third white lie an encounter, `delivery.js` budget). 'Water seemed higher' more than half / nearly every day = `onEdge`: masks show their real color 820 ms per 2.2 s instead of 420 (oscilloscope blink), the correlation needle never settles. Masking research (concealment calms you, distances people) and anxious vigilance (spots hidden feelings, misreads calm).
- **The feed as a social feed (2026-10-17):** slim top line, CLOSE APP under it; the timeline is a bar along the bottom edge (tall touch strip); live chat stacked above a left-aligned caption from an @handle; a right rail with likes (♥, a steady made-up count) and the chat button (hides/shows the chat, `settings.feedChat`). Each channel but Bob's plays PLACEHOLDER synth music through its device (`shell/feedMusic.js`), levels matched by meter (rms ~0.006-0.012); real loops replace them per channel. Channel art clear zones in `ASSET_SIZES.md` and the FEELZ feed group in `ASSET_REFERENCE.html`.
- **Rwanda's art is in (2026-10-16, placeholder-grade).** Drive has 5 neutral GIFs; only 3 are imported (the artist's folder; the connector garbles 03 and 04, so they are not here: drop `Profile_Rwanda_Neutral03/04.gif` into `art-import/rwanda/` and re-run). `art-import/rwanda/names.json`: `Neutral` = `talk` (4 frames), `Neutral01` = `idle`, `Neutral02` = `squint` (extra, not a state). Imported with `node scripts/import-character-gifs.mjs art-import/rwanda rwanda`; seen in a headless Edge battle (idle portrait loads). Her idle is not byte-identical to talk frame 0 (dither differences), so there may be a faint pop when she starts speaking.

**Done in the 2026-10-03 QA session** (screen sizes, plus a bot that plays the game):
- **Layout units, the rule:** every layout size in CSS (gap, padding, margin,
  width, height, top/left/right/bottom) is `calc(N * var(--px))`, never raw
  px. `--px` is 1 at the 390-wide reference and scales with the canvas, so
  the reference layout is unchanged and every other size is the same layout
  shrunk or grown. Before this, text scaled but boxes did not, so on phones
  under ~800px tall (320x568, 360x640, any iPhone in Safari) the dialog
  scenes overflowed and pushed the lake gauge off the bottom. Hairlines and
  borders (1-2px) stay px. Anything attached to `<body>` (the drag ghost,
  `.dx-feelz__ghost`) is outside `.dx-canvas` and has no `--px`, so it keeps
  raw px. The fish and bubble keyframes scale too.
- **Instant text speed was a softlock:** the typewriter never reported done
  in INSTANT mode, so cutscene choices, the wheel and card in every dialog,
  and the ending quote credit never appeared (`ui/typewriterText.js`,
  `notifyDone`). A line a caller starts revealed (a re-render) stays quiet.
- **Skim pressure never fired:** `lineReadThrough` reset the skim streak on
  lines cut short instead of lines read to the end, so IT's "you're
  skimming" could not trigger. Instant text counts as read.
- Storage writes (`save.js`, `settings.js`) no longer throw when storage is
  blocked or full (private windows); progress just won't persist.
- The ending button says BACK TO TITLE (it always went to the title).
- **Sideways pause** (`shell/orientationPause.js`): a touch phone held
  sideways (`orientation: landscape`, `max-height: 520px`, `pointer:
  coarse`) pauses the game into silence and IT says "Sideways. You can't
  see it like that. Turn it back." on black, outside the canvas at real
  pixel size. Turning it upright resumes where it was. Paused = audio faded
  and frozen (`pauseAudio`/`resumeAudio`), animations stopped, canvas
  `inert`, and every timer that moves the story or paces the player held:
  those use `later()`/`cancelLater()` from `shell/pauseBus.js` (cutscene
  auto-advance, ending judgment, reckoning entrance, class-reveal sequence,
  IT's stall popups, the leitmotif/pulse loops). New timers that advance
  the story should use them too, not `setTimeout`. In dev,
  `window.__turnPause(true/false)` forces it without a phone. `.dx-btn` has a
  10px padding floor for small canvases.
  `100vh` fallback sits under the `100dvh` canvas width.
- **Checked:** all 22 scenes swept for overflow, clipped and tiny text at
  320x568, 360x640, 390x844, 412x915, 768x1024, 1440x900, 1920x1080 and
  844x390; a bot played Deborah to the ending at 320x568, 844x390 and
  1920x1080, and the whole chapter at 390x844 (instant and normal text).
  No JS errors, no softlocks. **Not testable there:** real touch feel,
  audio on devices, iOS Safari toolbar behavior.
- **Known, left alone:** lake gauge scale labels are ~6.7px at the reference
  size (4.5px at 320 wide); the chapter "ready" sheet overlaps the ABOUT
  button by ~11px; a prompt split across pages shows a closing quote on its
  last page with no opening one.

**Done in the 2026-10-03 music session** (Rwanda's FL arrangement, tempo that follows the relationship):
- **Pipeline:** `node scripts/build-arrangement.mjs <project.flp> rwanda lake-ulysses --tonic=C` reads the FL project directly (`scripts/lib/flp.mjs`: channels, pattern names, notes; NOT the playlist order, plugin presets or automation) and writes `content/arrangements/rwanda.json`. Each FL pattern is a section (Intro_A/B/C, Intro_Bridge, Verse_001/002); parts are Organ, Drum 01, Bass. FL's own MIDI export came out empty for this project, hence the direct read. The synth is Plogue chipsynth C64 (a SID chip), so the voices are SID-style: pulse, triangle, a plucked low-pass, synth drums (`shell/arrangementVoices.js`). Tuned by ear; the drum key mapping (49 snare, 50 kick, 53 click, 54 hat, 55 open hat) is a guess.
- **Engine:** `engine/arrangementClock.js` is pure timing in ticks (one position, one tempo, every part off it; ramps; section changes on pattern/bar/beat); `shell/arrangement.js` plays it on the audio clock, 250 ms ahead, never from timers (so the sideways pause freezes it for free); `engine/tempoDirector.js` turns relationship numbers (tension, agitation, connection) into a target BPM and section along a five-step ladder (calm 80 / guarded 100 / uneasy 110 / tense 125 / agitated 140); `shell/battleMusic.js` joins them; `shell/encounterMusic.js` is the game hook. `npm run test:music` checks the rules and timing with a fake clock.
- **In the game:** Rwanda's confrontation cutscene plays Intro_A; the dialog then begins the battle and the director takes it from there (Intro_B at 100 BPM, up the ladder as answers land cold, down as they land warm). Each answer's `trustDelta + stabilityDelta` (the number that already bends the leitmotif and chord) feeds the director; being caught contradicting yourself is a connection failure. Rwanda's old placeholder riff and the heartbeat pulse are off while the arrangement plays; the polychord stays, built on C (`tonic` in the JSON). Any NPC with an arrangement JSON gets this; the rest keep their leitmotif. Music follows the relationship, not a verdict.
- **Sound player (Settings -> DEBUG -> SOUND PLAYER, `ui/soundLab.js`):** every track: arrangements (start a battle, push events, auto-escalate/calm, queue sections, mute/solo, audition a voice or drum key, edit the mix, master level, drum map and the tempo ladder live), leitmotifs (play, lean the mood), audio in memory, and every audio file in the build (`__AUDIO_FILES__`, vite.config.js). Holds the game while open (timers paused, scene music off). SAVE keeps tuning per arrangement on this device and applies it in the game too (`shell/soundTuning.js`); COPY JSON prints it to be made the default in code.
- **Why the full arrangement was never heard (fixed):** an answer moves trust+stability by only 1-2 points, and the first scaling turned that into tiny nudges, so even an all-cold Rwanda run ended on "uneasy" (Intro_C) and never reached the verses. `encounterMusic.react` now counts a delta as `SENSITIVITY` (2) events; checked against Rwanda's real deltas (all cold: guarded > uneasy > tense > tense, 130 BPM; all warm: calm, 80). The sound player shows which parts are sounding (● organ ● drum ● bass).
- **The confrontation was nearly inaudible (fixed):** its section (Intro_A) is drums only, and the hat/click pieces were ~4x quieter than the kick, organ and bass, so a local run peaked at 0.017 and read as "no music". Drum pieces rebalanced and the arrangement's default level raised 0.14 -> 0.24 (peak 0.089 at the confrontation). Saved tuning (`shell/soundTuning.js`) now keeps only values that differ from the code defaults (v2), and a v1 save's old default master level is dropped, so default improvements reach you.
- **Scope instruments (`ui/oscilloscope.js` drawInstruments, `getFeelings` from dialogScene):** a correlation needle left of the portrait (-1..+1: cos(wheel steps x pi/4) x (0.25 + 0.75 x closeness), wandering less as closeness rises) and a vectorscope right of it: a Lissajous figure whose ratio comes from the steps between your feeling (held, else last pick) and their shown mood on Plutchik's wheel (0 1:1 circle, 1 2:3, 2 8:9, 3 4:5, 4 7:5 tritone, which keeps rolling). Closeness sets the drift; at full trust with the same feeling it eases into a still, glowing circle. Verified live on Rwanda (Anger vs Anger circle, vs Sadness weave, vs Fear tangle, trusted + Anger a still circle with the needle at +1).
- **Lies that pay now (option A, 2026-10-04):** comforting lies already warmed Deborah, Samun and Rick (trust +1/+2) but never counted toward connecting. Now they are BIDs (`BID: lie`): deborah_01, deborah_02_denial, samun_01, samun_01_soft, samun_02_enabled, rick_01, rick_01_hard, rick_02_enabled, and rick_03 is `both`. So a good liar can win their number, the story and the secret track, while the lake pays. Rwanda only warms to the truth (no lie bids): the contrast is deliberate. Balance check: every class can still reach every NPC.
- **Endings gallery (part of option D):** the chapter card shows its four endings as chips, reached by name, the rest as ??? (`CHAPTERS[id].endings`, main.js endingsRow).
- **Calls vary (`engine/contacts.js`):** each contact now has `afterLast` (how you left the last person: connected / pushed / `me` when it was them; set as `run.lastParting` when an encounter ends), `knows` (their history with the person you're facing, carrying the colored read as `{feel}`: 10 lines across the chapter's pairs), and `byClass` (a tip per class). A call: greeting by your last parting (else a random one) > read through their history (else the generic read) > the Therapist's vitals > truth/lie advice > class tip > tired line. ~40 new lines, first drafts in code (not yet in the writer handoff).
- **Intake read lights your class (therapist_01):** while he reads your evaluation, the wheel is up but asleep (`dormant`) with the card hidden; each feeling-colored word in the read carries a `{cue:lit_<Feeling>}` that lights that slice with its own tone and icon, a 550 ms beat after each; when the prompt ends, any unnamed class slice lights, the wheel wakes, the card appears, and your class's evaluation sound plays (`playClassSigil`) as a throwback. Verified live (Anger, then Fear and Sadness, then awake).
- **His last exercise (outro `TRYFEEL [class]: {feel:X}"line"`):** the wheel comes back without a card: "Find me on your wheel." Each pick redraws the vectorscope against his feeling; his feeling (Sadness for Guns, Anxiety for Bible/Crystals, never shown) closes it into a still circle with the sync chime, and only then does a tap move on ("There. A circle that holds still..."). Wrong picks and taps hold; the tap that makes the match doesn't skip. Verified live.
- **The evaluation can't be skipped:** the FEELZ check-in is a cutscene, so the fast-forward used to skip it; scenes can now carry `unskippable: true` (sceneSequencer), set on feelz-launch. The intake questions were already unskippable. Verified: no skip button on the check-in, still there on the prologue.
- **Title:** the picture is lifted so the lake fills the upper half, and the logo and ENTER sit together in the middle just under it (logo ~42-58%, ENTER right below); the bottom fifth is the dark wash.
- **The tutorial reveals one piece at a time:** the first question shows only him, his words and the wheel and card. Each meter appears as he names it (`{cue:stability|trust|lucidity|integrity}` reveals that icon: statusBar `hidden`/`reveal`), the lake after the dream question (or early on a lie), the scope's lines at `{cue:scope}`, the needle and vectorscope at `{cue:instruments}`, the contacts dock at TRYCALL. Authored as `REVEAL: <meters|debt|scope|instruments|dock> after <node>` or `REVEAL: <piece> on cue` (dialogScene `fireCue`, oscilloscope `getVisibility` fades each in over 1 s). NPCs without REVEAL lines show everything. Verified live: each piece appeared on its exact line.
- **Tutorial (therapist manuscript):** the meters reaction now says what each one does (battery low: your calls get heavy; bars gate who opens up; bars + Wi-Fi needed for calls; the clock skips when you lie), and the outro teaches the scope and its two instruments, the music building and the secret track ("something new come in"), the push-away ("listen to the last thing they say"), and the story ("just listen").
- **Secret track (the hook is built, the music is yours):** name an FL channel starting with "Secret", rebake, and it becomes a part flagged `secret`. It plays silently from the start and fades in (4 s) when the player gets close to a full connection — closeness >= `secretAt` (0.6, one step from trust) — and back out only below 0.45, so it's a sign they're almost there. It has a default organ-type voice until tuned. Sound player: SECRET TRACK toggle, the part shows with a star. Verified with a stand-in part: silent at 0.5, in at 0.7 (0 -> 0.98), held at 0.5, out at 0.4, other parts untouched.
- **Pushed away (`PUSHAWAY [class]`, `showPushAway`):** an encounter that ends without trust gets the number-ask close-up, but cold (grey edge, a drift tone): they push the player away and say what they wish someone had done, one feeling-colored word as the hint, per class (Guns braced, Bible held on to the right words, Crystals absorbed everything). Written for all four NPCs. Verified live on Rwanda (Guns: "...put it **down**").
- **IT/SO on the story (`STORYIT`/`STORYSO`, `showStoryThoughts`):** right after the trauma story, in the same silence: IT weighs how true it rings, SO doubts one corner, never the person. Silent popups, NOT sharpened by the lake (the sharpen tags would turn it on the player). Written for all four NPCs. Not yet checked live (the browser pane was in use).
- **Tension follows the battle's phases, not connection (decided 2026-10-03):** `config.drive: 'phase'` (the game). Each answer given moves the music one step up the ladder (`phaseStates`: guarded > uneasy > tense > agitated), so Rwanda's 4-answer fight goes Intro_B 100 BPM > Intro_Bridge 110 > Verse_001 125 > Verse_002 140 whatever you say or however close you get (verified live). Connection and warm/cold answers no longer touch tempo or sections; connection is reserved for unlocking the secret track (design open: which instrument, when it joins, whether the unlock is saved). The old emotion model is still in the director (`drive: 'emotion'`, selectable in the sound player) for experiments.
- **(Superseded by the phase drive above) Instruments build with the conversation, tension only picks tempo and flavor:** the confrontation plays Intro_A (drums); the battle opens on Intro_B (+bass); from the 2nd answer (`fullAfterAnswers`) every state's section carries all three parts (calm/guarded Intro_C, uneasy Intro_Bridge, tense Verse_001, agitated Verse_002). So a warm run grows into the whole band at 80 BPM instead of thinning out, and a cold run grows into it harder and faster (130-140). `director.answerGiven()` counts answers (called from `encounterMusic.react`); the sound player has an ANSWER button and shows the count. Verified live on Rwanda: drums > +bass > all three at 110 > 114 BPM.
- **What the music follows:** tension comes from how each answer lands (trust+stability delta: warm eases, cold raises, a miss or being caught raises); connection is set outright to the scope's closeness (syncs, bids, misses; 1 once they trust you), so tempo and section track how close you actually are. Checked on Rwanda's real deltas: all cold = guarded > uneasy > tense > tense (130 BPM); all warm = calm (80 BPM) by the second answer.
- **(Revised 2026-10-04) Trauma stories: the music steps back, the voices stay.** Total silence read as dead, so only the music ducks (`audio.duckMusic`, `encounterMusic.duck`: ambient, leitmotif, arrangement); their words type out with the usual ticks and IT/SO pop up with their sting. Verified live: typing 0.019, idle between lines 0 (music out), IT sting 0.12. The split intake reads now name all three class feelings (Guns: heavy/Sadness, Bible: bad taste/Disgust).
- **Lies pay off (2026-10-09, late).** Audit found: battery and clock were mostly cosmetic, lies were free past a full lake, and finding someone's feeling was just checking every slice. Now: (A) the battery is a resource. At battery <= 3 (cardEngine LOW_BATTERY) FEELZ dims to save power: the little screen and needle go dark with LOW BATTERY (oscilloscope `dimmed`); at <= 1 your most-used feeling greys out on the wheel (dartboard `exhausted`). Lies already recharge; truths drain. Sim (no second-guessing): all-truth dims 12 of 16 battle questions, one lie in three dims 2, more lies 0. (B) Comfort loosens them: a lie that raised their trust makes their next feeling glow on your wheel (like a friend's read). Fix #3: past debt 10, each lie also costs -1 Wi-Fi and -1 clock (FULL_LAKE_COST). Fix #4: switching to a different feeling on the same question costs 1 battery, straight off the top (no soft cap), so heavy second-guessing can reach empty. None of it applies in the tutorial. The Therapist explains it in two lines after his exercise (battery as what you have left; comfort relaxes people; "I'm not telling you which to make"), and the FEELZ guide has BATTERY and COMFORT entries. Tests: full-lake cost in test:engine.
- **Guide, text size, paging (2026-10-09, late).** Settings > FEELZ GUIDE: every piece of the screen with a small picture and a line or two (battery, bars, Wi-Fi, clock, +1/-1, the lake, the lines, the little screen, the needle, masks, calls, the wheel), always there to look up, never interrupting. It is a drum in the game's pixel look (hud.js `renderGuidePage`, CSS `.dx-drum`): entries on a cylinder, the lit one in a gold frame, words below; drag or flick, scroll, arrow keys, or tap a neighbour, with a tick on each entry. Settings > TEXT SIZE: NORMAL / LARGE (--fs 1.35 -> 1.55 x px); typewriter pages hold 110 characters at LARGE instead of 140 so a page still fits. Long-line audit: every NPC line is <= 170 characters; only the Therapist runs long (by design, he rambles); his 427-character opener now breaks to a fresh page before "So. How are you walking in today?" ({mark:page}, same words). Cleanup: unused meter-tag state, the gold coach-line and old YOU-label CSS.
- **Three quick fixes (2026-10-09, late).** (1) Guns could never hear the Therapist's far comment in the find-me exercise (Anger and Fear both sit 2 steps from Sadness); his hidden feeling for Guns is now Anger (Fear 4 steps = far, Sadness 2 = near), so every class hears both. (2) FEELZ tip popups removed for good (ui/feelzTip.js, showTip/scopeTip, .dx-tip CSS, run.tipsShown); the Therapist's calls teach those moments now. (3) Lite mode for phones and low-end devices (shell/perf.js: coarse pointer, <= 4 cores or <= 4 GB; force with localStorage dreamxtreme:lite = 1/0): the scope and opponent weather run at 30 fps, the scope draws every 4th sample and half the figure points with no canvas blur or glow, the weather measures the screen once a second and caps particles at 40, and the costliest CSS filters, blend mode and pulses are off (class is-lite).
- **Music direction (decided 2026-10-09).** The in-browser MIDI/SID synth sound isn't right for the soundtrack (best for UI). The OST moves to audio stems exported from FL, one folder per NPC, played by one simple stem player; the synth/chip voices stay for UI sounds (stings, blips, call tones). Per NPC: an intro loop, one loop per battle phase at that phase's real tempo (e.g. 100 / 110 / 125 / 140 BPM; the player swaps on a bar line) or layer stems (drums / bass / lead) faded in per phase, and a secret layer that joins when you're close to connecting. A small settings file per NPC holds bpm, which stems play per phase, volumes, fade times. Live tempo nudges of +3–5% via playbackRate (raises pitch slightly, reads as tension); no time-stretching (multiple stretched stems drift). The debug Sound Player stays for live level tweaks. Rwanda keeps the FLP synth player until her stems exist. **Waiting on:** Rwanda's stems from FL. Export spec: sound-handoff/README.md "Stems"; full pipeline: docs/MUSIC_PIPELINE.md.
- **Reduce effects setting (2026-10-09).** Settings > REDUCE EFFECTS (settings.reduceEffects, class is-reduced-effects on <html>): no shakes or flashes (fx.js), no opponent weather, lie haze, feeling tints, meter pops or speaking pulse. Meters, numbers and the gold pointers stay. Next up (agreed): music moves to FL-exported stems per NPC with a small per-NPC settings file (tempo, layers per phase, volumes, secret layer); Rwanda keeps the current FLP synth player until her stems exist.
- **Checkpoints / autosave (2026-10-09).** Every scene start writes a checkpoint (shell/save.js `saveCheckpoint`: chapter, scene id, the whole run state; key dreamxtreme:checkpoint), cleared at the ending. The HUD shows a pixel spinner + SAVING top left beside the skip button (`hud.showSaving`); the first time on a device it says "AUTOSAVING. If the game closes, CONTINUE picks up here." The title gets CONTINUE (and ENTER becomes NEW GAME) when a checkpoint exists; it queues the saved state (debug.js `queueRunState`) and enters at that scene. A reload mid-chapter (crash, reopened tab) now resumes the checkpoint instead of restarting the chapter fresh, which is the likely cause of the playtest's "restarted in the apartment"; an explicit link to a different scene still works for debugging. Mid-scene progress isn't saved (the scene restarts). Tests: 5 checkpoint checks in test:engine.
- **Who's talking (2026-10-09).** Speech bubbles (`speechBubble`, CSS `.dx-speech` — not `.dx-bubble`, which is the lake tank's bubbles): their lines on the left framed in their accent color with a name tag and a tail up to the portrait; your SAY on the right under a YOU tag with a tail down; narration (hangup) has none. The speaker glows while their words type (`markSpeaking`: portrait, or the call avatar); the portrait dims while you talk. The plate under the portrait is hidden in battles (the tag names them; it also cost the room a long question needs: Deborah's opener overflowed 390x844 by 9px before). The feeling description (feelingIcons.js showBody) now fits the gap between the wheel and the contacts row instead of landing on the contacts.
- **His calls, step by step (2026-10-09).** A Therapist call about a new mechanic is now a short sequence (`nodeCoach` guides, `placeIncoming` steps): each line lights up exactly what he means (spotlight, the rest dimmed, a gold label with a pixel arrow: THEIR LINE, THE FLICKER, YOUR WHEEL, LITTLE SCREEN, or the friend's name in the dock) and the call box moves to the top when the target is low. After he hangs up, one plain line stays by the target ("Try a feeling. Watch the little screen." / "Deborah is here when you want a read.") until the player tries it (any pick, a call, or the next answer). Deliberately observational: he points at what to watch, never which feeling or answer is right (player's decision). The call triggers once the question and wheel are up (not on a timer). The first real battle (Deborah) also gets a short reminder call about the little screen, pointing at each piece in place (their line + yours, the little screen, the needle; "It's not grading you. It's just showing you."); the tutorial keeps its full exercise, jokes and class asides (user: do both). oscilloscope.js gained `rectOf(which)` for spotlighting a drawn piece.
- **What moved: just numbers (2026-10-09).** Tried a big center pop-up of the changed meters flying back to the bar; too dramatic (playtest), removed. What stays: on every change a +1 / -1 number by that meter's icon in the top-right bar, gold drifting up / red drifting down, ~2.4 s (`.dx-status__delta`). The tiny words under the bar are gone. Superseded note follows. **(Superseded) What moved, shown not told (2026-10-09).** The gold meter sentences were too abstract (playtest). Now, right after the player's line (or the reaction, if no spoken line), each meter that changed pops up big in the empty lower middle with its number (+1 / -1), its cells filling or draining (gold good, red bad; the lake as a drop in its current water color), then flies into its spot in the bar / the lake gauge (`meterMoment`, `meterIcon` exported from statusBar.js, Web Animations, never blocks a tap). Every tutorial answer and the first 6 battle answers; after that the bar's own +1 / -1 floats off each icon on every change (`.dx-status__delta`). The tiny words under the bar are gone (the tutorial's naming flash keeps its word).
- **Same day, follow-ups (2026-10-09).** New info in battles now comes as an incoming call from the Therapist (`placeIncoming`): it rings on repeat, the game waits until you tap to answer, he says it in his voice ("It's me. I'm between clients, this'll be quick..."), hangs up, and the piece he talked about glows gold until you do it (coach.until). Replaces the in-place coach lines. He only calls about mechanics the tutorial never showed: a mask, a new friend in your phone (the shape / needle / circle and his number were practiced in his session, so those calls were cut). While it rings his T sits above the dim, glowing, exactly over the dock T (`.dx-call__ringing`; floats near the top if the dock is hidden). The dock T is hidden while it rings (it showed through the dim as a second T) and the lit one uses the same border-box size. The card now says "Swipe to respond." Meter tags now show right after the player's own line (say stage), under the reaction only for answers with no spoken line. Tutorial exercise opens with his class aside for everyone (gun rights / not religious but driven by data / mom's crystal shelf) plus a class comparison; the near comments no longer repeat it. TRUTH / LIE arrows are pixel SVG arrows (the pixel font has no ← →; they fell back small and low), also on the intake's labels. Vignettes off the text: the lie haze sits behind the dialog content (z-index 0), the fear vignette closes in less (40px/12px at 0.55).
- **Learn by doing (2026-10-09, playtest: "too many clickthroughs, not enough interaction").** Therapist outro cut from 35 taps / 740 words to 13 taps / ~265, keeping his humor and class asides (folded into lines he already says). His find-me exercise is one step that teaches by reacting: each pick gets a hint saying what it drew (busy shape = close; needle left = pulling apart) and his own class comment (new manuscript TRYNEAR / TRYFAR: rifling, Jacob and the angel, tuning forks; needle jokes), with that scope piece glowing gold. Meter tags: after every tutorial answer and the first 6 battle answers, gold lines under the reaction say what moved ("Battery ▼ that cost you", "Lake ▲ lies go down easy"), built after the reaction types so a mid-line lake reveal counts. Coach lines (no popups) in real battles, once a run each: a mask, a new friend in the phone, the Therapist's number, the first busy shape / needle-left / circle; each waits for its action (sync, pick, call, swipe) with a gold glow on the piece. The science of the screen moved to the first call to the Therapist in a battle (contacts.js explain, with the interval tones). FEELZ tip popups switched off (TIPS_ENABLED = false; code kept). Fixes: the opening Toback quote's second screen opens with a quote mark (it was rendering as grey narration); the hung-up call no longer resizes the portrait (a comment had split the hung-up fade rule, so the portrait picked up the scope band's top/height; restored the fade). Crash report (restart in the third-floor hallway): a muted scripted run Therapist -> walk-home -> hallway threw no errors, heap ~13 MB; waiting on the tester's device and browser. Known: Guns only sees the near comment in the exercise (both non-target Guns feelings are two steps from Sadness) unless a gifted feeling is far.
- **Rest by outcome, the walk out, his voicemail (2026-10-04).** Rest moved from encounter start to encounter end (`restAfter` in cardEngine): connected -> battery +3 (soft-capped, can pass 5); otherwise up to +2 toward 5, never down. Shown as a short exit beat (`showRest`: THEY LET YOU IN / YOU WALK IT OFF / STILL CHARGED, a 10-cell pixel battery with the new cells charging in gold, one blip per point, tap to go on); not in the tutorial. Calling the Therapist below bars/Wi-Fi 4 rings out to his voicemail (`voicemailFor` in contacts.js: names what's low, bars / Wi-Fi / both), once per encounter, then the plain fail. Tutorial says both ("It charges back between people, more if they let you in", "You'll get my voicemail"). Verified live: voicemail at Wi-Fi 3, exit beat +2 after Samun.
- **Five fixes from the audit (2026-10-04).** (1+2) Meters: a soft cap in `applyStatDelta` (`softStep`, SOFT_BAND 3..7: past the band, moving further out costs 2 points per step) and rest between people (`restBetween`, battery only, 2 toward 5 at each non-tutorial encounter start). Sim: all-truth red-battery answers 17/19 -> 0, pinned-meter answers 55 -> 29 (mixed play 0). Rest originally covered all meters but floored trust at 5 before Rick, making his shut-down unreachable; now battery only, and Rick's GATE moved trust < 3 -> < 4 (random runs reaching it: 2.7% old, 1.2% now). (3) One fog rule: calls blur below Wi-Fi 4 (`FOG_WIFI`), the same line as the Therapist and tips (was debt 6). (4) Tips sit just above the contacts row (`attach(stage, floorEl)`), slimmer; measured clear of the dock at 400x860. (5) `forgetMeters()` on chapter mount (no phantom meter changes after a restart or debug jump); the Therapist's bars/Wi-Fi warnings now fire at exactly 4 (they needed <= 3, below his own cutoff) and pick the lowest low reading.
- **Therapist's parting watch-out (2026-10-04).** New outro line type WATCH [stability|trust|lucidity|integrity|lake|steady] (build-content turns it into a LINE with `watch`; dialogScene `watchFor` keeps only the match): lake if debt >= 3, else the lowest meter if <= 4, else steady. Plays just before HANGUP. Tutorial paths land on: all truth -> battery (honesty drains it), lie-truth-lie -> bars, truth-lie-lie -> clock, all lie -> lake, lie-lie-truth -> steady. The Wi-Fi line can't come up in the tutorial (it doesn't fog), kept for completeness.
- **Data audit of the Wi-Fi change (2026-10-04, scratchpad sim of 6 play styles).** Fixes: (1) the tutorial doesn't fog (resolveCard `{ fog: !npc.reveal }`), so a tutorial liar leaves at Wi-Fi 4 instead of 2; (2) epilogues are now high/low per meter (endings.json `{ high, low }`, `getEpilogueLine`): the old one-direction lines told an honest player "Integrity never came back" and a Wi-Fi-0 liar "You saw it clearly." FEELZ tips now stay until tapped closed (✕). Known, left alone: Wi-Fi pins at 10 for anyone lying under about half the time (truth +1/+2 vs lie -1), so only mostly-liars lose tips; the Therapist's Wi-Fi/bars health lines (value <=3) can never play because he won't pick up below 4.
- **Lies fog the Wi-Fi; tips need it (2026-10-04).** Lucidity only ever rose (one Therapist lie aside), so any gate on it never fired. Now every lie with no authored lucidity change applies LIE_FOG -1 (engine/cardEngine.js), the tutorial says so ("Every lie fogs it a little"), and FEELZ tips show only at lucidity 4+ (two arcs; a skipped tip is not used up). The Therapist's existing call gate (bars and Wi-Fi 4+) now actually bites for liars. Popup layering: body line 450 < calls/connect 470 < tips 480 < IT/SO 500.
- **The science of the scope, by class (2026-10-04).** After part one of the exercise the Therapist explains it plainly (Lissajous figure: your feeling drives x, theirs y; same speed a circle, different speeds tangle; wheel neighbors are simple ratios, opposites the tritone; the needle is phase correlation), then reluctantly gives a class metaphor with a disclaimer about himself: Guns rifling ("I don't own a gun. You're within your rights to"), Bible Jacob and the angel ("I'm not religious... bear with me, I'm driven by data"), Crystals tuning forks ("My mom was into all that... I didn't inherit it"). Needle metaphors follow (same target / praying for the same thing / auras in phase). Adds about 5 taps. The science lines play the intervals as he names them ({cue:tone_unison|tone_fifth|tone_tritone} -> audio.playIntervalDemo, two struck triangle tones with the music ducked). Character note: he reads as ADHD/neurodivergent (awkward self-awareness out loud, data-driven, neutral about the job); keep that voice.
- **The opponent's weather (2026-10-04).** Each opponent seasons their side of the screen (`ui/opponentFx.js` + `.dx-opfx--*`): Deborah wet ink, Rwanda paint-over, Samun last call, Rick engine heat, Therapist bad connection. Portrait, their words (text-shadow only), scope band and a canvas behind the content; meters, lake, card, wheel, dock untouched (checked: card filter none, status bar transform none). Driver: phase ceiling x closeness (trust clears, sync settles 1.4 s), pulses on master loudness. Note: rAF doesn't run with the browser pane hidden, so verify visually with the pane open.
- **Scope taught by doing, reminded by FEELZ, meters you can see (2026-10-04).** Therapist exercise is now two TRYFEEL steps (`{want:miss}`, then a `{mask:Happy}` find step; new tags in SCRIPT_FORMAT). The vectorscope now compares against the real mood, not a mask (so "the shape doesn't lie" holds in every battle; it used to answer to the cover). Mask flicker lengthened (420 ms every 2.2 s). FEELZ tips (`ui/feelzTip.js`, `showTip`/`scopeTip` in dialogScene, `run.tipsShown`): mask, shape, needle, circle, dots, once a run, not in the tutorial, with a gold frame on that piece (`getHighlight` in oscilloscope.js). Status bar: changed cells animate (`is-gain`/`is-loss`), sparks on a rise, glitch on a drop; the clock text moved into its own span so sparks survive the tick. Verified live: both exercise steps (hint text, hold until done), mask and shape tips with frames, 23 animated cells after an answer.
- **Lying feels good; the cost is quiet (2026-10-04).** Playtest: the lake "doesn't move" and nothing tempts you to lie. The numbers already moved fast (+2 to +4 a lie, a forced Reckoning at 10 inside Deborah), so instead of harsher debt the lie is made pleasant and the cut-off removed. (1) Debt 10 no longer jumps to the Reckoning: all four NPCs are always met, debt only picks the ending. (2) Warm water: an amber haze from the edges (`.dx-haze`, `--haze` from `engine/lake.js hazeFor`) and a master low-pass (`audio.setHaze`, 20 kHz to 2.4 kHz) thicken with debt; reset on dialog unmount. (3) Relief: `audio.playRelief` (rolled C major, triangle, ringing) on every lie; IT/SO co-conspirator pairs (`COZY_LINES`) on a streak of 2+, once per encounter, deferred if a bloom fires, never sharpened. The debt-10 bloom lines rewritten (bottom of the lake, warm, not a verdict). Comforting lies count as bids for Deborah, Samun, Rick (BID: lie). (5) Quiet cost: from debt 6 (`FOG_DEBT`) calls lose their color and the wheel hint, and the friend adds a `foggy` line. Each contact now words all 8 moods in their own voice (`moods`, 40 lines). Tutorial: two new Therapist lines naming the pull and the cost. Endings gallery chips on the chapter card. Verified live: haze at debt 7, relief + IT/SO cheer on the 2nd lie, debt 10 keeps Deborah going.
- **Trauma stories are told in silence (`showConnection`):** when the story starts, their bust comes up close and centered (same layout as the number ask), `audio.hush()` drops the whole mix (music, chord, typing), and `audio.unhush()` fades it back over 3 s when the last beat is done. Unmounting always unhushes. Verified: RMS 0.028 before, 0 during, 0.02 after. *(Superseded 2026-10-04: the music ducks instead (`duckMusic` + `encounterMusic.duck`); `hush`/`unhush` were removed 2026-10-30.)*
- **Left:** the other three NPCs have no arrangement yet; the Bridge section isn't on the ladder; tempo-synced effects and reference-stem A/B aren't built; the FL playlist order is unread.

- **Masks and earned lines made readable (2026-12-16).** Replaces the "blink is the only tell" and "secret option styled like the others" behavior above.
  - **The line you earn** (`ui/carriedLine.js`): fixing an object prints a class-colored note (pixel picture of the object + the line), docked at the foot of the room; the confrontation brings the same note back 0.7 s after the other options with the object's sound. Its space is held from the start. The fogged bluff stays a plain option.
  - **Mask rules and words** (`engine/masks.js`): a mask comes off when you felt it with them or pushed their guard to `MASK_SLIP_AT` (now 4, was 3: at 3 only a landed first-card bait could do it). Deborah's and Rwanda's `_01_secret` gained a MASK, so all four have one there, already cracked.
  - **Portrait glitch** (`ui/portraitGlitch.js`), calmed 2026-12-16 after a playtest ("lots of graphic flickering"): no torn strips, no steps. One band of the real color in the tint layer (`bandFor`): drifts up on `MASK_BEAT` (every 3.8 s) as a hint, opens across the eyes and holds once you're close, opens fully in 900 ms when the mask comes off. The glitch band (hint, crack) is hard-edged; color changes caused by your choices are feathered: the mask coming off softens as it opens, and a plain change of feeling washes up the picture over 900 ms (`washAt`; the scene keeps `portraitTint` so it carries over a redraw): no hard cuts between colors. **Analog signal (2026-12-16):** the band is a bad broadcast drawn on a canvas (rows bend, color slips off the drawing, static), as bad as your Lucidity is low (`signalNoise`: lies fog it, truth clears it). Fogged (Wi-Fi under 4) about half the hidden color is lost to grey and a colorless tear rolls through anyone's picture between mask beats (`rollFor`). Feeling it with them tunes it in; the art is clean outside the band and once settled. **Other meters (2026-12-18, `engine/sight.js`):** Integrity under 4, your own feeling's color takes rows of the band and rolls through anyone's picture (projection); battery under 3, the picture is dim and the band is faint and sinks back partway. Only the lowest meter shows. The first time each happens in a run, the swipe card says why (`SIGHT_LINES`, `coachSeen` keys `sight_*`; off with TIPS). Bars (Trust) have no effect on the picture, on purpose. Tests hold it under 5% of the picture a frame. Reduce Effects: still. The tint layer no longer uses a CSS mask.
  - **The mask lesson left the opening call** (same playtest): each mechanic is taught where it first appears. One step in Deborah's or Rwanda's tip call if they're masked, the full lesson with Samun.
  - **Black text outline** (`--over-art`) is for the Toback quote only; it had spread to every scene with looping art.

- **A new feeling is one object you can follow (2026-12-16).** Replaces "no announcement" for gifts and Trust. As their reaction lands, its picture comes loose from their portrait beside a line saying why (`GIFT_LINES` in `engine/unlocks.js`, by person and truth/lie); on the next wheel the same picture flies in and the slice opens under it; a tag (FROM DEBORAH) stays until you first use it. Trust sends one piece per person, tagged "DEBORAH + RWANDA LET YOU IN". Look: `ui/feelingGift.js`. `run.pendingFresh` is now a queue saved with the run, one entrance a card, so a feeling earned on someone's last card arrives with the next person (it used to get no entrance). One earned on Rick's last card still has no wheel to land on: the reckoning has none.

**Open (raised 2026-09-30, not decided):**
- **No node MOOD is Trust any more** (2026-10-01): Rwanda Q4 → Anxiety, Rick's enabled Q2 → Anger. Trust is earn-only, so a Trust mood could almost never be matched.
- **Class-based tutorial, paced connections, tips (2026-10-09, night).** Every Therapist step that explains a mechanic now has a Guns, Bible and Crystals version (meters, lake, battery trade, comfort, call-me beat, 6 watch-outs, his in-run calls) with the plain text as the no-class fallback (`REACT [Class]:`, `WATCH [key, Class]:`, `[Default]`); family jokes: dad (Guns), grandmother (Bible), mom (Crystals). The four meter pages turn themselves after 2.5s (3.6s at LARGE); a tap skips ahead. Connection moments: 0.5s breath, a 2.6s pull (`audio.playConnectionPull(class)`), a gold lock, their face arrives and breathes, a 1.5s breath before the story, a dip between beats, a 1.8s held look before IT and SO. Settings: GUIDE HIGHLIGHTS is now TIPS; FEEDBACK is gone. The NPC speech-bubble tail moved to the right edge so it never crosses the history blocks.
- **Balance sim and the numbers (2026-10-09, night).** `npm run balance:sim [runs]` plays whole chapters with the real engine (card effects, bonds, gifts, rest, the empty-battery rule) for each class and three honesty levels, and reports who earns each NPC's trust, how often the battery empties, and how much of the chapter the little screen is dark. Findings and fixes: (1) Deborah x Bible: an all-honest Bible run earned her trust 33% of the time (24% for a human-ish player) because `deborah_02_confronted` was Anger, a feeling Bible lacks, while lying always worked; it is now Anxiety (Bible and Crystals have it; Guns still gets Sadness twice), which lands Deborah at about 70-75% for every class on a mixed run. (2) The empty-battery rule almost never blocks a needed feeling (about 1% of mood moments), so it is not a trap; but LOW_BATTERY at 3 darkened the little screen for 30-37% of an honest run (56-67% with second-guessing), a quiet penalty on honesty. It is now 2 (6-16% honest, about 1% mixed), and the first change of mind on a question is free (the cost starts at the second). (3) Open: Rwanda opens only to the truth (her bids are truth-only, so an all-lies run never earns her), and Guns is her thinnest class on a mixed run (about 42-56%). Changing `rwanda_03` from Anxiety to Fear (the hint word already says Fear) lifts Guns to about 67% but drops Crystals to about 42%, so it was left as is.
- **Opening confrontations, built (2026-10-09, late night; all four NPCs).** Each NPC part now runs marker -> room -> confrontation -> encounter, and everything is color coded so the player builds memory step by step:
  - **NPC classes** (manuscript `CLASS:`): Deborah Bible, Rwanda Crystals, Samun Bible, Rick Guns. Class colors `--color-class-guns|bible|crystals` (steel, candle-ivory, lilac, kept off the feeling hues); glyphs and restore stamps in `engine/loadout.js` CLASSES (Guns ✛ SQUARED AWAY, Bible ✝ MADE RIGHT, Crystals ❖ ATTUNED).
  - **Kin / foe moods** (`MOOD [Class]: Emotion`, `moodFor` / `withClassMoods`): an NPC can feel differently toward a class. dialogScene resolves the whole NPC for the player's class at mount; balance-check and balance-sim do the same. Every class now holds the first feeling of at least one plain opener for every NPC (the Crystals gap on Rwanda and Samun is gone) and of every secret opener; `node scripts/balance-check.mjs` prints the first-card table. Rwanda x Guns: `rwanda_02_open` is Fear for Guns, so honest Guns gets two chances (ideal 100%, human 70%, half-and-half 40% -> 55%).
  - **Marker page** (`scenes/markerScene.js`, type `marker`, before each room): a page of the novel, white ink on black, all pixel type (VT323 body, Press Start chapter / name / drop cap), loaded like an 80s home computer. Running head (TRUTH DEBT / LAKE ULYSSES), CHAPTER + Roman numeral (the numeral in the NPC's class color is the page's only hint; no glyph, no feeling pips, the user found those gave it away), their name, a 1-bit dithered plate of their environment (`ui/plates.js`, PLACEHOLDER geometry) with a caption, a paragraph of environment prose with a drop cap (scene `plate` / `prose` / `folio` in index.js; typewriter `onePage`), and the folio. Sound is the point: their room is audible under the page from the start (`audio.startOpenerAmbience`: Deborah's dying bulb buzz, Rwanda's neon hum and far traffic, Samun's static radio, Rick's bass through the wall). While `.is-loading`: tape stripes race in the border, scanlines and a faint roll bar over the page, nothing shakes (readability); each line prints in (a dim frame, then full ink) with a bleep from a little tune in the NPC's class (`audio.playClassBleep`: Guns square march on the root, Bible triangle hymn up a major chord, Crystals high sine pentatonic twinkles), the plate in 12 bands with tape data hiss; when the plate is in, their theme sound plays (`playOpenerTheme`: page turn, spray can, crosswalk, motorcycle), then the drop cap prints and the prose types. Tap finishes loading; tap again and the ink fades in steps into the room. Reduced Effects: no stripes, roll or print frames.
  - **Room tints are retro sprite tints, not glows** (`ui/walkRoom.js` `.dx-room__tint`): a flat layer of the feeling's color, masked to the sprite's own shape and multiplied over it (works on white-line art); your class's object palette-swaps feeling / class color in hard steps; restored, it holds your class color; restoring flashes two inverted frames.
  - **Review fixes (2026-10-10):** the connection story's breaths (pull, lock, face, dips, held look) now cut short on a tap (`HURRY_FLOOR_MS` 180 ms), so fast tapping draws the trauma reveal at the player's pace (about 6 s tapped vs 15 s+ of fixed waits); opener ambience doesn't schedule while the audio is paused (no stacked kicks on resume); `playOpenerTheme` returns `{ ms, stop }` and the page cuts it when left; the secret openers carry an authored `GLOW: yes` (no more `_secret` name check); `forClass` in engine/loadout.js is the one per-class text picker (rooms, cutscenes); Reduce Effects holds your class color on your restorable object instead of the blink; balance-check's matchable count leaves the secret nodes out; the marker's load sequence is explicit `[step, delay]` pairs.
  - **Liar's lens (2026-10-10):** while fogged (`isFogged`: Wi-Fi under 4, engine/contacts.js), room objects and confrontation stripes show comfort instead of feeling (`--color-comfort` where the opener's node has `BID: lie`, `--color-fog` grey elsewhere; Rwanda has none, she isn't comforted by lies), captions lose their colored word, the restore blink and hint go (the restore still works if you remember it). The fogged confrontation adds a white-lie option (`whenFogged`, e.g. Deborah "I'm from the church.": +2 Bars, debt 2, ledger, priced through `resolveCard` as a lie) opening `<npc>_01_lie`, and, if you restored nothing, a bluffed secret (`fake`, same words as the secret) opening `<npc>_01_fake`, where nothing changed. Both nodes `GLOW: yes`, every class holds their first feeling. The fogged chapter page is warm (lamplight ink, muffled ambience with a low hum). Tests: 115.
  - **Effort replaces the change-of-mind cost (2026-10-10):** switching on the wheel is free again (SECOND_GUESS_COST removed, sim's `hesitate` gone). `loadout.js effortCost(emotion, loadout, counts)`, charged in `resolveCard` on the swipe (not in the tutorial): a gift that clashes with one of your class's own (the wheel opposite) costs `CLASH_COST` 1 until you've answered with it `USED_TO` 1 time; own feelings, Trust and other gifts are free. The user first approved gift 1 / clash 2, but the sim ran honest players empty in 80-100% of runs; this setting lands at Guns 30% / Bible 9% / Crystals 47% empty (old: 41/14/29). The Therapist's "Practical stuff" line says it per class. Tests: 118.
  - **Tutorial gaps filled (2026-10-10):** his Wi-Fi line now says every lie fogs it and that fogged you see what people want to hear instead of what they feel (all class voices). The first room (Deborah's hallway, `room.tip`) adds one plain line after its intro when TIPS is on: clear, "tinted by how she will feel... look twice" (the restore hint); fogged, "the warm things are what she would like to hear". Plates can now be real art: `public/assets/lake-ulysses/plates/plate_<npc>.png` (240x150, pure 1-bit), the code placeholder until the file exists.
  - **Sound effects and secret hints (2026-10-10):** `audio.playSfx(name)`, 32 retro synth sounds (square + stepped noise, hard attacks), placed with `{sfx:name}` in any line (typewriterText.js; skipped when tapped through), `sound:` on room hotspots and quick beats, `"sound":` on cutscene beats. Placed: all 12 room objects, the door reveal (clunk) and open, the four quick beats, each confrontation's first beat (door, street, rag, glass), the prologue (gravel, phone vibrate), the walk home (footsteps, sprinklers, dog), and one example per NPC dialog. The swipe card plays `swipeFast` for a flick under 260 ms and `swipeSlow` for a decided drag, with a one-frame look each. Restore hints: once every object is open, your class's object plays a faint echo of your class sigil (also when fogged) and, TIPS on, IT whispers a class line; a missed restore makes the NPC mention the object in the confrontation and (TIPS on) IT says you walked past it (`unrestored` / `tip` beats); the repeat Therapist notes if you restored nothing last run (`lastRun.restored`).
  - **Cutscene portraits + asset sizes (2026-10-10):** a cutscene beat can carry `portrait: { npc, accent, url }` (ui/npcPortrait.js); the repeat-client Therapist uses it, so his "T" avatar shows instead of a black screen. `docs/ASSET_SIZES.md` is the new one-page size reference (every asset, draw-at size at 2x, format, path), linked from ART_GUIDE and in the manual's front group.
  - **Asset reference page (2026-10-10):** `docs/ASSET_REFERENCE.html`, one self-contained page (also published as an Artifact): every asset drawn to scale with exact sizes, filters, search, per-asset blank PNG templates at the exact pixel size, and CSV and page downloads. The asset list lives in its script (`A`); update it when sizes change.
  - **Standard character art (2026-10-10):** `engine/characters.js` defines the state list every NPC avatar is drawn in (idle, talk loop, 8 feeling faces, 5 reactions, connect, pushaway, 5 trauma beats; 192x192, 1-bit) with fallbacks (state -> idle -> letter avatar). `scripts/import-character-gifs.mjs <folder> <npc>` turns an artist's GIFs (`Profile_<Npc>_<State>.gif`) into palette-PNG stills/frame folders under `public/assets/lake-ulysses/characters/<npc>/` plus a manifest in `src/chapters/lake-ulysses/characters/<npc>.json` (auto-registered in the chapter index). `createNpcPortrait` shows the art and plays the talk loop while the `.is-speaking` class is on (a MutationObserver, so dialogScene needed no change); `setState()` is there for feelings and reactions, not wired to gameplay yet. The Therapist is imported (35 pieces from the artist's Drive folder; originals in `art-import/therapist/`): bare-headed in the tutorial, a random hat on his repeat-client call (`hatFor`). Spec and artist checklist: `docs/CHARACTER_ART.md`; also a Character sets group in ASSET_REFERENCE.html. Open: wiring `setState` to MOOD / reactions / trauma story beats once the art exists; what the Therapist's `_1/_2/_3` poses mean (named generically); `Fez_Hat02` missing; Deborah and Samun Drive folders were empty.
  - **IT and SO icons (2026-10-10):** the artist's `DX_IT_Icon.gif` and `DX_SO_Icon.gif` (32x32, in `art-import/it-so/`) are now `spr_it_icon.png` and `spr_so_icon.png`; `itPopup.js` picks by voice, and the CSS invert for SO is gone because the new SO art is already the inverse. The Drive also has a `Chapter Images` folder (`Deobrah_Chapter_Open.gif` 93 KB, `Samun_ChapterOpen.gif` 159 KB), not imported yet.
  - **Character animation rules (2026-10-10):** a character's face is a state machine (`ui/npcPortrait.js`) on one `<img>`, played by `ui/characterAnimator.js` (a clock from `performance.now`, stopped while paused, every frame its full time, frames preloaded; it stops itself when its picture leaves the page). **Rest** = frame 0 of the talk loop, held. **Speaking** = the talk loop (or `talk_<feeling>`), only while quoted speech draws: the typewriter now reports it (`createTypewriter(...).onSpeech(fn)`, from the `narr` flag: not narration, not `( )` or `[ ]`; a `{pause}` of 150 ms or more shuts the mouth; `MOUTH_GRACE_MS` 90 bridges the gaps between letters). `dialogScene.markSpeaking`, cutscene portraits and the trauma story bust all subscribe. **Waiting** = `portrait.setMood(feeling)` plays `wait_<feeling>` once and holds (dialog prompt stage, the shown mood, so a mask shows its mask). **Reacting** = `portrait.react('hit'|'warm'|'truth'|'lie'|'cold')` plays `react_<kind>` once when the reaction stage opens, before they speak (`pendingReact`: big swing = hit, a bid = warm, else the swipe). Undrawn states fall back, so only the Therapist (rest + talk + hats) shows any of this today. `characterArt()` returns the `key` it found, so a real `wait_anger` can be told from the idle it fell back to. The standard list changed: `feel_*` became `talk_*` and `wait_*` (about 30 pieces per NPC). Verified in the browser with stand-in frames: rest frame, 0 mouth moves during narration, frames flip every 100 ms, reaction frames at 0/104/205 and back to rest at 304 ms, pause freezes the face, destroyed portraits stop their loop. Also fixed: `render()` rebuilt the dialog portrait without destroying the old one.
  - **Therapist on every call, and his hats (2026-10-10):** `dialogScene.callAvatar(name, { hat })` puts a character's drawn face (talking only on quoted words, shut mouth at rest) in every phone call's picture slot (coach calls, your dock call to him, his voicemail, the tutorial echo call, contact calls; a letter when they have no art). `therapistHat(kind)` picks his hat from `HAT_RULES` (engine/characters.js; `hatForContext`, first match wins, never repeats `run.lastHat`, bare-headed if nothing fits): voicemail sombrero, fog sombrero, mask or lie streak jester, dirty lake pork pie, low battery old man, low Bars bunny, new friend fez, first battle derby, clean lake top; the repeat-playthrough call uses how you left the lake. A visual gag only, never mentioned. Table in `docs/CHARACTER_ART.md`. Also: rest face is now the shut-mouth idle (his `_3`; `_1` is the open mouth), the speaker is never dimmed by the tutorial spotlight, and the face grows to 150 px (stepped) while your answer lands and shrinks back when the battle UI returns (verified: 103, 117, 132, 146, 161 px at that zoom, then back).
  - **Chapter plates, the artist's art (2026-10-10):** `Deobrah_Chapter_Open.gif` (3 frames, 80/150/80 ms) and `Samun_ChapterOpen.gif` (7 frames, 100 ms), both 2400x1500 = an exact 10x upscale of 240x150 (verified 0 changed pixels), came from the Drive `Chapter Images` folder. `scripts/import-chapter-plates.mjs <folder>` stores them at true size as palette PNG frames (`public/assets/lake-ulysses/plates/<npc>/`, 44 KB for both vs 250 KB of GIF) with `src/chapters/lake-ulysses/plates.json` (frames, per-frame delays); `index.js` hands each marker scene its `plateArt`. The plate plays at the artist's own timing (frame delays untouched) from the first moment, on a canvas (`ui/plateCanvas.js`) drawn at the art's true 240x150 and scaled with hard pixels, and it loads interlaced like a ZX Spectrum screen: rows 0, 4, 2, 6, 1, 5, 3, 7 (mod 8), one pass per bleep, so the picture comes into focus instead of wiping down. CSS lays a scanline gap in every art pixel row and a faint dot grid in every art pixel column (`.dx-marker__crt::after`), so the screen's lines are the picture's own. No plate = the code-drawn placeholder with the old 12-band reveal (Rwanda, Rick). `characterAnimator.frameAt` now takes per-frame delays (art.delays), tested exactly. The art is dark ink on white, so it reads as a bright printed plate on the black page (scanlines go over it, the fog tint warms it); invert it in CSS if you would rather it match the series' white-on-black. Rwanda's and Rick's plates are still needed (`Rwanda_ChapterOpen.gif`, `Rick_ChapterOpen.gif`).
  - **Tutorial hats (2026-10-10):** the hat gag starts in his tutorial, tied to what he is explaining (`TUTORIAL_HATS` and `tutorialHatForBeat` in engine/characters.js; `dialogScene` applies them; `portrait.setHat()` swaps live, even mid-line). Bare to start, then: battery old man, Bars bunny, Wi-Fi sombrero, clock derby, the meters page ends bare; "thoughts that are not yours" fez; the dream sombrero, his lake answer pork pie; homework top hat, the scope lesson derby, the mask exercise jester, the shape that holds still bare, practical stuff old man, "tell them what they want to hear" jester, the call to him fez, "two of me" derby; each watch-out its own (old man, bunny, sombrero, derby, pork pie, "everything's holding" top hat). All 8 hats appear (tested). The browser run confirmed the hat changes live (bare, fez, derby, old man).
  - **Deborah and Samun placeholders, animated idle (2026-10-10):** from the Drive `NPCs/Deborah` and `NPCs/Samun` folders. Deborah: `Profile_Deborah01` (idle, shut mouth), `02` (squint), `03` (open mouth), `_ANI` (talk loop, 3 frames: shut, squint, open, so frame 0 is her rest picture; tested byte-identical to the idle still). `02` and `03` are kept as extra pieces `squint` and `open`, not mapped to a state (a gasp for react_hit is the obvious use, left for the final art). Samun: `Samunneutral.gif`, 9 frames at 100 ms drawn at 1920x1920 (exact 10x, verified), a mouth-shut idle loop with wandering eyes and a blink; no talk loop. `scripts/import-character-gifs.mjs` now takes a `names.json` per folder (artist's file name to our state), accepts whole multiples of 192 and checks the downscale is exact, and stores per-frame `delays` when a GIF's frames are uneven (`characterArt` passes them through; even ones stay `fps`). New logic: an animated `idle` is a **rest cycle**: `restArt` marks it `cycle`, `npcPortrait` rests on frame 0 and every `idleGapMs()` (2.5 to 6.5 s, random, `IDLE_GAP_MS` in engine/characters.js) plays it once with exact timing, then settles; speech, a wait, a reaction or a held state cancel and re-arm it. Samun with no talk loop: `talk` falls back to `idle`, so his mouth never moves (the glance keeps playing). Friend calls from either now show their face too (`callAvatar` takes any NPC with an idle). Checked in the browser: harness page for the state machine (Deborah speak on/off, Samun's cycle) and the real dialog scenes (`#/chapter/lake-ulysses/deborah` and `/samun` both show the new portraits); the pane is throttled so the cycle's real-time gaps were not watched. Not wired anywhere yet: `react_cold`, `connect`, `pushaway`, `trauma_1..5` (no gameplay calls them; the story overlay `dx-connect is-story` is the place).
  - **Battle art brief for the artists (2026-10-10):** `npm run battle-art` (`scripts/build-battle-art.mjs`) writes `docs/BATTLE_ART.html` and prints `docs/BATTLE_ART.pdf` (Letter, 12 pages) through headless Edge or Chrome. It is generated, not written: per NPC it takes the feelings they actually show in a battle from their content JSON (a node's MASK, else its MOOD), the standard states from `engine/characters.js`, and what is drawn from the character manifests. The finding behind it: the four NPCs show 6 / 5 / 4 / 4 feelings (Trust never), so 38 talk and wait pieces are needed, not 64. Pieces are in waves: 1 idle + talk, 2 the four live reactions + their two most-used feelings, 3 the rest of their feelings; 62 pieces in all. `react_cold`, `connect`, `pushaway` and `trauma_1..5` are listed as "later" because nothing in the game calls them yet. Page order: cover with progress, how a battle plays and the rules, the whole checklist, a section per NPC (with a real line from the game for each feeling, masks called out), how to send. Re-run it after new art lands (3 of 62 drawn today).
  - **Production asset bible (2026-10-23):** `npm run asset-bible` (`scripts/build-asset-bible.mjs`) writes [`docs/ASSET_BIBLE.html`](ASSET_BIBLE.html), `docs/ASSET_BIBLE.pdf` (27 pages) and `docs/ASSET_BIBLE.csv`: every asset the game could use, one square thumbnail each (the real image, or a marked MISSING tile), status have / placeholder / missing / code, size, file path and the scene that uses it. Covers all five NPCs' states (idle, talk, talk_x8, wait_x8, react_x5, connect, pushaway, trauma_1-5; the Therapist per hat), the chapter plates, cutscene, FEELZ feed and morning-after art, endings, UI/HUD, lake and fish, the four mini-game rooms, title, fonts, and a text table of audio (files, OST stems per NPC, every SFX with its use count, stings). Built from the game's own files (characters.js, the manifests, plates.json, content JSON, audio.js), so it never goes stale: re-run it after any art lands. First run: 98 have, 77 placeholder, 131 missing, 95 code.
  - **Quick-beat gimmicks removed (2026-10-23):** the four swipe-card steps that ended each walk minigame (THE SMELL, THE DOG BEHIND THE FENCE, DUCK THE HOIST, SOMEONE SHOULDERS PAST) are gone from the STEPS lists; the walks now go straight from the room to the confrontation. Plates, markers and rooms are untouched. The `gimmick` step type (walkSequencer.js, ui/quickBeat.js) stays in the engine, so one can come back as a single line in a STEPS list (see git history of the four minigame files).
  - **Bug hunt (2026-10-10):** a scope-aware scan of `src` and `scripts` (undefined names, unused bindings) came back clean; every scene loads with no console errors, overflow or clipped text at 390x844, 360x640 and 320x568, also with LARGE text and TIPS on; scripted battles through the real UI (real mouse events in headless Edge) played all four NPCs through connection, push-away and rest with no errors. Fixed: (1) **a sound that failed to load froze the title** (`loadAudio` in `shell/audio.js` rejected, and the START jingle's promise gates the fade into the story): a failed load now returns a second of silence and warns once; (2) **a minigame module that fails to import left a spinner forever** (offline, or an old page across a new deploy): `minigameScene` now says "The room did not load" and a tap reloads, and the autosave puts the player back in that room (a browser remembers a failed import, so a plain retry cannot work); (3) **guide labels (TIPS) hung off the screen edge** when their target was near a side: the whole label is kept on screen and its arrow slides to keep pointing (`guideLabel` in `dialogScene.js`, `--arrow-shift`); (4) **a flung swipe card made the screen scroll sideways** (`.dx-screen` had `overflow-y: auto`, which turns `overflow-x` off "visible"): `overflow-x: hidden`; (5) **the settings panel lost its title and RESUME with LARGE text on a small phone**: it scrolls now, and wrapped labels have line room; (6) the stay-in-touch vignette (`.dx-connect`) was in raw px, so it did not scale on small phones; (7) the lake gauge's tick numbers were 6.7px, now 8. Not bugs, noted: a new gifted feeling's entrance locks the other wedges until it is picked; Rwanda earns nothing from an all-lies run (by design). Testing rule: test browsers must not load the game's audio or video (the user's IDM grabs them); block `*.mp3`/`*.mp4` etc. over CDP and keep game pages out of the Browser pane.
  - **The face zooms with who is talking (2026-10-10):** their face is **close** (scaled 1.5x) whenever they speak: their prompt, their reaction, a line of the Therapist's. It drops **back** (to 96 px) the moment you touch the wheel (`onUse` in `feelzDartboard.js`, even just to listen), and stays back through your pick, your swipe and your own line; it comes close again when they answer and for the next prompt. State: `choosing` (true from the first touch until `enterNode`/a new outro beat), `shownBig` (what is on screen) and `faceWanted()` in `dialogScene.js`; `render()` rebuilds the face in the last state and eases to the new one (`scale` transition, 0.28 s in four hard steps; instant with Reduce Effects). It is a `scale`, not a size, so the layout never moves (before, the 54 px growth pushed the box, card and wheel down as you reached for it); `transform-origin: 50% 35%` keeps the clock and the first line of their words clear. Checked live: close 143 px, 95 px on finger-down, still 95 after the pick and swipe, 143 again on their reaction and the next prompt, layout tops unchanged.
  - **Story told once per encounter:** `showConnection` (the NPC's story) could replay if being caught contradicting yourself cost a sync and you earned it back; `connectionShown` now guards it. Recorded the whole story at 150 ms tap pace for Deborah: ten beats, no repeats, so if a repeat is still seen, note which NPC and what the player did.
  - **Rick's story no longer repeats itself (2026-10-11):** three lines in `manuscript/rick.txt` said what another line already had. His battle line "Can't take off skin" (rick_03) was restated by the story ("Figured you can't wash off skin"): the story now says why the club mattered instead ("Nobody in it ever asked about a boy. Nobody lays a hand on me unless I say so."). The sleeve went down, up, down, up in a few lines: the Guns CONNECT line no longer rolls it ("His hands open at his sides"), the story opens with "He turns his arm over", and rick_04 "pushes his sleeve up"; it is only rolled back down in PUSHAWAY. Open: a recorded Bible run showed about 5 s a beat against 0.5 s for Guns (not yet explained: may be the test setup).
  - **Repeat client (2026-10-10):** the ending saves `save.lastRun` (class, ending, debt, baptism confessed/doubled from `run.reckoningChoices`). With a lastRun, `therapistReturn.js` (a cutscene) takes the 'therapist' slot and the original tutorial follows as 'therapist-tutorial': he reads the file back (how wet you came out, the ppm, the baptism, same or new class), says you're doing it again, then asks two things: check in on you? (sets TIPS) and run the exercise again? (yes: the tutorial plays; no: `jumpTo` walk-home, after the class homework). **TIPS** (Settings, `guideHighlights`) now controls all of his tip calls in battles plus the lesson highlights; calls you make yourself are unaffected. Verified both paths in the browser.
  - **Therapist is early-game only** (`dialogScene.js` nodeCoach): the new-friend call is one call per run (key `friend`, was `friend:<who>`; old keys still count) and only in the first three encounters, so he never calls during Rick. A first friend who arrives later pulses quietly in the dock for that card instead. His other calls are the first battle (scope) and the first mask (Samun). Verified: Rick with a fresh contact gets no call; Rwanda with Deborah in the phone does.
  - **Rooms** (`minigames/*.js` via `engine/walkSequencer.js` `mountNpcWalk`; `ui/walkRoom.js`): each object names an opener; it glows in that opener's first feeling for your class, its close-up is washed in it with the NPC's class glyph in the corner, and each class's caption is its own perception with that feeling's word colored (tests check the color matches). One object per class can be restored: once all three are opened, yours calls in your class color; open it again for a hint in your class's voice, tap the picture to do it (class sigil sound, done line, stamp). That writes `run.secrets[npc]`.
  - **Confrontations** (`cutsceneScene.js`, scenes get `npc`): each option has a stripe in its first feeling (same color as its room object). With `run.secrets[npc]`, a `secret: true` beat plays (they notice what you restored, per class) and a fifth `secret: true` option appears (per-class label, styled like the others; as the options come up the sound of the object you fixed plays, since `run.secrets[npc]` stores its sound; a bluff plays none) opening `<npc>_01_secret`: BID truth, their first feeling already glowing on your wheel (`/_secret$/` -> pendingRelax). Truth leads where the plain opener's truth does (Deborah: straight to `deborah_03`).
  - Verified in the browser (muted, background tab): all 12 NPC x class combinations, marker pips = room glows = option stripes, each class calls a different object, the real restore -> secret path for Deborah x Crystals, the secret card's Surprise glow, no console errors.
  - **Next (logged in JOBS.md):** an interactive way in before each marker page (Deborah turns a page, Rwanda sprays a wall, Samun hammers a crosswalk button, Rick revs a bike), skippable, highlighted, says what to do. The readable wait / soft / hard trades (+1 Bars etc.) from the first proposal were dropped.
- **Not yet seen on screen (2026-10-09, night).** Everything from the last two sessions is covered by tests and the sim but has not been looked at or listened to: the class-based Therapist tutorial and its auto-advancing meter pages, the paced connection moments and their class sounds (`audio.playConnectionPull`), the drum-style FEELZ guide, TIPS and the removal of FEEDBACK, the bubble-tail fix, the opponent effects, the lie-incentive visuals (battery dimming at 2, comfort glow), the Reckoning rebalance, LARGE text. Check in a background tab, muted. Still waiting on: Rwanda's FL stems (`docs/MUSIC_PIPELINE.md`) and the tester's crash details (device and browser).
- **Art guide** (`docs/ART_GUIDE.md`): every asset with draw size, display size, format, frames, status, and its template in `art-templates/` (12 PNG templates with guide lines; regenerate with `node scripts/make-art-templates.mjs`).
- **Cleanup**: removed the old full-page report and its one-liner (`feelzReport.js` keeps the data the fax uses), the title skip dialog, and ~35 CSS rules nothing rendered any more.
- **Title is the front door** (2026-10-02): boot always lands on the title (chapter deep links still honored). ENTER: first time → straight into the story; played before → chapter select. Finishing or quitting a chapter returns to the title (settings button is now QUIT TO TITLE); chapter select has a TITLE SCREEN button. A returning player picking a chapter (mouse or touch) is asked SKIP STORY / FROM THE START; the old skip dialog on the title is gone.
- **Chapter cards** (`main.js` renderMenu, `CHAPTERS[id].banner`): each chapter is a banner card whose art pans forever and boils, tinted, under a wash for the title, with NEW / PLAYED ✓. Hovering a card with a mouse fills the screen behind with the same art, black and white, magnified, panning slowly, with a fainter, larger echo drifting the other way, a few soft notes of the chapter's motif ring first, then its ambience crossfades in low under the last echo; everything (scheduled notes too) fades out on leave or entering the chapter (`CHAPTERS[id].ambience`: `src` loop + `motif` notes; Lake Ulysses: lk_01 lake ambience, E4 G4 B4 A4). On touch, tapping a card shows the art and plays the preview, then asks "Ready to play?" (played before: SKIP STORY / FROM THE START, via `skipTo`). Lake Ulysses uses the title lake tinted teal as a PLACEHOLDER until it has its own art. Banner art = a vertical sheet of seamless tiles (same format as the title lake): give `src`, `frames`, `tile` [w, h], `tint`.
- **Title intro** (`main.js` renderTitleMenu, art via `scripts/import-gm-title.mjs` from the GameMaker beta): the dithered Lake Ulysses panorama (spr_title_bg, 7 frames) fades in and pans forever (each frame made a seamless tile at import: its right edge dissolves into its left with a Bayer-dither crossfade; a two-tile strip slides one tile per 60 s while the frames still boil); the DREAM XTREME logo (spr_game_title, still boiling, 13 of its 73 frames) arrives split, top half from the left, bottom from the right, in NES steps; they slam with a clang (`playLogoSweep`/`playLogoSlam`), a white flash and shake; the logo strobes; then ENTER (no subtitle). Tap skips. Art as palette PNG sprite sheets in public/assets/shared/title (~330 KB).
- **Ending rebuilt** (`endingScene.js`, `ui/feelzRecord.js`): final reading → story slides with image placeholders (endings.json `images` for art) → epilogue → closing quote (endings.json `quote`/`quoteBy`) → ending card → the record printed by a pixel fax (handshake, per-line print head and chirp; tap rushes it with a jam sound and a smear scratch) → SAVE AS PNG, an official FEELZ certified copy with letterhead, seal, signatures and company lore (Metatron, the corporation that builds FEELZ for the city, Agreement LU-77; PLACEHOLDER lore). The old water/report pages are folded into the record.
- **Masks** (MASK lines; Samun ×4, Rick ×3, first two questions): the shown feeling differs from the real MOOD; tells are the prompt's colored word, a blink of the real color on the oscilloscope, the grind on picking the mask, and contacts' reads. Therapist outro plants it. Difficulty is now reading, not reachability (balance script still shows every route possible).
- **Earned stories** (STORY lines, `showConnection`): connecting plays a five-beat first-person cutscene of each NPC's trauma (one per character). Rick's ties to Gabriel; hearing it puts Rick on the bank at the Reckoning's gate (`run.storiesHeard`).
- **Dialogue always in quotes** (2026-10-02): every NPC PROMPT (58 lines across manuscript + handoff copies), every speaker cutscene beat (Bob Baiter, the confrontations), the epigraph; calls, the player's SAY and future speaker beats are quoted at render (`ui/speech.js`). IT/SO stay unquoted (thoughts).
- **Narration styling** (tester note, `typewriterText.js` markNarration): ( ) and [ ] text, and anything outside quotes in a quoting line, render grey and slanted; quote-less reactions are all narration.
- **Class codas** (`engine/reactions.js` CLASS_CODAS): 48 closing lines, per class × feeling × truth/lie, alternating with each NPC's own coda so a pick never closes the same way twice in a row. In the writer handoff as [class-coda / …] lines (`npm run handoff`).
- **Feeling context clues** (2026-10-02, `ui/feelingIcons.js`): pixel icons on the wheel slices (flame, wide eye, raindrop, sun, knot, ugh-face, spark, open hand) replace the glyphs; body-sensation lines on hold and on each feeling's first 3 picks, written per class (24 lines); a short screen reaction per feeling on hold and pick; a one-shot pixel burst from the slice on every pick.
- **Class balance** (2026-10-02, `scripts/balance-check.mjs`): Bible could never earn Deborah's trust and Guns had a narrow route with Rwanda. Fixed with two mood swaps: Deborah's soft opener Sadness → Anxiety, Rwanda's soft opener Anxiety → Fear. Every class can now reach every NPC (Bible × Deborah only via the soft opener). Samun and Rick are reachable on every route for every class: maybe too easy, a difficulty question for later. Rerun the script after any MOOD/BID change.
- **FEELZ feeling contradictions** (proposed): TOPIC tags per node; picking
  the opposite feeling on the same topic with someone else pings a FEELZ
  note and costs a sync; the ending report counts "incongruent affect."
  Waiting on a topic list.
- **Answer speed** only drives IT/SO comments today. Options: speed reads
  as not listening (widens the scope gap), or a pacing note in the FEELZ
  report.
- Still open from before: scene moves (Deborah's garden, Rwanda's mural,
  Samun's crosswalk), portrait art, walk stills, Samun's layered clothes,
  Deborah's tune.

**Done in the 2026-09-30 session:**
- **Gameplay mechanics**
  - *Same-person contradictions* (CAUGHT): contradict yourself in front of
    someone and they call it out themselves. -2 syncs, TRU -1, the bid on
    that answer doesn't count; correcting yourself (lie, then truth) never
    counts. 8 pairs, two each for Deborah, Rwanda, Samun, Rick. Word-travels
    contradictions (IT quotes you, -1 sync) are unchanged.
  - *Oscilloscope as connection*: a band across the portrait. The gap
    between their line and yours is how close they are (syncs, bids, minus
    misses this encounter); it merges when they trust you; holding a
    feeling previews it. Your line wears your feeling's color; a strip of
    blocks shows this encounter's picks (newest outlined). Shut out: your
    line greys, theirs flatlines.
  - *Status bar that teaches itself*: pixel-sprite icons; when a meter
    moves the icon pulses (up) or flickers (down), its word shows under the
    bar (honest / connected / clear / steady), and a two-note blip rises or
    falls, pitched per meter.
  - *Swipe lean*: the card leans into TRUTH or LIE as you drag, that label
    grows and takes its color (cool / warm, never green / red), and a stamp
    fades in.
  - *Lake on a lie*: lie on the therapist's check-in and he points at the
    lake mid-reaction, after the bars (new `{mark:name}` text cue).
  - *Trying his contact* (TRYCALL outro line): his contact pops into the
    dock and you have to call him while he's on the line; his "Hello?"
    echoes back with feedback, then he explains calls.
- **Voices and sound** (SAM via `sam-js`, `shell/voices.js`)
  - Per-character SAM voices: reaction barks (up / down / flat), call
    greeting and goodbye, a farewell when a trusted NPC swaps numbers. The
    tutorial call ends on his "Take ca—" cut off by the hang-up tone.
  - Per-person ringtones; hang-up tone; disconnect sounds (drift on a
    miss, signal-lost when shut out). License caveat: the SAM port
    reverse-engineers a commercial 1982 product whose holder (SoftVoice)
    couldn't be reached; decide before a commercial release.
- **Intake and therapist**
  - The class intake is FEELZ evaluation part 2 (app bar, progress, demo on
    Q1, tap-to-answer), then FILE CREATED / results sealed / the provider
    card, then his colored-word read.
  - The therapist is Charles Browning (he/him). On screen he's only
    THERAPIST; the name appears once, on the provider card. Accent is
    clinical grey `#9aa0a6`.
- **Pastor Gabriel's entrance**: death-clock ticks, three C64 bell tolls
  (Storm Lord style), a slow stepped fade-in of his placeholder bust
  (`ui/pastorBust.js`), SAM greeting; name hidden until he says it; the
  lake gauge waits for the first confession; SAM "Amen." / "Shame." /
  "Samael." during the reckoning.
- **Tutorial points at each meter**: as the therapist names battery, bars,
  Wi-Fi and clock, that icon flashes, shows its word and plays its blip
  (`{cue:name}` typewriter cues).
- **Class reveal rework**: the standalone THERAPIST diagnosis screen is gone. FEELZ · PROFILE READY stamps EVALUATION COMPLETE, lights your three starting slices on the pixel wheel, and plays a class sigil sound (`audio.playClassSigil`: echoing gunshot / singing bowl / reverberant choir); the therapist says the class read as his first line, reading your intake ({intake} token). His per-class OPENER lines retired (the read replaces them). Reads rewritten 2026-10-02: each quotes one of your intake answers back, names the class's struggle (bracing / holding on / absorbing) without naming the class, and carries one quiet nod to its lens (trigger, safety; chapter and verse, Thomas; energy, prism).
- **FEELZ boot logo as pixel art** (`ui/feelzSilhouette.js`): the wheel drawn on a 48×48 canvas scaled up pixelated, with a seamless rainbow wave (a cyclic blend of the eight feelings, no tile seams).
- **Debug menu** (Settings → DEBUG, `shell/debug.js`): pick a class, a lake level (0–10), ALL FEELINGS on/off, EVERYONE TRUSTS YOU on/off, then a scene button (grouped Opening / Therapist / each NPC / End) restarts the chapter right there with that state. New scenes show up under OTHER automatically. The gear and skip buttons are pixel icons now.
- **FEELZ in logo colors everywhere** (`shell/feelzWord.js` + typewriter).
- **Contact colors**: each contact in their dominant feeling's color (dock, call box); the read is written in the read feeling's color; misreads project their own feeling (`engine/contacts.js` dominant).
- **IT and SO**: name plates under the icon; on their last lines with
  Pastor Gabriel they pry open into SHIT and SHOW (plain again on the final
  screen); a howl duet as they walk you into the water, from clean to
  disturbing with the lake.
- **Fixes**: fish swim at all times (the earlier "static" ask meant the
  gauge's position); contacts dock and call box sit above the water meter.

**Done in the 2026-09-27 session** (from `devnotes/Sep 27 at 12_35 PM.md`):
- Bigger text that scales with the canvas; the canvas fills the viewport
  height (iPad). Long text pages at sentence ends. Fixed a stray-space
  indent on wrapped lines.
- Bob Baiter: GameMaker announcement symbols ported
  (`scripts/import-gm-symbols.mjs`, beat field `symbolAnim`), centered
  over his head, frames preloaded. Eleven new lines unveil the lake gauge
  (beat `art: lakeGauge`) and teach it in his voice.
- New class emotion sets: Guns Anger/Fear/Sadness, Bible
  Anxiety/Disgust/Fear, Crystals Happy/Anxiety/Surprise. Anxiety replaced
  Anticipation, Joy became Happy, Trust is unlock-only. New palette.
- Therapist: plain-advice homework, a FEELZ notification with Deborah's
  profile (`NOTIFY:`, with a ping), and an intrusive-thoughts question
  where IT/SO answer back (per-answer `IT:`/`SO:`).
- Ending in three pages with the FEELZ clinical summary; class revealed
  as a diagnosis; SO answers IT's last word.

**Later the same day:** Trust (moods, sync, bids, `run.bonds`), the battle
hit on every answer, feeling unlocks (`engine/unlocks.js`, one per NPC
plus the Therapist demo), the dramatic slice entrance, varied reactions
(`IF PICK` / `IF GIFT`), the connection moment (`CONNECT`), cleaner HUD,
homework as advice, and the walk-home cutscene. See GAME_MANUAL "Trust"
and "Filling the wheel", SCRIPT_FORMAT for the new lines.

**Then (2026-09-27/28):** phone status bar (`ui/statusBar.js`), contacts
(`engine/contacts.js`, Therapist always, gated on bars + Wi-Fi), IT/SO pace
pressure (`engine/itPressure.js`), text speed setting, the stay-in-touch
bust at the end of a trusted encounter (`CONTACT`), Trust surfacing on
the next wheel instead of a pop-up, lake gauge pinned in place in encounters (fish keep swimming).

**Still open from the Sep 27 discussion:** scene moves (Deborah's garden,
Rwanda's commissioned mural, Samun's crosswalk), the Therapist and NPCs
speaking to each class, class screen redesign, IT/SO meaner as the lake
worsens, the consistency check (contradiction pairs), portrait art for
calls and the bust (letters for now), iPad scaling of the wheel and
portrait, walk stills, Samun's layered clothes, Deborah's jolly-dissonant
tune.

**Next:** the consistency check (contradiction pairs), scene moves, class
screen redesign. The connection beats and reaction variants are
placeholder prose for the writer.

**Still open from that discussion:** the full feeling-unlock system (one
feeling per character), class screen redesign, scene moves (Deborah's
garden, Rwanda's mural, Samun's crosswalk), walk stills, contacts.

**Open from the 2026-09-24 playtest round** (tutorial, lake, Pastor). All
of these are decided or at least scoped; see the linked sections:
- **IT/SO observer voice for the older tables.** The new finding,
  gatekeeper and Therapist-outro lines use the "detached observers /
  countdown grim reapers who never admit they're against you" voice
  (`IT_DESIGN.md`'s "Findings, not commentary"). The bloom, emotion-lean
  and SO rebuttal tables (~50 lines) still use the earlier voice.
  Rewriting them would also drop IT's per-class voices, so it's **waiting
  on the designer's OK**.
- **Therapist reads the check-in back.** One line in his call ("You put
  'nearly every day.' Okay."). This was proposed but not built. Only the
  ending comparison was chosen.
- **More ways to clean the lake** (proposed, not chosen yet): the lake
  settles between visits after a truthful encounter, cheaper lies, a
  mid-conversation "take it back" branch, and a Reckoning that covers
  every lie instead of the last 3.
- **Audio is untuned.** The FEELZ boot chime is a placeholder, and the
  lake splash hasn't been listened to on real devices yet. Tune volume
  and pitch by ear.
- **Art jobs.** Pastor Gabriel (none yet), IT/SO as hellhounds (they
  reuse the IT popups today), the baptism underwater moment.
- **Playtest the new opening end to end** on a phone: FEELZ check-in →
  intake → Therapist spotlight tutorial → first NPC. Watch whether the
  spotlight and the lake reveal land without any explanation.

Roughly in order of how ready each one is to just start:

**Ready to build, no further design needed:**
- ~~Ending judgment beat~~ — done (`SCENE_TYPES.md`'s `ending` section).
- ~~Meter-gated branching~~ — done, first use on Rick (`STAT_MATH.md`).
  Extending it to more NPCs/stats is pure content now, same pattern.
- ~~Bandlands tutorial beat~~ — done: Therapist, location 1, right after
  the Prologue.
- ~~FEELZ Dartboard~~ — done: 8-segment SVG wheel, class loadout system,
  abstract symbols, drag-to-card interaction. (`engine/loadout.js`,
  `ui/feelzDartboard.js`, `scenes/questionnaireScene.js`.)
- ~~inkflo Graphics preloader~~ — done, two-phase; see the entry under
  "Needs something from outside this repo" below.
- ~~IT's trigger system~~ — done, all six moments `IT_DESIGN.md` scoped:
  the pre-questionnaire intro, each confrontation, bloom events, a
  dominant-emotion read at the end of each NPC encounter, the Reckoning,
  and the ending. ~40 placeholder lines total. What's left is real prose
  in place of them, and the separate hint-system merge below.
- ~~SO — a second voice answering IT~~ — done: bloom events and the
  dominant-emotion read now get a rebuttal chained right after IT's own
  line, grounded in doubt rather than reassurance (`IT_DESIGN.md`'s
  "SO — the doubt rebuttal"). Also fixed the actual repetition complaint
  that motivated it — the dominant-emotion line reading off a cumulative
  tally that rarely changes, so the same sentence could fire after every
  NPC in one sitting.
- ~~Reaction codas were one shared 16-line table for all 5 NPCs~~ — done:
  `engine/reactions.js` now has a dedicated table per NPC, voiced in that
  character's own imagery (Deborah's kitchen/bible, Rick's bar/patch,
  Rwanda's window/cigarette, Samun's rag/bottles, the Therapist's phone
  line) instead of one line landing identically on a grieving mother and
  a biker gang enforcer. `DEFAULT` keeps the original shared table as a
  fallback for any NPC that doesn't have one yet.
- ~~A third node on all four confrontation NPCs~~ — done: `deborah_03`,
  `rick_03`, `rwanda_03`, `samun_03`. Both existing second-node branches
  (confronted/enabled, open/closed, etc.) now funnel into one shared
  third node per NPC instead of ending there; that node closes the arc.
  Placeholder prose, same bar as the rest of the content — written to be
  read, just not final. `rick_shut_down` (the trust-gated lockout) was
  left as a one-node dead end on purpose; it's supposed to be curt.
- ~~A fourth node on all four confrontation NPCs~~ — done: `deborah_04`,
  `rick_04`, `rwanda_04`, `samun_04`, continuing straight on from each
  NPC's third node the same way node 3 continued from node 2.
- **More depth in Lake Ulysses** — still open: Bible/Crystals-class-aware
  FEELZ options on existing nodes. Pure content through the manuscript
  pipeline, no engine changes.
- ~~IT hint-system word-tinting~~ — done for 2 of the 4 originally-scoped
  placements; see `IT_DESIGN.md`'s "IT is the hint system". Entering a
  room/exiting a scene are deferred — real new content across every mini-
  game room, not a rendering change like the two that shipped.
- ~~Solid backing behind dialog/questionnaire text~~ — done:
  `.dx-game-content` (`scenes.css`) was transparent over the live
  `.dx-pattern-bg` noise canvas, making small/colored text hard to read
  fast (worst at the questionnaire diagnosis reveal, where the colored
  words are the whole point). Now opaque black; the pattern still shows
  as a frame in the 16px margin around it. `endingScene.js` was already
  correct — its pattern-only judgment beat has no text at all, and clears
  before any text renders — so it wasn't touched.

- ~~Mini-games for Rwanda / Samun / Rick~~ — done, all four exist and play.
  Art and prose are placeholder; see `ASSET_GUIDELINES.md` for the hand-off
  spec on replacing them.
- ~~Pre-battle confrontations~~ — done, one per NPC. Not a new scene type: a
  cutscene with `opensDialog` plus an `opener` on each choice, which writes
  the node the following dialog scene starts on (`SCENE_TYPES.md`). Adding
  more branches is authoring two things in step — a manuscript node and a
  matching option.
- ~~Real prose for the placeholder beats~~ — turns out already done. The
  file headers in `minigames/*.js` still say "PLACEHOLDER CONTENT," but
  that's stale — all 4 room intros ×3 classes, all 12 hotspot captions ×3
  classes, and all 4 confrontation openers read as finished prose, not
  code-path filler. The placeholder part is genuinely just the *art*
  (generated SVG vectors), not the writing.

- ~~Make the oscilloscope's two traces actually interact~~ — done: a
  `coherence` value (the *worse* of the NPC chord's consonance and the
  player's own clarity, not an average) drives real beat-interference
  between the two traces' frequencies plus a partial color blend, kept as
  a pure drawing-parameter effect rather than real audio signal mixing.
  See `STAT_MATH.md`'s "Trace interaction — coherence".

**Needs something from outside this repo:**
- ~~inkflo Graphics preloader~~ — done, two-phase. Phase 1: spinner plus a
  pulsing "Reticulating Spines..." while heavy chapter assets prefetch; a tap
  here unlocks the AudioContext early. Phase 2: the logo animation
  (`spr_inkflo_logo.webm/.mp4`, white-on-black, 609KB/308KB) plays with its sting
  (`snd_inkflo_logo.mp3`, 160KB) through the Web Audio graph, with TAP TO SKIP.
  Implemented in `src/main.js` `renderPreloader()`; assets in
  `public/assets/shared/sprites/` and `public/assets/shared/audio/`.
  See ARCHITECTURE.md "Boot sequence vs. routing" for why this runs at boot
  rather than on the title route — that distinction is load-bearing.
- More real art/audio assets — sprite and audio folders populated for Lake Ulysses
  (`spr_lake_bg_001`, `spr_bb`, `spr_QuoteBG`, `lk_01.mp3`, `heavens_waiting_room.mp3`);
  `ann_01.mp3` is sourced but destination scene TBD. Dialog portraits
  specifically: the mood-mask that recolors a portrait live by trust/
  stability (`STAT_MATH.md`'s "Dialog portrait mood-mask") is already
  built and confirmed against real art — it just has no real portrait
  image to run on yet. Needs real light/dark value contrast to read well
  (a flat silhouette won't show the effect); a manuscript's `PORTRAIT:`
  header wires a new image in with no other code changes.
- A second writer actually using the manuscript pipeline.
- ~~A pipeline for composer-authored NPC leitmotifs~~ — done:
  `src/chapters/lake-ulysses/midi/*.mid` -> `npm run build:leitmotifs` ->
  `content/leitmotifs.json`, see `STAT_MATH.md`'s "Per-NPC leitmotif"
  section. Deborah has a real composed phrase now (`midi/deborah.mid`,
  17 notes). Rwanda, Samun, and Rick are still on their hand-typed
  placeholder phrases (`audio.js`'s `LEITMOTIFS` fallback) until a `.mid`
  exists for each.

## Build version stamp

Bottom of the main menu (`CHAPTERS` screen), low-key: `BETA · v0.1.0 ·
build 70 · fc2e270`. No manual bumping — `vite.config.js` injects three
build-time constants (`__APP_VERSION__` from `package.json`,
`__BUILD_NUMBER__` from `git rev-list --count HEAD`, `__COMMIT_HASH__`
from `git rev-parse --short HEAD`), rendered in `main.js`'s
`renderMenu()`. `BUILD_NUMBER` is the auto-incrementing part — every
commit on the branch bumps it by one, nothing to remember to update.
`APP_VERSION` stays the human-controlled major.minor.patch in
`package.json`; bump that manually for an actual release milestone.

Requires full git history at build time, which a GitHub Actions checkout
doesn't have by default (shallow clone, depth 1 — `git rev-list --count`
would always read back 1). `.github/workflows/deploy.yml`'s checkout step
sets `fetch-depth: 0` for exactly this reason — don't remove it.

## Deployment

Live at **dreamxtre.me**, hosted on GitHub Pages from
[github.com/dustooned/dXe](https://github.com/dustooned/dXe), domain
registered on GoDaddy. This took a real back-and-forth to get right, so
the working configuration is recorded here rather than left as tribal
knowledge:

- **Repo settings → Pages → Source** must be **"GitHub Actions"**, not
  the default "Deploy from a branch." The default mode serves the repo's
  raw files as-is, which doesn't work here — the source imports JSON
  directly (`import deborah from './content/deborah.json'`), which only
  resolves correctly after Vite's build step. `.github/workflows/deploy.yml`
  runs that build and publishes `dist/` via `actions/deploy-pages`.
- **Repo settings → Pages → Custom domain** is set to `dreamxtre.me`.
  This requires an actual successful Actions run to exist *before* the
  domain check can pass — GitHub's custom-domain verification checks that
  a live Pages deployment exists to route to, not just that DNS resolves.
  If DNS is confirmed correct but the settings page still shows
  `NotServedByPagesError`, check the Actions tab for a green run first.
- **GoDaddy DNS** for the apex (`@`) is four `A` records pointing at
  GitHub Pages' IPs (`185.199.108.153`, `.109.153`, `.110.153`,
  `.111.153`); the `www` CNAME points to `dustooned.github.io.` (not to
  the apex — GitHub's own recommendation, so `www` redirects cleanly).
  `public/CNAME` in this repo already contains `dreamxtre.me`, so the
  Vite build carries it into every deploy automatically.
- HTTPS enforcement lags behind DNS verification — GitHub only issues the
  certificate for the custom domain after its DNS check passes, which can
  take a bit even after DNS has actually propagated. `http://dreamxtre.me`
  will work before `https://` does. If the Pages settings page shows the
  DNS check stuck on "in progress" (yellow) even though DNS is
  independently confirmed correct (e.g. via `nslookup dreamxtre.me
  8.8.8.8`), the checker itself can just be stale — re-entering and
  re-saving the custom domain field forces a fresh check rather than
  waiting on whatever schedule it's stuck on. **Confirmed working
  end-to-end**: HTTPS is live, `http://` correctly 301-redirects to
  `https://`.

## Running it

See the root `README.md` for `npm install` / `npm run dev` / deploy.
- **Stop-motion loops behind the walk expositions (2026-10-23).** A cutscene beat can say `"loop": "lake"` (or a list, hard-cut every ~2.3 s): `src/ui/stopMotion.js` draws a full-screen 1-bit loop live, 12 frames at 6 fps, each element on its own beat (twos/threes), gate weave, grain and one spliced inverted frame, inspired by the pixilation in Tetsuo: The Iron Man. Motifs (placeholders): lake, road, sprinkler, churchSign, dog, stairs, hallway, door, window, rag, bar, dark. Used in `prologue.json` (lake, road), `walk_home.json` (dark, road, sprinkler/churchSign/dog, stairs, hallway) and the four confrontation walk-ins' narration beats (Deborah door, Rwanda window, Samun rag, Rick bar; speaking beats keep the oscilloscope, and a loop beat hides the static placeholder `sprite`). An artist's frames replace one by putting `bgAnim` on the beat (it wins). Pauses with the game. Not yet in the asset bible.
- **Older iPad boot fix (2026-10-23).** Report: on iPad the logo didn't draw and the game didn't start. Not reproduced (no device); fixed the likely causes: the build now targets `es2019`/`safari12` (lowers `??`, `?.`, `??=`, which an old Safari can't parse, killing the whole app), `src/polyfills.js` (.at, replaceAll, structuredClone), callback-form `decodeAudioData` in `audio.js loadAudio`, and ENTER's start jingle can no longer block the start (`main.js beginTransition`: caught + 3 s timeout). Needs a re-check on the iPad.
