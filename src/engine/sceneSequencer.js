// Runs a chapter's scene list. Each scene has a `type`; `handlers[type]` is a
// module exposing `mount(stageEl, scene, context) -> unmount`. The sequencer
// doesn't know or care what a scene renders — dialog, cutscene, mini-game,
// whatever — it only manages "what's current" and "what's next."
//
// A scene finishes by calling `context.onComplete(result)`:
//   - onComplete()                    -> advance to the next scene in order
//   - onComplete({ jumpTo: 'someId' }) -> jump to the scene with that id
//     (used for early exits, e.g. Truth Debt maxing out mid-NPC and forcing
//     the Reckoning regardless of which dialog scene is active)
//
// Fast-forward (shell/hud.js's icon) is deliberately the same exit a scene
// would use on its own — skip() just calls handleComplete() early, the exact
// function the scene's own onComplete would have called. Only scene types
// with no real choice in them are skippable: a cutscene has none (any
// confrontation's opener choice is decorative in the sense that not making
// it just means the encounter opens on its default node), and a mini-game
// walk-room's own contract (docs/SCENE_TYPES.md) is already "reaching the
// end means nothing but that" — no stat effect exists to skip past. Dialog
// (the actual FEELZ/swipe encounter), questionnaire, reckoning and ending
// are excluded on purpose: those are the game.
const SKIPPABLE_TYPES = new Set(['cutscene', 'minigame', 'feed']);
// A scene can take over its own skip (context.setSkipHandler): the FEELZ
// feed's first-run rule turns a skip into "flip to a channel you haven't
// seen" until every channel has been visited.

export function createSceneSequencer({ scenes, handlers, context, transitionFn, startSceneId, onSceneChange }) {
  let index = 0;
  if (startSceneId) {
    const i = scenes.findIndex((s) => s.id === startSceneId);
    if (i >= 0) index = i;
  }
  let stageEl = null;
  let unmountCurrent = null;
  let skipHandler = null;
  let gone = false; // left the chapter: a transition still running must not mount its scene

  function findIndexById(id) {
    return scenes.findIndex((s) => s.id === id);
  }

  function renderCurrent() {
    if (gone) return;
    unmountCurrent?.();
    unmountCurrent = null;

    const scene = scenes[index];
    if (!scene) return;
    onSceneChange?.(scene);

    const handler = handlers[scene.type];
    if (!handler) {
      throw new Error(`No scene handler registered for type "${scene.type}"`);
    }

    skipHandler = null;
    unmountCurrent = handler.mount(stageEl, scene, { ...context, onComplete: handleComplete, setSkipHandler: (fn) => { skipHandler = fn; } });
  }

  function handleComplete(result) {
    if (result?.jumpTo) {
      const target = findIndexById(result.jumpTo);
      index = target >= 0 ? target : index + 1;
    } else {
      index += 1;
    }
    if (transitionFn && scenes[index]) {
      unmountCurrent?.();
      unmountCurrent = null;
      stageEl.innerHTML = '';
      transitionFn(stageEl, renderCurrent);
    } else {
      renderCurrent();
    }
  }

  function isSkippable() {
    // `unskippable` on a scene overrides its type: the FEELZ evaluation is a
    // cutscene, but its answers shape the run, so it always plays.
    const scene = scenes[index];
    return SKIPPABLE_TYPES.has(scene?.type) && !scene?.unskippable;
  }

  return {
    mount(el) {
      stageEl = el;
      gone = false;
      renderCurrent();
    },
    unmount() {
      gone = true;
      unmountCurrent?.();
      unmountCurrent = null;
    },
    isSkippable,
    skip() {
      if (!isSkippable()) return;
      if (skipHandler) skipHandler();
      else handleComplete();
    },
  };
}
