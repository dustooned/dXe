# Architecture

Dream Xtreme is a single-page shell that mounts self-contained chapter
modules into a stage. Vanilla JS + Vite. No UI framework.

## Shell (`src/main.js`, `src/shell/`)

Owns everything that's the same across every chapter:

- `router.js` — hash routing (`#/menu`, `#/about`, `#/chapter/<id>`)
- `state.js` — tiny pub/sub store (`createStore`), used by both the shell
  and by chapters for their own run state
- `save.js` — localStorage persistence (endings seen, chapters completed)
- `input.js` — `attachSwipe(el, opts)`, a Pointer Events drag helper that
  handles mouse, touch, and pen with one code path

The shell renders Title / Menu / About screens directly, and for chapters
it hands a container element to the chapter module and gets an `unmount`
function back.

### Boot sequence vs. routing

Boot is deliberately *not* a route. `main.js` keeps a `booted` flag; the
router's first fire is intercepted, the requested route is stashed in
`bootRoute`, and `renderPreloader()` runs instead. Only after the intro
finishes does `afterLogo()` decide where to land, and every later
`hashchange` dispatches normally.

This split exists because the obvious design — hanging the preloader off
the `title` route — is quietly broken. Any leftover hash (the browser
restoring a tab, a reload, a bookmark) resolves to a non-title route and
skips the intro entirely. It's self-inflicting, too: `afterLogo()` sends
returning players to `#/menu`, so after one playthrough that hash persists
and the intro never plays again.

So `afterLogo()` ignores a stale `#/menu` or `#/about` — hashes the app
wrote itself — and routes by save state instead (`chaptersCompleted`
non-empty → chapter select, otherwise title). A `#/chapter/...` boot route
*is* honored, since that's a deliberate deep-link and stays useful for
jumping straight to a scene while testing.

One sharp edge worth knowing: assigning `location.hash` a value it already
holds fires no `hashchange`, so a plain `navigate()` would render nothing.
`goto()` in `main.js` checks for that and dispatches directly instead.

## Chapter contract (`src/chapters/<id>/index.js`)

Every chapter exports:

```js
export const id = 'chapter-id';
export const title = 'Display Title';
export function mount(stageEl, { exit }) {
  // render into stageEl, wire up interaction
  return function unmount() { /* cleanup */ };
}
```

The shell doesn't know or care how a chapter renders internally — DOM,
canvas, whatever gets the job done. This is the escape hatch: a chapter
that needs a mini-game with drag physics or a canvas particle effect can
just do that inside its own `mount()`, without touching the shell or any
other chapter.

`exit()` is the chapter's way of handing control back to the shell (e.g.
"back to title" after an ending).

## Inside a chapter: the scene sequencer (`src/engine/sceneSequencer.js`)

A chapter's `mount()` doesn't have to hand-roll its own flow control. Most
chapters will define a `SCENES` list and hand it to
`createSceneSequencer({ scenes, handlers, context })`, which mounts
whichever scene is current, and advances (or jumps) when that scene calls
`context.onComplete(result)`. This is a second, smaller contract *inside*
a chapter, independent of the shell — the shell only ever sees the
chapter's own `mount`/`unmount`.

```js
// chapters/<id>/index.js
const SCENES = [
  { type: 'dialog', id: 'deborah', npc: deborah },
  { type: 'reckoning', id: 'reckoning' },
  { type: 'ending', id: 'ending', endings },
];
const HANDLERS = { dialog: dialogScene, reckoning: reckoningScene, ending: endingScene };

export function mount(stageEl, { exit }) {
  const run = createStore(initialRunState);
  const sequencer = createSceneSequencer({ scenes: SCENES, handlers: HANDLERS, context: { run, exit, ... } });
  sequencer.mount(stageEl);
  return () => sequencer.unmount();
}
```

This is *why* cutscenes and mini-games don't require an engine change:
they're just new scene `type`s with a handler registered in `HANDLERS` and
entries added to `SCENES`. `cutscene` and `questionnaire` were both added
this way, with no sequencer changes. See `SCENE_TYPES.md` for the handler
contract and for `minigame`, the one shape still unbuilt.

A chapter is free to skip the sequencer entirely and manage its own
`mount`/`unmount` by hand (that's what the very first version of
`lake-ulysses` did) — the sequencer is a convenience for the common
"ordered/branching list of scenes" shape, not a requirement of the shell
contract.

## Engine (`src/engine/`)

Framework-agnostic game logic:

- `sceneSequencer.js` — runs a chapter's scene list (see above)
- `cardEngine.js` — `resolveCard(state, node, swipeKey)`: applies stat
  deltas, debt, and ledger entries for a dialog choice. Truths authored
  `DEBT: 0` apply `TRUTH_CLEANSE` (−1) unless pinned with `0!`.
- `debtEngine.js` — Truth Debt thresholds and bloom-event triggers.
  `newlyFired` drives an IT popup interrupt (`dialogScene.js`'s
  `advance()`, text in `engine/itBlooms.js`) — see `IT_DESIGN.md`. There is no
  Reckoning-at-10 cutoff any more (2026-10-04): debt only picks the ending.
- `lake.js` — Truth Debt as water quality: ppm, status, fish stage,
  color, and `{ppm}`/`{status}` text tokens. Drives `ui/lakeGauge.js`,
  the splash pitch, IT/SO findings and the Pastor's line choices.
- `endingEngine.js` — ending selection from final debt
- `reckoning.js` — builds the end-of-run "confess vs. double down" deck
  from the ledger
- `pastor.js` — picks Pastor Gabriel's Reckoning lines from
  `content/pastor.json` by lake status, FEELZ check-in answers and lies told
- `itFindings.js` — IT/SO's end-of-encounter "findings" (pattern flips);
  they only speak when something new is noticed

Everything but the sequencer is specific to the Truth Debt gameplay pattern. A chapter
that doesn't use Truth Debt (a pure mini-game, say) just doesn't import
them — nothing forces it into this shape. `sceneSequencer.js` itself has
no idea Truth Debt exists.

## Scene types (`src/scenes/`)

The reusable scene handlers: `cutsceneScene.js`, `questionnaireScene.js`,
`dialogScene.js`, `minigameScene.js`, `markerScene.js` (the novel page that
opens each NPC), `reckoningScene.js` (Pastor Gabriel's baptism),
`endingScene.js`. Each implements
`mount(stageEl, scene, context) -> unmount`. Full contract in
`SCENE_TYPES.md`.

## UI components (`src/ui/`)

Small DOM-factory functions (`createSwipeCard`, `createFeelzDartboard`,
`createStatusBar`, `createNpcPortrait`, `createLakeGauge`,
`createSpotlight`, `createFeelzSilhouette`, `createItPopup`, and more).
Each one returns `{ el, ...helpers }`. Reusable across chapters and scene
types; not required.

## Adding a new chapter

1. Make `src/chapters/<id>/index.js` with the contract above (using the
   scene sequencer, or not).
2. Add content JSON under `src/chapters/<id>/content/` if it uses the
   card/dialog schema (see `CONTENT_SCHEMA.md`).
3. Register it in `CHAPTERS` in `src/chapters/registry.js` (list order is
   play order and the number on its card). `beta: true` is playable
   but marked BETA. `soon: true` shows a COMING SOON
   slot for a chapter that can't be played yet.

That's the whole integration surface.
